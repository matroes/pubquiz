import { firebaseConfig } from './config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import {
  getAuth, onAuthStateChanged, signInAnonymously, signInWithPopup, GoogleAuthProvider, signOut,
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import {
  getDatabase, ref, get, set, update, remove, onValue,
} from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js';

export const configured = !!firebaseConfig.apiKey && !firebaseConfig.apiKey.startsWith('VUL') && !!firebaseConfig.databaseURL;

let app, auth, db;
if (configured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getDatabase(app);
}

export { auth, db, ref, get, set, update, remove, onValue, onAuthStateChanged, signInAnonymously, signOut };
export const r = path => ref(db, path);
export const loginWithGoogle = () => signInWithPopup(auth, new GoogleAuthProvider());
