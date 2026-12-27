import { firebase } from './firebase.js';
let sdk; // set before the login screen shows, so the Google popup opens directly from the click
export async function watchAuth(cb) { sdk = await firebase(); sdk.au.onAuthStateChanged(sdk.auth, cb); }
export const signIn = (email, pw) => sdk.au.signInWithEmailAndPassword(sdk.auth, email, pw);
export const signUp = (email, pw) => sdk.au.createUserWithEmailAndPassword(sdk.auth, email, pw);
export const signInGoogle = () => sdk.au.signInWithPopup(sdk.auth, new sdk.au.GoogleAuthProvider());
export const resetPassword = email => sdk.au.sendPasswordResetEmail(sdk.auth, email);

// Clears the offline cache so the next person on this device cannot read it.
export async function signOut(confirmLoss, beforeLeave) {
  const { fs, au, db, auth } = sdk;
  const synced = await Promise.race([fs.waitForPendingWrites(db).then(() => true), new Promise(r => setTimeout(r, 4000, false))]);
  if (!synced && !confirmLoss()) return false;
  beforeLeave();
  await au.signOut(auth);
  try { await fs.terminate(db); await fs.clearIndexedDbPersistence(db); } catch (err) { console.warn(err); }
  return true;
}
