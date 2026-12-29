import type { AppState, Product } from './types';
import { nameKey } from './text';

const words = (s: string) => nameKey(s).split(' ').filter(Boolean);

/** Products containing every typed word in any order. The last word may be incomplete. */
export function searchProducts(s: AppState, text: string): Product[] {
  const typed = words(text);
  if (!typed.length) return [];
  return s.products.filter(p => {
    const own = words(p.name);
    return typed.every((w, i) => own.some(o => (i === typed.length - 1 ? o.startsWith(w) : o === w)));
  });
}

/** One name holding all the words of the other, e.g. "Milk powder" and "Medallion whole milk powder". */
function overlaps(a: string, b: string): boolean {
  const [x, y] = [words(a), words(b)].sort((p, q) => p.length - q.length);
  return x.length > 0 && x.every(w => y.includes(w));
}
export const similarProducts = (s: AppState, name: string): Product[] =>
  s.products.filter(p => nameKey(p.name) !== nameKey(name) && overlaps(p.name, name));

/** The only product that fits a name of two or more words. One word is too vague to decide alone. */
export function impliedProduct(s: AppState, name: string): Product | null {
  const typed = words(name);
  if (typed.length < 2) return null;
  const hits = s.products.filter(p => { const own = words(p.name); return typed.every(w => own.includes(w)); });
  return hits.length === 1 ? hits[0] : null;
}

export function matchStore(s: AppState, name: string): string | null {
  const exact = s.stores.find(x => nameKey(x.name) === nameKey(name));
  if (exact) return exact.id;
  const near = s.stores.filter(x => overlaps(x.name, name));
  return near.length === 1 ? near[0].id : null;
}
