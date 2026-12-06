import { GAMES, questionFor, todCard } from '../decks.js';
import { esc, genId, confetti } from '../util.js';
import { isVelvet, setVelvet } from '../theme.js';

/* ---------------- hub ---------------- */
export function mountHub(el, ctx) {
  const { b, base } = ctx;
  let play = null, stats = null;
  const offs = [];
  function render() {
    el.innerHTML = `
    <h2 class="page-title">Play together</h2>
    <p class="muted">Answer privately. Reveal together.${stats?.rounds ? ` You've played <b>${stats.rounds}</b> rounds so far.` : ''}</p>
    <div class="game-list">
      ${Object.entries(GAMES).map(([id, g]) => `
        <a class="game ${g.color}" href="#/play/${id}">
          <span class="emo">${g.emoji}</span>
          <span class="txt"><b>${esc(g.title)}</b><small>${esc(g.blurb)}</small></span>
          ${play && play.game === id ? '<span class="live">LIVE</span>' : ''}
        </a>`).join('')}
      <a class="game cards-link" href="#/cards"><span class="emo">🍦</span><span class="txt"><b>Scoop Cards</b><small>A colour-matching card game with 4 graphic packs. Play your partner or Vanilla.</small></span></a>
      <a class="game cards-link" href="#/jackrow"><span class="emo">🃏</span><span class="txt"><b>Jackrow</b><small>Make two rows of five. Wild and chip-stealing jacks, 4 graphic packs.</small></span></a>
      <a class="game cards-link" href="#/jackaroo"><span class="emo">🔮</span><span class="txt"><b>Jackaroo</b><small>The marble race for two: knock your partner home! 5 graphic packs.</small></span></a>
      <a class="game spicy-link" href="#/spicy"><span class="emo">🌶️</span><span class="txt"><b>Late Night</b><small>18+ flirty-to-steamy games for two.</small></span></a>
      <a class="game wheel" href="#/wheel"><span class="emo">🎡</span><span class="txt"><b>Date Night Wheel</b><small>Spin to decide food, movies and plans.</small></span></a>
    </div>
    <section class="card velvet-card"><span class="emo" style="font-size:30px">🔥</span><div class="txt"><b>Velvet Night look</b><small>18+ · a dark, flirty wine-and-gold style for the whole app and every game, including the card and marble packs.</small></div>
      <button class="btn small ${isVelvet() ? 'ghost' : ''}" id="velvet-tg">${isVelvet() ? 'Turn off' : 'Turn on'}</button></section>`;
    el.querySelector('#velvet-tg').onclick = () => { setVelvet(!isVelvet()); render(); };
  }
  offs.push(b.on(`${base}/play`, p => { play = p; render(); }));
  offs.push(b.on(`${base}/stats`, s => { stats = s; render(); }));
  render();
  return () => offs.forEach(f => f());
}

/* ---------------- a game ---------------- */
export function mountPlay(el, ctx, id) {
  const G = GAMES[id];
  if (!G) { el.innerHTML = '<p>Unknown game.</p>'; return; }
  const { S, b, base, me } = ctx;

  let play = null, mine = null, theirs = null;
  let curKey = null, offMine = () => {}, offTheirs = () => {}, theirsFor = null;
  let quizStep = 0, quizSelf = null;
  let counted = '', celebrated = '';
  const offs = [];

  const partner = () => ctx.partner();
  const keyOf = p => `${id}_${p.session}_${p.idx}`;

  function sync() {
    const active = play && play.game === id;
    const key = active ? keyOf(play) : null;
    if (key !== curKey) {
      offMine(); offTheirs(); mine = null; theirs = null; theirsFor = null;
      quizStep = 0; quizSelf = null; curKey = key;
      if (key && id !== 'tod') {
        offMine = b.on(`${base}/answers/${key}/${me}`, v => { mine = v; attachTheirs(); render(); });
      }
    }
    attachTheirs();
    render();
  }
  function attachTheirs() {
    const pu = ctx.partnerUid();
    if (!curKey || !mine || !pu || theirsFor === curKey + pu) return;
    offTheirs();
    theirsFor = curKey + pu;
    offTheirs = b.on(`${base}/answers/${curKey}/${pu}`, v => { theirs = v; render(); }, { onError: () => {} });
  }

  async function start() {
    await b.set(`${base}/play`, { game: id, session: genId(5), idx: 0, by: me, ts: Date.now() });
  }
  async function submit(ans) {
    await b.set(`${base}/answers/${curKey}/${me}`, { ...ans, ts: Date.now() });
    ctx.award('game');
  }
  async function next() {
    const idx = play.idx;
    await b.transaction(`${base}/play`, cur =>
      cur && cur.idx === idx ? { ...cur, idx: idx + 1, card: null, ts: Date.now() } : cur);
  }
  async function countRound(key) {
    if (counted === key) return;
    counted = key;
    await b.transaction(`${base}/stats`, cur => {
      cur = cur || { rounds: 0, last: '' };
      return cur.last === key ? cur : { rounds: (cur.rounds || 0) + 1, last: key };
    });
  }
  async function endGame() {
    await b.remove(`${base}/play`);
    ctx.nav('#/games');
  }

  /* ---------- rendering ---------- */
  function shell(inner, q = true) {
    const n = play ? play.idx + 1 : 0;
    return `<div class="play ${G.color}">
      <div class="play-head"><a href="#/games" class="back">‹ Games</a><span>${G.emoji} ${esc(G.title)}</span>${play && play.game === id ? `<span class="qn">#${n}</span>` : '<span></span>'}</div>
      ${inner}
      ${q && play && play.game === id ? '<button class="linkbtn" id="end">End game</button>' : ''}
    </div>`;
  }
  function bind() {
    el.querySelector('#end')?.addEventListener('click', endGame);
  }

  function render() {
    const p = partner();
    if (!play || play.game !== id) {
      el.innerHTML = shell(`
        <div class="card center">
          <div class="big-emoji">${G.emoji}</div>
          <h2>${esc(G.title)}</h2>
          <p class="muted">${esc(G.blurb)}</p>
          ${p ? '' : '<p class="note">Your partner hasn\'t joined yet. You can start, and they\'ll catch up when they join.</p>'}
          ${play && play.game ? `<p class="note">${esc(GAMES[play.game].title)} is currently live. Starting here will switch the game.</p>` : ''}
          <button class="btn big" id="start">Start a round</button>
        </div>`, false);
      el.querySelector('#start').addEventListener('click', start);
      bind();
      return;
    }
    if (id === 'tod') return renderTod();

    const q = questionFor(id, play.session, play.idx);
    const pname = p ? p.name : 'Your partner';

    if (!mine) {
      el.innerHTML = shell(`<div class="card qcard">${answerUI(q, pname)}</div>
        <p class="muted center tiny">${p ? `${esc(pname)} can't see your answer yet.` : 'Waiting for your partner to join…'}</p>`);
      bindAnswer(q);
      bind();
      return;
    }
    if (!theirs) {
      el.innerHTML = shell(`<div class="card center waiting">
        <div class="big-emoji wobble">🍦</div>
        <h3>Locked in!</h3>
        <p class="muted">Waiting for ${esc(pname)} to answer…</p></div>`);
      bind();
      return;
    }
    // both answered
    countRound(curKey);
    const r = revealUI(q, p);
    if (r.match && celebrated !== curKey) { celebrated = curKey; confetti(); }
    el.innerHTML = shell(`<div class="card reveal">
      <div class="qtext">${r.title}</div>
      ${r.rows.map(x => `<div class="rrow"><span class="who">${esc(x.avatar)} ${esc(x.name)}</span><span class="what">${x.text}</span></div>`).join('')}
      <div class="verdict ${r.match ? 'good' : ''}">${r.verdict}</div>
      <button class="btn big" id="next">Next question</button></div>`);
    el.querySelector('#next').addEventListener('click', next);
    bind();
  }

  function answerUI(q, pname) {
    if (id === 'wyr') {
      return `<p class="qlabel">Would you rather…</p>
        <button class="opt a" data-v="0">${esc(q.a)}</button>
        <div class="or">or</div>
        <button class="opt b" data-v="1">${esc(q.b)}</button>`;
    }
    if (id === 'likely') {
      return `<p class="qlabel">Who's more likely to…</p><h2 class="qbig">${esc(q)}?</h2>
        <div class="two"><button class="opt a" data-v="me">${esc(S.me.avatar)} Me</button>
        <button class="opt b" data-v="you">${esc(partner() ? partner().avatar : '💗')} ${esc(pname)}</button></div>`;
    }
    if (id === 'nhie') {
      return `<p class="qlabel">Never have I ever…</p><h2 class="qbig">${esc(q)}</h2>
        <div class="two"><button class="opt a" data-v="have">🙋 I have</button>
        <button class="opt b" data-v="never">🙅 Never</button></div>`;
    }
    if (id === 'quiz') {
      if (quizStep === 0) {
        return `<p class="qlabel">Step 1 of 2 · About you</p><h2 class="qbig">${esc(q.q)}</h2>
          ${q.opts.map((o, i) => `<button class="opt" data-v="${i}">${esc(o)}</button>`).join('')}`;
      }
      return `<p class="qlabel">Step 2 of 2 · Guess!</p><h2 class="qbig">What would <u>${esc(pname)}</u> answer?</h2>
        <p class="muted tiny">${esc(q.q)}</p>
        ${q.opts.map((o, i) => `<button class="opt" data-v="${i}">${esc(o)}</button>`).join('')}`;
    }
    return '';
  }
  function bindAnswer(q) {
    el.querySelectorAll('.opt').forEach(btn => btn.addEventListener('click', () => {
      const raw = btn.dataset.v;
      if (id === 'wyr') submit({ v: Number(raw) });
      else if (id === 'quiz') {
        if (quizStep === 0) { quizSelf = Number(raw); quizStep = 1; render(); }
        else submit({ self: quizSelf, guess: Number(raw) });
      } else submit({ v: raw });
    }));
  }

  function revealUI(q, p) {
    const meRow = { avatar: S.me.avatar, name: S.me.name || 'You' };
    const pRow = { avatar: p?.avatar || '💗', name: p?.name || 'Partner' };
    if (id === 'wyr') {
      const t = v => esc(v === 0 ? q.a : q.b);
      const match = mine.v === theirs.v;
      return {
        title: 'Would you rather…', match,
        rows: [{ ...meRow, text: t(mine.v) }, { ...pRow, text: t(theirs.v) }],
        verdict: match ? '🍦 Scoop match! Same choice.' : '🍨 Plot twist, different picks!',
      };
    }
    if (id === 'likely') {
      const whoMine = mine.v === 'me' ? me : p.uid;
      const whoTheirs = theirs.v === 'me' ? p.uid : me;
      const nm = u => (u === me ? meRow.name : pRow.name);
      const match = whoMine === whoTheirs;
      return {
        title: `Who's more likely to ${esc(q)}?`, match,
        rows: [{ ...meRow, text: `says <b>${esc(nm(whoMine))}</b>` }, { ...pRow, text: `says <b>${esc(nm(whoTheirs))}</b>` }],
        verdict: match ? `🍧 You both agree: ${esc(nm(whoMine))}!` : '🍧 Each pointing at the other, or at yourselves. Debate time!',
      };
    }
    if (id === 'nhie') {
      const t = v => (v === 'have' ? '🙋 I have' : '🙅 Never');
      const match = mine.v === theirs.v;
      let verdict = '😏 Ooh, story time!';
      if (match) verdict = mine.v === 'have' ? '🍦 Partners in crime!' : '😇 Squeaky clean pair!';
      return {
        title: `Never have I ever ${esc(q)}`, match,
        rows: [{ ...meRow, text: t(mine.v) }, { ...pRow, text: t(theirs.v) }], verdict,
      };
    }
    // quiz
    const o = i => esc(q.opts[i] ?? '?');
    const iGuessedRight = mine.guess === theirs.self;
    const theyGuessedRight = theirs.guess === mine.self;
    const mark = ok => (ok ? '✅' : '❌');
    const both = iGuessedRight && theyGuessedRight;
    return {
      title: esc(q.q), match: both,
      rows: [
        { ...meRow, text: `chose <b>${o(mine.self)}</b><br><small>${esc(pRow.name)} guessed ${o(theirs.guess)} ${mark(theyGuessedRight)}</small>` },
        { ...pRow, text: `chose <b>${o(theirs.self)}</b><br><small>${esc(meRow.name)} guessed ${o(mine.guess)} ${mark(iGuessedRight)}</small>` },
      ],
      verdict: both ? '💞 You know each other so well!' : (iGuessedRight || theyGuessedRight) ? '🍒 One right, getting there!' : '📝 Plenty to learn, so keep talking!',
    };
  }

  /* ---------- truth or dare ---------- */
  function renderTod() {
    const p = partner();
    const order = S.order;
    const turnUid = order.length ? order[play.idx % order.length] : me;
    const myTurn = turnUid === me;
    const turnName = myTurn ? 'You' : (p ? p.name : 'Partner');
    const card = play.card;
    let inner = '';
    if (!p) {
      inner = `<div class="card center"><div class="big-emoji">🍭</div><p>Truth or Dare needs two! Invite your partner from Home.</p></div>`;
    } else if (card) {
      inner = `<div class="card tod ${card.type}">
        <span class="badge2">${card.type === 'truth' ? '💬 TRUTH' : '🔥 DARE'}</span>
        <h2>${esc(card.q)}</h2>
        <p class="muted">${myTurn ? 'Your turn to answer or do it!' : `${esc(turnName)}'s turn`}</p>
        <button class="btn big" id="done">Done ✓ Next turn</button>
        <button class="linkbtn" id="skip">Skip</button></div>`;
    } else if (myTurn) {
      inner = `<div class="card center"><h2>Your turn! ${esc(S.me.avatar)}</h2><p class="muted">Pick one:</p>
        <div class="two"><button class="opt a" data-t="truth">💬 Truth</button><button class="opt b" data-t="dare">🔥 Dare</button></div></div>`;
    } else {
      inner = `<div class="card center waiting"><div class="big-emoji wobble">🍭</div><h3>${esc(turnName)} is choosing…</h3></div>`;
    }
    el.innerHTML = shell(inner);
    el.querySelectorAll('[data-t]').forEach(btn => btn.addEventListener('click', async () => {
      const type = btn.dataset.t;
      await b.update(`${base}/play`, { card: { type, q: todCard(play.session, play.idx, type) } });
    }));
    const adv = async () => { await countRound(`tod_${play.session}_${play.idx}`); await next(); };
    el.querySelector('#done')?.addEventListener('click', adv);
    el.querySelector('#skip')?.addEventListener('click', next);
    bind();
  }

  offs.push(b.on(`${base}/play`, p => { play = p; sync(); }));
  offs.push(ctx.watchState(() => { attachTheirs(); render(); }));
  return () => { offs.forEach(f => f()); offMine(); offTheirs(); };
}
