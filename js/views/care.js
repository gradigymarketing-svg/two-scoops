import { esc, toDateStr, objToList } from '../util.js';
import { cycleInfo, PHASES, NEEDS, NEED_BY_ID, MOODS, MOOD_BY_ID, PAIN, TOUCH, COACH, QUIZ, STARTERS, NUDGES, CARERUN_SUGGEST } from '../cycle.js';

// Care tab. Two sides:
//  "My cycle"  = private (cycle/<me>, only I can read it). I choose what, if anything, is shared (care/<me>).
//  "Support"   = what my partner chose to share + things I can do for her.
export function mountCare(el, ctx) {
  const { S, b, base, me } = ctx;
  const offs = [];
  let tab = b.kv.get('caretab') || 'mine';
  let cyc = null, shared = null, theirs = null, run = null;
  let quizI = 0, quizScore = 0, quizPick = null;
  const today = toDateStr();
  const pu = () => ctx.partnerUid();

  /* ---------- sharing ---------- */
  function buildSummary(c) {
    const sh = c.share || {};
    const out = { on: true, ts: Date.now() };
    const info = cycleInfo(c);
    if (sh.dates && info) Object.assign(out, { phase: info.phase, day: info.day, daysToNext: info.daysToNext, nextStart: info.nextStart, cycleLen: info.L });
    const t = c.logs && c.logs[today];
    if (sh.today && t) out.today = { date: today, pain: t.pain ?? '0', mood: t.mood || null, needs: t.needs || [], ts: t.ts || Date.now() };
    if (sh.likes && c.prefs) out.likes = { cravings: (c.prefs.cravings || '').slice(0, 120), touch: c.prefs.touch || '', note: (c.prefs.note || '').slice(0, 160) };
    return out;
  }
  async function publish() {
    const anyShared = cyc && cyc.share && (cyc.share.dates || cyc.share.today || cyc.share.likes);
    if (!anyShared) { await b.remove(`${base}/care/${me}`); return; }
    await b.set(`${base}/care/${me}`, buildSummary(cyc));
  }
  async function saveCyc(patch) {
    cyc = { ...(cyc || {}), ...patch };
    await b.set(`${base}/cycle/${me}`, cyc);
    await publish();
  }

  /* ---------- render ---------- */
  const myGender = () => (S.members[me] || {}).gender || '';
  async function setGender(g) {
    const prev = S.members[me] || {};
    await b.set(`${base}/members/${me}`, { ...prev, gender: g });
    b.kv.set('gender', g);
  }
  function render() {
    const g = myGender();
    if (!g) {
      el.innerHTML = `<h2 class="page-title">Care 🌸</h2>
      <section class="card"><h3>One quick thing</h3>
        <p class="muted">So the app knows who sets up the period tracker and who sees how to help.</p>
        <div class="seg" id="gpick"><button data-g="f">👩 Female</button><button data-g="m">👨 Male</button></div>
        <p class="muted tiny">Female sets up period tracking. Male sees how to support her.</p></section>`;
      el.querySelector('#gpick').addEventListener('click', async e => {
        const v = e.target.closest('button')?.dataset.g; if (!v) return;
        try { await setGender(v); render(); } catch (err) { ctx.toast('Could not save', '⚠️'); }
      });
      return;
    }
    tab = g === 'f' ? 'mine' : 'support';
    el.innerHTML = `
    <h2 class="page-title">Care 🌸</h2>
    <p class="muted tiny" style="margin:0 0 4px">${g === 'f' ? 'Your cycle stays private unless you choose to share it.' : 'What your partner chooses to share, and ways to help.'}</p>
    <div id="pane">${tab === 'mine' ? mineHTML() : supportHTML()}</div>`;
    (tab === 'mine' ? bindMine : bindSupport)();
  }

  /* ---------- MY CYCLE (private) ---------- */
  function mineHTML() {
    const c = cyc || {};
    const info = cycleInfo(c);
    const t = (c.logs && c.logs[today]) || {};
    const sh = c.share || {};
    const pr = c.prefs || {};
    const sharing = sh.dates || sh.today || sh.likes;
    const recentSevere = Object.entries(c.logs || {}).filter(([d, v]) => v.pain === '3').length >= 2;
    return `
    <section class="card care-hero" style="background:${info ? PHASES[info.phase].color : '#FFF0F4'}">
      ${info ? `<div class="phase-ic">${PHASES[info.phase].emoji}</div>
        <h3>${PHASES[info.phase].name} · day ${info.day}</h3>
        <p class="muted">Next period expected in <b>${info.daysToNext}</b> day${info.daysToNext === 1 ? '' : 's'} (about ${esc(info.nextStart)}). An estimate: cycles vary.</p>
        ${info.late ? '<p class="note">It\'s been a while since your last logged start. Update the date below for better guesses.</p>' : ''}`
      : `<div class="phase-ic">🌸</div><h3>Set up your cycle</h3><p class="muted">Add the first day of your last period and the app will estimate what's coming.</p>`}
    </section>

    <section class="card">
      <h3>Cycle basics</h3>
      <label class="lbl">First day of last period</label>
      <input id="last" type="date" max="${today}" value="${esc(c.lastStart || '')}">
      <div class="row2">
        <div><label class="lbl">Cycle length (days)</label><input id="len" type="number" min="20" max="45" value="${esc(c.cycleLen || 28)}"></div>
        <div><label class="lbl">Period length (days)</label><input id="plen" type="number" min="2" max="10" value="${esc(c.periodLen || 5)}"></div>
      </div>
      <div class="row"><button class="btn small" id="savecyc">Save</button>
        <button class="btn ghost small" id="startnow">🩸 My period started today</button></div>
    </section>

    <section class="card">
      <h3>How are you today?</h3>
      <label class="lbl">Pain</label>
      <div class="chips left" id="pain">${PAIN.map(([v, l]) => `<button class="chipbtn ${t.pain === v ? 'on' : ''}" data-v="${v}">${l}</button>`).join('')}</div>
      <label class="lbl">Mood</label>
      <div class="chips left" id="mood">${MOODS.map(([id, e, l]) => `<button class="chipbtn ${t.mood === id ? 'on' : ''}" data-v="${id}">${e} ${l}</button>`).join('')}</div>
      <label class="lbl">What I need today <span class="muted tiny">(pick any)</span></label>
      <div class="chips left" id="needs">${NEEDS.map(([id, e, l]) => `<button class="chipbtn ${(t.needs || []).includes(id) ? 'on' : ''}" data-v="${id}">${e} ${l}</button>`).join('')}</div>
      <p class="muted tiny" id="saved">${t.ts ? 'Saved ✓' : 'Tap to log. It saves automatically.'}</p>
      ${t.pain === '3' || recentSevere ? `<p class="note">Severe pain that keeps stopping your day, keeps getting worse or isn't helped by heat and pain relief is common, and treatable. It's worth talking to a doctor rather than just enduring it. 💗</p>` : ''}
    </section>

    <section class="card">
      <h3>My comfort list</h3>
      <p class="muted tiny">Your partner can't guess these. Fill in what actually helps.</p>
      <label class="lbl">Cravings & comfort food</label>
      <input id="crav" maxlength="120" placeholder="e.g. dark chocolate, masala chai, mango ice cream" value="${esc(pr.cravings || '')}">
      <label class="lbl">When I'm low I like…</label>
      <div class="chips left" id="touch">${TOUCH.map(([id, e, l]) => `<button class="chipbtn ${pr.touch === id ? 'on' : ''}" data-v="${id}">${e} ${l}</button>`).join('')}</div>
      <label class="lbl">One thing I wish you knew</label>
      <input id="pnote" maxlength="160" placeholder="e.g. day 1 is my worst day" value="${esc(pr.note || '')}">
      <button class="btn small" id="savepref">Save list</button>
    </section>

    <section class="card">
      <h3>Sharing with ${esc(ctx.partner()?.name || 'partner')} ${sharing ? '<span class="chip" style="font-size:11px">ON</span>' : '<span class="chip off">OFF</span>'}</h3>
      <p class="muted tiny">Everything above is private by default. Choose exactly what ${esc(ctx.partner()?.name || 'your partner')} can see. Switch it off any time and it's removed.</p>
      <label class="tog"><input type="checkbox" data-s="dates" ${sh.dates ? 'checked' : ''}> <span>📅 My cycle dates and phase</span></label>
      <label class="tog"><input type="checkbox" data-s="today" ${sh.today ? 'checked' : ''}> <span>🙂 Today's pain, mood and what I need</span></label>
      <label class="tog"><input type="checkbox" data-s="likes" ${sh.likes ? 'checked' : ''}> <span>🍫 My comfort list</span></label>
      ${sharing ? '<button class="btn ghost small danger" id="stopshare">Stop sharing everything</button>' : ''}
    </section>`;
  }

  function bindMine() {
    const pane = el.querySelector('#pane');
    const num = id => Number(pane.querySelector(id).value);
    pane.querySelector('#savecyc').addEventListener('click', async () => {
      const lastStart = pane.querySelector('#last').value;
      if (!lastStart) { ctx.toast('Pick the first day of your last period', '⚠️'); return; }
      await saveCyc({ lastStart, cycleLen: num('#len') || 28, periodLen: num('#plen') || 5 });
      ctx.toast('Saved', '🌸'); render();
    });
    pane.querySelector('#startnow').addEventListener('click', async () => {
      await saveCyc({ lastStart: today, cycleLen: num('#len') || cyc?.cycleLen || 28, periodLen: num('#plen') || cyc?.periodLen || 5 });
      ctx.toast('Logged. Take it easy today 💗', '🩸'); render();
    });
    const logToday = async patch => {
      const logs = { ...((cyc && cyc.logs) || {}) };
      logs[today] = { ...(logs[today] || {}), ...patch, ts: Date.now() };
      await saveCyc({ logs });
      ctx.award('checkin');
      render();
    };
    pane.querySelector('#pain').addEventListener('click', e => { const v = e.target.closest('button')?.dataset.v; if (v !== undefined) logToday({ pain: v }); });
    pane.querySelector('#mood').addEventListener('click', e => { const v = e.target.closest('button')?.dataset.v; if (v) logToday({ mood: v }); });
    pane.querySelector('#needs').addEventListener('click', e => {
      const v = e.target.closest('button')?.dataset.v; if (!v) return;
      const cur = new Set(((cyc?.logs || {})[today]?.needs) || []);
      cur.has(v) ? cur.delete(v) : cur.add(v);
      logToday({ needs: [...cur] });
    });
    let touch = cyc?.prefs?.touch || '';
    pane.querySelector('#touch').addEventListener('click', e => {
      const v = e.target.closest('button')?.dataset.v; if (!v) return;
      touch = touch === v ? '' : v;
      pane.querySelectorAll('#touch button').forEach(x => x.classList.toggle('on', x.dataset.v === touch));
    });
    pane.querySelector('#savepref').addEventListener('click', async () => {
      await saveCyc({ prefs: { cravings: pane.querySelector('#crav').value.trim(), touch, note: pane.querySelector('#pnote').value.trim() } });
      ctx.toast('Comfort list saved', '🍫');
    });
    pane.querySelectorAll('[data-s]').forEach(cb => cb.addEventListener('change', async () => {
      const share = { ...(cyc?.share || {}), [cb.dataset.s]: cb.checked };
      await saveCyc({ share });
      ctx.toast(cb.checked ? 'Shared with your partner' : 'No longer shared', cb.checked ? '🤝' : '🔒');
      render();
    }));
    pane.querySelector('#stopshare')?.addEventListener('click', async () => {
      await saveCyc({ share: { dates: false, today: false, likes: false } });
      ctx.toast('Everything is private again', '🔒'); render();
    });
  }

  /* ---------- SUPPORT (his side) ---------- */
  function supportHTML() {
    const pname = esc(ctx.partner()?.name || 'your partner');
    const th = theirs;
    const info = th && th.phase ? { phase: th.phase, day: th.day, daysToNext: th.daysToNext, nextStart: th.nextStart } : null;
    const t = th && th.today && th.today.date === today ? th.today : null;
    const coach = info ? COACH[info.phase] : null;
    const items = run ? objToList(run) : [];
    return `
    ${!th ? `
    <section class="card">
      <h3>${pname} hasn't shared anything yet</h3>
      <p class="muted">That's completely her choice. Cycle details are personal. The best first step is just asking.</p>
      <button class="btn small" id="askshare">💬 Ask her kindly</button>
      <p class="muted tiny" style="margin-top:8px">It sends a gentle question in chat. Nothing is shared unless she turns it on in her Care tab.</p>
    </section>` : `
    <section class="card care-hero" style="background:${info ? PHASES[info.phase].color : '#FFF0F4'}">
      ${info ? `<div class="phase-ic">${PHASES[info.phase].emoji}</div>
        <h3>${PHASES[info.phase].name} · day ${info.day}</h3>
        <p class="muted">Next period in about <b>${info.daysToNext}</b> day${info.daysToNext === 1 ? '' : 's'} (${esc(info.nextStart)}). An estimate: cycles vary.</p>`
      : `<div class="phase-ic">🤍</div><h3>${pname} shares only some things</h3>`}
      ${info && (info.phase === 'pms' || info.daysToNext <= 7 && info.phase !== 'period') ? `<p class="note">Heads-up: her period or PMS window is close. A good moment to stock the Care Run list.</p>` : ''}
    </section>
    ${t ? `<section class="card">
      <h3>${pname} today</h3>
      <div class="chips left">
        ${t.pain && t.pain !== '0' ? `<span class="chip">Pain: ${esc((PAIN.find(p => p[0] === t.pain) || [0, '?'])[1])}</span>` : '<span class="chip">No pain 🎉</span>'}
        ${t.mood && MOOD_BY_ID[t.mood] ? `<span class="chip">${MOOD_BY_ID[t.mood][1]} ${MOOD_BY_ID[t.mood][2]}</span>` : ''}
      </div>
      ${(t.needs || []).length ? `<label class="lbl">She asked for</label><div class="chips left">${t.needs.filter(n => NEED_BY_ID[n]).map(n => `<span class="chip need">${NEED_BY_ID[n][1]} ${NEED_BY_ID[n][2]}</span>`).join('')}</div>` : '<p class="muted tiny">No specific ask today. Ask her anyway 💗</p>'}
    </section>` : ''}
    ${th.likes ? `<section class="card"><h3>Her comfort list</h3>
      ${th.likes.cravings ? `<p>🍫 ${esc(th.likes.cravings)}</p>` : ''}
      ${th.likes.touch ? `<p>${(TOUCH.find(x => x[0] === th.likes.touch) || [0, '', ''])[1]} ${esc((TOUCH.find(x => x[0] === th.likes.touch) || [0, '', ''])[2])}</p>` : ''}
      ${th.likes.note ? `<p class="muted">"${esc(th.likes.note)}"</p>` : ''}
    </section>` : ''}
    ${coach ? `<section class="card">
      <h3>Care Coach · ${PHASES[info.phase].name}</h3>
      <label class="lbl">Try</label><ul class="plain">${coach.do.map(x => `<li>✅ ${esc(x)}</li>`).join('')}</ul>
      <label class="lbl">Say</label><ul class="plain">${coach.say.map(x => `<li>💬 ${esc(x)}</li>`).join('')}</ul>
      <label class="lbl">Skip</label><ul class="plain">${coach.dont.map(x => `<li>🚫 ${esc(x)}</li>`).join('')}</ul>
      <p class="muted tiny">Phase patterns are averages and the evidence for strict "cycle syncing" is limited. What she tells you beats the calendar.</p>
    </section>` : ''}`}

    <section class="card">
      <h3>Send a little care 💗</h3>
      <div class="chips left" id="nudges">${NUDGES.map(([e, t], i) => `<button class="chipbtn" data-i="${i}">${e} ${esc(t)}</button>`).join('')}</div>
    </section>

    <section class="card">
      <h3>🛒 Care Run <span class="muted tiny">shared list</span></h3>
      <ul class="plain checks" id="run">${items.map(i => `<li class="${i.done ? 'done' : ''}"><label><input type="checkbox" data-id="${esc(i.id)}" ${i.done ? 'checked' : ''}> <span>${esc(i.text)}</span></label><button class="x" data-del="${esc(i.id)}" aria-label="Remove">×</button></li>`).join('') || '<li class="muted tiny">Nothing yet. Add pads, painkillers, her favourite chocolate…</li>'}</ul>
      <div class="row"><input id="runtext" maxlength="60" placeholder="Add an item" style="flex:1"><button class="btn small" id="runadd">Add</button></div>
      <div class="chips left" id="suggest" style="margin-top:8px">${CARERUN_SUGGEST.filter(s => !items.some(i => i.text === s)).slice(0, 5).map(s => `<button class="chipbtn" data-s="${esc(s)}">+ ${esc(s)}</button>`).join('')}</div>
    </section>

    <section class="card" id="quizcard">${quizHTML()}</section>

    <section class="card">
      <h3>Conversation starters</h3>
      <p class="muted tiny">The research is clear that talking helps more than guessing. Tap to ask in chat.</p>
      <ul class="plain">${STARTERS.map((s, i) => `<li class="starter"><span>${esc(s)}</span><button class="btn ghost small" data-st="${i}">Ask</button></li>`).join('')}</ul>
    </section>

    <section class="card why">
      <h3>Why this exists</h3>
      <p class="muted tiny">Couples research on PMS links partner understanding and support to milder symptoms, and links withdrawing or avoiding her to worse ones. Unfinished household chores are a common source of resentment. In a survey on period-tracking apps with partners, 73% wanted the menstruating person to decide what's shared, which is why sharing here is opt-in, partial and revocable.</p>
    </section>`;
  }

  function quizHTML() {
    if (quizI >= QUIZ.length) {
      return `<h3>Period IQ: ${quizScore}/${QUIZ.length} ${quizScore >= 4 ? '🏆' : '🌱'}</h3><p class="muted">${quizScore >= 4 ? 'You\'re a great support partner.' : 'Good start. The coach above fills the gaps.'}</p><button class="btn ghost small" id="quizreset">Play again</button>`;
    }
    const q = QUIZ[quizI];
    return `<h3>Period IQ quiz <span class="muted tiny">${quizI + 1}/${QUIZ.length}</span></h3><p>${esc(q.q)}</p>
      ${q.opts.map((o, i) => `<button class="opt ${quizPick === null ? '' : i === q.a ? 'right' : i === quizPick ? 'wrong' : ''}" data-q="${i}" ${quizPick !== null ? 'disabled' : ''}>${esc(o)}</button>`).join('')}
      ${quizPick !== null ? `<p class="note">${esc(q.why)}</p><button class="btn small" id="quiznext">${quizI + 1 === QUIZ.length ? 'See score' : 'Next'}</button>` : ''}`;
  }

  function bindSupport() {
    const pane = el.querySelector('#pane');
    const pid = pu();
    pane.querySelector('#askshare')?.addEventListener('click', async () => {
      await b.push(`${base}/chat`, { uid: me, text: 'Hey love 🌸 I\'d like to support you better around your period. Only if you want: you can share as much or as little as you like from the Care tab. What helps you most?', ts: Date.now() });
      ctx.toast('Sent in chat', '💬');
    });
    pane.querySelector('#nudges').addEventListener('click', async e => {
      const i = e.target.closest('button')?.dataset.i; if (i === undefined) return;
      const [emoji, text] = NUDGES[Number(i)];
      await b.push(`${base}/nudge`, { from: me, emoji, text, ts: Date.now() });
      ctx.toast('Sent: ' + text, emoji);
      ctx.award('care');
    });
    const addRun = async text => {
      text = text.trim(); if (!text) return;
      await b.push(`${base}/carerun`, { text: text.slice(0, 60), by: me, done: false, ts: Date.now() });
    };
    pane.querySelector('#runadd').addEventListener('click', () => { const i = pane.querySelector('#runtext'); addRun(i.value); i.value = ''; });
    pane.querySelector('#runtext').addEventListener('keydown', e => { if (e.key === 'Enter') { addRun(e.target.value); e.target.value = ''; } });
    pane.querySelector('#suggest').addEventListener('click', e => { const s = e.target.closest('button')?.dataset.s; if (s) addRun(s); });
    pane.querySelector('#run').addEventListener('click', async e => {
      const cb = e.target.closest('input[data-id]');
      if (cb) { await b.update(`${base}/carerun/${cb.dataset.id}`, { done: cb.checked, doneBy: me }); return; }
      const del = e.target.closest('[data-del]')?.dataset.del;
      if (del) await b.remove(`${base}/carerun/${del}`);
    });
    pane.querySelectorAll('[data-st]').forEach(btn => btn.addEventListener('click', async () => {
      await b.push(`${base}/chat`, { uid: me, text: STARTERS[Number(btn.dataset.st)], ts: Date.now() });
      ctx.toast('Asked in chat', '💬');
    }));
    const qc = pane.querySelector('#quizcard');
    qc.addEventListener('click', e => {
      const o = e.target.closest('[data-q]');
      if (o && quizPick === null) { quizPick = Number(o.dataset.q); if (quizPick === QUIZ[quizI].a) quizScore++; qc.innerHTML = quizHTML(); return; }
      if (e.target.id === 'quiznext') { quizI++; quizPick = null; qc.innerHTML = quizHTML(); }
      if (e.target.id === 'quizreset') { quizI = 0; quizScore = 0; quizPick = null; qc.innerHTML = quizHTML(); }
    });
    void pid;
  }

  /* ---------- data ---------- */
  let timer = null;
  const rerender = () => {
    // Don't clobber a half-typed input.
    const a = document.activeElement;
    if (a && el.contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName) && a.type !== 'checkbox') return;
    render();
  };
  offs.push(b.on(`${base}/cycle/${me}`, v => { cyc = v; rerender(); }));
  offs.push(b.on(`${base}/carerun`, v => { run = v; rerender(); }));
  let theirOff = null, curId = null;
  const watchTheirs = () => {
    const id = pu();
    if (id === curId) return;
    curId = id;
    if (theirOff) { theirOff(); theirOff = null; }
    if (id) theirOff = b.on(`${base}/care/${id}`, v => { theirs = v; rerender(); });
  };
  watchTheirs();
  offs.push(ctx.watchState(() => { watchTheirs(); rerender(); }));
  render();
  return () => { offs.forEach(f => f()); if (theirOff) theirOff(); clearTimeout(timer); };
}
