/**
 * Turns one typed or dictated line into structured data.
 * Accepts English, French and Spanish connector words and both decimal styles.
 */
import type { Store, Unit } from './types';
import { capitalize, stripAccents } from './text';

const UNIT_WORDS: [RegExp, Unit][] = [
  [/^(kg|kgs|kilos?|kilograms?|kilogrammes?|kilogramos?)$/, 'kg'],
  [/^(g|gr|grams?|grammes?|gramos?)$/, 'g'],
  [/^(lbs?|pounds?|livres?|libras?)$/, 'lb'],
  [/^(oz|ounces?|onces?|onzas?)$/, 'oz'],
  [/^(l|liters?|litres?|litros?)$/, 'L'],
  [/^(ml|milliliters?|millilitres?|mililitros?)$/, 'ml'],
  [/^(ct|count|pack|pk|pcs|pieces?|unites?|unidades)$/, 'ct'],
];
const UNIT_SRC =
  'kilogrammes?|kilograms?|kilogramos?|kilos?|kgs?|grammes?|gramos?|grams?|gr|g|pounds?|livres?|libras?|lbs?|' +
  'ounces?|onces?|onzas?|oz|milliliters?|millilitres?|mililitros?|ml|liters?|litres?|litros?|l|count|ct|pack|pk|pcs|pieces?|unites?|unidades';
const NUM = '\\d+(?:[.,]\\d+)?';

export const unitFromWord = (w: string): Unit | null => {
  const k = stripAccents(w).toLowerCase();
  return UNIT_WORDS.find(([re]) => re.test(k))?.[1] ?? null;
};
const num = (s: string) => parseFloat(s.replace(',', '.'));

export interface ParsedPrice {
  name: string;
  cents: number | null;
  size: number | null;
  unit: Unit | null;
  loose: boolean;
  sale: boolean;
  storeId: string | null;
}

export function parsePrice(input: string, stores: Store[]): ParsedPrice {
  // Accents are stripped one-for-one so indexes in `flat` match `text`.
  let text = ` ${input.normalize('NFC').replace(/\s+/g, ' ').trim()} `;
  const flat = () => text.split('').map(c => stripAccents(c)[0] ?? c).join('');
  const cut = (i: number, len: number) => { text = `${text.slice(0, i)} ${text.slice(i + len)}`; };
  const take = (re: RegExp): RegExpExecArray | null => {
    const m = re.exec(flat());
    if (m) cut(m.index, m[0].length);
    return m;
  };
  const out: ParsedPrice = {
    name: '', cents: null, size: null, unit: null, loose: false, sale: false, storeId: null,
  };

  for (const s of [...stores].sort((a, b) => b.name.length - a.name.length)) {
    const esc = stripAccents(s.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const m = take(new RegExp(`(?:\\s(?:at|from|chez|a|au|en|@))?\\s${esc}(?=[\\s,.])`, 'i'));
    if (m) { out.storeId = s.id; break; }
  }
  out.sale = !!take(/\s(?:on sale|on special|en special|en rabais|en solde|en oferta|sale|rabais)(?=[\s,.])/i);

  // "2 for $5", "2/5$", "2 pour 5"
  const multi = take(new RegExp(`\\s(\\d+)\\s?(?:for|pour|por|/)\\s?\\$?\\s?(${NUM})\\s?(?:\\$|dollars?|dolares)?(?=[\\s,])`, 'i'));
  if (multi && +multi[1] > 0) out.cents = Math.round((num(multi[2]) * 100) / +multi[1]);

  // "$1.52/kg", "1.52 per kg", "4,99 le kilo"
  if (out.cents === null) {
    const m = take(new RegExp(
      `\\s\\$?\\s?(${NUM})\\s?(?:\\$|dollars?|dolares)?\\s?(?:/|per|par|por|a|le|la|el)\\s?(${UNIT_SRC})(?=[\\s,.])`, 'i'));
    if (m) {
      out.cents = Math.round(num(m[1]) * 100);
      out.unit = unitFromWord(m[2]);
      out.size = 1;
      out.loose = true;
    }
  }
  if (!out.loose) {
    const m = take(new RegExp(`\\s(${NUM})\\s?-?(${UNIT_SRC})(?=[\\s,.])`, 'i'));
    if (m) { out.size = num(m[1]); out.unit = unitFromWord(m[2]); }
    else if (take(/\s(?:a |une |una )?(?:dozen|douzaine|docena)(?=[\s,.])/i)) { out.size = 12; out.unit = 'ct'; }
  }
  if (out.cents === null) {
    const m =
      take(/\s(\d+)\s?(?:dollars?|dolares)\s(?:and |et |y |con )?(\d{1,2})(?:\s?(?:cents?|centavos))?(?=[\s,.])/i);
    if (m) out.cents = +m[1] * 100 + +m[2];
  }
  if (out.cents === null) {
    const m =
      take(new RegExp(`\\s\\$\\s?(${NUM})(?=[\\s,.])`, 'i')) ??
      take(new RegExp(`\\s(${NUM})\\s?(?:\\$|dollars?|dolares)(?=[\\s,.])`, 'i')) ??
      take(/\s(\d+[.,]\d{2})(?=[\s,.])/) ??
      take(/\s(\d+(?:[.,]\d+)?)(?=\s$)/);
    if (m) out.cents = Math.round(num(m[1]) * 100);
  }
  if (out.cents !== null && out.cents <= 0) out.cents = null;
  out.name = cleanName(text);
  return out;
}

export interface ParsedItem { name: string; qty: number; unit: Unit | null }

/** "2 kg potatoes, milk, 3 yogurts" -> three items. A decimal comma does not split. */
export function parseItems(input: string): ParsedItem[] {
  return input.split(/[\n;]+|,(?!\d)|(?<!\d),/).map(parseItem).filter((i): i is ParsedItem => !!i);
}

function parseItem(raw: string): ParsedItem | null {
  let s = raw.trim().replace(/^(?:and|et|y)\s+/i, '');
  let qty = 1;
  let unit: Unit | null = null;
  const flat = stripAccents(s.normalize('NFC'));
  const lead = new RegExp(`^(${NUM})\\s?(${UNIT_SRC})\\s+(.+)$`, 'i').exec(flat);
  const tail = new RegExp(`^(.+?)\\s+(${NUM})\\s?(${UNIT_SRC})$`, 'i').exec(flat);
  const count = new RegExp(`^(${NUM})\\s*x?\\s+(.+)$`, 'i').exec(flat);
  s = s.normalize('NFC');
  if (lead) { qty = num(lead[1]); unit = unitFromWord(lead[2]); s = s.slice(s.length - lead[3].length); }
  else if (tail) { qty = num(tail[2]); unit = unitFromWord(tail[3]); s = s.slice(0, tail[1].length); }
  else if (count) { qty = num(count[1]); s = s.slice(s.length - count[2].length); }
  const name = cleanName(s);
  if (!name) return null;
  return { name, qty: qty > 0 ? qty : 1, unit };
}

function cleanName(s: string): string {
  const t = s.replace(/\s+/g, ' ').trim()
    .replace(/^[\s,.\-:]+|[\s,.\-:]+$/g, '')
    .replace(/^(?:of|de|d'|du|des)\s+/i, '')
    .replace(/\s+(?:for|at|of|pour|a|à|de|por|en|chez|is|costs?|coûte|cuesta)$/i, '')
    .replace(/[\s,]+/g, ' ').trim();
  return capitalize(t);
}
