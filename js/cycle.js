// Cycle maths + care content. Everything here is an *estimate* from averages;
// the daily check-in always beats the calendar.
import { daysBetween, toDateStr } from './util.js';

export function addDays(str, n) {
  const [y, m, d] = str.split('-').map(Number);
  return toDateStr(new Date(y, m - 1, d + n));
}

// c = { lastStart:'YYYY-MM-DD', cycleLen, periodLen }
export function cycleInfo(c, now = new Date()) {
  if (!c || !c.lastStart) return null;
  const L = Math.min(45, Math.max(20, Number(c.cycleLen) || 28));
  const P = Math.min(10, Math.max(2, Number(c.periodLen) || 5));
  const since = daysBetween(c.lastStart, now);
  if (since < 0) return null;
  const pos = since % L;
  const day = pos + 1;
  const daysToNext = L - pos;
  const ov = L - 14;
  let phase;
  if (day <= P) phase = 'period';
  else if (daysToNext <= 5) phase = 'pms';
  else if (day >= ov - 4 && day <= ov + 1) phase = 'fertile';
  else if (day < ov - 4) phase = 'follicular';
  else phase = 'luteal';
  return {
    L, P, day, phase, daysToNext,
    nextStart: addDays(toDateStr(now), daysToNext),
    late: since >= L * 2, // user hasn't logged a start for a long time
  };
}

export const PHASES = {
  period:     { emoji: '🩸', name: 'Period days',      color: '#FFE3EC' },
  follicular: { emoji: '🌱', name: 'Fresh-start days', color: '#E4F7EE' },
  fertile:    { emoji: '🌼', name: 'Mid-cycle',        color: '#FFF6CF' },
  luteal:     { emoji: '🌙', name: 'Slow-down days',   color: '#EDE7FF' },
  pms:        { emoji: '🌧️', name: 'PMS window',       color: '#E7ECFF' },
};

// What she can ask for today. Order = display order.
export const NEEDS = [
  ['hug', '🫂', 'A hug'], ['space', '🧘', 'Some space'], ['treat', '🍫', 'A treat'],
  ['heat', '🔥', 'Heating pad'], ['drink', '🍵', 'Warm drink'], ['sleep', '🛌', 'Let me rest'],
  ['chores', '🧹', 'Take the chores'], ['listen', '👂', 'Just listen'], ['out', '🚶', 'Distract me'],
  ['meds', '💧', 'Water + meds'],
];
export const NEED_BY_ID = Object.fromEntries(NEEDS.map(n => [n[0], n]));

export const MOODS = [
  ['good', '😊', 'Good'], ['meh', '😐', 'Meh'], ['low', '😢', 'Low'],
  ['irritable', '😤', 'Irritable'], ['anxious', '😰', 'Anxious'], ['tired', '😴', 'Tired'],
];
export const MOOD_BY_ID = Object.fromEntries(MOODS.map(m => [m[0], m]));
export const PAIN = [['0', 'None'], ['1', 'Mild'], ['2', 'Strong'], ['3', 'Severe']];
export const TOUCH = [['cuddle', '🤗', 'Cuddles please'], ['light', '🫶', 'Light touch'], ['space', '🙅', 'Space first, then ask']];

// Coaching for him. Averages only: "ask her" is rule number one.
export const COACH = {
  period: {
    say: ['"What do you need today?"', '"Want the heating pad? I\'ll set it up."', '"I\'ve got dinner/chores, you rest."'],
    do: ['Heat on the lower belly is one of the best-supported cramp helpers: have a hot water bottle or pad ready', 'Warm drink, her favourite comfort food, water', 'Take over the chores without being asked. Unfinished dishes pile up as resentment', 'Keep pads/tampons/painkillers stocked: add to the Care Run list', 'Stay close unless she asks for space. Pulling away feels like rejection'],
    dont: ['"Are you on your period?" or "it\'s just hormones"', '"It\'s not that bad"', 'Waking her up or pushing plans she hasn\'t agreed to', 'Making her feel the mess or the mood is a burden'],
  },
  pms: {
    say: ['"I\'m here. Want to talk or want a distraction?"', '"I\'ll handle dinner tonight."'],
    do: ['Patience and listening without fixing. Support and understanding are linked with milder PMS in couples research', 'Ease the load: chores, errands, plans', 'Offer comfort food and sleep', 'Save heavy discussions for a calmer day unless she raises them'],
    dont: ['Weaponising timing ("you\'re only upset because of PMS")', 'Avoiding her. Withdrawal makes PMS feel worse', 'Teasing her about moods'],
  },
  follicular: {
    say: ['"Want to do something fun this weekend?"'],
    do: ['Many women feel more energetic now: good time for dates, walks, plans (not everyone does, so ask)', 'Say thank you for the small things she carried last week'],
    dont: ['Assuming she\'ll feel a certain way because of a calendar'],
  },
  fertile: {
    say: ['"You choose the plan today."'],
    do: ['Often a social, high-energy stretch for many women. Ask, don\'t assume', 'Plan something she\'ll love: dinner out, dancing, a trip', 'Be mindful of contraception or pregnancy plans: talk about it openly'],
    dont: ['Pressure around intimacy: it\'s her call', 'Presuming her mood from the calendar'],
  },
  luteal: {
    say: ['"Cosy night in?"'],
    do: ['Energy can start dipping. Make evenings slower and softer', 'Stock her comfort snacks before PMS starts', 'Check in about her sleep'],
    dont: ['Stacking stressful events right before PMS', 'Treating a low mood as an argument to win'],
  },
};

export const QUIZ = [
  { q: 'Which is best supported by research for easing period cramps at home?', opts: ['Heat on the lower belly', 'Cold shower', 'Skipping all food'], a: 0, why: 'Heating pads reduce cramp pain more than placebo in studies. It\'s cheap and safe for most people.' },
  { q: 'She says "I\'m fine, just tired" on day 1. Best response?', opts: ['"Are you on your period?"', '"Want me to take over tonight and make you something warm?"', '"You always say that."'], a: 1, why: 'Offer concrete help and skip the label. Pointing at hormones feels dismissive.' },
  { q: 'Roughly how long is a typical cycle (period start to next start)?', opts: ['Exactly 28 days for everyone', '21 to 35 days is common and it varies', '7 to 10 days'], a: 1, why: 'Cycles vary person to person and month to month. Predictions are estimates, so trust her check-in.' },
  { q: 'Cramps that keep getting worse, last beyond the period, or stop her from living her day usually mean…', opts: ['She should toughen up', 'Worth a doctor visit: it is common and treatable', 'Nothing, it\'s normal'], a: 1, why: 'Conditions like endometriosis are common (around 1 in 10 women) and often missed because people assume pain is "normal".' },
  { q: 'In couples research on PMS, which partner behaviour is linked to worse symptoms?', opts: ['Staying close and listening', 'Learning about PMS', 'Withdrawing or avoiding her'], a: 2, why: 'Avoidance can leave her feeling rejected. Understanding and support go with fewer symptoms.' },
];

export const STARTERS = [
  'What helps you most on a rough period day?',
  'Is there something I do that bothers you on those days? I want to know.',
  'How can I tell the difference between "give me space" and "come hug me"?',
  'What\'s one thing you wish I understood about your cycle?',
  'Which chores do you most want me to take over when you\'re low?',
  'Would you like me to see your cycle dates in the app, or keep that private?',
];

export const NUDGES = [
  ['🔥', 'Heating pad is on its way'], ['🍫', 'I\'m bringing treats'], ['🧹', 'I\'ve got the chores today'],
  ['🫂', 'I\'m here, no fixing needed'], ['🛒', 'Need anything from the shop?'], ['💧', 'Drink some water, love'],
];

export const CARERUN_SUGGEST = ['Pads / tampons', 'Painkillers', 'Hot water bottle', 'Dark chocolate', 'Ginger / chamomile tea', 'Her favourite snack', 'Fresh bedsheet'];
