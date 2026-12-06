import { loadBackend } from './backend.js';
import { $, $$, esc, sha256, avHTML, agoText } from './util.js';
import './pwa.js';
import { mountWelcome } from './views/welcome.js';
import { mountAuth, mountVerify } from './views/auth.js';
import { mountHome } from './views/home.js';
import { mountHub, mountPlay } from './views/games.js';
import { mountChat } from './views/chat.js';
import { mountSnap } from './views/snap.js';
import { mountWheel } from './views/wheel.js';
import { mountSettings } from './views/settings.js';
import { mountCare } from './views/care.js';
import { mountOurs } from './views/ours.js';
import { mountSpicy } from './views/spicy.js';
import { mountLevels } from './views/levels.js';
import { mountPlan } from './views/plan.js';
import { mountGhar } from './views/ghar.js';
import { mountRewards } from './rewards.js';
import { mountStories } from './views/stories.js';
import { mountCards } from './views/cards.js';
import { mountJackrow } from './views/jackrow.js';
import { mountJackaroo } from './views/jackaroo.js';
import { applyTheme } from './theme.js';
import { makeAward } from './xp.js';

const S = {
  b: null, uid: null,
  me: { name: '', avatar: '🍓' },
  room: null, base: '',
  members: {}, meta: {}, order: [], partner: null, presence: {},
};
const stateListeners = new Set();
applyTheme();
let award = () => {};
let cleanup = null;
let roomOffs = [];
let unread = 0;

/* ---------- small helpers ---------- */
export function toast(msg, emoji = '🍦') {
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = `<span>${emoji}</span> ${esc(msg)}`;
  document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2800);
}
const nav = h => { location.hash = h; };

function recompute() {
  S.order = Object.entries(S.members)
    .sort((a, b) => ((a[1].joinedAt || 0) - (b[1].joinedAt || 0)) || a[0].localeCompare(b[0]))
    .map(e => e[0]);
  const pu = S.order.find(u => u !== S.uid);
  S.partner = pu ? { uid: pu, ...S.members[pu] } : null;
  if (S.members[S.uid]) S.me = { ...S.me, ...S.members[S.uid] };
}
function emit() {
  recompute();
  updateHeader();
  stateListeners.forEach(f => f());
}
function makeCtx() {
  return {
    S, b: S.b, me: S.uid, base: S.base,
    partnerUid: () => S.order.find(u => u !== S.uid) || null,
    partner: () => S.partner,
    nav, toast,
    award: (k, o) => award(k, o),
    watchState(fn) { stateListeners.add(fn); return () => stateListeners.delete(fn); },
    enterRoom,
    leaveRoom,
    updateHeader,
    partnerStatus, paintPresence,
  };
}

/* ---------- lock screen ---------- */
async function showLock() {
  const pin = S.b.kv.get('pin');
  if (!pin) return;
  if ($('#lock')) return;
  await new Promise(resolve => {
    const el = document.createElement('div');
    el.id = 'lock';
    el.innerHTML = `<div class="lock-box"><div class="lock-cone">🍦</div><h2>Two Scoops</h2><p>Enter your PIN</p>
      <div class="dots"><i></i><i></i><i></i><i></i></div>
      <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(k => `<button data-k="${k}" ${k === '' ? 'disabled' : ''}>${k}</button>`).join('')}</div></div>`;
    document.body.appendChild(el);
    let val = '';
    const dots = $$('.dots i', el);
    el.addEventListener('click', async e => {
      const k = e.target.closest('button')?.dataset.k;
      if (k === undefined || k === '') return;
      if (k === '⌫') val = val.slice(0, -1);
      else if (val.length < 4) val += k;
      dots.forEach((d, i) => d.classList.toggle('on', i < val.length));
      if (val.length === 4) {
        if (await sha256(val) === pin) { el.remove(); resolve(); }
        else { el.classList.add('shake'); setTimeout(() => el.classList.remove('shake'), 400); val = ''; dots.forEach(d => d.classList.remove('on')); }
      }
    });
  });
}
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (S.b && hiddenAt && Date.now() - hiddenAt > 60000) showLock();
});

/* ---------- shell ---------- */
const TABS = [
  ['home', '🏠', 'Home'], ['games', '🎮', 'Play'], ['stories', '📖', 'Stories'], ['snap', '📸', 'Scoop'], ['care', '🌸', 'Care'], ['chat', '💬', 'Chat'], ['us', '⚙️', 'Us'],
];
function renderShell() {
  $('#app').innerHTML = `
    <header class="top"><span class="logo">Two Scoops</span><span class="pair" id="pair"></span></header>
    <main id="view"></main>
    <nav class="tabs">${TABS.map(([id, ic, label]) =>
      `<a href="#/${id}" data-tab="${id}"><span class="ic">${ic}</span><span>${label}</span>${id === 'chat' ? '<b class="badge" id="badge" hidden></b>' : ''}</a>`).join('')}</nav>`;
  updateHeader();
}
function updateHeader() {
  const p = $('#pair');
  if (p) p.innerHTML = `${avHTML(S.me, 'sm')} 💗 ${S.partner ? avHTML(S.partner, 'sm') + '<i class="pdot" data-pdot></i>' : '❔'}`;
  paintPresence();
}
function setBadge(n) {
  unread = n;
  const b = $('#badge');
  if (b) { b.hidden = !n; b.textContent = n > 9 ? '9+' : n; }
}

const VIEWS = {
  home: mountHome,
  games: mountHub,
  play: (el, ctx, rest) => mountPlay(el, ctx, rest[0]),
  chat: mountChat,
  snap: mountSnap,
  wheel: mountWheel,
  care: mountCare,
  ours: mountOurs,
  spicy: (el, ctx, rest) => mountSpicy(el, ctx, rest),
  levels: mountLevels,
  plus: mountPlan,
  ghar: mountGhar,
  rewards: mountRewards,
  stories: (el, ctx, rest) => mountStories(el, ctx, rest),
  cards: (el, ctx) => mountCards(el, ctx),
  jackrow: (el, ctx) => mountJackrow(el, ctx),
  jackaroo: (el, ctx) => mountJackaroo(el, ctx),
  us: mountSettings,
};
function route() {
  if (!S.room) return;
  const [name, ...rest] = (location.hash.replace(/^#\/?/, '') || 'home').split('/');
  if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
  const el = $('#view');
  el.innerHTML = '';
  window.scrollTo(0, 0);
  const view = VIEWS[name] || VIEWS.home;
  try { cleanup = view(el, makeCtx(), rest) || null; } catch (e) { console.error(e); el.innerHTML = `<p class="err">Something went wrong: ${esc(e.message)}</p>`; }
  const tab = name === 'play' || name === 'wheel' || name === 'spicy' || name === 'cards' || name === 'jackrow' || name === 'jackaroo' ? 'games' : name === 'ours' || name === 'levels' ? 'home' : name === 'plus' ? 'us' : name === 'ghar' || name === 'rewards' ? 'home' : name;
  $$('.tabs a').forEach(a => a.classList.toggle('active', a.dataset.tab === tab));
  paintPresence();
  if (name === 'chat') { S.b.kv.set('lastread', String(Date.now())); setBadge(0); }
}
window.addEventListener('hashchange', route);

/* ---------- online / offline status ---------- */
let beatT = null;
const showPresence = () => !S.b || S.b.kv.get('showpresence') !== '0';
function beat(visible = document.visibilityState !== 'hidden') {
  if (!S.room || !S.uid) return;
  S.b.set(`${S.base}/presence/${S.uid}`, { ts: Date.now(), on: !!(visible && showPresence()) }).catch(() => {});
}
function startPresence() {
  stopPresence(); beat();
  beatT = setInterval(() => beat(), 25000);
}
function stopPresence() { if (beatT) clearInterval(beatT); beatT = null; }
document.addEventListener('visibilitychange', () => beat());
window.addEventListener('pagehide', () => beat(false));
function partnerStatus() {
  const pu = S.order.find(u => u !== S.uid);
  const p = pu && S.presence[pu];
  const online = !!(p && p.on && Date.now() - p.ts < 70000);
  return { online, ts: p ? p.ts : 0, known: !!p };
}
function paintPresence() {
  const st = partnerStatus();
  $$('[data-pdot]').forEach(n => n.classList.toggle('on', st.online));
  $$('[data-ptext]').forEach(n => { n.textContent = !S.partner ? '' : st.online ? 'Online now' : st.known ? `Last seen ${agoText(st.ts)}` : 'Not seen yet'; n.classList.toggle('online', st.online); });
}
setInterval(paintPresence, 20000);

/* ---------- room lifecycle ---------- */
async function enterRoom(code) {
  roomOffs.forEach(f => f()); roomOffs = [];
  S.room = code; S.base = `rooms/${code}`;
  award = makeAward(S, toast);
  S.b.kv.set('room', code);
  const first = { members: false, meta: false };
  await new Promise(resolve => {
    const done = k => { first[k] = true; if (first.members && first.meta) resolve(); };
    roomOffs.push(S.b.on(`${S.base}/members`, m => { S.members = m || {}; emit(); done('members'); }));
    roomOffs.push(S.b.on(`${S.base}/meta`, m => { S.meta = m || {}; emit(); done('meta'); }));
  });
  roomOffs.push(S.b.on(`${S.base}/presence`, v => { S.presence = v || {}; paintPresence(); }, { onError: () => {} }));
  startPresence(); roomOffs.push(stopPresence);
  // chat badge
  roomOffs.push(S.b.on(`${S.base}/chat`, data => {
    const last = Number(S.b.kv.get('lastread') || 0);
    const n = Object.values(data || {}).filter(m => m.uid !== S.uid && m.ts > last).length;
    if (location.hash.startsWith('#/chat')) { S.b.kv.set('lastread', String(Date.now())); setBadge(0); } else setBadge(n);
  }, { last: 60 }));
  // thinking-of-you pokes
  roomOffs.push(S.b.on(`${S.base}/poke`, p => {
    if (!p || p.from === S.uid) return;
    const seen = Number(S.b.kv.get('lastpoke') || 0);
    if (p.ts > seen && Date.now() - p.ts < 86400000) {
      S.b.kv.set('lastpoke', String(p.ts));
      toast(`${S.partner ? S.partner.name : 'Your partner'} is thinking of you 💗`, '💗');
      heartBurst();
    }
  }));
  // sweet care nudges from the partner
  roomOffs.push(S.b.on(`${S.base}/nudge`, all => {
    const n = Object.values(all || {}).sort((a, b) => (a.ts || 0) - (b.ts || 0)).at(-1);
    if (!n || n.from === S.uid) return;
    const seen = Number(S.b.kv.get('lastnudge') || 0);
    if (n.ts > seen && Date.now() - n.ts < 86400000) {
      S.b.kv.set('lastnudge', String(n.ts));
      toast(`${S.partner ? S.partner.name : 'Your partner'}: ${n.text}`, n.emoji || '💗');
      heartBurst();
    }
  }, { last: 1 }));
  renderShell();
  route();
}
function heartBurst() {
  const box = document.createElement('div');
  box.className = 'confetti';
  for (let i = 0; i < 14; i++) {
    const s = document.createElement('span');
    s.textContent = i % 3 ? '💗' : '🍓';
    s.style.left = 10 + Math.random() * 80 + '%';
    s.style.animationDelay = Math.random() * 0.4 + 's';
    s.style.fontSize = 22 + Math.random() * 20 + 'px';
    box.appendChild(s);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 2800);
}
async function leaveRoom() {
  try { await S.b.remove(`${S.base}/full`); } catch (e) { console.warn(e); }
  try { await S.b.remove(`${S.base}/members/${S.uid}`); } catch (e) { console.warn(e); }
  S.b.kv.del('room');
  roomOffs.forEach(f => f()); roomOffs = [];
  if (cleanup) { cleanup(); cleanup = null; }
  location.hash = '';
  location.reload();
}

/* ---------- boot ---------- */
async function boot() {
  const app = $('#app');
  app.innerHTML = `<div class="splash"><div class="splash-cone">🍦</div><p>Scooping…</p></div>`;
  try {
    S.b = await loadBackend();
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="splash"><div class="splash-cone">😢</div><p>Couldn't connect.<br><small>${esc(e.message || e)}</small></p><p><small>Check firebase-config.js and that Email/Password sign-in is enabled.</small></p></div>`;
    return;
  }
  if (!S.b.hasAccount()) await new Promise(res => mountAuth(app, S.b, res));
  if (!S.b.isVerified()) {
    try { await S.b.syncVerified(); /* maybe verified in another tab */ } catch (e) { console.warn(e); }
    if (!S.b.isVerified()) await new Promise(res => mountVerify(app, S.b, res));
  }
  S.uid = S.b.uid;
  window.__scoops = { S }; // handy for debugging in dev tools
  S.me.name = S.b.kv.get('name') || '';
  S.me.avatar = S.b.kv.get('avatar') || '🍓';
  await showLock();

  const saved = S.b.kv.get('room');
  if (saved) {
    const mem = await S.b.get(`rooms/${saved}/members/${S.uid}`);
    if (mem) { await enterRoom(saved); return; }
    S.b.kv.del('room');
  }
  const joinCode = new URLSearchParams(location.search).get('join') || '';
  mountWelcome($('#app'), { ...makeCtx(), joinCode }, enterRoom);
}
boot();

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
