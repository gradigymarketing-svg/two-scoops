// Jackrow: a two-player "make rows of five" card-and-board game (our own board layout, rules wording and graphics).
// Play a card from your hand and put your chip on a matching space of the board. Make two rows of five (any direction,
// the four corners count for both of you) to win. Jacks are special: two-eyed jacks (diamonds, clubs) go on ANY open
// space; one-eyed jacks (hearts, spades) REMOVE one of your partner's chips. Chips in a finished row are locked.
// Pure engine: no DOM, no network. States are plain JSON with strings (RTDB-friendly): `chips` and `lock` are 100-char
// strings, one char per space (row by row). Chip chars: '.' empty, 'F' free corner, '0' / '1' = first / second player.
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Q', 'K'];
export const SUITS = ['S', 'H', 'D', 'C'];
export const SUIT_NAME = { S: 'Spades', H: 'Hearts', D: 'Diamonds', C: 'Clubs' };
export const RANK_NAME = { A: 'Ace', Q: 'Queen', K: 'King' };
export const NEED = 2; // rows of five needed to win

export const split = s => (s ? s.split(' ').filter(Boolean) : []);
export const join = a => a.join(' ');
export const isJack = c => c[0] === 'J';
export const jackKind = c => (c === 'JD' || c === 'JC' ? 'wild' : 'remove');
export const suitOf = c => c[c.length - 1];
export const rankOf = c => c.slice(0, -1);
export const cardName = c => isJack(c)
  ? (jackKind(c) === 'wild' ? 'Two-eyed Jack' : 'One-eyed Jack') + ' of ' + SUIT_NAME[suitOf(c)]
  : `${RANK_NAME[rankOf(c)] || rankOf(c)} of ${SUIT_NAME[suitOf(c)]}`;

/* ---------- the board: every non-jack card appears twice; corners are free ---------- */
const CORNERS = [0, 9, 90, 99];
export const BOARD = (() => {
  const order = [];
  for (let i = 0; i < 48; i++) order.push(RANKS[Math.floor(i / 4)] + SUITS[i % 4]);
  const b = new Array(100).fill('');
  const slots = []; for (let i = 0; i < 100; i++) if (!CORNERS.includes(i)) slots.push(i);
  slots.forEach((cell, k) => { b[cell] = k < 48 ? order[(k * 7) % 48] : order[((k - 48) * 11 + 5) % 48]; });
  return b;
})();
export const isCorner = i => CORNERS.includes(i);

export function buildDeck() {
  const d = [];
  for (let n = 0; n < 2; n++) for (const s of SUITS) { for (const r of RANKS) d.push(r + s); d.push('J' + s); }
  return d;
}
export function shuffle(a, rnd = Math.random) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

const clone = s => JSON.parse(JSON.stringify(s));
const other = (s, uid) => split(s.players).find(u => u !== uid);
export const idxOf = (s, uid) => split(s.players).indexOf(uid);
export const markOf = (s, uid) => String(idxOf(s, uid));
export const handOf = (s, uid) => split(s.hands && s.hands[uid]);
export const topOf = s => { const d = split(s.disc); return d[d.length - 1]; };
export const seqOf = (s, uid) => +(s['sq' + idxOf(s, uid)] || 0);

export function newGame(uids, { rnd = Math.random, starter } = {}) {
  const deck = shuffle(buildDeck(), rnd);
  const hands = {};
  for (const u of uids) hands[u] = join(deck.splice(0, 7));
  let chips = '.'.repeat(100).split(''); for (const c of CORNERS) chips[c] = 'F';
  return { id: Math.random().toString(36).slice(2, 8), players: join(uids), hands, deck: join(deck), disc: '', chips: chips.join(''), lock: '.'.repeat(100),
    sq0: 0, sq1: 0, turn: starter || uids[0], dead: 0, winner: '', last: { by: '', t: 'start', c: '', cell: -1 }, ver: 0, ts: Date.now() };
}

function take(s, uid, rnd) { // one card from the deck to uid's hand, reshuffling the discard pile when the deck runs out
  let deck = split(s.deck), disc = split(s.disc);
  if (!deck.length && disc.length > 1) { const topc = disc.pop(); deck = shuffle(disc, rnd); disc = [topc]; }
  else if (!deck.length && disc.length === 1) { deck = disc; disc = []; }
  const hand = handOf(s, uid);
  if (deck.length) hand.push(deck.shift());
  s.deck = join(deck); s.disc = join(disc); s.hands[uid] = join(hand);
}

/* ---------- what can this card do right now ---------- */
export function cellsFor(s, uid, card) {
  const m = markOf(s, uid), out = [];
  if (!isJack(card)) { for (let i = 0; i < 100; i++) if (BOARD[i] === card && s.chips[i] === '.') out.push(i); }
  else if (jackKind(card) === 'wild') { for (let i = 0; i < 100; i++) if (s.chips[i] === '.') out.push(i); }
  else for (let i = 0; i < 100; i++) { const ch = s.chips[i]; if ((ch === '0' || ch === '1') && ch !== m && s.lock[i] === '.') out.push(i); }
  return out;
}
export const isDead = (s, card) => !isJack(card) && !BOARD.some((c, i) => c === card && s.chips[i] === '.');
export const legalCards = (s, uid) => (s.winner || s.turn !== uid ? [] : [...new Set(handOf(s, uid))].filter(c => cellsFor(s, uid, c).length));
export const deadCards = (s, uid) => [...new Set(handOf(s, uid))].filter(c => isDead(s, c));
export const canSwap = (s, uid) => !s.winner && s.turn === uid && !s.dead && deadCards(s, uid).length > 0;
export const stuck = (s, uid) => !s.winner && s.turn === uid && !legalCards(s, uid).length && !canSwap(s, uid);

/* ---------- rows of five ---------- */
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
function lineThrough(cell, [dr, dc]) {
  const r0 = Math.floor(cell / 10), c0 = cell % 10, line = [];
  let r = r0, c = c0;
  while (r - dr >= 0 && r - dr < 10 && c - dc >= 0 && c - dc < 10) { r -= dr; c -= dc; }
  while (r >= 0 && r < 10 && c >= 0 && c < 10) { line.push(r * 10 + c); r += dr; c += dc; }
  return line;
}
function findRows(s, cell, m) { // lock any new row of five through `cell`; returns how many were made (at most one per direction)
  let made = 0; const lock = s.lock.split('');
  for (const d of DIRS) {
    const line = lineThrough(cell, d), pos = line.indexOf(cell);
    let best = null, bestLocked = 9;
    for (let st = Math.max(0, pos - 4); st <= Math.min(pos, line.length - 5); st++) {
      const w = line.slice(st, st + 5);
      if (!w.every(i => s.chips[i] === m || s.chips[i] === 'F')) continue;
      const locked = w.filter(i => s.chips[i] !== 'F' && lock[i] === '1').length;
      if (locked <= 1 && locked < bestLocked) { best = w; bestLocked = locked; }
    }
    if (best) { for (const i of best) if (s.chips[i] !== 'F') lock[i] = '1'; made++; }
  }
  s.lock = lock.join('');
  return made;
}

/* ---------- moves ---------- */
export function playMove(s0, uid, card, cell, rnd) {
  const s = clone(s0);
  if (s.winner || s.turn !== uid) return null;
  const hand = handOf(s, uid), ix = hand.indexOf(card);
  if (ix < 0 || !cellsFor(s, uid, card).includes(cell)) return null;
  const m = markOf(s, uid), chips = s.chips.split(''), remove = isJack(card) && jackKind(card) === 'remove';
  chips[cell] = remove ? '.' : m; s.chips = chips.join('');
  hand.splice(ix, 1); s.hands[uid] = join(hand);
  s.disc = join([...split(s.disc), card]);
  take(s, uid, rnd);
  let made = 0;
  if (!remove) { made = findRows(s, cell, m); if (made) s['sq' + idxOf(s, uid)] = seqOf(s, uid) + made; }
  s.last = { by: uid, t: remove ? 'remove' : 'place', c: card, cell, rows: made };
  if (seqOf(s, uid) >= NEED) s.winner = uid; else { s.turn = other(s, uid); s.dead = 0; }
  s.ver = (s.ver || 0) + 1; s.ts = Date.now();
  return s;
}
export function swapDead(s0, uid, card, rnd) { // swap a dead card (both of its spaces are taken) for a new one, once per turn
  const s = clone(s0);
  if (!canSwap(s, uid) || !isDead(s, card)) return null;
  const hand = handOf(s, uid), ix = hand.indexOf(card); if (ix < 0) return null;
  hand.splice(ix, 1); s.hands[uid] = join(hand);
  s.disc = join([...split(s.disc), card]);
  take(s, uid, rnd);
  s.dead = 1; s.last = { by: uid, t: 'dead', c: card, cell: -1 };
  s.ver = (s.ver || 0) + 1; s.ts = Date.now();
  return s;
}
export function passTurn(s0, uid) { // only when nothing at all can be played
  const s = clone(s0);
  if (!stuck(s, uid)) return null;
  s.turn = other(s, uid); s.dead = 0; s.last = { by: uid, t: 'pass', c: '', cell: -1 };
  s.ver = (s.ver || 0) + 1; s.ts = Date.now();
  return s;
}

/* ---------- the computer opponent ---------- */
const VAL = [0, 1, 4, 14, 45, 300];
function runAt(chips, cell, m) { // longest straight run (capped at 5) through `cell` if `m` stood there; corners count
  let best = 1;
  for (const [dr, dc] of DIRS) {
    let n = 1;
    for (const sg of [1, -1]) {
      let r = Math.floor(cell / 10) + dr * sg, c = cell % 10 + dc * sg;
      while (r >= 0 && r < 10 && c >= 0 && c < 10 && (chips[r * 10 + c] === m || chips[r * 10 + c] === 'F')) { n++; r += dr * sg; c += dc * sg; }
    }
    best = Math.max(best, Math.min(n, 5));
  }
  return best;
}
export function botChoose(s, uid, rnd = Math.random) {
  if (canSwap(s, uid)) return { type: 'swap', card: deadCards(s, uid)[0] };
  const m = markOf(s, uid), om = m === '0' ? '1' : '0';
  let best = null;
  for (const card of new Set(handOf(s, uid))) {
    const jack = isJack(card), rm = jack && jackKind(card) === 'remove';
    for (const cell of cellsFor(s, uid, card)) {
      const r = Math.floor(cell / 10), c = cell % 10, centre = 4 - (Math.abs(r - 4.5) + Math.abs(c - 4.5)) / 2;
      let sc;
      if (rm) { const t = VAL[runAt(s.chips, cell, om)] - 3; sc = t > 12 ? t * 0.8 : t - 8; }
      else sc = VAL[runAt(s.chips, cell, m)] + VAL[runAt(s.chips, cell, om)] * 0.85 + centre * 0.3 - (jack ? 3 : 0);
      sc += rnd() * 1.5;
      if (!best || sc > best.sc) best = { sc, card, cell };
    }
  }
  return best ? { type: 'play', card: best.card, cell: best.cell } : { type: 'pass' };
}
export function botStep(s, uid, rnd) {
  const mv = botChoose(s, uid, rnd);
  if (mv.type === 'swap') return swapDead(s, uid, mv.card, rnd);
  if (mv.type === 'play') return playMove(s, uid, mv.card, mv.cell, rnd);
  return passTurn(s, uid);
}
