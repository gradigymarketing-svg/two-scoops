// Graphic packs for Jackrow. Everything is drawn as SVG (board, chips, card faces, our own jack characters, card backs),
// so it is sharp at any size and needs no downloads. Four packs: Candy Court, Midnight Lounge, Sakura Garden, Pixel Arcade.
import { BOARD, isJack, jackKind, suitOf, rankOf } from './jackrow.js';

export const PACKS = {
  candy: { name: 'Candy Court', emoji: '🍬', table: '#ffe9f0', table2: '#ffd0df', ui: '#ff6f91', ink: '#444', cellA: '#fffaf5', cellB: '#fff0f4', line: '#f3c6d3', red: '#e5476f', black: '#4a3a63',
    free: '#ffe28a', chip: ['#ff6f91', '#5f86ff'], ring: '#ffffff', card: '#fffaf5', edge: '#f3c6d3', skin: '#ffd9b8', robe: ['#ff6f91', '#5f86ff'], font: 'system-ui, sans-serif' },
  midnight: { name: 'Midnight Lounge', emoji: '🌌', table: '#150f2a', table2: '#241a47', ui: '#b388ff', ink: '#f1ecff', cellA: '#1f1640', cellB: '#2a1d54', line: '#43338a', red: '#ff6b95', black: '#b9c6ff',
    free: '#43338a', chip: ['#ff3d7f', '#2ef2b0'], ring: '#0e0a1f', card: '#1d1540', edge: '#b388ff', skin: '#e8c4a8', robe: ['#ff3d7f', '#2ef2b0'], font: 'system-ui, sans-serif', neon: true },
  sakura: { name: 'Sakura Garden', emoji: '🌸', table: '#fff0f6', table2: '#ffe0ec', ui: '#f48fb1', ink: '#6b4a5a', cellA: '#fffafc', cellB: '#fdeef4', line: '#f6cfe0', red: '#d9577f', black: '#6c5a86',
    free: '#fbe29a', chip: ['#f48fb1', '#8fb3ef'], ring: '#ffffff', card: '#fffafc', edge: '#f6cfe0', skin: '#ffe0c8', robe: ['#f48fb1', '#8fb3ef'], font: 'Georgia, serif', petals: true },
  velvet: { name: 'Velvet Night 18+', emoji: '🔥', table: '#1c0710', table2: '#3a0d22', ui: '#ff4d6d', adult: true, ink: '#ffe9ef', cellA: '#2a0a18', cellB: '#36102a', line: '#6a1d3f', red: '#ff6b8e', black: '#e8c4ff',
    free: '#6a1d3f', chip: ['#ff2d55', '#ffc46b'], ring: '#12040a', card: '#2a0a18', edge: '#ff4d6d', skin: '#f0c7a8', robe: ['#ff2d55', '#b66bff'], font: 'Georgia, serif', neon: true, hearts: true },
  arcade: { name: 'Pixel Arcade', emoji: '🕹️', table: '#2b2d42', table2: '#3a3d5c', ui: '#ffbe0b', ink: '#f4f1ff', cellA: '#fff8dc', cellB: '#ffeeb0', line: '#111122', red: '#e63946', black: '#111122',
    free: '#06d6a0', chip: ['#e63946', '#3a86ff'], ring: '#111122', card: '#fff8dc', edge: '#111122', skin: '#ffd1a0', robe: ['#e63946', '#3a86ff'], font: '"Courier New", monospace', chunky: true },
};
export const PACK_IDS = Object.keys(PACKS);

const GLYPH = { S: '♠︎', H: '♥︎', D: '♦︎', C: '♣︎' };
const inkOf = (p, suit) => (suit === 'H' || suit === 'D' ? p.red : p.black);

/* a small ice-cream cone (used for the free corners and the card backs) */
const cone = (x, y, s, scoop, edge = '#b97f3f') => `<g transform="translate(${x} ${y}) scale(${s})">
  <path d="M-9 2 L9 2 L0 24 Z" fill="#e7b273" stroke="${edge}" stroke-width="1.2" stroke-linejoin="round"/>
  <circle cx="0" cy="-5" r="10" fill="${scoop}"/><path d="M-10 -1 q3 5 6 0 q3 5 6 0 q3 5 6 0" fill="${scoop}"/>
  <circle cx="-3.5" cy="-9" r="2.2" fill="#fff" opacity=".6"/></g>`;

function chip(cx, cy, k, locked, p) {
  const stroke = p.chunky ? '#111122' : p.ring, sw = p.chunky ? 3 : 2;
  return `<g class="jr-chip${p.neon ? ' glow' : ''}" style="--gc:${p.chip[k]}">
    ${locked ? `<circle cx="${cx}" cy="${cy}" r="18" fill="none" stroke="#ffd23f" stroke-width="3"/>` : ''}
    <circle cx="${cx}" cy="${cy}" r="15" fill="${p.chip[k]}" stroke="${stroke}" stroke-width="${sw}"/>
    <ellipse cx="${cx - 5}" cy="${cy - 6}" rx="5.5" ry="3" fill="#fff" opacity=".5" transform="rotate(-28 ${cx - 5} ${cy - 6})"/>
    ${k ? `<circle cx="${cx}" cy="${cy}" r="7" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="2.2"/>` : `<circle cx="${cx}" cy="${cy}" r="3.2" fill="#fff" opacity=".9"/>`}
    ${locked ? `<text x="${cx}" y="${cy + 4}" font-size="11" text-anchor="middle" fill="#fff" stroke="#00000055" stroke-width=".6">★</text>` : ''}</g>`;
}

let uid = 0;
/* the whole board. o = { hi:Set of cell numbers to light up, rm:true when those are removals, last:cell number } */
export function boardSVG(g, packId = 'candy', o = {}) {
  const p = PACKS[packId] || PACKS.candy, hi = o.hi || new Set();
  let cells = '';
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10), c = i % 10, x = c * 40, y = r * 40, card = BOARD[i], ch = g ? g.chips[i] : '.';
    let face = '';
    if (card) {
      const s = suitOf(card), rk = rankOf(card);
      face = `<text x="${x + 20}" y="${y + 18}" font-size="${rk.length > 1 ? 14 : 16}" font-weight="800" text-anchor="middle" fill="${inkOf(p, s)}" font-family="${p.font}">${rk}</text>
        <text x="${x + 20}" y="${y + 34}" font-size="17" text-anchor="middle" fill="${inkOf(p, s)}">${GLYPH[s]}</text>`;
    } else face = p.hearts ? `<path d="M${x + 20} ${y + 32} C${x + 4} ${y + 20} ${x + 7} ${y + 6} ${x + 15} ${y + 6} C${x + 19} ${y + 6} ${x + 20} ${y + 10} ${x + 20} ${y + 12} C${x + 20} ${y + 10} ${x + 21} ${y + 6} ${x + 25} ${y + 6} C${x + 33} ${y + 6} ${x + 36} ${y + 20} ${x + 20} ${y + 32} Z" fill="${p.chip[0]}" stroke="#fff" stroke-opacity=".6" stroke-width="1.5"/>` : cone(x + 20, y + 13, 0.95, p.chip[0]);
    const free = !card ? `<rect x="${x + 1.5}" y="${y + 1.5}" width="37" height="37" rx="7" fill="${p.free}" opacity=".55"/>` : '';
    const mine = ch === '0' || ch === '1';
    cells += `<g class="jr-c${hi.has(i) ? ' hi' : ''}${o.rm && hi.has(i) ? ' rm' : ''}" data-i="${i}">
      <rect x="${x + 1}" y="${y + 1}" width="38" height="38" rx="7" fill="${(r + c) % 2 ? p.cellB : p.cellA}" stroke="${p.line}" stroke-width="${p.chunky ? 2 : 1}"/>${free}
      <g opacity="${mine ? 0.45 : 1}">${face}</g>
      ${mine ? chip(x + 20, y + 20, +ch, g.lock[i] === '1', p) : ''}
      ${hi.has(i) ? `<rect class="jr-ring" x="${x + 2.5}" y="${y + 2.5}" width="35" height="35" rx="8" fill="none" stroke="${o.rm ? '#ff3b3b' : p.ui}" stroke-width="3.2"/>` : ''}
      ${o.last === i ? `<rect x="${x + 0.5}" y="${y + 0.5}" width="39" height="39" rx="8" fill="none" stroke="#ffd23f" stroke-width="2.4" stroke-dasharray="5 3"/>` : ''}</g>`;
  }
  const petals = p.petals ? [[30, 30], [370, 60], [60, 370], [350, 350]].map(([x, y], i) => `<path d="M${x} ${y} q8 -10 0 -18 q-8 8 0 18" fill="#fff" opacity=".6" transform="rotate(${i * 70} ${x} ${y})" pointer-events="none"/>`).join('') : '';
  return `<svg class="jr-board" viewBox="0 0 400 400" role="img" aria-label="Jackrow board" xmlns="http://www.w3.org/2000/svg">${cells}${petals}</svg>`;
}

/* a card face (viewBox 120x180). Jacks get their own character: two eyes = wild, one eye + patch = removes a chip. */
function jackFigure(code, p) {
  const wild = jackKind(code) === 'wild', robe = p.robe[wild ? 0 : 1], sk = p.skin, ink = p.chunky ? '#111122' : '#5a4033', s = suitOf(code);
  const crown = [[38, 64], [42, 40], [52, 55], [60, 36], [68, 55], [78, 40], [82, 64]];
  return `<path d="M20 152 Q60 100 100 152 Z" fill="${robe}" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>
    <path d="M48 118 L60 140 L72 118" fill="#fff" opacity=".9" stroke="${ink}" stroke-width="1.5" stroke-linejoin="round"/>
    <circle cx="60" cy="86" r="25" fill="${sk}" stroke="${ink}" stroke-width="2"/>
    <path d="M${crown.map(c => c.join(' ')).join(' L')} Z" fill="#ffd23f" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="42" cy="40" r="3.6" fill="${p.chip[0]}"/><circle cx="60" cy="36" r="3.6" fill="${p.chip[1]}"/><circle cx="78" cy="40" r="3.6" fill="${p.chip[0]}"/>
    <circle cx="51" cy="86" r="3.2" fill="${ink}"/>
    ${wild ? `<circle cx="69" cy="86" r="3.2" fill="${ink}"/>` : `<rect x="62" y="80" width="15" height="12" rx="4" fill="#2b2233" stroke="${ink}" stroke-width="1"/><path d="M42 74 L84 66" stroke="#2b2233" stroke-width="2"/>`}
    <path d="M52 98 Q60 105 68 98" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="46" cy="95" r="3.6" fill="#ff8aa8" opacity=".45"/><circle cx="74" cy="95" r="3.6" fill="#ff8aa8" opacity=".45"/>
    <rect x="28" y="156" width="64" height="16" rx="8" fill="${p.card}" stroke="${wild ? p.chip[0] : p.chip[1]}" stroke-width="2"/>
    <text x="60" y="168" font-size="10.5" font-weight="900" text-anchor="middle" fill="${inkOf(p, s)}" font-family="${p.font}">${wild ? 'ANY SPOT' : 'REMOVE'}</text>`;
}

export function jrCardSVG(code, packId = 'candy', extra = '') {
  const p = PACKS[packId] || PACKS.candy, s = suitOf(code), rk = rankOf(code), ink = inkOf(p, s), id = 'jc' + (uid++);
  const corner = `<text x="13" y="27" font-size="${rk.length > 1 ? 18 : 22}" font-weight="900" fill="${ink}" font-family="${p.font}">${rk}</text><text x="13" y="46" font-size="19" fill="${ink}">${GLYPH[s]}</text>`;
  const body = isJack(code) ? jackFigure(code, p) : `<text x="60" y="112" font-size="76" text-anchor="middle" fill="${ink}">${GLYPH[s]}</text>
    <text x="60" y="148" font-size="22" font-weight="900" text-anchor="middle" fill="${ink}" opacity=".75" font-family="${p.font}">${rk}</text>`;
  return `<svg class="jr-svg ${extra}" viewBox="0 0 120 180" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${code}">
    <rect x="3" y="3" width="114" height="174" rx="14" fill="${p.card}" stroke="${p.neon ? p.edge : p.chunky ? '#111122' : p.edge}" stroke-width="${p.chunky ? 4 : 3}"/>
    ${p.neon ? `<rect x="7" y="7" width="106" height="166" rx="11" fill="none" stroke="${p.edge}" stroke-opacity=".35" stroke-width="1.5"/>` : ''}
    ${corner}${body}</svg>`;
}

export function jrBackSVG(packId = 'candy', extra = '') {
  const p = PACKS[packId] || PACKS.candy;
  return `<svg class="jr-svg ${extra}" viewBox="0 0 120 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <rect x="3" y="3" width="114" height="174" rx="14" fill="${p.ui}" stroke="${p.chunky ? '#111122' : '#fff'}" stroke-width="${p.chunky ? 4 : 5}"/>
    <rect x="14" y="14" width="92" height="152" rx="9" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2" stroke-dasharray="4 4"/>
    <circle cx="44" cy="62" r="11" fill="${p.chip[0]}" stroke="#fff" stroke-width="2"/><circle cx="76" cy="62" r="11" fill="${p.chip[1]}" stroke="#fff" stroke-width="2"/>
    <circle cx="44" cy="118" r="11" fill="${p.chip[1]}" stroke="#fff" stroke-width="2"/><circle cx="76" cy="118" r="11" fill="${p.chip[0]}" stroke="#fff" stroke-width="2"/>
    ${cone(60, 80, 1.5, '#fff')}</svg>`;
}

export function chipDot(k, packId = 'candy') { const p = PACKS[packId] || PACKS.candy; return `<i class="jr-dot${k ? ' b' : ''}" style="background:${p.chip[k]}"></i>`; }
