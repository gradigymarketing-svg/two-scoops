import { esc, toDateStr, objToList, daysBetween } from '../util.js';

// "Ours": love-note jar, shared bucket list, special dates, deep-talk questions.
export const DEEP = [
  ['Warm-up', ['If you could have dinner with anyone, who would it be, and why?', 'What would a perfect day look like for you right now?', 'What\'s something small that always makes you smile?', 'When did you last sing to yourself? Or to someone else?', 'What\'s a talent you secretly wish you had?', 'What do you think is the best thing about how we met?']],
  ['Getting closer', ['What\'s a memory of us you replay when you\'re sad?', 'What\'s something you\'re grateful for that you rarely say out loud?', 'What\'s your favourite childhood memory?', 'What\'s one thing you\'d like us to do more of this year?', 'What does a really good friend do for you?', 'How do you feel about the way you were raised?']],
  ['Deep end', ['What\'s something you\'re afraid to want, in case it doesn\'t happen?', 'When do you feel most loved by me?', 'What\'s something you\'d like to ask me that you\'ve never asked?', 'What\'s hard for you to talk about, and how can I make it easier?', 'What do you hope we are like in 20 years?', 'Finish this: "I feel closest to you when…"']],
];
const DEEP_FLAT = DEEP.flatMap(([lvl, qs]) => qs.map(q => ({ lvl, q })));

export function nextOccurrence(dateStr, yearly, now = new Date()) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!yearly) return new Date(y, m - 1, d);
  let t = new Date(today.getFullYear(), m - 1, d);
  if (t < today) t = new Date(today.getFullYear() + 1, m - 1, d);
  return t;
}
export function daysUntil(dateStr, yearly, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((nextOccurrence(dateStr, yearly, now) - today) / 86400000);
}

export function mountOurs(el, ctx) {
  const { S, b, base, me } = ctx;
  const offs = [];
  let tab = b.kv.get('ourstab') || 'notes';
  let notes = null, opened = null, bucket = null, events = null;
  let deepI = Number(b.kv.get('deepi') || 0) % DEEP_FLAT.length;
  let drawn = null;
  const pname = () => esc(ctx.partner()?.name || 'your partner');

  function render() {
    el.innerHTML = `
    <h2 class="page-title">Ours 💌</h2>
    <div class="seg" id="seg">${[['notes', '💌 Notes'], ['bucket', '🪣 Bucket'], ['dates', '🎂 Dates'], ['deep', '🗣️ Deep talk']].map(([id, l]) => `<button data-t="${id}" class="${tab === id ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div id="pane">${({ notes: notesHTML, bucket: bucketHTML, dates: datesHTML, deep: deepHTML })[tab]()}</div>`;
    el.querySelector('#seg').addEventListener('click', e => {
      const t = e.target.closest('button')?.dataset.t; if (!t) return;
      tab = t; drawn = null; b.kv.set('ourstab', t); render();
    });
    ({ notes: bindNotes, bucket: bindBucket, dates: bindDates, deep: bindDeep })[tab]();
  }

  /* ----- love-note jar ----- */
  function notesHTML() {
    const list = objToList(notes);
    const op = opened || {};
    const theirs = list.filter(n => n.uid !== me);
    const waiting = theirs.filter(n => !op[n.id]);
    const keep = theirs.filter(n => op[n.id]).reverse();
    const mine = list.filter(n => n.uid === me);
    return `
    <section class="card jar">
      <div class="jar-ic">🫙</div>
      <h3>Love-note jar</h3>
      <p class="muted">Drop notes for ${pname()} to find. They stay sealed until they pull one out.</p>
      <textarea id="note" maxlength="300" rows="3" placeholder="Write something sweet, silly or brave…"></textarea>
      <button class="btn" id="drop">Drop in the jar 💗</button>
      <p class="muted tiny">You've dropped ${mine.length} note${mine.length === 1 ? '' : 's'}.</p>
    </section>
    <section class="card">
      <h3>${waiting.length ? `${waiting.length} note${waiting.length === 1 ? '' : 's'} waiting for you` : 'No sealed notes right now'}</h3>
      <button class="btn ghost" id="draw" ${waiting.length ? '' : 'disabled'}>🤲 Pull one from the jar</button>
      ${drawn ? `<div class="note-open"><p>${esc(drawn.text)}</p><small>${esc(ctx.partner()?.avatar || '')} ${new Date(drawn.ts).toLocaleDateString()}</small></div>` : ''}
    </section>
    ${keep.length ? `<section class="card"><h3>Kept notes</h3>${keep.map(n => `<div class="note-open"><p>${esc(n.text)}</p><small>${new Date(n.ts).toLocaleDateString()}</small></div>`).join('')}</section>` : ''}`;
  }
  function bindNotes() {
    el.querySelector('#drop').addEventListener('click', async () => {
      const ta = el.querySelector('#note');
      const text = ta.value.trim(); if (!text) return;
      await b.push(`${base}/notes`, { uid: me, text, ts: Date.now() });
      ta.value = ''; ctx.toast('In the jar 🫙', '💌'); ctx.award('note');
    });
    el.querySelector('#draw').addEventListener('click', async () => {
      const waiting = objToList(notes).filter(n => n.uid !== me && !(opened || {})[n.id]);
      if (!waiting.length) return;
      drawn = waiting[Math.floor(Math.random() * waiting.length)];
      await b.set(`${base}/opened/${drawn.id}`, Date.now());
    });
  }

  /* ----- bucket list ----- */
  function bucketHTML() {
    const list = objToList(bucket);
    const done = list.filter(i => i.done).length;
    return `
    <section class="card">
      <h3>Our bucket list</h3>
      <div class="bar"><i style="width:${list.length ? Math.round(done / list.length * 100) : 0}%"></i></div>
      <p class="muted tiny">${done} of ${list.length} done</p>
      <ul class="plain checks" id="bl">${list.map(i => `<li class="${i.done ? 'done' : ''}"><label><input type="checkbox" data-id="${esc(i.id)}" ${i.done ? 'checked' : ''}> <span>${esc(i.text)}</span></label><button class="x" data-del="${esc(i.id)}" aria-label="Remove">×</button></li>`).join('') || '<li class="muted tiny">Nothing yet. Dream big: a trip, a recipe, a sunrise…</li>'}</ul>
      <div class="row"><input id="bt" maxlength="100" placeholder="Add something to do together" style="flex:1"><button class="btn small" id="badd">Add</button></div>
    </section>`;
  }
  function bindBucket() {
    const add = async () => {
      const i = el.querySelector('#bt'); const text = i.value.trim(); if (!text) return;
      await b.push(`${base}/bucket`, { text, by: me, done: false, ts: Date.now() }); i.value = '';
    };
    el.querySelector('#badd').addEventListener('click', add);
    el.querySelector('#bt').addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
    el.querySelector('#bl').addEventListener('click', async e => {
      const cb = e.target.closest('input[data-id]');
      if (cb) { await b.update(`${base}/bucket/${cb.dataset.id}`, { done: cb.checked, doneTs: Date.now() }); if (cb.checked) { ctx.toast('Ticked off! 🎉', '🪣'); ctx.award('bucket'); } return; }
      const del = e.target.closest('[data-del]')?.dataset.del;
      if (del) await b.remove(`${base}/bucket/${del}`);
    });
  }

  /* ----- dates ----- */
  function allDates() {
    const out = objToList(events).map(e => ({ ...e, left: daysUntil(e.date, e.yearly) }));
    if (S.meta.startDate) out.push({ id: '_start', title: 'Our anniversary 💗', date: S.meta.startDate, yearly: true, left: daysUntil(S.meta.startDate, true), auto: true });
    return out.filter(e => e.yearly || e.left >= 0).sort((a, b) => a.left - b.left);
  }
  function datesHTML() {
    const list = allDates();
    return `
    <section class="card">
      <h3>Special dates</h3>
      <ul class="plain" id="dl">${list.map(e => `<li class="dateli"><div><b>${esc(e.title)}</b><div class="muted tiny">${esc(e.date)}${e.yearly ? ' · every year' : ''}</div></div>
        <div class="dleft ${e.left <= 7 ? 'soon' : ''}">${e.left === 0 ? 'Today! 🎉' : e.left + 'd'}</div>${e.auto ? '' : `<button class="x" data-del="${esc(e.id)}" aria-label="Remove">×</button>`}</li>`).join('') || '<li class="muted tiny">Add birthdays, firsts, trips…</li>'}</ul>
    </section>
    <section class="card">
      <h3>Add a date</h3>
      <input id="et" maxlength="40" placeholder="e.g. Her birthday, first kiss, trip to Goa">
      <input id="ed" type="date" value="${toDateStr()}">
      <label class="tog"><input type="checkbox" id="ey" checked> <span>Repeat every year</span></label>
      <button class="btn small" id="eadd">Add</button>
    </section>`;
  }
  function bindDates() {
    el.querySelector('#eadd').addEventListener('click', async () => {
      const title = el.querySelector('#et').value.trim(), date = el.querySelector('#ed').value;
      if (!title || !date) { ctx.toast('Add a name and a date', '⚠️'); return; }
      await b.push(`${base}/events`, { title, date, yearly: el.querySelector('#ey').checked, by: me, ts: Date.now() });
      ctx.toast('Date saved', '🎂');
    });
    el.querySelector('#dl').addEventListener('click', async e => {
      const del = e.target.closest('[data-del]')?.dataset.del;
      if (del) await b.remove(`${base}/events/${del}`);
    });
  }

  /* ----- deep talk ----- */
  function deepHTML() {
    const d = DEEP_FLAT[deepI];
    return `
    <section class="card deep">
      <span class="chip">${esc(d.lvl)} · ${deepI + 1}/${DEEP_FLAT.length}</span>
      <p class="deepq">${esc(d.q)}</p>
      <div class="row center-row">
        <button class="btn ghost small" id="dprev">←</button>
        <button class="btn small" id="dchat">Ask in chat 💬</button>
        <button class="btn ghost small" id="dnext">→</button>
      </div>
      <p class="muted tiny" style="margin-top:12px">Take turns. Answer first, then listen. Inspired by research on how couples grow closer through gradually deeper questions.</p>
    </section>`;
  }
  function bindDeep() {
    const go = n => { deepI = (deepI + n + DEEP_FLAT.length) % DEEP_FLAT.length; b.kv.set('deepi', String(deepI)); render(); };
    el.querySelector('#dprev').addEventListener('click', () => go(-1));
    el.querySelector('#dnext').addEventListener('click', () => go(1));
    el.querySelector('#dchat').addEventListener('click', async () => {
      await b.push(`${base}/chat`, { uid: me, text: '🗣️ ' + DEEP_FLAT[deepI].q, ts: Date.now() });
      ctx.toast('Asked in chat', '💬'); ctx.award('deep');
    });
  }

  const rerender = () => {
    const a = document.activeElement;
    if (a && el.contains(a) && /^(INPUT|TEXTAREA)$/.test(a.tagName) && a.type !== 'checkbox') return;
    render();
  };
  offs.push(b.on(`${base}/notes`, v => { notes = v; rerender(); }));
  offs.push(b.on(`${base}/opened`, v => { opened = v; rerender(); }));
  offs.push(b.on(`${base}/bucket`, v => { bucket = v; rerender(); }));
  offs.push(b.on(`${base}/events`, v => { events = v; rerender(); }));
  offs.push(ctx.watchState(rerender));
  render();
  void daysBetween;
  return () => offs.forEach(f => f());
}
