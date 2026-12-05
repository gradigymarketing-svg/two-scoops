// Makes studio-quality story audio with ElevenLabs, ready to upload to the repo's audio/ folder.
// Run on YOUR computer (Node 18+). Your API key is read from an environment variable and never stored in the app or repo.
//
//   macOS / Linux:  ELEVENLABS_API_KEY=sk_xxx node tools/make-voice.mjs --set f --female <VOICE_ID>
//   Windows (PowerShell):  $env:ELEVENLABS_API_KEY="sk_xxx"; node tools/make-voice.mjs --set f --female <VOICE_ID>
//
// Voice sets (each is a full recording of every story; make one, two or all three):
//   --set f      Female narrator. Needs --female.                 -> audio/f/<story>.mp3
//   --set m      Male narrator.   Needs --male.                   -> audio/m/<story>.mp3
//   --set cast   Full cast like an audio drama: a narrator plus a female and a male character voice for the
//                spoken lines (Text to Dialogue, Eleven v3 with delivery tags). Needs --female and --male,
//                and optionally --narrator <id> (default: the female voice).   -> audio/cast/<story>.mp3
//   --ambience   Also make a looping background sound per story with the Sound Effects API -> audio/amb-<story>.mp3
//                (the app already makes rain, fire, water and music live, so this is optional.)
//
// Other options
//   --only <story>   Just one story, e.g. --only monsoon-balcony        --force  re-make existing files
//   --model <id>     For sets f/m. Default eleven_multilingual_v2        --speed <n>  0.7 to 1.2 (default 0.92)
//   --dry            Print the credit cost for the chosen set(s) and stop; spends nothing
//
// Find voice IDs in ElevenLabs: Voices > Voice Library, search "storyteller", "calm", "warm", "intimate", add to "My Voices",
// then copy the Voice ID. Pick a warm, slow female voice and a deep, calm male voice. Use the same pair for every story.
import { writeFile, mkdir, access } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STORIES } from '../js/stories-data.js';
import { parseStory } from '../js/story-parse.js';
import { STORY_SOUND } from '../js/ambience.js';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : d; };
const SETS = String(opt('set', 'f')).split(',');
const FEMALE = opt('female', ''), MALE = opt('male', ''), NARR = opt('narrator', '') || FEMALE;
const MODEL = opt('model', 'eleven_multilingual_v2'), SPEED = +opt('speed', 0.92);
const ONLY = opt('only', ''), FORCE = !!opt('force', false), DRY = !!opt('dry', false), AMB = !!opt('ambience', false);
const KEY = process.env.ELEVENLABS_API_KEY;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'audio');
const API = 'https://api.elevenlabs.io/v1';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const exists = f => access(f).then(() => true, () => false);

/* a block of silent MP3 (mono 44.1 kHz 64 kbps frames) to put natural gaps between chunks */
function silence(sec) {
  const frame = Buffer.alloc(208); frame[0] = 0xff; frame[1] = 0xfb; frame[2] = 0x50; frame[3] = 0xc0;
  return Buffer.concat(Array.from({ length: Math.round(sec / 0.02612) }, () => frame));
}

async function post(path, body, tries = 0) {
  const res = await fetch(API + path, { method: 'POST', headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json', Accept: 'audio/mpeg' }, body: JSON.stringify(body) });
  if (res.ok) return Buffer.from(await res.arrayBuffer());
  const msg = await res.text();
  if ((res.status === 429 || res.status >= 500) && tries < 4) { await sleep(2500 * (tries + 1)); return post(path, body, tries + 1); }
  throw new Error(`ElevenLabs ${res.status}: ${msg.slice(0, 300)}`);
}

/* ---- narrator sets (f / m): one voice reads everything, with the dialogue in the same voice ---- */
function plainChunks(story) {
  const blocks = story.text.trim().split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
  const paras = [];
  for (const b of blocks) {
    if (b === '***') { if (paras.length) paras[paras.length - 1] += ' <break time="2.5s" />'; continue; }
    paras.push(b.replace(/\s+/g, ' '));
  }
  const out = []; let cur = '';
  for (const p of paras) { if (cur && (cur + '\n\n' + p).length > 2400) { out.push(cur); cur = p; } else cur = cur ? cur + '\n\n' + p : p; }
  if (cur) out.push(cur);
  return out;
}
async function makeNarrated(story, voice) {
  const parts = plainChunks(story), bufs = [];
  for (let i = 0; i < parts.length; i++) {
    process.stdout.write(`  part ${i + 1}/${parts.length}\r`);
    bufs.push(await post(`/text-to-speech/${voice}?output_format=mp3_44100_64`, {
      text: parts[i], model_id: MODEL,
      previous_text: parts[i - 1] ? parts[i - 1].slice(-300) : undefined, next_text: parts[i + 1] ? parts[i + 1].slice(0, 300) : undefined,
      voice_settings: { stability: 0.55, similarity_boost: 0.75, style: 0.25, use_speaker_boost: true, speed: SPEED },
    }));
  }
  return Buffer.concat(bufs);
}

/* ---- cast set: narrator + female and male characters via Text to Dialogue (Eleven v3), tags steer the delivery ---- */
const TAGS = {
  amazing: { N: '[softly]', C: '[curious]' }, romantic: { N: '[warmly]', C: '[tenderly]' },
  flirty: { N: '[playfully]', C: '[flirty]' }, spicy: { N: '[softly]', C: '[whispers]' },
};
function castChunks(story) {
  const tag = TAGS[story.mood] || TAGS.romantic;
  // merge consecutive lines of the same speaker (within a scene) into one turn
  const turns = [];
  for (const it of parseStory(story)) {
    const last = turns[turns.length - 1];
    if (last && last.who === it.who && !last.gap) { last.text += ' ' + it.text; last.gap = it.pause > 3000; } else turns.push({ who: it.who, text: it.text, gap: it.pause > 3000 });
  }
  const voiceOf = w => w === 'A' ? FEMALE : w === 'B' ? MALE : NARR;
  const chunks = []; let cur = [], len = 0;
  const flush = (gap) => { if (cur.length) chunks.push({ inputs: cur, gap }); cur = []; len = 0; };
  for (const t of turns) {
    const body = (t.who === 'N' ? tag.N : tag.C) + ' ' + t.text;
    if (len + body.length > 1850 && cur.length) flush(false);
    if (body.length > 1850) { // very long narration: split at sentences
      let piece = '';
      for (const s of t.text.match(/[^.!?]+[.!?]*\s*/g) || [t.text]) {
        if ((piece + s).length > 1700 && piece) { cur.push({ text: tag.N + ' ' + piece.trim(), voice_id: voiceOf(t.who) }); flush(false); piece = s; } else piece += s;
      }
      if (piece.trim()) { cur.push({ text: tag.N + ' ' + piece.trim(), voice_id: voiceOf(t.who) }); len += piece.length; }
    } else { cur.push({ text: body, voice_id: voiceOf(t.who) }); len += body.length; }
    if (t.gap) flush(true);
  }
  flush(false);
  return chunks;
}
async function makeCast(story) {
  const chunks = castChunks(story), bufs = [];
  for (let i = 0; i < chunks.length; i++) {
    process.stdout.write(`  part ${i + 1}/${chunks.length}\r`);
    bufs.push(await post('/text-to-dialogue?output_format=mp3_44100_64', { inputs: chunks[i].inputs, model_id: 'eleven_v3' }));
    bufs.push(silence(chunks[i].gap ? 2.6 : 0.9));
  }
  return Buffer.concat(bufs);
}

/* ---- ambience (optional): a looping background sound from the Sound Effects API ---- */
const AMB_PROMPT = {
  'night-train': 'steady night train on rails, soft rhythmic clickety-clack, low rumble, distant desert wind, calm and cinematic',
  'monsoon-balcony': 'cozy gentle monsoon rain on a tin roof and balcony, soft distant thunder, calm, no voices',
  'strangers-lobby': 'quiet elegant hotel lobby bar ambience, soft room tone, faint glasses, very faint piano, intimate',
  'haveli-night': 'crackling fireplace in a stone room at night, warm and quiet, faint crickets outside',
  'houseboat-tide': 'still backwater night, gentle water lapping on a wooden boat, soft frogs and crickets, peaceful',
};
async function makeAmbience(story) {
  return post('/sound-generation?output_format=mp3_44100_64', { text: AMB_PROMPT[story.id] || 'soft calm room ambience', duration_seconds: 22, prompt_influence: 0.5, loop: true, model_id: 'eleven_text_to_sound_v2' });
}

/* ---- run ---- */
const list = STORIES.filter(s => !ONLY || s.id === ONLY);
if (!list.length) { console.error('No story with that id. Ids:', STORIES.map(s => s.id).join(', ')); process.exit(1); }
const chars = { f: s => plainChunks(s).join('\n\n').length, m: s => plainChunks(s).join('\n\n').length, cast: s => castChunks(s).reduce((n, c) => n + c.inputs.reduce((m, i) => m + i.text.length, 0), 0) };
let total = 0;
for (const set of SETS) {
  if (!chars[set]) { console.error('Unknown set:', set, '(use f, m or cast)'); process.exit(1); }
  let t = 0; for (const s of list) t += chars[set](s);
  total += t; console.log(`Set ${set}: ${t} characters across ${list.length} story/stories`);
}
console.log(`Total about ${total} credits (Eleven v3 and multilingual v2 use 1 credit per character).` + (AMB ? ` Ambience adds roughly ${list.length * 22 * 20}-${list.length * 22 * 40} credits.` : ''));
if (DRY) process.exit(0);
if (!KEY) { console.error('Set ELEVENLABS_API_KEY first (see the top of this file).'); process.exit(1); }
for (const set of SETS) {
  if ((set === 'f' || set === 'cast') && (!FEMALE || FEMALE === true)) { console.error('Pass --female <VOICE_ID>.'); process.exit(1); }
  if ((set === 'm' || set === 'cast') && (!MALE || MALE === true)) { console.error('Pass --male <VOICE_ID>.'); process.exit(1); }
}
for (const set of SETS) {
  await mkdir(join(ROOT, set), { recursive: true });
  for (const s of list) {
    const file = join(ROOT, set, s.id + '.mp3');
    if (!FORCE && await exists(file)) { console.log(`skip (exists): ${set}/${s.id}`); continue; }
    console.log(`${set}/${s.id}`);
    const buf = set === 'cast' ? await makeCast(s) : await makeNarrated(s, set === 'm' ? MALE : FEMALE);
    await writeFile(file, buf);
    console.log(`  saved ${file} (${(buf.length / 1048576).toFixed(1)} MB)`);
  }
}
if (AMB) {
  await mkdir(ROOT, { recursive: true });
  for (const s of list) {
    if (!STORY_SOUND[s.id]) continue;
    const file = join(ROOT, `amb-${s.id}.mp3`);
    if (!FORCE && await exists(file)) { console.log('skip (exists): amb-' + s.id); continue; }
    await writeFile(file, await makeAmbience(s)); console.log('saved', file);
  }
}
console.log('Done. Upload the audio folder to GitHub (Add file, Upload files). The app uses what it finds and falls back to the phone voice for the rest.');
