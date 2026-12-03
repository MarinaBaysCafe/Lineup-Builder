// Data lives in one doc: lineups/{TEAM_ID} { staff, shifts, schedule }
// localStorage is kept as an offline cache and load fallback.
import { localAdapter } from './localAdapter.js';
import { firebase } from '../firebase.js';

const TEAM_ID = 'marina-bay';
const ref = async () => { const f = await firebase(); return { fs: f.fs, ref: f.fs.doc(f.db, 'lineups', TEAM_ID) }; };

export const firestoreAdapter = {
  async load() {
    try {
      const { fs, ref: r } = await ref();
      const snap = await fs.getDoc(r);
      if (snap.exists()) { const d = snap.data(); await localAdapter.save(d); return d; }
    } catch (err) { console.warn('Firestore load failed, using local cache', err); }
    return localAdapter.load();
  },
  async save(state) {
    await localAdapter.save(state);
    const { fs, ref: r } = await ref();
    await fs.setDoc(r, JSON.parse(JSON.stringify(state))); // throws on failure so the UI can warn
  },
};
