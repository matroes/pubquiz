import { firebaseConfig } from './config.js?v=20261223g';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInAnonymously, signInWithPopup, GoogleAuthProvider, signOut,
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {
  getDatabase, ref, get, set, update, remove, onValue, serverTimestamp, goOffline, goOnline,
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js';

export const configured = !!firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith('VUL') && !!firebaseConfig.databaseURL;

let app, auth, db;
if (configured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getDatabase(app);
}

export { auth, db, ref, get, set, update, remove, onValue, serverTimestamp, onAuthStateChanged, signInAnonymously, signOut };
// The root must be ref(db) without a path: ref(db, '') is refused by Firebase.
export const r = path => (path && path !== '/' ? ref(db, path) : ref(db));
export const disconnect = () => { if (db) goOffline(db); };
export const reconnect = () => { if (db) goOnline(db); };
// true / false: is there a connection with the database right now?
export const onConnected = fn => { if (configured) onValue(ref(db, '.info/connected'), snap => fn(snap.val() === true)); };
export const loginWithGoogle = () => signInWithPopup(auth, new GoogleAuthProvider());

// Difference between this device's clock and the Firebase server clock (ms), for fair timers.
export let serverOffset = 0;
if (configured) onValue(ref(db, '.info/serverTimeOffset'), snap => { serverOffset = Number(snap.val()) || 0; });
export const serverNow = () => Date.now() + serverOffset;
