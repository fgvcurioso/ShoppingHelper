export const load = (key: string): string | null => {
  try { return localStorage.getItem(key); } catch { return null; }
};
export const save = (key: string, value: string): void => localStorage.setItem(key, value);
