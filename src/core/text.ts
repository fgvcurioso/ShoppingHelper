/** Key used to recognise the same product: ignores case, accents and simple plurals. */
export function nameKey(s: string): string {
  return stripAccents(s).toLowerCase().replace(/[^\p{L}\p{N}%]+/gu, ' ').trim()
    .split(' ')
    .map(w => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
    .join(' ');
}
export const stripAccents = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '');
export const capitalize = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export function formatMoney(cents: number): string {
  const c = Math.round(cents);
  return `${c < 0 ? '-' : ''}$${(Math.abs(c) / 100).toFixed(2)}`;
}
export const formatQty = (n: number) => String(Math.round(n * 1000) / 1000);

/** "4.59", "4,59", "$4.59" -> 459. Null when it is not a positive amount. */
export function parseMoney(s: string): number | null {
  const t = s.replace(/[$\s]/g, '').replace(',', '.');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  const cents = Math.round(parseFloat(t) * 100);
  return cents > 0 ? cents : null;
}
export function parseNumber(s: string): number | null {
  const t = s.trim().replace(',', '.');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  const n = parseFloat(t);
  return n > 0 ? n : null;
}

export function today(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function isDate(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  return d.getMonth() === +m[2] - 1 && d.getDate() === +m[3];
}
