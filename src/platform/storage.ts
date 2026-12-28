import Storage from 'expo-sqlite/kv-store';
export const load = (key: string): string | null => Storage.getItemSync(key);
export const save = (key: string, value: string): void => Storage.setItemSync(key, value);
