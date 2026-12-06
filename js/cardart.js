// Graphic packs for Scoop Cards: every card face and back is drawn as SVG, so it is sharp at any size and costs no downloads.
// Four packs: Classic Scoops (cream and sorbet), Midnight Neon (dark with glowing edges), Sakura Pastel (soft petals),
// Retro Arcade (chunky outlines, pixel-style type). Flavours: Strawberry, Lemon, Mint, Blueberry.
import { COLORS, valOf, isWild } from './cardgame.js';

export const PACKS = {
  classic: { name: 'Classic Scoops', emoji: '🍦', table: '#ffe9f0', table2: '#ffd0df', ui: '#ff6f91',
    c: { R: '#ff6f91', Y: '#ffc83d', G: '#43c99a', B: '#6c8cff' }, wild: '#3b2a52', border: '#ffffff', oval: '#ffffff', text: null, font: 'system-ui, sans-serif' },
  midnight: { name: 'Midnight Neon', emoji: '🌌', table: '#150f2a', table2: '#241a47', ui: '#b388ff',
    c: { R: '#ff3d7f', Y: '#ffe14d', G: '#2ef2b0', B: '#4da3ff' }, wild: '#0e0a1f', border: null, oval: '#1d1540', text: null, font: 'system-ui, sans-serif', neon: true },
  sakura: { name: 'Sakura Pastel', emoji: '🌸', table: '#fff0f6', table2: '#ffe0ec', ui: '#f48fb1',
    c: { R: '#f6a5bd', Y: '#fbe29a', G: '#a9dfc2', B: '#a9c6f3' }, wild: '#8c7ba6', border: '#ffffff', oval: '#fffafc', text: null, font: 'Georgia, serif', petals: true },
  velvet: { name: 'Velvet Night 18+', emoji: '🔥', table: '#1c0710', table2: '#3a0d22', ui: '#ff4d6d', adult: true,
    c: { R: '#ff2d55', Y: '#ffc46b', G: '#b66bff', B: '#ff9ec4' }, wild: '#12040a', border: null, oval: '#2a0a18', text: null, font: 'Georgia, serif', neon: true, velvet: true },
  arcade: { name: 'Retro Arcade', emoji: '🕹️', table: '#2b2d42', table2: '#3a3d5c', ui: '#ffbe0b',
    c: { R: '#e63946', Y: '#ffbe0b', G: '#06d6a0', B: '#3a86ff' }, wild: '#111122', border: '#111122', oval: '#fff8dc', text: '#111122', font: '"Courier New", monospace', chunky: true },
};
export const PACK_IDS = Object.keys(PACKS);

const COL_NAME = { R: 'Strawberry', Y: 'Lemon', G: 'Mint', B: 'Blueberry' };
export { COL_NAME };

/* a tiny ice-cream cone with a scoop, drawn around (0,0); s = scale */
const cone = (x, y, s, scoop, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">
  <path d="M-9 2 L9 2 L0 24 Z" fill="#e7b273" stroke="#b97f3f" stroke-width="1.2" stroke-linejoin="round"/>
  <path d="M-4.5 6 L2 14 M0 3 L5 11 M-6 10 L-1 17" stroke="#c98c4a" stroke-width="1" fill="none"/>
  <circle cx="0" cy="-5" r="10" fill="${scoop}"/><path d="M-10 -1 q3 5 6 0 q3 5 6 0 q3 5 6 0" fill="${scoop}"/>
  <circle cx="-3.5" cy="-9" r="2.2" fill="#fff" opacity=".55"/></g>`;

const GLYPH = { S: '⊘', F: '⇄', D: '+2', 4: '+4' };
const label = c => (isWild(c) ? (valOf(c) === '4' ? '+4' : '★') : (GLYPH[valOf(c)] || valOf(c)));

function symbol(c, p, ink) {
  const v = valOf(c);
  const wildColors = COLORS.map(k => p.c[k]);
  if (isWild(c)) {
    const r = 27, cx = 60, cy = v === '4' ? 74 : 80;
    const quad = [[0, -r, r, 0, 0, 0], [r, 0, 0, r, 0, 0], [0, r, -r, 0, 0, 0], [-r, 0, 0, -r, 0, 0]];
    const pie = quad.map((q, i) => `<path d="M${cx} ${cy} L${cx + q[0]} ${cy + q[1]} A${r} ${r} 0 0 ${i % 2 ? 1 : 1} ${cx + q[2]} ${cy + q[3]} Z" fill="${wildColors[i]}"/>`).join('');
    return `${pie}<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${ink}" stroke-width="3"/>
      <path d="M${cx - 17} ${cy + r - 3} L${cx + 17} ${cy + r - 3} L${cx} ${cy + r + 30} Z" fill="#e7b273" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round"/>
      ${v === '4' ? `<text x="60" y="150" font-size="26" font-weight="900" text-anchor="middle" fill="${ink}">+4</text>` : ''}`;
  }
  if (v === 'S') return `<circle cx="60" cy="90" r="25" fill="none" stroke="${ink}" stroke-width="10"/><path d="M42 72 L78 108" stroke="${ink}" stroke-width="10" stroke-linecap="round"/>`;
  if (v === 'F') return `<g fill="none" stroke="${ink}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><path d="M33 76 H82 M69 61 L85 76 L69 91"/><path d="M87 106 H38 M51 91 L35 106 L51 121"/></g>`;
  if (v === 'D') return `${cone(44, 72, 1.15, ink)}${cone(76, 72, 1.15, ink)}<text x="60" y="140" font-size="34" font-weight="900" text-anchor="middle" fill="${ink}">+2</text>`;
  return `<text x="60" y="${/[69]/.test(v) ? 113 : 114}" font-size="76" font-weight="900" text-anchor="middle" fill="${ink}"${p.chunky ? ` stroke="#111122" stroke-width="2" paint-order="stroke"` : ''}>${v}</text>${/[69]/.test(v) ? `<rect x="46" y="124" width="28" height="5" rx="2.5" fill="${ink}"/>` : ''}`;
}

const corner = (c, ink, p) => `<text x="12" y="27" font-size="${label(c).length > 1 ? 15 : 19}" font-weight="900" fill="${ink}" font-family="${p.font}">${label(c)}</text>`;

function decorations(p, fill) {
  if (p.petals) {
    const petal = (x, y, r) => `<path d="M${x} ${y} q8 -10 0 -18 q-8 8 0 18" fill="#fff" opacity=".55" transform="rotate(${r} ${x} ${y})"/>`;
    return petal(100, 150, 20) + petal(108, 130, 70) + petal(16, 160, -30) + petal(22, 40, 110) + petal(100, 22, 200);
  }
  if (p.chunky) return `<path d="M6 120 h108 M6 128 h108" stroke="#111122" stroke-opacity=".12" stroke-width="2"/>`;
  return '';
}

let uid = 0;
export function cardSVG(code, packId = 'classic', extra = '') {
  const p = PACKS[packId] || PACKS.classic;
  const wild = isWild(code), base = wild ? p.wild : p.c[code[0]];
  const id = 'g' + (uid++);
  let body;
  if (p.neon) {
    const glow = wild ? '#ffffff' : base;
    const ink = wild ? '#ffffff' : base;
    body = `<defs><filter id="${id}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
      <rect x="3" y="3" width="114" height="174" rx="14" fill="${p.wild}" stroke="${glow}" stroke-width="3" filter="url(#${id})"/>
      <ellipse cx="60" cy="90" rx="38" ry="60" transform="rotate(25 60 90)" fill="${p.oval}" stroke="${glow}" stroke-width="1.6" opacity=".95"/>
      <g filter="url(#${id})">${symbol(code, p, ink)}</g>
      <g filter="url(#${id})" transform="">${corner(code, ink, p)}</g>
      <g transform="rotate(180 60 90)" filter="url(#${id})">${corner(code, ink, p)}</g>`;
  } else {
    const ink = wild ? '#ffffff' : base;
    const edge = p.border || '#111122';
    const tcol = p.text || '#ffffff';
    body = `<rect x="3" y="3" width="114" height="174" rx="${p.chunky ? 8 : 14}" fill="${base}" stroke="${edge}" stroke-width="${p.chunky ? 5 : 4}"/>
      ${decorations(p)}
      <ellipse cx="60" cy="90" rx="40" ry="62" transform="rotate(25 60 90)" fill="${p.oval}" ${p.chunky ? 'stroke="#111122" stroke-width="3"' : 'opacity=".97"'}/>
      <g>${symbol(code, p, wild ? p.wild : base)}</g>
      ${corner(code, tcol, p)}<g transform="rotate(180 60 90)">${corner(code, tcol, p)}</g>`;
  }
  return `<svg class="cg-svg ${extra}" viewBox="0 0 120 180" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${wild ? 'Rainbow' : COL_NAME[code[0]]} ${label(code)}">${body}</svg>`;
}

export function backSVG(packId = 'classic', extra = '') {
  const p = PACKS[packId] || PACKS.classic;
  const id = 'b' + (uid++);
  let inner;
  if (p.velvet) inner = `<defs><filter id="${id}"><feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <rect x="3" y="3" width="114" height="174" rx="14" fill="#12040a" stroke="${p.ui}" stroke-width="3" filter="url(#${id})"/>
    <g filter="url(#${id})" fill="none" stroke-width="2.4"><ellipse cx="60" cy="90" rx="38" ry="60" transform="rotate(25 60 90)" stroke="${p.c.Y}"/>
    <path d="M60 112 C34 92 38 66 52 66 C58 66 60 71 60 74 C60 71 62 66 68 66 C82 66 86 92 60 112 Z" stroke="${p.c.R}" fill="${p.c.R}" fill-opacity=".25"/>
    <path d="M60 40 C52 50 66 54 58 64 M72 46 C68 52 76 54 72 60" stroke="${p.c.G}"/></g>`;
  else if (p.neon) inner = `<defs><filter id="${id}"><feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <rect x="3" y="3" width="114" height="174" rx="14" fill="#0e0a1f" stroke="${p.ui}" stroke-width="3" filter="url(#${id})"/>
    <g filter="url(#${id})" fill="none" stroke="${p.c.G}" stroke-width="2.4"><ellipse cx="60" cy="90" rx="38" ry="60" transform="rotate(25 60 90)" stroke="${p.c.R}"/><circle cx="60" cy="78" r="17"/><path d="M45 92 L75 92 L60 124 Z" stroke="${p.c.Y}"/></g>`;
  else if (p.chunky) inner = `<rect x="3" y="3" width="114" height="174" rx="8" fill="#3a86ff" stroke="#111122" stroke-width="5"/>
    ${Array.from({ length: 9 }, (_, r) => Array.from({ length: 6 }, (_, k) => (r + k) % 2 ? '' : `<rect x="${10 + k * 17}" y="${10 + r * 18.5}" width="17" height="18.5" fill="#2a6fe0"/>`).join('')).join('')}
    <ellipse cx="60" cy="90" rx="36" ry="56" transform="rotate(25 60 90)" fill="#ffbe0b" stroke="#111122" stroke-width="4"/>${cone(60, 82, 1.7, '#e63946')}`;
  else inner = `<rect x="3" y="3" width="114" height="174" rx="14" fill="${p.ui}" stroke="${p.border}" stroke-width="4"/>
    ${p.petals ? decorations(p) : ''}<ellipse cx="60" cy="90" rx="40" ry="62" transform="rotate(25 60 90)" fill="#fff" opacity=".93"/>${cone(60, 78, 1.9, p.c.R)}`;
  return `<svg class="cg-svg ${extra}" viewBox="0 0 120 180" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Card back">${inner}</svg>`;
}
