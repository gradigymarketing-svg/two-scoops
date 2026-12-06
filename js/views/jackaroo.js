// Jackaroo screen: lobby, board, graphic packs. Two players (you and your partner, or you and the computer "Vanilla").
// Rules and engine: ../jackaroo.js. Art: ../jkart.js. Synced games are turn by turn and work even if your partner answers later.
import { esc, confetti } from '../util.js';
import { timeLeft, endByTime, LIMIT_MS, split, handOf, idxOf, marblesOf, homeCount, baseCount, legalMoves, playable, stuck, newGame, playMove, discardCard, botStep, cardName, N } from '../jackaroo.js';
import { PACKS, PACK_IDS, boardSVG, jkCardSVG, chipDot } from '../jkart.js';

const LS = {
  get: (k, d) => { try { const v = localStorage.getItem('ts_jk_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem('ts_jk_' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
};
const BOT = 'computer';
const label = m => (m.kind === 'enter' ? '🚪 Bring a marble out' : m.kind === 'back' ? '⏪ Back 4' : m.kind === 'swap' ? '🔁 Swap' : `➡️ Move ${m.n}`) + (m.cut.length ? ' · knocks one out!' : '');

export function mountJackaroo(el, ctx) {
  const { S, b, base, me } = ctx;
  const path = `${base}/cards/jk`, scorePath = `${base}/cards/jkscore`;
  const offs = [];
  let pack = LS.get('pack', 'candy');
  let mode = null, g = null, remote = null, score = {}, sel = null, selM = null, choose = null;
  let botTimer = null, celebrated = '';
  const pu = () => ctx.partnerUid();
  const pname = () => (mode === 'local' ? 'Vanilla 🤖' : (S.partner && S.partner.name) || 'Partner');
  const hasPartner = () => !!pu() && !String(pu()).startsWith('bot');
  const nameOf = uid => (uid === me ? 'You' : pname());
  const P = () => PACKS[pack] || PACKS.candy;
  const reset = () => { sel = null; selM = null; choose = null; };

  async function apply(fn) {
    reset();
    if (mode === 'local') { const n = fn(g); if (!n) return; g = n; render(); botLoop(); afterMove(); }
    else await b.transaction(path, cur => (cur ? (fn(cur) || cur) : cur));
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
      if (g.winner === me) { confetti(['🔮', '🍓', '🍋', '🍃', '🫐', '✨']); }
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
    }, 1100);
  }
  function startLocal() { mode = 'local'; reset(); g = newGame([me, BOT], { starter: me }); celebrated = ''; render(); }
  async function startSync(fresh) {
    mode = 'sync'; reset(); celebrated = '';
    if (fresh || !remote || !remote.players) {
      const uids = [me, pu()];
      await b.set(path, newGame(uids, { starter: remote && remote.winner ? (remote.winner === me ? pu() : me) : me }));
    }
    render();
  }

  /* ---------- lobby ---------- */
  function lobby() {
    const w = LS.get('wins', { me: 0, bot: 0 });
    const resume = remote && remote.players && !remote.winner;
    el.innerHTML = `
      <h2 class="page-title">🔮 Jackaroo</h2>
      <p class="muted">The marble race for two. Bring your marbles out, run them around the track, knock your partner's marbles home, and be first to park all ${N} in your home lane.</p>
      <div class="cg-modes">
        <button class="btn big" id="jk-bot">🤖 Play vs Vanilla</button>
        ${hasPartner() ? `<button class="btn big alt" id="jk-new">💗 Play with ${esc(pname())}</button>` : '<p class="hint center">Link up with your partner to play together, turn by turn.</p>'}
        ${resume && hasPartner() ? `<button class="btn ghost" id="jk-resume">▶ Continue your game with ${esc(pname())}</button>` : ''}
      </div>
      <div class="card"><b>Graphic pack</b><div class="cg-packs">${PACK_IDS.map(id => `<button class="cg-pack ${id === pack ? 'on' : ''}" data-pack="${id}" style="--pt:${PACKS[id].table}">
        <div class="cg-prev">${jkCardSVG('AS', id, 'p')}${jkCardSVG('JD', id, 'p')}${jkCardSVG('7H', id, 'p')}</div><span>${PACKS[id].emoji} ${PACKS[id].name}${PACKS[id].adult ? ' 🔞' : ''}</span></button>`).join('')}</div></div>
      <div class="card"><b>Score</b>
        <p class="muted">Vs Vanilla: you <b>${w.me}</b> · Vanilla <b>${w.bot}</b>${hasPartner() ? `<br>With ${esc(pname())}: you <b>${score[me] || 0}</b> · ${esc(pname())} <b>${score[pu()] || 0}</b>` : ''}</p></div>
      <details class="card"><summary>How to play</summary>
        <ol class="cg-how">
        <li>You hold 4 cards and start with ${N} marbles in your base. Each turn play one card to move one marble, then you pick up a new card.</li>
        <li><b>Ace</b> or <b>King</b> brings a marble onto your start hole. The Ace can also move 1 or 11, the King 13.</li>
        <li><b>Queen</b> moves 12. <b>2, 3, 5, 6, 8, 9, 10</b> move that many holes forward. <b>4</b> moves one marble <b>back</b> 4 (handy to jump close to home!).</li>
        <li><b>7</b> moves 7 and knocks out every opponent marble it passes. <b>Jack</b> swaps one of your marbles with one of theirs.</li>
        <li>Land on your partner's marble and it goes back to their base. A marble sitting on its own start hole is safe: it can't be passed or landed on.</li>
        <li>You can't land on your own marble. Go once around, then turn into your home lane (the ${N} numbered holes). Marbles in the lane can't pass each other.</li>
        <li><b>Games last 10 minutes.</b> When the clock runs out, whoever has the most marbles home wins (then whoever has come furthest).</li><li>No card can move? Tap any card to discard it. First to fill the home lane wins.</li></ol></details>`;
    el.querySelector('#jk-bot').onclick = startLocal;
    const nw = el.querySelector('#jk-new'); if (nw) nw.onclick = () => startSync(true);
    const rs = el.querySelector('#jk-resume'); if (rs) rs.onclick = () => startSync(false);
    el.querySelectorAll('[data-pack]').forEach(x => x.onclick = () => {
      if (PACKS[x.dataset.pack].adult && !LS.get('adult', false)) { if (!confirm('Velvet Night is a flirty, adults-only look (18+). It is for the two of you in private. Continue?')) return; LS.set('adult', true); }
      pack = x.dataset.pack; LS.set('pack', pack); lobby();
    });
  }

  /* ---------- table ---------- */
  function logLine() {
    const l = g.last || {};
    if (g.winner) return '';
    const who = l.by ? nameOf(l.by) : '';
    const hit = l.cut ? ' and knocked a marble home!' : '';
    if (l.t === 'enter') return `${who} brought a marble out${hit}`;
    if (l.t === 'move') return `${who} moved ${l.to - l.from} (${cardName(l.c)})${hit}`;
    if (l.t === 'back') return `${who} moved a marble back 4${hit}`;
    if (l.t === 'swap') return `${who} swapped marbles with a Jack`;
    if (l.t === 'discard') return `${who} had no move and discarded`;
    return 'Game on! Get all your marbles home.';
  }
  function table() {
    const opp = split(g.players).find(u => u !== me), p = P(), myIdx = idxOf(g, me), oi = 1 - myIdx;
    const myTurn = g.turn === me && !g.winner, hand = handOf(g, me), can = playable(g, me), st = myTurn && stuck(g, me);
    if ((sel && (!hand.includes(sel) || !myTurn)) || (!myTurn && choose)) reset();
    const mine = marblesOf(g, myIdx), hi = new Set(), tgt = new Set();
    let moves = sel ? legalMoves(g, me, sel) : [];
    const isJack = sel && sel[0] === 'J';
    if (sel) {
      if (isJack && selM !== null) { hi.add(`${myIdx}:${selM}`); moves.filter(m => m.mi === selM).forEach(m => tgt.add(`${oi}:${m.tgt.mi}`)); }
      else for (const m of moves) { if (m.kind === 'enter') mine.forEach((q, i) => { if (q < 0) hi.add(`${myIdx}:${i}`); }); else hi.add(`${myIdx}:${m.mi}`); }
    }
    const lastKey = g.last && g.last.by && g.last.mi >= 0 ? `${idxOf(g, g.last.by)}:${g.last.mi}` : '';
    const status = g.winner ? '' : myTurn ? (st ? 'No move possible: tap a card to discard it' : isJack ? (selM === null ? 'Jack: tap your marble, then theirs' : 'Now tap their marble to swap') : sel ? 'Tap a glowing marble' : 'Your turn: pick a card') : `${esc(pname())} is playing…`;
    const top = split(g.disc).slice(-1)[0];
    el.innerHTML = `
      <div class="cg-table jr-table" style="--tb:${p.table};--tb2:${p.table2};--ui:${p.ui};color:${p.ink}">
        <div class="cg-top"><a href="#/jackaroo" class="back" id="jk-leave">‹ Leave</a><span class="cg-tm" id="jk-tm"></span><span class="cg-pk">${p.emoji} ${p.name}</span></div>
        <div class="jr-bar"><div class="jr-pl ${!myTurn && !g.winner ? 'turn' : ''}">${chipDot(oi, pack)}<b>${esc(pname())}</b><span>home ${homeCount(g, oi)}/${N} · base ${baseCount(g, oi)}</span><em>🂠 ${handOf(g, opp).length}</em></div>
          <div class="jr-pl ${myTurn ? 'turn' : ''}">${chipDot(myIdx, pack)}<b>You</b><span>home ${homeCount(g, myIdx)}/${N} · base ${baseCount(g, myIdx)}</span></div></div>
        <div class="jr-boardwrap">${boardSVG(g, pack, { me: myIdx, hi, tgt, last: lastKey })}</div>
        <div class="jk-info">${top ? `<div class="jk-top">${jkCardSVG(top, pack)}</div>` : ''}<div><div class="cg-log">${esc(logLine())}</div>
          <div class="cg-status ${myTurn ? 'me' : ''}">${status}</div></div></div>
        ${choose ? `<div class="jk-choose">${choose.map((m, i) => `<button class="btn small" data-ch="${i}">${esc(label(m))}</button>`).join('')}<button class="btn ghost small" id="jk-cx">Cancel</button></div>` : ''}
        <div class="cg-mine ${myTurn ? 'turn' : ''}"><div class="jr-hand">${hand.map(c => `<button class="jr-card ${c === sel ? 'sel' : ''} ${st ? 'ok' : can.includes(c) ? 'ok' : myTurn ? 'no' : ''}" data-c="${c}" aria-label="${esc(cardName(c))}">${jkCardSVG(c, pack)}</button>`).join('')}</div></div>
        ${g.winner ? `<div class="cg-sheet win"><div><div class="cg-trophy">${g.winner === 'tie' ? '🤝' : g.winner === me ? '🏆' : '🍨'}</div><h3>${g.winner === 'tie' ? 'It\'s a tie!' : g.winner === me ? 'You win!' : `${esc(pname())} wins!`}</h3><p class="muted">${g.timeout ? "Time's up! Most marbles home wins (then furthest round the track)." : `All ${N} marbles home. Nicely played.`}</p>
          <button class="btn big" id="jk-again">Play again</button><button class="btn ghost" id="jk-back">Back to lobby</button></div></div>` : ''}
      </div>`;
    el.querySelectorAll('.jr-card').forEach(x => x.onclick = () => {
      if (!myTurn) return;
      const c = x.dataset.c;
      if (st) { apply(s => discardCard(s, me, c)); return; }
      if (!can.includes(c)) { x.classList.add('shake'); setTimeout(() => x.classList.remove('shake'), 400); return; }
      sel = sel === c ? null : c; selM = null; choose = null; table();
    });
    el.querySelector('.jk-board').onclick = e => {
      const m = e.target.closest('.jk-m'); if (!m || !myTurn || !sel) return;
      const [ci, cmi] = m.dataset.k.split(':').map(Number);
      if (ci === myIdx) {
        const own = mine[cmi], cand = moves.filter(x => (x.kind === 'enter' ? own < 0 : x.mi === cmi));
        if (!cand.length) return;
        if (isJack) { selM = cmi; table(); return; }
        if (cand.length === 1) { const c = sel, mv = cand[0]; apply(s => playMove(s, me, c, mv)); } else { choose = cand; table(); }
      } else if (isJack && selM !== null) {
        const mv = moves.find(x => x.mi === selM && x.tgt.mi === cmi);
        if (mv) { const c = sel; apply(s => playMove(s, me, c, mv)); }
      }
    };
    el.querySelectorAll('[data-ch]').forEach(x => x.onclick = () => { const mv = choose[+x.dataset.ch], c = sel; apply(s => playMove(s, me, c, mv)); });
    const cx = el.querySelector('#jk-cx'); if (cx) cx.onclick = () => { choose = null; table(); };
    const ag = el.querySelector('#jk-again'); if (ag) ag.onclick = () => { mode === 'local' ? startLocal() : startSync(true); };
    const bk = el.querySelector('#jk-back'); if (bk) bk.onclick = () => { mode = null; g = null; render(); };
    const lv = el.querySelector('#jk-leave'); if (lv) lv.onclick = e => { e.preventDefault(); clearTimeout(botTimer); mode = null; g = null; render(); };
    tick();
    afterMove();
  }
  function render() {
    if (mode === 'sync') { g = remote; if (!g || !g.players) { lobby(); return; } }
    if (!mode || !g) lobby(); else table();
  }

  let ended = '';
  const tick = () => {
    const tm = el.querySelector('#jk-tm'); if (!tm) return;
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
