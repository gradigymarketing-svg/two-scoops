// "Our Home": a small walkable house for the two of you (prototype, one house, four rooms).
// Both partners appear as avatars. Couple interactions: hug, kiss, hold hands, high five, dance,
// call "come here", sit on the sofa, cook dinner together, fridge notes, water the plant.
// Data (all under rooms/<room>/world): pos/<uid> {x,y,ts}, emote {by,k,ts}, note {text,by,ts},
// cook {by,ts,done,day}, plant {n,last}. Works asynchronously: your partner's last place is shown when they're away.
import { esc, toDateStr } from '../util.js';
const imgs = new Map();
const photoImg = m => { if (!m || !m.photo) return null; let i = imgs.get(m.photo); if (!i) { i = new Image(); i.src = m.photo; imgs.set(m.photo, i); } return i.complete && i.naturalWidth ? i : null; };

const W = 320, H = 400, SPEED = 95;
const ROOMS = [
  { id: 'kitchen', name: 'Kitchen', x: 192, y: 0, w: 128, h: 200, c: '#fff1d6' },
  { id: 'living', name: 'Living room', x: 0, y: 0, w: 192, h: 200, c: '#ffe3ec' },
  { id: 'bedroom', name: 'Bedroom', x: 0, y: 200, w: 208, h: 200, c: '#e8e1ff' },
  { id: 'balcony', name: 'Balcony', x: 208, y: 200, w: 112, h: 200, c: '#dff6e8' },
];
// doors between consecutive rooms in the chain kitchen - living - bedroom - balcony
const DOORS = [{ x: 192, y: 100, v: true }, { x: 100, y: 200, v: false }, { x: 208, y: 300, v: true }];
const SPOTS = [
  { id: 'sofa', e: '🛋️', x: 60, y: 80, label: 'Sit on the sofa', k: 'cozy' },
  { id: 'tv', e: '📺', x: 150, y: 34, label: 'Watch a movie', k: 'tv' },
  { id: 'stove', e: '🍳', x: 252, y: 36, label: 'Cook together', k: 'cook' },
  { id: 'fridge', e: '🧊', x: 296, y: 104, label: 'Fridge note', k: 'note' },
  { id: 'table', e: '🪑', x: 240, y: 156, label: '', k: '' },
  { id: 'bed', e: '🛏️', x: 70, y: 312, label: 'Cuddle in bed', k: 'sleep' },
  { id: 'plant', e: '🪴', x: 264, y: 330, label: 'Water the plant', k: 'water' },
];
const EMOTES = {
  hug: ['🤗', 'sent you a hug'], kiss: ['😘', 'blew you a kiss'], hold: ['🤝', 'wants to hold hands'],
  five: ['🙌', 'gave you a high five'], dance: ['💃', 'is dancing'], love: ['💗', 'sent you love'],
  call: ['📣', 'is calling you: come here!'], cozy: ['🛋️', 'is on the sofa'], tv: ['🍿', 'is watching a movie'],
  sleep: ['😴', 'is in bed'], water: ['💧', 'watered the plant'], cook: ['🍛', 'finished dinner'],
};
const BAR = ['hug', 'kiss', 'hold', 'five', 'dance', 'love', 'call'];
const SWEET = ['hug', 'kiss', 'hold', 'love', 'five', 'dance'];

const roomAt = (x, y) => ROOMS.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) || ROOMS[1];
const chainIx = r => ({ kitchen: 0, living: 1, bedroom: 2, balcony: 3 }[r.id]);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function pathTo(from, to) {
  const a = chainIx(roomAt(from.x, from.y)), z = chainIx(roomAt(to.x, to.y));
  const pts = [];
  if (a < z) for (let i = a; i < z; i++) pts.push({ x: DOORS[i].x, y: DOORS[i].y });
  else for (let i = a - 1; i >= z; i--) pts.push({ x: DOORS[i].x, y: DOORS[i].y });
  pts.push(to);
  return pts;
}

export function mountGhar(el, ctx) {
  const { S, b, base, me } = ctx;
  const offs = [];
  const pu = ctx.partnerUid();
  const mePos = { x: S.order && S.order[0] === me ? 80 : 130, y: 150 };
  const partner = { x: 130, y: 150, tx: 130, ty: 150, ts: 0, seen: false };
  let path = [], lastSend = 0, moved = false;
  let note = null, cook = null, plant = null;
  let emotes = {}; // uid -> {k, until}
  let particles = [];
  let seenEmote = null;
  const partnerName = () => (ctx.partner() && ctx.partner().name) || 'Your partner';
  const partnerAv = () => (ctx.partner() && ctx.partner().avatar) || '❔';
  const today = toDateStr();

  el.innerHTML = `<section class="card ghar-card"><div class="ghar-head"><b>🏡 Our Home</b><span class="muted tiny" id="gstatus"></span></div>
    <canvas id="gc" class="ghar" aria-label="Our home: tap to walk"></canvas>
    <div id="gctx" class="ghar-ctx"></div>
    <div class="ghar-emotes" id="gbar">${BAR.map(k => `<button data-k="${k}" title="${EMOTES[k][1]}"><span>${EMOTES[k][0]}</span><small>${k === 'hold' ? 'hands' : k === 'five' ? 'high 5' : k === 'call' ? 'come here' : k}</small></button>`).join('')}</div>
    <p class="muted tiny center" style="margin:10px 0 0">Tap the floor to walk. Walk next to things to use them. Your partner sees everything, even when they join later.</p></section>
    <p class="center"><a href="#/home" class="muted tiny">← Back</a></p>`;
  const cv = el.querySelector('#gc'), g = cv.getContext('2d');
  const fit = () => { const w = Math.min(el.clientWidth - 36, 420) || 320; const d = window.devicePixelRatio || 1; cv.style.width = w + 'px'; cv.style.height = (w * H / W) + 'px'; cv.width = W * d * (w / W); cv.height = H * d * (w / W); g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); };
  fit(); window.addEventListener('resize', fit);

  /* ---- sync ---- */
  function sendPos(force) {
    const now = Date.now();
    if (!force && now - lastSend < 450) return;
    lastSend = now;
    b.set(`${base}/world/pos/${me}`, { x: Math.round(mePos.x), y: Math.round(mePos.y), ts: now }).catch(() => {});
  }
  if (pu) offs.push(b.on(`${base}/world/pos`, v => {
    const p = v && v[pu]; if (!p) return;
    partner.tx = p.x; partner.ty = p.y; partner.ts = p.ts;
    if (!partner.seen) { partner.x = p.x; partner.y = p.y; partner.seen = true; }
  }, { onError: () => {} }));
  offs.push(b.on(`${base}/world/emote`, v => {
    if (seenEmote === null) { seenEmote = v ? v.ts : 0; return; }
    if (!v || v.ts <= seenEmote) return;
    seenEmote = v.ts;
    if (v.by !== me && EMOTES[v.k]) react(v.by, v.k, true);
  }, { onError: () => {} }));
  offs.push(b.on(`${base}/world/note`, v => { note = v; draw(); }, { onError: () => {} }));
  offs.push(b.on(`${base}/world/cook`, v => { cook = v; }, { onError: () => {} }));
  offs.push(b.on(`${base}/world/plant`, v => { plant = v; }, { onError: () => {} }));
  const hb = setInterval(() => sendPos(true), 15000);
  sendPos(true);

  /* ---- interactions ---- */
  function burst(x, y, em = '💗') { for (let i = 0; i < 8; i++) particles.push({ x, y, vx: (Math.random() - .5) * 60, vy: -20 - Math.random() * 40, t: 0, e: em }); }
  function react(by, k, incoming) {
    const e = EMOTES[k]; if (!e) return;
    emotes[by] = { k, until: performance.now() + 3000 };
    const p = by === me ? mePos : partner;
    if (SWEET.includes(k) && partner.seen && pu && dist(mePos, partner) < 80) burst((mePos.x + partner.x) / 2, (mePos.y + partner.y) / 2, k === 'kiss' ? '💋' : '💗');
    else if (SWEET.includes(k)) burst(p.x, p.y - 10, e[0]);
    if (incoming) ctx.toast(`${partnerName()} ${e[1]} ${e[0]}`, e[0]);
  }
  async function send(k) {
    react(me, k, false);
    try { await b.set(`${base}/world/emote`, { by: me, k, ts: Date.now() }); seenEmote = Date.now(); } catch (e) { ctx.toast('Could not send', '⚠️'); }
    if (SWEET.includes(k) || k === 'call') ctx.award('care');
  }
  const cookState = () => (cook && cook.day === today ? cook : null);
  async function useSpot(s) {
    if (s.k === 'note') {
      const t = prompt('Leave a note on the fridge (80 characters):', '');
      if (t && t.trim()) { await b.set(`${base}/world/note`, { text: t.trim().slice(0, 80), by: me, ts: Date.now() }); ctx.award('note'); ctx.toast('Note stuck on the fridge 🧲'); }
    } else if (s.k === 'cook') {
      const c = cookState();
      if (!c) { await b.set(`${base}/world/cook`, { by: me, ts: Date.now(), done: false, day: today }); ctx.toast(`Dinner started! Ask ${partnerName()} to help 🍳`); }
      else if (!c.done && c.by !== me) { await b.set(`${base}/world/cook`, { ...c, done: true, with: me }); ctx.award('care'); burst(252, 60, '🍛'); ctx.toast('You cooked dinner together! 🍛', '🍛'); send('cook'); }
      else if (!c.done) ctx.toast(`Waiting for ${partnerName()} to help you cook ⏳`);
      else ctx.toast('Dinner is on the table already 🍛');
    } else if (s.k === 'water') {
      const n = ((plant && plant.n) || 0) + 1;
      await b.set(`${base}/world/plant`, { n, last: Date.now() }); send('water');
    } else send(s.k);
  }
  const labelFor = s => {
    if (s.k === 'cook') { const c = cookState(); return !c ? 'Start cooking dinner' : c.done ? 'Dinner is ready 🍛' : c.by === me ? 'Waiting for help…' : 'Help cook dinner!'; }
    return s.label;
  };
  const nearSpot = () => SPOTS.find(s => s.label && dist(mePos, s) < 42);
  let lastNear = '';
  function renderCtx() {
    const s = nearSpot(), key = s ? s.id + labelFor(s) : '';
    if (key === lastNear) return; lastNear = key;
    const box = el.querySelector('#gctx');
    box.innerHTML = s ? `<button class="btn small" id="gact">${s.e} ${esc(labelFor(s))}</button>` : '<span class="muted tiny">Walk next to the sofa, stove, fridge, bed or plant to use them.</span>';
    box.querySelector('#gact')?.addEventListener('click', () => useSpot(s));
  }

  /* ---- input ---- */
  cv.addEventListener('pointerdown', e => {
    const r = cv.getBoundingClientRect();
    const to = { x: Math.max(12, Math.min(W - 12, (e.clientX - r.left) * W / r.width)), y: Math.max(12, Math.min(H - 12, (e.clientY - r.top) * H / r.height)) };
    const s = SPOTS.find(sp => sp.label && Math.hypot(to.x - sp.x, to.y - sp.y) < 24);
    if (s) { to.x = s.x; to.y = s.y + 26; }
    path = pathTo(mePos, to);
  });
  el.querySelector('#gbar').addEventListener('click', e => { const k = e.target.closest('button')?.dataset.k; if (k) send(k); });

  /* ---- drawing ---- */
  function wallLine(x1, y1, x2, y2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  function avatar(x, y, mem, name, alpha, tag, key) {
    const em = mem.avatar || '❔';
    const t = performance.now() / 300;
    const bob = Math.sin(t + x) * 1.5;
    g.globalAlpha = alpha;
    g.fillStyle = 'rgba(0,0,0,.12)'; g.beginPath(); g.ellipse(x, y + 12, 11, 4, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.strokeStyle = '#ff7aa5'; g.lineWidth = 2; g.beginPath(); g.arc(x, y + bob, 15, 0, 7); g.fill(); g.stroke();
    const pi = photoImg(mem);
    if (pi) { g.save(); g.beginPath(); g.arc(x, y + bob, 13, 0, 7); g.clip(); g.drawImage(pi, x - 13, y + bob - 13, 26, 26); g.restore(); }
    else { g.font = '19px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(em, x, y + bob + 1); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 10px sans-serif'; g.fillStyle = '#5b3a29'; g.fillText(name + (tag || ''), x, y + 28);
    const em2 = emotes[key];
    if (em2 && em2.until > performance.now()) { const f = (em2.until - performance.now()) / 3000; g.font = '26px serif'; g.globalAlpha = Math.min(1, f * 2); g.fillText(EMOTES[em2.k][0], x, y - 26 - (1 - f) * 14); }
    g.globalAlpha = 1;
  }
  function draw() {
    g.clearRect(0, 0, W, H);
    for (const r of ROOMS) { g.fillStyle = r.c; g.fillRect(r.x, r.y, r.w, r.h); g.fillStyle = 'rgba(0,0,0,.04)'; for (let i = r.x; i < r.x + r.w; i += 32) g.fillRect(i, r.y, 16, r.h); }
    g.strokeStyle = '#a07a63'; g.lineWidth = 5; g.lineCap = 'round';
    g.strokeRect(2.5, 2.5, W - 5, H - 5);
    for (const [i, d] of DOORS.entries()) {
      const L = 16;
      if (i === 0) { wallLine(192, 0, 192, d.y - L); wallLine(192, d.y + L, 192, 200); }
      if (i === 1) { wallLine(0, 200, d.x - L, 200); wallLine(d.x + L, 200, 208, 200); wallLine(208, 200, 320, 200); }
      if (i === 2) { wallLine(208, 200, 208, d.y - L); wallLine(208, d.y + L, 208, 400); }
    }
    g.font = 'bold 10px sans-serif'; g.fillStyle = 'rgba(91,58,41,.45)'; g.textAlign = 'left';
    for (const r of ROOMS) g.fillText(r.name.toUpperCase(), r.x + 10, r.y + 16);
    g.font = '30px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000';
    for (const s of SPOTS) {
      let e = s.e;
      if (s.id === 'stove' && cookState() && !cookState().done) e = '🍲';
      if (s.id === 'table' && cookState() && cookState().done) e = '🍛';
      if (s.id === 'plant') { const n = (plant && plant.n) || 0; e = n < 3 ? '🌱' : n < 8 ? '🪴' : '🌸'; }
      g.fillText(e, s.x, s.y);
    }
    if (note) { g.font = '11px sans-serif'; g.fillStyle = '#fff6a8'; g.fillRect(268, 126, 46, 34); g.fillStyle = '#5b3a29'; g.font = '8px sans-serif'; g.textAlign = 'left'; const words = note.text.slice(0, 40); g.fillText(words.slice(0, 10), 271, 138); g.fillText(words.slice(10, 20), 271, 148); g.fillText(words.slice(20, 30), 271, 158); }
    const act = partner.seen && Date.now() - partner.ts < 45000;
    if (pu && partner.seen) avatar(partner.x, partner.y, ctx.partner() || {}, partnerName(), act ? 1 : .45, act ? '' : ' 💤', pu);
    avatar(mePos.x, mePos.y, S.me, 'You', 1, '', me);
    for (const p of particles) { g.globalAlpha = Math.max(0, 1 - p.t); g.font = '16px serif'; g.textAlign = 'center'; g.fillText(p.e, p.x, p.y); }
    g.globalAlpha = 1;
    g.textAlign = 'left';
  }

  let last = performance.now(), raf = 0, stat = '';
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (path.length) {
      const t = path[0], d = dist(mePos, t), step = SPEED * dt;
      if (d <= step) { mePos.x = t.x; mePos.y = t.y; path.shift(); if (!path.length) { sendPos(true); moved = false; } }
      else { mePos.x += (t.x - mePos.x) / d * step; mePos.y += (t.y - mePos.y) / d * step; moved = true; sendPos(false); }
    }
    if (partner.seen) { const dx = partner.tx - partner.x, dy = partner.ty - partner.y, dd = Math.hypot(dx, dy); if (dd > 2) { const s = Math.min(dd, 120 * dt); partner.x += dx / dd * s; partner.y += dy / dd * s; } }
    for (const p of particles) { p.t += dt * .8; p.x += p.vx * dt; p.y += p.vy * dt; }
    particles = particles.filter(p => p.t < 1);
    draw(); renderCtx();
    const ns = !pu ? 'Invite your partner to share the house' : !partner.seen ? `${partnerName()} hasn't visited yet` : Date.now() - partner.ts < 45000 ? `${partnerName()} is in the ${roomAt(partner.tx, partner.ty).name.toLowerCase()}` : `${partnerName()} was last in the ${roomAt(partner.tx, partner.ty).name.toLowerCase()}`;
    if (ns !== stat) { stat = ns; el.querySelector('#gstatus').textContent = ns; }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  return () => { cancelAnimationFrame(raf); clearInterval(hb); window.removeEventListener('resize', fit); offs.forEach(o => { try { o && o(); } catch {} }); };
}
