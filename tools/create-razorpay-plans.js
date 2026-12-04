// One-off: creates the two Razorpay plans (monthly 99, yearly 799) and prints their ids.
// Run on your own computer: RAZORPAY_KEY_ID=... RAZORPAY_KEY_SECRET=... node tools/create-razorpay-plans.js
// Put the printed ids in functions/.env. Never share or commit the secret.
const id = process.env.RAZORPAY_KEY_ID, secret = process.env.RAZORPAY_KEY_SECRET;
if (!id || !secret) { console.error('Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET'); process.exit(1); }
const mk = async (period, amount, name) => {
  const r = await fetch('https://api.razorpay.com/v1/plans', {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(id + ':' + secret).toString('base64'), 'Content-Type': 'application/json' },
    body: JSON.stringify({ period, interval: 1, item: { name, amount, currency: 'INR' } }),
  });
  const j = await r.json(); if (!r.ok) throw new Error(JSON.stringify(j)); return j.id;
};
(async () => {
  console.log('PLAN_MONTHLY=' + await mk('monthly', 9900, 'Two Scoops Plus monthly'));
  console.log('PLAN_YEARLY=' + await mk('yearly', 79900, 'Two Scoops Plus yearly'));
})().catch(e => { console.error(e.message); process.exit(1); });
