// Real backend: Firebase Realtime Database + Email/Password Auth (free Spark plan).
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, onAuthStateChanged, EmailAuthProvider, linkWithCredential, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, sendPasswordResetEmail, sendEmailVerification, signOut as fbSignOut,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getDatabase, ref, get as fbGet, set as fbSet, update as fbUpdate, push as fbPush,
  remove as fbRemove, onValue, runTransaction, query, limitToLast,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

import { getFunctions, httpsCallable } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-functions.js';

let db, auth, fapp;

const kv = {
  get: k => localStorage.getItem('ts_' + k),
  set: (k, v) => localStorage.setItem('ts_' + k, v),
  del: k => localStorage.removeItem('ts_' + k),
};

const backend = {
  mode: 'firebase',
  kv,
  uid: null,

  async init(cfg) {
    const app = fapp = initializeApp(cfg);
    auth = getAuth(app);
    db = getDatabase(app);
    // wait for the persisted session (if any). No more anonymous sign-in for new people.
    await new Promise(resolve => {
      const off = onAuthStateChanged(auth, user => { off(); backend.uid = user ? user.uid : null; resolve(); });
    });
  },

  // --- accounts ---
  hasAccount() { return !!(auth.currentUser && !auth.currentUser.isAnonymous); },
  email() { return auth.currentUser ? auth.currentUser.email || '' : ''; },
  isVerified() { return !!(auth.currentUser && auth.currentUser.emailVerified); },
  resendVerification() { return sendEmailVerification(auth.currentUser); },
  // re-read the account and refresh the token so the database rules see email_verified
  async syncVerified() { return this.refreshVerified(); },
  async refreshVerified() {
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    return auth.currentUser.emailVerified;
  },
  async signUp(email, password) {
    const u = auth.currentUser;
    if (u && u.isAnonymous) {
      // keep the old uid (and its rooms) by upgrading the anonymous account
      await linkWithCredential(u, EmailAuthProvider.credential(email, password));
    } else {
      await createUserWithEmailAndPassword(auth, email, password);
    }
    backend.uid = auth.currentUser.uid;
    try { await sendEmailVerification(auth.currentUser); } catch (e) { console.warn(e); }
    return backend.uid;
  },
  async signIn(email, password) {
    await signInWithEmailAndPassword(auth, email, password);
    backend.uid = auth.currentUser.uid;
    return backend.uid;
  },
  resetPassword(email) { return sendPasswordResetEmail(auth, email); },
  async signOut() { await fbSignOut(auth); backend.uid = null; },

  // call a server function (billing). Needs the functions in /functions deployed.
  async callFn(name, data) {
    const r = await httpsCallable(getFunctions(fapp, 'asia-south1'), name)(data);
    return r.data;
  },

  async get(path) { return (await fbGet(ref(db, path))).val(); },
  set(path, val) { return fbSet(ref(db, path), val); },
  update(path, val) { return fbUpdate(ref(db, path), val); },
  remove(path) { return fbRemove(ref(db, path)); },
  async push(path, val) { const r = fbPush(ref(db, path)); await fbSet(r, val); return r.key; },

  // Listen to a node. opts: { last: N } to only load the newest N children, { onError }.
  on(path, cb, opts = {}) {
    const r = opts.last ? query(ref(db, path), limitToLast(opts.last)) : ref(db, path);
    return onValue(r, snap => cb(snap.val()), err => opts.onError && opts.onError(err));
  },

  async transaction(path, fn) {
    const res = await runTransaction(ref(db, path), fn);
    return res.snapshot.val();
  },
};

export default backend;
