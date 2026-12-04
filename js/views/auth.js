import { esc, mascot } from '../util.js';
import { installHTML, bindInstall } from '../pwa.js';

const ERR = {
  'auth/email-already-in-use': 'That email already has an account. Try signing in.',
  'auth/credential-already-in-use': 'That email already has an account. Try signing in.',
  'auth/invalid-email': 'That email doesn\'t look right.',
  'auth/weak-password': 'Use at least 6 characters for your password.',
  'auth/invalid-credential': 'Email or password is wrong.',
  'auth/wrong-password': 'Email or password is wrong.',
  'auth/user-not-found': 'Email or password is wrong.',
  'auth/too-many-requests': 'Too many tries. Wait a minute and try again.',
  'auth/network-request-failed': 'No connection. Check your internet.',
  'auth/operation-not-allowed': 'Email sign-in isn\'t switched on yet (Firebase → Authentication → Sign-in method).',
};
export const TERMS_VERSION = '2026-12';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Saves the email + consent record. Safe to call again to update the opt-in.
export async function saveUserRecord(b, extra = {}) {
  const prev = (await b.get(`users/${b.uid}`)) || {};
  const rec = {
    email: prev.email || b.email(),
    marketingOptIn: false,
    createdAt: Date.now(),
    ...prev, ...extra,
  };
  if (extra.marketingOptIn !== undefined) rec.consentAt = Date.now();
  await b.set(`users/${b.uid}`, rec);
  return rec;
}

export function mountAuth(root, b, onDone) {
  let mode = 'signup', lastEmail = '';
  const upgrading = b.mode === 'firebase' && !!b.uid; // old anonymous user adding an email

  function render(msg = '', ok = false) {
    const t = { signup: 'Create your account', signin: 'Welcome back', reset: 'Reset password' }[mode];
    root.innerHTML = `
    <div class="welcome">
      <div class="hero-mascot">${mascot(96, 'bounce')}</div>
      <h1>Two Scoops</h1>
      <p class="sub">${upgrading && mode === 'signup' ? 'Add your email to keep your room safe and recover it on any phone.' : 'A tiny private world for the two of you.'}</p>
      <form class="card" id="f" novalidate>
        <h3>${t}</h3>
        <label class="lbl" for="em">Email</label>
        <input id="em" type="email" autocomplete="email" inputmode="email" placeholder="you@example.com" value="${esc(lastEmail)}" required>
        ${mode !== 'reset' ? `<label class="lbl" for="pw">Password</label>
        <input id="pw" type="password" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}" placeholder="${mode === 'signup' ? 'At least 6 characters' : 'Your password'}" required>` : ''}
        ${mode === 'signup' ? `<label class="consent"><input type="checkbox" id="tc">
          <span>I agree to the <a href="terms.html" target="_blank" rel="noopener">Terms &amp; Conditions</a> and <a href="terms.html#privacy" target="_blank" rel="noopener">Privacy Policy</a>, including getting reminders, tips and offers by email. <em>You can unsubscribe any time.</em></span></label>` : ''}
        <p id="msg" class="${ok ? 'ok' : 'err'}" role="alert" style="min-height:1.2em">${esc(msg)}</p>
        <button class="btn" id="go" type="submit">${{ signup: 'Create account', signin: 'Sign in', reset: 'Send reset link' }[mode]}</button>
        <p class="center tiny" style="margin-top:12px">
          ${mode === 'signup' ? '<a href="#" data-m="signin">I already have an account</a>' : ''}
          ${mode === 'signin' ? '<a href="#" data-m="signup">Create an account</a> · <a href="#" data-m="reset">Forgot password?</a>' : ''}
          ${mode === 'reset' ? '<a href="#" data-m="signin">Back to sign in</a>' : ''}
        </p>
      </form>
      ${installHTML()}
    </div>`;
    bindInstall(root);
    root.querySelectorAll('[data-m]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); mode = a.dataset.m; render(); }));
    root.querySelector('#f').addEventListener('submit', submit);
  }

  async function submit(e) {
    e.preventDefault();
    const email = root.querySelector('#em').value.trim().toLowerCase();
    lastEmail = email;
    const pw = root.querySelector('#pw')?.value || '';
    const btn = root.querySelector('#go');
    if (!EMAIL_RE.test(email)) return render('Please enter a valid email.');
    if (mode !== 'reset' && pw.length < 6) return render('Password needs at least 6 characters.');
    const tc = !!root.querySelector('#tc')?.checked;
    if (mode === 'signup' && !tc) return render('Please accept the Terms & Conditions to continue.');
    btn.disabled = true; btn.textContent = 'One sec…';
    try {
      if (mode === 'reset') {
        await b.resetPassword(email);
        mode = 'signin'; render('If that email has an account, a reset link is on its way.', true); return;
      }
      if (mode === 'signup') {
        await b.signUp(email, pw);
        await saveUserRecord(b, { email, marketingOptIn: true, termsAcceptedAt: Date.now(), termsVersion: TERMS_VERSION });
      } else {
        await b.signIn(email, pw);
        const rec = await b.get(`users/${b.uid}`);
        if (!rec) await saveUserRecord(b, { email, marketingOptIn: false }); // older account: never assume consent
      }
      onDone();
    } catch (err) {
      console.warn(err);
      render(ERR[err.code] || ('Something went wrong: ' + (err.message || err)));
    }
  }
  render();
}

// Shown until the person clicks the link in the verification email.
export function mountVerify(root, b, onDone) {
  function render(msg = '', ok = false) {
    root.innerHTML = `
    <div class="welcome">
      <div class="hero-mascot">${mascot(96, 'bounce')}</div>
      <h1>Check your email 💌</h1>
      <p class="sub">We sent a verification link to<br><b>${esc(b.email())}</b></p>
      <div class="card">
        <p class="muted">Tap the link in that email, then come back here. Check your spam folder if you can't see it. This keeps Two Scoops safe for real couples only.</p>
        <p id="msg" class="${ok ? 'ok' : 'err'}" role="alert" style="min-height:1.2em">${esc(msg)}</p>
        <button class="btn" id="chk">I've verified my email</button>
        <button class="btn ghost small" id="resend" style="margin-top:8px">Resend the email</button>
        <p class="center tiny" style="margin-top:12px"><a href="#" id="out">Use a different email (sign out)</a></p>
      </div>
    </div>`;
    root.querySelector('#chk').addEventListener('click', async e => {
      e.target.disabled = true;
      try {
        if (await b.refreshVerified()) return onDone();
        render('Not verified yet. Tap the link in the email first.');
      } catch (err) { render(ERR[err.code] || 'Could not check. Try again.'); }
    });
    root.querySelector('#resend').addEventListener('click', async () => {
      try { await b.resendVerification(); render('Sent again. Check your inbox.', true); }
      catch (err) { render(ERR[err.code] || 'Could not send. Try again in a minute.'); }
    });
    root.querySelector('#out').addEventListener('click', async e => { e.preventDefault(); await b.signOut(); location.reload(); });
  }
  render();
}
