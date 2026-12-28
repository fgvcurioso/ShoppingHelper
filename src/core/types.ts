/** All money is stored as integer cents. Dates are local calendar days: YYYY-MM-DD. */
export type Unit = 'kg' | 'g' | 'lb' | 'oz' | 'L' | 'ml' | 'ct';
export const UNITS: Unit[] = ['kg', 'g', 'lb', 'oz', 'L', 'ml', 'ct'];

export interface Store { id: string; name: string }
export interface Product { id: string; name: string; taxable: boolean }

export interface PriceEntry {
  id: string;
  productId: string;
  storeId: string;
  cents: number;
  /** Package size. With `loose`, the price is per one `unit` and size is 1. */
  size: number | null;
  unit: Unit | null;
  /** Sold by weight or volume, e.g. bananas at $1.52/kg. */
  loose: boolean;
  sale: boolean;
  date: string;
}

export interface ListItem {
  id: string;
  productId: string;
  qty: number;
  /** null: qty counts packages. Otherwise qty is an amount, e.g. 2 kg. */
  unit: Unit | null;
  checked: boolean;
}

export interface ShoppingList {
  id: string;
  name: string;
  /** null: buy each item wherever it is cheapest. */
  storeId: string | null;
  items: ListItem[];
}

export interface AppState {
  version: 1;
  taxRate: number;
  stores: Store[];
  products: Product[];
  prices: PriceEntry[];
  lists: ShoppingList[];
}

export const emptyState = (): AppState => ({
  version: 1, taxRate: 14.975, stores: [], products: [], prices: [], lists: [],
});
