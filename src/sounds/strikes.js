// What you do with steel, or without it: your strikes, a blow your weapon takes whole, and weapons changing hands.
//
// A strike is two sounds at once. The cut is the weapon going in: air, bite, and a bony crunch. The ring is what the blade sings
// after it, and it says what the rules say: a weapon can only strike below its last kill, so with every kill the ring is a
// step lower in D minor, shorter and duller. When nothing is left to strike, it doesn't ring at all.
import { strikeLimit } from "../arms.js";
import { hasRunes, weaponKind } from "../weapon.js";
import { D4, midi, swell } from "./track.js";

// ---- the parts ----
// The air a weapon pushes ahead of it: it grows until just before the hit, at "len", and leaves it a hair of silence.
const rush = (t, len, { from, to, q = 2.4, gain = 0.4 }) => t.air(0, len, { from, to, turn: 1, q, gain, shape: (k) => k ** 2.2 * Math.min(1, (1 - k) * 7) });
// The edge going through: a hiss with a hard front that slides down as it slows.
const slice = (t, at, len, { from, to, q = 0.9, gain }) => t.air(at, len, { from, to, turn: 0.7, q, gain, shape: (k, s) => Math.min(1, s / 0.0008) * (1 - k) ** 4 });
// Struck metal, [Hz, loudness, seconds] each. Every partial feeds on itself instead of asking for a sine, so a long ring costs next to nothing.
function metal(t, at, partials, { gain = 1, attack = 0.001, stray = 0 } = {}) {
  const { out, sr } = t, from = Math.floor(at * sr), up = attack * sr;
  for (const [f, g, d] of partials) {
    const w = Math.PI * 2 * f * (1 + t.noise() * stray) / sr, fall = Math.exp(-1 / (d * sr)), a = 2 * Math.cos(w) * fall, b = fall * fall, n = Math.min(Math.floor(d * 7 * sr), out.length - from);
    for (let i = 0, was = 0, v = gain * g * Math.sin(w); i < n; i++) {
      out[from + i] += i < up ? was * i / up : was;
      const next = a * v - b * was;
      was = v; v = next;
    }
  }
  return t;
}
// Bones giving way: knocks that crowd together, then thin out and weaken, with grit between them.
function crunch(t, at, { n, span, low, high, gain }) {
  for (let i = 0; i < n; i++) {
    const k = i / n, when = at + span * k ** 1.3 + t.random() * 0.004, loud = gain * (1 - 0.6 * k) * (0.7 + 0.3 * t.random());
    t.bone(when, low * (high / low) ** t.random(), loud).crack(when, { freq: low * 2.2, decay: 0.005, gain: loud * 0.8 });
  }
  return t;
}
// A dull weight behind it: a deep tone for good speakers and one a phone can play, both falling.
const weight = (t, at, { low, mid, decay, gain = 1 }) => t.tone(at, { f0: low, f1: low * 0.42, glide: decay * 1.4, decay, gain: gain * 0.7 })
  .tone(at, { f0: mid, f1: mid * 0.55, glide: decay, decay: decay * 0.7, gain, wave: "triangle" });
// Struck wood, the spear's shaft: a bar's own tones, and hollow.
const wood = (t, at, f, gain) => metal(t.tone(at, { f0: f, decay: 0.032, gain, wave: "triangle" }), at, [[f * 2.72, 0.6, 0.014], [f * 5.2, 0.3, 0.006]], { gain });
// The dagger's: in and out before you have seen it.
const snick = (t, at, f, gain) => metal(t.crack(at, { freq: 4400, decay: 0.005, gain: gain * 2.1 }).tone(at, { f0: f, f1: f * 0.6, glide: 0.016, decay: 0.009, gain: gain * 0.9, wave: "triangle" }),
  at, [[2350, 0.5, 0.016], [3720, 0.3, 0.01]], { gain, stray: 0.03 });

// ---- the ring ----
// Each blade's: the scale's steps it lies above the sword's, how long it rings when fresh, and its partials, [times the note, loudness, length].
const RINGS = {
  dagger: { up: 2, long: 0.2, loud: 0.2, partials: [[1, 1, 1], [2.41, 0.26, 0.5], [3.9, 0.08, 0.25]] },
  sword: { up: 0, long: 0.3, loud: 0.26, partials: [[1, 1, 1], [1.0032, 0.3, 1.1], [2, 0.2, 0.6], [2.756, 0.24, 0.4]] },
  spear: { up: -2, long: 0.17, loud: 0.26, partials: [[1, 1, 1], [2.72, 0.3, 0.6], [4.02, 0.2, 0.9]] },
  greatsword: { up: -6, long: 0.42, loud: 0.34, partials: [[0.5, 0.3, 1.1], [1, 1, 1], [1.0045, 0.35, 1], [2.02, 0.7, 0.8], [2.95, 0.22, 0.35]] }
};
const TAKES = 6;                                  // each serves two steps of the scale, and a fresh blade a few more
const STEPS = [0, 2, 3, 5, 7, 10];                // D minor without its B flat, which grinds against the A in the room's bells
const degree = (d) => D4 + 12 * Math.floor(d / 6) + STEPS[((d % 6) + 6) % 6];
// The note is the highest rank the blade can still strike: 2 is the sword's A4, 13 its G6.
const noteFor = (kind, limit) => degree(limit + 2 + RINGS[kind].up);
const takeFor = (limit) => Math.min(TAKES - 1, Math.max(0, Math.floor((13 - limit) / 2)));
const lowest = (take) => 12 - 2 * take;           // the limit a take is made for
const ring = (kind, take) => {
  const { long, loud, partials } = RINGS[kind], hz = midi(noteFor(kind, lowest(take))), wear = 0.72 ** take;
  return { s: Math.max(0.12, Math.min(1.1, long * wear * 4.6)), wet: 0.1 + 0.16 * wear, make: (t) =>
    metal(t, 0, partials.map(([times, g, d]) => [hz * times, g * (times > 2.1 ? wear : 1), long * wear * d]), { gain: 0.5, attack: 0.004 }).done(loud * 0.92 ** take) };
};
const RING_SOUNDS = Object.fromEntries(Object.keys(RINGS).flatMap((kind) => Array.from({ length: TAKES }, (_, take) => [`ring_${kind}_${take}`, ring(kind, take)])));

// What a blade sings when it can strike no higher than limit, or null when it is spent. fresh: it had killed nothing yet, so it is at its brightest
// whatever it has just met.
export function ringOf(kind, limit, fresh = false) {
  if (!RINGS[kind] || limit < 2) return null;
  const l = Math.min(13, limit), take = Math.max(0, takeFor(l) - (fresh ? 2 : 0));
  return { name: `ring_${kind}_${take}`, rate: 2 ** ((noteFor(kind, l) - noteFor(kind, lowest(take))) / 12), vary: 0 };
}

// ---- taking up and dropping ----
const LAND = 0.192;      // how long a new weapon flies (fx.js: EQUIP_LAND_MS)
// Out of its card with a scrape of steel (each blade sings in it), over twice in the air, and home.
const drawn = (t, { from, to, sing, gain = 1 }) => t.air(0, 0.115, { from, to, q: 2.2, gain: 0.36 * gain, shape: swell(0.55, 1.2) })
  .air(0, 0.13, { from: sing, to: sing * 1.03, q: 16, gain: 0.12 * gain, shape: swell(0.6, 1) })
  .air(0.085, 0.06, { from: from * 0.5, to: from * 0.9, q: 2, gain: 0.3 * gain, shape: swell(0.6) })
  .air(0.13, 0.065, { from: from * 0.5, to: from * 1.3, q: 2, gain: 0.5 * gain, shape: swell(0.88) });
// Falling on stone: each bounce sooner and weaker than the last, and each on another part of it, so no two clinks are alike.
function clatter(t, { modes, first, bounce, n, low, grit }) {
  for (let i = 0, at = 0, gap = first, g = 1; i < n; i++, at += gap, gap *= bounce, g *= 0.74) {
    metal(t, at, modes.map(([f, l, d]) => [f, l * (0.35 + 0.65 * t.random()), d * (0.6 + 0.4 * g)]), { gain: 0.7 * g, stray: 0.05 })
      .crack(at, { freq: grit, decay: 0.006, gain: 0.8 * g }).tone(at, { f0: low, f1: low * 0.6, glide: 0.03, decay: 0.02, gain: 0.6 * g, wave: "triangle" });
  }
  return t;
}

export const SOUNDS = {
  cut_fist: { s: 0.24, hit: 0.035, variants: 3, make: (t) => {
    const at = 0.035, skull = 700 + 90 * t.random();
    weight(rush(t, at, { from: 500, to: 1500, gain: 0.5 }), at, { low: 330, mid: 560, decay: 0.036, gain: 0.9 });
    t.crack(at, { freq: 2100, decay: 0.009, gain: 1.5 }).tone(at, { f0: skull * 1.6, f1: skull, glide: 0.012, decay: 0.026, gain: 1.1, wave: "triangle" });   // a hollow head
    crunch(t, at + 0.006, { n: 3, span: 0.03, low: 800, high: 1500, gain: 0.5 });
    return t.bone(at + 0.082, 1700 + 200 * t.random(), 0.26).bone(at + 0.112 + 0.01 * t.random(), 2100, 0.18).done(0.52, 1.7);                                  // and its teeth clack
  } },
  cut_dagger: { s: 0.2, hit: 0.028, variants: 3, make: (t) => {
    const at = 0.028, again = at + 0.052 + 0.01 * t.random();
    snick(snick(rush(t, at, { from: 1700, to: 5200, q: 3, gain: 0.5 }), at, 1350, 0.8), again, 1080, 1);
    return crunch(t, again + 0.004, { n: 3, span: 0.028, low: 760, high: 1350, gain: 0.6 }).done(0.62, 1.4);
  } },
  cut_sword: { s: 0.26, hit: 0.045, variants: 3, make: (t) => {
    const at = 0.045;
    slice(rush(t, at, { from: 800, to: 4200 }), at, 0.12, { from: 5000, to: 1400, gain: 1.7 }).crack(at, { freq: 3600, decay: 0.003, gain: 1.6 });
    weight(t, at, { low: 230, mid: 540 + 40 * t.random(), decay: 0.024, gain: 0.8 });
    return crunch(t, at + 0.014, { n: 4, span: 0.07, low: 620, high: 1250, gain: 0.8 }).done(0.62, 1.25);
  } },
  cut_spear: { s: 0.28, hit: 0.04, variants: 3, make: (t) => {
    const at = 0.04;
    t.crack(at, { freq: 3400, decay: 0.004, gain: 1.7 }).tone(at, { f0: 1700, f1: 900, glide: 0.014, decay: 0.012, gain: 0.8, wave: "triangle" });
    const shaft = 352 + 20 * t.random(), shake = 29 + 4 * t.random();
    wood(rush(t, at, { from: 1100, to: 4200, q: 4, gain: 0.5 }), at + 0.002, shaft, 0.8);
    weight(t, at, { low: 220, mid: 520, decay: 0.02, gain: 0.7 });
    t.part(at + 0.02, 0.17, (s, k) => 0.4 * (1 - k) ** 2 * Math.sin(Math.PI * 4 * shaft * s) * (0.5 + 0.5 * Math.cos(Math.PI * 2 * shake * s)));   // and the shaft shudders
    return crunch(t, at + 0.014, { n: 3, span: 0.05, low: 700, high: 1200, gain: 0.7 }).done(0.58, 1.3);
  } },
  cut_greatsword: { s: 0.46, hit: 0.07, variants: 3, make: (t) => {
    const at = 0.07;
    slice(rush(t, at, { from: 260, to: 2400, q: 1.5, gain: 0.6 }), at, 0.24, { from: 3400, to: 520, gain: 1.7 }).crack(at, { freq: 1500, decay: 0.01, gain: 1.3 });
    weight(weight(t, at, { low: 170, mid: 460, decay: 0.05, gain: 0.8 }), at, { low: 330, mid: 760, decay: 0.03, gain: 0.7 });
    return crunch(t, at + 0.024, { n: 6, span: 0.15, low: 460, high: 980, gain: 1 }).done(0.67, 1.35);
  } },
  ...RING_SOUNDS,
  // Blade on blade: a hard clang with weight behind it, the edges chattering, and gold ringing out of it on the beats of the socket's flash.
  block: { s: 0.9, variants: 3, wet: 0.3, duck: 0.4, make: (t) => {
    t.crack(0, { freq: 4200, decay: 0.006, gain: 2 }).crack(0.014, { freq: 3300, decay: 0.004, gain: 1 }).crack(0.031, { freq: 3000, decay: 0.003, gain: 0.6 });
    weight(t, 0, { low: 260, mid: 620, decay: 0.028, gain: 0.8 });
    metal(t, 0, [[587, 0.36, 0.1], [1010, 0.36, 0.08], [1570, 0.44, 0.07], [2230, 0.46, 0.06], [3170, 0.36, 0.04], [4310, 0.26, 0.024]], { stray: 0.02 });
    const first = Math.floor(t.random() * 3), notes = [24, 27, 31, 36];
    [0.036, 0.072, 0.108, 0.144].forEach((at, i) => { const hz = midi(D4 + notes[i === 3 ? 3 : (first + i) % 3]), g = i === 3 ? 0.1 : 0.24; metal(t, at, [[hz, g, 0.2], [hz * 1.003, g * 0.3, 0.2], [hz / 2, g * 0.5, 0.16]], { attack: 0.002 }); });
    return t.done(0.52, 1.2);
  } },
  spent: { s: 0.3, wet: 0.06, make: (t) => wood(metal(weight(t.crack(0, { freq: 1300, decay: 0.008, gain: 1 }), 0, { low: 190, mid: 520, decay: 0.024, gain: 0.7 }), 0, [[622, 0.6, 0.026], [951, 0.5, 0.018], [1490, 0.3, 0.01]]), 0.14, 440, 0.4).done(0.4, 1.4) },

  equip_dagger: { s: 0.4, hit: LAND, make: (t) => metal(weight(drawn(t, { from: 2100, to: 4300, sing: 3136, gain: 0.8 }), LAND, { low: 240, mid: 900, decay: 0.016, gain: 0.7 })
    .crack(LAND, { freq: 4200, decay: 0.004, gain: 1 }), LAND, [[2349, 0.18, 0.05], [3920, 0.08, 0.03]]).done(0.44, 1.2) },
  equip_sword: { s: 0.5, hit: LAND, make: (t) => metal(weight(drawn(t, { from: 1900, to: 4600, sing: 2794 }), LAND, { low: 220, mid: 560, decay: 0.022, gain: 0.8 })
    .crack(LAND, { freq: 3400, decay: 0.006, gain: 1.1 }), LAND, [[1175, 0.24, 0.08], [1760, 0.12, 0.07], [3239, 0.1, 0.04]]).done(0.42, 1.3) },
  equip_spear: { s: 0.4, hit: LAND, make: (t) => metal(wood(wood(weight(drawn(t, { from: 1100, to: 2600, sing: 1760 }), LAND, { low: 200, mid: 560, decay: 0.018, gain: 0.7 }), LAND, 440, 1), LAND + 0.058, 523, 0.5)
    .crack(LAND, { freq: 2400, decay: 0.006, gain: 1 }), LAND, [[2093, 0.12, 0.05]]).done(0.44, 1.3) },
  equip_greatsword: { s: 0.7, hit: LAND, make: (t) => metal(weight(drawn(t, { from: 800, to: 2600, sing: 1175 }), LAND, { low: 170, mid: 560, decay: 0.036, gain: 1.1 })
    .crack(LAND, { freq: 1900, decay: 0.012, gain: 1.4 }), LAND, [[294, 0.2, 0.16], [587, 0.36, 0.14], [880, 0.26, 0.1], [1622, 0.16, 0.06]]).done(0.46, 1.2) },
  glint: { s: 0.45, wet: 0.24, make: (t) => metal(t, 0, [[midi(D4 + 24), 0.5, 0.085], [midi(D4 + 12), 0.2, 0.06], [midi(D4 + 24) * 2.756, 0.1, 0.02]], { attack: 0.003 }).done(0.16) },
  charm: { s: 0.7, wet: 0.4, make: (t) => {
    const hum = Math.PI * 2 * midi(D4 + 12);
    t.part(0, 0.68, (s, k) => 0.3 * k * (1 - k) * 4 * (Math.sin(hum * s + 0.8 * Math.sin(38 * s)) + 0.8 * Math.sin(hum * 1.5 * s)));
    [24, 31, 27, 36, 34, 31].forEach((n, i) => metal(t, 0.05 + i * 0.075 + t.random() * 0.02, [[midi(D4 + n), 0.3 - i * 0.03, 0.06]], { attack: 0.004 }));
    return t.done(0.17);
  } },
  drop_dagger: { s: 0.36, wet: 0.2, make: (t) => clatter(t, { modes: [[1320, 0.5, 0.03], [2480, 0.4, 0.022], [3650, 0.2, 0.014]], first: 0.095, bounce: 0.62, n: 5, low: 520, grit: 2600 }).done(0.24, 1.2) },
  drop_sword: { s: 0.5, wet: 0.2, make: (t) => clatter(t, { modes: [[620, 0.5, 0.05], [1130, 0.45, 0.04], [1980, 0.35, 0.028], [3010, 0.15, 0.016]], first: 0.115, bounce: 0.64, n: 6, low: 380, grit: 2000 }).done(0.28, 1.2) },
  drop_spear: { s: 0.5, wet: 0.2, make: (t) => { [0, 0.115, 0.185, 0.23, 0.26].forEach((at, i) => wood(t, at, [440, 494, 456, 523, 470][i], 0.9 * 0.68 ** i).crack(at, { freq: 1500, decay: 0.006, gain: 0.9 * 0.68 ** i })); return metal(t, 0.115, [[2010, 0.18, 0.03], [3100, 0.09, 0.02]]).done(0.28, 1.2); } },
  drop_greatsword: { s: 0.7, wet: 0.22, make: (t) => clatter(weight(t, 0, { low: 150, mid: 470, decay: 0.03, gain: 0.7 }), { modes: [[310, 0.25, 0.08], [690, 0.55, 0.07], [1130, 0.35, 0.045], [1870, 0.2, 0.026]], first: 0.13, bounce: 0.6, n: 5, low: 330, grit: 1300 }).done(0.3, 1.2) },
  sheathe: { s: 0.24, make: (t) => wood(t.air(0, 0.135, { from: 3800, to: 1100, turn: 0.95, q: 2.4, gain: 0.7, shape: (k) => Math.min(1, k * 8) * (0.55 + 0.45 * k) * Math.min(1, (1 - k) * 12) }), 0.132, 430, 0.9)
    .crack(0.132, { freq: 1900, decay: 0.006, gain: 1 }).done(0.24) },
  draw: { s: 0.22, make: (t) => t.crack(0, { freq: 1900, decay: 0.004, gain: 0.8 }).tone(0, { f0: 520, f1: 430, glide: 0.02, decay: 0.012, gain: 0.5, wave: "triangle" })
    .air(0.004, 0.17, { from: 1200, to: 3300, turn: 0.8, q: 2, gain: 0.8, shape: swell(0.72, 1.1) }).done(0.24) }
};

// ---- which, and when ----
// A new weapon's flourish, in steps of D minor from D6: each rank adds to it, as it does to the picture.
const FLOURISH = { 2: [0], 3: [0, 2], 4: [-2, 0], 5: [-2, 0, 2], 6: [-2, 0, 2, 4], 7: [-2, 0, 4], 8: [-2, 0, 2, 4], 9: [-6, -2, 0, 2], 10: [-6, -2, 0, 2, 4, 6] };
const HAND = { dagger: 1.16, sword: 1, spear: 0.94, greatsword: 0.8 };

// The sounds of a move that are yours. See cuesOf in sound-synth.js.
export function cuesOf(effects, { blow, mine, taken, equipped, dropped, motion, prev, game, x }) {
  const cues = [], blocked = effects.some((e) => e.type === "block");
  for (const e of effects) {
    if (e.type === "defeat") {
      cues.push({ name: `cut_${mine}`, at: blow, x: x(e.cardId), gain: blocked ? 0.6 : 1.15 });   // after a blow it must cut through; under a block it leaves the clang its room
      const sung = mine === "fist" ? null : ringOf(mine, strikeLimit(game), prev.weaponLastKill === null);
      if (sung) cues.push({ ...sung, at: blow, lead: true, x: x(e.cardId), gain: blocked ? 0.8 : 1 });   // a tap before the blow keeps the cut and drops its ring, or fast play is a mush
      else if (mine !== "fist") cues.push({ name: "spent", at: blow + (motion ? 250 : 120), rate: HAND[mine] });   // as the light goes out of it (fx.js: weaponKillFlash)
    }
    if (e.type === "block") cues.push({ name: "block", at: blow, vary: 0 });
    if (e.type === "equip") {
      const { rank } = game.weapon;
      if (e.replaced) cues.push({ name: `drop_${weaponKind(prev.weapon.rank)}`, at: dropped, x: 0.6 });
      cues.push({ name: `equip_${taken}`, at: equipped, vary: 0.02 });
      FLOURISH[rank].forEach((step, i) => cues.push({ name: "glint", at: equipped + 40 + i * 50, lead: true, rate: 2 ** ((degree(step) - degree(0)) / 12), vary: 0 }));
      if (hasRunes(rank)) cues.push({ name: "charm", at: equipped + 60, lead: true, vary: 0 });
    }
  }
  return cues;
}
// Putting the weapon away and drawing it again, by hand. A blade that is drawn sings what it has left.
export function handCues(game, away) {
  const kind = weaponKind(game.weapon.rank), sung = away ? null : ringOf(kind, strikeLimit(game));
  return [{ name: away ? "sheathe" : "draw", rate: HAND[kind], vary: 0.03 }, ...(sung ? [{ ...sung, gain: 0.4 }] : [])];
}
