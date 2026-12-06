// Stories tab: couple stories you listen to together.
// Voices: 👩 Female narrator, 👨 Male narrator, or 🎭 Full cast (narrator + a female and a male character voice).
// Each can be a studio recording (audio/<set>/<id>.mp3, made with ElevenLabs by tools/make-voice.mjs)
// or, when no recording exists yet, this phone's own text-to-speech.
// Plus a live ambience + music bed (rain, fire, water, a train...) made with the Web Audio API.
// Design notes: short sentence chunks (Chrome stops long utterances after ~15 s), pause = cancel + resume from the same
// sentence (Android treats pause() as cancel), silent gaps between paragraphs and longer ones at scene breaks, slow default
// speed, sleep timer, screen wake lock, and talk-together prompts at the end.
import { esc } from '../util.js';
import { STORIES, MOODS, HEAT_LABEL, wordCount } from '../stories-data.js';
import { parseStory } from '../story-parse.js';
import { Ambience } from '../ambience.js';

const LS = {
  get: (k, d) => { try { const v = localStorage.getItem('ts_st_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem('ts_st_' + k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
};
const CAN_TTS = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
const SETS = [['f', '👩', 'Female'], ['m', '👨', 'Male'], ['cast', '🎭', 'Full cast']];

/* best guess of a phone voice's gender from its name (browsers do not expose it) */
const FEM = /female|woman|zira|heera|hazel|neerja|swara|samantha|victoria|karen|moira|tessa|fiona|veena|priya|kalpana|lekha|raveena|aria|jenny|sara|susan|catherine|serena|google (us|uk|हिन्दी)/i;
const MALE = /\bmale\b|david|mark\b|ravi|prabhat|madhur|rishi|daniel|alex\b|fred|george|guy\b|ryan|james|rohan|hemant|aaron|thomas|oliver|arthur|gordon/i;
export const guessGender = n => /female/i.test(n) ? 'f' : MALE.test(n) ? 'm' : FEM.test(n) ? 'f' : '';

const mins = (story, rate) => {
  const w = wordCount(story);
  return Math.round(w / (135 * rate) + parseStory(story).filter(i => i.pause > 1000).length * 1.2 / 60);
};
const fmt = sec => { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };

export function mountStories(el, ctx, rest) {
  const id = rest && rest[0];
  const story = STORIES.find(s => s.id === id);
  if (story) return mountPlayer(el, ctx, story);
  return mountList(el);
}

/* ---------------- list ---------------- */
function mountList(el) {
  let filter = 'all';
  const done = LS.get('done', {});
  const draw = () => {
    const list = STORIES.filter(s => filter === 'all' || s.mood === filter);
    el.innerHTML = `
      <section class="card st-hero">
        <h2>📖 Stories for two</h2>
        <p>Audio stories with a female or male narrator or a full cast, plus rain, fire and music in the background. Lie close, put the phone between you, turn the lights down.</p>
        ${CAN_TTS ? '' : '<p class="err">This browser cannot read aloud. Try Chrome, Edge or Safari.</p>'}
      </section>
      <div class="st-filter">
        <button class="chip ${filter === 'all' ? 'on' : ''}" data-f="all">All</button>
        ${Object.entries(MOODS).map(([k, [e, n]]) => `<button class="chip ${filter === k ? 'on' : ''}" data-f="${k}">${e} ${n}</button>`).join('')}
      </div>
      <div class="st-list">
        ${list.map(s => `<a class="card st-card st-${s.mood}" href="#/stories/${s.id}">
          <div class="st-emoji">${s.emoji}</div>
          <div class="st-body">
            <b>${esc(s.title)}</b>
            <p>${esc(s.blurb)}</p>
            <div class="st-meta"><span>${MOODS[s.mood][0]} ${MOODS[s.mood][1]}</span><span>⏱ ~${mins(s, 0.95)} min</span><span>${s.heat ? '🌶️'.repeat(s.heat) + ' ' + HEAT_LABEL[s.heat] : 'Safe for any mood'}</span>${done[s.id] ? '<span class="st-done">✓ heard</span>' : ''}</div>
          </div>
        </a>`).join('')}
      </div>
      <p class="hint center st-note">Spicy stories are sensual and suggestive, never explicit. Adults only (18+). Listen only when you both want to.</p>`;
    el.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filter = b.dataset.f; draw(); });
  };
  draw();
}

/* ---------------- player ---------------- */
function mountPlayer(el, ctx, story) {
  const items = parseStory(story);
  const total = items.reduce((n, i) => n + i.text.length, 0);
  const cum = []; { let n = 0; for (const i of items) { cum.push(n); n += i.text.length; } }
  let idx = Math.min(LS.get('pos_' + story.id, 0), Math.max(0, items.length - 2));
  if (idx >= items.length - 3) idx = 0;
  let rate = LS.get('rate', 0.92);
  let set = LS.get('set', 'f');
  let showText = LS.get('showText', false);
  let ambOn = LS.get('amb', true), ambVol = LS.get('ambvol', 0.25);
  let sleepMin = 0, sleepAt = 0, sleepTimer = null;
  let playing = false, finished = false, token = 0, timer = null, watchdog = null, cur = null, wake = null, voices = [];
  let au = null, useAudio = false, lastSave = 0, amb = null, ambFile = null;
  const avail = {};   // set -> true/false once checked
  const gated = story.heat >= 2 && !LS.get('okheat_' + story.id, false);
  const started = idx > 0;

  /* ----- phone voices ----- */
  const pickVoices = () => {
    if (!CAN_TTS) return;
    const all = speechSynthesis.getVoices() || [];
    voices = all.filter(v => /^en/i.test(v.lang)).sort((a, b) => (/IN/i.test(b.lang) - /IN/i.test(a.lang)) || (b.localService - a.localService) || a.name.localeCompare(b.name));
    if (!voices.length) voices = all;
    paintVoices();
  };
  const phoneVoice = g => { // g: 'f' | 'm'
    const saved = LS.get('v' + g, '');
    const s = voices.find(v => v.voiceURI === saved); if (s) return s;
    return voices.find(v => guessGender(v.name) === g) || (g === 'f' ? voices[0] : voices.find(v => guessGender(v.name) !== 'f') || voices[voices.length - 1]) || null;
  };
  const gSlot = () => set === 'm' ? 'm' : 'f';
  const voiceFor = it => {
    if (set === 'cast') return phoneVoice(it.who === 'B' ? 'm' : 'f');
    return phoneVoice(gSlot());
  };

  const lock = async () => { try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch (e) { /* ignore */ } };
  const unlock = () => { try { wake && wake.release(); } catch (e) { /* ignore */ } wake = null; };

  /* ----- ambience ----- */
  const ambStart = () => {
    if (!ambOn) return;
    try {
      if (ambFile) { ambFile.volume = ambVol; ambFile.play().catch(() => {}); return; }
      if (!amb) amb = new Ambience();
      amb.setVolume(ambVol); amb.start(story.id);
    } catch (e) { console.warn('ambience', e); }
  };
  const ambStop = () => { try { if (ambFile) ambFile.pause(); amb && amb.stop(); } catch (e) { /* ignore */ } };

  /* ----- speech (phone voice) ----- */
  function stopSpeech() {
    if (au) { try { au.pause(); } catch (e) { /* ignore */ } }
    token++;
    clearTimeout(timer); clearTimeout(watchdog);
    if (CAN_TTS) { try { speechSynthesis.cancel(); } catch (e) { /* ignore */ } }
  }
  function run(t, retried) {
    if (t !== token) return;
    if (idx >= items.length) return finish();
    const it = items[idx];
    paint();
    const u = new SpeechSynthesisUtterance(it.text);
    const v = voiceFor(it); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-IN';
    u.rate = rate; u.pitch = (set === 'm' || (set === 'cast' && it.who === 'B')) && v && guessGender(v.name) !== 'm' ? 0.78 : (it.who === 'N' ? 1 : 1.02); u.volume = 1;
    cur = u; // keep a reference, Chrome can garbage-collect running utterances
    const next = () => {
      if (t !== token) return;
      clearTimeout(watchdog);
      idx++; LS.set('pos_' + story.id, idx);
      timer = setTimeout(() => run(t), it.pause / Math.max(0.7, rate));
    };
    u.onend = next;
    u.onerror = e => {
      if (t !== token) return;
      if (e && (e.error === 'interrupted' || e.error === 'canceled')) return;
      next();
    };
    clearTimeout(watchdog);
    watchdog = setTimeout(() => { // engine silently stalled: retry once, then skip the sentence
      if (t !== token) return;
      try { speechSynthesis.cancel(); } catch (e) { /* ignore */ }
      if (!retried) run(t, true); else next();
    }, 9000 + it.text.length * 140 / rate);
    try { speechSynthesis.speak(u); } catch (e) { next(); }
  }
  function play(from) {
    if (useAudio) {
      if (finished) { finished = false; au.currentTime = 0; }
      if (typeof from === 'number') au.currentTime = from;
      playing = true; lock(); ambStart(); au.playbackRate = rate;
      au.play().catch(() => { playing = false; ambStop(); paint(); });
      paint(); return;
    }
    if (!CAN_TTS) return;
    if (typeof from === 'number') idx = Math.max(0, Math.min(items.length - 1, from));
    if (finished) { finished = false; idx = 0; }
    stopSpeech();
    playing = true; lock(); ambStart();
    const t = token;
    timer = setTimeout(() => run(t), 120); // a tiny delay lets cancel() settle (needed on Android)
    paint();
  }
  function pause() {
    playing = false; stopSpeech(); unlock(); ambStop();
    if (useAudio) LS.set('apos_' + set + story.id, au.currentTime); else LS.set('pos_' + story.id, idx);
    paint();
  }
  function finish() {
    playing = false; finished = true; unlock(); clearTimeout(sleepTimer); ambStop();
    LS.set('pos_' + story.id, 0); LS.set('apos_' + set + story.id, 0);
    const d = LS.get('done', {}); d[story.id] = (d[story.id] || 0) + 1; LS.set('done', d);
    ctx.award('story');
    paint();
  }
  const skipPara = dir => {
    if (useAudio) { au.currentTime = Math.max(0, Math.min(au.duration || 1e9, au.currentTime + dir * 20)); finished = false; paint(); return; }
    const p = items[Math.min(idx, items.length - 1)].para;
    let target = items.findIndex(i => i.para === p + dir);
    if (dir < 0) { const start = items.findIndex(i => i.para === p); target = (idx - start > 1) ? start : items.findIndex(i => i.para === Math.max(0, p - 1)); }
    if (target < 0) target = dir > 0 ? items.length - 1 : 0;
    if (playing) play(target); else { idx = target; finished = false; paint(); }
  };
  function setSleep(m) {
    sleepMin = m; clearTimeout(sleepTimer);
    if (m) { sleepAt = Date.now() + m * 60000; sleepTimer = setTimeout(() => { pause(); sleepMin = 0; paint(); }, m * 60000); }
    paint();
  }

  /* ----- studio recordings ----- */
  const urlFor = s => `audio/${s}/${story.id}.mp3`;
  async function check(s) {
    if (s in avail) return avail[s];
    try { const r = await fetch(urlFor(s), { method: 'HEAD' }); avail[s] = r.ok && /audio|octet/i.test(r.headers.get('content-type') || ''); } catch (e) { avail[s] = false; }
    return avail[s];
  }
  function dropAudio() {
    if (au) { try { au.pause(); au.removeAttribute('src'); au.load(); } catch (e) { /* ignore */ } }
    au = null; useAudio = false;
  }
  async function chooseSet(s, keepPlaying) {
    const was = playing || keepPlaying;
    if (playing) pause();
    set = s; LS.set('set', s);
    dropAudio();
    if (await check(s)) {
      au = new Audio(); au.preload = 'metadata'; au.src = urlFor(s); au.playbackRate = rate;
      au.addEventListener('loadedmetadata', () => {
        if (au.src.indexOf(urlFor(s)) < 0) return;
        useAudio = true;
        const p = LS.get('apos_' + s + story.id, 0); if (p > 5 && p < au.duration - 8) au.currentTime = p;
        paint(); if (was) play();
      });
      au.addEventListener('timeupdate', () => { if (!playing || !useAudio) return; paint(); if (Date.now() - lastSave > 4000) { lastSave = Date.now(); LS.set('apos_' + s + story.id, au.currentTime); } });
      au.addEventListener('ended', () => { if (useAudio) finish(); });
      au.addEventListener('error', () => { if (useAudio) { useAudio = false; playing = false; ambStop(); } paint(); });
      if ('mediaSession' in navigator) {
        try {
          navigator.mediaSession.metadata = new MediaMetadata({ title: story.title, artist: 'Two Scoops', album: 'Stories for two' });
          navigator.mediaSession.setActionHandler('play', () => play());
          navigator.mediaSession.setActionHandler('pause', () => pause());
        } catch (e) { /* ignore */ }
      }
    } else { paint(); if (was) play(); }
    paint();
  }
  // optional recorded ambience: audio/amb-<id>.mp3
  fetch(`audio/amb-${story.id}.mp3`, { method: 'HEAD' }).then(r => {
    if (r.ok && /audio|octet/i.test(r.headers.get('content-type') || '')) { ambFile = new Audio(`audio/amb-${story.id}.mp3`); ambFile.loop = true; ambFile.volume = ambVol; }
  }).catch(() => {});

  /* ----- rendering ----- */
  const shell = () => {
    el.innerHTML = `<div class="st-player st-${story.mood}">
      <div class="st-top"><a href="#/stories" class="back">‹ Stories</a><span class="st-badge">${MOODS[story.mood][0]} ${MOODS[story.mood][1]}${story.heat ? ' · ' + HEAT_LABEL[story.heat] : ''}</span></div>
      <div class="st-title"><div class="st-big">${story.emoji}</div><h2>${esc(story.title)}</h2><p>${esc(story.blurb)}</p></div>
      <div id="st-gate"></div>
      <div id="st-main" ${gated ? 'hidden' : ''}>
        <div class="st-voices" id="st-sets">${SETS.map(([k, e, n]) => `<button data-set="${k}">${e}<span>${n}</span></button>`).join('')}</div>
        <div class="st-src" id="st-src"></div>
        <div class="st-bar"><i id="st-fill"></i></div>
        <div class="st-times"><span id="st-t1">0:00</span><span id="st-t2"></span></div>
        <div class="st-text ${showText ? '' : 'off'}" id="st-text"></div>
        <div class="st-ctrl">
          <button class="st-b" id="st-back" aria-label="Previous">⏮</button>
          <button class="st-play" id="st-play" aria-label="Play or pause">▶</button>
          <button class="st-b" id="st-fwd" aria-label="Next">⏭</button>
        </div>
        <div class="st-amb">
          <label class="st-chk"><input type="checkbox" id="st-ambon" ${ambOn ? 'checked' : ''}> 🌧️ Ambience and music</label>
          <input type="range" id="st-ambvol" min="0" max="100" value="${Math.round(ambVol * 100)}" aria-label="Ambience volume">
        </div>
        <div class="st-opts">
          <label>Speed <select id="st-rate">${[[0.8, 'Slow'], [0.92, 'Relaxed'], [1, 'Normal'], [1.1, 'Quick']].map(([v, n]) => `<option value="${v}" ${v === rate ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          <label>Sleep <select id="st-sleep">${[[0, 'Off'], [15, '15 min'], [30, '30 min'], [45, '45 min']].map(([v, n]) => `<option value="${v}" ${v === sleepMin ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          <label id="st-vlab">Phone voice <select id="st-voice"></select></label>
          <label class="st-chk" id="st-showlab"><input type="checkbox" id="st-show" ${showText ? 'checked' : ''}> Show text</label>
        </div>
        <p class="hint center">Keep this screen open while it plays. Say <b>pause</b> to each other any time, and press ⏸.</p>
      </div>
      <div id="st-end"></div>
    </div>`;
    const gate = el.querySelector('#st-gate');
    if (gated) {
      gate.innerHTML = `<section class="card st-gatecard">
        <h3>🔥 Before we start</h3>
        <p>This story is sensual and suggestive, never explicit. It is for two adults who both want to listen. Either of you can stop it at any moment, no reason needed.</p>
        <label class="st-chk"><input type="checkbox" id="st-ok"> We are both 18+, both in the mood, and happy to listen.</label>
        <button class="btn big" id="st-go" disabled>Start the story</button>
      </section>`;
      const ok = gate.querySelector('#st-ok'), go = gate.querySelector('#st-go');
      ok.onchange = () => { go.disabled = !ok.checked; };
      go.onclick = () => { LS.set('okheat_' + story.id, true); gate.innerHTML = ''; el.querySelector('#st-main').hidden = false; };
    }
    el.querySelector('#st-play').onclick = () => { if (!CAN_TTS && !useAudio) return; playing ? pause() : play(); };
    el.querySelector('#st-back').onclick = () => skipPara(-1);
    el.querySelector('#st-fwd').onclick = () => skipPara(1);
    el.querySelector('#st-rate').onchange = e => { rate = +e.target.value; LS.set('rate', rate); if (useAudio) { au.playbackRate = rate; paint(); } else if (playing) play(idx); else paint(); };
    el.querySelector('#st-voice').onchange = e => { LS.set('v' + gSlot(), e.target.value); if (playing && !useAudio) play(idx); };
    el.querySelector('#st-sleep').onchange = e => setSleep(+e.target.value);
    el.querySelector('#st-show').onchange = e => { showText = e.target.checked; LS.set('showText', showText); paint(); };
    el.querySelector('#st-ambon').onchange = e => { ambOn = e.target.checked; LS.set('amb', ambOn); if (playing) { ambOn ? ambStart() : ambStop(); } };
    el.querySelector('#st-ambvol').oninput = e => { ambVol = e.target.value / 100; LS.set('ambvol', ambVol); if (amb) amb.setVolume(ambVol); if (ambFile) ambFile.volume = ambVol; };
    el.querySelectorAll('[data-set]').forEach(b => b.onclick = () => chooseSet(b.dataset.set));
    el.querySelector('.st-bar').onclick = e => {
      const r = e.currentTarget.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      if (useAudio) { if (au.duration) { au.currentTime = f * au.duration; finished = false; paint(); } return; }
      const c = f * total; let t = cum.findIndex((n, k) => n + items[k].text.length > c); if (t < 0) t = items.length - 1;
      if (playing) play(t); else { idx = t; finished = false; paint(); }
    };
    paintVoices();
    if (!CAN_TTS) el.querySelector('#st-main').insertAdjacentHTML('afterbegin', '<p class="err">This browser cannot read aloud. Try Chrome, Edge or Safari.</p>');
  };
  function paintVoices() {
    const s = el.querySelector('#st-voice'); if (!s) return;
    const v = phoneVoice(gSlot());
    s.innerHTML = voices.length ? voices.map(x => { const g = guessGender(x.name); return `<option value="${esc(x.voiceURI)}" ${v && x.voiceURI === v.voiceURI ? 'selected' : ''}>${g === 'f' ? '👩 ' : g === 'm' ? '👨 ' : ''}${esc(x.name.replace(/^(Microsoft|Google)\s+/, ''))} (${esc(x.lang)})</option>`; }).join('') : '<option>Default</option>';
  }
  function paint() {
    const q = s => el.querySelector(s); if (!q('#st-play')) return;
    const doneChars = finished ? total : (cum[Math.min(idx, items.length - 1)] || 0);
    let f = total ? doneChars / total : 0;
    const wTotal = wordCount(story);
    let secTotal = wTotal / (135 * rate) * 60 + items.filter(i => i.pause > 1000).length * 1.2;
    if (useAudio && au.duration) { secTotal = au.duration / rate; f = finished ? 1 : au.currentTime / au.duration; }
    q('#st-fill').style.width = (f * 100).toFixed(1) + '%';
    q('#st-t1').textContent = fmt(f * secTotal);
    q('#st-t2').textContent = (finished ? 'The end' : '-' + fmt((1 - f) * secTotal)) + (sleepMin && playing ? ' · 😴 ' + Math.max(1, Math.round((sleepAt - Date.now()) / 60000)) + ' min' : '');
    q('#st-play').textContent = playing ? '⏸' : '▶';
    q('#st-play').classList.toggle('on', playing);
    const it = items[Math.min(idx, items.length - 1)];
    const who = it.who === 'A' ? '👩 ' : it.who === 'B' ? '👨 ' : '';
    q('#st-text').innerHTML = useAudio ? '<p class="muted">🎙️ Studio recording. Close your eyes and listen.</p>' : showText ? `<p>${who}${esc(it.text)}</p>` : '<p class="muted">Text hidden. Close your eyes and listen.</p>';
    q('#st-text').classList.toggle('off', useAudio || !showText);
    q('#st-vlab').hidden = useAudio; q('#st-showlab').hidden = useAudio;
    el.querySelectorAll('[data-set]').forEach(b => b.classList.toggle('on', b.dataset.set === set));
    q('#st-src').textContent = useAudio ? '🎙️ Studio voice' : (set === 'cast' ? '📱 Phone voices: a woman and a man take the parts' : '📱 Phone voice. Studio voices appear here once they are added.');
    const end = q('#st-end');
    if (finished) {
      end.innerHTML = `<section class="card st-after">
        <h3>💗 Now, together</h3>
        <p class="muted">Stay close. Answer one each, taking turns. There are no wrong answers.</p>
        <ol>${story.together.map(t => `<li>${esc(t)}</li>`).join('')}</ol>
        <div class="st-try"><b>Try tonight</b><p>${esc(story.tonight)}</p></div>
        <div class="st-actions"><button class="btn ghost small" id="st-again">↻ Listen again</button><a class="btn small" href="#/stories">More stories</a></div>
      </section>`;
      q('#st-again').onclick = () => { finished = false; idx = 0; end.innerHTML = ''; if (useAudio) au.currentTime = 0; play(useAudio ? undefined : 0); };
    } else end.innerHTML = '';
  }

  shell();
  if (CAN_TTS) {
    pickVoices();
    speechSynthesis.addEventListener && speechSynthesis.addEventListener('voiceschanged', pickVoices);
  }
  chooseSet(set);
  if (started && !gated) el.querySelector('.st-title p').textContent = 'Welcome back. Press play to continue where you stopped.';
  const onVis = () => {
    if (document.hidden || !playing) return;
    lock();
    if (!useAudio && CAN_TTS && !speechSynthesis.speaking) play(idx); // the OS may have stopped speech while the screen was off
  };
  document.addEventListener('visibilitychange', onVis);
  const tick = setInterval(() => { if (sleepMin && playing) paint(); }, 30000);

  return () => {
    document.removeEventListener('visibilitychange', onVis);
    if (CAN_TTS && speechSynthesis.removeEventListener) speechSynthesis.removeEventListener('voiceschanged', pickVoices);
    clearInterval(tick); clearTimeout(sleepTimer);
    if (useAudio && au) LS.set('apos_' + set + story.id, finished ? 0 : au.currentTime); else LS.set('pos_' + story.id, finished ? 0 : idx);
    playing = false; stopSpeech(); unlock(); dropAudio();
    try { ambFile && ambFile.pause(); amb && amb.destroy(); } catch (e) { /* ignore */ }
  };
}
