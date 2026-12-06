// Graphic packs for Jackaroo: square race track, glass marbles, card faces. All SVG, no downloads.
// Packs: Candy Marbles, Midnight Glass, Sakura Garden, Pixel Arcade, Velvet Night 18+.
import { cellOf, marblesOf, N, CAPTION, rankOf, suitOf } from './jackaroo.js';

export const PACKS = {
  candy: { name: 'Candy Marbles', emoji: '🔮', table: '#ffe9f0', table2: '#ffd0df', ui: '#ff6f91', ink: '#444', board: '#fff6ee', cellA: '#ffffff', cellB: '#fff0f4', line: '#f1c4d2', pad: '#ffe4ec',
    mc: ['#ff5d8a', '#4f86ff'], card: '#fffaf5', edge: '#f3c6d3', red: '#e5476f', black: '#4a3a63', font: 'system-ui, sans-serif' },
  midnight: { name: 'Midnight Glass', emoji: '🌌', table: '#150f2a', table2: '#241a47', ui: '#b388ff', ink: '#f1ecff', board: '#1a1238', cellA: '#241a47', cellB: '#2c2056', line: '#43338a', pad: '#2a1d54',
    mc: ['#ff3d7f', '#2ef2b0'], card: '#1d1540', edge: '#b388ff', red: '#ff6b95', black: '#b9c6ff', font: 'system-ui, sans-serif', neon: true },
  sakura: { name: 'Sakura Garden', emoji: '🌸', table: '#fff0f6', table2: '#ffe0ec', ui: '#f48fb1', ink: '#6b4a5a', board: '#fffafc', cellA: '#fffafc', cellB: '#fdeef4', line: '#f6cfe0', pad: '#fde6ef',
    mc: ['#f06c9b', '#6f9bea'], card: '#fffafc', edge: '#f6cfe0', red: '#d9577f', black: '#6c5a86', font: 'Georgia, serif' },
  arcade: { name: 'Pixel Arcade', emoji: '🕹️', table: '#2b2d42', table2: '#3a3d5c', ui: '#ffbe0b', ink: '#f4f1ff', board: '#fff3c4', cellA: '#fff8dc', cellB: '#ffeeb0', line: '#111122', pad: '#ffe27a',
    mc: ['#e63946', '#3a86ff'], card: '#fff8dc', edge: '#111122', red: '#e63946', black: '#111122', font: '"Courier New", monospace', chunky: true },
  velvet: { name: 'Velvet Night 18+', emoji: '🔥', table: '#1c0710', table2: '#3a0d22', ui: '#ff4d6d', adult: true, ink: '#ffe9ef', board: '#240a16', cellA: '#2a0a18', cellB: '#36102a', line: '#6a1d3f', pad: '#3a0d22',
    mc: ['#ff2d55', '#ffc46b'], card: '#2a0a18', edge: '#ff4d6d', red: '#ff6b8e', black: '#e8c4ff', font: 'Georgia, serif', neon: true, hearts: true },
};
export const PACK_IDS = Object.keys(PACKS);
const GLYPH = { S: '♠︎', H: '♥︎', D: '♦︎', C: '♣︎' };
const inkOf = (p, suit) => (suit === 'H' || suit === 'D' ? p.red : p.black);

/* 64 ring holes: a 17 x 17 square loop. Hole 0 = bottom middle (first player's start), hole 32 = top middle. */
export function ringXY(c) {
  if (c <= 8) return [8 - c, 16];
  if (c <= 24) return [0, 16 - (c - 8)];
  if (c <= 40) return [c - 24, 0];
  if (c <= 56) return [16, c - 40];
  return [16 - (c - 56), 16];
}
const laneXY = (idx, k) => (idx === 0 ? [9, 15 - k] : [7, 1 + k]);
const baseXY = (idx, mi) => { const s = [[3, 12], [5, 12], [4, 14]][mi]; return idx === 0 ? s : [16 - s[0], 16 - s[1]]; };
/* centre of a marble in cell units (+0.5) before the view flip */
function spot(idx, mi, p) {
  const [x, y] = p < 0 ? baseXY(idx, mi) : p <= 63 ? ringXY(cellOf(idx, p)) : laneXY(idx, p - 64);
  return [x + 0.5, y + 0.5];
}

let uid = 0;
const U = 24;
const heart = (cx, cy, s, fill) => `<path d="M${cx} ${cy + 7 * s} C${cx - 9 * s} ${cy} ${cx - 7 * s} ${cy - 8 * s} ${cx - 3 * s} ${cy - 8 * s} C${cx - 1 * s} ${cy - 8 * s} ${cx} ${cy - 6 * s} ${cx} ${cy - 5 * s} C${cx} ${cy - 6 * s} ${cx + 1 * s} ${cy - 8 * s} ${cx + 3 * s} ${cy - 8 * s} C${cx + 7 * s} ${cy - 8 * s} ${cx + 9 * s} ${cy} ${cx} ${cy + 7 * s} Z" fill="${fill}"/>`;
const cone = (cx, cy, s, fill) => `<g transform="translate(${cx} ${cy}) scale(${s})"><path d="M-6 2 L6 2 L0 15 Z" fill="#e7b273"/><circle cx="0" cy="-3" r="7" fill="${fill}"/></g>`;

function marble(cx, cy, k, p, key, cls) {
  const col = p.mc[k], id = 'mg' + (uid++);
  return `<g class="jk-m ${cls}${p.neon ? ' glow' : ''}" data-k="${key}" style="--gc:${col}">
    <defs><radialGradient id="${id}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".25" stop-color="${col}"/><stop offset="1" stop-color="${col}" stop-opacity=".78"/></radialGradient></defs>
    <circle cx="${cx}" cy="${cy}" r="10" fill="url(#${id})" stroke="${p.chunky ? '#111122' : '#ffffffcc'}" stroke-width="${p.chunky ? 2.6 : 1.6}"/>
    ${k ? `<circle cx="${cx}" cy="${cy}" r="4.6" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.6"/>` : `<circle cx="${cx}" cy="${cy}" r="2.2" fill="#fff" fill-opacity=".8"/>`}
    <ellipse cx="${cx - 3.2}" cy="${cy - 4}" rx="3" ry="1.8" fill="#fff" opacity=".7" transform="rotate(-30 ${cx - 3.2} ${cy - 4})"/></g>`;
}

/* o = { me: my index (0/1), hi: Set of "idx:mi" you can pick, tgt: Set of "idx:mi" to swap with, last: "idx:mi" } */
export function boardSVG(g, packId = 'candy', o = {}) {
  const p = PACKS[packId] || PACKS.candy, me = o.me || 0, hi = o.hi || new Set(), tg = o.tgt || new Set();
  const P = (cx, cy) => (me === 1 ? [(17 - cx) * U, (17 - cy) * U] : [cx * U, cy * U]);
  const R = (x, y, w, h) => (me === 1 ? [(17 - x - w) * U, (17 - y - h) * U] : [x * U, y * U]);
  let s = `<rect x="0" y="0" width="${17 * U}" height="${17 * U}" rx="16" fill="${p.board}"/>`;
  // pads + lanes
  for (let idx = 0; idx < 2; idx++) {
    const col = p.mc[idx], bx = idx === 0 ? 2 : 10, by = idx === 0 ? 11 : 1.5, [rx, ry] = R(bx, by, 5, 4.5);
    s += `<rect x="${rx}" y="${ry}" width="${5 * U}" height="${4.5 * U}" rx="12" fill="${p.pad}" stroke="${col}" stroke-width="2" stroke-dasharray="6 4"/>`;
    for (let mi = 0; mi < N; mi++) { const [cx, cy] = P(...spot(idx, mi, -1)); s += `<circle cx="${cx}" cy="${cy}" r="11.5" fill="none" stroke="${col}" stroke-opacity=".45" stroke-width="2"/>`; }
    for (let k = 0; k < N; k++) { const [lx, ly] = laneXY(idx, k), [px, py] = R(lx, ly, 1, 1); s += `<rect x="${px + 1}" y="${py + 1}" width="${U - 2}" height="${U - 2}" rx="7" fill="${col}" fill-opacity=".28" stroke="${col}" stroke-width="1.6"/><text x="${px + 12}" y="${py + 16}" font-size="11" font-weight="800" text-anchor="middle" fill="${col}">${k + 1}</text>`; }
  }
  // ring
  for (let c = 0; c < 64; c++) {
    const [x, y] = ringXY(c), [px, py] = R(x, y, 1, 1), startOf = c === 0 ? 0 : c === 32 ? 1 : -1;
    const fill = startOf >= 0 ? p.mc[startOf] : (x + y) % 2 ? p.cellB : p.cellA;
    s += `<rect x="${px + 1}" y="${py + 1}" width="${U - 2}" height="${U - 2}" rx="6" fill="${fill}" fill-opacity="${startOf >= 0 ? 0.4 : 1}" stroke="${startOf >= 0 ? p.mc[startOf] : p.line}" stroke-width="${startOf >= 0 ? 2 : p.chunky ? 1.6 : 1}"/>`;
    if (startOf >= 0) s += p.hearts ? heart(px + 12, py + 12, 0.9, p.mc[startOf]) : cone(px + 12, py + 11, 0.95, p.mc[startOf]);
  }
  // marbles
  for (let idx = 0; idx < 2; idx++) {
    const m = marblesOf(g, idx);
    for (let mi = 0; mi < N; mi++) {
      const [cx, cy] = P(...spot(idx, mi, m[mi])), key = idx + ':' + mi;
      const ring = hi.has(key) ? `<circle class="jk-ring" cx="${cx}" cy="${cy}" r="13.5" fill="none" stroke="${p.ui}" stroke-width="3"/>` : tg.has(key) ? `<circle class="jk-ring" cx="${cx}" cy="${cy}" r="13.5" fill="none" stroke="#ff3b3b" stroke-width="3"/>` : '';
      const last = o.last === key ? `<circle cx="${cx}" cy="${cy}" r="14.5" fill="none" stroke="#ffd23f" stroke-width="2.2" stroke-dasharray="4 3"/>` : '';
      s += marble(cx, cy, idx, p, key, hi.has(key) || tg.has(key) ? 'pick' : '') + ring + last;
    }
  }
  return `<svg class="jk-board" viewBox="0 0 ${17 * U} ${17 * U}" role="img" aria-label="Jackaroo board" xmlns="http://www.w3.org/2000/svg">${s}</svg>`;
}

export function jkCardSVG(code, packId = 'candy', extra = '') {
  const p = PACKS[packId] || PACKS.candy, su = suitOf(code), rk = rankOf(code), ink = inkOf(p, su), cap = CAPTION[rk] || rk;
  const body = rk === 'J'
    ? `<g fill="none" stroke="${ink}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M30 78 H86 M72 62 L88 78 L72 94"/><path d="M90 112 H34 M48 96 L32 112 L48 128"/></g>`
    : `<text x="60" y="108" font-size="70" text-anchor="middle" fill="${ink}">${GLYPH[su]}</text>`;
  return `<svg class="jr-svg ${extra}" viewBox="0 0 120 180" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${code}">
    <rect x="3" y="3" width="114" height="174" rx="14" fill="${p.card}" stroke="${p.edge}" stroke-width="${p.chunky ? 4 : 3}"/>
    <text x="13" y="27" font-size="${rk.length > 1 ? 18 : 22}" font-weight="900" fill="${ink}" font-family="${p.font}">${rk}</text><text x="13" y="46" font-size="19" fill="${ink}">${GLYPH[su]}</text>
    ${body}
    <rect x="12" y="142" width="96" height="24" rx="12" fill="${ink}" fill-opacity=".14"/>
    <text x="60" y="158.5" font-size="${cap.length > 9 ? 10.5 : 13}" font-weight="900" text-anchor="middle" fill="${ink}" font-family="${p.font}">${cap}</text></svg>`;
}
export function chipDot(k, packId = 'candy') { const p = PACKS[packId] || PACKS.candy; return `<i class="jr-dot${k ? ' b' : ''}" style="background:${p.mc[k]}"></i>`; }
