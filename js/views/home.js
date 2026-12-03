import { esc, mascot, daysBetween, nextMonthiversary, nextMilestone } from '../util.js';
import { GAMES } from '../decks.js';

export function mountHome(el, ctx) {
  const { S, b, base, me } = ctx;
  let play = null, stats = null;
  const offs = [];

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
      <div class="names">${esc(S.me.avatar)} ${esc(S.me.name)} <span class="heart">💗</span> ${partner ? esc(partner.avatar) + ' ' + esc(partner.name) : '…'}</div>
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

    <section class="tiles">
      <a class="tile pink" href="#/games"><span>🎮</span><b>Play</b><small>5 couple games</small></a>
      <a class="tile mint" href="#/snap"><span>📸</span><b>Daily Scoop</b><small>Post to unlock theirs</small></a>
      <a class="tile vanilla" href="#/chat"><span>💬</span><b>Chat</b><small>Just for two</small></a>
      <a class="tile grape" href="#/wheel"><span>🎡</span><b>Date Wheel</b><small>Can't decide?</small></a>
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
    el.querySelector('#bot')?.addEventListener('click', () => b.addBot(S.room));
    el.querySelector('#poke')?.addEventListener('click', async e => {
      await b.set(`${base}/poke`, { from: me, ts: Date.now() });
      e.target.textContent = 'Sent 💗';
      setTimeout(() => { const p = el.querySelector('#poke'); if (p) p.textContent = '💗 Thinking of you'; }, 1800);
    });
  }

  offs.push(b.on(`${base}/play`, p => { play = p; render(); }));
  offs.push(b.on(`${base}/stats`, s => { stats = s; render(); }));
  offs.push(ctx.watchState(render));
  render();
  return () => offs.forEach(f => f());
}
