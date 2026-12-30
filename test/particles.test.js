import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as all from "../src/particles.js";
import { createSpray } from "../src/particles-view.js";
import { seeded } from "../src/light.js";

const { GLOWS, createSwarm, stepParticle, pixelsOf, auraOf } = all;
const rand = seeded(5), at = { x: 100, y: 200, s: 1, floor: 260, rand };
// Every throw of the game, as fx.js, title.js and scene-view.js make them.
const THROWS = {
  ...Object.fromEntries(["fist", "dagger", "sword", "spear", "greatsword"].map((kind) => [kind, () => all.strike(kind, at)])),
  scratch: () => all.hurt({ ...at, amount: 1 }), blow: () => all.hurt({ ...at, amount: 14 }),
  embers: () => all.embers([[90, 200], [110, 210]], { rand, n: 22 }), ashes: () => all.embers([[90, 200]], { rand, ramp: GLOWS.grey, rise: -0.4 }),
  burst: () => all.burst(at), wisp: () => all.wisp(at), splash: () => all.splash({ ...at, rank: 10 }), shine: () => all.shine({ ...at, w: 100, h: 4 }), clang: () => all.clang(at), ward: () => all.ward(at),
  grit: () => all.grit({ left: 60, right: 140, y: 250, rand }), rubble: () => all.rubble({ w: 195, rand }), gust: () => all.gust({ ...at, h: 90 }), rush: () => all.rush({ w: 195, h: 422, rand }),
  gather: () => all.gather({ ...at, w: 80, h: 120 }), rocket: () => all.rocket({ x: 100, y: 200, top: 40, rand }), stream: () => all.stream(at)
};
const run = (list, seconds, each = () => {}) => { let left = list; for (let t = 0; t < seconds && left.length; t += 1 / 30) { left = left.filter((p) => stepParticle(p, 1 / 30)); left.forEach(each); } return left; };

test("every throw gives a handful of particles that fly, stay sane and are gone within three seconds", () => {
  for (const [name, make] of Object.entries(THROWS)) {
    const list = make();
    assert.ok(list.length > 0 && list.length <= 130, `${name}: ${list.length} at once`);
    const left = run(list, 3, (p) => assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), `${name} flies off the map`));
    assert.equal(left.length, 0, `${name} never ends`);
  }
});

test("particles are whole pixels in the game's own colours, and go from hot to cold without fading", () => {
  const known = new Set(["src/fx.js", "src/ui.css", "src/cards.css", "src/light.js", "tools/cards/STYLE.md", "tools/weapons/flight.py", "tools/potions/heal.py", "tools/fx/bits.py", "tools/cards/make_table.py"]
    .flatMap((f) => { try { return readFileSync(new URL(`../${f}`, import.meta.url), "utf8").toLowerCase().match(/#?[0-9a-f]{6}\b/g) ?? []; } catch { return []; } }).map((c) => c.replace("#", "")));
  const bright = (c) => [1, 3, 5].reduce((n, i) => n + parseInt(c.slice(i, i + 2), 16), 0);
  for (const [name, ramp] of Object.entries(GLOWS)) {
    ramp.forEach((c) => assert.ok(known.has(c.slice(1)), `${name}: ${c} is nowhere else in the game`));
    assert.ok(bright(ramp[0]) > bright(ramp.at(-1)) * 1.3, `${name} doesn't cool`);
  }
  for (const make of Object.values(THROWS)) run(make(), 3, (p) => pixelsOf(p).forEach((r) => {
    assert.ok(r.slice(0, 4).every(Number.isInteger) && r[2] > 0 && r[3] > 0);
    assert.match(r[4], /^#[0-9a-f]{6}$/);
  }));
});

test("sparks hop on the dock and lie still there; nothing falls through it", () => {
  let lay = 0;
  for (const name of ["sword", "blow", "splash", "clang"]) run(THROWS[name](), 3, (p) => { assert.ok(p.y <= 260.001, `${name} fell through`); lay += Boolean(p.lies); });
  assert.ok(lay > 20);
});

test("a move taken back draws its light home to the card", () => {
  const list = THROWS.gather(), last = new Map();
  run(list, 1, (p) => last.set(p, [p.x, p.y]));
  for (const [p, [x, y]] of last) assert.ok(Math.hypot(x - p.to[0], y - p.to[1]) < 45);
});

test("a swarm has its limit, and lets go of what has left the screen", () => {
  const swarm = createSwarm({ most: 50 });
  for (let i = 0; i < 6; i++) swarm.add(THROWS.greatsword());
  assert.equal(swarm.size, 50);
  swarm.clear();
  swarm.add([{ x: 400, y: 10, vx: 0, vy: 0, life: 5, ramp: GLOWS.dust }, { x: 50, y: 10, vx: 0, vy: 0, life: 5, ramp: GLOWS.dust }]);
  swarm.step(0.03, 195, 422);
  assert.equal(swarm.size, 1);
});

test("only an ace, a blade with runes and the great potion give off light of their own", () => {
  const cards = ["♠", "♣", "♥", "♦"].flatMap((suit) => Array.from({ length: 13 }, (_, i) => ({ suit, rank: i + 2 })).filter(({ rank }) => "♠♣".includes(suit) || rank <= 10));
  assert.deepEqual(cards.filter(auraOf).map(({ suit, rank }) => suit + rank).sort(), ["♠14", "♣14", "♥10", "♦10", "♦6"].sort());
  for (const card of cards) { const a = auraOf(card); if (a) { const p = a.make({ x: 50, top: 20, mid: 60, rand }); assert.ok(a.every > 0 && p.life < 2 && p.ramp.length); } }
});

test("without a page, or with motion turned off, nothing is drawn", () => {
  const spray = createSpray(() => { throw new Error("there is no page"); });
  spray.add(THROWS.sword());
  assert.equal(spray.size, 0);
  globalThis.window = { matchMedia: () => ({ matches: true }), innerWidth: 390, innerHeight: 844 };
  try { spray.add(THROWS.sword()); assert.equal(spray.size, 0); } finally { delete globalThis.window; }
});
