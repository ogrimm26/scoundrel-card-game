// The dungeon around it all: the air of every place and what stirs in it, the gate, the way down, a room put behind you, and how a
// run ends. All in D minor, the dungeon's key; only getting out alive is in major.
import { D4, midi, swell, thump } from "./track.js";

const TAU = Math.PI * 2;
const pick = (t, list) => list[Math.floor(t.random() * list.length)];

// ---- the workbench for long, soft sounds ----
// A line that wanders between 0 and 1, "rate" new points a second.
function wander(t, rate, seconds) {
  const points = Array.from({ length: Math.ceil(seconds * rate) + 2 }, () => t.random());
  return (at) => { const x = at * rate, i = Math.floor(x), k = x - i; return points[i] + (points[i + 1] - points[i]) * k * k * (3 - 2 * k); };
}
// Runs fn(a, b, seconds) over a stretch of the track, 32 samples at a time. What moves slowly is asked for once in each, and the samples
// between are a bare loop: these sounds are seconds long, and a phone has to make them while the game runs.
const STEP = 32;
function steps(t, at, len, fn) {
  const from = Math.floor(at * t.sr), to = Math.min(t.out.length, from + Math.floor(len * t.sr));
  for (let a = from; a < to; a += STEP) fn(a, Math.min(to, a + STEP), (a - from) / t.sr);
  return t;
}
// Air: noise through a band that goes where hz(at) says, as loud as loud(at) says.
function wind(t, at, len, { hz, loud, q = 1.4 }) {
  const { out, sr } = t, damp = 1 / q;
  let low = 0, band = 0, g = 0, s = Math.floor(t.random() * 2 ** 31);
  return steps(t, at, len, (a, b, now) => {
    const w = 2 * Math.sin(Math.PI * Math.min(hz(now), sr / 6.5) / sr), up = (loud(now) - g) / STEP;
    for (let i = a; i < b; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) | 0;
      g += up;
      low += w * band;
      band += w * (s / 2147483648 - low - band * damp);
      out[i] += g * band;
    }
  });
}
// Voices singing "ooh", or the pipes of an organ: one wave drawn once from its overtones and read at the pitch of each note, two
// readers a hair apart to a voice, the second softer, or they would cancel out in turns. Far cheaper than as many sines, so a whole choir can hold a chord.
const waves = new Map();
function waveOf(overtones) {
  const key = overtones.join();
  if (!waves.has(key)) waves.set(key, Float32Array.from({ length: 1024 }, (_, i) => overtones.reduce((v, g, h) => v + g * Math.sin(TAU * (h + 1) * i / 1024), 0)));
  return waves.get(key);
}
const OOH = [1, 0.42, 0.2, 0.05, 0.03], PIPE = [1, 0.62, 0.4, 0.28, 0.14, 0.1, 0.05];
function choir(t, at, len, notes, { overtones = OOH, gain = 1, rise = 0.3, fall = 0.5, wide = 0.0022, shake = 0.004 }) {
  const wave = waveOf(overtones), { out, sr } = t;
  for (const [i, note] of notes.entries()) for (const side of wide ? [-1, 1] : [0]) {
    const step = midi(note) * (1 + side * wide) * 1024 / sr, beat = TAU * (4.6 + i * 0.37 + side * 0.2);
    let phase = t.random() * 1024, g = 0;
    steps(t, at, len, (a, b, now) => {
      const by = step * (1 + shake * Math.sin(beat * now + i) * Math.min(1, now / 0.5));
      const up = (gain * [1.3, 1.45, 0.6][side + 1] * Math.min(1, now / rise, (len - now) / fall) - g) / STEP;
      for (let k = a; k < b; k++) {
        g += up;
        phase += by;
        if (phase >= 1024) phase -= 1024;
        out[k] += g * wave[phase | 0];
      }
    });
  }
  return t;
}
// One pure tone dying away, worked out from its last two samples instead of a sine for each: the songs have hundreds of them.
function ring(t, at, hz, gain, decay, attack = 0.002) {
  const { out, sr } = t, from = Math.floor(at * sr), n = Math.min(out.length - from, Math.floor((attack + decay * 6) * sr)), soft = attack * sr;
  const w = TAU * hz / sr, fall = Math.exp(-1 / (decay * sr)), a = 2 * fall * Math.cos(w), b = fall * fall;
  let y = 0, was = -gain * Math.sin(w) / fall;
  for (let i = 0; i < n; i++) {
    out[from + i] += i < soft ? y * i / soft : y;
    const next = a * y - b * was;
    was = y;
    y = next;
  }
  return t;
}
// A bell as track.js has it: over is its own overtone, a major third (16) where the chord is major.
const chime = (t, at, note, gain, decay, over = 15) => [[0, 1, 1], [12, 0.4, 0.6], [over, 0.22, 0.35], [29.3, 0.2, 0.08]].reduce((s, [n, g, d]) => ring(s, at, midi(note + n), gain * g, decay * d), t);
// A plucked string, for music boxes and basses.
const pluck = (t, at, note, gain, decay = 0.2) => ring(ring(ring(t, at, midi(note), gain, decay, 0.003), at, midi(note) * 3.01, gain * 0.2, decay * 0.4), at, midi(note) * 5, gain * 0.05, decay * 0.25);
// A drum the size of a cellar door.
const drum = (t, at, note, gain) => t.tone(at, { f0: midi(note) * 1.5, f1: midi(note), glide: 0.05, decay: 0.16, gain: gain * 0.8, attack: 0.003 })
  .tone(at, { f0: 430, f1: 250, glide: 0.05, decay: 0.045, gain, wave: "triangle" }).crack(at, { freq: 900, decay: 0.02, gain });
const grain = (t, at, gain, freq = 1100 + t.random() * 1300) => t.crack(at, { freq, decay: 0.0015 + t.random() * 0.003, gain, q: 1.6 });

// A background goes round for ever: it is made OVER seconds too long, and what is too much is laid over its start, the one rising as the
// other falls. Each comes out equally loud; air.js says how much of it is heard.
const OVER = 0.6, LOOP_LEVEL = 0.07, PEAK = 0.2;
function round({ out, sr }) {
  const over = Math.floor(OVER * sr), n = out.length - over, loop = out.subarray(0, n);
  for (let i = 0; i < over; i++) { const k = i / over; loop[i] = loop[i] * Math.sqrt(k) + out[n + i] * Math.sqrt(1 - k); }
  // Nothing under 150 Hz, where it would only rumble, and little above 2 kHz, where it would hiss.
  const thin = 1 - Math.exp(-TAU * 150 / sr), soft = 1 - Math.exp(-TAU * 2000 / sr);
  let low = 0, dull = 0, sum = 0;
  for (let lap = 0; lap < 2; lap++) {   // the first lap only brings the filters to where the loop's end leaves them
    if (!lap) { for (let i = Math.max(0, n - sr / 10); i < n; i++) { low += thin * (loop[i] - low); dull += soft * (loop[i] - low - dull); } continue; }
    for (let i = 0; i < n; i++) { low += thin * (loop[i] - low); dull += soft * (loop[i] - low - dull); loop[i] = dull; sum += dull * dull; }
  }
  const k = LOOP_LEVEL / Math.sqrt(sum / n);
  return loop.map((v) => PEAK * Math.tanh(v * k / PEAK));   // no single crackle may stand out, or it would be known when it comes round
}
// A fire: it flutters, and it crackles, softly and all the time, so that no crackle stands out.
function fire(t, len, { hz, flutter, crackles }) {
  const lick = wander(t, flutter, len), slow = wander(t, 1.3, len);
  wind(t, 0, len, { hz: (s) => hz * (0.8 + 0.5 * lick(s)), loud: (s) => 0.45 + 0.6 * lick(s) ** 2 + 0.15 * slow(s), q: 0.9 });
  for (let i = 0; i < crackles * len; i++) grain(t, (i + t.random()) / crackles, 0.6 + 0.5 * t.random(), 800 + t.random() * 1200);
  return t;
}

// The tunes of the two songs at the end, as [when, note, how long]: won in beats, lost in seconds, as it keeps slowing down.
const WIN_BEAT = 0.143;
export const TUNES = {
  win: [[0, 78], [1, 74], [2, 83, 3], [5, 81], [6, 78], [7, 76], [8, 76], [9, 73], [10, 81], [11, 83], [12, 85, 2], [14, 86, 9]],
  lose: [[0, 77], [0.17, 74], [0.34, 82, 2], [0.74, 81], [0.97, 77], [1.22, 76, 2], [1.62, 73, 2], [2.1, 74, 2]]
};

export const SOUNDS = {
  // ---- the air of each place ----
  // layers: the same loop, at these speeds and these places from left to right. sway, drift: [times a second, how much].
  night: { s: 7.4, loop: true, layers: [{ rate: 0.74, x: -0.4, sway: [[0.071, 0.34], [0.117, 0.26]], drift: [0.037, 0.03] }, { rate: 1.19, x: 0.4, gain: 0.7, sway: [[0.053, 0.42], [0.139, 0.3]], drift: [0.029, 0.03] }], make: (t) => {
    const a = wander(t, 1.1, 7.4), b = wander(t, 0.9, 7.4), c = wander(t, 2.3, 7.4);
    wind(t, 0, 7.4, { hz: (s) => 330 + 130 * a(s), loud: (s) => 0.8 + 0.25 * c(s), q: 1.1 });
    return round(wind(t, 0, 7.4, { hz: (s) => 560 + 170 * b(s), loud: () => 0.34, q: 9 }));   // and what it finds to whistle on
  } },
  torches: { s: 7.4, loop: true, layers: [{ x: -0.45, sway: [[0.09, 0.16], [0.151, 0.12]], drift: [0.037, 0.03] }, { rate: 0.83, x: 0.45, sway: [[0.067, 0.2], [0.127, 0.14]], drift: [0.029, 0.03] }], make: (t) => {
    const a = wander(t, 0.8, 7.4);
    fire(t, 7.4, { hz: 380, flutter: 9, crackles: 11 });
    return round(wind(t, 0, 7.4, { hz: (s) => 430 + 110 * a(s), loud: () => 0.2, q: 9 }));   // the draught between the bars
  } },
  candles: { s: 6.6, loop: true, layers: [{ x: -0.3, sway: [[0.083, 0.2], [0.133, 0.14]], drift: [0.037, 0.03] }, { rate: 0.79, x: 0.3, sway: [[0.061, 0.24], [0.149, 0.12]], drift: [0.029, 0.03] }], make: (t) => {
    const a = wander(t, 14, 6.6), b = wander(t, 1.7, 6.6);
    wind(t, 0, 6.6, { hz: () => 260, loud: () => 0.8, q: 0.8 });
    return round(wind(t, 0, 6.6, { hz: (s) => 430 + 200 * a(s), loud: (s) => 0.5 * a(s) * (0.4 + b(s)), q: 1.4 }));
  } },
  water: { s: 6.8, loop: true, layers: [{ x: -0.5, sway: [[0.077, 0.24], [0.131, 0.16]], drift: [0.037, 0.03] }, { rate: 0.81, x: 0.5, sway: [[0.059, 0.28], [0.109, 0.16]], drift: [0.029, 0.03] }], make: (t) => {
    const a = wander(t, 1.4, 6.8);
    wind(t, 0, 6.8, { hz: (s) => 280 + 120 * a(s), loud: (s) => 0.45 + 0.2 * a(s), q: 1 });
    // Running water is nothing but bubbles: small round tones, each rising a little as it closes.
    for (let i = 0; i < 110; i++) { const f = 380 * 2 ** (t.random() * 1.7), at = (i + t.random()) * 0.061; t.tone(at, { f0: f, f1: f * (1.08 + t.random() * 0.2), glide: 0.03, decay: 0.007 + 4 / f, gain: 0.16 + 0.2 * t.random(), attack: 0.004 }); }
    return round(t);
  } },
  hum: { s: 6.2, loop: true, layers: [{ x: -0.35, sway: [[0.073, 0.26], [0.121, 0.2]], drift: [0.037, 0.002] }, { rate: 0.9983, x: 0.35, sway: [[0.057, 0.3], [0.103, 0.2]], drift: [0.029, 0.002] }], make: (t) => {
    choir(t, 0, 6.2, [D4, D4 + 7], { gain: 0.3, rise: 0.01, fall: 0.01, wide: 0.0013, shake: 0.003 });
    choir(t, 0, 6.2, [D4 - 12], { gain: 0.16, rise: 0.01, fall: 0.01, wide: 0.0016, shake: 0.002 });
    return round(wind(t, 0, 6.2, { hz: () => 440, loud: () => 0.55, q: 1 }));   // their breath
  } },
  braziers: { s: 7.4, loop: true, layers: [{ x: -0.4, sway: [[0.081, 0.14], [0.141, 0.12]], drift: [0.037, 0.03] }, { rate: 0.56, gain: 1.2, x: 0.15, sway: [[0.163, 0.5], [0.047, 0.3]], drift: [0.029, 0.03] }], make: (t) =>   // the slow one is what breathes there
    round(fire(t, 7.4, { hz: 460, flutter: 7, crackles: 14 })) }
};

// ---- what stirs in it, now and then: all of it far off, so most of what is heard is the hall ----
// A hoot: a round, breathy note that swells and sinks a little.
const hoot = (t, at, len, note, gain) => choir(t, at, len, [note], { overtones: [1, 0.12, 0.05], gain, rise: len * 0.3, fall: len * 0.55, wide: 0.0008, shake: 0.006 });
const RUST = [[610, 0.5, 0.05], [1130, 0.42, 0.045], [1730, 0.26, 0.03], [2560, 0.12, 0.02]];
const link = (t, at, gain, pitch = 0.8 + t.random() * 0.5) => RUST.reduce((s, [f, g, d]) => ring(s, at, f * pitch * (1 + t.noise() * 0.03), gain * g, d, 0.001), t).crack(at, { freq: 1500, decay: 0.004, gain: gain * 0.6 });

Object.assign(SOUNDS, {
  owl: { s: 2.4, variants: 2, late: true, wet: 1.3, make: (t) => {
    const first = t.random() < 0.5;
    if (first) hoot(t, 0.02, 0.5, D4 + 7, 0.8);
    else [0, 0.2].forEach((at) => hoot(t, at + 0.02, 0.16, D4 + 7, 0.6));
    hoot(t, 0.98, 0.13, D4 + 5, 0.55); hoot(t, 1.17, 0.13, D4 + 5, 0.6);
    return hoot(t, 1.36, 0.8, D4 + 7, 1).done(0.3);
  } },
  bat: { s: 1.2, variants: 2, late: true, wet: 0.7, make: (t) => {   // it comes, passes and is gone
    const beat = 0.066 + t.random() * 0.012, near = 0.35 + t.random() * 0.2;
    for (let i = 0; i < 14; i++) { const at = 0.02 + i * beat + t.random() * 0.006, g = Math.exp(-(((at - near) / 0.26) ** 2)); t.air(at, 0.05, { from: 420, to: 1150, end: 500, q: 1.6, gain: g * (i % 2 ? 0.7 : 1), shape: swell(0.4, 1.5) }); }
    [0, 0.07].forEach((d) => t.tone(near + 0.05 + d, { f0: 2500, f1: 2050, glide: 0.02, decay: 0.008, gain: 0.05, attack: 0.004 }));
    return t.done(0.2);
  } },
  gust: { s: 3.4, late: true, wet: 0.8, make: (t) => {
    const a = wander(t, 1.6, 3.4), b = wander(t, 2.2, 3.4), up = swell(0.42 + t.random() * 0.16, 1.6);
    wind(t, 0, 3.4, { hz: (s) => 300 + 260 * up(s / 3.4) + 90 * a(s), loud: (s) => up(s / 3.4), q: 1.5 });
    return wind(t, 0, 3.4, { hz: (s) => 520 + 240 * up(s / 3.4) + 70 * b(s), loud: (s) => 0.32 * up(s / 3.4) ** 1.5, q: 9 }).done(0.26);
  } },
  chain: { s: 1.3, variants: 3, late: true, wet: 1, make: (t) => {
    let at = 0.004;
    for (let i = 0, n = 5 + Math.floor(t.random() * 3); i < n; i++) { link(t, at, (0.5 + t.random() * 0.5) * (1 - i / n * 0.6)); at += 0.045 + t.random() * 0.13 + i * 0.012; }
    return t.done(0.26);
  } },
  settle: { s: 0.9, variants: 3, late: true, wet: 0.9, make: (t) => {
    [0.004, 0.09 + t.random() * 0.05, 0.2 + t.random() * 0.1, 0.42 + t.random() * 0.1].slice(0, 2 + Math.floor(t.random() * 3)).forEach((at, i) => {
      const f = 430 + t.random() * 420;
      t.bone(at, f, 0.9 - i * 0.2).tone(at, { f0: f * 0.52, decay: 0.022, gain: 0.4 - i * 0.08 });
    });
    for (let i = 0; i < 12; i++) grain(t, 0.06 + t.random() ** 1.7 * 0.7, 0.12 * t.random());
    return t.done(0.28);
  } },
  grit: { s: 1.5, variants: 2, late: true, wet: 0.7, make: (t) => {   // dust and small stones come down a wall
    for (let i = 0; i < 46; i++) { const at = 0.01 + t.random() ** 1.6 * 1.35; grain(t, at, (0.25 + t.random() * 0.5) * (1 - at / 1.5)); }
    [0.2, 0.62].forEach((at) => t.tone(at + t.random() * 0.2, { f0: 520, f1: 400, glide: 0.02, decay: 0.01, gain: 0.35, wave: "triangle" }));
    return t.done(0.2);
  } },
  drip: { s: 0.7, variants: 5, late: true, wet: 1.4, make: (t) => {   // the drop breaks the surface, and the bubble it leaves rings as it closes
    const f = midi(D4 + pick(t, [7, 10, 12, 15, 17]));
    const drop = (at, f0, gain) => t.crack(at, { freq: 1900, decay: 0.002, gain: gain * 0.3 }).tone(at + 0.012, { f0, f1: f0 * 1.32, glide: 0.07, decay: 0.028, gain, attack: 0.004 }).tone(at + 0.012, { f0: f0 * 0.5, decay: 0.02, gain: gain * 0.25, attack: 0.004 });
    drop(0.004, f, 1);
    if (t.random() < 0.6) drop(0.12 + t.random() * 0.07, f * 1.19, 0.3);
    return t.done(0.26);
  } },
  sigh: { s: 3.2, late: true, wet: 1.2, make: (t) => {   // the choir that isn't there
    choir(t, 0, 2.5, [D4 + 3, D4 + 7], { gain: 0.5, rise: 1, fall: 1.4, wide: 0.003, shake: 0.006 });
    choir(t, 0.7, 2.4, [D4 + 12], { gain: 0.3, rise: 0.9, fall: 1.4, wide: 0.003, shake: 0.006 });
    return wind(t, 0, 3.2, { hz: () => 700, loud: (s) => 0.35 * Math.sin(Math.PI * s / 3.2) ** 2, q: 1.2 }).done(0.24);
  } },
  breath: { s: 3.6, late: true, wet: 0.8, make: (t) => {   // in, a pause, and out again with a growl in it
    const len = 1.1 + t.random() * 0.2, rasp = wander(t, 26, 3.6), out = len + 0.25;
    wind(t, 0, len, { hz: (s) => 330 + 260 * s / len, loud: (s) => 0.55 * Math.sin(Math.PI * s / len) ** 1.5, q: 1.8 });
    wind(t, out, 1.9, { hz: (s) => 560 - 170 * s, loud: (s) => Math.min(1, s / 0.25) * (1 - s / 1.9) ** 1.4 * (0.4 + 0.9 * rasp(s)), q: 1.6 });
    return wind(t, out, 1.9, { hz: () => 230, loud: (s) => Math.min(1, s / 0.3) * (1 - s / 1.9) ** 1.4 * rasp(s) ** 2 * 1.6, q: 3 }).done(0.3, 1.4);
  } },

  // ---- the way in and the way down ----
  // The chain hauls the gate up, link by link over the wheel, faster and faster; it knocks home at 0.26, on the beat of feel.js, and the
  // air of the hall behind it comes out to meet you.
  gate: { s: 1.5, duck: 0.6, wet: 0.24, make: (t) => {
    const up = swell(0.85, 1.4);
    for (let i = 0; i < 7; i++) {
      const at = 0.003 + i * 0.036, g = 0.26 + i * 0.03;
      t.tone(at, { f0: 420 + i * 22, f1: 260 + i * 16, glide: 0.02, decay: 0.009, gain: g * 1.3, wave: "triangle" }).crack(at, { freq: 1300, decay: 0.004, gain: g * 2 });
      RUST.forEach(([f, k]) => ring(t, at, f * (0.9 + i * 0.05), g * k, 0.012, 0.0008));
      link(t, at + 0.014 + t.random() * 0.006, g * 0.22, 1.25);
    }
    wind(t, 0, 0.29, { hz: (s) => 260 + 2100 * s, loud: (s) => 0.45 * up(s / 0.29), q: 1.6 });   // iron in its stone groove
    thump(t, { at: 0.26, low: 150, end: 62, body: 0.08, knock: 520, slap: 1200 });
    [[311, 0.38, 0.16], [523, 0.42, 0.2], [837, 0.38, 0.15], [1262, 0.22, 0.1], [1890, 0.12, 0.06]].forEach(([f, g, d]) => ring(t, 0.26, f, g, d));
    t.crack(0.262, { freq: 620, decay: 0.05, gain: 0.9 });
    for (let i = 0; i < 9; i++) grain(t, 0.3 + t.random() ** 1.5 * 0.6, 0.22 * t.random());
    return choir(wind(t, 0.24, 1.2, { hz: (s) => 620 - 260 * s, loud: (s) => 0.42 * Math.min(1, s / 0.1) * (1 - s / 1.2) ** 2, q: 1.1 }), 0.26, 1.2, [D4 - 12, D4 - 5, D4], { gain: 0.09, rise: 0.12, fall: 1 }).done(0.62, 1.5);
  } },
  // The draught snuffs the flames one after another, you drop past the stair, whose openings go by, and land at 0.44 on scene.css's step too far.
  descend: { s: 1.15, late: true, wet: 0.3, make: (t) => {
    [0, 0.034, 0.062].forEach((at, i) => t.air(at, 0.085, { from: 900 - i * 120, to: 300, q: 1, gain: 1.3 - i * 0.25, shape: (k) => Math.min(1, k * 14) * (1 - k) ** 2.2 }));
    const fast = (s) => Math.min(1, s / 0.2) ** 1.8 * (s < 0.24 ? 1 : Math.max(0, 1 - (s - 0.24) / 0.16)), whirl = (s) => 0.72 + 0.28 * Math.sin(TAU * (6 * s + 22 * s * s));
    wind(t, 0.03, 0.42, { hz: (s) => 260 + 950 * fast(s), loud: (s) => 1.1 * fast(s) * whirl(s), q: 1.7 });
    t.tone(0.44, { f0: 170, f1: 74, glide: 0.06, decay: 0.05, gain: 0.6 }).tone(0.44, { f0: 470, f1: 270, glide: 0.05, decay: 0.045, gain: 1, wave: "triangle" }).crack(0.44, { freq: 700, decay: 0.04, gain: 2.2 }).crack(0.442, { freq: 1700, decay: 0.008, gain: 1 }).tone(0.51, { f0: 400, f1: 260, glide: 0.04, decay: 0.03, gain: 0.35, wave: "triangle" });
    for (let i = 0; i < 16; i++) grain(t, 0.47 + t.random() ** 1.6 * 0.55, 0.5 * t.random());
    return t.done(0.46, 1.4);
  } },
  // How deep you are: one bell, lower with every scene (DEPTHS in air.js gives the speed). Its hum, strike note, minor third, fifth and octave are
  // all in the dungeon's key at every one of those pitches.
  depth: { s: 3.6, late: true, wet: 0.45, make: (t) => [[0.5, 0.2, 1.3], [1, 0.46, 0.85], [1.189, 0.3, 0.7], [1.498, 0.2, 0.5], [2, 0.75, 0.6], [2.378, 0.3, 0.4], [2.997, 0.45, 0.32], [4, 0.3, 0.2], [5.43, 0.14, 0.07]]
    .reduce((s, [k, gain, decay]) => ring(s, 0, midi(D4 - 12) * k, gain, decay * 0.62, 0.004), t).crack(0, { freq: 800, decay: 0.01, gain: 0.5 }).done(0.42, 1.2) },
  // One small bell, with a fifth for its overtone, as it is played at any pitch: cuesOf rings the motif of a cleared room on it.
  room: { s: 1.3, wet: 0.24, make: (t) => ring(chime(t, 0, D4 + 19, 0.7, 0.2, 19), 0, midi(D4 + 7), 0.16, 0.12, 0.004).crack(0, { freq: 1800, decay: 0.003, gain: 0.25 }).done(0.2) },

  // ---- how a run ends ----
  // Both songs are the motif of the music (src/music/songs.js). Won, it is in D major: it crouches, pounces, and slinks off as ever, but the second time
  // it lands it runs on up instead, A B C sharp D, over G, E minor, A, D, A and D, on the frames of the dawn. Lost, it is in minor, each note later
  // than the last like a music box running down, over D, B flat, F and A, and it sinks onto the low D, where one bell answers it.
  win: { s: 5, late: true, wet: 0.22, make: (t) => {
    const third = (n) => ([2, 7, 9].includes(n % 12) ? 16 : 15);   // each bell's overtone belongs to the key it rings in
    const u = WIN_BEAT;
    const chords = [[2, 2, 43, [59, 62, 67]], [4, 2, 40, [59, 64, 67]], [6, 4, 45, [61, 64, 69]], [10, 2, 42, [62, 66, 69]], [12, 2, 45, [61, 64, 69]]];
    [[0, 62], [0.67, 66], [1.33, 69], [8, 57], [8.67, 61], [9.33, 64]].forEach(([k, n]) => pluck(t, k * u, n, 0.32, 0.09));   // under the crouch, both times
    for (const [k, note, long = 1] of TUNES.win) {
      chime(t, k * u, note, long > 1 ? 0.62 : 0.54, long > 3 ? 0.7 : 0.07 + long * 0.07, third(note));
      pluck(t, k * u, note - 12, 0.22, long > 3 ? 0.5 : 0.06 + long * 0.05);
    }
    for (const [k, long, low, notes] of chords) {
      drum(t, k * u, low, 0.42);
      pluck(t, k * u, low + 12, 0.3, 0.09 * long);
      choir(t, k * u, long * u + 0.05, notes, { overtones: PIPE, gain: 0.055, rise: 0.02, fall: 0.12, wide: 0 });
    }
    drum(t, 14 * u, 38, 0.6);
    [[38, 0.3], [50, 0.42], [57, 0.25]].forEach(([n, g]) => pluck(t, 14 * u, n, g, 0.6));
    choir(t, 14 * u, 2.4, [62, 66, 69, 74], { overtones: PIPE, gain: 0.07, rise: 0.06, fall: 2.1 });
    [[15.4, 78], [16, 81], [16.6, 86], [17.6, 90]].forEach(([k, n], i) => chime(t, k * u, n, 0.26 - i * 0.045, 0.5, third(n)));
    return t.done(0.6, 1.25);
  } },
  lose: { s: 5.2, late: true, wet: 0.3, make: (t) => {
    const under = [[0, 0.32, 50, [65, 69]], [0.34, 0.38, 46, [62, 65]], [0.74, 0.46, 41, [60, 65]], [1.22, 0.84, 45, [61, 64, 69]]];
    for (const [at, n, long = 1] of TUNES.lose) pluck(pluck(t, at, n, 0.64, long > 1 ? 0.3 : 0.15), at, n - 12, 0.2, 0.1);
    for (const [at, len, low, notes] of under) {
      pluck(pluck(t, at, low, 0.3, 0.11 + len * 0.16), at, low + 12, 0.42, 0.07 + len * 0.16).crack(at, { freq: 480, decay: 0.03, gain: 0.5 });
      choir(t, at, len + 0.08, notes, { overtones: PIPE, gain: 0.07, rise: 0.05, fall: 0.1, wide: 0 });
    }
    drum(t, 2.1, 38, 0.5);
    [[0.5, 0.18, 0.8], [1, 0.4, 0.75], [1.189, 0.3, 0.6], [1.498, 0.22, 0.45], [2, 0.6, 0.5], [2.378, 0.22, 0.3], [2.997, 0.32, 0.26], [4, 0.16, 0.14]].forEach(([k, gain, decay]) => ring(t, 2.1, midi(50) * k, gain, decay, 0.004));
    choir(t, 2.1, 2.6, [50, 57, 62], { gain: 0.1, rise: 0.4, fall: 2 });
    return wind(t, 1.9, 3.3, { hz: (s) => 640 - 90 * s, loud: (s) => 0.16 * Math.sin(Math.PI * s / 3.3), q: 1.4 }).done(0.55, 1.3);
  } }
});
// When the chords of the songs start, in ms, for the vibration that goes with them (feel.js).
export const SONG_BEATS = { win: [0, 286, 572, 858, 1430, 1716, 2002], lose: [0, 340, 740, 1220, 2100] };

// The motif of a cleared room: the pounce, a sixth up and a step down, on D minor's own scale, and before it, every other room, the crouch as well. It
// starts a step or so higher every two rooms, so a run is a slow climb and no two rooms in a row sound alike. Each note as [semitones from the bell's
// own A, ms]: the top one is held twice as long, as it is in the music.
const SCALE = [0, 2, 3, 5, 7, 8, 10], CLIMB = [0, 0, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7], PACE = 85;
export function motif(rooms) {
  const n = Math.max(1, Math.min(CLIMB.length, rooms)), note = (d) => SCALE[(CLIMB[n - 1] + d) % 7] + 12 * Math.floor((CLIMB[n - 1] + d) / 7) - 7;
  return (n % 2 ? [[0, 0], [5, 1], [4, 3]] : [[2, 0], [0, 1], [5, 2], [4, 4]]).map(([d, at]) => [note(d), at * PACE]);
}

// The sounds of a move that are bigger than the table. See cuesOf in sound-synth.js.
export function cuesOf(effects, { blow, endAt, motion = true, game }) {
  const cues = [], song = motion ? endAt : 400;   // with motion off the screen comes at once, but the last blow is still heard out
  for (const e of effects) {
    // Each note a little softer than the last, as it lies under the last fight and the new cards.
    if (e.type === "roomClear") motif(game.roomsCleared).forEach(([n, ms], i) => cues.push({ name: "room", at: blow + 90 + ms, lead: true, vary: 0, rate: 2 ** (n / 12), gain: 1 - i * 0.12 }));
    if (e.type === "win") cues.push({ name: "win", at: song, vary: 0 });
    if (e.type === "lose") cues.push({ name: "lose", at: song, vary: 0 });
  }
  return cues;
}
