// Per-user realtime sync. Only documents that changed are written.
import { firebase } from '../firebase.js';
import { toDocs, fromDocs, stable } from '../model.js';

export async function connectCloud(uid, { onData, onStatus }) {
  const { fs, db } = await firebase();
  const userRef = fs.doc(db, 'users', uid);
  const monthsRef = fs.collection(db, 'users', uid, 'months');
  const known = new Map(); // doc id ('' = settings) -> JSON Firestore currently has
  let settings, months, timer, loaded = false, failed = false;

  function update() {
    if (!settings || !months) return;
    const cached = settings.metadata.fromCache || months.metadata.fromCache;
    // An empty cache does not prove the account is empty. Wait, or an edit could overwrite real data.
    if (!loaded && cached && (!settings.exists() || (months.empty && navigator.onLine))) return;
    loaded = true;
    const data = Object.fromEntries(months.docs.map(d => [d.id, d.data()]));
    known.clear();
    if (settings.exists()) known.set('', stable(settings.data()));
    for (const [id, m] of Object.entries(data)) known.set(id, stable(m));
    onData(fromDocs(settings.data(), data), !settings.exists() && months.empty);
    const pending = settings.metadata.hasPendingWrites || months.metadata.hasPendingWrites;
    onStatus(failed ? 'error' : !navigator.onLine ? 'offline' : pending ? 'saving' : 'saved');
  }
  // Both listeners fire for one batch; wait for both before rebuilding state.
  const queue = () => { clearTimeout(timer); timer = setTimeout(update); };
  const deny = err => { console.error(err); onStatus('denied'); };
  const opts = { includeMetadataChanges: true };
  const offs = [
    fs.onSnapshot(userRef, opts, s => { settings = s; queue(); }, deny),
    fs.onSnapshot(monthsRef, opts, s => { months = s; queue(); }, deny),
  ];
  addEventListener('online', queue);
  addEventListener('offline', queue);

  return {
    save(state) {
      const docs = toDocs(state);
      const next = new Map([['', docs.settings], ...Object.entries(docs.months)]);
      const ref = id => id ? fs.doc(monthsRef, id) : userRef;
      const batch = fs.writeBatch(db);
      let changes = 0;
      failed = false;
      for (const [id, data] of next) {
        const json = stable(data);
        if (known.get(id) === json) continue;
        batch.set(ref(id), JSON.parse(json)); known.set(id, json); changes++;
      }
      for (const id of [...known.keys()]) if (!next.has(id)) { batch.delete(ref(id)); known.delete(id); changes++; }
      // Not awaited: it only settles after the server replies, which never happens while offline.
      if (changes) batch.commit().catch(err => { console.error(err); failed = true; onStatus('error'); });
    },
    stop() { clearTimeout(timer); offs.forEach(off => off()); },
  };
}
