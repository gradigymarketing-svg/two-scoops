// Real backend: Firebase Realtime Database + Anonymous Auth (free Spark plan).
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getDatabase, ref, get as fbGet, set as fbSet, update as fbUpdate, push as fbPush,
  remove as fbRemove, onValue, runTransaction, query, limitToLast,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

let db, auth;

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
    const app = initializeApp(cfg);
    auth = getAuth(app);
    db = getDatabase(app);
    await new Promise((resolve, reject) => {
      const off = onAuthStateChanged(auth, async user => {
        if (user) { off(); backend.uid = user.uid; resolve(); }
        else { try { await signInAnonymously(auth); } catch (e) { reject(e); } }
      });
    });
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
