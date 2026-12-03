import { esc } from '../util.js';
import { levelInfo, streakInfo, questState, BADGES, QUEST_BONUS, KINDS } from '../xp.js';

export function mountLevels(el, ctx) {
  const { S, b, base, me } = ctx;
  let xp = null, act = null;
  const offs = [];

  function stats() {
    const all = Object.values(xp || {});
    const total = all.reduce((a, x) => a + (x.total || 0), 0);
    const n = {};
    all.forEach(x => Object.entries(x.n || {}).forEach(([k, v]) => { n[k] = (n[k] || 0) + v; }));
    const st = streakInfo(act, S.order);
    return { total, n, streak: st.streak, st };
  }
  function render() {
    const s = stats();
    const L = levelInfo(s.total);
    const q = questState(act, me);
    const doneQ = q.filter(x => x.done).length;
    const pAct = ctx.partnerUid() && act && act[s.st.days.at(-1).d] ? act[s.st.days.at(-1).d][ctx.partnerUid()] || {} : {};
    const mine = (xp && xp[me] && xp[me].total) || 0;
    const theirs = (xp && ctx.partnerUid() && xp[ctx.partnerUid()] && xp[ctx.partnerUid()].total) || 0;
    el.innerHTML = `
    <h2 class="page-title">Our Level ⭐</h2>
    <section class="card lvl">
      <div class="lvl-n">Lv ${L.level}</div>
      <h3>${esc(L.name)}</h3>
      <div class="bar"><i style="width:${Math.round(L.into / L.need * 100)}%"></i></div>
      <p class="muted tiny">${L.into}/${L.need} XP to the next level · ${s.total} XP together</p>
      <p class="muted tiny">${esc(S.me.name || 'You')}: ${mine} · ${esc(ctx.partner()?.name || 'Partner')}: ${theirs}</p>
    </section>

    <section class="card">
      <h3>🔥 ${s.streak}-day streak <span class="muted tiny">both of you, each day</span></h3>
      <div class="days">${s.st.days.map(d => `<i class="${d.both ? 'both' : d.any ? 'one' : ''}" title="${esc(d.d)}"></i>`).join('')}</div>
      <p class="muted tiny">${s.st.todayBoth ? 'Today is locked in ✓' : 'Do anything together-ish today to keep it going.'} One missed day is forgiven${s.st.shield ? ' (shield used 🛡️)' : ''}.</p>
    </section>

    <section class="card">
      <h3>Today's quests <span class="chip" style="font-size:11px">${doneQ}/3</span></h3>
      <ul class="plain quests">${q.map(x => `<li class="${x.done ? 'done' : ''}"><span>${x.done ? '✅' : x.icon}</span> <b>${esc(x.title)}</b></li>`).join('')}</ul>
      <p class="muted tiny">Finish all three for +${QUEST_BONUS} bonus XP.${Object.keys(pAct).length ? ` ${esc(ctx.partner()?.name || 'Your partner')} has been active today 💗` : ''}</p>
      <div class="chips left"><a class="chipbtn" href="#/games">🎮 Games</a><a class="chipbtn" href="#/spicy">🌶️ Late Night</a><a class="chipbtn" href="#/ours">💌 Notes</a><a class="chipbtn" href="#/snap">📸 Scoop</a></div>
    </section>

    <section class="card">
      <h3>🏆 Trophies</h3>
      <div class="trophies">${BADGES.map(bd => { const ok = bd.test(s); return `<div class="trophy ${ok ? 'on' : ''}"><span>${ok ? bd.icon : '🔒'}</span><b>${esc(bd.name)}</b><small>${esc(bd.hint)}</small></div>`; }).join('')}</div>
    </section>

    <section class="card"><h3>How to earn XP</h3>
      <ul class="plain">${Object.values(KINDS).map(k => `<li>+${k.xp} ${esc(k.label)}${k.repeat ? ' (every time)' : ' (daily)'}</li>`).join('')}</ul></section>`;
  }
  offs.push(b.on(`${base}/xp`, v => { xp = v; render(); }));
  offs.push(b.on(`${base}/activity`, v => { act = v; render(); }, { last: 45 }));
  offs.push(ctx.watchState(render));
  render();
  return () => offs.forEach(f => f());
}
