// Two Scoops Plus billing. Razorpay does the charging; these functions create the
// payment and, after Razorpay confirms it by webhook, write the paid pass the app reads.
// Paid access lives at rooms/<room>/pass/paid = { until, kind:'paid', plan, ts }.
// Clients cannot write that id (see database.rules.json); only this server (admin SDK) can.
const crypto = require('crypto');
const admin = require('firebase-admin');
const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https');
const { defineSecret, defineString } = require('firebase-functions/params');

admin.initializeApp({ databaseURL: 'https://two-scoops-333bd-default-rtdb.asia-southeast1.firebasedatabase.app' });
const db = admin.database();

const KEY_ID = defineString('RAZORPAY_KEY_ID');
const PLAN_MONTHLY = defineString('PLAN_MONTHLY');
const PLAN_YEARLY = defineString('PLAN_YEARLY');
const KEY_SECRET = defineSecret('RAZORPAY_KEY_SECRET');
const HOOK_SECRET = defineSecret('RAZORPAY_WEBHOOK_SECRET');

const REGION = 'asia-south1';
const DAY = 86400000;
const TRIAL_DAYS = 7;
const GRACE = 2 * DAY; // keep access a little past a renewal date while the charge settles
const QUARTER_PAISE = 19900;

async function rz(path, method, body) {
  const auth = Buffer.from(KEY_ID.value() + ':' + KEY_SECRET.value()).toString('base64');
  const r = await fetch('https://api.razorpay.com/v1' + path, {
    method, headers: { Authorization: 'Basic ' + auth, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json();
  if (!r.ok) { console.error('razorpay', path, j); throw new HttpsError('internal', (j.error && j.error.description) || 'Payment provider error'); }
  return j;
}

async function requireMember(request, room) {
  const a = request.auth;
  if (!a || !a.token.email_verified) throw new HttpsError('unauthenticated', 'Verify your email first');
  if (typeof room !== 'string' || !/^[A-Za-z0-9_-]{4,64}$/.test(room)) throw new HttpsError('invalid-argument', 'Bad room');
  const m = await db.ref(`rooms/${room}/members/${a.uid}`).get();
  if (!m.exists()) throw new HttpsError('permission-denied', 'Not in this room');
  return a;
}

async function grant(room, until, plan, why) {
  const ref = db.ref(`rooms/${room}/pass/paid`);
  await ref.transaction(cur => {
    if (cur && cur.until >= until) return cur; // never shorten
    return { until, kind: 'paid', plan, ts: Date.now(), why };
  });
}

// Start a purchase. plan: 'monthly' | 'yearly' (auto-renew, 7-day trial first time) | 'quarter' (one-off 3 months).
exports.createCheckout = onCall({ region: REGION, secrets: [KEY_SECRET] }, async request => {
  const { room, plan } = request.data || {};
  const a = await requireMember(request, room);
  const notes = { room, uid: a.uid, plan };
  if (plan === 'quarter') {
    const o = await rz('/orders', 'POST', { amount: QUARTER_PAISE, currency: 'INR', receipt: `q-${room}-${Date.now()}`.slice(0, 40), notes: { ...notes, kind: 'quarter' } });
    return { keyId: KEY_ID.value(), orderId: o.id, plan, email: a.token.email || '' };
  }
  if (plan !== 'monthly' && plan !== 'yearly') throw new HttpsError('invalid-argument', 'Unknown plan');
  const hadPaid = (await db.ref(`rooms/${room}/pass/paid`).get()).exists();
  const body = {
    plan_id: plan === 'monthly' ? PLAN_MONTHLY.value() : PLAN_YEARLY.value(),
    total_count: plan === 'monthly' ? 120 : 10,
    customer_notify: 1, notes: { ...notes, kind: 'sub' },
  };
  if (!hadPaid) body.start_at = Math.floor((Date.now() + TRIAL_DAYS * DAY) / 1000);
  const s = await rz('/subscriptions', 'POST', body);
  await db.ref(`rooms/${room}/billing`).update({ sub: s.id, plan, by: a.uid, status: s.status });
  return { keyId: KEY_ID.value(), subscriptionId: s.id, plan, trial: !hadPaid, email: a.token.email || '' };
});

// Stop auto-renew at the end of the paid period. Access continues until the paid time runs out.
exports.cancelPlus = onCall({ region: REGION, secrets: [KEY_SECRET] }, async request => {
  const { room } = request.data || {};
  await requireMember(request, room);
  const sub = (await db.ref(`rooms/${room}/billing/sub`).get()).val();
  if (!sub) throw new HttpsError('failed-precondition', 'No subscription to cancel');
  await rz(`/subscriptions/${sub}/cancel`, 'POST', { cancel_at_cycle_end: 1 });
  await db.ref(`rooms/${room}/billing`).update({ status: 'cancelling' });
  return { ok: true };
});

// Razorpay webhook: set its URL to https://<region>-two-scoops-333bd.cloudfunctions.net/razorpayWebhook
// and subscribe to subscription.authenticated, subscription.charged, subscription.cancelled,
// subscription.halted and payment.captured.
exports.razorpayWebhook = onRequest({ region: REGION, secrets: [HOOK_SECRET] }, async (req, res) => {
  const sig = req.get('x-razorpay-signature') || '';
  const want = crypto.createHmac('sha256', HOOK_SECRET.value()).update(req.rawBody).digest('hex');
  const ok = sig.length === want.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want));
  if (!ok) { res.status(400).send('bad signature'); return; }
  const evt = req.body, id = req.get('x-razorpay-event-id') || '';
  try {
    const seen = id ? db.ref(`webhookSeen/${id}`) : null;
    if (seen && (await seen.get()).exists()) { res.send('dup'); return; }
    const type = evt.event;
    const sub = evt.payload && evt.payload.subscription && evt.payload.subscription.entity;
    const pay = evt.payload && evt.payload.payment && evt.payload.payment.entity;
    if (sub && sub.notes && sub.notes.room) {
      const room = sub.notes.room, plan = sub.notes.plan;
      if (type === 'subscription.authenticated' && sub.start_at) await grant(room, sub.start_at * 1000 + GRACE, plan, 'trial');
      if (type === 'subscription.charged' && sub.current_end) await grant(room, sub.current_end * 1000 + GRACE, plan, 'charged');
      if (type === 'subscription.cancelled' || type === 'subscription.halted' || type === 'subscription.completed') {
        await db.ref(`rooms/${room}/billing`).update({ status: sub.status });
      }
      if (type === 'subscription.charged' || type === 'subscription.authenticated') await db.ref(`rooms/${room}/billing`).update({ status: sub.status });
    }
    if (type === 'payment.captured' && pay && pay.notes && pay.notes.kind === 'quarter' && pay.notes.room) {
      const cur = (await db.ref(`rooms/${pay.notes.room}/pass/paid/until`).get()).val() || 0;
      await grant(pay.notes.room, Math.max(cur, Date.now()) + 90 * DAY, 'quarter', 'order');
    }
    if (seen) await seen.set(Date.now());
    res.send('ok');
  } catch (e) { console.error(e); res.status(500).send('error'); }
});
