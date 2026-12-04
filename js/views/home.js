import { esc, avHTML, mascot, daysBetween, nextMonthiversary, nextMilestone } from '../util.js';
import { GAMES } from '../decks.js';
import { MOODS, MOOD_BY_ID, cycleInfo } from '../cycle.js';
import { daysUntil } from './ours.js';
import { levelInfo, streakInfo, questState } from '../xp.js';
import { plusCardHTML, bindPlusCard, plusState } from '../plus.js';
import { dailyCardHTML, bindGift } from '../rewards.js';

export function mountHome(el, ctx) {
  const { S, b, base, me } = ctx;
  let rewards = {}, xp = null, act = null, play = null, stats = null, moods = null, events = null, theirCare = null, myCyc = null, passes = {};
  const offs = [];

  const today = new Date().toDateString();
  function moodCard(partner) {
    const m = (moods || {})[me], pm = partner ? (moods || {})[partner.uid] : null;
    const fresh = x => x && new Date(x.ts).toDateString() === today ? x : null;
    const mine = fresh(m), theirs = fresh(pm);
    return `<section class="card mood">
      <h3>How are you feeling?</h3>
      <div class="chips left" id="moods">${MOODS.map(([id, e, l]) => `<button class="chipbtn ${mine && mine.v === id ? 'on' : ''}" data-v="${id}" title="${l}">${e}</button>`).join('')}</div>
      ${theirs && MOOD_BY_ID[theirs.v] ? `<p class="muted tiny" style="margin-top:8px">${esc(partner.name)} is feeling ${MOOD_BY_ID[theirs.v][1]} ${MOOD_BY_ID[theirs.v][2].toLowerCase()} today</p>` : ''}
    </section>`;
  }
  function nextDate() {
    const list = [];
    Object.values(events || {}).forEach(e => list.push({ title: e.title, left: daysUntil(e.date, e.yearly), ok: e.yearly || daysUntil(e.date, false) >= 0 }));
    if (S.meta.startDate) list.push({ title: 'Our anniversary', left: daysUntil(S.meta.startDate, true), ok: true });
    const n = list.filter(x => x.ok && x.left <= 30).sort((a, b) => a.left - b.left)[0];
    return n ? `<a class="banner" href="#/ours">🎂 ${esc(n.title)} ${n.left === 0 ? 'is <b>today</b>!' : `in <b>${n.left}</b> day${n.left === 1 ? '' : 's'}`}</a>` : '';
  }
  const streakNow = () => streakInfo(act, S.order).streak;
  function levelStrip() {
    const all = Object.values(xp || {});
    const total = all.reduce((a, x) => a + (x.total || 0), 0);
    const L = levelInfo(total), st = streakInfo(act, S.order), q = questState(act, me), dq = q.filter(x => x.done).length;
    return `<a class="card lvlstrip" href="#/levels">
      <div class="lvl-pill">Lv ${L.level}</div>
      <div class="lvl-mid"><b>${esc(L.name)}</b><div class="bar"><i style="width:${Math.round(L.into / L.need * 100)}%"></i></div></div>
      <div class="lvl-right"><span>🔥 ${st.streak}</span><small>${dq}/3 quests</small></div>
    </a>`;
  }
  function careBanner() {
    const mine = cycleInfo(myCyc);
    const info = theirCare && theirCare.phase ? theirCare : mine;
    if (!info || !(info.phase === 'pms' || info.phase === 'period' || info.daysToNext <= 3)) return '';
    const label = info.phase === 'period' ? 'Period days' : info.phase === 'pms' ? 'PMS window' : 'Period due soon';
    const tail = theirCare && theirCare.phase ? 'Tap to see how to help' : 'Be gentle with yourself';
    return `<a class="banner care" href="#/care">🌸 ${label}. ${tail}</a>`;
  }

  function inviteUrl() {
    return location.origin + location.pathname + '?join=' + S.room;
  }

  function render() {
    const partner = ctx.partner();
    const start = S.meta.startDate;
    let days = null;
    if (start) days = daysBetween(start);
    const mi = start ? nextMonthiversary(start) : null;
    const ms = days != null ? nextMilestone(days) : null;
    const live = play && play.game && partner && play.by !== me && Date.now() - (play.ts || 0) < 30 * 60000;

    el.innerHTML = `
    <section class="hero card">
      ${mascot(88, 'bounce')}
      <div class="names">${avHTML(S.me, 'md')} ${esc(S.me.name)} <span class="heart">💗</span> ${partner ? avHTML(partner, 'md') + '<i class="pdot" data-pdot></i> ' + esc(partner.name) : '…'}</div>
      ${partner ? '<div class="muted tiny" data-ptext></div>' : ''}
      ${days != null
        ? `<div class="big-count"><b>${days < 0 ? 0 : days}</b><span>days together</span></div>
           <div class="chips">
             ${mi ? `<span class="chip">🍰 ${mi.months}-month day in ${mi.days} day${mi.days === 1 ? '' : 's'}</span>` : ''}
             ${ms ? `<span class="chip">🎯 Day ${ms.target} in ${ms.left}</span>` : ''}
           </div>`
        : `<p class="muted">Set the day your story began to start the counter.</p><a class="btn small" href="#/us">Set start date</a>`}
      ${S.meta.hashtag ? `<div class="hashtag">#${esc(S.meta.hashtag)}</div>` : ''}
    </section>

    ${!partner ? `
    <section class="card invite">
      <h3>Invite your partner</h3>
      <p class="muted">Share this code or link. They'll pick "I have a code".</p>
      <div class="code-big" id="codebig">${esc(S.room)}</div>
      <div class="row">
        <button class="btn" id="copy">Copy link</button>
        <button class="btn ghost" id="share">Share…</button>
      </div>
      ${b.mode === 'demo' ? `<button class="btn ghost small" id="bot">Invite demo partner (bot)</button>
      <p class="muted tiny">Demo tip: open this page in a second tab and join with the code to play as two people.</p>` : ''}
    </section>` : ''}

    ${live ? `<a class="banner" href="#/play/${play.game}">${GAMES[play.game].emoji} ${esc(partner.name)} is playing ${esc(GAMES[play.game].title)}. <b>Join</b></a>` : ''}

    ${levelStrip()}
    ${dailyCardHTML(rewards, me, ctx.partnerUid())}
    ${plusCardHTML(passes, streakNow(), { compact: true })}
    ${careBanner()}
    ${moodCard(partner)}
    ${nextDate()}

    <section class="tiles">
      <a class="tile pink" href="#/games"><span>🎮</span><b>Play</b><small>5 couple games</small></a>
      <a class="tile mint" href="#/snap"><span>📸</span><b>Daily Scoop</b><small>Post to unlock theirs</small></a>
      <a class="tile vanilla" href="#/chat"><span>💬</span><b>Chat</b><small>Just for two</small></a>
      <a class="tile grape" href="#/wheel"><span>🎡</span><b>Date Wheel</b><small>Can't decide?</small></a>
      <a class="tile rose" href="#/care"><span>🌸</span><b>Care</b><small>Period support, private</small></a>
      <a class="tile grape" href="#/spicy"><span>🌶️</span><b>Late Night</b><small>18+ games for two</small></a>
      <a class="tile mint" href="#/ghar"><span>🏡</span><b>Our Home</b><small>Walk around together</small></a>
      <a class="tile peach" href="#/ours"><span>💌</span><b>Ours</b><small>Notes, bucket list, dates</small></a>
    </section>

    <button class="btn poke" id="poke" ${partner ? '' : 'disabled'}>💗 Thinking of you</button>
    <p class="muted center tiny">Rounds played together: <b>${stats?.rounds || 0}</b></p>`;

    el.querySelector('#copy')?.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(inviteUrl()); ctx.toast('Link copied'); } catch { ctx.toast(inviteUrl()); }
    });
    el.querySelector('#share')?.addEventListener('click', async () => {
      const data = { title: 'Two Scoops', text: `Join me on Two Scoops 🍦 Code: ${S.room}`, url: inviteUrl() };
      if (navigator.share) { try { await navigator.share(data); } catch { /* cancelled */ } }
      else { try { await navigator.clipboard.writeText(data.text + ' ' + data.url); ctx.toast('Invite copied'); } catch { ctx.toast(S.room); } }
    });
    el.querySelector('#moods')?.addEventListener('click', async e => {
      const v = e.target.closest('button')?.dataset.v; if (!v) return;
      await b.set(`${base}/mood/${me}`, { v, ts: Date.now() });
      ctx.award('mood');
    });
    bindPlusCard(el, ctx, passes, streakNow());
    bindGift(el, ctx, () => rewards, () => {});
    ctx.paintPresence();
    el.querySelector('#bot')?.addEventListener('click', () => b.addBot(S.room));
    el.querySelector('#poke')?.addEventListener('click', async e => {
      await b.set(`${base}/poke`, { from: me, ts: Date.now() });
      ctx.award('poke');
      e.target.textContent = 'Sent 💗';
      setTimeout(() => { const p = el.querySelector('#poke'); if (p) p.textContent = '💗 Thinking of you'; }, 1800);
    });
  }

  offs.push(b.on(`${base}/rewards`, v => { rewards = v || {}; render(); }, { onError: () => {} }));
  offs.push(b.on(`${base}/pass`, v => { passes = v || {}; render(); }, { last: 40, onError: () => {} }));
  const tick = setInterval(() => { if (plusState(passes).active || plusState(passes).until > Date.now() - 60000) render(); }, 30000);
  offs.push(() => clearInterval(tick));
  offs.push(b.on(`${base}/play`, p => { play = p; render(); }));
  offs.push(b.on(`${base}/stats`, s => { stats = s; render(); }));
  offs.push(b.on(`${base}/xp`, v => { xp = v; render(); }));
  offs.push(b.on(`${base}/activity`, v => { act = v; render(); }, { last: 45 }));
  offs.push(b.on(`${base}/mood`, m => { moods = m; render(); }));
  offs.push(b.on(`${base}/events`, v => { events = v; render(); }));
  let careOff = null, careId = null;
  const watchCare = () => {
    const id = ctx.partnerUid();
    if (id === careId) return;
    careId = id; if (careOff) careOff();
    careOff = id ? b.on(`${base}/care/${id}`, v => { theirCare = v; render(); }) : null;
  };
  offs.push(b.on(`${base}/cycle/${me}`, v => { myCyc = v; render(); }));
  watchCare();
  offs.push(() => careOff && careOff());
  offs.push(ctx.watchState(() => { watchCare(); render(); }));
  render();
  return () => offs.forEach(f => f());
}
