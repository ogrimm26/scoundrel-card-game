// Coloured, banded torchlight for the dungeon scenes. Pure: it turns a scene's own pixels into a lit copy and
// moves the sparks and dust, so the same code runs in the game and in the tests. atmosphere.js draws the result.
//
// Light never blends smoothly. Each pixel falls in one of six bands, the band picks a colour from a hand-set
// ramp, and only the seam between two bands is dithered. Joints and openings stay dark, so the stones stand out.

const hex = (s) => s.split(" ").map((c) => [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16)));

// Dark to bright, ten steps each. All share the scenes' void at the dark end, so the rooms stay one world.
// Torches burn in the blue of the weapons' steel and candles in a paler one, kept well off the cards' purple and the drowned
// room's teal; blood is the crimson of the skeletons' cloaks. A room is never brighter in colour than what stands before it.
export const RAMPS = {
  torch: hex("0a0610 0c0e1e 151a30 1e2a48 2a3c62 38527f 4a6ea0 6a91c0 97b8dc e4f1fd"),
  candle: hex("0a0610 0e101f 1a1c31 272d49 384364 505f82 6f81a3 92a3c2 b7c4da f0f4fb"),
  drowned: hex("0a0610 0d0c1b 121627 182739 1f3b49 2a565c 3d776f 5f9d8a 93c5ac d6f0d8"),
  glass: hex("0a0610 140a1b 211129 371c3f 542a56 783b69 a0527c c87289 e79c98 f9d3b6"),
  blood: hex("0a0610 160916 260e1f 3c1527 561f30 74283b 9c3d4c c25f55 e79a74 ffdfa8")
};
export const BANDS = 6;

// The scenes' stone colours from darkest to lightest, and how far each band lifts them.
const STONE = hex("0a0610 120a18 1b0f22 241530 2e1b3a 3a2347 59406a");
const LIFT = [0, 0.35, 0.95, 1.1, 1.2, 1.25, 1.1];
// What is not stone climbs a ramp of its own as the light on it grows, and takes on a little of the light's colour.
const OWN = ["5d5a73 a08f8c dccfb6 f6eedb fffaf0", "5b4a72 8a78a0 b9a9cc e2d8ec fffaf0", "4a1a2c 74283b 9c3d4c c8424f f2907f ffd0a8", "23302e 3a5147 587560 86a478 c2d39a", "8e6a34 cba352 f6e3a4 fffaf0"].map(hex);
const CLIMB = [0, 0.35, 0.8, 1.3, 1.9, 2.5];
const same = (a, r, g, b) => a[0] === r && a[1] === g && a[2] === b;

function litColour([r, g, b], band, ramp) {
  if (band === 0) return [r, g, b];
  const i = STONE.findIndex((s) => same(s, r, g, b));
  if (i >= 0) return ramp[Math.min(8, Math.round(i + band * LIFT[i] * 0.8))];
  const own = OWN.find((o) => o.some((s) => same(s, r, g, b)));
  const c = own ? own[Math.min(own.length - 1, Math.round(own.findIndex((s) => same(s, r, g, b)) + CLIMB[band]))] : [r, g, b];
  const most = Math.max(...ramp[8]), k = 0.4 * Math.min(1, band / 3);
  return c.map((v, j) => Math.min(255, Math.round(v * (1 - k + k * ramp[8][j] / most) / 4) * 4));
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);
const SEAM = 0.32;   // how much of a band is spent dithering into the next
const CUT = 0.1;     // the same where a light map gives each stone a light of its own: the seams run along the stones there

const REACH = { torch: 82, candle: 50, brazier: 90 };

// Light on rough stone has a ragged rim, not a compass circle: the reach swells and dips around each flame,
// and each small patch of wall catches a little more or less of it.
const ragged = (dx, dy, seed) => { const a = Math.atan2(dy, dx); return 1 + 0.07 * Math.sin(a * 3 + seed) + 0.05 * Math.sin(a * 5 - seed * 2) + 0.035 * Math.sin(a * 9 + seed * 3); };
const patch = (x, y) => { const n = Math.imul((x >> 3) * 73856093 ^ (y >> 2) * 19349663, 1274126177) >>> 0; return (n / 4294967296 - 0.5) * 0.07; };

// The lights of one scene. extra: lights with no flame, like a window. mood: { lantern: 0 to 1, tyrant }.
export function sceneLights(flames, sprites, look, mood = {}) {
  const lights = flames.map((f, i) => ({
    x: f.x + sprites[f.kind].w / 2, y: f.y + sprites[f.kind].h / 2 - 3, r: REACH[f.kind], power: (f.kind === "candle" ? 0.5 : 1) * (look.power ?? 1), sy: 1.15, seed: i * 1.7,
    ramp: look.flame, flicker: true, id: i + 1
  }));
  for (const e of look.extra ?? []) lights.push({ ...e });
  // The tyrant turns every flame to blood. In a room that burns red already, they flare up instead.
  if (mood.tyrant) for (const l of lights) {
    if (look.flame === "blood") { l.r *= 1.2; l.power *= l.flicker ? 1 : 1.5; }
    l.ramp = "blood";
  }
  // The player's own lantern, held low in front: the dark closes in as health runs out.
  if (look.lantern) lights.push({ ...look.lantern, lantern: true, r: look.lantern.r * (0.45 + 0.55 * (mood.lantern ?? 1)), power: 0.42, ramp: mood.tyrant ? "blood" : look.lantern.ramp ?? look.flame });
  return lights;
}

// Lighting is split in two so a phone never stalls on it. lightRows measures how much light reaches each pixel
// and whose it is, a few rows at a time. shadeRows then turns that into colours, once for each flicker frame.
export const createField = (w, h) => ({ w, h, level: new Float32Array(w * h), from: new Uint8Array(w * h), near: new Uint8Array(w * h), seam: SEAM });
const FLICKERS = 128, RIPPLES = 64;   // in from: this pixel's light comes from a flame, so it wavers; this pixel is water, so it moves
// near: the flame (1, 2, ...) that gives a pixel most, or 0 where none reaches.

// dim: { from, to, k } fades the light to k of itself between two rows, so the walls never outshine the cards.
// It also keeps the first rows darker, where the top bar's text lies straight on the wall.
const SKY = { from: 28, to: 44, k: 0.45 };
export function lightRows(field, y0, y1, lights, dim = null) {
  const { w, level, from, near } = field;
  for (let y = y0; y < y1; y++) {
    const slope = ({ from: a, to: b }) => Math.max(0, Math.min(1, (y - a) / (b - a)));
    const fade = dim ? (1 - (1 - dim.k) * slope(dim)) * (SKY.k + (1 - SKY.k) * slope(SKY)) : 1;
    for (let x = 0; x < w; x++) {
      let sum = 0, best = 0, main = null, flame = 0, id = 0;
      for (const l of lights) {
        const dx = (x + 0.5 - l.x) / (l.sx ?? 1), dy = (y + 0.5 - l.y) / (l.sy ?? 1);
        const d2 = dx * dx + dy * dy;
        if (d2 >= l.r * l.r * 1.35) continue;
        const v = l.power * (1 - Math.sqrt(d2) / (l.r * ragged(dx, dy, l.seed ?? 0)));
        if (v <= 0) continue;
        sum += v;
        if (v > best) { best = v; main = l; }
        if (l.id && v > flame) { flame = v; id = l.id; }
      }
      const p = y * w + x;
      level[p] = main ? (sum * fade + (main.flicker && best > 0.1 ? patch(x, y) : 0)) * BANDS : 0;
      from[p] = main ? RAMP_ID[main.ramp] | (main.flicker ? FLICKERS : 0) : 0;
      near[p] = id;
    }
  }
}

// The light map of a scene (<name>_light.png, from tools/backgrounds): the flames' light as it falls on this very wall, worked out
// in the round by the painter, with each stone's worn edges, its hollows and every shadow in it. One byte a pixel: how much,
// in LEVELS steps to a band, and in the top three bits whose it is: 0 the room's own dimness, 1 to 4 a flame or a group that
// stands together, 5 a glow that never wavers (a window, a far passage), 6 water, which mirrors the flames.
// Without the map (a lost picture) lightRows works from the distance to the flames alone, as if every wall were flat.
export const LEVELS = 5, GLOW = 5, WATER = 6;
// The byte is spelled out in the picture's colours, red its first half and green its second, 17 apart: so far that a browser
// that hands pictures back a hair off (cleanPixels) changes nothing.
export function readMap(rgba) {
  const map = new Uint8Array(rgba.length / 4);
  for (let i = 0, p = 0; i < map.length; i++, p += 4) map[i] = Math.round(rgba[p] / 17) << 4 | Math.round(rgba[p + 1] / 17);
  return map;
}
// lights: sceneLights(); only those that are not in the map (the lantern) are measured here. spots: the scene's flames.
export function mapRows(field, map, y0, y1, lights, look, spots, mood = {}) {
  const { w, level, from, near } = field, rest = lights.filter((l) => l.lantern);
  field.seam = CUT;
  const flame = RAMP_ID[mood.tyrant ? "blood" : look.flame], glow = RAMP_ID[mood.tyrant ? "blood" : look.glow ?? look.flame];
  const head = Array.from({ length: 8 }, (_, by) => spots.findIndex((f) => f.by === by) + 1);
  const gain = (mood.tyrant && look.flame === "blood" ? 1.12 : 1) / LEVELS;
  for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x, by = map[p] >> 5;
    let v = (map[p] & 31) * gain;
    for (const l of rest) {
      const dx = (x + 0.5 - l.x) / (l.sx ?? 1), dy = (y + 0.5 - l.y) / (l.sy ?? 1), d2 = dx * dx + dy * dy;
      if (d2 < l.r * l.r) v += l.power * BANDS * (1 - Math.sqrt(d2) / l.r) * (0.35 + 0.65 * Math.min(1, v));   // it can't see into a hollow that the room's own light misses
    }
    level[p] = v;
    from[p] = by === GLOW ? glow : by === WATER ? flame | FLICKERS | RIPPLES : flame | (by ? FLICKERS : 0);
    near[p] = head[by];
  }
}

// When the light of a room changes it spreads from the flames in stages, with a dithered rim, and does not cut. out gets
// each pixel's turn: what a flame lights up first, the far corners last.
export const STAGES = 4;
export function spreadRows(field, out, y0, y1) {
  const { w, level } = field;
  for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, v = level[i] + BAYER[(y & 3) * 4 + (x & 3)] * 1.3;
    out[i] = v > 3.6 ? 0 : v > 2.1 ? 1 : v > 1 ? 2 : 3;
  }
  return out;
}

// Flames that stand together are lit together, and so are those that share one light in the map (by). Gives each flame its place in
// the order: the clusters from left to right, the near ones (lower on the screen) after the far.
export function flameOrder(spots) {
  const groups = [];
  for (const f of spots) {
    const g = groups.find((g) => f.by ? g.all[0].by === f.by : Math.abs(g.x - f.x) < 14 && Math.abs(g.y - f.y) < 14);
    if (g) g.all.push(f); else groups.push({ x: f.x, y: f.y, all: [f] });
  }
  groups.sort((a, b) => Math.abs(a.y - b.y) > 30 ? a.y - b.y : a.x - b.x);
  return spots.map((f) => groups.findIndex((g) => g.all.includes(f)));
}
// The same turns for a room that is lit flame by flame: each flame's own light when it catches, the rest after the last.
export function arrivalRows(field, turns, order, out, y0, y1) {
  const { w, near } = field, last = Math.max(...order) + 1;
  for (let i = y0 * w; i < y1 * w; i++) out[i] = near[i] && turns[i] < 2 ? order[near[i] - 1] : last + Math.max(0, turns[i] - 2);
  return out;
}

// src and out are RGBA. swell makes the flames' light a little stronger or weaker than it was measured. sway: which way the water has
// moved in this frame, 1, -1 or 0: its rows slip past each other by a pixel or two, so the mirrored flames break up and mend.
export function shadeRows(field, src, out, y0, y1, swell = 1, memo = new Map(), sway = 0) {
  const { w, h, level, from, seam } = field;
  for (let y = y0; y < y1; y++) {
    const slip = sway * (y >> 1 & 1 ? -1 : 1) * (y * 2 > h ? 2 : 1);
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      let i = y * w + x;
      if (slip && from[i] & RIPPLES && x + slip >= 0 && x + slip < w && from[i + slip] & RIPPLES) i += slip;
      const p = i * 4, id = from[i] & 63;
      const lit = level[i] * (from[i] & FLICKERS ? swell : 1) + BAYER[(y & 3) * 4 + (x & 3)] * seam;
      const band = id ? Math.max(0, Math.min(BANDS - 1, Math.floor(lit))) : 0;
      const key = ((src[p] << 16) | (src[p + 1] << 8) | src[p + 2]) * 64 + band * 8 + id;
      let c = memo.get(key);
      if (!c) memo.set(key, c = litColour([src[p], src[p + 1], src[p + 2]], band, RAMPS[RAMP_NAMES[id]]));
      out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = 255;
    }
  }
  return out;
}
const RAMP_NAMES = [null, ...Object.keys(RAMPS)];
const RAMP_ID = Object.fromEntries(RAMP_NAMES.map((name, i) => [name, i]));

// Some browsers (Brave, private windows) hand pictures back with every few pixels a hair off, so that nobody can tell the device by
// them. The light looks each colour up, and would speckle: so what is nearly one of the picture's own colours becomes it again.
const MOST_COLOURS = 24, HAIR = 4, LOOK_AT = 8000;   // no sheet has more colours than this, nor two that are this close. Pixels looked at to tell
export function cleanPixels(rgba) {
  const at = (p) => (rgba[p] << 16) | (rgba[p + 1] << 8) | rgba[p + 2], some = new Set();
  for (let p = 0, on = 4 * Math.max(1, Math.floor(rgba.length / 4 / LOOK_AT)); p < rgba.length && some.size <= MOST_COLOURS; p += on) if (rgba[p + 3]) some.add(at(p));
  if (some.size <= MOST_COLOURS) return rgba;
  const count = new Map(), own = [], to = new Map();
  for (let p = 0; p < rgba.length; p += 4) if (rgba[p + 3]) count.set(at(p), (count.get(at(p)) ?? 0) + 1);
  for (const [c] of [...count].sort((a, b) => b[1] - a[1])) {
    const near = own.find((o) => [16, 8, 0].every((k) => Math.abs((o >> k & 255) - (c >> k & 255)) < HAIR));
    if (near === undefined) own.push(c);
    to.set(c, near ?? c);
  }
  for (let p = 0; p < rgba.length; p += 4) if (rgba[p + 3]) { const c = to.get(at(p)); rgba[p] = c >> 16; rgba[p + 1] = c >> 8 & 255; rgba[p + 2] = c & 255; }
  return rgba;
}

// The flame sprites are drawn in crimson. A hot core in the light's own ramp ties each flame to what it lights.
const FLAME_STEPS = new Map([["9c3d4c", 5], ["c8424f", 6], ["f2907f", 8], ["f6eedb", 9], ["fffaf0", 9]]);
export function heatFlames(rgba, ramp) {
  const out = new Uint8ClampedArray(rgba);
  for (let p = 0; p < out.length; p += 4) {
    if (!out[p + 3]) continue;
    const step = FLAME_STEPS.get([0, 1, 2].map((i) => out[p + i].toString(16).padStart(2, "0")).join(""));
    if (step) [out[p], out[p + 1], out[p + 2]] = RAMPS[ramp][step];
  }
  return out;
}

export const rgb = ([r, g, b]) => `rgb(${r},${g},${b})`;

// ---- sparks and dust: single pixels, moved in whole steps ----

// A small seeded generator, so a scene's air can be replayed in a test.
export function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

const spawn = {
  ember(rand, w, h, flames) {
    const f = flames[Math.floor(rand() * flames.length)];
    return { kind: "ember", x: f.x + f.w * (0.25 + rand() * 0.5), y: f.y + 2, vx: (rand() - 0.5) * 5, vy: -(9 + rand() * 13), age: 0, life: 1.3 + rand() * 1.8, phase: rand() * 6 };
  },
  mote(rand, w, h) {
    return { kind: "mote", x: rand() * w, y: rand() * h, vx: (rand() - 0.5) * 3, vy: -1 - rand() * 2.5, age: 0, life: 4 + rand() * 5, phase: rand() * 6 };
  },
  // from: where drops gather, [x0, x1, y]; onto: the rows of water they fall on. Half of them fall there.
  drip(rand, w, h, flames, { from, onto }) {
    const here = from && rand() < 0.6;
    return { kind: "drip", x: here ? Math.round(from[0] + rand() * (from[1] - from[0])) : Math.round(w * (0.2 + rand() * 0.6)), y: here ? from[2] : h * 0.02, vx: 0, vy: 95, age: 0, life: 9,
      floor: here ? Math.round(onto[0] + rand() * (onto[1] - onto[0])) : h * (0.33 + rand() * 0.62), phase: 0 };
  },
  // Light broken up on the water, in dashes under the flames.
  shimmer(rand, w, h, flames) {
    const f = flames[Math.floor(rand() * flames.length)];
    const y = h * (0.34 + rand() * 0.62);
    return { kind: "shimmer", x: f.x + f.w / 2 + (w / 2 - f.x) * (0.25 + rand() * 0.45) + (rand() - 0.5) * 26, y, vx: 0, vy: 0, age: 0, life: 0.5 + rand() * 0.9, size: 2 + Math.floor(rand() * 7), phase: 0 };
  },
  ash(rand, w, h) {
    return { kind: "ash", x: rand() * w, y: -2, vx: 2 + rand() * 4, vy: 9 + rand() * 9, age: 0, life: 40, phase: rand() * 6 };
  }
};

const DROP_RINGS = 0.72;   // how long a drop's rings last, in seconds

// water(x, y): whether there is open water there. Shimmer and drops keep to it.
export function createAir(kinds, w, h, flames, seed = 7, water = () => true) {
  const rand = seeded(seed);
  const air = { kinds, w, h, flames, rand, water, specks: [] };
  // Start in mid flow, not from an empty room.
  for (let i = 0; i < 40; i++) stepAir(air, 0.1);
  return air;
}

export function stepAir(air, dt, rush = 1) {
  const { rand, w, h, flames } = air;
  for (const [kind, { max, rate }] of Object.entries(air.kinds)) {
    if (kind === "ember" && !flames.length) continue;
    const alive = air.specks.reduce((n, s) => n + (s.kind === kind), 0);
    for (let due = rate * rush * dt + rand(), room = max * rush - alive; due >= 1 && room > 0; due--, room--) {
      const s = spawn[kind](rand, w, h, flames, air.kinds[kind]);
      if ((kind === "shimmer" || kind === "drip") && !air.water(Math.round(s.x), Math.round(s.floor ?? s.y))) continue;
      air.specks.push(s);
    }
  }
  for (const s of air.specks) {
    s.age += dt;
    if (s.rest) continue;
    s.x += (s.vx + Math.sin(s.age * 3 + s.phase) * (s.vy === 0 || s.kind === "drip" ? 0 : 5)) * dt;
    s.y += s.vy * dt * (s.kind === "ember" ? rush : 1);
    if (s.kind === "drip" && s.y >= s.floor) { s.y = s.floor; s.rest = true; s.life = s.age + DROP_RINGS; }
  }
  air.specks = air.specks.filter((s) => s.age < s.life && s.y < h + 2 && s.y > -4);
}

// The pixels to draw now, as [x, y, width, colour] runs. Specks fade by stepping down the ramp, never by opacity.
export function airPixels(air, ramp) {
  const c = RAMPS[ramp];
  const out = [];
  for (const s of air.specks) {
    const x = Math.round(s.x), y = Math.round(s.y), t = s.age / s.life;
    if (s.kind === "ember") out.push([x, y, 1, c[t < 0.35 ? 9 : t < 0.65 ? 8 : t < 0.85 ? 6 : 4]]);
    else if (s.kind === "mote") out.push([x, y, 1, c[t < 0.15 || t > 0.85 ? 4 : Math.sin(s.age * 2 + s.phase) > 0.3 ? 7 : 5]]);
    else if (s.kind === "shimmer") { const n = t < 0.2 || t > 0.8 ? s.size >> 1 : s.size; out.push([x - (n >> 1), y, Math.max(1, n), c[t < 0.2 || t > 0.8 ? 4 : s.y < air.h * 0.6 ? 7 : 5]]); }
    else if (s.kind === "ash") out.push([x, y, 1, c[Math.sin(s.age * 4 + s.phase) > 0 ? 6 : 4]]);
    else if (!s.rest) out.push([x, y, 1, c[7]], [x, y - 1, 1, c[5]]);
    else {   // a drop lands: it splashes up, then two rings widen over the water, one after the other
      const n = Math.max(0, Math.floor((s.age - (s.life - DROP_RINGS)) / 0.08));
      if (n < 3) out.push([x, y - [2, 4, 1][n], 1, c[9]], [x - 1 - n, y - [1, 2, 0][n], 1, c[7]], [x + 1 + n, y - [1, 2, 0][n], 1, c[7]]);
      for (const m of [n, n - 3]) {
        const r = m * 2 + 2;
        if (m < 0 || r > 12) continue;
        const k = c[r < 5 ? 8 : r < 9 ? 6 : 4];
        out.push([x - r - 1, y, 2, k], [x + r, y, 2, k]);
        if (r > 2) out.push([x - r + 2, y + 1, r * 2 - 3, k]);
      }
    }
  }
  return out;
}

const CARDS = { from: 92, to: 150, k: 0.62 };   // the rows of an upright scene that lie beside the cards

// What each scene's air and light are like. Positions are in scene pixels, wide and tall.
export const LOOKS = {
  crypt_gate: { flame: "torch", air: { ember: { max: 12, rate: 5 }, mote: { max: 14, rate: 4 } },
    wide: { lantern: { x: 240, y: 262, r: 170, sx: 1.5, sy: 0.8 }, extra: [{ x: 240, y: 120, r: 480, power: 0.36, ramp: "torch", sy: 0.7 }] }, tall: { dim: CARDS, lantern: { x: 120, y: 400, r: 280, sy: 1.1 } } },
  ossuary: { flame: "candle", air: { mote: { max: 26, rate: 6 }, ember: { max: 4, rate: 1 } },
    wide: { lantern: { x: 240, y: 262, r: 170, sx: 1.5, sy: 0.8 }, extra: [{ x: 240, y: 130, r: 210, power: 0.34, ramp: "candle", sy: 0.8 }] },
    tall: { dim: CARDS, lantern: { x: 120, y: 400, r: 280, sy: 1.1 }, extra: [{ x: 120, y: 78, r: 190, power: 0.66, ramp: "candle" }] } },
  // Its drops gather on the cage and fall in the gap between the cards.
  drowned: { flame: "drowned", power: 0.78, air: { shimmer: { max: 46, rate: 90 }, drip: { max: 3, rate: 1.5, from: [234, 246, 60], onto: [182, 208] }, mote: { max: 12, rate: 3 }, ember: { max: 5, rate: 2 } },
    wide: { lantern: { x: 240, y: 262, r: 170, sx: 1.5, sy: 0.8 }, extra: [{ x: 240, y: 110, r: 480, power: 0.36, ramp: "drowned", sy: 0.7 }] },
    tall: { air: { shimmer: { max: 46, rate: 90 }, drip: { max: 3, rate: 1.5, from: [118, 122, 76], onto: [204, 211] }, mote: { max: 12, rate: 3 }, ember: { max: 5, rate: 2 } },
      dim: CARDS, lantern: { x: 120, y: 400, r: 280, sy: 1.1 }, extra: [{ x: 120, y: 150, r: 330, power: 0.24, ramp: "drowned" }] } },
  chapel: { flame: "candle", glow: "glass", air: { mote: { max: 30, rate: 7 }, ember: { max: 7, rate: 1.6 } },
    wide: { lantern: { x: 240, y: 262, r: 170, sx: 1.5, sy: 0.8 }, extra: [{ x: 240, y: 70, r: 110, power: 0.8, ramp: "glass", sy: 1.2 }, { x: 240, y: 170, r: 480, power: 0.36, ramp: "candle", sy: 0.6 }] },
    tall: { dim: CARDS, lantern: { x: 120, y: 400, r: 280, sy: 1.1 }, extra: [{ x: 120, y: 62, r: 95, power: 0.85, ramp: "glass", sy: 1.35 }] } },
  throne: { flame: "blood", air: { ember: { max: 26, rate: 11 }, ash: { max: 10, rate: 2 } },
    wide: { lantern: { x: 240, y: 262, r: 170, sx: 1.5, sy: 0.8 }, extra: [{ x: 240, y: 120, r: 90, power: 0.3, ramp: "blood" }, { x: 240, y: 130, r: 480, power: 0.3, ramp: "blood", sy: 0.7 }] },
    tall: { dim: { from: 84, to: 104, k: 0.5 }, lantern: { x: 120, y: 400, r: 280, sy: 1.1 }, extra: [{ x: 120, y: 60, r: 130, power: 0.2, ramp: "blood" }] } }
};

export const lookOf = (slug, tall) => { const { wide, tall: up, ...rest } = LOOKS[slug]; return { ...rest, ...(tall ? up : wide) }; };

// How the game's state changes the light. Only big moments do: low health and the tyrant.
export const LOW_HEALTH = 5;
const tyrant = (c) => c?.rank === 14 && (c.suit === "♠" || c.suit === "♣");
export function moodOf(game) {
  const playing = game.status === "playing";
  return {
    lantern: Math.max(0, Math.min(1, Math.ceil((game.health / game.maxHealth) * 4) / 4)),
    danger: playing && game.health > 0 && game.health <= LOW_HEALTH,
    // The tyrant who fells you keeps the room: it burns on in his colour behind the end screen.
    tyrant: playing ? game.room.some(tyrant) : game.status === "lost" && tyrant(game.discard.at(-1))
  };
}
