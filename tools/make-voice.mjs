// Turns the stories into studio-quality MP3s with ElevenLabs, ready to upload to the repo's audio/ folder.
// Run this on YOUR computer (needs Node 18+). Your API key stays on your machine: it is read from an
// environment variable and is never written into the app or the repo.
//
//   macOS / Linux:  ELEVENLABS_API_KEY=sk_xxx node tools/make-voice.mjs --voice <VOICE_ID>
//   Windows (PowerShell):  $env:ELEVENLABS_API_KEY="sk_xxx"; node tools/make-voice.mjs --voice <VOICE_ID>
//
// Options
//   --voice <id>     Voice ID from your ElevenLabs "My Voices" / Voice Library (required unless --dry)
//   --only <story>   Make just one story, e.g. --only monsoon-balcony (ids are in js/stories-data.js)
//   --model <id>     Default eleven_multilingual_v2 (most natural for long stories). eleven_turbo_v2_5 costs half.
//   --speed <n>      0.7 to 1.2, default 0.92 (relaxed bedtime pace)
//   --force          Re-make files that already exist
//   --dry            Only print the character count (= credits) per story, spends nothing
//
// Output: audio/<story-id>.mp3. Upload that audio folder to GitHub; the app plays it automatically and
// falls back to the phone's built-in voice for any story that has no file yet.
import { writeFile, mkdir, access } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STORIES } from '../js/stories-data.js';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : d; };
const VOICE = opt('voice', ''), MODEL = opt('model', 'eleven_multilingual_v2'), SPEED = +opt('speed', 0.92);
const ONLY = opt('only', ''), FORCE = !!opt('force', false), DRY = !!opt('dry', false);
const KEY = process.env.ELEVENLABS_API_KEY;
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'audio');
const MAX = 2400; // characters per request, split on paragraph boundaries

function chunksOf(story) {
  const blocks = story.text.trim().split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
  const paras = [];
  for (const b of blocks) {
    if (b === '***') { if (paras.length) paras[paras.length - 1] += ' <break time="2.5s" />'; continue; }
    paras.push(b.replace(/\s+/g, ' '));
  }
  const out = []; let cur = '';
  for (const p of paras) {
    if (cur && (cur + '\n\n' + p).length > MAX) { out.push(cur); cur = p; } else cur = cur ? cur + '\n\n' + p : p;
  }
  if (cur) out.push(cur);
  return out;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function tts(text, prev, next, tries = 0) {
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${VOICE}?output_format=mp3_44100_64`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({
      text, model_id: MODEL,
      previous_text: prev || undefined, next_text: next || undefined,
      voice_settings: { stability: 0.55, similarity_boost: 0.75, style: 0.25, use_speaker_boost: true, speed: SPEED },
    }),
  });
  if (res.ok) return Buffer.from(await res.arrayBuffer());
  const msg = await res.text();
  if ((res.status === 429 || res.status >= 500) && tries < 4) { await sleep(2000 * (tries + 1)); return tts(text, prev, next, tries + 1); }
  throw new Error(`ElevenLabs ${res.status}: ${msg.slice(0, 300)}`);
}

const exists = f => access(f).then(() => true, () => false);
const list = STORIES.filter(s => !ONLY || s.id === ONLY);
if (!list.length) { console.error('No story with that id. Ids:', STORIES.map(s => s.id).join(', ')); process.exit(1); }

let total = 0;
for (const s of list) { const n = chunksOf(s).join('\n\n').length; total += n; console.log(`${s.id}: ${n} characters`); }
console.log(`Total: ${total} characters (about ${total} credits with ${MODEL}; Flash/Turbo models use about half)`);
if (DRY) process.exit(0);
if (!KEY) { console.error('Set ELEVENLABS_API_KEY first (see the top of this file).'); process.exit(1); }
if (!VOICE || VOICE === true) { console.error('Pass --voice <VOICE_ID>.'); process.exit(1); }

await mkdir(OUT, { recursive: true });
for (const s of list) {
  const file = join(OUT, s.id + '.mp3');
  if (!FORCE && await exists(file)) { console.log('skip (exists):', s.id); continue; }
  const parts = chunksOf(s), bufs = [];
  for (let i = 0; i < parts.length; i++) {
    process.stdout.write(`${s.id}: part ${i + 1}/${parts.length}\r`);
    const prev = parts[i - 1] ? parts[i - 1].slice(-300) : '', next = parts[i + 1] ? parts[i + 1].slice(0, 300) : '';
    bufs.push(await tts(parts[i], prev, next));
  }
  await writeFile(file, Buffer.concat(bufs));
  console.log(`\n${s.id}: saved ${file} (${(Buffer.concat(bufs).length / 1048576).toFixed(1)} MB)`);
}
console.log('Done. Upload the audio folder to GitHub (Add file, Upload files, into /audio).');
