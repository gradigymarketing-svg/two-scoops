// Couple XP, levels, streaks, daily quests and trophies.
// Data: xp/<uid> = {total, n:{kind:count}}, activity/<date>/<uid> = {kind:true}
import { toDateStr, daysAgoStr } from './util.js';

export const LEVELS = ['Plain Vanilla', 'Sprinkles', 'Hot Fudge', 'Double Scoop', 'Cherry on Top', 'Sundae Sweethearts', 'Banana Split', 'Golden Cone', 'Ice Cream Royalty', 'Legendary Swirl'];
export const PER_LEVEL = 120;
// base XP per action. "repeat" kinds pay every time, the others once a day.
export const KINDS = {
  game: { xp: 8, repeat: true, label: 'Played a game' },
  cards: { xp: 10, repeat: true, label: 'Finished a card or marble game (win: +4)' },
  wheel: { xp: 3, repeat: true, label: 'Spun the Date Night Wheel' },
  story: { xp: 10, repeat: true, label: 'Finished a story together' },
  spicy: { xp: 10, repeat: true, label: 'Late Night round' },
  ynm: { xp: 3, repeat: true, label: 'Yes/No/Maybe' },
  snap: { xp: 15, label: 'Daily Scoop' },
  note: { xp: 12, label: 'Love note' },
  chat: { xp: 3, label: 'Chatted' },
  poke: { xp: 4, label: 'Thinking of you' },
  mood: { xp: 4, label: 'Mood check-in' },
  checkin: { xp: 6, label: 'Care check-in' },
  care: { xp: 6, label: 'Sent care' },
  bucket: { xp: 10, label: 'Bucket list win' },
  deep: { xp: 8, label: 'Deep talk' },
  daily: { xp: 5, label: 'Daily gift' },
};
export const QUESTS = [
  { id: 'play', icon: '🎮', title: 'Play a round', kinds: ['game', 'cards', 'wheel', 'spicy', 'ynm'] },
  { id: 'love', icon: '💌', title: 'Send some love', kinds: ['note', 'chat', 'poke', 'care', 'story'] },
  { id: 'share', icon: '📸', title: 'Share a moment', kinds: ['snap', 'mood', 'checkin', 'bucket', 'deep'] },
];
export const QUEST_BONUS = 25;

export const BADGES = [
  { id: 'first', icon: '🍦', name: 'First Scoop', test: s => s.total > 0, hint: 'Earn your first XP' },
  { id: 'gamer', icon: '🎮', name: 'Game Night Regulars', test: s => (s.n.game || 0) + (s.n.cards || 0) >= 10, hint: 'Play 10 game rounds' },
  { id: 'snap', icon: '📸', name: 'Daily Scoopers', test: s => s.n.snap >= 7, hint: 'Post 7 daily scoops' },
  { id: 'letters', icon: '💌', name: 'Love Letters', test: s => s.n.note >= 5, hint: 'Drop 5 notes in the jar' },
  { id: 'heat', icon: '🌶️', name: 'Heating Up', test: s => s.n.spicy >= 10, hint: '10 Late Night rounds' },
  { id: 'open', icon: '🔓', name: 'Open Book', test: s => s.n.ynm >= 20, hint: 'Answer 20 Yes/No/Maybe cards' },
  { id: 'carer', icon: '🌸', name: 'Care Champions', test: s => (s.n.care || 0) + (s.n.checkin || 0) >= 7, hint: '7 care actions' },
  { id: 'streak3', icon: '🔥', name: '3-Day Streak', test: s => s.streak >= 3, hint: 'Both active 3 days running' },
  { id: 'streak7', icon: '🔥', name: 'Week of Us', test: s => s.streak >= 7, hint: '7-day streak' },
  { id: 'streak30', icon: '👑', name: 'Month of Us', test: s => s.streak >= 30, hint: '30-day streak' },
];

export function levelInfo(total) {
  const lvl = Math.floor(total / PER_LEVEL);
  return { level: lvl + 1, name: LEVELS[Math.min(lvl, LEVELS.length - 1)] + (lvl >= LEVELS.length ? ` +${lvl - LEVELS.length + 1}` : ''), into: total % PER_LEVEL, need: PER_LEVEL };
}

// Streak = consecutive days where BOTH of you did something. One missed day is forgiven
// (a streak shouldn't feel like a hostage situation), two in a row break it.
export function streakInfo(activity, uids, today = toDateStr()) {
  const both = d => uids.length >= 2 && uids.every(u => activity && activity[d] && activity[d][u]);
  const any = d => activity && activity[d] && Object.keys(activity[d]).length > 0;
  let streak = 0, i = both(today) ? 0 : 1, misses = 0, shield = false;
  for (; i < 400; i++) {
    const d = daysAgoStr(i);
    if (both(d)) { streak++; misses = 0; continue; }
    if (i === 0) continue;
    misses++;
    if (misses === 1 && both(daysAgoStr(i + 1))) { shield = true; continue; }
    break;
  }
  const days = [];
  for (let k = 13; k >= 0; k--) { const d = daysAgoStr(k); days.push({ d, both: both(d), any: any(d) }); }
  return { streak, shield, days, todayBoth: both(today) };
}

export function questState(activity, uid, today = toDateStr()) {
  const mine = (activity && activity[today] && activity[today][uid]) || {};
  return QUESTS.map(q => ({ ...q, done: q.kinds.some(k => mine[k]) }));
}

// Returns an award(kind) function bound to a room.
export function makeAward(S, toast) {
  return async function award(kind, opts = {}) {
    try {
      const K = KINDS[kind]; if (!K || !S.room) return;
      const b = S.b, today = toDateStr();
      const actPath = `${S.base}/activity/${today}/${S.uid}`;
      const done = (await b.get(actPath)) || {};
      const first = !done[kind];
      let gain = first ? K.xp : (K.repeat ? Math.max(1, Math.round(K.xp / 2)) : 0);
      if (opts.xp) gain = opts.xp;
      if (first) await b.update(actPath, { [kind]: true });
      // all quests done? one-time daily bonus
      const mine = { ...done, [kind]: true };
      const allDone = QUESTS.every(q => q.kinds.some(k => mine[k]));
      let bonus = 0;
      if (allDone && !done.bonus) { bonus = QUEST_BONUS; await b.update(actPath, { bonus: true }); }
      const total = gain + bonus;
      if (total > 0) {
        await b.transaction(`${S.base}/xp/${S.uid}`, cur => {
          cur = cur || { total: 0, n: {} };
          const n = { ...(cur.n || {}) }; n[kind] = (n[kind] || 0) + 1;
          return { total: (cur.total || 0) + total, n };
        });
      }
      if (bonus) toast(`Daily quests complete! +${bonus} XP 🎉`, '🏆');
      else if (gain >= 8 && first) toast(`+${gain} XP`, '⭐');
    } catch (e) { console.warn('award failed', e); }
  };
}
