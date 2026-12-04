export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function toDateStr(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function daysAgoStr(n) {
  const d = new Date(); d.setDate(d.getDate() - n); return toDateStr(d);
}
export function daysBetween(fromStr, to = new Date()) {
  const [y, m, d] = fromStr.split('-').map(Number);
  const a = new Date(y, m - 1, d), b = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / 86400000);
}

// Next "monthiversary" (same day-of-month as the start date) and days left.
export function nextMonthiversary(fromStr, now = new Date()) {
  const [y, m, d] = fromStr.split('-').map(Number);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let months = (today.getFullYear() - y) * 12 + (today.getMonth() - (m - 1));
  for (let k = Math.max(months, 0); k < months + 3; k++) {
    const t = new Date(y, m - 1 + k, d);
    if (t >= today && k > 0) return { months: k, days: Math.round((t - today) / 86400000) };
  }
  return null;
}
export function nextMilestone(days) {
  const marks = [100, 200, 300, 365, 500, 730, 1000, 1095, 1500, 1825, 2000, 3650];
  const n = marks.find(x => x > days);
  return n ? { target: n, left: n - days } : null;
}

export function genId(len = 6, alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789') {
  const a = new Uint32Array(len);
  crypto.getRandomValues(a);
  return [...a].map(n => alphabet[n % alphabet.length]).join('');
}

export function timeShort(ts) {
  return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function objToList(o) {
  return Object.entries(o || {}).map(([id, v]) => ({ id, ...v })).sort((a, b) => (a.ts || 0) - (b.ts || 0));
}

export async function sha256(text) {
  if (crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('twoscoops:' + text));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 0; for (const c of 'twoscoops:' + text) h = (Math.imul(31, h) + c.charCodeAt(0)) | 0;
  return String(h);
}

// Downscale a photo to a small JPEG data URL so it fits in the realtime database.
export function resizeImage(file, max = 640, quality = 0.68) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that photo')); };
    img.src = url;
  });
}

export function mascot(size = 120, cls = '') {
  return `<svg class="mascot ${cls}" width="${size}" height="${size * 1.25}" viewBox="0 0 120 150" aria-hidden="true">
  <defs><pattern id="waf" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="12" height="12" fill="#F2C27B"/><path d="M0 0H12M0 0V12" stroke="#D99A4E" stroke-width="2"/></pattern></defs>
  <path d="M30 78 L60 146 L90 78 Z" fill="url(#waf)" stroke="#C98A43" stroke-width="2" stroke-linejoin="round"/>
  <circle cx="60" cy="68" r="34" fill="#9BE3C7"/>
  <path d="M28 76 q8 10 16 0 q8 10 16 0 q8 10 16 0 q8 10 16 0" fill="#9BE3C7" stroke="#7FD1B1" stroke-width="2"/>
  <circle cx="60" cy="40" r="30" fill="#FF9DB8"/>
  <path d="M32 46 q7 9 14 0 q7 9 14 0 q7 9 14 0 q7 9 14 0" fill="#FF9DB8" stroke="#F77FA0" stroke-width="2"/>
  <circle cx="60" cy="9" r="7" fill="#E2334F"/><path d="M60 3 q6 -8 14 -8" stroke="#6a8f3a" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  <g class="eyes"><circle cx="49" cy="38" r="3.2" fill="#5B3A29"/><circle cx="71" cy="38" r="3.2" fill="#5B3A29"/></g>
  <path d="M54 46 q6 6 12 0" stroke="#5B3A29" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  <circle cx="44" cy="46" r="4" fill="#FF6F91" opacity=".45"/><circle cx="76" cy="46" r="4" fill="#FF6F91" opacity=".45"/>
</svg>`;
}

export function confetti(emojis = ['🍦', '🍓', '💗', '✨', '🍒']) {
  const box = document.createElement('div');
  box.className = 'confetti';
  for (let i = 0; i < 22; i++) {
    const s = document.createElement('span');
    s.textContent = emojis[i % emojis.length];
    s.style.left = Math.random() * 100 + '%';
    s.style.animationDelay = Math.random() * 0.5 + 's';
    s.style.fontSize = 18 + Math.random() * 18 + 'px';
    box.appendChild(s);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 2800);
}

// Avatar: the uploaded photo if there is one, else the emoji. m = a member record.
export function avHTML(m, cls = '') {
  m = m || {};
  const col = /^#[0-9a-fA-F]{6}$/.test(m.color || '') ? m.color : '';
  if (m.photo && /^data:image\//.test(m.photo)) return `<img class="avimg ${cls}" src="${esc(m.photo)}" alt="" ${col ? `style="border-color:${col}"` : ''}>`;
  return `<span class="avemo ${cls}" ${col ? `style="background:${col}33;border-color:${col}"` : ''}>${esc(m.avatar || '🍓')}</span>`;
}

// Centre-crop a photo to a small square JPEG (profile picture).
export function cropSquare(file, size = 128, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(img.width, img.height);
      const c = document.createElement('canvas'); c.width = c.height = size;
      c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that photo')); };
    img.src = url;
  });
}

export function agoText(ts) {
  const m = Math.floor((Date.now() - ts) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return m + ' min ago';
  const h = Math.floor(m / 60);
  if (h < 24) return h + ' h ago';
  return Math.floor(h / 24) + ' d ago';
}
