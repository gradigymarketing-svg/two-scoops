// Two Scoops Plus plans: subscribe, see status, cancel auto-renew.
// Payment runs through Razorpay Checkout. The server (functions/index.js) confirms it by webhook
// and writes rooms/<room>/pass/paid, which the rest of the app already reads.
import { esc } from '../util.js';
import cfg from '../../firebase-config.js';
import { PLANS, plusState, fmtLeft } from '../plus.js';

function loadCheckout() {
  return new Promise((res, rej) => {
    if (window.Razorpay) return res();
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => res(); s.onerror = () => rej(new Error('Could not load the payment window. Check your connection.'));
    document.head.appendChild(s);
  });
}

export function mountPlan(el, ctx) {
  const { b, base, me } = ctx;
  let passes = {}, busy = '', waiting = false, sawUntil = 0;
  const offs = [];

  const live = b.mode === 'demo' || !!cfg.billingLive;
  const paidActive = () => passes.paid && passes.paid.until > Date.now();
  const trialEligible = () => !passes.paid;

  function render() {
    const st = plusState(passes);
    const paid = passes.paid;
    el.innerHTML = `
    <section class="card plus-hero"><h2>Two Scoops Plus ✨</h2>
      <p class="muted">One subscription covers you both. Either of you can pay.</p>
      ${paidActive() ? `<p class="plus-ok"><b>Plus is active</b> · ${esc(fmtLeft(paid.until - Date.now()))} left${paid.plan === 'quarter' ? ' (3-month pass)' : ''}</p>`
        : st.active ? `<p class="muted tiny">A free pass is on for ${esc(fmtLeft(st.left))}. Subscribe to keep Plus on.</p>` : ''}
      ${waiting ? '<p class="muted tiny">Confirming your payment… this takes a few seconds.</p>' : ''}
    </section>
    <section class="card"><b>What Plus gives you</b>
      <ul class="plus-list"><li>🔥 Late Night Steamy level (heat 3)</li><li>💞 Covers both of you on one payment</li><li>✨ New Plus extras as we add them</li></ul>
    </section>
    <div id="plans">${Object.entries(PLANS).map(([id, p]) => `
      <section class="card plan ${p.best ? 'best' : ''}">
        ${p.best ? '<span class="plan-tag">Best value</span>' : ''}
        <div class="plan-row"><div><b>${p.label}</b><div class="muted tiny">${p.note}</div></div>
        <div class="plan-price"><b>${p.price}</b><div class="muted tiny">${p.per}</div></div></div>
        <button class="btn small" data-plan="${id}" ${busy || !live ? 'disabled' : ''}>${!live ? 'Coming soon' : busy === id ? 'Opening…' : id !== 'quarter' && trialEligible() ? 'Start 7-day free trial' : 'Choose ' + p.label.toLowerCase()}</button>
      </section>`).join('')}</div>
    ${paid && (paid.plan === 'monthly' || paid.plan === 'yearly') ? '<button class="btn ghost small" id="cancel">Stop auto-renew</button>' : ''}
    <p class="muted tiny center">Pay by UPI, card or netbanking via Razorpay. Free trial: you are charged after 7 days, cancel before then to pay nothing. Subscriptions renew until you stop them; access stays on until the paid time ends. See the <a href="terms.html">billing terms</a>. Questions: use the email you signed up with.</p>
    <p class="center"><a href="#/us" class="muted tiny">← Back</a></p>`;

    el.querySelectorAll('[data-plan]').forEach(btn => btn.addEventListener('click', () => buy(btn.dataset.plan)));
    el.querySelector('#cancel')?.addEventListener('click', cancel);
  }

  async function buy(plan) {
    busy = plan; render();
    try {
      if (b.mode === 'demo') {
        const days = plan === 'yearly' ? 365 : plan === 'quarter' ? 90 : 30;
        await b.set(`${base}/pass/paid`, { until: Date.now() + days * 86400000, kind: 'paid', plan, ts: Date.now() });
        ctx.toast('Demo: Plus switched on ✨', '✨'); busy = ''; render(); return;
      }
      const r = await b.callFn('createCheckout', { room: S_room(ctx), plan });
      await loadCheckout();
      sawUntil = (passes.paid && passes.paid.until) || 0;
      const opts = {
        key: r.keyId, name: 'Two Scoops Plus', description: PLANS[plan].label + (r.trial ? ' · 7-day free trial' : ''),
        prefill: { email: r.email }, theme: { color: '#f06292' },
        handler: () => { waiting = true; busy = ''; render(); setTimeout(() => { if (waiting) { waiting = false; render(); } }, 45000); },
        modal: { ondismiss: () => { busy = ''; render(); } },
      };
      if (r.subscriptionId) opts.subscription_id = r.subscriptionId; else opts.order_id = r.orderId;
      new window.Razorpay(opts).open();
    } catch (e) { busy = ''; ctx.toast(e.message || 'Could not start payment', '⚠️'); render(); }
  }

  async function cancel() {
    if (!confirm('Stop auto-renew? Plus stays on until the paid time ends.')) return;
    try { await b.callFn('cancelPlus', { room: S_room(ctx) }); ctx.toast('Auto-renew stopped. Plus stays until the end of the period.', '✅'); }
    catch (e) { ctx.toast(e.message || 'Could not cancel', '⚠️'); }
  }

  offs.push(b.on(`${base}/pass`, v => {
    passes = v || {};
    if (waiting && passes.paid && passes.paid.until > sawUntil) { waiting = false; ctx.toast('Payment received. Plus is on for you both ✨', '✨'); }
    render();
  }, { last: 40, onError: () => {} }));
  const tick = setInterval(render, 60000);
  render();
  return () => { offs.forEach(o => { try { o && o(); } catch {} }); clearInterval(tick); };
}

// room id = last path part of base ("rooms/<id>")
const S_room = ctx => ctx.base.split('/').filter(Boolean).pop();
