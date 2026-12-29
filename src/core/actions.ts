/** Pure state transitions. No React, no storage, so they run in plain unit tests. */
import type { AppState, ListItem, PriceEntry, Product, ShoppingList, Unit } from './types';
import { UNITS } from './types';
import { impliedProduct } from './match';
import { parseItems } from './parse';
import { capitalize, isDate, nameKey } from './text';

let counter = 0;
/** Sortable by creation time, which breaks ties between entries of the same day. */
export const newId = () =>
  `${Date.now().toString(36).padStart(9, '0')}${(counter++ % 46656).toString(36).padStart(3, '0')}${Math.random().toString(36).slice(2, 6)}`;

export const findProduct = (s: AppState, name: string) => {
  const k = nameKey(name);
  return s.products.find(p => nameKey(p.name) === k);
};
function ensureProduct(s: AppState, name: string): [AppState, Product] {
  const hit = findProduct(s, name);
  if (hit) return [s, hit];
  const p: Product = { id: newId(), name: capitalize(name.trim()), taxable: false };
  return [{ ...s, products: [...s.products, p] }, p];
}

export function addStore(s: AppState, name: string): AppState {
  const n = name.trim();
  if (!n || s.stores.some(x => nameKey(x.name) === nameKey(n))) return s;
  return { ...s, stores: [...s.stores, { id: newId(), name: n }] };
}
export function renameStore(s: AppState, id: string, name: string): AppState {
  const n = name.trim();
  if (!n || s.stores.some(x => x.id !== id && nameKey(x.name) === nameKey(n))) return s;
  return { ...s, stores: s.stores.map(x => (x.id === id ? { ...x, name: n } : x)) };
}
export const removeStore = (s: AppState, id: string): AppState => ({
  ...s,
  stores: s.stores.filter(x => x.id !== id),
  prices: s.prices.filter(p => p.storeId !== id),
  lists: s.lists.map(l => (l.storeId === id ? { ...l, storeId: null } : l)),
});

export type NewPrice = Omit<PriceEntry, 'id' | 'productId'> & { name: string };
export function addPrice(s: AppState, { name, ...rest }: NewPrice): AppState {
  if (!name.trim() || rest.cents <= 0) return s;
  const [next, p] = ensureProduct(s, name);
  return { ...next, prices: [...next.prices, { ...rest, id: newId(), productId: p.id }] };
}
export const removePrice = (s: AppState, id: string): AppState =>
  ({ ...s, prices: s.prices.filter(p => p.id !== id) });

export function updateProduct(s: AppState, id: string, patch: Partial<Omit<Product, 'id'>>): AppState {
  if (patch.name !== undefined) {
    const k = nameKey(patch.name);
    if (!k || s.products.some(p => p.id !== id && nameKey(p.name) === k)) return s;
  }
  return { ...s, products: s.products.map(p => (p.id === id ? { ...p, ...patch } : p)) };
}
export const removeProduct = (s: AppState, id: string): AppState => ({
  ...s,
  products: s.products.filter(p => p.id !== id),
  prices: s.prices.filter(p => p.productId !== id),
  lists: s.lists.map(l => ({ ...l, items: l.items.filter(i => i.productId !== id) })),
});

export function addList(s: AppState, name: string): [AppState, string] {
  const l: ShoppingList = { id: newId(), name: name.trim() || 'Groceries', storeId: null, items: [] };
  return [{ ...s, lists: [l, ...s.lists] }, l.id];
}
export const removeList = (s: AppState, id: string): AppState =>
  ({ ...s, lists: s.lists.filter(l => l.id !== id) });
export const updateList = (s: AppState, id: string, patch: Partial<Pick<ShoppingList, 'name' | 'storeId' | 'items'>>): AppState =>
  ({ ...s, lists: s.lists.map(l => (l.id === id ? { ...l, ...patch } : l)) });

/** Adding something already on the list raises its quantity instead of duplicating it. */
export const addProductToList = (s: AppState, listId: string, productId: string, qty: number, unit: Unit | null): AppState => ({
  ...s,
  lists: s.lists.map(l => {
    if (l.id !== listId) return l;
    const same = l.items.find(i => i.productId === productId && i.unit === unit && !i.checked);
    return {
      ...l,
      items: same
        ? l.items.map(i => (i === same ? { ...i, qty: i.qty + qty } : i))
        : [...l.items, { id: newId(), productId, qty, unit, checked: false }],
    };
  }),
});
export function addItems(s: AppState, listId: string, text: string): AppState {
  let next = s;
  for (const { name, qty, unit } of parseItems(text)) {
    let product = findProduct(next, name) ?? impliedProduct(next, name);
    if (!product) [next, product] = ensureProduct(next, name);
    next = addProductToList(next, listId, product.id, qty, unit);
  }
  return next;
}
export const updateItem = (s: AppState, listId: string, itemId: string, patch: Partial<Omit<ListItem, 'id'>>): AppState => ({
  ...s,
  lists: s.lists.map(l => (l.id !== listId ? l
    : { ...l, items: l.items.map(i => (i.id === itemId ? { ...i, ...patch } : i)) })),
});
export const removeItem = (s: AppState, listId: string, itemId: string): AppState => ({
  ...s, lists: s.lists.map(l => (l.id !== listId ? l : { ...l, items: l.items.filter(i => i.id !== itemId) })),
});
export const removeChecked = (s: AppState, listId: string): AppState => ({
  ...s, lists: s.lists.map(l => (l.id !== listId ? l : { ...l, items: l.items.filter(i => !i.checked) })),
});

/** Validates a backup before it replaces anything. Throws with a readable message. */
export function parseBackup(json: string): AppState {
  let d: any;
  try { d = JSON.parse(json); } catch { throw new Error('This file is not a PriceBasket backup.'); }
  const bad = () => { throw new Error('This backup is damaged or from another version.'); };
  const str = (v: unknown) => typeof v === 'string' && v.length > 0;
  const pos = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v > 0;
  const unit = (v: any) => v === null || UNITS.includes(v);
  if (d?.version !== 1 || typeof d.taxRate !== 'number' || !(d.taxRate >= 0)) bad();
  for (const k of ['stores', 'products', 'prices', 'lists']) if (!Array.isArray(d[k])) bad();
  const stores = new Set(d.stores.map((x: any) => (str(x?.id) && str(x.name) ? x.id : bad())));
  const products = new Set(d.products.map((x: any) =>
    (str(x?.id) && str(x.name) && typeof x.taxable === 'boolean' ? x.id : bad())));
  for (const p of d.prices) {
    if (!str(p?.id) || !products.has(p.productId) || !stores.has(p.storeId) || !pos(p.cents) || !unit(p.unit)
      || !(p.size === null || pos(p.size)) || typeof p.loose !== 'boolean' || typeof p.sale !== 'boolean'
      || !str(p.date) || !isDate(p.date)) bad();
  }
  for (const l of d.lists) {
    if (!str(l?.id) || !str(l.name) || !(l.storeId === null || stores.has(l.storeId)) || !Array.isArray(l.items)) bad();
    for (const i of l.items) {
      if (!str(i?.id) || !products.has(i.productId) || !pos(i.qty) || !unit(i.unit) || typeof i.checked !== 'boolean') bad();
    }
  }
  return d as AppState;
}
