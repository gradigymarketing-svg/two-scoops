// Closeness Cards: gentle, deliberately abstract illustrations of two people close together, for the Late Night section.
// Soft silhouettes only (no anatomy, nothing explicit): they suggest the mood and the shape of the pose, nothing more.
const C1 = '#ff4d6d', C2 = '#ffc46b';
const S = (d, w, c) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const H = (x, y, c, r = 11) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const heart = (x, y, s = 1, o = 0.9) => `<path d="M${x} ${y + 6 * s} C${x - 9 * s} ${y - 1 * s} ${x - 6 * s} ${y - 8 * s} ${x - 3 * s} ${y - 8 * s} C${x - 1 * s} ${y - 8 * s} ${x} ${y - 6 * s} ${x} ${y - 5 * s} C${x} ${y - 6 * s} ${x + 1 * s} ${y - 8 * s} ${x + 3 * s} ${y - 8 * s} C${x + 6 * s} ${y - 8 * s} ${x + 9 * s} ${y - 1 * s} ${x} ${y + 6 * s} Z" fill="#fff" opacity="${o}"/>`;
const GROUND = S('M18 126 L182 126', 3, '#ffffff30');
const BLANKET = (d) => `<path d="${d}" fill="#ffffff1c" stroke="#ffffff66" stroke-width="2.5" stroke-linejoin="round"/>`;
const legs = (x, y, c, a = 8) => S(`M${x} ${y} L${x - a} 123 M${x} ${y} L${x + a} 123`, 9, c);

const ART = {
  dance: () => `${H(86, 30, C1)}${S('M86 44 L86 88', 13, C1)}${legs(86, 88, C1)}${H(108, 30, C2)}${S('M108 44 L108 88', 13, C2)}${legs(108, 88, C2)}${S('M86 56 Q100 66 112 58', 7, C1)}${S('M108 56 Q96 68 84 60', 7, C2)}${heart(97, 12, 0.9)}${GROUND}`,
  forehead: () => `<path d="M48 130 Q48 88 91 82 L91 130 Z" fill="${C1}"/><path d="M109 130 L109 82 Q152 88 152 130 Z" fill="${C2}"/>${H(90, 58, C1, 16)}${H(110, 58, C2, 16)}${heart(100, 24, 1)}`,
  backs: () => `${H(88, 50, C1)}${S('M92 63 L98 100', 13, C1)}${S('M98 100 L66 104 L62 124', 9, C1)}${H(112, 50, C2)}${S('M108 63 L102 100', 13, C2)}${S('M102 100 L134 104 L138 124', 9, C2)}${GROUND}${heart(100, 26, 0.9)}`,
  spoon: () => `${H(50, 94, C1)}${S('M62 100 Q104 90 142 104 Q156 110 152 120', 15, C1)}${H(44, 106, C2)}${S('M56 112 Q96 104 134 114 Q146 118 142 122', 15, C2)}${BLANKET('M26 126 Q98 62 176 126 Z')}${GROUND}${heart(150, 56, 0.9, 0.7)}`,
  face: () => `${H(52, 90, C1)}${S('M65 94 L150 94', 14, C1)}${S('M150 94 L172 102', 9, C1)}${H(52, 111, C2)}${S('M65 115 L150 115', 14, C2)}${S('M150 115 L172 119', 9, C2)}${BLANKET('M26 126 Q98 70 178 126 Z')}${GROUND}${heart(60, 66, 0.9)}`,
  behind: () => `${H(110, 26, C2)}${S('M112 40 L112 88', 13, C2)}${legs(112, 88, C2)}${H(96, 32, C1)}${S('M96 46 L96 88', 13, C1)}${legs(96, 88, C1)}${S('M108 62 Q94 72 98 78', 7, C2)}${S('M96 70 L110 74', 6, C1)}${heart(104, 10, 0.8)}${GROUND}`,
  cradle: () => `${H(38, 104, C1)}${S('M52 108 L146 108', 15, C1)}${S('M146 108 L170 114', 9, C1)}${H(72, 84, C2)}${S('M84 90 Q112 82 140 94', 13, C2)}${GROUND}${heart(100, 50, 0.9)}`,
  lap: () => `${S('M64 126 L64 100 L156 100 L156 126', 5, '#ffffff35')}${H(100, 40, C1)}${S('M100 54 L100 92', 13, C1)}${S('M100 94 L138 96 L140 122', 9, C1)}${H(118, 26, C2)}${S('M114 40 L108 82', 13, C2)}${S('M108 82 L132 92 L130 108', 9, C2)}${S('M102 62 Q120 62 116 46', 6, C1)}${heart(128, 8, 0.8)}`,
  lotus: () => `<ellipse cx="100" cy="106" rx="42" ry="13" fill="none" stroke="${C1}" stroke-width="9"/><ellipse cx="100" cy="112" rx="42" ry="13" fill="none" stroke="${C2}" stroke-width="9" opacity=".9"/>${H(90, 32, C1)}${S('M92 46 L96 90', 13, C1)}${H(112, 32, C2)}${S('M110 46 L106 90', 13, C2)}${S('M92 56 Q104 68 114 58', 7, C1)}${S('M110 56 Q98 70 88 60', 7, C2)}${heart(101, 12, 0.9)}`,
  sheets: () => `${H(48, 100, C1, 12)}${H(70, 96, C2, 12)}${BLANKET('M18 126 Q22 84 58 88 Q78 70 120 80 Q172 82 184 126 Z')}${GROUND}${heart(130, 56, 1, 0.8)}${heart(152, 76, 0.7, 0.6)}`,
};
const sky = `<defs><linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a0d22"/><stop offset="1" stop-color="#1c0710"/></linearGradient></defs><rect width="200" height="140" rx="14" fill="url(#pg)"/>
  <circle cx="168" cy="26" r="11" fill="#ffe9c2" opacity=".85"/><circle cx="173" cy="23" r="10" fill="#2f0b1c"/>
  <g fill="#fff" opacity=".6"><circle cx="24" cy="24" r="1.4"/><circle cx="46" cy="14" r="1"/><circle cx="150" cy="12" r="1.2"/><circle cx="14" cy="60" r="1"/><circle cx="186" cy="64" r="1.2"/></g>`;
export const poseSVG = id => `<svg class="pose-svg" viewBox="0 0 200 140" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Illustration: two people close together">${sky}${(ART[id] || ART.dance)()}</svg>`;

// [id, title, what to do] by heat level (1 sweet, 2 spicy, 3 steamy). Level 3 needs both partners at Steamy, as everywhere in Late Night.
export const POSES = {
  1: [
    ['dance', 'Slow dance', 'No music needed. Sway for two minutes, cheek to cheek, breathing in step.'],
    ['forehead', 'Forehead to forehead', 'Close your eyes and just breathe together for a minute. Then each say one thing you love about tonight.'],
    ['backs', 'Back to back', 'Sit back to back and feel each other breathe. Take turns telling one small secret.'],
  ],
  2: [
    ['spoon', 'The spoon', 'One curls around the other. Slow breaths, slow hands. Swap who is holding after five minutes.'],
    ['face', 'Face to face', 'Lie side by side, eyes open, noses almost touching. Take turns whispering what you would like more of.'],
    ['behind', 'From behind', 'Wrap your arms around from behind, chin on a shoulder. Sway slowly and say something soft in their ear.'],
    ['cradle', 'The cradle', 'One lies back, the other rests their head on their chest. Trace slow patterns and listen to a heartbeat.'],
  ],
  3: [
    ['lotus', 'Close and tangled', 'Sit facing each other, legs wrapped around, foreheads together. No rushing: hold each other\'s gaze and breathe as one.'],
    ['lap', 'On your lap', 'One sits, the other settles on their lap, arms around. Kiss slowly, stay close, and check in with "good?"'],
    ['sheets', 'Under the sheets', 'Everything under the blanket, lights low. Slow wins. Tell each other what feels good.'],
  ],
};
