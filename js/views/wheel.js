import { esc } from '../util.js';
import { WHEEL } from '../decks.js';

const COLORS = ['#FF9DB8', '#9BE3C7', '#FFE08A', '#C9B8FF', '#FFB38A', '#A5D8FF'];

export function mountWheel(el, ctx) {
  const { b, base, me } = ctx;
  let cat = 'Date';
  const custom = JSON.parse(b.kv.get('wheel') || '{}');
  const options = () => (custom[cat] && custom[cat].length >= 2 ? custom[cat] : WHEEL[cat]);
  let angle = 0, spinning = false, result = null, raf = 0;

  el.innerHTML = `
  <h2 class="page-title">Date Night Wheel</h2>
  <p class="muted">Can't decide? Let the wheel choose.</p>
  <div class="seg" id="cats">${Object.keys(WHEEL).map(c => `<button data-c="${c}" class="${c === cat ? 'on' : ''}">${c}</button>`).join('')}</div>
  <div class="wheel-wrap"><div class="pointer">▼</div><canvas id="cv" width="320" height="320" aria-label="Spinning wheel"></canvas></div>
  <button class="btn big" id="spin">Spin! 🎡</button>
  <div id="res" class="card center" hidden></div>
  <details class="card"><summary>Edit options (one per line)</summary>
    <textarea id="edit" rows="8"></textarea>
    <div class="row"><button class="btn small" id="save">Save</button><button class="btn ghost small" id="reset">Reset</button></div>
  </details>`;

  const cv = el.querySelector('#cv');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = 320 * dpr; cv.height = 320 * dpr; cv.style.width = '320px'; cv.style.height = '320px';
  const g = cv.getContext('2d');
  g.scale(dpr, dpr);

  function draw() {
    const opts = options(), n = opts.length, seg = (Math.PI * 2) / n, R = 154;
    g.clearRect(0, 0, 320, 320);
    g.save(); g.translate(160, 160);
    for (let i = 0; i < n; i++) {
      const a0 = angle + i * seg;
      g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, a0, a0 + seg); g.closePath();
      g.fillStyle = COLORS[i % COLORS.length]; g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke();
      g.save(); g.rotate(a0 + seg / 2); g.textAlign = 'right'; g.fillStyle = '#5B3A29';
      g.font = '600 14px system-ui, sans-serif';
      let t = opts[i]; if (t.length > 16) t = t.slice(0, 15) + '…';
      g.fillText(t, R - 14, 5); g.restore();
    }
    g.beginPath(); g.arc(0, 0, 22, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
    g.font = '22px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🍦', 0, 2);
    g.restore();
  }

  function spin() {
    if (spinning) return;
    spinning = true; result = null;
    el.querySelector('#res').hidden = true;
    const opts = options(), n = opts.length, seg = (Math.PI * 2) / n;
    const win = Math.floor(Math.random() * n);
    // pointer is at the top (-90deg): the winning segment's centre must end up there
    const target = -Math.PI / 2 - (win + 0.5) * seg;
    const turns = 5 + Math.floor(Math.random() * 2);
    const from = angle % (Math.PI * 2);
    let to = target + Math.PI * 2 * turns;
    while (to < from + Math.PI * 2 * 4) to += Math.PI * 2;
    const t0 = performance.now(), dur = 4200;
    const step = now => {
      const k = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      angle = from + (to - from) * e;
      draw();
      if (k < 1) raf = requestAnimationFrame(step);
      else { spinning = false; result = opts[win]; showResult(); ctx.award('wheel'); }
    };
    raf = requestAnimationFrame(step);
  }

  function showResult() {
    const r = el.querySelector('#res');
    r.hidden = false;
    r.innerHTML = `<div class="big-emoji">🎉</div><h2>${esc(result)}</h2><button class="btn small" id="tell">Send to chat 💬</button>`;
    r.querySelector('#tell').addEventListener('click', async () => {
      await b.push(`${base}/chat`, { uid: me, text: `🎡 The wheel says: ${result} (${cat})`, ts: Date.now() });
      ctx.toast('Sent to chat', '💬');
    });
  }

  function loadEditor() { el.querySelector('#edit').value = options().join('\n'); }

  el.querySelector('#cats').addEventListener('click', e => {
    const c = e.target.closest('button')?.dataset.c; if (!c || spinning) return;
    cat = c;
    el.querySelectorAll('#cats button').forEach(x => x.classList.toggle('on', x.dataset.c === c));
    el.querySelector('#res').hidden = true;
    loadEditor(); draw();
  });
  el.querySelector('#spin').addEventListener('click', spin);
  el.querySelector('#save').addEventListener('click', () => {
    const lines = el.querySelector('#edit').value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 12);
    if (lines.length < 2) { ctx.toast('Add at least 2 options', '⚠️'); return; }
    custom[cat] = lines; b.kv.set('wheel', JSON.stringify(custom)); loadEditor(); draw(); ctx.toast('Saved');
  });
  el.querySelector('#reset').addEventListener('click', () => {
    delete custom[cat]; b.kv.set('wheel', JSON.stringify(custom)); loadEditor(); draw();
  });

  loadEditor(); draw();
  return () => cancelAnimationFrame(raf);
}
