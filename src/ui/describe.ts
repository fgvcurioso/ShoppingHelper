import { formatMoney, formatQty } from '../core/text';
import type { ListItem, PriceEntry } from '../core/types';
import { unitPrice } from '../core/units';

export const describePack = (e: PriceEntry): string =>
  e.loose && e.unit ? `per ${e.unit}` : e.size && e.unit ? `${formatQty(e.size)} ${e.unit}` : 'each';
export const describeUnitPrice = (e: PriceEntry): string | null => {
  const u = unitPrice(e);
  return u && (u.per === 'each' ? `${formatMoney(u.cents)} each` : `${formatMoney(u.cents)}/${u.per}`);
};
export const describeQty = (i: Pick<ListItem, 'qty' | 'unit'>): string =>
  i.unit ? `${formatQty(i.qty)} ${i.unit}` : i.qty === 1 ? '' : `× ${formatQty(i.qty)}`;
export const describeDate = (d: string): string => {
  const [y, m, day] = d.split('-').map(Number);
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1];
  return `${month} ${day}${y === new Date().getFullYear() ? '' : `, ${y}`}`;
};
