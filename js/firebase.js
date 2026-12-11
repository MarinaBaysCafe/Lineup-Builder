// Single Firebase init shared by auth and Firestore (CDN modules, no bundler).
const V = '10.12.0';
const CFG = {
  apiKey: 'AIzaSyAZLxSYJ89m4K3nK4hAvP1uOxq7BeOPZWY',
  authDomain: 'mbc-data-e96f2.firebaseapp.com',
  projectId: 'mbc-data-e96f2',
  storageBucket: 'mbc-data-e96f2.firebasestorage.app',
  messagingSenderId: '525687738079',
  appId: '1:525687738079:web:6f1f6fa73f58aa85dd236a',
};
let ready;
export function firebase() {
  ready ??= (async () => {
    const base = `https://www.gstatic.com/firebasejs/${V}/`;
    const [{ initializeApp }, fs, au] = await Promise.all([
      import(base + 'firebase-app.js'), import(base + 'firebase-firestore.js'), import(base + 'firebase-auth.js'),
    ]);
    const app = initializeApp(CFG);
    return { fs, au, db: fs.initializeFirestore(app, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) }), auth: au.getAuth(app) };
  })();
  return ready;
}
