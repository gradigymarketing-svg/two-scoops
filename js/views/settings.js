import { esc, sha256, toDateStr, avHTML, cropSquare, agoText } from '../util.js';
import { installHTML, bindInstall } from '../pwa.js';
import { AVATARS } from '../decks.js';
import { saveUserRecord } from './auth.js';

export function mountSettings(el, ctx) {
  const { S, b, base, me } = ctx;
  let avatar = S.me.avatar;
  let gender = (S.members[me] || {}).gender || '';
  let photo = (S.members[me] || {}).photo || '', bio = (S.members[me] || {}).bio || '', color = (S.members[me] || {}).color || '';
  const COLORS = ['#ff7aa5', '#ff9d5c', '#f5c542', '#4cc38a', '#4aa8ff', '#9b7bff', '#ff6b6b', '#8d6e63'];
  const preview = () => avHTML({ ...S.me, avatar, photo, color }, 'lg');

  b.get(`users/${b.uid}`).then(u => { S.user = u; const c = el.querySelector('#mk'); if (c && u) c.checked = !!u.marketingOptIn; }).catch(() => {});

  function render() {
    const hasPin = !!b.kv.get('pin');
    el.innerHTML = `
    <h2 class="page-title">Us</h2>
    ${installHTML() ? `<section class="card"><b>Get the app</b><p class="muted tiny">Install Two Scoops on your phone for one-tap access and full-screen play.</p>${installHTML()}</section>` : ''}

    <section class="card">
      <h3>You</h3>
      <div class="profile-pic"><div id="pprev">${preview()}</div>
        <div><label class="btn small" for="pfile">📷 Change photo</label><input id="pfile" type="file" accept="image/*" hidden>
        ${photo ? '<button type="button" class="btn ghost small" id="prm">Remove</button>' : ''}</div></div>
      <label class="lbl">Name</label>
      <input id="name" maxlength="20" value="${esc(S.me.name)}">
      <label class="lbl">I am</label>
      <div class="seg" id="gender">
        <button type="button" data-g="f" class="${gender === 'f' ? 'on' : ''}">👩 Female</button>
        <button type="button" data-g="m" class="${gender === 'm' ? 'on' : ''}">👨 Male</button>
      </div>
      <label class="lbl">Bio</label>
      <input id="bio" maxlength="60" placeholder="A few words about you" value="${esc(bio)}">
      <label class="lbl">My colour</label>
      <div class="swatches" id="colors">${COLORS.map(c => `<button type="button" data-c="${c}" class="${c === color ? 'on' : ''}" style="background:${c}" aria-label="colour ${c}"></button>`).join('')}</div>
      <label class="lbl">Flavour (shows when you have no photo)</label>
      <div class="avatars" id="avatars">${AVATARS.map(a => `<button type="button" data-a="${a}" class="${a === avatar ? 'on' : ''}">${a}</button>`).join('')}</div>
    </section>

    <section class="card">
      <h3>Our story</h3>
      <label class="lbl">Together since</label>
      <input id="start" type="date" max="${toDateStr()}" value="${esc(S.meta.startDate || '')}">
      <label class="lbl">Our hashtag</label>
      <input id="tag" maxlength="30" placeholder="e.g. AshaAndRavi" value="${esc(S.meta.hashtag || '')}">
      <button class="btn" id="save">Save</button>
    </section>

    <section class="card">
      <h3>Online status</h3>
      <label class="consent"><input type="checkbox" id="showp" ${b.kv.get('showpresence') !== '0' ? 'checked' : ''}><span>Show my partner when I'm online and when I was last here.</span></label>
      <p class="tiny muted" data-ptext style="margin:6px 0 0"></p>
    </section>

    <section class="card">
      <h3>App lock</h3>
      <p class="muted">${hasPin ? 'A 4-digit PIN protects this device.' : 'Add a 4-digit PIN so nobody else can peek.'}</p>
      <div class="row">
        <input id="pin" inputmode="numeric" maxlength="4" placeholder="4 digits" style="max-width:130px">
        <button class="btn small" id="setpin">${hasPin ? 'Change PIN' : 'Set PIN'}</button>
        ${hasPin ? '<button class="btn ghost small" id="rmpin">Remove</button>' : ''}
      </div>
    </section>

    <section class="card">
      <h3>Account</h3>
      <p>${esc(b.email() || 'Signed in')}</p>
      <label class="consent"><input type="checkbox" id="mk" ${S.user && S.user.marketingOptIn ? 'checked' : ''}>
        <span>Email me reminders, tips and offers. <em>Optional.</em></span></label>
      <button class="btn ghost small danger" id="signout">Sign out</button>
    </section>

    <section class="card">
      <h3>Room</h3>
      <p>Code: <b class="codeinline">${esc(S.room)}</b></p>
      <div class="room-actions">
      <a class="btn small" href="#/plus">✨ Two Scoops Plus</a>
      <p class="muted tiny">Mode: ${b.mode === 'firebase' ? 'Live (Firebase)' : 'Demo (this browser only)'}</p>
      <button class="btn ghost small danger" id="leave">Leave room</button>
      ${b.mode === 'demo' ? '<button class="btn ghost small" id="reset">Reset demo data</button>' : ''}
      </div>
    </section>
    <p class="muted center tiny">Made with 🍦 for two</p>`;

    el.querySelector('#avatars').addEventListener('click', e => {
      const a = e.target.closest('button')?.dataset.a; if (!a) return;
      avatar = a;
      el.querySelectorAll('#avatars button').forEach(x => x.classList.toggle('on', x.dataset.a === a));
      el.querySelector('#pprev').innerHTML = preview();
    });
    el.querySelector('#pfile').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      try { photo = await cropSquare(f); el.querySelector('#pprev').innerHTML = preview(); ctx.toast('Photo ready. Tap Save.', '📷'); } catch (err) { ctx.toast(err.message, '⚠️'); }
    });
    el.querySelector('#prm')?.addEventListener('click', () => { photo = ''; el.querySelector('#pprev').innerHTML = preview(); el.querySelector('#prm').remove(); });
    el.querySelector('#colors').addEventListener('click', e => {
      const c = e.target.closest('button')?.dataset.c; if (!c) return;
      color = color === c ? '' : c;
      el.querySelectorAll('#colors button').forEach(x => x.classList.toggle('on', x.dataset.c === color));
      el.querySelector('#pprev').innerHTML = preview();
    });
    bindInstall(el);
    ctx.paintPresence();
    el.querySelector('#showp')?.addEventListener('change', e => { b.kv.set('showpresence', e.target.checked ? '1' : '0'); ctx.toast(e.target.checked ? 'Your partner can see when you are online' : 'You now appear offline', '🟢'); });
    el.querySelector('#gender').addEventListener('click', e => {
      const g = e.target.closest('button')?.dataset.g; if (!g) return;
      gender = g; el.querySelectorAll('#gender button').forEach(x => x.classList.toggle('on', x.dataset.g === g));
    });
    el.querySelector('#save').addEventListener('click', async () => {
      const name = el.querySelector('#name').value.trim();
      if (!name) { ctx.toast('Name can\'t be empty', '⚠️'); return; }
      try {
        const prev = S.members[me] || {};
        const bioV = (el.querySelector('#bio').value || '').trim().slice(0, 60);
        const rec = { ...prev, name, avatar, ...(gender ? { gender } : {}) };
        if (photo) rec.photo = photo; else delete rec.photo;
        if (bioV) rec.bio = bioV; else delete rec.bio;
        if (color) rec.color = color; else delete rec.color;
        await b.set(`${base}/members/${me}`, rec);
        await b.update(`${base}/meta`, {
          startDate: el.querySelector('#start').value || '',
          hashtag: el.querySelector('#tag').value.trim().replace(/^#/, '').replace(/\s+/g, ''),
        });
        b.kv.set('name', name); b.kv.set('avatar', avatar); if (gender) b.kv.set('gender', gender);
        ctx.toast('Saved 💗');
      } catch (e) { ctx.toast('Could not save: ' + (e.message || e), '⚠️'); }
    });
    el.querySelector('#setpin').addEventListener('click', async () => {
      const v = el.querySelector('#pin').value;
      if (!/^\d{4}$/.test(v)) { ctx.toast('PIN must be 4 digits', '⚠️'); return; }
      b.kv.set('pin', await sha256(v)); ctx.toast('PIN set', '🔒'); render();
    });
    el.querySelector('#rmpin')?.addEventListener('click', () => { b.kv.del('pin'); ctx.toast('PIN removed'); render(); });
    el.querySelector('#mk').addEventListener('change', async e => {
      try { S.user = await saveUserRecord(b, { marketingOptIn: e.target.checked }); ctx.toast(e.target.checked ? 'You\'ll get our emails 💌' : 'Unsubscribed', '✉️'); }
      catch (err) { e.target.checked = !e.target.checked; ctx.toast('Could not save', '⚠️'); }
    });
    el.querySelector('#signout').addEventListener('click', async () => {
      if (!confirm('Sign out of this device?')) return;
      await b.signOut(); location.hash = ''; location.reload();
    });
    el.querySelector('#leave').addEventListener('click', () => {
      if (confirm('Leave this room? You can rejoin with the code if there is space.')) ctx.leaveRoom();
    });
    el.querySelector('#reset')?.addEventListener('click', () => {
      if (confirm('Delete all demo data in this browser?')) {
        b.reset(); b.kv.del('room'); location.hash = ''; location.reload();
      }
    });
  }
  render();
  return () => {};
}
