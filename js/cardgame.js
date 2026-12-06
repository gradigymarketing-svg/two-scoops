// Scoop Cards: a two-player colour-and-number matching card game (our own ice-cream-themed deck and rules).
// Pure game engine: no DOM, no network. States are plain JSON with space-separated card strings, so they sync cleanly
// through Realtime Database. Card codes: colour R Y G B + value 0-9, S (skip), F (flip), D (+2), or W (rainbow), W4 (+4).
// In a two-player game, Flip works like Skip.
export const COLORS = ['R', 'Y', 'G', 'B'];
export const NAMES = { R: 'Strawberry', Y: 'Lemon', G: 'Mint', B: 'Blueberry', W: 'Rainbow' };
export const VALUE_NAMES = { S: 'Skip', F: 'Flip', D: '+2', 4: '+4' };

export const LIMIT_MS = 7 * 60 * 1000; // a game lasts at most 7 minutes
export const split = s => (s ? s.split(' ').filter(Boolean) : []);
export const join = a => a.join(' ');
export const colorOf = c => c[0];
export const valOf = c => c.slice(1);
export const isWild = c => c[0] === 'W';
export const points = c => (isWild(c) ? 50 : /[SFD]/.test(valOf(c)) ? 20 : +valOf(c));
export const cardName = c => isWild(c) ? (valOf(c) === '4' ? 'Rainbow +4' : 'Rainbow') : `${NAMES[c[0]]} ${VALUE_NAMES[valOf(c)] || valOf(c)}`;

export function buildDeck() {
  const d = [];
  for (const c of COLORS) {
    d.push(c + '0');
    for (let n = 1; n <= 9; n++) d.push(c + n, c + n);
    for (const a of ['S', 'F', 'D']) d.push(c + a, c + a);
  }
  for (let i = 0; i < 4; i++) d.push('W', 'W4');
  return d;
}
export function shuffle(a, rnd = Math.random) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const canPlay = (c, top, color) => isWild(c) || c[0] === color || (!!top && !isWild(top) && valOf(c) === valOf(top));

const clone = s => JSON.parse(JSON.stringify(s));
const other = (s, uid) => split(s.players).find(u => u !== uid);
export const handOf = (s, uid) => split(s.hands && s.hands[uid]);
export const topOf = s => { const d = split(s.disc); return d[d.length - 1]; };

export function newGame(uids, { rnd = Math.random, starter } = {}) {
  let deck = shuffle(buildDeck(), rnd);
  const hands = {};
  for (const u of uids) hands[u] = deck.splice(0, 7);
  // first discard: a plain number card, so there is no effect to resolve
  let i = deck.findIndex(c => !isWild(c) && /^\d$/.test(valOf(c)));
  const first = deck.splice(i, 1)[0];
  const h = {}; for (const u of uids) h[u] = join(hands[u]);
  return { id: Math.random().toString(36).slice(2, 8), players: join(uids), hands: h, deck: join(deck), disc: first, color: first[0], turn: starter || uids[0], drew: '', winner: '', pts: 0, last: { by: '', t: 'start', c: first, n: 0 }, ver: 0, ts: Date.now(), t0: Date.now(), lim: LIMIT_MS };
}

function take(s, uid, n, rnd) { // move n cards from the deck to uid's hand, reshuffling the discard pile if needed
  let deck = split(s.deck), disc = split(s.disc), hand = handOf(s, uid);
  for (let k = 0; k < n; k++) {
    if (!deck.length && disc.length > 1) { const topc = disc.pop(); deck = shuffle(disc, rnd); disc = [topc]; }
    if (!deck.length) break;
    hand.push(deck.shift());
  }
  s.deck = join(deck); s.disc = join(disc); s.hands[uid] = join(hand);
  return hand;
}

export function legalCards(s, uid) {
  if (s.winner || s.turn !== uid) return [];
  const top = topOf(s), hand = handOf(s, uid);
  if (s.drew) return hand.filter(c => c === s.drew && canPlay(c, top, s.color)).slice(0, 1);
  return hand.filter(c => canPlay(c, top, s.color));
}

export function playCard(s0, uid, card, chosen, rnd) {
  const s = clone(s0);
  if (s.winner || s.turn !== uid) return null;
  const hand = handOf(s, uid), ix = hand.indexOf(card);
  if (ix < 0 || !legalCards(s, uid).includes(card)) return null;
  if (isWild(card) && !COLORS.includes(chosen)) return null;
  hand.splice(ix, 1); s.hands[uid] = join(hand);
  s.disc = join([...split(s.disc), card]);
  s.color = isWild(card) ? chosen : card[0];
  const opp = other(s, uid), v = valOf(card);
  let drawn = 0;
  if (v === 'D') drawn = 2; else if (v === '4') drawn = 4;
  if (drawn) take(s, opp, drawn, rnd);
  s.turn = (drawn || v === 'S' || v === 'F') ? uid : opp; // skip effects keep the turn with the player
  s.drew = '';
  s.last = { by: uid, t: 'play', c: card, n: drawn, col: s.color };
  if (!hand.length) { s.winner = uid; s.pts = handOf(s, opp).reduce((n, c) => n + points(c), 0); }
  s.ver = (s.ver || 0) + 1; s.ts = Date.now();
  return s;
}

export function drawCard(s0, uid, rnd) {
  const s = clone(s0);
  if (s.winner || s.turn !== uid || s.drew) return null;
  const hand = take(s, uid, 1, rnd), c = hand[hand.length - 1];
  if (c && canPlay(c, topOf(s), s.color)) { s.drew = c; s.last = { by: uid, t: 'draw', c: '', n: 1, playable: 1 }; }
  else { s.turn = other(s, uid); s.drew = ''; s.last = { by: uid, t: 'draw', c: '', n: 1 }; }
  s.ver = (s.ver || 0) + 1; s.ts = Date.now();
  return s;
}

export function passTurn(s0, uid) {
  const s = clone(s0);
  if (s.winner || s.turn !== uid || !s.drew) return null;
  s.turn = other(s, uid); s.drew = '';
  s.last = { by: uid, t: 'pass', c: '', n: 0 };
  s.ver = (s.ver || 0) + 1; s.ts = Date.now();
  return s;
}

/* the computer opponent */
export function botChoose(s, uid) {
  const hand = handOf(s, uid), legal = legalCards(s, uid);
  if (!legal.length) return s.drew ? { type: 'pass' } : { type: 'draw' };
  const count = {}; for (const c of hand) if (!isWild(c)) count[c[0]] = (count[c[0]] || 0) + 1;
  const bestColor = COLORS.slice().sort((a, b) => (count[b] || 0) - (count[a] || 0))[0];
  const opp = other(s, uid), oppN = handOf(s, opp).length;
  const plain = legal.filter(c => !isWild(c));
  const act = plain.filter(c => /[SFD]/.test(valOf(c)));
  let pick;
  if (oppN <= 2 && (act.length || legal.some(c => c === 'W4'))) pick = act[0] || 'W4';
  else if (plain.length) {
    const sameColour = plain.filter(c => c[0] === s.color);
    const pool = (sameColour.length ? sameColour : plain).slice().sort((a, b) => points(b) - points(a));
    pick = (act.length && Math.random() < 0.5) ? act[0] : pool[0];
  } else pick = legal.find(c => c === 'W') || legal[0];
  return { type: 'play', card: pick, color: isWild(pick) ? bestColor : undefined };
}
export function botStep(s, uid, rnd) {
  const m = botChoose(s, uid);
  if (m.type === 'play') return playCard(s, uid, m.card, m.color, rnd);
  if (m.type === 'draw') return drawCard(s, uid, rnd);
  return passTurn(s, uid);
}

export const timeLeft = (s, now = Date.now()) => (s && s.t0 && !s.winner ? Math.max(0, s.t0 + (s.lim || LIMIT_MS) - now) : -1);
/* time is up: fewest cards in hand wins; same count: fewer points left in hand; still level: a tie */
export function endByTime(s0, now = Date.now()) {
  if (s0.winner || timeLeft(s0, now) !== 0) return null;
  const s = clone(s0), us = split(s.players);
  const sc = u => [handOf(s, u).length, handOf(s, u).reduce((n, c) => n + points(c), 0)];
  const [a, b] = us.map(sc);
  const d = a[0] - b[0] || a[1] - b[1];
  s.winner = d < 0 ? us[0] : d > 0 ? us[1] : 'tie'; s.timeout = 1; s.pts = 0;
  s.ver = (s.ver || 0) + 1; s.ts = Date.now();
  return s;
}
