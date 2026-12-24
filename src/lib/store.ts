import { useSyncExternalStore } from "react";

type Updater<T> = T | ((prev: T) => T);

export interface Store<T> {
  get(): T;
  set(next: Updater<T>): void;
  subscribe(listener: () => void): () => void;
  /** Rendered on the server and during hydration. */
  initial: T;
}

/**
 * Minimal external store. With `key` it persists to localStorage and syncs across tabs.
 * Storage errors (private mode, quota) are swallowed: the store keeps working in memory.
 */
export function createStore<T>(initial: T, options: { key?: string; parse?: (raw: unknown) => T } = {}): Store<T> {
  const { key, parse = (raw) => raw as T } = options;
  const listeners = new Set<() => void>();
  let value = initial;
  let loaded = !key;

  const load = () => {
    loaded = true;
    try {
      const raw = localStorage.getItem(key!);
      value = raw === null ? initial : parse(JSON.parse(raw));
    } catch {
      value = initial;
    }
  };
  const emit = () => listeners.forEach((l) => l());

  if (key && typeof window !== "undefined") {
    window.addEventListener("storage", (e) => {
      if (e.key !== key) return;
      load();
      emit();
    });
  }

  return {
    initial,
    get() {
      if (!loaded) load();
      return value;
    },
    set(next) {
      value = typeof next === "function" ? (next as (prev: T) => T)(this.get()) : next;
      if (key) {
        try {
          localStorage.setItem(key, JSON.stringify(value));
        } catch {}
      }
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, () => store.get(), () => store.initial);
}
