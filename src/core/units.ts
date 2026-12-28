import type { PriceEntry, Unit } from './types';

type Dim = 'mass' | 'volume' | 'count';
const TABLE: Record<Unit, { dim: Dim; base: number }> = {
  kg: { dim: 'mass', base: 1000 },
  g: { dim: 'mass', base: 1 },
  lb: { dim: 'mass', base: 453.59237 },
  oz: { dim: 'mass', base: 28.349523 },
  L: { dim: 'volume', base: 1000 },
  ml: { dim: 'volume', base: 1 },
  ct: { dim: 'count', base: 1 },
};
const REFERENCE: Record<Dim, { label: string; base: number }> = {
  mass: { label: 'kg', base: 1000 },
  volume: { label: 'L', base: 1000 },
  count: { label: 'each', base: 1 },
};

export const sameDimension = (a: Unit, b: Unit) => TABLE[a].dim === TABLE[b].dim;
export const toBase = (qty: number, unit: Unit) => qty * TABLE[unit].base;

/** Price per kg, per L or per piece, so a Costco pack compares with a small one. */
export function unitPrice(e: PriceEntry): { cents: number; per: string } | null {
  if (!e.unit) return null;
  const size = e.loose ? 1 : e.size;
  if (!size) return null;
  const ref = REFERENCE[TABLE[e.unit].dim];
  return { cents: (e.cents / toBase(size, e.unit)) * ref.base, per: ref.label };
}
