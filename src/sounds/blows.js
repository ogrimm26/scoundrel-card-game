// What the dungeon does to you: weapons through the air, the blows that land, the skull that wakes, and bones coming down.
//
// A blow is two sounds on one frame. What the weapon is made of and how it goes in (bite_*, one for each kind) lies over how hard it
// hit you (hit_*, by the damage), and they keep out of each other's way: the weight below about 700 Hz, the weapon above. All
// of it is over before your own strike comes, 140 to 220 ms later, and that is the bright one: these are dark and dull.
import { D4, midi, swell } from "./track.js";
import { fightShots, fightTimes } from "../fight.js";
import { LOW_HEALTH } from "../light.js";
import { PATTERNS, moveBeats } from "../feel.js";

// ---- what these sounds are made of ----
const TAU = Math.PI * 2;
const near = (t, v, by = 0.08) => v * (1 + t.noise() * by);

// One thing struck, ringing at f and dying away: two multiplications a sample. Heaps and rubble are hundreds of these, and all of it is made
// while the player looks at the first room, so it has to cost next to nothing.
function ring(t, at, f, decay, gain) {
  const { out, sr } = t, a = Math.floor(at * sr), end = Math.min(out.length, a + Math.floor(decay * 6 * sr));
  const w = TAU * f / sr, r = Math.exp(-1 / (decay * sr)), c = 2 * r * Math.cos(w), d = r * r;
  for (let i = a + 1, y1 = 0, y2 = -gain * Math.sin(w) / r; i < end; i++) { const y = c * y1 - d * y2; y2 = y1; y1 = y; out[i] += y; }
  return t;
}
// A thing with several tones in it: [Hz, loudness, seconds]. stray: how far each is out of place, so that no two are cast alike.
const modes = (t, at, list, gain = 1, stray = 0.03) => list.reduce((s, [f, g, d]) => ring(s, at, near(t, f, stray), d, g * gain), t);

// A growl: a buzz as low as a throat goes, broken up "rough" times a second, through a mouth (two bands) that opens or closes to "close" of itself.
function growl(t, at, len, { f, to = f, rough, gain, mouth: [a, b], close, shape }) {
  let phase = 0, step = 0, pulse = 1, fade = 1, air = 0, l1 = 0, b1 = 0, l2 = 0, b2 = 0, w1 = 0, w2 = 0, n = 0;
  return t.part(at, len, (s, k) => {
    if (n++ % 32 === 0) {
      const open = 1 + (close - 1) * k;
      w1 = 2 * Math.sin(Math.PI * a * open / t.sr); w2 = 2 * Math.sin(Math.PI * b * open / t.sr);
      step = f * (to / f) ** k / t.sr; fade = Math.exp(-7 * step);
      air = 0.2 + 0.8 * (0.5 + 0.5 * Math.cos(TAU * rough * s * (1 - 0.18 * k))) ** 2;
    }
    phase += step; pulse *= fade;
    if (phase >= 1) { phase -= 1; pulse = 1; }
    const v = (pulse - 0.14 + t.noise() * 0.2) * air;
    l1 += w1 * b1; b1 += w1 * (v - l1 - b1 / 3.4);
    l2 += w2 * b2; b2 += w2 * (v - l2 - b2 / 4.5);
    return gain * shape(k) * (b1 + b2 * 0.8);
  });
}
// One dry bone on stone: hollow, so two tones far apart, and a click. Long bones are lower and last longer.
const knock = (t, at, f, gain) => ring(ring(t, at, f, 0.003 + 5.5 / f, gain), at, f * 2.71, 0.002 + 2.4 / f, gain * 0.5).crack(at, { freq: 2100, decay: 0.0018, gain: gain * 0.9 });
// What falls hops: again and again, softer and sooner.
const drop = (t, at, f, gain, { hops, gap, keep = 0.42 }) => {
  for (let i = 0; i <= hops; i++, at += gap, gap *= 0.62, gain *= keep) knock(t, at, near(t, f, i ? 0.05 : 0), gain);
  return t;
};
// Grit and chips of stone skipping away: fewer, softer and further apart as they go.
function grit(t, at, len, n, { low = 700, high = 2400, gain = 1 } = {}) {
  for (let i = 0; i < n; i++) {
    const k = (i + t.random() * 0.9) / n, when = at + len * k ** 1.5, f = low * (high / low) ** t.random(), g = gain * (1 - k * 0.85) * (0.4 + t.random() * 0.6);
    t.crack(when, { freq: f, decay: 0.0015 + t.random() * 0.004, gain: g, q: 1.8 });
    if (i % 3 === 0) ring(t, when, f * 0.8, 0.007, g * 0.35);      // one in three is a pebble
  }
  return t;
}
// The weight of a blow on a body: a fall in the deep for those who can hear it, a chest that a phone can play too, and flesh, which is only noise.
const weigh = (t, { low, end, body, chest, flesh }) => t
  .tone(0, { f0: low, f1: end, glide: body * 1.1, decay: body, gain: 0.5 })
  .tone(0, { f0: chest, f1: chest * 0.62, glide: 0.04, decay: 0.01 + body * 0.32, gain: 0.9, wave: "triangle" })
  .tone(0, { f0: chest * 1.71, f1: chest * 1.1, glide: 0.03, decay: 0.006 + body * 0.18, gain: 0.55, wave: "triangle" })
  .crack(0, { freq: flesh, decay: 0.007 + body * 0.3, gain: 2.6, q: 0.8 });

// A heap of bones: n of them pour down while the skeleton folds up, and its skull comes last, on the frame the picture has it land (FALL),
// and hops. low, high: how the bones are tuned; the skull of a big one is a big drum.
const FALL = 0.1;
function heap(t, { n, low, high, skull, hop, gain = 0.5 }) {
  for (let i = 0; i < n; i++) {
    const k = i / n, f = low * (high / low) ** t.random();
    drop(t, 0.004 + (FALL + 0.05) * k ** 0.75 + t.random() * 0.016, f, gain * (0.35 + 0.65 * k) * (0.6 + t.random() * 0.4), { hops: 1 + (t.random() < 0.4), gap: 0.035 + t.random() * 0.045 });
  }
  t.tone(FALL, { f0: skull * 0.5, f1: skull * 0.26, glide: 0.03, decay: 0.022, gain: 0.45 });
  ring(t, FALL, skull * 1.53, 0.016, 0.6);
  return drop(t, FALL, skull, 1, { hops: 3, gap: near(t, hop, 0.12), keep: 0.5 });
}
// The tyrant's crown: a ring of brass that comes down on its edge, and rolls round and round on it, ever faster and lower, until it lies still.
function crown(t, at, len) {
  const taps = [0, 0.15, 0.27];
  for (let gap = 0.085; taps.at(-1) + gap < len * 0.8; gap = Math.max(0.017, gap * 0.87)) taps.push(taps.at(-1) + gap);
  taps.forEach((tap, i) => {   // each touch is on another spot of the ring, so its tones (D, G and F: it may roll on under the bells) are struck unevenly
    const g = i < 3 ? 1 - i * 0.22 : 0.5 * (1 - tap / len);
    [[587.3, 0.5, 0.07], [1568, 0.5, 0.055], [2794, 0.16, 0.03]].forEach(([f, loud, d], j) => { if (i < 3 || j < 2) ring(t, at + tap, f, d, g * loud * (0.55 + 0.45 * Math.cos(i * (1.9 + j * 1.3)))); });
    t.crack(at + tap, { freq: 1900, decay: 0.002, gain: g * 0.5 });
  });
  return t;
}
// A soul on its way: a breath let go, a voice in it too soft to be sure of, and a glint where it ends. notes: from, to, and the glint's.
const breath = (k) => 6.75 * k * (1 - k) * (1 - k);
function sigh(t, [from, to, ...glint], len) {
  t.air(0, len, { from: 520, to: 1300, end: 1000, turn: 0.7, q: 2.6, gain: 0.5, shape: breath });
  let phase = 0, step = 0, n = 0;
  t.part(0.03, len - 0.03, (s, k) => {
    if (n++ % 32 === 0) step = midi(from + (to - from) * Math.min(1, k * 1.7) ** 1.5) * (1 + 0.006 * Math.sin(35 * s)) / t.sr;
    phase += step;
    return 1.7 * k * k * (1 - k) * (1 - k) * Math.sin(TAU * phase);
  });
  return glint.reduce((s, n, i) => s.tone(len * (0.68 + i * 0.09), { f0: midi(n), decay: 0.03, gain: 0.05, attack: 0.004 }), t);
}
// The card burning away beneath it: a few sparks of sound, no more.
const crackle = (t, len, n, gain) => { for (let i = 0; i < n; i++) t.crack(len * ((i + t.random()) / n), { freq: 1500 + t.random() * 2200, decay: 0.0012 + t.random() * 0.002, gain: gain * (0.3 + t.random() * 0.7), q: 1.6 }); return t; };

const beat = (t, at, gain) => t   // one knock of a heart, from the inside: round, and with no edge to it
  .tone(at, { f0: 118, f1: 52, glide: 0.05, decay: 0.032, gain: gain * 0.42, attack: 0.004 })
  .tone(at, { f0: 640, f1: 390, glide: 0.06, decay: 0.022, gain: gain * 0.8, wave: "triangle", attack: 0.004 })
  .crack(at, { freq: 560, decay: 0.014, gain: gain * 1.3 });

export const SOUNDS = {
  // Through the air. Each ends a hair before the blow, so there is a hole for it to land in.
  swing_dagger: { s: 0.09, hit: 0.1, variants: 2, wet: 0.05, make: (t) => t.air(0, 0.09, { from: 900, to: near(t, 2300), end: 1700, turn: 0.7, q: 2.2, shape: swell(0.7) }).done(0.2) },
  swing_sword: { s: 0.12, hit: 0.13, variants: 2, wet: 0.06, make: (t) => t.air(0, 0.12, { from: 560, to: near(t, 1900), end: 1100, turn: 0.7, q: 2.2, shape: swell(0.7) }).done(0.28) },
  swing_soldier: { s: 0.138, hit: 0.15, variants: 2, wet: 0.08, make: (t) => t.air(0, 0.138, { from: 380, to: near(t, 1500), end: 700, turn: 0.72, q: 2, shape: swell(0.72) })
    .air(0, 0.138, { from: 260, to: near(t, 620), end: 380, turn: 0.72, q: 2.4, gain: 0.8, shape: swell(0.72, 2) }).done(0.32) },
  // A thrust comes straight at you: it only rises, and is cut off.
  swing_spear: { s: 0.122, hit: 0.13, variants: 2, wet: 0.06, make: (t) => t.air(0, 0.122, { from: 480, to: near(t, 2300), end: 2500, turn: 0.9, q: 2.4, shape: (k) => k * k * k * Math.min(1, (1 - k) * 12) }).done(0.36) },
  // The tyrant's goes up for as long as you can stand it: a growl that swells, steel that hums louder and louder, the air it drags along. Then nothing.
  swing_greatsword: { s: 0.205, hit: 0.24, wet: 0.2, make: (t) => {
    const rise = (k) => k * k * Math.min(1, (1 - k) * 14);
    growl(t, 0, 0.205, { f: midi(D4 - 29), to: midi(D4 - 17), rough: 30, gain: 0.9, mouth: [330, 640], close: 1.8, shape: rise });
    [[D4, 0.3], [D4 + 8, 0.26], [D4 + 15, 0.18]].forEach(([n, g]) => { const w = TAU * midi(n); t.part(0, 0.205, (s, k) => g * rise(k) * Math.sin(w * s)); });
    return t.air(0, 0.205, { from: 180, to: 1300, end: 1500, turn: 0.95, q: 1.5, gain: 0.9, shape: rise }).done(0.5, 1.4);
  } },

  // How it goes in. A dagger: a quick dry stab, the point and then the fist behind it.
  bite_dagger: { s: 0.1, variants: 3, wet: 0.04, make: (t) => t.crack(0, { freq: near(t, 2300), decay: 0.0025, gain: 1.8 }).crack(0.001, { freq: near(t, 1300), decay: 0.008, gain: 1.3, q: 1.4 })
    .tone(near(t, 0.011, 0.2), { f0: near(t, 820), f1: 480, glide: 0.02, decay: 0.012, gain: 0.8, wave: "triangle" }).crack(0.011, { freq: 900, decay: 0.006, gain: 1 }).done(0.54, 1.4) },
  // A short sword: a chop, and leather parting under it.
  bite_sword: { s: 0.17, variants: 3, wet: 0.06, make: (t) => modes(t.crack(0, { freq: near(t, 1700), decay: 0.006, gain: 1.4 })
    .air(0.002, 0.095, { from: near(t, 2600), to: 750, turn: 1, q: 1.3, gain: 1.25, shape: (k) => (1 - k) * (1 - k) }), 0, [[930, 0.42, 0.028], [1490, 0.36, 0.024], [2380, 0.2, 0.016]], 0.6)
    .tone(0, { f0: near(t, 660), f1: 420, glide: 0.03, decay: 0.018, gain: 0.7, wave: "triangle" }).done(0.48, 1.4) },
  // A soldier's sword on your guard: two pairs of tones that rub against each other, and it jars again, and once more, down your arm.
  bite_soldier: { s: 0.26, variants: 3, wet: 0.09, make: (t) => {
    t.crack(0, { freq: near(t, 1900), decay: 0.005, gain: 1.5 });
    [[0, 1], [0.052, 0.5], [0.094, 0.26]].forEach(([at, g]) => modes(t.crack(at, { freq: 1300, decay: 0.005, gain: g }), near(t, at, 0.06),
      [[610, 0.5, 0.034], [652, 0.45, 0.034], [1090, 0.42, 0.028], [1142, 0.36, 0.026], [1840, 0.22, 0.02], [2560, 0.12, 0.014]], 0.62 * g, 0.02));
    return t.done(0.52, 1.5);
  } },
  // A spear: a punch from a long way off, and then its wooden shaft shudders in you.
  bite_spear: { s: 0.28, variants: 3, wet: 0.08, make: (t) => {
    t.crack(0, { freq: near(t, 1500), decay: 0.006, gain: 1.7 }).tone(0, { f0: near(t, 1050), f1: 430, glide: 0.018, decay: 0.02, gain: 1.1, wave: "triangle" });
    for (let i = 1, at = 0.05, g = 0.62; i < 5; i++, at += 0.044, g *= 0.62) modes(t.crack(at, { freq: 900, decay: 0.005, gain: g }), near(t, at, 0.03), [[570, 1, 0.013], [1310, 0.45, 0.006]], g, 0.05);
    return t.done(0.54, 1.5);
  } },
  // The greatsword: a slab of steel into the floor. It cracks twice, the steel tolls, and stone comes down long after.
  bite_greatsword: { s: 0.8, wet: 0.22, make: (t) => {
    t.crack(0, { freq: 1500, decay: 0.012, gain: 1.7 }).crack(near(t, 0.021), { freq: 900, decay: 0.03, gain: 1.5 });
    modes(t, 0, [[293.7, 0.4, 0.085], [466.2, 0.5, 0.095], [698.5, 0.45, 0.08], [1108, 0.28, 0.06], [1865, 0.13, 0.04]], 0.6, 0.004);
    t.air(0.03, 0.42, { from: 900, to: 320, turn: 1, q: 0.9, gain: 0.5, shape: (k) => (1 - k) * (1 - k) * (1 - k) });
    return grit(t, 0.05, 0.62, 26, { gain: 1.1 }).done(0.55, 1.5);
  } },

  // How hard. By the damage: up to 3, up to 7, more, and the tyrant's.
  hit_light: { s: 0.15, variants: 3, wet: 0.05, duck: 0.2, make: (t) => weigh(t, { low: near(t, 200), end: 96, body: 0.024, chest: near(t, 720), flesh: 640 }).done(0.47, 1.6) },
  hit_mid: { s: 0.22, variants: 3, wet: 0.07, duck: 0.45, make: (t) => weigh(t, { low: near(t, 170), end: 68, body: 0.042, chest: near(t, 680), flesh: 590 }).done(0.6, 1.8) },
  hit_heavy: { s: 0.36, variants: 3, wet: 0.1, duck: 0.7, make: (t) => {
    weigh(t, { low: near(t, 150), end: 48, body: 0.07, chest: near(t, 640), flesh: 540 });
    for (let i = 0; i < 4; i++) t.crack(near(t, 0.007 + i * 0.011, 0.3), { freq: near(t, 900, 0.3), decay: 0.004, gain: 1.6 - i * 0.3 });   // something gives
    return t.done(0.8, 2.2);
  } },
  hit_boss: { s: 0.65, wet: 0.16, duck: 0.9, make: (t) => weigh(t, { low: 145, end: 42, body: 0.085, chest: 600, flesh: 500 }).crack(0.018, { freq: 640, decay: 0.045, gain: 2.2 })
    .air(0.04, 0.56, { from: 300, to: 110, turn: 1, q: 0.8, gain: 0.42, shape: (k) => (1 - k) * (1 - k) }).done(0.92, 2.5) },
  // The last one. The picture cracks like glass, in two jumps, and so does this; everything falls away under you; then it is quiet, for the song that follows.
  hit_death: { s: 0.36, wet: 0.08, duck: 1, make: (t) => {
    weigh(t, { low: 150, end: 40, body: 0.075, chest: 640, flesh: 540 });
    [[0, 1], [0.045, 0.8]].forEach(([at, g]) => modes(t.crack(at, { freq: 2100, decay: 0.009, gain: 1.8 * g }), at, [[1244, 0.4, 0.03], [1975, 0.4, 0.024], [2960, 0.2, 0.014]], 0.6 * g));
    return grit(t, 0.06, 0.16, 8, { low: 1200, high: 2800, gain: 0.8 }).tone(0.02, { f0: midi(D4 - 5), f1: midi(D4 - 29), glide: 0.3, decay: 0.07, gain: 0.5, wave: "triangle", attack: 0.02 }).done(0.9, 2.3);
  } },
  heart: { s: 0.28, wet: 0, duck: 0.5, make: (t) => beat(beat(t, 0, 0.85), 0.12, 1).done(0.36, 1.6) },

  // Coming down. A recruit is a handful of sticks; a commander is a cartload, and his armour.
  bones_small: { s: 0.34, hit: FALL, variants: 3, wet: 0.16, make: (t) => heap(t, { n: 6, low: 760, high: 1700, skull: near(t, 640, 0.05), hop: 0.075 }).done(0.4, 1.1) },
  bones: { s: 0.4, hit: FALL, variants: 3, wet: 0.18, make: (t) => modes(heap(t, { n: 9, low: 620, high: 1500, skull: near(t, 560, 0.05), hop: 0.088 }), 0.07, [[830, 0.4, 0.03], [1370, 0.36, 0.024], [2210, 0.2, 0.016]], 0.4, 0.05).done(0.5, 1.2) },
  bones_big: { s: 0.52, hit: FALL, variants: 3, wet: 0.2, make: (t) => {
    t.tone(FALL - 0.02, { f0: 210, f1: 80, glide: 0.05, decay: 0.045, gain: 0.4 }).crack(FALL - 0.02, { freq: 560, decay: 0.025, gain: 1.5 });
    heap(t, { n: 12, low: 480, high: 1250, skull: near(t, 480, 0.05), hop: 0.11 });
    [0.06, 0.15].forEach((at, i) => modes(t, near(t, at, 0.15), [[520, 0.5, 0.05], [890, 0.45, 0.04], [1430, 0.3, 0.03]], 0.5 - i * 0.16, 0.06));
    return t.done(0.56, 1.4);
  } },
  bones_ace: { s: 1.15, hit: FALL, wet: 0.2, make: (t) => {
    t.tone(FALL - 0.02, { f0: 180, f1: 62, glide: 0.07, decay: 0.07, gain: 0.5 }).crack(FALL - 0.02, { freq: 500, decay: 0.035, gain: 1.7 });
    heap(t, { n: 13, low: 440, high: 1150, skull: 430, hop: 0.12, gain: 0.45 });
    modes(t, 0.05, [[440, 0.5, 0.07], [745, 0.45, 0.06], [1230, 0.3, 0.04]], 0.5, 0.05);
    return crown(t, FALL + 0.09, 1).done(0.6, 1.4);
  } },
  // What was in them goes up: a very soft breath, never the same three times. The king's has company.
  soul: { s: 0.52, variants: 3, wet: 0.3, make: (t) => crackle(sigh(t, [[D4 + 7, D4 + 12, D4 + 24, D4 + 27], [D4 + 8, D4 + 12, D4 + 24, D4 + 31], [D4 + 3, D4 + 10, D4 + 22, D4 + 27]][Math.floor(t.random() * 3)], 0.5), 0.22, 7, 0.22).done(0.11) },
  soul_ace: { s: 0.95, wet: 0.35, make: (t) => {
    sigh(t, [D4 - 5, D4, D4 + 24, D4 + 29], 0.9);
    [[D4 + 12, D4 + 15], [D4 + 7, D4 + 12], [D4 + 15, D4 + 19], [D4 + 19, D4 + 24]].forEach(([a, b], k) => t.tone(0.12 + k * 0.06, { f0: midi(a), f1: midi(b), glide: 0.3, decay: 0.08, gain: 0.07, attack: 0.06 }));
    return crackle(t, 0.24, 9, 0.22).done(0.14);
  } },

  // A fight that would kill you: fire takes the card, the skull on it growls at you, and its heart beats, twice, on the frames of the picture's own
  // (ui.css: skull-beat). A half step and a tritone over D, held just long enough to make you wish you had not.
  arm: { s: 1.15, wet: 0.16, duck: 0.75, make: (t) => {
    growl(t, 0, 0.6, { f: midi(D4 - 12), to: midi(D4 - 17), rough: 18, gain: 2, mouth: [560, 1000], close: 0.62, shape: (k) => Math.min(1, k * 30) * (1 - k) * (1 - k) });
    t.air(0, 0.42, { from: 260, to: 1200, end: 500, turn: 0.3, q: 0.9, gain: 0.3, shape: breath });
    modes(t, 0.004, [[D4 - 12, 0.13, 0.16], [D4 - 11, 0.12, 0.16], [D4, 0.17, 0.2], [D4 + 1, 0.17, 0.2], [D4 + 6, 0.2, 0.2], [D4 + 12, 0.1, 0.12]].map(([n, g, d]) => [midi(n), g, d]), 1, 0);
    [[0, 1.2], [0.192, 1], [0.8, 0.42], [0.992, 0.3]].forEach(([at, g]) => beat(t, at, g));
    return t.done(0.6);
  } }
};

const has = (effects, type) => effects.some((e) => e.type === type);
const weightOf = (e) => e.rank === 14 ? "hit_boss" : e.amount >= 8 ? "hit_heavy" : e.amount >= 4 ? "hit_mid" : "hit_light";
const heapOf = (rank) => rank === 14 ? "bones_ace" : rank >= 10 ? "bones_big" : rank >= 6 ? "bones" : "bones_small";
// The heart is felt as well (feel.js), so it is heard when it is felt: after all else in the move. Beats there start 15 ms early, for the motor.
const HEART = String(PATTERNS.heartbeat);
const heartAt = (effects, t) => moveBeats(effects, { ...t, low: true }).find((b) => String(b.p) === HEART).at + 15;
const soulAt = ({ rank, attacked }) => fightTimes(fightShots(rank, [...(attacked ? ["attack"] : []), "death_short"])).total;

// The sounds of a move that are the skeletons' own. See cuesOf in sound-synth.js.
export function cuesOf(effects, t) {
  const { impact, land, quick, motion, foe, x } = t, cues = [], lost = has(effects, "lose"), won = has(effects, "win");
  // Nearly dead, you hear your heart and not the soul: one thing at a time.
  const pounding = effects.some((e) => e.type === "hit" && e.to <= LOW_HEALTH) && !lost && !won;
  for (const e of effects) {
    if (e.type === "hit") {
      const heft = Math.min(10, e.amount);
      // Both lead: a tap that comes before the blow drops the swing and the weapon, and the weight alone says it, clear of the next move.
      if (motion) cues.push({ name: `swing_${foe}`, at: impact, lead: true, x: x(e.cardId), rate: quick ? 1.5 : 1 });
      cues.push({ name: `bite_${foe}`, at: impact, lead: true, x: x(e.cardId), gain: 0.8 + heft * 0.02 });
      cues.push(lost ? { name: "hit_death", at: impact, vary: 0 } : { name: weightOf(e), at: impact, gain: 0.75 + heft * 0.025, rate: 1.08 - heft * 0.015, vary: 0.03 });
    }
    if (e.type === "defeat") {
      cues.push({ name: heapOf(e.rank), at: land, x: x(e.cardId), gain: quick ? 0.75 : 1, rushed: 0.5, ...(e.rank === 14 ? { vary: 0 } : { rate: quick ? 1.2 : 1 }) });   // his crown stays in tune
      // The soul leaves when the heap has settled and the card burns (fx.js: defeat). None in a fight played at speed, or when the run is over: the next thing is already there.
      if (motion && !quick && !won && !pounding) cues.push({ name: e.rank === 14 ? "soul_ace" : "soul", at: soulAt(e), lead: true, x: x(e.cardId), gain: 0.65, rate: e.rank >= 10 && e.rank < 14 ? 0.749 : 1, vary: 0 });
    }
  }
  if (pounding) [[0, 1], [560, 0.6]].forEach(([after, gain]) => cues.push({ name: "heart", at: heartAt(effects, t) + after, lead: true, gain, vary: 0 }));
  return cues;
}
