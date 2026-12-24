// Scoundrel's sounds, made from scratch in code: nothing is downloaded, and nothing needs a licence. Pure: every
// recipe turns a sample rate and a seed into samples (a Float32Array), so the tests can measure them under node.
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

class Track {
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

const swell = (peak, sharp = 2) => (k) => (k < peak ? (k / peak) ** sharp : ((1 - k) / (1 - peak)) ** 1.5);
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
const D4 = 62;

// A knock against you: a falling thump, a knock where phones can play it, and a slap of noise.
const thump = (t, { at = 0, low, end, body, knock, slap, len = body }) => t
  .tone(at, { f0: low, f1: end, glide: len * 1.2, decay: body, gain: 0.62 })
  .tone(at, { f0: knock, f1: knock * 0.62, glide: 0.05, decay: 0.02 + body * 0.35, gain: 1, wave: "triangle" })
  .tone(at, { f0: knock * 1.83, f1: knock * 1.2, glide: 0.03, decay: 0.012 + body * 0.16, gain: 0.6, wave: "triangle" })
  .crack(at, { freq: slap, decay: 0.012 + body * 0.12, gain: 1.3 });

const STEEL = [[1710, 0.5, 0.07], [2730, 0.42, 0.05], [3790, 0.24, 0.032], [4790, 0.2, 0.03]];
const GREAT = [[690, 0.5, 0.2], [1130, 0.42, 0.16], [1870, 0.34, 0.12], [2650, 0.22, 0.08], [3820, 0.14, 0.05]];
// over: the bell's own overtone, in semitones. A minor third (and an octave) as real bells have it, but a major one
// where the chord is major, or the bell would ring against its own harmony.
const bell = (t, at, note, gain, decay, over = 15) => t
  .tone(at, { f0: midi(note), decay, gain, attack: 0.002 })
  .tone(at, { f0: midi(note) * 2, decay: decay * 0.6, gain: gain * 0.4 })
  .tone(at, { f0: midi(note + over), decay: decay * 0.35, gain: gain * 0.22 })
  .tone(at, { f0: midi(note) * 5.43, decay: decay * 0.08, gain: gain * 0.2 });

// [seconds, recipe]. Peaks set the mix: a tap is a whisper, a boss's blow is the loudest thing in the game.
const RECIPES = {
  // --- the opening screen: a chain hauls the gate up and it knocks home, and the cat has a word ---
  gate: [0.85, (t) => {
    for (let i = 0; i < 6; i++) t.metal(0.004 + i * 0.036, [[780, 0.5, 0.02], [1320, 0.4, 0.016], [2210, 0.25, 0.01]], { gain: 0.6, stray: 0.06, pitch: 0.9 + i * 0.05 }).crack(0.004 + i * 0.036, { freq: 2300, decay: 0.004, gain: 0.7 });
    t.air(0.02, 0.3, { from: 260, to: 1300, end: 700, turn: 0.85, q: 1.5, gain: 0.5, shape: swell(0.85, 2) });
    thump(t, { at: 0.26, low: 170, end: 52, body: 0.08, knock: 460, slap: 1100 });
    return bell(bell(t, 0.27, D4, 0.34, 0.16), 0.27, D4 + 7, 0.26, 0.14).done(0.6, 1.5);
  }],
  mew: [0.34, (t) => t.tone(0.002, { f0: 640, f1: 1020, glide: 0.09, decay: 0.05, gain: 0.7, wave: "triangle", attack: 0.03 }).tone(0.09, { f0: 1010, f1: 700, glide: 0.2, decay: 0.045, gain: 0.8, wave: "triangle", attack: 0.02 }).done(0.2)],
  // --- cards and buttons ---
  tap: [0.05, (t) => t.crack(0, { freq: 2800, decay: 0.004, gain: 2.4 }).tone(0, { f0: 620, f1: 380, glide: 0.02, decay: 0.012, gain: 0.6, wave: "triangle" }).done(0.24)],
  deal: [0.09, (t) => t.air(0, 0.075, { from: 1500, to: 4200, end: 2600, turn: 0.7, q: 1.1, shape: swell(0.72, 1.6) }).tone(0.052, { f0: 420, f1: 260, glide: 0.02, decay: 0.009, gain: 0.35, wave: "triangle" }).done(0.17)],
  switch: [0.12, (t) => t.tone(0, { f0: midi(74), decay: 0.02, gain: 0.7, wave: "triangle" }).tone(0.045, { f0: midi(81), decay: 0.03, gain: 0.7, wave: "triangle" }).done(0.26)],
  // --- the skeletons' weapons through the air, each ending as its blow lands ---
  swing_dagger: [0.1, (t) => t.air(0, 0.1, { from: 1100, to: 3600, end: 2600, q: 3.2, shape: swell(0.7) }).done(0.26)],
  swing_sword: [0.13, (t) => t.air(0, 0.13, { from: 650, to: 2500, end: 1500, q: 3.2, shape: swell(0.72) }).done(0.3)],
  swing_soldier: [0.15, (t) => t.air(0, 0.15, { from: 450, to: 1800, end: 900, q: 3, shape: swell(0.75) }).done(0.36)],
  swing_spear: [0.13, (t) => t.air(0, 0.13, { from: 800, to: 3600, end: 4400, turn: 0.85, q: 3.4, shape: (k) => k ** 2.4 * Math.min(1, (1 - k) * 14) }).done(0.36)],
  swing_greatsword: [0.24, (t) => t.air(0, 0.24, { from: 240, to: 1500, end: 420, turn: 0.75, q: 1.8, shape: swell(0.8, 2.2) })
    .air(0, 0.24, { from: 700, to: 3000, end: 1400, turn: 0.75, q: 2.4, gain: 0.5, shape: swell(0.8, 3) }).done(0.55)],
  // --- blows that hurt you, by how much ---
  hit_light: [0.16, (t) => thump(t, { low: 260, end: 110, body: 0.035, knock: 760, slap: 2600 }).done(0.58, 1.5)],
  hit_mid: [0.24, (t) => thump(t, { low: 210, end: 72, body: 0.055, knock: 640, slap: 2000 }).crack(0.004, { freq: 700, decay: 0.03, gain: 0.8 }).done(0.66, 1.7)],
  hit_heavy: [0.36, (t) => thump(t, { low: 180, end: 48, body: 0.085, knock: 620, slap: 1500 }).crack(0.003, { freq: 900, decay: 0.055, gain: 1.7 }).done(0.8, 2.2)],
  hit_boss: [0.8, (t) => thump(t, { low: 160, end: 44, body: 0.13, knock: 500, slap: 1300 }).crack(0.003, { freq: 420, decay: 0.12, gain: 1.2 })
    .metal(0, GREAT, { gain: 0.6, pitch: 0.8 }).done(0.92, 2.2)],
  block: [0.6, (t) => t.crack(0, { freq: 4200, decay: 0.006, gain: 1 }).metal(0, [[620, 0.4, 0.14], [1010, 0.5, 0.17], [1570, 0.42, 0.13], [2230, 0.36, 0.1], [3170, 0.25, 0.07], [4310, 0.16, 0.05]], { gain: 0.7 }).done(0.46, 1.2)],
  // --- your own strikes ---
  cut_fist: [0.2, (t) => thump(t, { low: 300, end: 140, body: 0.03, knock: 980, slap: 2800 }).bone(0.004, 1150, 0.9).done(0.52, 1.6)],
  cut_dagger: [0.2, (t) => t.crack(0, { freq: 5200, decay: 0.012, gain: 0.9 }).metal(0, STEEL, { gain: 0.4, pitch: 1.2, stray: 0.025 }).bone(0.006, 980, 0.6).done(0.5, 1.4)],
  cut_sword: [0.3, (t) => t.crack(0, { freq: 4300, decay: 0.02, gain: 1 }).metal(0, STEEL, { gain: 0.55, stray: 0.025 }).bone(0.008, 820, 0.8).done(0.58, 1.5)],
  cut_spear: [0.26, (t) => t.crack(0, { freq: 2600, decay: 0.014, gain: 1.6 }).tone(0, { f0: 980, f1: 560, glide: 0.04, decay: 0.034, gain: 0.9, wave: "triangle" }).metal(0.002, STEEL, { gain: 0.35, pitch: 0.86 }).done(0.6, 1.6)],
  cut_greatsword: [0.6, (t) => t.crack(0, { freq: 2600, decay: 0.03, gain: 1.1 }).tone(0, { f0: 260, f1: 80, glide: 0.06, decay: 0.05, gain: 0.8 }).metal(0, GREAT, { gain: 0.5 }).bone(0.01, 640, 0.9).done(0.68, 1.7)],
  // A heap of bones coming down: knocks that crowd together and thin out, then the skull.
  bones: [0.42, (t) => {
    for (let i = 0; i < 9; i++) t.bone(0.012 + 0.24 * (i / 9) ** 1.25 + t.random() * 0.016, 640 + t.random() * 1100, 0.32 + 0.5 * (1 - i / 9) * (0.6 + t.random() * 0.4));
    return t.bone(0.285, 430, 0.75).bone(0.335, 520, 0.3).done(0.4);
  }],
  // --- potions, weapons, fleeing ---
  potion: [0.62, (t) => {
    [[0, 300, 520], [0.055, 360, 640], [0.11, 430, 800]].forEach(([at, f0, f1]) => t.tone(at, { f0, f1, glide: 0.05, decay: 0.022, gain: 0.8, attack: 0.004 }));
    return [D4 + 15, D4 + 19, D4 + 24].reduce((s, n, i) => s.tone(0.15 + i * 0.04, { f0: midi(n), decay: 0.12, gain: 0.42, wave: "triangle", attack: 0.003 }), t).done(0.42);
  }],
  fizzle: [0.3, (t) => t.tone(0, { f0: 640, f1: 330, glide: 0.12, decay: 0.035, gain: 0.6, attack: 0.004 }).air(0.02, 0.26, { from: 4200, to: 2000, q: 1, gain: 0.7, shape: (k) => (1 - k) ** 2 }).done(0.24)],
  equip: [0.6, (t) => t.air(0, 0.07, { from: 2200, to: 4900, q: 3, gain: 0.7, shape: swell(0.8) }).metal(0.05, [[1397, 0.34, 0.17], [2349, 0.42, 0.2], [3390, 0.22, 0.13], [4560, 0.14, 0.08], [5920, 0.06, 0.05]], { gain: 0.6, attack: 0.004 }).crack(0.05, { freq: 4600, decay: 0.006, gain: 0.5 }).done(0.42)],
  drop: [0.22, (t) => t.metal(0, [[410, 0.5, 0.05], [930, 0.4, 0.035], [1480, 0.3, 0.025]], { gain: 0.8 }).crack(0, { freq: 1500, decay: 0.008, gain: 0.7 }).done(0.24, 1.3)],
  flee: [0.42, (t) => { [0, 0.085, 0.17].forEach((at, i) => t.tone(at, { f0: 210, f1: 110, glide: 0.03, decay: 0.022, gain: 0.4 - i * 0.14 }).tone(at, { f0: 560, f1: 420, glide: 0.02, decay: 0.012, gain: 1.1 - i * 0.24, wave: "triangle" }).crack(at, { freq: 1500, decay: 0.014, gain: 1.8 - i * 0.4 }));
    return t.air(0.04, 0.36, { from: 2400, to: 500, q: 1.2, gain: 0.45, shape: swell(0.25, 1) }).done(0.44, 1.5); }],
  // --- moments: all in D minor, the dungeon's key ---
  arm: [0.5, (t) => t.tone(0, { f0: midi(D4 - 12), decay: 0.11, gain: 0.7, wave: "triangle", attack: 0.008 }).tone(0, { f0: midi(D4 - 11), decay: 0.11, gain: 0.6, wave: "triangle", attack: 0.008 }).tone(0, { f0: midi(D4 + 12), decay: 0.1, gain: 0.5, wave: "triangle", attack: 0.006 }).tone(0, { f0: midi(D4 + 18), decay: 0.08, gain: 0.42, wave: "triangle", attack: 0.006 }).done(0.4, 1.6)],
  room: [1.0, (t) => bell(bell(t, 0, D4 + 12, 0.7, 0.2), 0.09, D4 + 19, 0.6, 0.26).done(0.24)],
  // The last skeleton falls and D minor opens into D major.
  win: [2.4, (t) => [[0, 0], [0.11, 3], [0.22, 7], [0.36, 12], [0.36, 16], [0.36, 19], [0.52, 24]].reduce((s, [at, n]) => bell(s.tone(at, { f0: midi(D4 + n), decay: at < 0.3 ? 0.09 : 0.42, gain: 0.4, wave: "triangle", attack: 0.004 }), at, D4 + n, 0.42, at < 0.3 ? 0.12 : 0.5, { 3: 16, 12: 16, 19: 17, 24: 16 }[n] ?? 15), t).done(0.5, 1.1)],
  // The old lament bass: D, C, B flat, A. It stops on the dominant, with nothing to resolve it.
  lose: [2.6, (t) => [[0, 0], [0.24, -2], [0.48, -4], [0.78, -5]].reduce((s, [at, n], i) => s.tone(at, { f0: midi(D4 + n), decay: i === 3 ? 0.42 : 0.15, gain: 0.4, wave: "triangle", attack: 0.008 }).tone(at, { f0: midi(D4 + n + 12), decay: i === 3 ? 0.4 : 0.16, gain: 0.62, wave: "triangle", attack: 0.008 }), bell(bell(bell(t, 0.78, D4 - 17, 0.36, 0.55, 16), 0.78, D4 + 7, 0.34, 0.5, 16), 0.78, D4 + 11, 0.2, 0.45)).done(0.72, 1.6)]
};

export const SOUND_NAMES = Object.keys(RECIPES);
export function renderSound(name, sampleRate = 32000, seed = 1) {
  const [seconds, recipe] = RECIPES[name];
  return recipe(new Track(sampleRate, seconds, seed));
}
