// Daily gifts and streak rewards. Free hearts 💗, earned by opening the app and claiming each day.
// Data: rooms/<room>/rewards/<uid> = { streak, best, last, hearts, ms:{7:true,...}, bonus:'YYYY-MM-DD' }
// Hearts are a free in-app currency (to be spent in Our Home). They are never sold and have no cash value.
import { esc, toDateStr, daysAgoStr } from './util.js';

export const CYCLE = [5, 5, 10, 10, 15, 20, 50]; // hearts for day 1..7 of the weekly cycle
export const MILESTONES = [
  { d: 7, h: 50, t: '1 week' }, { d: 30, h: 200, t: '1 month' },
  { d: 100, h: 600, t: '100 days' }, { d: 365, h: 2000, t: '1 year' },
];
export const BONUS = 5; // each of you, on a day you both claimed

export function rewardState(r, today = toDateStr()) {
  r = r || {};
  const claimedToday = r.last === today;
  const alive = r.last === today || r.last === daysAgoStr(1);
  const streak = alive ? (r.streak || 0) : 0;
  const nextStreak = claimedToday ? streak : streak + 1;
  const day = ((Math.max(1, nextStreak) - 1) % 7) + 1;
  return { hearts: r.hearts || 0, streak, best: r.best || 0, claimedToday, day, reward: CYCLE[day - 1], nextStreak, ms: r.ms || {}, bonusDone: r.bonus === today };
}

export async function claimDaily(b, base, me, r) {
  const today = toDateStr(), st = rewardState(r, today);
  if (st.claimedToday) return null;
  const ms = { ...st.ms };
  let msGain = 0;
  for (const m of MILESTONES) if (st.nextStreak >= m.d && !ms[m.d]) { ms[m.d] = true; msGain += m.h; }
  const rec = { ...(r || {}), streak: st.nextStreak, best: Math.max(st.best, st.nextStreak), last: today, hearts: st.hearts + st.reward + msGain, ms };
  await b.set(`${base}/rewards/${me}`, rec);
  return { gain: st.reward, msGain, day: st.day, streak: st.nextStreak };
}

export async function claimBonus(b, base, me, r) {
  const today = toDateStr();
  await b.set(`${base}/rewards/${me}`, { ...r, hearts: (r.hearts || 0) + BONUS, bonus: today });
}

const bothToday = (mine, theirs, today = toDateStr()) => !!(mine && theirs && mine.last === today && theirs.last === today);

// Compact card for Home. all = rewards node ({uid: record}).
export function dailyCardHTML(all, me, pu) {
  const mine = (all || {})[me], theirs = pu ? (all || {})[pu] : null, st = rewardState(mine);
  const bonus = bothToday(mine, theirs) && !st.bonusDone;
  return `<section class="card gift-card"><div class="gift-row"><span class="gift-ic">🎁</span>
    <div><b>${st.claimedToday ? 'Today\'s gift claimed' : `Daily gift: day ${st.day}, +${st.reward} 💗`}</b>
    <div class="muted tiny">🔥 ${st.streak}-day streak · ${st.hearts} 💗 · <a href="#/rewards">see rewards</a></div></div></div>
    ${!st.claimedToday ? '<button class="btn small" data-gift="daily">Claim my gift</button>' : ''}
    ${bonus ? `<button class="btn small" data-gift="bonus">💞 You both claimed! +${BONUS} 💗</button>` : ''}</section>`;
}

export function bindGift(root, ctx, all, done) {
  root.querySelectorAll('[data-gift]').forEach(btn => btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      const mine = (all() || {})[ctx.me] || {};
      if (btn.dataset.gift === 'daily') {
        const r = await claimDaily(ctx.b, ctx.base, ctx.me, mine);
        if (r) { ctx.award('daily'); ctx.toast(`+${r.gain + r.msGain} 💗 · ${r.streak}-day streak!${r.msGain ? ' Milestone bonus!' : ''}`, '🎁'); }
      } else { await claimBonus(ctx.b, ctx.base, ctx.me, mine); ctx.toast(`+${BONUS} 💗 for showing up together`, '💞'); }
      done && done();
    } catch (e) { btn.disabled = false; ctx.toast('Could not claim: ' + (e.message || e), '⚠️'); }
  }));
}

export function mountRewards(el, ctx) {
  const { S, b, base, me } = ctx;
  const pu = ctx.partnerUid();
  let all = {};
  function render() {
    const mine = all[me], theirs = pu ? all[pu] : null, st = rewardState(mine), ps = rewardState(theirs);
    const next = MILESTONES.find(m => !st.ms[m.d]);
    el.innerHTML = `
    <h2 class="page-title">Rewards</h2>
    <section class="card center"><div class="big-count"><b>${st.hearts}</b><span>hearts 💗</span></div>
      <p class="muted tiny">🔥 ${st.streak}-day streak · best ${st.best}${pu ? ` · ${esc(ctx.partner().name)}: ${ps.streak}-day streak` : ''}</p>
      ${st.claimedToday ? '<p><b>Today\'s gift is claimed ✅</b></p>' : `<button class="btn big" data-gift="daily">Claim day ${st.day}: +${st.reward} 💗</button>`}
    </section>
    <section class="card"><b>This week</b>
      <div class="gift-strip">${CYCLE.map((h, i) => {
        const d = i + 1, done = st.claimedToday ? d <= st.day : d < st.day, today = !st.claimedToday && d === st.day;
        return `<div class="gift-day ${done ? 'done' : ''} ${today ? 'today' : ''}"><small>Day ${d}</small><span>${done ? '✅' : d === 7 ? '🎁' : '💗'}</span><b>+${h}</b></div>`;
      }).join('')}</div>
      <p class="muted tiny" style="margin-bottom:0">Miss a day and the week starts over. Day 7 pays the most.</p></section>
    <section class="card"><b>Streak milestones</b>
      ${MILESTONES.map(m => `<div class="ms-row ${st.ms[m.d] ? 'done' : ''}"><span>${st.ms[m.d] ? '🏆' : '🔒'} ${m.t} (${m.d} days)</span><b>+${m.h} 💗</b></div>`).join('')}
      ${next ? `<p class="muted tiny" style="margin-bottom:0">Next: ${next.t}, ${Math.max(0, next.d - st.streak)} day${next.d - st.streak === 1 ? '' : 's'} to go.</p>` : ''}</section>
    ${pu ? `<section class="card"><b>Together bonus</b><p class="muted tiny">When you both claim on the same day, each of you can collect +${BONUS} 💗.</p>
      ${mine && theirs && mine.last === theirs.last && st.claimedToday && !st.bonusDone ? `<button class="btn small" data-gift="bonus">💞 Collect +${BONUS} 💗</button>` : `<p class="tiny" style="margin:0">${st.bonusDone ? 'Collected today ✅' : 'Waiting for you both to claim today.'}</p>`}</section>` : ''}
    <p class="muted tiny center">Hearts are free and can't be bought or cashed out. You will spend them on furniture and outfits in Our Home.</p>
    <p class="center"><a href="#/home" class="muted tiny">← Back</a></p>`;
    bindGift(el, ctx, () => all, () => {});
  }
  const off = b.on(`${base}/rewards`, v => { all = v || {}; render(); }, { onError: () => {} });
  render();
  return () => { try { off && off(); } catch {} };
}
