import { esc, toDateStr, daysAgoStr, resizeImage } from '../util.js';

export function mountSnap(el, ctx) {
  const { b, base, me } = ctx;
  const day = toDateStr();
  let mine = null, theirs = null, theirsFor = null, offTheirs = () => {};
  let draft = null, caption = '', busy = false, history = null;

  const partner = () => ctx.partner();

  const offMine = b.on(`${base}/snaps/${day}/${me}`, v => { mine = v; attachTheirs(); render(); if (v && !history) loadHistory(); });

  function attachTheirs() {
    const pu = ctx.partnerUid();
    if (!mine || !pu || theirsFor === pu) return;
    offTheirs();
    theirsFor = pu;
    offTheirs = b.on(`${base}/snaps/${day}/${pu}`, v => { theirs = v; render(); }, { onError: () => {} });
  }

  async function loadHistory() {
    history = [];
    const pu = ctx.partnerUid();
    for (let i = 1; i <= 6; i++) {
      const d = daysAgoStr(i);
      let a = null, p = null;
      try { a = await b.get(`${base}/snaps/${d}/${me}`); } catch { /* none */ }
      if (a && pu) { try { p = await b.get(`${base}/snaps/${d}/${pu}`); } catch { /* none */ } }
      if (a || p) history.push({ d, a, p });
    }
    render();
  }

  function tile(label, snap, state) {
    if (snap) {
      return `<figure class="snap"><img src="${snap.img}" alt="${esc(label)}'s scoop" data-zoom="${esc(label)}"><figcaption><b>${esc(label)}</b>${snap.caption ? ' · ' + esc(snap.caption) : ''}</figcaption></figure>`;
    }
    if (state === 'locked') {
      return `<figure class="snap locked"><div class="ph">🔒<br><span>Post yours to unlock ${esc(label)}'s scoop</span></div></figure>`;
    }
    return `<figure class="snap waiting"><div class="ph wobble">🍦<br><span>Waiting for ${esc(label)}'s scoop…</span></div></figure>`;
  }

  function render() {
    const p = partner();
    const pname = p ? p.name : 'Partner';
    let mineHtml;
    if (mine) mineHtml = tile('You', mine);
    else if (draft) {
      mineHtml = `<figure class="snap"><img src="${draft}" alt="Preview"></figure>
        <input id="cap" maxlength="80" placeholder="Add a caption (optional)" value="${esc(caption)}">
        <div class="row"><button class="btn" id="post" ${busy ? 'disabled' : ''}>${busy ? 'Posting…' : 'Post my scoop 🍦'}</button>
        <button class="btn ghost" id="retake">Retake</button></div>`;
    } else {
      mineHtml = `<label class="snap upload"><div class="ph">📸<br><b>Today's scoop</b><br><span>Snap or pick a photo of your day</span></div>
        <input type="file" id="file" accept="image/*" capture="environment" hidden></label>`;
    }
    el.innerHTML = `
    <h2 class="page-title">Daily Scoop</h2>
    <p class="muted">Share one photo a day. You can only see ${esc(pname)}'s after you post yours.</p>
    <div class="snaps">
      <div><h4>You</h4>${mineHtml}</div>
      <div><h4>${esc(pname)}</h4>${mine ? tile(pname, theirs) : tile(pname, null, 'locked')}</div>
    </div>
    ${history && history.length ? `<h3 class="sect">Memory lane</h3><div class="memory">${history.map(h => `
      <div class="mem"><div class="memdate">${esc(h.d)}</div><div class="memrow">
        ${h.a ? `<img src="${h.a.img}" data-zoom="You">` : '<span class="blank">–</span>'}
        ${h.p ? `<img src="${h.p.img}" data-zoom="${esc(pname)}">` : '<span class="blank">–</span>'}
      </div></div>`).join('')}</div>` : ''}`;

    el.querySelector('#file')?.addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      try { draft = await resizeImage(f); render(); } catch (err) { ctx.toast(err.message, '⚠️'); }
    });
    el.querySelector('#cap')?.addEventListener('input', e => { caption = e.target.value; });
    el.querySelector('#retake')?.addEventListener('click', () => { draft = null; render(); });
    el.querySelector('#post')?.addEventListener('click', async () => {
      busy = true; render();
      try {
        await b.set(`${base}/snaps/${day}/${me}`, { img: draft, caption: caption.trim(), ts: Date.now() });
        draft = null; caption = '';
        ctx.toast('Scoop posted!', '📸');
        ctx.award('snap');
      } catch (err) { ctx.toast('Could not post: ' + (err.message || err), '⚠️'); }
      busy = false; render();
    });
    el.querySelectorAll('[data-zoom]').forEach(img => img.addEventListener('click', () => {
      const o = document.createElement('div');
      o.className = 'lightbox';
      o.innerHTML = `<img src="${img.src}" alt=""><p>${esc(img.dataset.zoom)}</p>`;
      o.addEventListener('click', () => o.remove());
      document.body.appendChild(o);
    }));
  }

  render();
  const offState = ctx.watchState(() => { attachTheirs(); render(); });
  return () => { offMine(); offTheirs(); offState(); };
}
