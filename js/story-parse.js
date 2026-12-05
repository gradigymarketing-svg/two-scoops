// Turns a story's text into speakable items: [{ who, text, para, pause }].
// who: 'N' narrator, 'A' first character (the female voice in cast mode), 'B' second character (the male voice).
// Quoted lines are the characters' speech. Speakers alternate on each new quoted line, like a script;
// two quotes in one paragraph ("Hello," he said. "How are you?") stay with the same speaker.
// A scene break (a line that is just ***) restarts the exchange. Used by the in-app player and by tools/make-voice.mjs.

export function splitSentences(t) {
  const sents = (t.replace(/\s+/g, ' ').match(/[^.!?…]+(?:[.!?…]+["”’']?|$)\s*/g) || [t]).map(s => s.trim()).filter(Boolean);
  const parts = [];
  for (const s of sents) {
    if (s.length <= 200) { parts.push(s); continue; }
    let cur = '';
    for (const piece of s.split(/(?<=[,;:])\s+/)) {
      if ((cur + ' ' + piece).trim().length > 200 && cur) { parts.push(cur.trim()); cur = piece; } else cur = (cur + ' ' + piece).trim();
    }
    if (cur) parts.push(cur.trim());
  }
  return parts;
}

export function parseStory(story) {
  const items = [];
  const blocks = story.text.trim().split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
  let para = 0, cur = 'B', sinceQuote = 99;
  for (const blk of blocks) {
    if (blk === '***') { if (items.length) items[items.length - 1].pause = 3200; sinceQuote = 99; continue; }
    const text = blk.replace(/\s+/g, ' ');
    const segs = []; const re = /"([^"]+)"/g; let last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) segs.push({ q: false, t: text.slice(last, m.index) });
      segs.push({ q: true, t: m[1] }); last = m.index + m[0].length;
    }
    if (last < text.length) segs.push({ q: false, t: text.slice(last) });
    let quoteInPara = false;
    const out = [];
    for (const s of segs) {
      const t = s.t.trim(); if (!t) continue;
      let who = 'N';
      if (s.q) {
        if (sinceQuote > 2) cur = 'A'; else if (!quoteInPara) cur = cur === 'A' ? 'B' : 'A';
        quoteInPara = true; who = cur;
      }
      for (const part of splitSentences(t)) out.push({ who, text: part, para, pause: 180 });
    }
    if (out.length) { out[out.length - 1].pause = 1100; items.push(...out); }
    sinceQuote = quoteInPara ? 0 : sinceQuote + 1;
    para++;
  }
  return items;
}
