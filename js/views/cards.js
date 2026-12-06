// Scoop Cards screen: lobby, table, graphic packs. Plays against your partner (synced, turn by turn, works
// even if they answer later) or against the computer ("Vanilla"). Game rules and engine live in ../cardgame.js.
import { esc, confetti } from '../util.js';
import { timeLeft, endByTime, LIMIT_MS, COLORS, NAMES, split, handOf, topOf, legalCards, playCard, drawCard, passTurn, newGame, botStep, cardName, isWild, colorOf, valOf } from '../cardgame.js';
import { PACKS, PACK_IDS, cardSVG, backSVG } from '../cardart.js';

const LS = {
  get: (k, d) => { try { const v = localStorage.getItem('ts_cg_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem('ts_cg_' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
};
const BOT = 'computer';
const ORDER = { R: 0, Y: 1, G: 2, B: 3, W: 4 };
const sortHand = h => h.slice().sort((a, b) => (ORDER[a[0]] - ORDER[b[0]]) || (valOf(a) < valOf(b) ? -1 : valOf(a) > valOf(b) ? 1 : 0));

export function mountCards(el, ctx) {
  const { S, b, base, me } = ctx;
  const path = `${base}/cards/g`, scorePath = `${base}/cards/score`;
  const offs = [];
  let pack = LS.get('pack', 'classic');
  let mode = null;            // null = lobby, 'local' = vs computer, 'sync' = with partner
  let g = null;               // current game state (local or synced)
  let remote = null, score = {};
  let picking = null;         // wild card waiting for a colour
  let botTimer = null, lastVer = -1, celebrated = '';
  const pu = () => ctx.partnerUid();
  const pname = () => (mode === 'local' ? 'Vanilla 🤖' : (S.partner && S.partner.name) || 'Partner');
  const hasPartner = () => !!pu() && !String(pu()).startsWith('bot');
  const nameOf = uid => (uid === me ? 'You' : pname());

  /* ---------- state plumbing ---------- */
  async function apply(fn) {
    if (mode === 'local') {
      const n = fn(g); if (!n) return;
      g = n; picking = null; render(); botLoop(); afterMove();
    } else {
      picking = null;
      await b.transaction(path, cur => (cur ? (fn(cur) || cur) : cur));
    }
  }
  // XP for finishing a game: you both earn it (more with your partner than against Vanilla, +4 for the win). Once per game.
  function settle(game, how) {
    if (!game || !game.winner || !game.id || LS.get('xpid', '') === game.id) return;
    if (!String(game.players || '').split(' ').includes(me)) return;
    LS.set('xpid', game.id);
    ctx.award('cards', { xp: (how === 'sync' ? 10 : 6) + (game.winner === me ? 4 : 0) });
  }
  function afterMove() {
    if (g && g.winner) settle(g, mode);
    if (g && g.winner && celebrated !== g.id) {
      celebrated = g.id;
      if (g.winner === me) { confetti(['🍦', '🍓', '🍋', '🍃', '🫐', '✨']); }
      if (mode === 'local') { if (g.winner !== 'tie') { const w = LS.get('wins', { me: 0, bot: 0 }); w[g.winner === me ? 'me' : 'bot']++; LS.set('wins', w); } }
      else if (g.winner === me) b.transaction(`${scorePath}/${me}`, n => (n || 0) + 1);
    }
  }
  function botLoop() {
    clearTimeout(botTimer);
    if (mode !== 'local' || !g || g.winner || g.turn !== BOT) return;
    botTimer = setTimeout(() => {
      if (mode !== 'local' || !g || g.winner || g.turn !== BOT) return;
      const n = botStep(g, BOT); if (!n) return;
      g = n; render(); afterMove(); botLoop();
    }, g.drew ? 650 : 1000);
  }

  function startLocal() {
    mode = 'local'; g = newGame([me, BOT], { starter: me }); lastVer = -1; celebrated = ''; render();
  }
  async function startSync(fresh) {
    mode = 'sync'; celebrated = '';
    if (fresh || !remote || !remote.players) {
      const uids = [me, pu()];
      await b.set(path, newGame(uids, { starter: remote && remote.winner ? remote.winner === me ? pu() : me : me }));
    }
    render();
  }

  /* ---------- rendering ---------- */
  const P = () => PACKS[pack] || PACKS.classic;
  function lobby() {
    const w = LS.get('wins', { me: 0, bot: 0 });
    const resume = remote && remote.players && !remote.winner;
    el.innerHTML = `
      <h2 class="page-title">🍦 Scoop Cards</h2>
      <p class="muted">Match the flavour or the number. First to empty your hand wins. Cards with powers: Skip, Flip, +2 and the Rainbow wilds.</p>
      <div class="cg-modes">
        <button class="btn big" id="cg-bot">🤖 Play vs Vanilla</button>
        ${hasPartner() ? `<button class="btn big alt" id="cg-new">💗 Play with ${esc(pname())}</button>` : '<p class="hint center">Link up with your partner to play together, turn by turn.</p>'}
        ${resume && hasPartner() ? `<button class="btn ghost" id="cg-resume">▶ Continue your game with ${esc(pname())}</button>` : ''}
      </div>
      <div class="card"><b>Graphic pack</b><div class="cg-packs">${PACK_IDS.map(id => `<button class="cg-pack ${id === pack ? 'on' : ''}" data-pack="${id}" style="--pt:${PACKS[id].table}">
        <div class="cg-prev">${cardSVG('R5', id, 'p')}${cardSVG('GD', id, 'p')}${cardSVG('W4', id, 'p')}</div><span>${PACKS[id].emoji} ${PACKS[id].name}${PACKS[id].adult ? ' 🔞' : ''}</span></button>`).join('')}</div></div>
      <div class="card"><b>Score</b>
        <p class="muted">Vs Vanilla: you <b>${w.me}</b> · Vanilla <b>${w.bot}</b>${hasPartner() ? `<br>With ${esc(pname())}: you <b>${score[me] || 0}</b> · ${esc(pname())} <b>${score[pu()] || 0}</b>` : ''}</p></div>
      <details class="card"><summary>How to play</summary>
        <ol class="cg-how"><li>Each player gets 7 cards. Play one card on the pile that matches its <b>flavour (colour)</b> or its <b>number or symbol</b>.</li>
        <li><b>Skip</b> and <b>Flip</b>: your partner misses a turn. <b>+2</b>: they pick up 2 and miss a turn.</li>
        <li><b>Rainbow</b> goes on anything and you choose the flavour. <b>Rainbow +4</b>: they pick up 4, miss a turn, and you choose the flavour.</li>
        <li>Nothing to play? Draw one card. If you can play it, you may; otherwise tap Pass.</li>
        <li><b>Games last 7 minutes.</b> When the clock runs out, whoever holds the fewest cards wins.</li><li>Empty your hand to win. Your points are the cards left in their hand: numbers as shown, powers 20, Rainbows 50.</li></ol></details>`;
    el.querySelector('#cg-bot').onclick = startLocal;
    const nw = el.querySelector('#cg-new'); if (nw) nw.onclick = () => startSync(true);
    const rs = el.querySelector('#cg-resume'); if (rs) rs.onclick = () => startSync(false);
    el.querySelectorAll('[data-pack]').forEach(x => x.onclick = () => {
      if (PACKS[x.dataset.pack].adult && !LS.get('adult', false)) { if (!confirm('Velvet Night is a flirty, adults-only look (18+). It is for the two of you in private. Continue?')) return; LS.set('adult', true); }
      pack = x.dataset.pack; LS.set('pack', pack); lobby(); });
  }

  function fan(n, who) {
    const shown = Math.min(n, 9);
    return `<div class="cg-fan">${Array.from({ length: shown }, (_, i) => `<span style="--i:${i};--n:${shown}">${backSVG(pack, 'mini')}</span>`).join('')}<em>${n}</em></div>`;
  }
  function logLine() {
    const l = g.last || {};
    if (g.winner) return '';
    const who = l.by ? nameOf(l.by) : '';
    if (l.t === 'play') return `${who} played ${cardName(l.c)}${isWild(l.c) ? ` → ${NAMES[l.col]}` : ''}${l.n ? `, ${l.by === me ? pname() : 'you'} +${l.n}` : ''}`;
    if (l.t === 'draw') return `${who} drew a card`;
    if (l.t === 'pass') return `${who} passed`;
    return 'Game on!';
  }
  function table() {
    const theirs = split(g.players).find(u => u !== me), mine = sortHand(handOf(g, me));
    const legal = legalCards(g, me), myTurn = g.turn === me && !g.winner;
    const top = topOf(g), theirN = handOf(g, theirs).length;
    const p = P();
    const status = g.winner ? '' : myTurn ? (g.drew ? 'You drew a playable card. Play it or pass.' : 'Your turn') : `${esc(pname())} is playing…`;
    const fresh = g.ver !== lastVer; lastVer = g.ver;
    el.innerHTML = `
      <div class="cg-table" style="--tb:${p.table};--tb2:${p.table2};--ui:${p.ui};color:${p.neon || p.chunky ? '#f1ecff' : '#444'}">
        <div class="cg-top"><a href="#/cards" class="back" id="cg-leave">‹ Leave</a><span class="cg-tm" id="cg-tm"></span><span class="cg-pk">${p.emoji} ${p.name}</span></div>
        <div class="cg-opp"><div class="cg-who ${!myTurn && !g.winner ? 'turn' : ''}">${esc(pname())}</div>${fan(theirN)}</div>
        <div class="cg-mid">
          <button class="cg-deck ${myTurn && !g.drew && !legal.length ? 'glow' : ''}" id="cg-draw" aria-label="Draw a card" ${myTurn && !g.drew ? '' : 'disabled'}>${backSVG(pack)}<small>Draw</small></button>
          <div class="cg-pile ${fresh ? 'pop' : ''}"><i class="cg-ring" style="background:${p.c[g.color]}"></i>${cardSVG(top, pack)}<small>${NAMES[g.color]}</small></div>
        </div>
        <div class="cg-log">${esc(logLine())}</div>
        <div class="cg-status ${myTurn ? 'me' : ''}">${status}${myTurn && g.drew ? ' <button class="btn small" id="cg-pass">Pass</button>' : ''}</div>
        <div class="cg-mine ${myTurn ? 'turn' : ''}">${mine.length === 1 && !g.winner ? '<div class="cg-last">🍦 Last scoop!</div>' : ''}
          <div class="cg-hand">${mine.map(c => `<button class="cg-card ${legal.includes(c) ? 'ok' : myTurn ? 'no' : ''}" data-c="${c}" aria-label="${esc(cardName(c))}">${cardSVG(c, pack)}</button>`).join('')}</div></div>
        ${picking ? `<div class="cg-sheet"><div><b>Pick a flavour</b><div class="cg-cols">${COLORS.map(k => `<button data-col="${k}" style="background:${p.c[k]}">${NAMES[k]}</button>`).join('')}</div><button class="btn ghost small" id="cg-cancel">Cancel</button></div></div>` : ''}
        ${g.winner ? `<div class="cg-sheet win"><div><div class="cg-trophy">${g.winner === 'tie' ? '🤝' : g.winner === me ? '🏆' : '🍨'}</div><h3>${g.winner === 'tie' ? 'It\'s a tie!' : g.winner === me ? 'You win!' : `${esc(pname())} wins!`}</h3><p class="muted">${g.timeout ? "Time's up! Fewest cards in hand wins." : `${g.pts} points from the cards left in the other hand.`}</p>
          <button class="btn big" id="cg-again">Play again</button><button class="btn ghost" id="cg-back">Back to lobby</button></div></div>` : ''}
      </div>`;
    el.querySelectorAll('.cg-card').forEach(x => x.onclick = () => {
      const c = x.dataset.c;
      if (!myTurn) return;
      if (!legal.includes(c)) { x.classList.add('shake'); setTimeout(() => x.classList.remove('shake'), 400); return; }
      if (isWild(c)) { picking = c; table(); return; }
      apply(s => playCard(s, me, c));
    });
    el.querySelectorAll('[data-col]').forEach(x => x.onclick = () => { const c = picking; apply(s => playCard(s, me, c, x.dataset.col)); });
    const cn = el.querySelector('#cg-cancel'); if (cn) cn.onclick = () => { picking = null; table(); };
    const dr = el.querySelector('#cg-draw'); if (dr) dr.onclick = () => { if (myTurn && !g.drew) apply(s => drawCard(s, me)); };
    const ps = el.querySelector('#cg-pass'); if (ps) ps.onclick = () => apply(s => passTurn(s, me));
    const ag = el.querySelector('#cg-again'); if (ag) ag.onclick = () => { mode === 'local' ? startLocal() : startSync(true); };
    const bk = el.querySelector('#cg-back'); if (bk) bk.onclick = () => { mode = null; g = null; render(); };
    const lv = el.querySelector('#cg-leave'); if (lv) lv.onclick = e => { e.preventDefault(); clearTimeout(botTimer); mode = null; g = null; render(); };
    tick();
    afterMove();
  }
  function render() {
    if (mode === 'sync') { g = remote; if (!g || !g.players) { lobby(); return; } }
    if (!mode || !g) lobby(); else table();
  }

  let ended = '';
  const tick = () => {
    const tm = el.querySelector('#cg-tm'); if (!tm) return;
    if (!g || g.winner || !g.t0) { tm.textContent = ''; return; }
    const left = timeLeft(g), sec = Math.ceil(left / 1000);
    tm.textContent = `⏱ ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; tm.classList.toggle('warn', left < 60000);
    if (left === 0 && ended !== g.id) { ended = g.id; apply(s => endByTime(s)); }
  };
  const clock = setInterval(tick, 1000);
  offs.push(b.on(path, v => { remote = v; if (v && v.winner && mode !== 'local') settle(v, 'sync'); if (mode === 'sync') { g = v; render(); } else if (!mode) lobby(); }));
  offs.push(b.on(scorePath, v => { score = v || {}; if (!mode) lobby(); }));
  lobby();
  return () => { clearInterval(clock); clearTimeout(botTimer); offs.forEach(f => f()); };
}
