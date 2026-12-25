import test from "node:test";
import assert from "node:assert/strict";
import { SCENES, FLAME_SPRITES } from "../src/scene-data.js";
import { RAMPS, BANDS, LOOKS, lookOf, moodOf, sceneLights, createField, lightRows, shadeRows, createAir, stepAir, airPixels, cleanPixels } from "../src/light.js";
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
