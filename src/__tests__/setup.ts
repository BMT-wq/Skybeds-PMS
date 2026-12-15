// src/__tests__/setup.ts
// Tích hợp @testing-library/jest-dom matchers vào Vitest
import '@testing-library/jest-dom';

// Node 22+ giữ sẵn globalThis.localStorage (undefined nếu thiếu --localstorage-file)
// và jsdom 29 trên Node mới trả window.localStorage = undefined.
// Cấp một Storage in-memory để test dùng được localStorage.
const store = new Map<string, string>();
const memoryStorage: Storage = {
  get length() { return store.size; },
  clear: () => store.clear(),
  getItem: (key) => store.get(key) ?? null,
  key: (index) => Array.from(store.keys())[index] ?? null,
  removeItem: (key) => { store.delete(key); },
  setItem: (key, value) => { store.set(key, value); },
};

if (typeof globalThis.localStorage === 'undefined') {
  Object.defineProperty(globalThis, 'localStorage', { value: memoryStorage, configurable: true });
}
if (globalThis.window && !globalThis.window.localStorage) {
  Object.defineProperty(globalThis.window, 'localStorage', { value: memoryStorage, configurable: true });
}
