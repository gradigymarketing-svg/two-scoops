// Late Night decks. Flirty -> Spicy -> Steamy. Playful and sensual, never graphic.
// Consent rules: either of you can pass any card, and "Sorbet" is the stop word.
import { shuffled } from './decks.js';

export const HEAT = [
  { id: 1, emoji: '🌸', name: 'Flirty', blurb: 'Teasing, compliments, kisses' },
  { id: 2, emoji: '🔥', name: 'Spicy', blurb: 'Sensual, suggestive, closer' },
  { id: 3, emoji: '🌶️', name: 'Steamy', blurb: 'Bold and intimate (still tasteful)' },
];
export const STOP_WORD = 'Sorbet';

export const TRUTH = {
  1: ['What was the first thing you noticed about me?', 'When did you first realise you liked me?', 'What\'s my most attractive habit?', 'What outfit of mine is your favourite?', 'What\'s the best kiss we\'ve ever had?', 'What\'s a compliment you\'d love to hear more often?', 'Which of my texts made your heart skip?', 'Where is your favourite place to be kissed?'],
  2: ['What\'s something I do that always gets your attention?', 'What\'s your favourite way for me to touch you?', 'Describe our best date night in three words.', 'What\'s a place you\'d love us to be spontaneous in (somewhere private)?', 'What mood puts you most in the mood?', 'What\'s something you\'ve thought about but never told me?', 'What\'s the most romantic thing you\'d like me to plan?', 'When do you feel most desired by me?'],
  3: ['What\'s a fantasy date night you\'d love to have with me?', 'What would you want me to whisper in your ear tonight?', 'What\'s one thing you\'d like us to explore more slowly?', 'What\'s your favourite memory of us being close?', 'What\'s something new you\'re curious to try together (that you\'d both enjoy)?', 'How do you like to be seduced: words, touch, or surprise?', 'What\'s a boundary that helps you feel relaxed and safe with me?', 'What part of the night do you look forward to most?'],
};
export const DARE = {
  1: ['Give me a compliment that starts with "I love how you…"', 'Blow me a kiss, then do a dramatic wink.', 'Do your best sexy catwalk across the room.', 'Hold eye contact for 30 seconds without laughing.', 'Text me a flirty message from the next room.', 'Kiss my hand like it\'s 1850.', 'Slow dance with me for one song.', 'Whisper your favourite thing about me.'],
  2: ['Give me a 2-minute shoulder massage.', 'Kiss me somewhere you haven\'t kissed in a while (my choice of: neck, wrist, or cheek).', 'Feed me a spoonful of ice cream, slowly.', 'Trace a heart on my back with your finger.', 'Tell me what you\'d wear for a surprise date, no peeking.', 'Give me a 10-second kiss, then a 10-second hug.', 'Describe our perfect night in as much detail as you like.', 'Play "hot or cold" to find where I\'d like to be kissed.'],
  3: ['Whisper something daring in my ear, as bold as you like (your comfort sets the limit).', 'Give me a slow 3-minute massage of my choice: hands, neck or back.', 'Kiss me like we just met at a party and it\'s the last song.', 'Lead me to the bedroom with a blindfold made of a scarf, and tell me the plan first.', 'Choose a song and slow dance, hands wherever feels good to both of us.', 'Tell me one thing you\'d like me to do more of, then do something that shows it.', 'Take turns undressing one item each, then stop and cuddle. We choose how far it goes.', 'Ice cube kiss trail on my neck, and I\'ll say when to stop.'],
};
export const WYR = {
  1: [['Candlelit dinner at home', 'Picnic under the stars'], ['A surprise love letter', 'A surprise weekend away'], ['Dance in the kitchen', 'Cuddle under a blanket'], ['Be kissed on the forehead', 'Be kissed on the neck'], ['Hear "you look amazing" daily', 'Get a daily hug that lasts a full minute'], ['Matching pyjamas', 'Matching outfits on a date']],
  2: [['Slow, long kisses', 'Playful, teasing kisses'], ['Massage with warm oil', 'Bath together with candles'], ['A secret code word for "I want you"', 'A secret signal across a crowded room'], ['Seduced with words', 'Seduced with touch'], ['A spontaneous quickie-style kiss in the hallway', 'A planned romantic evening all week'], ['Wake up to kisses', 'Fall asleep to whispers']],
  3: [['Plan a whole seduction night', 'Be surprised with one'], ['Take control of the evening', 'Hand over control for the evening'], ['Whisper everything I\'m thinking', 'Write it all in a note you\'ll find later'], ['A night with the lights low and music on', 'A night with candles and no phones'], ['Try something new together', 'Perfect something we both love'], ['A long, slow evening', 'A short, intense one']],
};
export const NHIE = {
  1: ['Never have I ever kissed in the rain.', 'Never have I ever sent a flirty text by mistake to the wrong person.', 'Never have I ever blushed at a compliment from you.', 'Never have I ever planned an outfit just for you.', 'Never have I ever stared at you when you weren\'t looking.', 'Never have I ever faked being busy to avoid blushing.'],
  2: ['Never have I ever thought about you during a meeting.', 'Never have I ever dreamed about us and woken up smiling.', 'Never have I ever kissed you somewhere unexpected.', 'Never have I ever re-read our old flirty messages.', 'Never have I ever pretended to be asleep to get a cuddle.', 'Never have I ever wanted to skip a party to be alone with you.'],
  3: ['Never have I ever imagined a surprise evening for us.', 'Never have I ever wanted to take things further after a good kiss.', 'Never have I ever kept a flirty secret for you to find later.', 'Never have I ever wished a night would never end.', 'Never have I ever wanted you to take the lead.', 'Never have I ever wanted to take the lead with you.'],
};
export const CHALLENGES = {
  1: [['Compliment round', 'Trade five compliments in a row, no repeats.', 90], ['Eye contact', 'Look into each other\'s eyes without talking.', 60], ['Slow dance', 'Pick a song and sway together.', 180], ['Forehead kisses', 'Give three forehead kisses and say why.', 60]],
  2: [['Shoulder rub', 'One of you gets a gentle shoulder massage. Swap halfway.', 240], ['Whisper game', 'Whisper one thing you love about each other, taking turns.', 90], ['Feed me', 'Feed each other a bite of something sweet.', 120], ['Kiss countdown', 'Kiss for 30 seconds, tease for 30 seconds, repeat.', 120]],
  3: [['Slow kiss', 'Kiss slowly for a full two minutes. No rushing.', 120], ['Touch map', 'Take turns showing where you like to be touched (hands, neck, back). Over clothes is fine.', 240], ['Blindfold senses', 'One partner is blindfolded, the other offers surprising touches and tastes. Check in often.', 300], ['Seduction hour', 'Set the mood together: lights, music, no phones, then follow where the night leads.', 600]],
};
export const DICE = {
  action: { 1: ['Kiss', 'Hug', 'Compliment', 'Hold', 'Dance with', 'Forehead-kiss'], 2: ['Massage', 'Kiss slowly', 'Whisper to', 'Trace with a fingertip', 'Feed dessert to', 'Cuddle'], 3: ['Ice-cube trail on', 'Slow kisses on', 'Whisper something daring to', 'Lead a dance with', 'Blindfold and tease', 'Take charge with'] },
  where: { 1: ['hands', 'cheek', 'forehead', 'shoulders', 'fingers', 'nose'], 2: ['neck', 'back', 'wrists', 'ear', 'collarbone', 'lips'], 3: ['neck', 'lower back', 'inner wrist', 'ear', 'collarbone', 'wherever they point'] },
  time: ['30 seconds', '1 minute', '90 seconds', '2 minutes', '3 minutes', 'until they say stop'],
};
// [text, level]
export const YNM = [
  ['Slow dancing in the living room', 1], ['A long kiss hello after work', 1], ['Flirty texts during the day', 1], ['Cuddling and a movie, phones away', 1], ['Compliments in front of friends', 1], ['A surprise love note in a pocket', 1], ['Taking a shower or bath together', 1], ['Kissing in the rain', 1],
  ['A sensual massage with warm oil', 2], ['Making out for a long time, nothing more', 2], ['Wearing something special just for you', 2], ['Role-play a "first date" as strangers', 2], ['Whispering what we want, in each other\'s ear', 2], ['Feeding each other dessert', 2], ['Having a "no phones, just us" evening', 2], ['Choosing a code word for "I\'m in the mood"', 2], ['Candlelit bath with music', 2], ['Planning a surprise romantic evening', 2],
  ['Taking turns being in charge for an evening', 3], ['Blindfolded sensory play (sweet things, touch, music)', 3], ['Reading romantic or steamy writing out loud', 3], ['A longer, slower seduction night', 3], ['Dressing up for a themed night', 3], ['Writing each other a "what I\'d like tonight" note', 3], ['Trying a new location in our home', 3], ['Sharing a fantasy only as a story (no pressure to act on it)', 3],
];
export const PLAN = {
  mood: { cozy: '🕯️ Cozy', playful: '🎲 Playful', steamy: '🔥 Steamy' },
  setup: { cozy: ['Dim the lights, light a candle, make a blanket nest', 'Phones in another room, a playlist of slow songs', 'Warm drinks and a heating pad for sore backs'], playful: ['Clear the floor for a game night', 'Snacks, fairy lights and a silly playlist', 'Winner picks the next song'], steamy: ['Low lights and your favourite slow playlist', 'Fresh sheets and a cold glass of something', 'Phones off, door closed'] },
  game: { cozy: 'Truth cards (Flirty to Spicy), then Yes / No / Maybe', playful: 'Would You Rather, Never Have I Ever, then the Dice', steamy: 'Heat Dial, Spicy dares, then the Dice' },
  dessert: ['Two spoons, one ice cream tub', 'Chocolate sauce and strawberries', 'Affogato for two', 'Warm brownie and vanilla ice cream', 'Mango kulfi with cardamom'],
  close: ['Say three things you loved about tonight', 'Fall asleep in each other\'s arms', 'Share one thing you want to do again'],
};

// Deterministic order so both phones see the same card.
export function cardFor(deck, seed, idx) {
  const a = shuffled(deck, seed);
  return a[idx % a.length];
}
// Pools up to a level (Spicy includes Flirty, etc.)
export function pool(byLevel, level) {
  let out = [];
  for (let l = 1; l <= level; l++) out = out.concat(byLevel[l] || []);
  return out;
}
