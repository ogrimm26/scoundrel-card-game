// The instruments of the soundtrack, made in code like every other sound (src/sounds/track.js). Each is recorded at a few pitches, and the
// player bends the nearest to the note that is written (music.js). Pure.
//
// { s, notes, make, hold, let }: how many seconds of it, at which notes, and the recipe for one. hold: [from, to] in seconds, goes round there
// for as long as the note is held; without it a note rings and dies by itself. let: the seconds it takes to end once it is let go (0: it
// rings on). gain: evens the instruments out, so that 1 is as loud in every voice.
import { Track, midi } from "../sounds/track.js";

const TAU = Math.PI * 2;
const SINE = Float32Array.from({ length: 2049 }, (_, i) => Math.sin(TAU * i / 2048));   // looked up, as the held tones need millions of them

// A plucked string (Karplus and Strong): a burst of noise goes round a loop as long as one wave, and gets duller each time.
function string(t, note, { ring, soft, at = 0, gain = 1, pick = 0.18 }) {
  const { sr, out } = t, hz = midi(note), wave = sr / hz - 0.5, n = Math.floor(wave), part = wave - n, line = new Float32Array(n + 1);
  let dull = 0;
  for (let i = 0; i <= n; i++) line[i] = (dull += soft * (t.noise() - dull));
  const nip = Math.max(1, Math.floor(n * pick)), first = line.slice();
  for (let i = 0; i <= n; i++) line[i] = first[i] - 0.9 * first[(i + nip) % (n + 1)];   // plucked near its end, not in the middle
  let mean = 0;
  for (const v of line) mean += v / (n + 1);
  const keep = Math.exp(-6.9 / (ring * hz)), start = Math.floor(at * sr);
  let was = 0;
  for (let i = start, p = 0; i < out.length; i++) {
    const q = p + 1 > n ? 0 : p + 1, v = line[p] * (1 - part) + line[q] * part;
    out[i] += gain * (line[p] - mean) * Math.min(1, (i - start) / 24);
    line[p] = keep * 0.5 * (v + was) + mean * (1 - keep);
    was = v;
    p = q;
  }
  return t;
}
// Held tones: partials with a slow vibrato over them all. hold: the stretch that goes round. Every wave and every waver is bent by a hair to
// fit it a whole number of times, so the end meets the start exactly and no seam can be heard.
function held(t, note, { hold, partials, rise, shake = 0, speed = 5, late = 0.3, voices = [[0, 1]] }) {
  const { sr, out } = t, hz = midi(note), span = hold[1] - hold[0], fit = (f) => Math.round(f * span) / span;
  for (const [cents, loud] of voices) for (const [k, g] of partials.filter(([, g]) => g > 0.004)) {
    const f = fit(hz * 2 ** (cents / 1200)) * k;
    if (f > sr / 2.4) continue;
    let phase = t.random();
    const off = t.random() * TAU, pace = fit(speed * (0.94 + 0.12 * t.random()));
    for (let i = 0, bend = 1; i < out.length; i++) {
      const at = i / sr;
      if (i % 32 === 0) bend = 1 + shake * Math.min(1, at / late) * Math.sin(TAU * pace * at + off);
      phase += f * bend / sr;
      phase -= Math.floor(phase);
      out[i] += loud * g * (at < rise ? at / rise : 1) * SINE[(phase * 2048) | 0];
    }
  }
  return t;
}
const breath = (t, hz, gain, len, to = hz) => t.air(0, len, { from: hz, to, q: 2.2, gain, shape: (k) => Math.min(1, k * 12) * (1 - k) });
const formant = (f, [centre, width]) => Math.exp(-(((f - centre) / width) ** 2));

export const INSTRUMENTS = {
  // A music box: a steel tooth, which rings pure, with one high clink as it is let go.
  box: { s: 2, notes: [69, 78, 87], let: 0, gain: 0.62, make: (t, n) => {
    const f = midi(n);
    return t.tone(0, { f0: f, decay: 0.62, attack: 0.0015 }).tone(0, { f0: f * 2.003, decay: 0.3, gain: 0.2 }).tone(0, { f0: f * 3.98, decay: 0.09, gain: 0.12 })
      .tone(0, { f0: Math.min(f * 6.27, 7600), decay: 0.02, gain: 0.22 }).crack(0, { freq: 2600, decay: 0.003, gain: 0.25 }).done(0.8);
  } },
  harp: { s: 2, notes: [47, 55, 63, 71], let: 0, gain: 0.95, make: (t, n) => string(t, n, { ring: 2.2 - (n - 45) * 0.022, soft: 0.34, pick: 0.32 }).tone(0, { f0: midi(n), decay: 0.3, gain: 0.35, wave: "triangle" }).done(0.8) },
  // Two strings to each key, the second an octave up and a hair late.
  harpsichord: { s: 1.5, notes: [50, 58, 66, 74], let: 0.07, gain: 0.7, make: (t, n) => string(string(t, n, { ring: 1.7, soft: 0.8, pick: 0.09 }), n + 12, { ring: 1.1, soft: 0.6, at: 0.004, gain: 0.4, pick: 0.12 }).crack(0, { freq: 2200, decay: 0.004, gain: 0.3 }).done(0.75) },
  bass: { s: 1.5, notes: [35, 43], let: 0.12, gain: 1, make: (t, n) => string(t, n, { ring: 1.5, soft: 0.22, pick: 0.25, gain: 0.8 }).tone(0, { f0: midi(n), decay: 0.4, gain: 0.7, wave: "triangle", attack: 0.004 }).tone(0, { f0: midi(n) * 2, decay: 0.25, gain: 0.35, wave: "triangle", attack: 0.004 }).done(0.85, 1.3) },
  // The great organ, which has the tune: principals at the octave, the fifth above it and the two octaves over that, all drawn at once.
  pipes: { s: 1.3, notes: [57, 65, 73, 81], hold: [0.25, 1.25], let: 0.16, gain: 0.5, make: (t, n, hold) => {
    held(t, n, { hold, partials: [[1, 1], [2, 0.72], [3, 0.42], [4, 0.36], [5, 0.12], [6, 0.2], [8, 0.16], [10, 0.05], [12, 0.06]], rise: 0.03, voices: [[-3, 0.6], [2, 0.6]] });
    return breath(t, midi(n) * 3, 0.4, 0.07);
  } },
  // Small wooden pipes, stopped: hardly more than their first and third partial, and a puff of air before they speak.
  organ: { s: 1.1, notes: [53, 62, 71, 80], hold: [0.25, 1.05], let: 0.14, gain: 0.5, make: (t, n, hold) => {
    held(t, n, { hold, partials: [[1, 1], [2, 0.16], [3, 0.24], [4, 0.05], [5, 0.06]], rise: 0.045, voices: [[-2, 0.6], [3, 0.6]] });
    return breath(t, midi(n) * 3, 0.5, 0.09);
  } },
  // Nobody is singing down there. Two women and a man, on "oo".
  choir: { s: 2, notes: [53, 61, 69], hold: [0.6, 1.95], let: 0.5, gain: 0.6, make: (t, n, hold) => {
    const f = midi(n), partials = Array.from({ length: 12 }, (_, i) => [i + 1, (1 / (i + 1)) * (0.12 + formant(f * (i + 1), [420, 210]) + 0.5 * formant(f * (i + 1), [860, 260]) + 0.1 * formant(f * (i + 1), [2500, 500]))]);
    held(t, n, { hold, partials, rise: 0.22, shake: 0.0045, speed: 4.6, voices: [[-7, 0.3], [0, 0.8], [6, 0.35]] });
    return breath(t, 900, 0.12, 0.55);
  } },
  // Old viols, bowed softly.
  viols: { s: 2, notes: [46, 55, 64], hold: [0.5, 1.95], let: 0.28, gain: 0.55, make: (t, n, hold) => {
    const f = midi(n), partials = Array.from({ length: 14 }, (_, i) => [i + 1, (1 / (i + 1)) * (0.35 + formant(f * (i + 1), [300, 160]) + 0.6 * formant(f * (i + 1), [700, 260]) + 0.25 * formant(f * (i + 1), [1500, 500]))]);
    return held(t, n, { hold, partials, rise: 0.13, shake: 0.0035, speed: 5.4, voices: [[-6, 0.8], [5, 0.4]] });
  } },
  // An ocarina of bone: nearly one pure tone, with breath in it.
  ocarina: { s: 1.6, notes: [65, 74, 83], hold: [0.55, 1.55], let: 0.1, gain: 0.6, make: (t, n, hold) => {
    held(t, n, { hold, partials: [[1, 1], [2, 0.07], [3, 0.09]], rise: 0.035, shake: 0.006, speed: 5.1, late: 0.5 });
    return breath(t, midi(n) * 2, 0.35, 0.1);
  } },
  // A xylophone made of ribs.
  bones: { s: 0.6, notes: [60, 72, 84], let: 0, gain: 0.8, make: (t, n) => {
    const f = midi(n);
    return t.tone(0, { f0: f, decay: 0.1, wave: "triangle" }).tone(0, { f0: f * 3.93, decay: 0.022, gain: 0.4 }).tone(0, { f0: Math.min(7000, f * 9.2), decay: 0.006, gain: 0.25 }).crack(0, { freq: 1700, decay: 0.004, gain: 0.45 }).done(0.8);
  } },
  bell: { s: 3.2, notes: [55], let: 0, gain: 0.7, make: (t, n) => {
    const f = midi(n);
    return t.metal(0, [[f, 1, 0.9], [f * 2, 0.6, 0.6], [f * 2.4, 0.4, 0.45], [f * 3, 0.25, 0.3], [f * 4.07, 0.22, 0.2], [f * 5.4, 0.12, 0.08], [f * 0.5, 0.35, 1.1]], { attack: 0.002, stray: 0.001 }).crack(0, { freq: 1400, decay: 0.004, gain: 0.3 }).done(0.8);
  } },
  // Drums and small things to shake, each on a note of its own: c2 a cellar door, d2 a skin drum, e2 a skull, f2 two bones, g2 a chain, a2 a breath of sand.
  drums: { s: 0.6, notes: [36, 38, 40, 41, 43, 45], let: 0, gain: 0.9, make: (t, n) => ({
    36: () => t.tone(0, { f0: 120, f1: 62, glide: 0.06, decay: 0.12, gain: 0.8, attack: 0.002 }).tone(0, { f0: 330, f1: 210, glide: 0.05, decay: 0.04, wave: "triangle" }).crack(0, { freq: 700, decay: 0.01, gain: 0.8 }).done(0.9),
    38: () => t.tone(0, { f0: 260, f1: 180, glide: 0.05, decay: 0.09, wave: "triangle", attack: 0.002 }).tone(0, { f0: 410, f1: 330, glide: 0.05, decay: 0.04, gain: 0.5 }).crack(0, { freq: 900, decay: 0.012, gain: 0.7 }).done(0.75),
    40: () => t.bone(0, 520, 1).tone(0, { f0: 390, decay: 0.03, gain: 0.7, wave: "triangle" }).done(0.6),
    41: () => t.bone(0, 1040, 1).bone(0.012, 880, 0.4).done(0.45),
    43: () => { for (let i = 0; i < 6; i++) t.metal(i * 0.017 + t.random() * 0.008, [[2300 + 900 * t.random(), 0.5, 0.03], [3900 + 700 * t.random(), 0.3, 0.02]], { gain: 0.8 - i * 0.1 }); return t.done(0.3); },
    45: () => t.air(0, 0.11, { from: 1900, to: 2600, end: 2100, q: 1.1, shape: (k) => (k < 0.3 ? k / 0.3 : (1 - k) / 0.7) ** 1.5 }).done(0.3)
  })[n]() }
};
export const exact = (name) => name === "drums";   // these are not bent to another note

// One note of an instrument, as samples: soft at the top like everything here, and as loud as the others.
export function renderNote(name, note, sampleRate = 24000) {
  const { s, make, hold } = INSTRUMENTS[name], t = new Track(sampleRate, s, note * 7 + name.length), made = make(t, note, hold);
  if (!hold) return made;
  const out = t.done(0.8, 0.9), n = Math.floor(0.012 * sampleRate), end = Math.round(hold[1] * sampleRate);
  return out.subarray(0, Math.min(end, out.length - n));   // done() has faded the very end, which is never reached
}
// The recording nearest to a note, and how much faster it must run to give it.
export function recordingOf(name, note) {
  const { notes } = INSTRUMENTS[name], from = notes.reduce((best, n) => (Math.abs(n - note) < Math.abs(best - note) ? n : best));
  return { from, rate: exact(name) ? 1 : 2 ** ((note - from) / 12) };
}
