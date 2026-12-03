import { firebase } from './firebase.js';
export async function watchAuth(cb) { const { au, auth } = await firebase(); au.onAuthStateChanged(auth, cb); }
export async function signIn(email, pw) { const { au, auth } = await firebase(); return au.signInWithEmailAndPassword(auth, email, pw); }
export async function signOut() { const { au, auth } = await firebase(); return au.signOut(auth); }
