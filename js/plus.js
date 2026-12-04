// Plus passes: free, time-boxed tastes of Two Scoops Plus. No ads, no payment yet.
//  - Daily Plus Hour: one free hour per room per day.
//  - Streak pass: a 24-hour pass each time the shared streak reaches a new multiple of 7 days.
// Passes belong to the room, so when one partner claims, both unlock.
// Stored at rooms/<room>/pass/<id> = { until, kind, by, ts }. Write-once per id (see database.rules.json).
// Note: passes are written by the client, so treat them as a soft gate. Paid Plus will use a server-written flag.
import { esc, toDateStr } from './util.js';

export const HOUR = 3600000, DAY = 86400000;

export function plusState(passes, now = Date.now()) {
  let until = 0, kind = '';
  for (const p of Object.values(passes || {})) {
    if (p && p.until > until) { until = p.until; kind = p.kind; }
  }
  return { active: until > now, until, kind, left: Math.max(0, until - now) };
}

export const PLANS = {
  monthly: { label: 'Monthly', price: '₹99', per: 'per month', note: 'Cancel any time' },
  yearly: { label: 'Yearly', price: '₹799', per: 'per year', note: 'Save about 33%', best: true },
  quarter: { label: '3 months', price: '₹199', per: 'one-off', note: 'No auto-renew' },
};

export const fmtLeft = ms => {
  if (ms >= 2 * DAY) return Math.round(ms / DAY) + ' days';
  const m = Math.ceil(ms / 60000);
  if (m >= 90) return Math.round(m / 60) + ' h';
  return m + ' min';
};

export function canClaimHour(passes, today = toDateStr()) { return !(passes && passes['d-' + today]); }
export function streakPassId(streak) { const n = Math.floor((streak || 0) / 7); return n >= 1 ? 's-' + n : null; }
export function canClaimStreak(passes, streak) { const id = streakPassId(streak); return !!id && !(passes && passes[id]); }

export async function claim(b, base, me, id, kind) {
  const now = Date.now();
  await b.set(`${base}/pass/${id}`, { until: now + (kind === 'hour' ? HOUR : DAY), kind, by: me, ts: now });
}

// Card for Home / Late Night. `streak` = shared streak in days.
export function plusCardHTML(passes, streak, { compact = false, reason = '' } = {}) {
  const st = plusState(passes);
  const hour = canClaimHour(passes), sp = canClaimStreak(passes, streak);
  if (st.active) {
    return `<section class="card plus-card on"><div class="plus-row"><span class="plus-ic">✨</span>
      <div><b>Plus is on</b><div class="muted tiny">${fmtLeft(st.left)} left for you both${st.kind === 'streak' ? ' (streak pass)' : st.kind === 'paid' ? ' (subscription)' : ''}</div></div></div>
      ${sp ? `<button class="btn small" data-plus="streak">🔥 Claim your streak pass (24 h)</button>` : ''}</section>`;
  }
  return `<section class="card plus-card"><div class="plus-row"><span class="plus-ic">✨</span>
    <div><b>${reason || 'Two Scoops Plus, free for an hour'}</b>
    <div class="muted tiny">Try the Plus extras together. ${hour ? 'Your free hour for today is ready.' : 'Today\'s free hour is used. Come back tomorrow.'}</div></div></div>
    ${hour ? `<button class="btn small" data-plus="hour">Start my free Plus hour</button>` : ''}
    <a class="btn ghost small" href="#/plus">See Plus plans</a>
    ${sp ? `<button class="btn small" data-plus="streak">🔥 Claim your streak pass (24 h)</button>` : ''}
    ${!hour && !sp && !compact ? '<p class="muted tiny" style="margin:6px 0 0">Keep your streak going: every 7 days earns a 24-hour pass.</p>' : ''}</section>`;
}

export function bindPlusCard(root, ctx, passes, streak, done) {
  root.querySelectorAll('[data-plus]').forEach(btn => btn.addEventListener('click', async () => {
    const k = btn.dataset.plus;
    btn.disabled = true;
    try {
      if (k === 'hour' && canClaimHour(passes)) await claim(ctx.b, ctx.base, ctx.me, 'd-' + toDateStr(), 'hour');
      else if (k === 'streak' && canClaimStreak(passes, streak)) await claim(ctx.b, ctx.base, ctx.me, streakPassId(streak), 'streak');
      ctx.toast('Plus is on for you both ✨', '✨');
      done && done();
    } catch (e) { btn.disabled = false; ctx.toast('Could not start Plus: ' + (e.message || e), '⚠️'); }
  }));
}
