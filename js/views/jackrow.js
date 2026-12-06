// Jackrow screen: lobby, board, graphic packs. Plays against your partner (synced, turn by turn, works even if they
// answer later) or against the computer ("Vanilla"). Rules and engine live in ../jackrow.js, art in ../jrart.js.
import { esc, confetti } from '../util.js';
import { split, handOf, idxOf, seqOf, cellsFor, legalCards, deadCards, canSwap, stuck, isJack, jackKind, BOARD, newGame, playMove, swapDead, passTurn, botStep, cardName, NEED } from '../jackrow.js';
import { PACKS, PACK_IDS, boardSVG, jrCardSVG, chipDot } from '../jrart.js';

const LS = {
  get: (k, d) => { try { const v = localStorage.getItem('ts_jr_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem('ts_jr_' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
};
const BOT = 'computer';

export function mountJackrow(el, ctx) {
  const { S, b, base, me } = ctx;
  const path = `${base}/cards/jr`, scorePath = `${base}/cards/jrscore`;
  const offs = [];
  let pack = LS.get('pack', 'candy');
  let mode = null, g = null, remote = null, score = {}, sel = null;
  let botTimer = null, celebrated = '';
  const pu = () => ctx.partnerUid();
  const pname = () => (mode === 'local' ? 'Vanilla 🤖' : (S.partner && S.partner.name) || 'Partner');
  const hasPartner = () => !!pu() && !String(pu()).startsWith('bot');
  const nameOf = uid => (uid === me ? 'You' : pname());
  const P = () => PACKS[pack] || PACKS.candy;

  async function apply(fn) {
    sel = null;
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
      if (g.winner === me) { confetti(['🍦', '🍓', '🍋', '🍃', '🫐', '✨']); }
      if (mode === 'local') { const w = LS.get('wins', { me: 0, bot: 0 }); w[g.winner === me ? 'me' : 'bot']++; LS.set('wins', w); }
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
    }, canSwap(g, BOT) ? 600 : 1100);
  }
  function startLocal() { mode = 'local'; sel = null; g = newGame([me, BOT], { starter: me }); celebrated = ''; render(); }
  async function startSync(fresh) {
    mode = 'sync'; sel = null; celebrated = '';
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
      <h2 class="page-title">🃏 Jackrow</h2>
      <p class="muted">Play a card, drop a chip on its spot, and make two rows of five before your partner does. Jacks bend the rules.</p>
      <div class="cg-modes">
        <button class="btn big" id="jr-bot">🤖 Play vs Vanilla</button>
        ${hasPartner() ? `<button class="btn big alt" id="jr-new">💗 Play with ${esc(pname())}</button>` : '<p class="hint center">Link up with your partner to play together, turn by turn.</p>'}
        ${resume && hasPartner() ? `<button class="btn ghost" id="jr-resume">▶ Continue your game with ${esc(pname())}</button>` : ''}
      </div>
      <div class="card"><b>Graphic pack</b><div class="cg-packs">${PACK_IDS.map(id => `<button class="cg-pack ${id === pack ? 'on' : ''}" data-pack="${id}" style="--pt:${PACKS[id].table}">
        <div class="cg-prev">${jrCardSVG('7H', id, 'p')}${jrCardSVG('JD', id, 'p')}${jrCardSVG('JS', id, 'p')}</div><span>${PACKS[id].emoji} ${PACKS[id].name}${PACKS[id].adult ? ' 🔞' : ''}</span></button>`).join('')}</div></div>
      <div class="card"><b>Score</b>
        <p class="muted">Vs Vanilla: you <b>${w.me}</b> · Vanilla <b>${w.bot}</b>${hasPartner() ? `<br>With ${esc(pname())}: you <b>${score[me] || 0}</b> · ${esc(pname())} <b>${score[pu()] || 0}</b>` : ''}</p></div>
      <details class="card"><summary>How to play</summary>
        <ol class="cg-how">
        <li>You each hold 7 cards. On your turn, play one card and put your chip on a matching space on the board. Then you pick up a new card. Every card shows up twice on the board.</li>
        <li><b>Make a row of five</b> chips in a line: across, up and down, or diagonal. The four <b>cone corners</b> count as yours <i>and</i> theirs. Make <b>two rows</b> to win.</li>
        <li><b>Two-eyed jacks</b> (♦ ♣) are wild: put your chip on any empty space.</li>
        <li><b>One-eyed jacks</b> (♥ ♠) remove one of your partner's chips, so they have to build it again. Chips in a finished row are locked (gold ring) and can't be removed.</li>
        <li><b>Dead card?</b> If both spaces for a card are already taken, swap it for a new one (once per turn, then play as usual).</li>
        <li>Two rows may share one chip. A chip placed to block is as good as a chip placed to build.</li></ol></details>`;
    el.querySelector('#jr-bot').onclick = startLocal;
    const nw = el.querySelector('#jr-new'); if (nw) nw.onclick = () => startSync(true);
    const rs = el.querySelector('#jr-resume'); if (rs) rs.onclick = () => startSync(false);
    el.querySelectorAll('[data-pack]').forEach(x => x.onclick = () => {
      if (PACKS[x.dataset.pack].adult && !LS.get('adult', false)) { if (!confirm('Velvet Night is a flirty, adults-only look (18+). It is for the two of you in private. Continue?')) return; LS.set('adult', true); }
      pack = x.dataset.pack; LS.set('pack', pack); lobby(); });
  }

  /* ---------- table ---------- */
  function logLine() {
    const l = g.last || {};
    if (g.winner) return '';
    const who = l.by ? nameOf(l.by) : '';
    if (l.t === 'place') return `${who} played ${cardName(l.c)}${l.rows ? ` and made a row! 🎉` : ''}`;
    if (l.t === 'remove') return `${who} played ${cardName(l.c)} and removed a chip`;
    if (l.t === 'dead') return `${who} swapped a dead card`;
    if (l.t === 'pass') return `${who} had nothing to play`;
    return 'Game on! Make two rows of five.';
  }
  function hintFor(card) {
    if (!card) return '';
    if (isJack(card)) return jackKind(card) === 'wild' ? 'Wild jack: tap any empty space.' : 'One-eyed jack: tap one of their chips to remove it.';
    return 'Tap a glowing space.';
  }
  function table() {
    const opp = split(g.players).find(u => u !== me), p = P(), myIdx = idxOf(g, me), oppIdx = 1 - myIdx;
    const myTurn = g.turn === me && !g.winner;
    const hand = handOf(g, me), legal = legalCards(g, me), dead = deadCards(g, me), swap = myTurn && canSwap(g, me);
    if (sel && (!hand.includes(sel) || !myTurn)) sel = null;
    const hi = new Set(sel ? cellsFor(g, me, sel) : []);
    const status = g.winner ? '' : myTurn ? (stuck(g, me) ? 'Nothing you can play right now.' : sel ? hintFor(sel) : swap ? 'Pick a card, or swap a dead card.' : 'Your turn: pick a card') : `${esc(pname())} is playing…`;
    el.innerHTML = `
      <div class="cg-table jr-table" style="--tb:${p.table};--tb2:${p.table2};--ui:${p.ui};color:${p.ink}">
        <div class="cg-top"><a href="#/jackrow" class="back" id="jr-leave">‹ Leave</a><span class="cg-pk">${p.emoji} ${p.name}</span></div>
        <div class="jr-bar"><div class="jr-pl ${!myTurn && !g.winner ? 'turn' : ''}">${chipDot(oppIdx, pack)}<b>${esc(pname())}</b><span>rows ${seqOf(g, opp)}/${NEED}</span><em>🂠 ${handOf(g, opp).length}</em></div>
          <div class="jr-pl ${myTurn ? 'turn' : ''}">${chipDot(myIdx, pack)}<b>You</b><span>rows ${seqOf(g, me)}/${NEED}</span></div></div>
        <div class="jr-boardwrap">${boardSVG(g, pack, { hi, rm: !!sel && isJack(sel) && jackKind(sel) === 'remove', last: g.last && g.last.cell >= 0 ? g.last.cell : null })}</div>
        <div class="cg-log">${esc(logLine())}</div>
        <div class="cg-status ${myTurn ? 'me' : ''}">${status}${myTurn && stuck(g, me) ? ' <button class="btn small" id="jr-pass">Pass</button>' : ''}</div>
        <div class="cg-mine ${myTurn ? 'turn' : ''}">
          <div class="jr-hand">${hand.map(c => `<button class="jr-card ${c === sel ? 'sel' : ''} ${legal.includes(c) ? 'ok' : myTurn ? 'no' : ''} ${dead.includes(c) ? 'dead' : ''}" data-c="${c}" aria-label="${esc(cardName(c))}">${jrCardSVG(c, pack)}${dead.includes(c) ? '<i class="jr-deadtag">dead</i>' : ''}</button>`).join('')}</div>
          ${swap && dead.length ? `<button class="btn small alt" id="jr-swap">♻️ Swap dead card${dead.length > 1 ? 's: one now' : ''}</button>` : ''}</div>
        ${g.winner ? `<div class="cg-sheet win"><div><div class="cg-trophy">${g.winner === me ? '🏆' : '🍨'}</div><h3>${g.winner === me ? 'You win!' : `${esc(pname())} wins!`}</h3><p class="muted">Two rows of five. Nicely played.</p>
          <button class="btn big" id="jr-again">Play again</button><button class="btn ghost" id="jr-back">Back to lobby</button></div></div>` : ''}
      </div>`;
    el.querySelectorAll('.jr-card').forEach(x => x.onclick = () => {
      if (!myTurn) return;
      const c = x.dataset.c;
      if (dead.includes(c) && !legal.includes(c)) { sel = sel === c ? null : c; table(); return; }
      if (!legal.includes(c)) { x.classList.add('shake'); setTimeout(() => x.classList.remove('shake'), 400); return; }
      sel = sel === c ? null : c; table();
    });
    const board = el.querySelector('.jr-board');
    board.onclick = e => {
      const cell = e.target.closest('.jr-c'); if (!cell || !myTurn) return;
      const i = +cell.dataset.i;
      if (sel && hi.has(i)) { const c = sel; apply(s => playMove(s, me, c, i)); return; }
      if (!sel) { // shortcut: tap a space and its card plays by itself
        const exact = BOARD[i] && legal.includes(BOARD[i]) && cellsFor(g, me, BOARD[i]).includes(i) ? BOARD[i] : null;
        if (exact) { apply(s => playMove(s, me, exact, i)); return; }
        board.classList.add('shake'); setTimeout(() => board.classList.remove('shake'), 400);
      }
    };
    const sw = el.querySelector('#jr-swap');
    if (sw) sw.onclick = () => { const c = sel && dead.includes(sel) ? sel : dead[0]; apply(s => swapDead(s, me, c)); };
    const ps = el.querySelector('#jr-pass'); if (ps) ps.onclick = () => apply(s => passTurn(s, me));
    const ag = el.querySelector('#jr-again'); if (ag) ag.onclick = () => { mode === 'local' ? startLocal() : startSync(true); };
    const bk = el.querySelector('#jr-back'); if (bk) bk.onclick = () => { mode = null; g = null; render(); };
    const lv = el.querySelector('#jr-leave'); if (lv) lv.onclick = e => { e.preventDefault(); clearTimeout(botTimer); mode = null; g = null; render(); };
    afterMove();
  }
  function render() {
    if (mode === 'sync') { g = remote; if (!g || !g.players) { lobby(); return; } }
    if (!mode || !g) lobby(); else table();
  }

  offs.push(b.on(path, v => { remote = v; if (v && v.winner && mode !== 'local') settle(v, 'sync'); if (mode === 'sync') { g = v; render(); } else if (!mode) lobby(); }));
  offs.push(b.on(scorePath, v => { score = v || {}; if (!mode) lobby(); }));
  lobby();
  return () => { clearTimeout(botTimer); offs.forEach(f => f()); };
}
