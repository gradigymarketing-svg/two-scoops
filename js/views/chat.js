import { esc, objToList, timeShort } from '../util.js';

export function mountChat(el, ctx) {
  const { S, b, base, me } = ctx;
  let list = [];
  el.innerHTML = `
  <div class="chat">
    <div class="msgs" id="msgs"></div>
    <form class="composer" id="form" autocomplete="off">
      <input id="msg" maxlength="500" placeholder="Say something sweet…" autocomplete="off">
      <button class="btn send" aria-label="Send">💗</button>
    </form>
  </div>`;
  const box = el.querySelector('#msgs');
  const input = el.querySelector('#msg');

  function render() {
    if (!list.length) {
      box.innerHTML = `<div class="empty"><div class="big-emoji">💬</div><p>No messages yet. Say hi 🍦</p></div>`;
      return;
    }
    let lastDay = '';
    box.innerHTML = list.map(m => {
      const day = new Date(m.ts).toDateString();
      const sep = day !== lastDay ? `<div class="daysep">${esc(day === new Date().toDateString() ? 'Today' : day)}</div>` : '';
      lastDay = day;
      const mineMsg = m.uid === me;
      return `${sep}<div class="bubble ${mineMsg ? 'me' : 'them'}"><span>${esc(m.text)}</span><time>${timeShort(m.ts)}</time></div>`;
    }).join('');
    box.scrollTop = box.scrollHeight;
  }

  const off = b.on(`${base}/chat`, data => {
    list = objToList(data);
    render();
    b.kv.set('lastread', String(Date.now()));
  }, { last: 100 });

  el.querySelector('#form').addEventListener('submit', async e => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    try { await b.push(`${base}/chat`, { uid: me, text, ts: Date.now() }); ctx.award('chat'); }
    catch (err) { ctx.toast('Message not sent: ' + (err.message || err), '⚠️'); input.value = text; }
  });
  render();
  return off;
}
