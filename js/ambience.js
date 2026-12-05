// Background soundscape + soft music bed for the stories, made live with the Web Audio API (no files, no internet).
// Like the ambience and score in audio-drama apps: rain, fire, water, night, a train, desert wind, and a slow chord pad.
// Optional upgrade: if audio/amb-<story-id>.mp3 exists (made with tools/make-voice.mjs --ambience) it is looped instead.

export const STORY_SOUND = {
  'night-train': { layers: ['train', 'wind'], bed: 'wonder' },
  'monsoon-balcony': { layers: ['rain', 'thunder'], bed: 'tender' },
  'strangers-lobby': { layers: ['room'], bed: 'jazz' },
  'haveli-night': { layers: ['fire', 'night'], bed: 'deep' },
  'houseboat-tide': { layers: ['water', 'frogs'], bed: 'deep' },
};

// chords as semitone offsets over a root note (MIDI), each held for ~14 s and crossfaded
const BEDS = {
  wonder: { root: 50, prog: [[0, 7, 14, 16], [-2, 5, 12, 16], [3, 10, 14, 19], [-4, 3, 10, 14]] },   // open fifths, floaty
  tender: { root: 53, prog: [[0, 7, 12, 16], [-5, 4, 7, 12], [-3, 4, 9, 12], [-7, 2, 7, 11]] },       // warm major
  jazz: { root: 55, prog: [[0, 4, 7, 11], [-3, 4, 9, 14], [-5, 2, 7, 11], [-7, 0, 5, 9]] },           // maj7 lounge
  deep: { root: 45, prog: [[0, 7, 10, 15], [-4, 3, 7, 12], [-2, 5, 10, 14], [-7, 0, 7, 10]] },       // minor, slow, sensual
};
const mtof = n => 440 * Math.pow(2, (n - 69) / 12);

export class Ambience {
  constructor(ctx) {
    this.ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    this.master = this.ctx.createGain(); this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);
    this.nodes = []; this.timers = []; this.vol = 0.25; this.running = false; this.chordIx = 0;
    this._bufs = {};
  }
  noise(kind) {
    if (this._bufs[kind]) return this._bufs[kind];
    const c = this.ctx, len = c.sampleRate * 4, buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch); let b0 = 0, b1 = 0, b2 = 0, last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
        else if (kind === 'pink') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; }
        else d[i] = w;
      }
      // crossfade the loop seam
      const f = 2000; for (let i = 0; i < f; i++) { const k = i / f; d[len - f + i] = d[len - f + i] * (1 - k) + d[i] * k; }
    }
    return (this._bufs[kind] = buf);
  }
  src(kind) { const s = this.ctx.createBufferSource(); s.buffer = this.noise(kind); s.loop = true; s.start(0, Math.random() * 3); this.nodes.push(s); return s; }
  chain(...n) { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); n.forEach(x => this.nodes.push(x)); return n[n.length - 1]; }
  filt(type, f, q = 0.7) { const x = this.ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; }
  gain(v) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  lfo(target, rate, depth) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.frequency.value = rate; g.gain.value = depth; o.connect(g); g.connect(target); o.start(); this.nodes.push(o, g); }
  every(fn, minMs, maxMs) { const go = () => { if (!this.running) return; fn(); this.timers.push(setTimeout(go, minMs + Math.random() * (maxMs - minMs))); }; this.timers.push(setTimeout(go, minMs * Math.random())); }

  layer(name) {
    const c = this.ctx, out = this.master;
    if (name === 'rain') {
      const g = this.gain(0.55); this.chain(this.src('pink'), this.filt('highpass', 350), this.filt('lowpass', 7000), g).connect(out);
      const g2 = this.gain(0.18); this.chain(this.src('white'), this.filt('highpass', 4500), g2).connect(out); this.lfo(g2.gain, 0.2, 0.06);
    } else if (name === 'thunder') {
      this.every(() => {
        const t = c.currentTime, s = c.createBufferSource(); s.buffer = this.noise('brown'); s.loop = true; s.start(0, Math.random() * 3);
        const lp = this.filt('lowpass', 150), g = this.gain(0); s.connect(lp); lp.connect(g); g.connect(out);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.1, t + 1.2); g.gain.exponentialRampToValueAtTime(0.001, t + 6.5);
        s.stop(t + 7);
      }, 22000, 50000);
    } else if (name === 'fire') {
      const g = this.gain(0.5); this.chain(this.src('brown'), this.filt('lowpass', 700), g).connect(out); this.lfo(g.gain, 0.3, 0.12);
      this.every(() => { // crackles
        const t = c.currentTime, n = 1 + Math.floor(Math.random() * 4);
        for (let i = 0; i < n; i++) {
          const s = c.createBufferSource(); s.buffer = this.noise('white'); const hp = this.filt('highpass', 1800 + Math.random() * 2500), g2 = this.gain(0);
          s.connect(hp); hp.connect(g2); g2.connect(out); const at = t + i * (0.03 + Math.random() * 0.06);
          g2.gain.setValueAtTime(0.5 + Math.random() * 0.6, at); g2.gain.exponentialRampToValueAtTime(0.001, at + 0.04 + Math.random() * 0.05);
          s.start(at, Math.random() * 3); s.stop(at + 0.12);
        }
      }, 120, 900);
    } else if (name === 'water') {
      const g = this.gain(0.45); this.chain(this.src('brown'), this.filt('lowpass', 500), g).connect(out); this.lfo(g.gain, 0.13, 0.25);
      const g2 = this.gain(0.1); this.chain(this.src('pink'), this.filt('bandpass', 900, 1.5), g2).connect(out); this.lfo(g2.gain, 0.2, 0.08);
    } else if (name === 'wind') {
      const f = this.filt('bandpass', 420, 0.8), g = this.gain(0.35); this.chain(this.src('pink'), f, g).connect(out);
      this.lfo(f.frequency, 0.07, 160); this.lfo(g.gain, 0.09, 0.15);
    } else if (name === 'train') {
      const g = this.gain(0.6); this.chain(this.src('brown'), this.filt('lowpass', 220), g).connect(out); this.lfo(g.gain, 0.5, 0.05);
      let n = 0; // clickety-clack: two quick clicks, then a gap, repeating
      this.timers.push(setInterval(() => {
        if (!this.running) return; n++;
        const t = c.currentTime;
        [0, 0.17].forEach((d, k) => {
          const s = c.createBufferSource(); s.buffer = this.noise('white'); const bp = this.filt('bandpass', k ? 1400 : 900, 1.2), g2 = this.gain(0);
          s.connect(bp); bp.connect(g2); g2.connect(out); g2.gain.setValueAtTime(0.45, t + d); g2.gain.exponentialRampToValueAtTime(0.001, t + d + 0.09);
          s.start(t + d, Math.random() * 3); s.stop(t + d + 0.15);
        });
      }, 780));
    } else if (name === 'night') {
      for (const f of [4100, 4350, 4800]) { // crickets: a high tone gated by a fast pulse
        const o = c.createOscillator(); o.frequency.value = f; const gate = this.gain(0), v = this.gain(0.025);
        o.connect(gate); gate.connect(v); v.connect(out); o.start(); this.nodes.push(o, gate, v);
        this.lfo(gate.gain, 6 + Math.random() * 3, 0.5); gate.gain.value = 0.5;
      }
      const g = this.gain(0.12); this.chain(this.src('pink'), this.filt('lowpass', 1200), g).connect(out);
    } else if (name === 'frogs') {
      const g = this.gain(0.1); this.chain(this.src('pink'), this.filt('lowpass', 1800), g).connect(out);
      this.every(() => {
        const t = c.currentTime, f0 = 280 + Math.random() * 260, reps = 3 + Math.floor(Math.random() * 5);
        for (let i = 0; i < reps; i++) {
          const o = c.createOscillator(), e = this.gain(0); o.type = 'triangle'; o.frequency.value = f0 * (1 - i * 0.01);
          o.connect(e); e.connect(out); const at = t + i * 0.13;
          e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(0.05, at + 0.02); e.gain.exponentialRampToValueAtTime(0.001, at + 0.09);
          o.start(at); o.stop(at + 0.12);
        }
      }, 600, 3200);
    } else if (name === 'room') {
      const g = this.gain(0.1); this.chain(this.src('brown'), this.filt('lowpass', 400), g).connect(out);
      const g2 = this.gain(0.035); this.chain(this.src('pink'), this.filt('bandpass', 1200, 0.6), g2).connect(out); this.lfo(g2.gain, 0.4, 0.02);
    }
  }
  bedLayer(kind) {
    const c = this.ctx, bed = BEDS[kind] || BEDS.tender;
    const bus = this.gain(0.5), lp = this.filt('lowpass', 1500, 0.5); bus.connect(lp); lp.connect(this.master);
    const d = c.createDelay(1.2); d.delayTime.value = 0.45; const fb = this.gain(0.4), wet = this.gain(0.35);
    lp.connect(d); d.connect(fb); fb.connect(d); d.connect(wet); wet.connect(this.master);
    this.nodes.push(bus, lp, d, fb, wet);
    const play = () => {
      if (!this.running) return;
      const chord = bed.prog[this.chordIx++ % bed.prog.length], t = c.currentTime, dur = 14;
      chord.forEach((n, i) => {
        const o = c.createOscillator(), o2 = c.createOscillator(), g = this.gain(0);
        o.type = 'sine'; o2.type = 'triangle'; o.frequency.value = mtof(bed.root + n); o2.frequency.value = mtof(bed.root + n) * 1.003;
        const g2 = this.gain(0.35); o2.connect(g2); g2.connect(g); o.connect(g); g.connect(bus);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09 / (1 + i * 0.15), t + 4); g.gain.setTargetAtTime(0, t + dur - 4, 1.4);
        o.start(t); o2.start(t); o.stop(t + dur + 3); o2.stop(t + dur + 3);
      });
      this.timers.push(setTimeout(play, (dur - 3) * 1000));
    };
    play();
  }
  start(storyId) {
    if (this.running) return;
    this.running = true;
    if (this.ctx.state === 'suspended') { try { const p = this.ctx.resume(); p && p.catch && p.catch(() => {}); } catch (e) { /* ignore */ } }
    const cfg = STORY_SOUND[storyId] || { layers: ['room'], bed: 'tender' };
    cfg.layers.forEach(l => this.layer(l));
    this.bedLayer(cfg.bed);
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(this.vol, this.ctx.currentTime, 1.2);
  }
  setVolume(v) { this.vol = v; if (this.running) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.2); }
  stop(fast) {
    if (!this.running) return;
    this.running = false;
    this.timers.forEach(t => { clearTimeout(t); clearInterval(t); }); this.timers = [];
    const c = this.ctx, nodes = this.nodes; this.nodes = [];
    this.master.gain.cancelScheduledValues(c.currentTime);
    this.master.gain.setTargetAtTime(0, c.currentTime, fast ? 0.05 : 0.6);
    setTimeout(() => nodes.forEach(n => { try { n.stop && n.stop(); } catch (e) { /* ignore */ } try { n.disconnect(); } catch (e) { /* ignore */ } }), fast ? 300 : 3000);
    this.chordIx = 0;
  }
  destroy() { this.stop(true); setTimeout(() => { try { this.ctx.close(); } catch (e) { /* ignore */ } }, 3500); }
}
