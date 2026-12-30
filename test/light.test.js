import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { SCENES, FLAME_SPRITES } from "../src/scene-data.js";
import { RAMPS, BANDS, LOOKS, lookOf, moodOf, sceneLights, createField, lightRows, shadeRows, createAir, stepAir, airPixels, cleanPixels,
  readMap, mapRows, LEVELS, GLOW, WATER } from "../src/light.js";
import { createGame } from "../src/game.js";

const W = 240, H = 200;
const wall = () => { const px = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) px.set(i % 7 ? [0x1b, 0x0f, 0x22, 255] : [0x0a, 0x06, 0x10, 255], i * 4); return px; };
const lights = [{ x: 60, y: 60, r: 70, power: 1, ramp: "torch", flicker: true, seed: 0 }];
const lit = (step, swell = 1) => {
  const field = createField(W, H), out = new Uint8ClampedArray(W * H * 4), src = wall();
  for (let y = 0; y < H; y += step) lightRows(field, y, Math.min(H, y + step), lights);
  for (let y = 0; y < H; y += step) shadeRows(field, src, out, y, Math.min(H, y + step), swell);
  return out;
};

test("every scene has a light of its own, wide and tall", () => {
  assert.deepEqual(Object.keys(LOOKS).sort(), SCENES.map((s) => s.slug).sort());
  for (const { slug } of SCENES) for (const tall of [true, false]) {
    const look = lookOf(slug, tall);
    assert.ok(RAMPS[look.flame], slug);
    assert.ok(look.lantern && look.air, slug);
  }
  for (const [name, ramp] of Object.entries(RAMPS)) {
    assert.equal(ramp.length, 10, name);
    const sums = ramp.map((c) => c[0] + c[1] + c[2]);
    assert.deepEqual(sums, [...sums].sort((a, b) => a - b), `${name} runs dark to bright`);
    assert.deepEqual(ramp[0], [10, 6, 16], `${name} starts in the shared dark`);
  }
});

test("torch and candle light is blue: never as red as the purple cards, never as green as the drowned room", () => {
  for (const name of ["torch", "candle"]) for (const [r, g, b] of RAMPS[name].slice(1)) {
    assert.ok(b > g && g > r, `${name}: ${[r, g, b]}`);
  }
});

test("lighting in slices gives the same picture as lighting at once", () => {
  assert.deepEqual(lit(7), lit(H));
});

test("light keeps to few colours, and leaves the unlit wall and the dark joints alone", () => {
  const out = lit(H), src = wall();
  const colours = new Set();
  for (let p = 0; p < out.length; p += 4) colours.add((out[p] << 16) | (out[p + 1] << 8) | out[p + 2]);
  assert.ok(colours.size <= BANDS * 2, `${colours.size} colours`);
  const corner = (W * H - 2) * 4;
  assert.deepEqual([...out.slice(corner, corner + 3)], [...src.slice(corner, corner + 3)]);
  const at = (x, y) => { const p = (y * W + x) * 4; return out[p] + out[p + 1] + out[p + 2]; };
  let joint = 60 * W + 60; while (joint % 7) joint++;
  let stone = joint + 1;
  assert.ok(at(stone % W, Math.floor(stone / W)) > 3 * at(joint % W, Math.floor(joint / W)));
});

test("the mood follows health by the quarter, low health and the tyrant", () => {
  const game = createGame(() => 0.5);
  const room = [{ suit: "♠", rank: 4 }];
  assert.deepEqual(moodOf({ ...game, room }), { lantern: 1, danger: false, tyrant: false });
  assert.equal(moodOf({ ...game, room, health: 11 }).lantern, 0.75);
  assert.equal(moodOf({ ...game, room, health: 5 }).danger, true);
  assert.equal(moodOf({ ...game, room, health: 0, status: "lost" }).danger, false);
  assert.equal(moodOf({ ...game, room: [{ suit: "♣", rank: 14 }] }).tyrant, true);
  const look = lookOf("ossuary", true);
  const all = (mood) => sceneLights(SCENES[1].tallFlames, FLAME_SPRITES, look, mood);
  assert.ok(all({ lantern: 0.25 }).at(-1).r < all({ lantern: 1 }).at(-1).r);
  assert.ok(all({ tyrant: true }).every((l) => l.ramp === "blood"));
  assert.notEqual(all({}).at(0).ramp, "blood", "the look itself is not changed");
  assert.notEqual(look.extra[0].ramp, "blood");
});

test("sparks and dust stay few, whole and in palette for a long while", () => {
  for (const { slug, tallFlames } of SCENES) {
    const { air: kinds, flame } = lookOf(slug, true);
    const air = createAir(kinds, 240, 480, tallFlames.map((f) => ({ ...f, w: FLAME_SPRITES[f.kind].w })), 3, (x, y) => y > 200);
    const most = Object.values(kinds).reduce((n, k) => n + k.max * 2.5, 0);
    for (let i = 0; i < 1500; i++) {
      stepAir(air, 0.08, i % 300 < 100 ? 2.5 : 1);
      assert.ok(air.specks.length <= most + 3, `${slug}: ${air.specks.length}`);
      for (const [x, y, n, colour] of airPixels(air, flame)) {
        assert.ok(Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(n) && n > 0);
        assert.ok(RAMPS[flame].includes(colour));
      }
    }
    assert.ok(air.specks.length > 0, slug);
  }
});

test("a picture that a private browser hands back a hair off gets its own colours back, and a clean one is left alone", () => {
  const own = [[27, 15, 34], [36, 21, 48], [58, 35, 71], [10, 6, 16], [18, 10, 24]], clean = new Uint8ClampedArray(120 * 90 * 4);
  for (let i = 0; i < clean.length / 4; i++) clean.set(i % 50 ? [...own[(i >> 3) % own.length], 255] : [0, 0, 0, 0], i * 4);
  assert.deepEqual(cleanPixels(clean.slice()), clean);
  let s = 9;
  const noisy = clean.map((v, i) => { s = (s * 1664525 + 1013904223) >>> 0; return i % 4 === 3 || !clean[i - i % 4 + 3] || s % 100 >= 30 ? v : v + (s & 256 ? 1 : -1); });
  assert.notDeepEqual(noisy, clean);
  assert.deepEqual(cleanPixels(noisy), clean);
});

// ---- the light maps ----

// An indexed PNG as the exporter writes them, back to RGBA.
function pixelsOf(name) {
  const b = readFileSync(new URL(`../src/assets/scenes/${name}.png`, import.meta.url)), parts = {};
  for (let at = 8; at < b.length;) { const n = b.readUInt32BE(at), type = b.toString("latin1", at + 4, at + 8); (parts[type] ??= []).push(b.subarray(at + 8, at + 8 + n)); at += n + 12; }
  const head = parts.IHDR[0], w = head.readUInt32BE(0), h = head.readUInt32BE(4), depth = head[8], raw = inflateSync(Buffer.concat(parts.IDAT)), line = Math.ceil(w * depth / 8);
  assert.equal(head[9], 3, `${name} is indexed`);
  const colours = parts.PLTE[0], out = new Uint8ClampedArray(w * h * 4);
  let last = new Uint8Array(line);
  for (let y = 0; y < h; y++) {
    const how = raw[y * (line + 1)], row = Uint8Array.from(raw.subarray(y * (line + 1) + 1, (y + 1) * (line + 1)));
    for (let i = 0; i < line; i++) {
      const a = i ? row[i - 1] : 0, u = last[i], c = i ? last[i - 1] : 0, p = a + u - c;
      const paeth = Math.abs(p - a) <= Math.abs(p - u) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - u) <= Math.abs(p - c) ? u : c;
      row[i] += [0, a, u, a + u >> 1, paeth][how];
    }
    for (let x = 0; x < w; x++) { const k = depth === 8 ? row[x] : row[x * depth >> 3] >> 8 - depth - (x * depth & 7) & (1 << depth) - 1; out.set([...colours.subarray(k * 3, k * 3 + 3), 255], (y * w + x) * 4); }
    last = row;
  }
  return { w, h, rgba: out };
}
const spell = (map) => { const px = new Uint8ClampedArray(map.length * 4); map.forEach((b, i) => px.set([(b >> 4) * 17, (b & 15) * 17, 0, 255], i * 4)); return px; };

test("a light map reads the same when a browser hands it back a hair off", () => {
  const map = Uint8Array.from({ length: 256 }, (_, i) => i);
  assert.deepEqual(readMap(spell(map)), map);
  assert.deepEqual(readMap(spell(map).map((v, i) => i % 4 === 3 ? v : v + (i * 7 % 13) - 6)), map);
});

test("the map says whose light a pixel has: flames waver, a glow does not, and the lantern adds its own", () => {
  const w = 40, h = 40, map = new Uint8Array(w * h), src = new Uint8ClampedArray(w * h * 4), look = lookOf("chapel", true), spots = [{ kind: "candle", x: 5, y: 5, by: 1 }, { kind: "candle", x: 30, y: 5, by: 2 }];
  for (let i = 0; i < w * h; i++) { src.set([0x24, 0x15, 0x30, 255], i * 4); map[i] = (i % w < 13 ? 1 : i % w < 26 ? 2 : GLOW) << 5 | 2 * LEVELS + 4; }
  const measure = (step, more = [], mood = {}) => { const f = createField(w, h); for (let y = 0; y < h; y += step) mapRows(f, map, y, Math.min(h, y + step), more, look, spots, mood); return f; };
  const f = measure(h), shade = (g, swell) => shadeRows(g, src, new Uint8ClampedArray(w * h * 4), 0, h, swell);
  assert.deepEqual(measure(7).level, f.level, "in slices as at once");
  assert.deepEqual([f.near[0], f.near[20], f.near[39]], [1, 2, 0], "each flame brings its own light when it catches");
  const calm = shade(f, 1), flare = shade(f, 1.12);
  assert.notDeepEqual([...flare.slice(0, 3)], [...calm.slice(0, 3)]);
  assert.deepEqual([...flare.slice(39 * 4, 39 * 4 + 3)], [...calm.slice(39 * 4, 39 * 4 + 3)]);
  assert.ok(RAMPS.glass.some((c) => c.join() === [...calm.slice(39 * 4, 39 * 4 + 3)].join()) && RAMPS.candle.some((c) => c.join() === [...calm.slice(0, 3)].join()));
  assert.ok(RAMPS.blood.some((c) => c.join() === [...shade(measure(h, [], { tyrant: true }), 1).slice(0, 3)].join()), "the tyrant turns them all to blood");
  const lantern = [{ x: 20, y: 30, r: 15, power: 0.4, lantern: true }], held = measure(h, lantern);
  assert.ok(held.level[30 * w + 20] > f.level[30 * w + 20] + 1 && held.level[0] === f.level[0]);
});

test("the water moves from frame to frame, and nothing else does", () => {
  const w = 60, h = 20, map = new Uint8Array(w * h), src = new Uint8ClampedArray(w * h * 4), f = createField(w, h);
  for (let i = 0; i < w * h; i++) { src.set(i % 5 ? [0x24, 0x15, 0x30, 255] : [0x0a, 0x06, 0x10, 255], i * 4); map[i] = (i % w > 30 ? WATER : 1) << 5 | 12; }
  mapRows(f, map, 0, h, [], lookOf("drowned", true), [{ x: 1, y: 1, by: 1 }]);
  const [a, b] = [0, 1].map((sway) => shadeRows(f, src, new Uint8ClampedArray(w * h * 4), 0, h, 1, undefined, sway));
  let moved = 0;
  for (let i = 0; i < w * h; i++) { const same = [0, 1, 2].every((k) => a[i * 4 + k] === b[i * 4 + k]); if (!same) { moved++; assert.ok(i % w > 30, `pixel ${i % w}`); } }
  assert.ok(moved > 100);
});

test("every room has few colours, a map that knows its flames, and first rows dark enough for the top bar", () => {
  for (const s of SCENES) for (const [name, spots] of [[s.slug, s.flames], [`${s.slug}_tall`, s.tallFlames]]) {
    const { w, h, rgba } = pixelsOf(name), map = readMap(pixelsOf(`${name}_light`).rgba), used = new Set(), whose = new Set();
    for (let i = 0; i < w * h; i++) { used.add(rgba[i * 4] << 16 | rgba[i * 4 + 1] << 8 | rgba[i * 4 + 2]); whose.add(map[i] >> 5); }
    assert.ok(used.size <= 24, `${name}: ${used.size} colours`);
    for (const f of spots) assert.ok(whose.has(f.by), `${name}: no light from flame ${f.by}`);
    for (const k of whose) assert.ok(k === 0 || k === GLOW || (k === WATER && s.slug === "drowned") || spots.some((f) => f.by === k), `${name}: light from nobody, ${k}`);
    if (h > w) { const top = map.slice(4 * w, 17 * w).reduce((n, b) => n + (b & 31), 0) / (13 * w) / LEVELS; assert.ok(top < 1, `${name}: ${top.toFixed(2)} bands behind the text`); }
  }
});

test("stones catch the light on the edge that faces the flame, and what stands in its way throws a shadow", () => {
  // The area reaches further down than up: there is more bare stone below a flame.
  const isJoint = (px, i) => px[i * 4] === 10 || px[i * 4] === 18;   // the void and the shade above it
  for (const [slug, kind] of [["crypt_gate", "torch"], ["drowned", "torch"], ["throne", "brazier"], ["ossuary", "candle"], ["chapel", "candle"]]) for (const end of ["", "_tall"]) {
    const { w, h, rgba } = pixelsOf(slug + end), map = readMap(pixelsOf(`${slug}${end}_light`).rgba), scene = SCENES.find((s) => s.slug === slug);
    const flame = (end ? scene.tallFlames : scene.flames).find((f) => f.kind === kind), sp = FLAME_SPRITES[kind], fx = flame.x + sp.w / 2, fy = flame.y + sp.h / 2;
    let to = 0, off = 0, n = 0, bright = 0, dark = 0;
    for (let y = Math.max(28, Math.round(fy - 30)); y < fy + 60; y++) for (let x = Math.max(2, Math.round(fx - 44)); x < Math.min(w - 2, fx + 44); x++) {
      const i = y * w + x, v = (map[i] & 31) / LEVELS, far = Math.hypot(x - fx, y - fy);
      if (far > 18 && far < 30 && !isJoint(rgba, i)) { if (v >= 2) bright++; else if (v < 1) dark++; }
      if (Math.abs(x - fx) < 6 || !isJoint(rgba, i) || isJoint(rgba, i - 1) || isJoint(rgba, i + 1)) continue;
      if (slug === "throne" && (map[i - 1] >> 5 === 5 || map[i + 1] >> 5 === 5)) continue;   // the blood-red window behind the throne has a light of its own, and dark lines between its panes
      const side = x > fx ? 1 : -1;   // the stone beyond the joint shows the flame its near edge, the one before it its far edge
      to += map[i + side] & 31; off += map[i - side] & 31; n++;
    }
    // In the ossuary the darkest pixels are mostly sockets, not joints, and candles stand on every side: only its shadows are measured.
    if (slug !== "ossuary") assert.ok(n > 40 && to > off * 1.04, `${slug}${end}: ${n} joints, near edges ${(to / n / LEVELS).toFixed(2)}, far edges ${(off / n / LEVELS).toFixed(2)}`);
    assert.ok(bright > 60 && dark > 60, `${slug}${end}: at one distance from the flame ${bright} pixels are lit and ${dark} lie in shadow`);
  }
});
