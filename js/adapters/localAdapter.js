import { STORAGE_KEY } from '../config.js';
// Adapter contract: async load() -> state|null, async save(state)
export const localAdapter = {
  async load() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { return null; }
  },
  async save(state) { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); },
};
