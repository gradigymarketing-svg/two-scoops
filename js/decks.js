// Question decks + seeded shuffling so both phones see the same question order.

export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function rng(seed) {
  let a = typeof seed === 'string' ? hashStr(seed) : seed;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const cache = new Map();
export function shuffled(arr, seed) {
  const k = seed + '|' + arr.length;
  if (cache.has(k)) return cache.get(k);
  const a = [...arr], r = rng(seed);
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  cache.set(k, a);
  return a;
}

export const GAMES = {
  wyr: {
    title: 'Would You Rather', emoji: '🍨', color: 'pink',
    blurb: 'Pick one. Answers stay hidden until you both choose.',
    deck: [
      { a: 'Travel the world together for a year', b: 'Build our dream home together' },
      { a: 'Never eat ice cream again', b: 'Only eat ice cream forever' },
      { a: 'Cook dinner together every night', b: 'Eat out together every night' },
      { a: 'Have a beach holiday', b: 'Have a mountain holiday' },
      { a: 'Get a surprise gift every month', b: 'Get one huge gift every year' },
      { a: 'Always know what I\'m thinking', b: 'Always know what I\'m feeling' },
      { a: 'Cuddle on the couch all weekend', b: 'Go on a spontaneous road trip' },
      { a: 'Have a movie night every Friday', b: 'Have a game night every Friday' },
      { a: 'Live in a big city together', b: 'Live in a quiet village together' },
      { a: 'Relive our first date', b: 'Fast-forward to our 50th anniversary' },
      { a: 'Adopt a puppy', b: 'Adopt a kitten' },
      { a: 'Dance together in the rain', b: 'Watch the rain together with chai' },
      { a: 'Write each other love letters', b: 'Send each other voice notes' },
      { a: 'Have a small wedding with close people', b: 'Have a huge grand celebration' },
      { a: 'Wake up early and watch sunrise', b: 'Stay up late and watch stars' },
      { a: 'Always be 10 minutes early', b: 'Always be 10 minutes late' },
      { a: 'Share one dessert', b: 'Each get our own dessert' },
      { a: 'Learn a new language together', b: 'Learn a new dance together' },
      { a: 'Plan every detail of a trip', b: 'Wing it completely' },
      { a: 'Say "I love you" more often', b: 'Show it with small surprises' },
    ],
  },
  likely: {
    title: 'Who\'s More Likely To', emoji: '🍧', color: 'mint',
    blurb: 'Point at yourself or your partner. See if you agree.',
    deck: [
      'forget where they parked the car',
      'cry during a movie',
      'fall asleep first on movie night',
      'say sorry first after a fight',
      'spend too much on online shopping',
      'get lost even with Google Maps',
      'steal the blanket at night',
      'finish the last bite of dessert without asking',
      'plan a surprise party',
      'talk to strangers on a trip',
      'be late to a date',
      'eat the last slice of pizza',
      'remember every anniversary',
      'become famous someday',
      'laugh at their own jokes',
      'text back within a minute',
      'try the weirdest item on the menu',
      'adopt every stray animal they see',
      'sing loudly in the shower',
      'start a new hobby and quit in a week',
    ],
  },
  nhie: {
    title: 'Never Have I Ever', emoji: '🍦', color: 'vanilla',
    blurb: 'Honest answers, revealed together.',
    deck: [
      'stayed up all night talking to someone',
      'pretended to like a gift I didn\'t',
      'sent a text to the wrong person',
      'sung in public',
      'fallen asleep during a movie in a theatre',
      'cried at a wedding',
      'eaten dessert for dinner',
      'missed a flight or train',
      'lied about my age',
      'been on a blind date',
      'stalked an ex\'s profile',
      'forgotten a friend\'s birthday',
      'had a crush on a teacher',
      'danced alone in my room',
      'tried to cook and set off an alarm',
      'laughed so hard I cried',
      'kept a gift someone gave me for years',
      'said "I\'m on my way" while still at home',
      'got a nickname I secretly love',
      'looked at the stars and made a wish',
    ],
  },
  quiz: {
    title: 'How Well Do You Know Me?', emoji: '🍒', color: 'cherry',
    blurb: 'Answer for yourself, then guess your partner\'s answer.',
    deck: [
      { q: 'Favourite ice cream flavour?', opts: ['Vanilla', 'Chocolate', 'Strawberry', 'Mango'] },
      { q: 'Ideal weekend?', opts: ['Staying in', 'Exploring outside', 'Meeting friends', 'Sleeping all day'] },
      { q: 'Comfort food?', opts: ['Pizza', 'Biryani', 'Pasta', 'Maggi / noodles'] },
      { q: 'Favourite season?', opts: ['Summer', 'Monsoon', 'Winter', 'Spring'] },
      { q: 'Love language?', opts: ['Words', 'Time together', 'Gifts', 'Touch'] },
      { q: 'Best way to relax?', opts: ['Music', 'Series / movies', 'A walk', 'Gaming'] },
      { q: 'Dream holiday?', opts: ['Beach', 'Mountains', 'City break', 'Forest / safari'] },
      { q: 'Morning or night?', opts: ['Early bird', 'Night owl', 'Depends on the day', 'Neither, I need sleep'] },
      { q: 'Favourite kind of movie?', opts: ['Romance', 'Comedy', 'Thriller', 'Animation'] },
      { q: 'Biggest fear?', opts: ['Heights', 'Insects', 'Being alone', 'Public speaking'] },
      { q: 'Pick a pet.', opts: ['Dog', 'Cat', 'Bunny', 'No pets'] },
      { q: 'What do they do when stressed?', opts: ['Talk it out', 'Go quiet', 'Eat', 'Clean / organise'] },
      { q: 'Favourite drink?', opts: ['Chai', 'Coffee', 'Cold drink', 'Milkshake'] },
      { q: 'Dream date?', opts: ['Candlelight dinner', 'Adventure day', 'Movie + snacks', 'Picnic'] },
      { q: 'Superpower they\'d choose?', opts: ['Fly', 'Invisibility', 'Read minds', 'Time travel'] },
      { q: 'How do they celebrate wins?', opts: ['Treat themselves', 'Call everyone', 'Quiet smile', 'Party'] },
    ],
  },
  tod: {
    title: 'Truth or Dare', emoji: '🍭', color: 'grape',
    blurb: 'Take turns. Pick truth or dare and complete it.',
    deck: [],
  },
};

export const TOD = {
  truth: [
    'What was your first impression of me?',
    'What\'s one thing you\'ve never told me that you\'d like to?',
    'What\'s your favourite memory of us so far?',
    'When did you first realise you liked me?',
    'What\'s a small habit of mine that you secretly love?',
    'What\'s something you\'re afraid to ask me?',
    'What song reminds you of me?',
    'What\'s the silliest thing you\'ve done to impress me?',
    'What\'s one dream you haven\'t shared with anyone?',
    'What\'s the best compliment you\'ve ever received?',
    'What\'s one thing you want us to do together this year?',
    'What do you think I\'m most talented at?',
    'What was your most embarrassing moment with me?',
    'What\'s something I do that makes you feel loved?',
    'If we could teleport anywhere right now, where would we go?',
    'What\'s one thing you\'d change about our routine?',
  ],
  dare: [
    'Send me a voice note singing your favourite song.',
    'Do your best impression of me for 30 seconds.',
    'Write a two-line poem about me right now.',
    'Send a selfie with the silliest face you can make.',
    'Speak in a funny accent until your next turn.',
    'Tell me three things you love about me, no pauses.',
    'Dance for 20 seconds, no music needed.',
    'Draw my face in 30 seconds and show me.',
    'Text me the most dramatic "I miss you" you can write.',
    'Do 10 jumping jacks and count out loud.',
    'Give me a nickname and use it for the rest of the game.',
    'Make up a short love song about ice cream and me.',
    'Act out our first meeting in 20 seconds.',
    'Send me the last photo in your gallery and explain it.',
    'Compliment me in a language you don\'t speak.',
    'Try to make me laugh in 15 seconds.',
  ],
};

export function questionFor(game, session, idx) {
  const d = GAMES[game].deck;
  return shuffled(d, game + session)[idx % d.length];
}
export function todCard(session, idx, type) {
  const d = TOD[type];
  return shuffled(d, 'tod' + session + type)[idx % d.length];
}

export const WHEEL = {
  Food: ['Pizza', 'Biryani', 'Pasta', 'Burgers', 'Momos', 'Dosa', 'Sushi', 'Street food'],
  Movie: ['Romance', 'Comedy', 'Thriller', 'Animation', 'Fantasy', 'Documentary', 'Horror', 'Bollywood classic'],
  Date: ['Picnic', 'Long drive', 'Board games', 'Cook together', 'Stargazing', 'Museum', 'Dance at home', 'Ice cream walk'],
  Flavour: ['Vanilla', 'Chocolate', 'Strawberry', 'Mango', 'Pistachio', 'Butterscotch', 'Kulfi', 'Cookies & cream'],
};

export const AVATARS = ['🍓', '🍫', '🍋', '🥭', '🍪', '🥥', '🍒', '🫐'];
