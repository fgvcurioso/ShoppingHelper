/**
 * Prices as text, one per line, written by Claude from a photo:
 *   date | store | product | size | price | notes
 * Lines without a "|" are ignored, so a whole chat reply can be pasted.
 */
import { addPrice, addStore, findProduct, updateProduct } from './actions';
import { matchStore, similarProducts } from './match';
import { capitalize, isDate, nameKey, parseMoney, parseNumber, stripAccents } from './text';
import type { AppState, Unit } from './types';
import { unitFromWord } from './parse';

export interface ImportRow {
  line: string;
  /** Set when the line cannot be read. Nothing else is meaningful then. */
  error: string | null;
  date: string;
  store: string;
  name: string;
  cents: number;
  size: number | null;
  unit: Unit | null;
  loose: boolean;
  sale: boolean;
  /** null: the photo does not say. */
  taxable: boolean | null;
  unsure: boolean;
}

export function parseSize(text: string): { size: number | null; unit: Unit | null; loose: boolean; factor: number } | null {
  const t = stripAccents(text).trim().toLowerCase();
  const none = { size: null, unit: null, loose: false, factor: 1 };
  if (['', '-', '–', '—', 'each', 'none', 'unknown', '?'].includes(t)) return none;
  const num = '(\\d+(?:[.,]\\d+)?)';
  let m = new RegExp(`^(?:per|par|por|/)\\s*${num}?\\s*([a-z]+)$`).exec(t);
  if (m) {
    const unit = unitFromWord(m[2]);
    const amount = m[1] ? parseNumber(m[1]) : 1;
    if (!unit || !amount) return null;
    // Small reference amounts are stored per kg or per litre: 2.07 per 100 g is 20.70 per kg.
    if (unit === 'g') return { size: 1, unit: 'kg', loose: true, factor: 1000 / amount };
    if (unit === 'ml') return { size: 1, unit: 'L', loose: true, factor: 1000 / amount };
    return { size: 1, unit, loose: true, factor: 1 / amount };
  }
  m = new RegExp(`^(?:(\\d+)\\s*[x×]\\s*)?${num}\\s*([a-z]+)$`).exec(t);
  if (!m) return null;
  const unit = unitFromWord(m[3]);
  const amount = parseNumber(m[2]);
  if (!unit || !amount) return null;
  return { size: amount * (m[1] ? +m[1] : 1), unit, loose: false, factor: 1 };
}

export function parseImport(text: string, today: string): ImportRow[] {
  const rows: ImportRow[] = [];
  for (const raw of text.split('\n')) {
    // Drop the outer bars of a table row, but keep a leading bar that stands for an empty date.
    const line = raw.trim().replace(/^\|(?=\s*(?:\d|date\b|\||[\s:|-]+$))/i, '').replace(/\|$/, '').trim();
    if (!line.includes('|') || /^[\s|:\-]+$/.test(line) || /^date\s*\|/i.test(line)) continue;
    const [date = '', store = '', name = '', size = '', price = '', ...notes] = line.split('|').map(x => x.trim());
    const note = stripAccents(notes.join(' ')).toLowerCase();
    const s = parseSize(size);
    const base = parseMoney(price);
    const cents = base && s ? Math.round(base * s.factor) : 0;
    const error =
      !name ? 'No product name' : !store ? 'No store' : !base ? `Can’t read the price “${price}”`
      : !s ? `Can’t read the size “${size}”` : date && !isDate(date) ? `Can’t read the date “${date}”` : null;
    const untaxed = /\b(?:no|non|not)[\s-]?tax/.test(note);
    rows.push({
      line, error, date: date || today, store, name: capitalize(name), cents,
      size: s?.size ?? null, unit: s?.unit ?? null, loose: s?.loose ?? false,
      sale: /\bsale\b/.test(note), taxable: untaxed ? false : /\btax/.test(note) ? true : null,
      unsure: /\bcheck\b|\?/.test(note),
    });
  }
  return rows;
}

export function isDuplicate(s: AppState, r: Pick<ImportRow, 'name' | 'store' | 'date' | 'cents'>): boolean {
  const product = findProduct(s, r.name);
  const store = matchStore(s, r.store);
  return !!product && !!store && s.prices.some(p =>
    p.productId === product.id && p.storeId === store && p.date === r.date && p.cents === r.cents);
}
export const suggestFor = (s: AppState, name: string): string[] =>
  findProduct(s, name) ? [] : similarProducts(s, name).slice(0, 3).map(p => p.name);

export function applyImport(s: AppState, rows: ImportRow[]): AppState {
  let next = s;
  for (const r of rows) {
    if (r.error) continue;
    if (!matchStore(next, r.store)) next = addStore(next, r.store);
    const storeId = matchStore(next, r.store);
    if (!storeId) continue;
    const { name, cents, size, unit, loose, sale, date } = r;
    next = addPrice(next, { name, storeId, cents, size, unit, loose, sale, date });
    const product = findProduct(next, name);
    if (product && r.taxable !== null) next = updateProduct(next, product.id, { taxable: r.taxable });
  }
  return next;
}

/** Instructions to paste into any Claude chat together with the photos. */
export function claudeInstructions(s: AppState, today: string): string {
  const names = s.products.map(p => p.name).slice(0, 200).join('; ');
  const stores = s.stores.map(x => x.name).join('; ');
  return `Read the grocery prices in the photos I attach (shelf labels, receipts or flyers). Reply with one code block and one line per price, in this format:

date | store | product | size | price | notes

- date: YYYY-MM-DD, the day the price was seen. If the photo shows no date, use ${today}.
- store: ${stores ? `use one of these when it fits: ${stores}.` : 'the store name.'} If you can't tell which store it is, ask me first.
- product: a short, clear name. Expand receipt abbreviations. ${names ? `When it is the same product, reuse my exact name from this list: ${names}.` : ''}
- size: the package size, such as 700 g, 4 L, 12 ct or 6 x 355 ml. For items sold by weight write "per kg" or "per lb". Leave it empty if the photo doesn't show it.
- price: the price of one package, numbers only, such as 14.49. For 2 for 5.00 write 2.50.
- notes: any of these, separated by commas: sale, tax, no tax, check. Leave it empty if the photo doesn't say.

If the label also shows a price per 100 g, per kg or per litre, use it to verify the price and the size. Add "check" to any line you are not sure about. Don't guess a price you can't read; tell me after the code block. Skip totals, taxes, deposits and payment lines.

Example:
2026-12-21 | Costco | Yupik cocoa powder | 700 g | 14.49 | no tax`;
}
