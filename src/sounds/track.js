// The workbench every sound is made on, from scratch in code: nothing is downloaded, and nothing needs a licence. Pure: a recipe
// turns a sample rate and a seed into samples (a Float32Array), so the tests can measure them under node.
//
// The palette matches the pictures. Tones are triangle and sine, soft like an old handheld; blades and bells are a few
// partials that are not whole multiples of each other, which is what makes metal sound like metal; bones are short
// wooden knocks. What hits you is dark and dull, what you do is bright. Phone speakers have next to nothing below
// about 400 Hz, so every thump also carries a knock above it.

const TAU = Math.PI * 2;

// A small seeded noise, so the same seed always gives the same sound.
function noiseOf(seed) {
  let s = (seed * 2654435761 + 1013904223) >>> 0;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 2147483648 - 1; };
}

export class Track {
  constructor(sr, seconds, seed) {
    this.sr = sr;
    this.out = new Float32Array(Math.ceil(sr * seconds));
    this.noise = noiseOf(seed);
    this.random = () => (this.noise() + 1) / 2;
  }
  // Adds fn(t, k) from "at" for "len" seconds; t is the time in the part, k runs from 0 to 1.
  part(at, len, fn) {
    const a = Math.floor(at * this.sr), n = Math.min(Math.floor(len * this.sr), this.out.length - a);
    for (let i = 0; i < n; i++) this.out[a + i] += fn(i / this.sr, i / n);
    return this;
  }
  // A tone gliding from f0 to f1 (exponentially, over glide seconds) and dying away with time constant decay.
  tone(at, { f0, f1 = f0, glide = 0.05, decay = 0.05, gain = 1, wave = "sine", attack = 0.001 }) {
    // The two exponentials go down by a fixed factor each sample, which is far cheaper than asking for them anew.
    const bend = Math.exp(-3 / (glide * this.sr)), fall = Math.exp(-1 / (decay * this.sr)), triangle = wave === "triangle";
    let phase = 0, off = f0 - f1, level = gain;
    return this.part(at, Math.min(attack + decay * 6, 4), (t) => {
      phase += (f1 + off) / this.sr;
      off *= bend;
      phase -= Math.floor(phase);
      const v = triangle ? 1 - 4 * Math.abs(phase - 0.5) : Math.sin(TAU * phase);
      if (t < attack) return level * v * (t / attack);
      return v * (level *= fall);
    });
  }
  // Noise through a moving band: from, to (and back to end) in Hz, with its own swell. shape(k) is its loudness.
  air(at, len, { from, to, end = to, turn = 0.6, q = 1.4, gain = 1, shape }) {
    let low = 0, band = 0, w = 0, n = 0;
    return this.part(at, len, (t, k) => {
      if (n++ % 16 === 0) {
        const f = k < turn ? from * (to / from) ** (k / turn) : to * (end / to) ** ((k - turn) / (1 - turn));
        w = 2 * Math.sin(Math.PI * Math.min(f, this.sr / 6.5) / this.sr);
      }
      low += w * band;
      band += w * (this.noise() - low - band / q);
      return gain * band * shape(k, t);
    });
  }
  // A burst of noise that dies away: a crack when bright, a slap when dark.
  crack(at, { freq, decay, gain = 1, q = 0.8 }) {
    return this.air(at, decay * 7, { from: freq, to: freq, q, gain, shape: (_, t) => Math.min(1, t / 0.0006) * Math.exp(-t / decay) });
  }
  // Struck metal: each partial is [Hz, loudness, seconds].
  metal(at, partials, { gain = 1, attack = 0.0008, pitch = 1, stray = 0.004 } = {}) {
    partials.forEach(([f, g, d], i) => this.tone(at, { f0: f * pitch * (1 + this.noise() * stray), decay: d, gain: gain * g, attack: attack * (1 + i * 0.2) }));
    return this;
  }
  // One bone knocking on another: a hollow, very short tone and a click.
  bone(at, f, gain) {
    this.tone(at, { f0: f * 1.25, f1: f, glide: 0.006, decay: 0.011, gain, wave: "triangle" });
    this.tone(at, { f0: f * 2.71, decay: 0.005, gain: gain * 0.45 });
    return this.crack(at, { freq: 3200, decay: 0.0025, gain: gain * 0.5 });
  }
  // Soft clipping (it adds the overtones that let a small speaker carry a thump), a fade at the very end, and the level.
  done(peak, drive = 1) {
    const { out } = this, n = out.length, fade = Math.min(n, Math.floor(this.sr * 0.012));
    // First the hiss is rounded off, two gentle steps above 6.5 kHz, as an old speaker would.
    const soft = 1 - Math.exp(-TAU * 6500 / this.sr);
    for (let i = 0, a = 0, b = 0; i < n; i++) { a += soft * (out[i] - a); b += soft * (a - b); out[i] = b; }
    let max = 1e-9;
    for (let i = 0; i < n; i++) { out[i] = Math.tanh(out[i] * drive); max = Math.max(max, Math.abs(out[i])); }
    const k = peak / max;
    for (let i = 0; i < n; i++) out[i] *= k * Math.min(1, (n - i) / fade);
    return out;
  }
}

export const swell = (peak, sharp = 2) => (k) => (k < peak ? (k / peak) ** sharp : ((1 - k) / (1 - peak)) ** 1.5);
export const midi = (n) => 440 * 2 ** ((n - 69) / 12);
export const D4 = 62;

// A knock against you: a falling thump, a knock where phones can play it, and a slap of noise.
export const thump = (t, { at = 0, low, end, body, knock, slap, len = body }) => t
  .tone(at, { f0: low, f1: end, glide: len * 1.2, decay: body, gain: 0.62 })
  .tone(at, { f0: knock, f1: knock * 0.62, glide: 0.05, decay: 0.02 + body * 0.35, gain: 1, wave: "triangle" })
  .tone(at, { f0: knock * 1.83, f1: knock * 1.2, glide: 0.03, decay: 0.012 + body * 0.16, gain: 0.6, wave: "triangle" })
  .crack(at, { freq: slap, decay: 0.012 + body * 0.12, gain: 1.3 });

export const STEEL = [[1710, 0.5, 0.07], [2730, 0.42, 0.05], [3790, 0.24, 0.032], [4790, 0.2, 0.03]];
export const GREAT = [[690, 0.5, 0.2], [1130, 0.42, 0.16], [1870, 0.34, 0.12], [2650, 0.22, 0.08], [3820, 0.14, 0.05]];
// over: the bell's own overtone, in semitones. A minor third (and an octave) as real bells have it, but a major one
// where the chord is major, or the bell would ring against its own harmony.
export const bell = (t, at, note, gain, decay, over = 15) => t
  .tone(at, { f0: midi(note), decay, gain, attack: 0.002 })
  .tone(at, { f0: midi(note) * 2, decay: decay * 0.6, gain: gain * 0.4 })
  .tone(at, { f0: midi(note + over), decay: decay * 0.35, gain: gain * 0.22 })
  .tone(at, { f0: midi(note) * 5.43, decay: decay * 0.08, gain: gain * 0.2 });

// The room itself: how a clap in a stone hall comes back, as [left, right]. A few hard early answers from the walls, then a tail that
// gets darker as it dies. Without lows, or a phone's speaker and every thump would drown in it.
export function hall(sampleRate, seconds = 0.9, seed = 11, dark = 2600) {
  return [0, 1].map((side) => {
    const t = new Track(sampleRate, seconds, seed + side * 7), { out } = t, n = out.length;
    const thin = 1 - Math.exp(-TAU * 320 / sampleRate), fall = Math.exp(-6.9 / seconds / sampleRate);
    let low = 0, high = 0, soft = 0, level = 1;
    for (let i = Math.floor(0.012 * sampleRate), k = 0; i < n; i++, k++) {   // it is made inside the first touch, so it is quick
      if (k % 64 === 0) soft = 1 - Math.exp(-TAU * dark * Math.exp(-i / sampleRate * 1.6) / sampleRate);
      level *= fall;
      low += soft * (t.noise() - low);
      high += thin * (low - high);
      out[i] = (low - high) * level * Math.min(1, (n - i) / (0.02 * sampleRate));
    }
    [[0.011, 0.5], [0.019, -0.38], [0.031, 0.3], [0.043, -0.2]].forEach(([at, g], k) => { out[Math.floor((at + side * 0.0023 * (k + 1)) * sampleRate)] += g * 0.5; });
    let sum = 0;
    for (const v of out) sum += v * v;
    const k = 1 / Math.sqrt(sum || 1);
    return out.map((v) => v * k);
  });
}
