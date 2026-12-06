import { esc, toDateStr, genId } from '../util.js';
import { plusCardHTML, bindPlusCard, plusState } from '../plus.js';
import { streakInfo } from '../xp.js';
import { HEAT, STOP_WORD, TRUTH, DARE, WYR, NHIE, CHALLENGES, DICE, YNM, PLAN, cardFor, pool } from '../spicy-decks.js';
import { shuffled } from '../decks.js';
import { POSES, poseSVG } from '../pose-art.js';

const GAME_LIST = [
  ['tod', '🎭', 'Truth or Dare', 'Take turns. Pass any card.'],
  ['wyr', '🍨', 'Spicy Would You Rather', 'Sealed picks, then the reveal.'],
  ['nhie', '🙈', 'Never Have I Ever', 'Admit it together.'],
  ['ynm', '🔓', 'Yes / No / Maybe', 'Private picks. Only shared yeses show.'],
  ['dice', '🎲', 'Love Dice', 'Roll an action, a place and a time.'],
  ['chal', '⏱️', 'Heat Challenges', 'Timed sweet challenges for two.'],
  ['pose', '🤍', 'Closeness Cards', 'Illustrated cards for slow, close moments.'],
  ['plan', '🕯️', 'Tonight\'s Plan', 'Builds a date night in one tap.'],
];
const TITLE = Object.fromEntries(GAME_LIST.map(g => [g[0], g[2]]));

export function mountSpicy(el, ctx, rest) {
  const { S, b, base, me } = ctx;
  const gameId = rest && rest[0];
  const offs = [];
  const today = toDateStr();
  let passes = {};
  const isPlus = () => plusState(passes).active;
  const FREE_MAX = 2; // Steamy (3) needs Plus
  let mine = null, theirs = null, late = null, theirAns = null, myAns = null;
  let ynmMine = {}, ynmResults = null, timer = null, planPick = null, theirOff = null, theirKey = null;
  const partner = () => ctx.partner();
  const pu = () => ctx.partnerUid();
  let needPlusHint = false;
  let actv = null;
  const streakNow = () => streakInfo(actv, S.order).streak;
  const oneDevice = () => b.kv.get('onephone') === '1';

  const cap = v => (v == null ? null : isPlus() ? v : Math.min(v, FREE_MAX));
  const effective = () => {
    if (oneDevice() && mine) return cap(mine.v);
    if (mine && theirs) return cap(Math.min(mine.v, theirs.v));
    return null;
  };

  /* ---------- gate ---------- */
  function gateHTML() {
    return `<section class="card center">
      <div style="font-size:46px">🌶️</div>
      <h2>Late Night</h2>
      <p class="muted">Flirty-to-steamy games for two adults. Everything is opt-in:</p>
      <ul class="plain left-list">
        <li>✋ Either of you can <b>pass</b> any card, no questions asked</li>
        <li>🍨 Safe word: <b>${STOP_WORD}</b>. Say it (or tap the button) and everything pauses</li>
        <li>🌡️ You each set a heat limit. Games only use the <b>lower</b> of the two</li>
      </ul>
      <button class="btn big" id="agree">I'm 18+ and we both want this</button>
      <a class="linkbtn" href="#/games">Not tonight</a>
    </section>`;
  }

  /* ---------- hub ---------- */
  function heatHTML() {
    const eff = effective();
    const pn = esc(partner()?.name || 'partner');
    return `<section class="card">
      <h3>🌡️ Heat dial <span class="muted tiny">for tonight</span></h3>
      <p class="muted tiny">Pick the most you're up for. Your partner can't see it until you've both chosen.</p>
      <div class="heat" id="heat">${HEAT.map(h => { const lock = h.id > FREE_MAX && !isPlus(); return `<button class="heatbtn ${mine && mine.v === h.id ? 'on' : ''} ${lock ? 'locked' : ''}" data-v="${h.id}"><span>${lock ? '🔒' : h.emoji}</span><b>${h.name}</b><small>${lock ? 'Plus' : h.blurb}</small></button>`; }).join('')}</div>
      ${eff ? `<p class="note">Tonight's level: <b>${HEAT[eff - 1].emoji} ${HEAT[eff - 1].name}</b> (the lower of your two picks)</p>`
        : mine ? `<p class="muted tiny">Waiting for ${pn} to pick. On one phone together? <button class="linkbtn" id="onep">Play at my level</button></p>` : ''}
    </section>`;
  }
  function hubHTML() {
    const eff = effective();
    return `<h2 class="page-title">Late Night 🌶️</h2>
    <div class="banner care" style="margin-top:0">🍨 Safe word: <b>${STOP_WORD}</b>. Pass any card anytime.</div>
    ${heatHTML()}
    ${isPlus() || !needPlusHint ? "" : plusCardHTML(passes, streakNow(), { reason: 'Unlock Steamy with Plus' })}
    <section class="tiles" style="${eff ? '' : 'opacity:.45;pointer-events:none'}">
      ${GAME_LIST.map(([id, ic, t, s], i) => `<a class="tile ${['pink', 'mint', 'vanilla', 'grape', 'rose', 'peach', 'pink'][i]}" href="#/spicy/${id}"><span>${ic}</span><b>${t}</b><small>${s}</small></a>`).join('')}
    </section>
    ${eff ? '' : '<p class="muted center tiny">Set your heat dial to unlock the games.</p>'}`;
  }

  /* ---------- shared card chrome ---------- */
  function shell(inner) {
    const eff = effective();
    return `<div class="play spicy">
      <div class="play-head"><a href="#/spicy" class="back">‹ Late Night</a><span>${esc(TITLE[gameId])}</span><span class="chip" style="font-size:11px">${eff ? HEAT[eff - 1].emoji : ''}</span></div>
      ${inner}
      <div class="row center-row" style="margin-top:14px"><button class="btn ghost small" id="sorbet">🍨 ${STOP_WORD}: pause</button></div>
    </div>`;
  }
  const startBtn = label => `<section class="card center"><p class="muted">Both screens follow the same card.</p><button class="btn big" id="start">${label || 'Start'}</button></section>`;
  const turnOrder = () => S.order;
  const whoseTurn = idx => { const o = turnOrder(); return o[idx % Math.max(1, o.length)]; };
  const nameOf = uid => uid === me ? 'You' : esc(S.members[uid]?.name || 'Partner');

  /* ---------- game renderers ---------- */
  function renderGame() {
    const eff = effective();
    if (!eff) { el.innerHTML = `<section class="card center"><p>Set your heat dial first.</p><a class="btn" href="#/spicy">Go to dial</a></section>`; return; }
    const L = late && late.game === gameId ? late : null;
    if (gameId === 'plan') return renderPlan();
    if (gameId === 'ynm') return renderYnm(eff);
    if (!L) { el.innerHTML = shell(startBtn()); bindShell(); el.querySelector('#start')?.addEventListener('click', startGame); return; }
    if (gameId === 'tod') return renderTod(L, eff);
    if (gameId === 'wyr' || gameId === 'nhie') return renderAnswerGame(L, eff);
    if (gameId === 'dice') return renderDice(L, eff);
    if (gameId === 'chal') return renderChal(L, eff);
    if (gameId === 'pose') return renderPose(L, eff);
  }
  function bindShell() {
    el.querySelector('#sorbet')?.addEventListener('click', async () => {
      await b.push(`${base}/nudge`, { from: me, emoji: '🍨', text: `${STOP_WORD}: let's pause and check in 💗`, ts: Date.now() });
      ctx.toast('Paused. Check in with each other 💗', '🍨');
    });
  }
  async function startGame() {
    await b.set(`${base}/late`, { game: gameId, seed: genId(5), idx: 0, by: me, ts: Date.now() });
  }
  async function nextCard(L, extra = {}) {
    const idx = L.idx;
    await b.transaction(`${base}/late`, cur => cur && cur.idx === idx ? { ...cur, idx: idx + 1, kind: null, ts: Date.now(), ...extra } : cur);
    ctx.award('spicy');
  }

  function renderTod(L, eff) {
    const who = whoseTurn(L.idx), mineTurn = who === me;
    let body;
    if (!L.kind) {
      body = mineTurn
        ? `<section class="card center"><h3>Your turn</h3><div class="row center-row"><button class="btn" data-k="truth">💬 Truth</button><button class="btn" data-k="dare">🔥 Dare</button></div></section>`
        : `<section class="card center"><h3>${nameOf(who)}'s turn</h3><p class="muted">Waiting for them to pick truth or dare…</p></section>`;
    } else {
      const text = cardFor(pool(L.kind === 'truth' ? TRUTH : DARE, eff), L.seed + L.kind, L.idx);
      body = `<section class="card tod ${L.kind}"><span class="chip">${L.kind === 'truth' ? '💬 Truth' : '🔥 Dare'} for ${nameOf(who)}</span><p class="deepq">${esc(text)}</p>
        <div class="row center-row"><button class="btn" id="done">Done ✓</button><button class="btn ghost" id="pass">Pass ✋</button></div></section>`;
    }
    el.innerHTML = shell(body); bindShell();
    el.querySelectorAll('[data-k]').forEach(x => x.addEventListener('click', () => b.update(`${base}/late`, { kind: x.dataset.k, ts: Date.now() })));
    el.querySelector('#done')?.addEventListener('click', () => nextCard(L));
    el.querySelector('#pass')?.addEventListener('click', () => nextCard(L, { passed: true }));
  }

  function renderAnswerGame(L, eff) {
    const isW = gameId === 'wyr';
    const deck = isW ? pool(WYR, eff) : pool(NHIE, eff);
    const q = cardFor(deck, L.seed, L.idx);
    const key = `l${gameId}_${L.seed}_${L.idx}`;
    syncTheirs(key);
    const opts = isW ? [q[0], q[1]] : ['I have 😏', 'Never 😇'];
    const mineA = myAns, th = theirAns;
    let inner = `<section class="card"><p class="deepq">${esc(isW ? 'Would you rather…' : q)}</p>
      ${opts.map((o, i) => `<button class="opt ${mineA && mineA.v === i ? 'a' : ''}" data-v="${i}" ${mineA ? 'disabled' : ''}>${esc(o)}</button>`).join('')}`;
    if (mineA && !th) inner += `<p class="muted center tiny">Locked in. Waiting for ${esc(partner()?.name || 'them')}…</p>`;
    if (mineA && th) {
      const same = mineA.v === th.v;
      inner += `<div class="reveal"><p class="verdict">${same ? 'Same pick 💞' : 'Different picks 😏'}</p><p class="muted center">${esc(partner()?.name || 'They')} chose <b>${esc(opts[th.v])}</b></p></div>
        <div class="row center-row"><button class="btn" id="next">Next</button></div>`;
    }
    inner += '</section>';
    el.innerHTML = shell(inner); bindShell();
    el.querySelectorAll('[data-v]').forEach(x => x.addEventListener('click', async () => {
      await b.set(`${base}/answers/${key}/${me}`, { v: Number(x.dataset.v), ts: Date.now() });
      ctx.award('spicy');
    }));
    el.querySelector('#next')?.addEventListener('click', () => nextCard(L));
  }
  function syncTheirs(key) {
    if (theirKey === key) return;
    theirKey = key; myAns = null; theirAns = null;
    if (theirOff) theirOff();
    const offA = b.on(`${base}/answers/${key}/${me}`, v => { myAns = v; if (v) attachTheirs(key); else renderGame(); });
    theirOff = () => { offA(); if (offB) offB(); };
  }
  let offB = null;
  function attachTheirs(key) {
    if (offB) return;
    const id = pu(); if (!id) return renderGame();
    offB = b.on(`${base}/answers/${key}/${id}`, v => { theirAns = v; renderGame(); }, { onError: () => {} });
    renderGame();
  }

  function renderDice(L, eff) {
    const r = L.roll;
    const inner = `<section class="card center">
      <div class="dice">${r ? [r[0], r[1], r[2]].map((t, i) => `<div class="die"><small>${['Do', 'To their', 'For'][i]}</small><b>${esc(t)}</b></div>`).join('') : '<p class="muted">Roll to begin</p>'}</div>
      <button class="btn big" id="roll">🎲 Roll</button>
      <p class="muted tiny">Either of you can roll. Any roll can be passed: just roll again.</p></section>`;
    el.innerHTML = shell(inner); bindShell();
    el.querySelector('#roll').addEventListener('click', async () => {
      const pick = a => a[Math.floor(Math.random() * a.length)];
      await b.update(`${base}/late`, { roll: [pick(pool(DICE.action, eff)), pick(pool(DICE.where, eff)), pick(DICE.time)], by: me, ts: Date.now() });
      ctx.award('spicy');
    });
  }

  function renderPose(L, eff) {
    const [id, title, desc] = cardFor(pool(POSES, eff), L.seed, L.idx);
    const inner = `<section class="card center pose-card"><div class="pose-art">${poseSVG(id)}</div><h3>${esc(title)}</h3><p>${esc(desc)}</p>
      <div class="row center-row"><button class="btn" id="next">Next card ›</button><button class="btn ghost" id="next2">Pass ✋</button></div>
      <p class="muted tiny">The pictures are deliberately abstract, just a feeling of the pose. Go at your own pace, pass any card, stop any time.</p></section>`;
    el.innerHTML = shell(inner); bindShell();
    el.querySelectorAll('#next,#next2').forEach(x => x.addEventListener('click', () => nextCard(L)));
  }

  function renderChal(L, eff) {
    const [title, desc, secs] = cardFor(pool(CHALLENGES, eff), L.seed, L.idx);
    const inner = `<section class="card center"><span class="chip">⏱️ ${Math.round(secs / 60 * 10) / 10 >= 1 ? Math.round(secs / 6) / 10 + ' min' : secs + ' s'}</span><h3>${esc(title)}</h3><p>${esc(desc)}</p>
      <div class="timer" id="timer">${fmt(secs)}</div>
      <div class="row center-row"><button class="btn" id="tstart">Start timer</button><button class="btn ghost" id="next">Next ›</button></div></section>`;
    el.innerHTML = shell(inner); bindShell();
    let left = secs;
    el.querySelector('#tstart').addEventListener('click', () => {
      clearInterval(timer);
      timer = setInterval(() => {
        left--; const t = el.querySelector('#timer'); if (t) t.textContent = fmt(Math.max(0, left));
        if (left <= 0) { clearInterval(timer); ctx.toast('Time! Swap or keep going 💗', '⏱️'); }
      }, 1000);
    });
    el.querySelector('#next').addEventListener('click', () => { clearInterval(timer); nextCard(L); });
  }
  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  /* ---------- yes / no / maybe ---------- */
  async function loadYnm() {
    const res = await Promise.all(YNM.map((_, i) => b.get(`${base}/answers/ynm_${i}/${me}`).catch(() => null)));
    ynmMine = {}; res.forEach((v, i) => { if (v) ynmMine[i] = v.v; });
  }
  async function buildResults() {
    const id = pu(); if (!id) return { both: [], talk: [] };
    const idxs = Object.keys(ynmMine).map(Number);
    const got = await Promise.all(idxs.map(i => b.get(`${base}/answers/ynm_${i}/${id}`).catch(() => null)));
    const both = [], talk = [];
    idxs.forEach((i, k) => {
      const t = got[k] && got[k].v, m = ynmMine[i];
      if (!t) return;
      if (m === 'y' && t === 'y') both.push(i);
      else if (m !== 'n' && t !== 'n') talk.push(i);
    });
    return { both, talk };
  }
  function renderYnm(eff) {
    const level = eff;
    const items = YNM.map((x, i) => ({ t: x[0], l: x[1], i })).filter(x => x.l <= level);
    const order = shuffled(items.map(x => x.i), S.room + 'ynm');
    const next = order.find(i => items.some(x => x.i === i) && ynmMine[i] === undefined);
    const total = items.length, done = items.filter(x => ynmMine[x.i] !== undefined).length;
    let inner = `<section class="card center"><div class="bar"><i style="width:${total ? Math.round(done / total * 100) : 0}%"></i></div><p class="muted tiny">${done}/${total} answered. Your answers stay private. Only things you <b>both</b> like up show.</p>`;
    if (next !== undefined) {
      inner += `<p class="deepq">${esc(YNM[next][0])}</p>
        <div class="row center-row"><button class="btn" data-a="y">💚 Yes</button><button class="btn ghost" data-a="m">🤔 Maybe</button><button class="btn ghost danger" data-a="n">🚫 No</button></div></section>`;
    } else inner += `<p class="deepq">All answered 🎉</p></section>`;
    inner += `<section class="card"><h3>Your matches</h3>${ynmResults ? matchHTML() : '<button class="btn ghost" id="show">Reveal matches</button>'}</section>`;
    el.innerHTML = shell(inner); bindShell();
    el.querySelectorAll('[data-a]').forEach(x => x.addEventListener('click', async () => {
      const a = x.dataset.a;
      ynmMine[next] = a; ynmResults = null;
      await b.set(`${base}/answers/ynm_${next}/${me}`, { v: a, ts: Date.now() });
      ctx.award('ynm'); renderGame();
    }));
    el.querySelector('#show')?.addEventListener('click', async () => { ynmResults = await buildResults(); renderGame(); });
  }
  function matchHTML() {
    const r = ynmResults;
    if (!r.both.length && !r.talk.length) return '<p class="muted">No matches yet. Keep answering, and ask your partner to answer too.</p><button class="btn ghost small" id="show">Refresh</button>';
    return `${r.both.length ? `<label class="lbl">💘 You both said yes</label><ul class="plain">${r.both.map(i => `<li>💚 ${esc(YNM[i][0])}</li>`).join('')}</ul>` : ''}
      ${r.talk.length ? `<label class="lbl">💬 Worth a conversation (a yes plus a maybe, or two maybes)</label><ul class="plain">${r.talk.map(i => `<li>🤔 ${esc(YNM[i][0])}</li>`).join('')}</ul>` : ''}
      <p class="muted tiny">Anything either of you marked No stays hidden, and a No always means no.</p><button class="btn ghost small" id="show">Refresh</button>`;
  }

  /* ---------- plan builder ---------- */
  function renderPlan() {
    const pick = a => a[Math.floor(Math.random() * a.length)];
    if (planPick && !planPick.plan) planPick.plan = { setup: pick(PLAN.setup[planPick.mood]), game: PLAN.game[planPick.mood], dessert: pick(PLAN.dessert), close: pick(PLAN.close) };
    const p = planPick && planPick.plan;
    const inner = `<section class="card"><h3>What's the vibe tonight?</h3>
      <div class="chips left" id="moods">${Object.entries(PLAN.mood).map(([k, v]) => `<button class="chipbtn ${planPick && planPick.mood === k ? 'on' : ''}" data-m="${k}">${v}</button>`).join('')}</div>
      ${p ? `<ol class="plain plan"><li><b>Set the scene:</b> ${esc(p.setup)}</li><li><b>Play:</b> ${esc(p.game)}</li><li><b>Something sweet:</b> ${esc(p.dessert)}</li><li><b>End with:</b> ${esc(p.close)}</li></ol>
      <div class="row"><button class="btn small" id="send">Send to ${esc(partner()?.name || 'partner')} 💌</button><button class="btn ghost small" id="again">Reshuffle</button></div>` : ''}</section>`;
    el.innerHTML = shell(inner); bindShell();
    el.querySelectorAll('[data-m]').forEach(x => x.addEventListener('click', () => { planPick = { mood: x.dataset.m }; renderPlan(); }));
    el.querySelector('#again')?.addEventListener('click', () => { planPick = { mood: planPick.mood }; renderPlan(); });
    el.querySelector('#send')?.addEventListener('click', async () => {
      const t = `🕯️ Tonight's plan (${PLAN.mood[planPick.mood]}):\n1) ${p.setup}\n2) ${p.game}\n3) ${p.dessert}\n4) ${p.close}\nAre you in? 😏`;
      await b.push(`${base}/chat`, { uid: me, text: t, ts: Date.now() });
      ctx.award('spicy', { xp: 10 }); ctx.toast('Invitation sent 💌', '🕯️');
    });
  }

  /* ---------- render root ---------- */
  function render() {
    if (b.kv.get('adult') !== '1') {
      el.innerHTML = gateHTML();
      el.querySelector('#agree').addEventListener('click', () => { b.kv.set('adult', '1'); render(); });
      return;
    }
    if (!gameId) {
      el.innerHTML = hubHTML();
      bindPlusCard(el, ctx, passes, streakNow(), () => {});
      el.querySelectorAll('#heat .heatbtn').forEach(x => x.addEventListener('click', async () => {
        if (Number(x.dataset.v) > FREE_MAX && !isPlus()) { needPlusHint = true; render(); return; }
        await b.set(`${base}/heat/${today}/${me}`, { v: Number(x.dataset.v), ts: Date.now() });
      }));
      el.querySelector('#onep')?.addEventListener('click', () => { b.kv.set('onephone', '1'); render(); });
      return;
    }
    renderGame();
  }

  const rerenderSafe = () => { if (!(document.activeElement && el.contains(document.activeElement) && document.activeElement.tagName === 'INPUT')) render(); };
  offs.push(b.on(`${base}/heat/${today}/${me}`, v => { mine = v; rerenderSafe(); }));
  let hOff = null, hId = null;
  const watchHeat = () => {
    const id = pu(); if (id === hId) return; hId = id; if (hOff) hOff();
    hOff = id ? b.on(`${base}/heat/${today}/${id}`, v => { theirs = v; rerenderSafe(); }, { onError: () => {} }) : null;
  };
  // their dial is only readable once ours exists, so (re)attach after we pick
  offs.push(b.on(`${base}/heat/${today}/${me}`, v => { if (v) { hId = null; watchHeat(); } }));
  offs.push(b.on(`${base}/pass`, v => { passes = v || {}; rerenderSafe(); }, { last: 40, onError: () => {} }));
  offs.push(b.on(`${base}/activity`, v => { actv = v; }, { last: 45, onError: () => {} }));
  const tick = setInterval(() => rerenderSafe(), 60000);
  offs.push(() => clearInterval(tick));
  offs.push(b.on(`${base}/late`, v => { late = v; if (gameId) { theirKey = null; if (offB) { offB(); offB = null; } } rerenderSafe(); }));
  offs.push(ctx.watchState(() => { watchHeat(); rerenderSafe(); }));
  watchHeat();
  if (gameId === 'ynm') loadYnm().then(render);
  render();
  return () => { offs.forEach(f => f()); if (hOff) hOff(); if (theirOff) theirOff(); if (offB) offB(); clearInterval(timer); };
}
