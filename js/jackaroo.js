// Jackaroo: the marble-and-cards race game, as a two-player duel (3 marbles each, partner sits opposite).
// Pure engine: no DOM, no network. States are plain JSON (strings) so they sync through Realtime Database.
// Track: a ring of 64 holes. Each player's marbles are described by "progress" p: -1 = waiting in base, 0 = on your own
// start hole, 1..63 = steps around the ring, 64..66 = the home-lane holes. Ring hole of p is (start + p) % 64,
// start = 0 for the first player and 32 for the second. Get all three marbles into the home lane to win.
//   Ace: bring a marble out, or move 1 or 11.   King: bring a marble out, or move 13.   Queen: move 12.
//   2 3 5 6 8 9 10: move that many.   4: move one marble BACK 4.   7: move 7 and knock out every opponent marble passed.
//   Jack: swap one of your marbles with one of the opponent's (neither may be sitting on its start hole).
// Landing on an opponent knocks it back to base. A marble on its own start hole is safe: it can't be passed or landed on.
// You can't land on your own marble, and you can't pass your own marbles in the home lane. No legal move: discard a card.
export const N = 3;           // marbles per player (and home-lane holes)
export const LIMIT_MS = 10 * 60 * 1000; // a game lasts at most 10 minutes
export const LANE_END = 63 + N;
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const SUITS = ['S', 'H', 'D', 'C'];
export const SUIT_NAME = { S: 'Spades', H: 'Hearts', D: 'Diamonds', C: 'Clubs' };
export const RANK_NAME = { A: 'Ace', J: 'Jack', Q: 'Queen', K: 'King' };
export const CAPTION = { A: 'OUT or 1/11', K: 'OUT or 13', Q: '12', J: 'SWAP', 4: 'BACK 4', 7: '7 · KNOCKS' };

export const split = s => (s ? s.split(' ').filter(Boolean) : []);
export const join = a => a.join(' ');
export const suitOf = c => c[c.length - 1];
export const rankOf = c => c.slice(0, -1);
export const cardName = c => `${RANK_NAME[rankOf(c)] || rankOf(c)} of ${SUIT_NAME[suitOf(c)]}`;
export const startOf = idx => idx * 32;
export const cellOf = (idx, p) => (p >= 0 && p <= 63 ? (idx * 32 + p) % 64 : -1);
export const idxOf = (s, uid) => split(s.players).indexOf(uid);
const other = (s, uid) => split(s.players).find(u => u !== uid);
export const marblesOf = (s, idx) => split(s['m' + idx]).map(Number);
export const handOf = (s, uid) => split(s.hands && s.hands[uid]);
export const homeCount = (s, idx) => marblesOf(s, idx).filter(p => p >= 64).length;
export const baseCount = (s, idx) => marblesOf(s, idx).filter(p => p < 0).length;

export function buildDeck() { const d = []; for (const s of SUITS) for (const r of RANKS) d.push(r + s); return d; }
export function shuffle(a, rnd = Math.random) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const clone = s => JSON.parse(JSON.stringify(s));

export function newGame(uids, { rnd = Math.random, starter } = {}) {
  const deck = shuffle(buildDeck(), rnd), hands = {};
  for (const u of uids) hands[u] = join(deck.splice(0, 4));
  return { id: Math.random().toString(36).slice(2, 8), players: join(uids), hands, deck: join(deck), disc: '', m0: join(Array(N).fill(-1)), m1: join(Array(N).fill(-1)),
    turn: starter || uids[0], winner: '', last: { by: '', t: 'start' }, ver: 0, ts: Date.now(), t0: Date.now(), lim: LIMIT_MS };
}
function take(s, uid, rnd) {
  let deck = split(s.deck), disc = split(s.disc);
  if (!deck.length && disc.length) { deck = shuffle(disc, rnd); disc = []; }
  const hand = handOf(s, uid);
  if (deck.length) hand.push(deck.shift());
  s.deck = join(deck); s.disc = join(disc); s.hands[uid] = join(hand);
}

export function occupantAt(s, cell) {
  for (let idx = 0; idx < 2; idx++) { const m = marblesOf(s, idx); for (let mi = 0; mi < N; mi++) if (m[mi] >= 0 && m[mi] <= 63 && cellOf(idx, m[mi]) === cell) return { idx, mi, p: m[mi] }; }
  return null;
}

/* ---------- legal moves ---------- */
function forward(s, idx, mi, p, n, burn) {
  if (p + n > LANE_END) return null;
  const mine = marblesOf(s, idx), cut = [];
  for (let k = 1; k <= n; k++) {
    const pos = p + k;
    if (pos >= 64) { if (mine.some((v, j) => j !== mi && v === pos)) return null; continue; }
    const o = occupantAt(s, cellOf(idx, pos));
    if (!o) continue;
    if (o.idx === idx) { if (k === n) return null; continue; }
    if (o.p === 0) return null; // safe on its start hole
    if (k === n || burn) cut.push(o.mi);
  }
  return { kind: 'move', to: p + n, n, cut };
}
function backward(s, idx, p) {
  if (p < 0 || p > 63) return null;
  const cut = [];
  for (let k = 1; k <= 4; k++) {
    const o = occupantAt(s, cellOf(idx, (p - k + 64) % 64));
    if (!o) continue;
    if (o.idx === idx) { if (k === 4) return null; continue; }
    if (o.p === 0) return null;
    if (k === 4) cut.push(o.mi);
  }
  return { kind: 'back', to: (p - 4 + 64) % 64, n: 4, cut };
}
const STEPS = { A: [1, 11], K: [13], Q: [12], 2: [2], 3: [3], 5: [5], 6: [6], 7: [7], 8: [8], 9: [9], 10: [10] };

export function legalMoves(s, uid, card) {
  if (s.winner || s.turn !== uid) return [];
  const idx = idxOf(s, uid), mine = marblesOf(s, idx), r = rankOf(card), out = [];
  const firstBase = mine.indexOf(-1);
  if ((r === 'A' || r === 'K') && firstBase >= 0) {
    const o = occupantAt(s, cellOf(idx, 0));
    if (!o || o.idx !== idx) out.push({ mi: firstBase, kind: 'enter', to: 0, n: 0, cut: o ? [o.mi] : [] });
  }
  for (let mi = 0; mi < N; mi++) {
    const p = mine[mi]; if (p < 0) continue;
    for (const n of STEPS[r] || []) { const m = forward(s, idx, mi, p, n, r === '7'); if (m) out.push({ mi, ...m }); }
    if (r === '4') { const m = backward(s, idx, p); if (m) out.push({ mi, ...m }); }
    if (r === 'J' && p >= 1 && p <= 63) {
      const cellA = cellOf(idx, p), oi = 1 - idx, theirs = marblesOf(s, oi);
      for (let mj = 0; mj < N; mj++) {
        const q = theirs[mj]; if (q < 1 || q > 63) continue;
        const cellB = cellOf(oi, q);
        out.push({ mi, kind: 'swap', to: (cellB - idx * 32 + 64) % 64, n: 0, cut: [], tgt: { mi: mj, to: (cellA - oi * 32 + 64) % 64 } });
      }
    }
  }
  return out;
}
export const moveKey = m => `${m.mi}:${m.kind}:${m.to}:${m.tgt ? m.tgt.mi : ''}`;
export const playable = (s, uid) => (s.winner || s.turn !== uid ? [] : [...new Set(handOf(s, uid))].filter(c => legalMoves(s, uid, c).length));
export const stuck = (s, uid) => !s.winner && s.turn === uid && !playable(s, uid).length;

/* ---------- playing ---------- */
export function playMove(s0, uid, card, move, rnd) {
  const s = clone(s0);
  if (s.winner || s.turn !== uid) return null;
  const hand = handOf(s, uid), ix = hand.indexOf(card); if (ix < 0) return null;
  const m = legalMoves(s, uid, card).find(x => moveKey(x) === moveKey(move)); if (!m) return null;
  const idx = idxOf(s, uid), oi = 1 - idx, mine = marblesOf(s, idx), theirs = marblesOf(s, oi), from = mine[m.mi];
  mine[m.mi] = m.to;
  for (const c of m.cut) theirs[c] = -1;
  if (m.kind === 'swap') theirs[m.tgt.mi] = m.tgt.to;
  s['m' + idx] = join(mine); s['m' + oi] = join(theirs);
  hand.splice(ix, 1); s.hands[uid] = join(hand);
  s.disc = join([...split(s.disc), card]);
  take(s, uid, rnd);
  s.last = { by: uid, t: m.kind, c: card, mi: m.mi, from, to: m.to, cut: m.cut.length, ti: m.kind === 'swap' ? m.tgt.mi : -1 };
  if (mine.every(p => p >= 64)) s.winner = uid; else s.turn = other(s, uid);
  s.ver = (s.ver || 0) + 1; s.ts = Date.now();
  return s;
}
export function discardCard(s0, uid, card, rnd) { // only when nothing in the hand can move
  const s = clone(s0);
  if (!stuck(s, uid)) return null;
  const hand = handOf(s, uid), ix = hand.indexOf(card); if (ix < 0) return null;
  hand.splice(ix, 1); s.hands[uid] = join(hand);
  s.disc = join([...split(s.disc), card]);
  take(s, uid, rnd);
  s.turn = other(s, uid); s.last = { by: uid, t: 'discard', c: card };
  s.ver = (s.ver || 0) + 1; s.ts = Date.now();
  return s;
}

/* ---------- the computer opponent ---------- */
export function scoreMove(s, uid, m, rnd = Math.random) {
  const idx = idxOf(s, uid), mine = marblesOf(s, idx), theirs = marblesOf(s, 1 - idx), p = mine[m.mi];
  const onBoard = mine.filter(v => v >= 0).length;
  let sc = 0;
  if (m.kind === 'enter') sc = 30 + (N - onBoard) * 4;
  else if (m.kind === 'swap') sc = (m.to - p) - 0.8 * (m.tgt.to - theirs[m.tgt.mi]) + 4;
  else sc = m.to - p + (p >= 64 ? -6 : 0);
  if (m.to >= 64 && p < 64) sc += 28 + (m.to - 64) * 2;
  for (const c of m.cut) sc += 16 + theirs[c] * 0.7;
  return sc + rnd() * 2;
}
export function botStep(s, uid, rnd) {
  let best = null;
  for (const card of new Set(handOf(s, uid))) for (const m of legalMoves(s, uid, card)) {
    const sc = scoreMove(s, uid, m, rnd) - (card[0] === 'K' || card[0] === 'A' ? 0 : 0);
    if (!best || sc > best.sc) best = { sc, card, m };
  }
  if (best) return playMove(s, uid, best.card, best.m, rnd);
  const hand = handOf(s, uid);
  return discardCard(s, uid, hand[0], rnd);
}

export const timeLeft = (s, now = Date.now()) => (s && s.t0 && !s.winner ? Math.max(0, s.t0 + (s.lim || LIMIT_MS) - now) : -1);
/* time is up: most marbles home wins; same: the one who has come furthest around; still level: a tie */
export function endByTime(s0, now = Date.now()) {
  if (s0.winner || timeLeft(s0, now) !== 0) return null;
  const s = clone(s0), us = split(s.players);
  const sc = i => [homeCount(s, i), marblesOf(s, i).reduce((n, p) => n + Math.max(p, 0), 0)];
  const [a, b] = [sc(0), sc(1)];
  const d = b[0] - a[0] || b[1] - a[1];
  s.winner = d < 0 ? us[0] : d > 0 ? us[1] : 'tie'; s.timeout = 1;
  s.ver = (s.ver || 0) + 1; s.ts = Date.now();
  return s;
}
