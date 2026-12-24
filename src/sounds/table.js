// What your hands do: cards, buttons, parchment, potions, running away, and the count at the end. These are the sounds heard most,
// so each is small and says itself at once. What rings rings in D minor, and a room's cards come down as a little riff in it.
import { midi, swell } from "./track.js";
import { BOIL_MS } from "../potion.js";

const TAU = Math.PI * 2;
const D5 = 74, F6 = 89;
const semis = (n) => 2 ** (n / 12);

// Paper through the air: a hiss that flutters, as a card turns in it.
const paper = (t, at, len, { from, to, end = to, gain, flutter = 48, deep = 0.5, shape = swell(0.7, 1.6) }) => {
  const turn = t.random() * TAU;
  return t.air(at, len, { from, to, end, turn: 0.7, q: 0.9, gain, shape: (k, s) => shape(k) * (1 - deep * (0.5 + 0.5 * Math.sin(turn + TAU * flutter * s))) });
};
// Stiff paper creasing: a crackle of tiny snaps, n of them somewhere in len, thickest at its start.
const crackle = (t, at, len, n, gain, freq = 2300) => {
  for (let i = 0; i < n; i++) t.crack(at + len * t.random() ** 1.5, { freq: freq * (0.7 + t.random() * 0.7), decay: 0.0009 + t.random() * 0.0012, gain: gain * (0.3 + t.random() * 0.7), q: 1.6 });
  return t;
};
// A bubble rising through a bottle's neck: it goes up in pitch as it gets out. The octave over it is what a phone plays.
const glug = (t, at, f, gain, slow = 1) => t
  .tone(at, { f0: f * 0.62, f1: f * 1.12, glide: 0.075 * slow, decay: 0.024 * slow, gain, attack: 0.006 })
  .tone(at + 0.002, { f0: f * 1.24, f1: f * 2.24, glide: 0.075 * slow, decay: 0.017 * slow, gain: gain * 0.5, attack: 0.005, wave: "triangle" })
  .air(at, 0.03, { from: 700, to: 1300, q: 1.6, gain: gain * 0.35, shape: swell(0.3, 1) });
// A cork out of a neck: a snap, and the hollow behind it sounding upwards.
const cork = (t, f, gain) => t
  .crack(0, { freq: 2100, decay: 0.0022, gain: gain * 1.5 })
  .tone(0, { f0: f * 0.55, f1: f, glide: 0.014, decay: 0.017, gain, attack: 0.0015 })
  .tone(0, { f0: f * 1.1, f1: f * 2, glide: 0.014, decay: 0.009, gain: gain * 0.45, wave: "triangle" });
const glass = (t, at, pitch, gain) => t.metal(at, [[2349, 0.5, 0.05], [3520, 0.3, 0.032], [4870, 0.12, 0.02]], { gain, pitch, stray: 0.02 });
// The splash as the flask bursts, on the picture's own frame.
const splash = (t, gain) => t.air(BOIL_MS / 1000, 0.13, { from: 2400, to: 900, q: 0.8, gain, shape: (k) => Math.min(1, k * 14) * (1 - k) ** 3 });

// The hearts filling the health bar: a run up the scale of F that always comes home to the same chord, as long as what you won. So a
// small potion is a flick at the top, and a big one climbs the whole way. One for every two health.
const LADDER = [67, 69, 72, 74, 77, 79, 81, 84, 86], NOTE = 0.034;
const HEALS = ["heal_2", "heal_4", "heal_6", "heal_8", "heal_10"];
const hearts = (n) => (t) => {
  LADDER.slice(-n).forEach((note, i) => {
    const gain = 0.34 + 0.24 * (i + 1) / n;
    t.tone(i * NOTE, { f0: midi(note), decay: 0.036, gain, attack: 0.003, wave: "triangle" }).tone(i * NOTE, { f0: midi(note) * 2, decay: 0.016, gain: gain * 0.5, attack: 0.002 });
  });
  [[F6 - 12, 0.4, 0.11], [F6 - 8, 0.36, 0.11], [F6 - 5, 0.32, 0.1], [F6, 0.44, 0.1]].forEach(([note, gain, decay], i) => t.tone(n * NOTE + i * 0.004, { f0: midi(note), decay, gain, attack: 0.004, wave: "triangle" }));
  return t.tone(n * NOTE, { f0: midi(F6 + 12), decay: 0.045, gain: 0.12, attack: 0.003 }).done(0.27);
};

export const SOUNDS = {
  // A fingertip on a card, on a metal button, and on a gilded one. They come with the finger, right before the move's own sound: gone in a blink.
  tap: { s: 0.05, variants: 4, wet: 0.04, make: (t) => { const f = 1 + t.noise() * 0.08; return t.crack(0, { freq: 1500 * f, decay: 0.004, gain: 2.2 }).crack(0.004 + t.random() * 0.004, { freq: 2500, decay: 0.0015, gain: 0.5 }).tone(0, { f0: 560 * f, f1: 330 * f, glide: 0.018, decay: 0.008, gain: 0.55, wave: "triangle" }).done(0.17); } },
  press: { s: 0.12, variants: 3, wet: 0.06, make: (t) => t.crack(0, { freq: 1900, decay: 0.002, gain: 1 }).tone(0, { f0: 430, f1: 300, glide: 0.02, decay: 0.01, gain: 0.5, wave: "triangle" }).metal(0.001, [[1174, 0.34, 0.017], [1890, 0.24, 0.013], [2790, 0.1, 0.009]], { stray: 0.03 }).done(0.17) },
  press_gold: { s: 0.2, variants: 3, wet: 0.1, make: (t) => t.crack(0, { freq: 1600, decay: 0.0025, gain: 1 }).tone(0, { f0: 360, f1: 230, glide: 0.025, decay: 0.014, gain: 0.7, wave: "triangle" }).metal(0.001, [[587, 0.3, 0.03], [880, 0.34, 0.034], [1424, 0.22, 0.024], [2230, 0.08, 0.014]], { stray: 0.02 }).done(0.16) },
  // A card: it flutters in, claps down on the stone, and is turned over three frames later (fx.js: deal). Its clack is a D: cuesOf plays the others.
  deal: { s: 0.15, hit: 0.03, variants: 5, make: (t) => {
    const hard = 0.85 + t.random() * 0.3, flip = 0.107 + t.random() * 0.008;
    paper(t, 0, 0.036, { from: 1300, to: 3200, gain: 1.1 });
    t.crack(0.03, { freq: 1900 * hard, decay: 0.005, gain: 2.6 }).tone(0.03, { f0: 250, f1: 150, glide: 0.02, decay: 0.011, gain: 0.4 })
      .tone(0.03, { f0: midi(D5) * 1.04, f1: midi(D5), glide: 0.006, decay: 0.017, gain: 0.62, wave: "triangle" }).tone(0.03, { f0: midi(D5) * 2.76, decay: 0.005, gain: 0.25 * hard });
    return paper(t, flip - 0.022, 0.034, { from: 1500, to: 3300, gain: 0.85, deep: 0 }).crack(flip, { freq: 2200, decay: 0.002, gain: 1.1 }).done(0.19);
  } },
  // An ace: stone groans under it and a great bell answers, once, from far below. Then the flame on its crest leaps.
  toll: { s: 1.2, wet: 0.32, duck: 0.4, make: (t) => [[38, 0.16, 0.18, 0.012], [50, 0.27, 0.2, 0.009], [62, 0.4, 0.19, 0.006], [65, 0.36, 0.17, 0.006], [69, 0.26, 0.13, 0.005], [74, 0.42, 0.14, 0.004], [77.1, 0.16, 0.07, 0.003], [81, 0.16, 0.08, 0.003]]
    .reduce((s, [note, gain, decay, attack]) => s.tone(0.004, { f0: midi(note), decay, gain, attack }), t)
    .tone(0, { f0: 130, f1: 62, glide: 0.07, decay: 0.045, gain: 0.55 }).tone(0, { f0: 470, f1: 290, glide: 0.04, decay: 0.026, gain: 0.8, wave: "triangle" }).air(0, 0.22, { from: 1100, to: 420, q: 0.7, gain: 1.6, shape: (k) => Math.min(1, k * 50) * (1 - k) ** 4 })
    .air(0.13, 0.3, { from: 450, to: 1500, end: 600, turn: 0.35, q: 0.9, gain: 0.5, shape: swell(0.3, 1.4) }).done(0.33, 1.4) },
  // Parchment pulled open between two brass rods, in the picture's three jerks, and the rods knocking home. Shut, it is one flick.
  open: { s: 0.24, variants: 3, make: (t) => {
    [[0, 0.5], [0.04, 0.8], [0.08, 1]].forEach(([at, gain]) => { paper(t, at, 0.045, { from: 1100, to: 2600, end: 1700, gain: gain * 0.5, flutter: 70, shape: swell(0.3, 1) }); crackle(t, at, 0.035, 7, gain); });
    return t.metal(0.118, [[659, 0.4, 0.024], [1070, 0.3, 0.02], [1730, 0.14, 0.014]], { gain: 0.42, stray: 0.02 }).metal(0.131, [[587, 0.4, 0.026], [953, 0.3, 0.02], [1540, 0.14, 0.014]], { gain: 0.34, stray: 0.02 }).crack(0.118, { freq: 1500, decay: 0.003, gain: 0.5 }).done(0.16);
  } },
  close: { s: 0.13, variants: 2, make: (t) => crackle(paper(t, 0, 0.05, { from: 2600, to: 1100, gain: 0.5, flutter: 70, shape: swell(0.25, 1) }), 0, 0.03, 6, 0.7)
    .metal(0.036, [[554, 0.4, 0.02], [900, 0.3, 0.016], [1450, 0.12, 0.01]], { gain: 0.4, stray: 0.02 }).crack(0.036, { freq: 1300, decay: 0.003, gain: 0.6 }).done(0.14) },
  // A switch: up a fourth, down a fourth. And the sound itself coming on, which says hello.
  switch_on: { s: 0.16, make: (t) => lever(t, 69, 74) },
  switch_off: { s: 0.16, make: (t) => lever(t, 74, 69) },
  hello: { s: 0.9, wet: 0.3, make: (t) => [[0, 69], [0.075, 74], [0.15, 77], [0.27, 81]].reduce((s, [at, note], i) => s.tone(at, { f0: midi(note), decay: i === 3 ? 0.13 : 0.06, gain: 0.5, attack: 0.003, wave: "triangle" }).tone(at, { f0: midi(note + 12), decay: i === 3 ? 0.08 : 0.03, gain: 0.2, attack: 0.002 }).bone(at, midi(note), 0.12), t)
    .tone(0.27, { f0: midi(74), decay: 0.13, gain: 0.26, attack: 0.004, wave: "triangle" }).done(0.24) },
  // Drinking: the cork flies at the tap, the flask bursts two frames later, and down it goes. A big one is a deeper bottle and takes more swallows.
  potion: { s: 0.34, variants: 2, make: (t) => { const f = 1 + t.noise() * 0.04;
    splash(cork(t, 760 * f, 0.9), 1.3); glass(t, BOIL_MS / 1000, f, 0.34);
    return glug(glug(t, 0.085, 470 * f, 0.75), 0.165, 400 / f, 0.7).done(0.36); } },
  potion_big: { s: 0.44, variants: 2, make: (t) => { const f = 1 + t.noise() * 0.04;
    splash(cork(t, 560 * f, 1), 1.7); glass(t, BOIL_MS / 1000, 0.79 * f, 0.4);
    [[0.085, 370 * f, 0.8], [0.172, 310, 0.85], [0.256, 340 / f, 0.55]].forEach(([at, low, gain]) => glug(t, at, low, gain, 1.2));
    return t.done(0.42); } },
  ...Object.fromEntries(HEALS.map((name, i) => [name, { s: 0.55 + i * 2 * NOTE, wet: 0.26, make: hearts(i * 2 + 1) }])),
  // Nothing in it for you: the air goes out of it in splutters, and so does the tune.
  fizzle: { s: 0.42, variants: 2, make: (t) => { const way = 20 + t.random() * 4; let turn = 0;
    return cork(t, 430, 0.5).air(0.012, 0.3, { from: 2300, to: 800, q: 0.9, gain: 1.7, shape: (k, s) => Math.min(1, k * 20) * (1 - k) ** 1.6 * (0.45 + 0.55 * Math.cos(TAU * way * s) ** 2) })
      .part(0.05, 0.35, (s, k) => { const f = s < 0.085 ? midi(69) : midi(65) * semis(-4.5 * ((s - 0.085) / 0.265) ** 1.7) * (1 + 0.012 * Math.sin(TAU * 11 * s)); turn += f / t.sr;
        const p = turn % 1, v = 1 - 4 * Math.abs(p - 0.5) + 0.25 * Math.sin(TAU * 3 * p); return 0.36 * v * Math.min(1, s / 0.008) * (s < 0.085 ? 1 - 0.5 * (s / 0.085) ** 3 : Math.min(1, 0.5 + (s - 0.085) / 0.02) * (1 - k) ** 1.1); }).done(0.22); } },
  // Running: the cards are swept off, and feet go away down the hall, each step smaller, duller and further than the last.
  flee: { s: 0.62, wet: 0.24, make: (t) => {
    [0, 0.087, 0.171, 0.252, 0.33, 0.405].forEach((at, i) => { const far = 0.72 ** i, foot = i % 2 ? 0.93 : 1.05;
      t.tone(at, { f0: 200 * foot, f1: 105, glide: 0.03, decay: 0.016, gain: 0.36 * far }).tone(at, { f0: 640 * foot, f1: 450 * foot, glide: 0.02, decay: 0.012, gain: 1.05 * far, wave: "triangle" })
        .crack(at, { freq: 700 + 1100 * far, decay: 0.009, gain: 1.5 * far }).air(at + 0.022, 0.03, { from: 1300, to: 700, q: 0.8, gain: 0.35 * far, shape: swell(0.3, 1) }); });
    return paper(t, 0.03, 0.2, { from: 900, to: 2700, end: 800, gain: 1.3, flutter: 55, deep: 0.65, shape: swell(0.45, 1.3) }).done(0.4, 1.3);
  } },
  // ... and a door shuts on it, far off: boards, then the latch.
  door: { s: 0.4, wet: 0.5, make: (t) => t.tone(0, { f0: 130, f1: 70, glide: 0.06, decay: 0.035, gain: 0.4 }).tone(0, { f0: 330, f1: 270, glide: 0.04, decay: 0.03, gain: 0.7, wave: "triangle" }).tone(0, { f0: 540, f1: 500, decay: 0.026, gain: 0.7, wave: "triangle" }).crack(0, { freq: 700, decay: 0.012, gain: 1.2 })
    .metal(0.062, [[740, 0.3, 0.016], [1190, 0.24, 0.012], [1930, 0.1, 0.008]], { gain: 0.9 }).crack(0.062, { freq: 1500, decay: 0.003, gain: 1 }).done(0.22, 1.2) },
  // The end screen's count (hud-view.js): beads on a wire, and the seal coming down on the sum, after a breath as it falls.
  tick: { s: 0.05, variants: 3, make: (t) => t.tone(0, { f0: 1240, f1: 1050, glide: 0.008, decay: 0.006, gain: 0.6, wave: "triangle" }).crack(0, { freq: 2500, decay: 0.0014, gain: 0.7 }).done(0.15) },
  stamp: { s: 0.5, hit: 0.04, wet: 0.2, make: (t) => t.air(0, 0.042, { from: 500, to: 1500, q: 1.2, gain: 0.25, shape: swell(0.85, 2) }).tone(0.04, { f0: 210, f1: 82, glide: 0.05, decay: 0.03, gain: 0.55 }).tone(0.04, { f0: 660, f1: 440, glide: 0.03, decay: 0.026, gain: 1, wave: "triangle" })
    .crack(0.04, { freq: 1300, decay: 0.012, gain: 2.4 }).metal(0.041, [[880, 0.3, 0.08], [1468, 0.26, 0.07], [2217, 0.12, 0.045]], { gain: 0.4 }).done(0.42, 1.4) }
};
function lever(t, from, to) {
  [[0, from, 0.8], [0.05, to, 1]].forEach(([at, note, gain]) => t.tone(at, { f0: midi(note), decay: 0.018, gain: 0.6 * gain, wave: "triangle" }).metal(at, [[midi(note) * 2.7, 0.2, 0.012]]).crack(at, { freq: 1700, decay: 0.002, gain: 0.7 * gain }));
  return t.done(0.2);
}

// What a finger on this button, or this card, sounds like.
export const pressSound = ({ dataset, classList }) => (dataset.card ? "tap" : classList.contains("primary") ? "press_gold" : "press");

// The notes a room's cards come down on, in semitones from the clack's own D: a chord strummed upwards, another one for each room.
const RIFFS = [[-5, 0, 3, 7], [-5, -2, 3, 7], [-7, 0, 5, 7]];   // D minor, F, and G open
const ACE = -9;                                                  // ... but an ace is slow and heavy, an F under them all
export const riff = (n, room) => RIFFS[room % RIFFS.length].slice(-n);

const isAce = (id) => id.endsWith("-14");
const rankOf = (id) => Number(id.split("-")[1]);
// The sounds of a move at the table. See cuesOf in sound-synth.js.
export function cuesOf(effects, { dealt, hidden, hearts: landing, endAt, game, x }) {
  const cues = [], max = game?.maxHealth ?? 20;
  for (const e of effects) {
    if (e.type === "heal") {
      const rank = rankOf(e.cardId), big = rank >= 6;
      cues.push({ name: big ? "potion_big" : "potion", x: x(e.cardId), rate: big ? 1.1 - (rank - 6) * 0.05 : 1.12 - (rank - 2) * 0.05, vary: 0.02 });
      // Where the pips are that they fill: the bar runs across the screen. After a swallow at least, where nothing flies.
      cues.push({ name: HEALS[Math.min(HEALS.length, Math.ceil(e.amount / 2)) - 1], at: Math.max(landing, 170), lead: true, x: 0.2 + 0.6 * (e.from + e.to) / 2 / max, vary: 0 });
    }
    if (e.type === "fizzle") cues.push({ name: "fizzle", x: x(e.cardId), vary: 0.02 });
    if (e.type === "flee") cues.push({ name: "flee", x: 0.4, vary: 0.03 }, { name: "door", at: 640, lead: true, x: 0.3, gain: 0.75 });
    // Each card as it comes down. One dealt under a fight is not heard.
    if (e.type === "deal") {
      const seen = e.ids.filter((id) => !hidden(id)), notes = riff(seen.length, game?.roomsCleared ?? 0);
      seen.forEach((id, i) => cues.push({ name: "deal", at: dealt(i), lead: true, x: x(id), vary: 0.01, gain: isAce(id) ? 1.5 : e.ids.length > 1 ? 0.9 : 0.7, rate: semis(isAce(id) ? ACE : notes.length > 1 ? notes[i] : 0) }));
      // An ace under a fight is turned up when that is over.
      const ace = e.ids.find(isAce);
      if (ace) cues.push({ name: "toll", at: hidden(ace) ? endAt : dealt(seen.indexOf(ace)), lead: true, x: x(ace), vary: 0, gain: effects.length > 1 ? 0.8 : 1 });   // lower under what else a move says
    }
  }
  return cues;
}
