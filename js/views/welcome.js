import { esc, mascot } from '../util.js';
import { AVATARS } from '../decks.js';
import { genId } from '../util.js';

export async function createRoom(b, profile) {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code = genId(6);
    if (!(await b.get(`rooms/${code}/members`))) break;
  }
  await b.set(`rooms/${code}/members/${b.uid}`, { ...profile, joinedAt: Date.now() });
  await b.set(`rooms/${code}/meta`, { startDate: '', hashtag: '', createdBy: b.uid, createdAt: Date.now() });
  return code;
}

export async function joinRoom(b, rawCode, profile) {
  const code = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== 6) throw new Error('Codes have 6 letters or numbers.');
  const m = await b.get(`rooms/${code}/members`);
  if (!m) throw new Error('We couldn\'t find that code. Check it and try again.');
  if (m[b.uid]) return code;
  if (Object.keys(m).length >= 2) throw new Error('That room already has two people 💗');
  await b.set(`rooms/${code}/members/${b.uid}`, { ...profile, joinedAt: Date.now() });
  await b.set(`rooms/${code}/full`, true); // closes the room to a third person
  return code;
}

export function mountWelcome(root, ctx, onEnter) {
  const { b, S } = ctx;
  let avatar = S.me.avatar || AVATARS[0];
  let gender = b.kv.get('gender') || '';
  let mode = ctx.joinCode ? 'join' : 'create';

  root.innerHTML = `
  <div class="welcome">
    ${b.mode === 'demo' ? '<div class="demo-banner">Demo mode: no Firebase set up yet. Everything stays in this browser. Open a second tab to play as two people, or add a demo partner.</div>' : ''}
    <div class="hero-mascot">${mascot(110, 'bounce')}</div>
    <h1>Two Scoops</h1>
    <p class="sub">A tiny private world for the two of you.</p>
    <div class="card">
      <label class="lbl">Your name</label>
      <input id="name" maxlength="20" placeholder="e.g. Asha" value="${esc(S.me.name)}" autocomplete="off">
      <label class="lbl">I am</label>
      <div class="seg" id="gender">
        <button type="button" data-g="f" class="${gender === 'f' ? 'on' : ''}">👩 Female</button>
        <button type="button" data-g="m" class="${gender === 'm' ? 'on' : ''}">👨 Male</button>
      </div>
      <p class="muted tiny" style="margin:4px 0 0">Female sets up period tracking. Male sees how to support her.</p>
      <label class="lbl">Pick your flavour</label>
      <div class="avatars" id="avatars">${AVATARS.map(a => `<button type="button" data-a="${a}" class="${a === avatar ? 'on' : ''}">${a}</button>`).join('')}</div>
      <div class="seg" id="seg">
        <button data-m="create" class="${mode === 'create' ? 'on' : ''}">Start a room</button>
        <button data-m="join" class="${mode === 'join' ? 'on' : ''}">I have a code</button>
      </div>
      <div id="joinbox" ${mode === 'join' ? '' : 'hidden'}>
        <label class="lbl">Partner's code</label>
        <input id="code" class="code-input" maxlength="6" placeholder="ABC123" value="${esc(ctx.joinCode || '')}" autocomplete="off" autocapitalize="characters">
      </div>
      <p class="err" id="err" hidden></p>
      <button class="btn big" id="go">${mode === 'join' ? 'Join my partner 💗' : 'Create our room 🍦'}</button>
    </div>
  </div>`;

  const $ = s => root.querySelector(s);
  $('#avatars').addEventListener('click', e => {
    const a = e.target.closest('button')?.dataset.a; if (!a) return;
    avatar = a;
    root.querySelectorAll('#avatars button').forEach(x => x.classList.toggle('on', x.dataset.a === a));
  });
  $('#gender').addEventListener('click', e => {
    const g = e.target.closest('button')?.dataset.g; if (!g) return;
    gender = g;
    root.querySelectorAll('#gender button').forEach(x => x.classList.toggle('on', x.dataset.g === g));
  });
  $('#seg').addEventListener('click', e => {
    const m = e.target.closest('button')?.dataset.m; if (!m) return;
    mode = m;
    root.querySelectorAll('#seg button').forEach(x => x.classList.toggle('on', x.dataset.m === m));
    $('#joinbox').hidden = m !== 'join';
    $('#go').textContent = m === 'join' ? 'Join my partner 💗' : 'Create our room 🍦';
  });
  $('#go').addEventListener('click', async () => {
    const name = $('#name').value.trim();
    const err = $('#err'); err.hidden = true;
    if (!name) { err.textContent = 'Tell us your name first 🙂'; err.hidden = false; return; }
    if (!gender) { err.textContent = 'Please choose Female or Male 🙂'; err.hidden = false; return; }
    $('#go').disabled = true;
    try {
      const profile = { name, avatar, gender };
      const code = mode === 'join' ? await joinRoom(b, $('#code').value, profile) : await createRoom(b, profile);
      b.kv.set('name', name); b.kv.set('avatar', avatar); b.kv.set('gender', gender);
      S.me = { name, avatar, gender };
      history.replaceState(null, '', location.pathname + (() => { const q = new URLSearchParams(location.search); q.delete('join'); const t = q.toString().replace(/=(&|$)/g, '$1'); return t ? '?' + t : ''; })());
      await onEnter(code);
    } catch (e) {
      err.textContent = e.message || String(e); err.hidden = false; $('#go').disabled = false;
    }
  });
}
