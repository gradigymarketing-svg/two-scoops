// "Velvet Night" look (18+): one switch that re-dresses the whole app (every screen and every game) in a dark wine,
// rose and gold style, and switches the three card games to their Velvet Night graphic pack. Stored on this device only.
const KEY = 'ts_theme';
const PACKS = { ts_cg_pack: ['velvet', 'classic'], ts_jr_pack: ['velvet', 'candy'], ts_jk_pack: ['velvet', 'candy'] };
export const isVelvet = () => { try { return localStorage.getItem(KEY) === 'velvet'; } catch (e) { return false; } };
export function applyTheme() {
  const on = isVelvet();
  document.body.classList.toggle('velvet', on);
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', on ? '#1c0710' : '#FFF7EC');
}
// returns true if the look is now on
export function setVelvet(on) {
  try {
    if (on && localStorage.getItem('ts_adult_ok') !== '1') {
      if (!confirm('Velvet Night is a flirty, adults-only look (18+) for the two of you in private. Turn it on for the whole app?')) return false;
      localStorage.setItem('ts_adult_ok', '1');
    }
    if (on) localStorage.setItem(KEY, 'velvet'); else localStorage.removeItem(KEY);
    for (const [k, [v, d]] of Object.entries(PACKS)) {
      if (on) localStorage.setItem(k, JSON.stringify(v));
      else if (localStorage.getItem(k) === JSON.stringify(v)) localStorage.setItem(k, JSON.stringify(d));
    }
  } catch (e) { /* ignore */ }
  applyTheme();
  return on;
}
