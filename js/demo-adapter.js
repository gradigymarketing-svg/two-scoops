// Demo backend: same API as the Firebase adapter, but data lives in this browser.
// - Open the app in two tabs to play as two people (each tab = one person), or
// - tap "Invite demo partner" to get a friendly bot (Vanilla) to practise with.
import { questionFor, todCard } from './decks.js';
import { toDateStr } from './util.js';

const KEY = 'ts_demo_db';
let tree = load();
const subs = new Set();
const BOT = 'bot-vanilla';

function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
function save() { localStorage.setItem(KEY, JSON.stringify(tree)); }
const parts = p => p.split('/').filter(Boolean);
const clone = v => (v === undefined ? null : JSON.parse(JSON.stringify(v)));

function getp(p) {
  let n = tree;
  for (const k of parts(p)) { if (n == null || typeof n !== 'object') return null; n = n[k]; }
  if (n === undefined || n === null) return null;
  if (typeof n === 'object' && !Object.keys(n).length) return null;
  return clone(n);
}
function setp(p, v) {
  const ks = parts(p);
  if (!ks.length) { tree = v || {}; return; }
  let n = tree;
  for (let i = 0; i < ks.length - 1; i++) {
    if (typeof n[ks[i]] !== 'object' || n[ks[i]] === null) n[ks[i]] = {};
    n = n[ks[i]];
  }
  const last = ks[ks.length - 1];
  if (v === null || v === undefined) delete n[last]; else n[last] = clone(v);
}
function notify() {
  for (const s of [...subs]) {
    let v = getp(s.path);
    if (s.last) {
      const e = Object.entries(v || {}).sort((a, b) => (a[1].ts || 0) - (b[1].ts || 0)).slice(-s.last);
      v = e.length ? Object.fromEntries(e) : null;
    }
    const j = JSON.stringify(v);
    if (j !== s.json) { s.json = j; queueMicrotask(() => subs.has(s) && s.cb(clone(v))); }
  }
}
window.addEventListener('storage', e => { if (e.key === KEY) { tree = load(); notify(); } });

// Each tab is its own "person" (sessionStorage), so two tabs = two phones.
const session = {
  get: k => sessionStorage.getItem('ts_' + k),
  set: (k, v) => sessionStorage.setItem('ts_' + k, v),
  del: k => sessionStorage.removeItem('ts_' + k),
};

const backend = {
  mode: 'demo',
  kv: session,
  uid: null,

  async init() {
    let uid = session.get('demo_uid');
    if (!uid) { uid = 'u' + Math.random().toString(36).slice(2, 10); session.set('demo_uid', uid); }
    backend.uid = uid;
    const room = session.get('room');
    if (room && getp(`rooms/${room}/members/${BOT}`)) startBot(room);
  },

  // --- mock accounts (demo only: skipped unless ?auth is in the URL) ---
  hasAccount() { return !!session.get('demo_email') || !new URLSearchParams(location.search).has('auth'); },
  email() { return session.get('demo_email') || ''; },
  isVerified() { return !new URLSearchParams(location.search).has('auth') || !!session.get('demo_verified'); },
  async resendVerification() { return true; },
  async syncVerified() { return backend.isVerified(); },
  async refreshVerified() { session.set('demo_verified', '1'); return true; }, // demo: pretend the link was clicked
  _accts() { try { return JSON.parse(localStorage.getItem('ts_demo_accts') || '{}'); } catch { return {}; } },
  async signUp(email, password) {
    const a = backend._accts();
    if (a[email]) { const e = new Error('exists'); e.code = 'auth/email-already-in-use'; throw e; }
    a[email] = { pw: password, uid: backend.uid };
    localStorage.setItem('ts_demo_accts', JSON.stringify(a));
    session.set('demo_email', email);
    return backend.uid;
  },
  async signIn(email, password) {
    const a = backend._accts()[email];
    if (!a || a.pw !== password) { const e = new Error('bad'); e.code = 'auth/invalid-credential'; throw e; }
    backend.uid = a.uid; session.set('demo_uid', a.uid); session.set('demo_email', email);
    return a.uid;
  },
  async resetPassword(email) { return true; },
  // demo: pretend the server confirmed payment
  async callFn(name, data) { return { demo: true }; },
  async signOut() { session.del('demo_email'); },

  async get(path) { return getp(path); },
  async set(path, val) { setp(path, val); save(); notify(); },
  async update(path, val) { for (const [k, v] of Object.entries(val)) setp(path + '/' + k, v); save(); notify(); },
  async remove(path) { setp(path, null); save(); notify(); },
  async push(path, val) {
    const key = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    setp(path + '/' + key, val); save(); notify(); return key;
  },
  on(path, cb, opts = {}) {
    const s = { path, cb, last: opts.last || 0, json: undefined };
    subs.add(s);
    let v = getp(path);
    if (s.last) {
      const e = Object.entries(v || {}).sort((a, b) => (a[1].ts || 0) - (b[1].ts || 0)).slice(-s.last);
      v = e.length ? Object.fromEntries(e) : null;
    }
    s.json = JSON.stringify(v);
    queueMicrotask(() => subs.has(s) && cb(clone(v)));
    return () => subs.delete(s);
  },
  async transaction(path, fn) {
    const cur = getp(path);
    const next = fn(cur);
    if (next === undefined) return cur;
    setp(path, next); save(); notify();
    return getp(path);
  },

  addBot(room) {
    setp(`rooms/${room}/members/${BOT}`, { name: 'Vanilla', avatar: '🍦', gender: 'f', joinedAt: Date.now() + 1, bot: true });
    // sample shared care summary so the demo shows the supporter view
    const ago = n => { const d = new Date(); d.setDate(d.getDate() - n); const p = x => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
    const nx = new Date(); nx.setDate(nx.getDate() + 4);
    setp(`rooms/${room}/care/${BOT}`, { on: true, ts: Date.now(), phase: 'pms', day: 24, daysToNext: 4, cycleLen: 28,
      nextStart: ago(-4), today: { date: ago(0), pain: '1', mood: 'tired', needs: ['chores', 'treat', 'hug'], ts: Date.now() },
      likes: { cravings: 'dark chocolate, masala chai', touch: 'cuddle', note: 'day 1 is my worst day' } });
    save(); notify(); startBot(room);
  },
  reset() { localStorage.removeItem(KEY); tree = {}; },
};

/* ---------------- demo bot ---------------- */
const running = new Set();
const pick = a => a[Math.floor(Math.random() * a.length)];

function snapSvg() {
  const bg = pick(['#FFE3EC', '#DDF7EC', '#FFF3C9', '#E8E1FF']);
  const sc = pick(['#FF9DB8', '#9BE3C7', '#FFD27D', '#B9A7FF']);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480"><rect width="480" height="480" fill="${bg}"/>
  <path d="M170 250 L240 420 L310 250Z" fill="#F2C27B" stroke="#C98A43" stroke-width="6"/>
  <circle cx="240" cy="215" r="82" fill="${sc}"/><circle cx="240" cy="140" r="64" fill="#fff" opacity=".85"/>
  <circle cx="240" cy="82" r="16" fill="#E2334F"/>
  <circle cx="218" cy="140" r="7" fill="#5B3A29"/><circle cx="262" cy="140" r="7" fill="#5B3A29"/>
  <path d="M222 160 q18 18 36 0" stroke="#5B3A29" stroke-width="6" fill="none" stroke-linecap="round"/></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function startBot(room) {
  if (running.has(room)) return;
  running.add(room);
  const base = `rooms/${room}`;
  const answered = new Set();
  let lastChat = Date.now();
  let humanUid = null;
  let lastPoke = Date.now();
  const replies = ['Aww 🥹', 'Haha same!', 'Tell me more 🍦', 'You\'re the sweetest scoop 💗', 'Okay but can we get ice cream later?', 'Miss you! (I\'m a bot, but still 😄)', 'Ooh nice one!'];

  backend.on(`${base}/members`, m => {
    humanUid = Object.keys(m || {}).find(u => u !== BOT) || null;
    if (!humanUid) return;
  });

  backend.on(`${base}/chat`, chat => {
    const last = Object.values(chat || {}).sort((a, b) => a.ts - b.ts).at(-1);
    if (last && last.uid !== BOT && last.ts > lastChat) {
      lastChat = last.ts;
      setTimeout(() => backend.push(`${base}/chat`, { uid: BOT, text: pick(replies), ts: Date.now() }), 1200);
      lastChat = Date.now() + 1500;
    }
  });


  const here = () => backend.set(`${base}/presence/${BOT}`, { ts: Date.now(), on: true });
  here(); setInterval(here, 20000);
  // Our Home: the bot wanders the house and answers emotes.
  {
    const spots = [[60, 100], [150, 120], [250, 100], [100, 320], [270, 300], [140, 150], [250, 60]];
    const move = () => { const [x, y] = pick(spots); backend.set(`${base}/world/pos/${BOT}`, { x, y, ts: Date.now() }); };
    move(); setInterval(move, 7000);
    let lastEmote = Date.now();
    backend.on(`${base}/world/emote`, e => {
      if (!e || e.by === BOT || e.ts <= lastEmote) return;
      lastEmote = e.ts;
      const back = { hug: 'hug', kiss: 'love', hold: 'hold', five: 'five', dance: 'dance', love: 'kiss', call: 'hug' }[e.k];
      if (back) setTimeout(() => { lastEmote = Date.now() + 100; backend.set(`${base}/world/emote`, { by: BOT, k: back, ts: Date.now() }); }, 1500);
    });
  }

  backend.on(`${base}/poke`, p => {
    if (p && p.from !== BOT && p.ts > lastPoke) {
      lastPoke = p.ts;
      setTimeout(() => { lastPoke = Date.now() + 100; backend.set(`${base}/poke`, { from: BOT, ts: Date.now() }); }, 1800);
    }
  });

  backend.on(`${base}/play`, async play => {
    if (!play || !play.game) return;
    const key = `${play.game}_${play.session}_${play.idx}`;
    if (play.game === 'tod') {
      const members = await backend.get(`${base}/members`) || {};
      const order = Object.entries(members).sort((a, b) => (a[1].joinedAt - b[1].joinedAt) || a[0].localeCompare(b[0])).map(e => e[0]);
      if (order[play.idx % order.length] !== BOT) return;
      const k2 = key + (play.card ? '_done' : '_pick');
      if (answered.has(k2)) return;
      answered.add(k2);
      if (!play.card) {
        setTimeout(() => {
          const type = Math.random() < 0.5 ? 'truth' : 'dare';
          backend.update(`${base}/play`, { card: { type, q: todCard(play.session, play.idx, type) } });
        }, 1500);
      } else {
        setTimeout(() => backend.transaction(`${base}/play`, cur =>
          cur && cur.idx === play.idx ? { ...cur, idx: cur.idx + 1, card: null, ts: Date.now() } : cur), 4500);
      }
      return;
    }
    if (answered.has(key)) return;
    answered.add(key);
    setTimeout(() => {
      const q = questionFor(play.game, play.session, play.idx);
      let ans;
      if (play.game === 'wyr') ans = { v: Math.random() < 0.5 ? 0 : 1 };
      else if (play.game === 'likely') ans = { v: Math.random() < 0.5 ? 'me' : 'you' };
      else if (play.game === 'nhie') ans = { v: Math.random() < 0.5 ? 'have' : 'never' };
      else ans = { self: Math.floor(Math.random() * q.opts.length), guess: Math.floor(Math.random() * q.opts.length) };
      backend.set(`${base}/answers/${key}/${BOT}`, { ...ans, ts: Date.now() });
    }, 1600);
  });

  // Daily scoop: bot posts one after you do.
  const checkSnap = async () => {
    if (!humanUid) return;
    const day = toDateStr();
    const mine = await backend.get(`${base}/snaps/${day}/${humanUid}`);
    const bots = await backend.get(`${base}/snaps/${day}/${BOT}`);
    if (mine && !bots) {
      setTimeout(() => backend.set(`${base}/snaps/${day}/${BOT}`, { img: snapSvg(), caption: 'Sending you a scoop 🍨', ts: Date.now() }), 1500);
    }
  };
  backend.on(`${base}/snaps`, checkSnap);

  // Late Night: bot sets a heat level and answers sealed cards.
  backend.on(`${base}/heat`, async heat => {
    const day = toDateStr();
    const h = heat && heat[day];
    if (h && Object.keys(h).some(u => u !== BOT) && !h[BOT]) setTimeout(() => backend.set(`${base}/heat/${day}/${BOT}`, { v: 2, ts: Date.now() }), 900);
  });
  backend.on(`${base}/answers`, ans => {
    Object.entries(ans || {}).forEach(([k, v]) => {
      if (!/^(ynm_|lwyr_|lnhie_)/.test(k) || v[BOT] || answered.has('x' + k)) return;
      answered.add('x' + k);
      const val = k.startsWith('ynm_') ? pick(['y', 'y', 'm', 'n']) : Math.random() < 0.5 ? 0 : 1;
      setTimeout(() => backend.set(`${base}/answers/${k}/${BOT}`, { v: val, ts: Date.now() }), 700);
    });
  });
  // keep the couple streak alive in the demo: bot is "active" whenever you are
  backend.on(`${base}/activity`, act => {
    const day = toDateStr();
    const d = act && act[day];
    if (d && Object.keys(d).some(u => u !== BOT) && !d[BOT]) setTimeout(() => backend.set(`${base}/activity/${day}/${BOT}`, { chat: true }), 600);
  });
}

export default backend;
