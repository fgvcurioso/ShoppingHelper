import { useSyncExternalStore } from 'react';
import { parseBackup } from './core/actions';
import { emptyState, type AppState } from './core/types';
import { load, save } from './platform/storage';

const KEY = 'pricebasket';
const listeners = new Set<() => void>();
let saveFailed = false;

function read(): AppState {
  const raw = load(KEY);
  if (!raw) return emptyState();
  try {
    return parseBackup(raw);
  } catch {
    save(`${KEY}.damaged`, raw); // keep a copy instead of overwriting the user's history
    return emptyState();
  }
}
let state = read();

export function update(fn: (s: AppState) => AppState): void {
  const next = fn(state);
  if (next === state) return;
  state = next;
  try { save(KEY, JSON.stringify(state)); saveFailed = false; } catch { saveFailed = true; }
  listeners.forEach(l => l());
}
export const getState = () => state;
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useApp = () => useSyncExternalStore(subscribe, getState, getState);
export const useSaveFailed = () => useSyncExternalStore(subscribe, () => saveFailed, () => false);
