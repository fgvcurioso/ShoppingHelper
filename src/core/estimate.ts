import type { AppState, ListItem, PriceEntry, ShoppingList } from './types';
import { sameDimension, toBase, unitPrice } from './units';

const newestFirst = (a: PriceEntry, b: PriceEntry) =>
  a.date === b.date ? (a.id < b.id ? 1 : -1) : a.date < b.date ? 1 : -1;

export function history(state: AppState, productId: string, storeId?: string): PriceEntry[] {
  return state.prices
    .filter(p => p.productId === productId && (!storeId || p.storeId === storeId))
    .sort(newestFirst);
}

/** The price to expect next time: the latest regular one. A sale counts only if nothing else is known. */
export function expectedPrice(state: AppState, productId: string, storeId: string): PriceEntry | null {
  const h = history(state, productId, storeId);
  return h.find(p => !p.sale) ?? h[0] ?? null;
}

export type Cost =
  | { ok: true; cents: number; /** Package size unknown, so one package was assumed. */ rough: boolean }
  | { ok: false; reason: 'no-price' | 'needs-amount' };

export function costOf(item: Pick<ListItem, 'qty' | 'unit'>, e: PriceEntry): Cost {
  if (e.loose && e.unit) {
    if (!item.unit || !sameDimension(item.unit, e.unit)) return { ok: false, reason: 'needs-amount' };
    return {
      ok: true, rough: false,
      cents: Math.round((toBase(item.qty, item.unit) / toBase(1, e.unit)) * e.cents),
    };
  }
  if (!item.unit) return { ok: true, rough: false, cents: Math.round(item.qty * e.cents) };
  if (e.unit && e.size && sameDimension(item.unit, e.unit)) {
    const packs = Math.ceil(toBase(item.qty, item.unit) / toBase(e.size, e.unit) - 1e-6);
    return { ok: true, rough: false, cents: Math.max(1, packs) * e.cents };
  }
  return { ok: true, rough: true, cents: e.cents };
}

export interface Line {
  item: ListItem;
  cost: Cost;
  /** Where the price came from. Differs from the chosen store when it was borrowed. */
  entry: PriceEntry | null;
  borrowed: boolean;
  taxCents: number;
}
export interface Estimate {
  storeId: string | null;
  lines: Line[];
  subtotal: number;
  tax: number;
  total: number;
  inBasket: number;
  known: number;
  borrowed: number;
  unpriced: number;
}

function cheapest(state: AppState, item: ListItem): { cost: Cost; entry: PriceEntry | null } {
  let best: { cost: Cost; entry: PriceEntry | null } = { cost: { ok: false, reason: 'no-price' }, entry: null };
  for (const s of state.stores) {
    const entry = expectedPrice(state, item.productId, s.id);
    if (!entry) continue;
    const cost = costOf(item, entry);
    if (cost.ok ? !best.cost.ok || cost.cents < best.cost.cents : !best.entry) best = { cost, entry };
  }
  return best;
}

/**
 * Estimate for one store, or for buying each item where it is cheapest (storeId null).
 * Items never priced at the store borrow the cheapest price known elsewhere, so
 * totals of different stores cover the same items and can be compared.
 */
export function estimate(state: AppState, list: ShoppingList, storeId: string | null): Estimate {
  const out: Estimate = {
    storeId, lines: [], subtotal: 0, tax: 0, total: 0, inBasket: 0, known: 0, borrowed: 0, unpriced: 0,
  };
  for (const item of list.items) {
    const own = storeId ? expectedPrice(state, item.productId, storeId) : null;
    const pick = own ? { cost: costOf(item, own), entry: own } : cheapest(state, item);
    const borrowed = !!storeId && !own && !!pick.entry;
    const taxable = state.products.find(p => p.id === item.productId)?.taxable ?? false;
    let taxCents = 0;
    if (pick.cost.ok) {
      taxCents = taxable ? Math.round((pick.cost.cents * state.taxRate) / 100) : 0;
      out.subtotal += pick.cost.cents;
      out.tax += taxCents;
      if (item.checked) out.inBasket += pick.cost.cents + taxCents;
      if (borrowed) out.borrowed++; else out.known++;
    } else out.unpriced++;
    out.lines.push({ item, cost: pick.cost, entry: pick.entry, borrowed, taxCents });
  }
  out.total = out.subtotal + out.tax;
  return out;
}

export interface Comparison {
  stores: Estimate[];
  mix: Estimate;
  /** Cheapest store, only when at least two stores have enough of their own prices to judge. */
  bestStoreId: string | null;
}
export function compareStores(state: AppState, list: ShoppingList): Comparison {
  const stores = state.stores.map(s => estimate(state, list, s.id));
  const fewest = Math.min(...stores.map(e => e.unpriced));
  const fair = stores.filter(e => e.unpriced === fewest && e.known > 0 && e.known >= e.borrowed);
  const best = fair.length > 1 ? fair.reduce((a, b) => (b.total < a.total ? b : a)) : null;
  return { stores, mix: estimate(state, list, null), bestStoreId: best?.storeId ?? null };
}

/** Change between the two latest regular prices at a store, in percent. */
export function priceChange(state: AppState, productId: string, storeId: string): number | null {
  const [a, b] = history(state, productId, storeId).filter(p => !p.sale);
  if (!a || !b) return null;
  const ua = unitPrice(a), ub = unitPrice(b);
  if (ua && ub && ua.per === ub.per) return (ua.cents / ub.cents - 1) * 100;
  if (ua || ub) return null;
  return (a.cents / b.cents - 1) * 100;
}
