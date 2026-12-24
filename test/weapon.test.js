import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { weaponArt, weaponKind, hasTassel, hasRunes, floatTiming, nextShineIn, WEAPON_KINDS, flightPath, wearLevel, tallyMarks,
  EQUIP_FRAMES, EQUIP_FRAME_MS, ICON_ROWS, TALLY_MAX } from "../src/weapon.js";
import { SHINE_MS, FLOAT_MS, TRIM_FRAMES, ICON_ORDER } from "../src/weapon-data.js";

const card = (suit, rank) => ({ suit, rank, id: `${suit}-${rank}` });
const asset = (name) => new URL(`../src/assets/weapon/${name}`, import.meta.url);

test("every diamond 2 to 10 has weapon art, in order dagger, sword, spear, greatsword", () => {
  const order = ["dagger", "sword", "spear", "greatsword"];
  let last = 0;
  for (let rank = 2; rank <= 10; rank++) {
    const art = weaponArt(card("♦", rank));
    assert.ok(art, `${rank}♦`);
    assert.equal(art.kind, weaponKind(rank));
    assert.ok(order.indexOf(art.kind) >= last, "weapons never step down");
    last = order.indexOf(art.kind);
  }
  assert.deepEqual(Object.keys(WEAPON_KINDS).map(Number), [2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(weaponArt(card("♠", 5)), null);
  assert.equal(weaponArt(card("♥", 5)), null);
});

test("each rank only adds: a tassel on the second card of a weapon, runes on 6 and 10", () => {
  assert.deepEqual([2, 3, 4, 5, 6, 7, 8, 9, 10].filter(hasTassel), [3, 5, 6, 8, 10]);
  assert.deepEqual([2, 3, 4, 5, 6, 7, 8, 9, 10].filter(hasRunes), [6, 10]);
});

test("every rank has a still and a shine sheet whose width matches its frame timings", () => {
  for (let rank = 2; rank <= 10; rank++) {
    const pad = String(rank).padStart(2, "0");
    for (const name of [`weapon_${pad}.png`, `weapon_${pad}_shine.png`]) assert.ok(existsSync(asset(name)), name);
    const png = readFileSync(asset(`weapon_${pad}_shine.png`));
    const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
    assert.equal(height, 48);
    assert.equal(width, 48 * SHINE_MS[rank].length, `rank ${rank} frames`);
    // What sways or glows is a layer of its own; the plain weapons have none.
    assert.equal(existsSync(asset(`weapon_${pad}_trim.png`)), hasTassel(rank) || hasRunes(rank), `rank ${rank} trim`);
    if (hasTassel(rank)) assert.equal(readFileSync(asset(`weapon_${pad}_trim.png`)).readUInt32BE(16), 48 * TRIM_FRAMES);
  }
  for (const kind of ICON_ORDER) assert.ok(existsSync(asset(`shadow_${kind}.png`)), kind);
  const icons = readFileSync(asset("weapon_icons_16.png"));
  assert.equal(icons.readUInt32BE(16), 16 * ICON_ORDER.length);
  assert.equal(icons.readUInt32BE(20), 16 * ICON_ROWS.count);
});

test("the hover's steps in the style sheet are the ones the art was timed for", () => {
  const css = readFileSync(new URL("../src/weapon.css", import.meta.url), "utf8");
  const total = FLOAT_MS.reduce((a, b) => a + b);
  let at = 0;
  const steps = FLOAT_MS.map((ms) => { const p = Math.round((at / total) * 1e4) / 100; at += ms; return p; });
  for (const name of ["weapon-float", "weapon-shadow"]) {
    const block = css.slice(css.indexOf(`@keyframes ${name}{`)).split("}}")[0];
    assert.deepEqual([...block.matchAll(/([\d.]+)%\{/g)].map((m) => Number(m[1])), steps, name);
  }
  assert.ok(css.includes(`steps(${TRIM_FRAMES})`));
});

test("a weapon flies from its card to the socket: up first, faster and faster, and there on the last frame", () => {
  const from = { x: 290, y: 275 }, to = { x: 40, y: 770 };
  const path = flightPath(from, to);
  assert.equal(path.length, EQUIP_FRAMES);
  assert.ok(EQUIP_FRAMES * EQUIP_FRAME_MS <= 200, "it lands within a fifth of a second");
  assert.ok(path[0].y < from.y && path[1].y < path[0].y, "it leaps off the card on the very first frame");
  assert.deepEqual(path.at(-1), to);
  const step = (k) => Math.hypot(path[k].x - path[k - 1].x, path[k].y - path[k - 1].y);
  for (let k = 4; k < EQUIP_FRAMES - 1; k++) assert.ok(step(k) > step(k - 1) * 0.8, `frame ${k} does not dawdle`);
  // What it leaves in the air behind it stands where it was half a frame and a frame before.
  assert.deepEqual(flightPath(from, to, 1).slice(1), path.slice(0, -1));
});

test("each weapon's flight and the icon's own sheet have the frames fx.js plays", () => {
  const size = (name) => { const png = readFileSync(new URL(`../src/assets/fx/${name}.png`, import.meta.url)); return [png.readUInt32BE(16), png.readUInt32BE(20)]; };
  for (let rank = 2; rank <= 10; rank++) assert.deepEqual(size(`spin_${String(rank).padStart(2, "0")}`), [64 * EQUIP_FRAMES, 64 * 3]);
  assert.deepEqual(size("blade"), [24 * 22, 24 * ICON_ORDER.length]);
  assert.deepEqual(size("clank"), [64 * 6, 64 * 2]);
  assert.deepEqual(size("ward"), [96 * 6, 96]);
});

test("wear grows gently and stops, and the tally is struck through at every fifth kill", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 12].map(wearLevel), [0, 1, 1, 2, 2, 3, 3, 3]);
  assert.deepEqual(tallyMarks(0), []);
  assert.deepEqual(tallyMarks(4).map((m) => m.across), [false, false, false, false]);
  assert.deepEqual(tallyMarks(5).map((m) => m.across), [false, false, false, false, true]);
  assert.equal(tallyMarks(30).length, TALLY_MAX);
  assert.ok(tallyMarks(10).every((m) => m.x >= -1 && m.x <= 23), "all of it fits on the socket");
});

test("the float keeps each card's own phase across re-renders and stays within ±10% of the period", () => {
  const a = floatTiming("♦-7", 1000, 1500), b = floatTiming("♦-7", 1000 + a.period, 1500);
  assert.equal(a.period, b.period);
  assert.equal(a.delay, b.delay);
  for (let r = 2; r <= 10; r++) {
    const { period, delay } = floatTiming(`♦-${r}`, 12345, 1500);
    assert.ok(period >= 1350 && period <= 1650);
    assert.ok(delay <= 0 && delay > -period);
  }
  assert.notEqual(floatTiming("♦-2", 0).delay, floatTiming("♦-3", 0).delay);
});

test("shines come every 3 to 6 seconds", () => {
  assert.equal(nextShineIn(() => 0), 3000);
  assert.ok(nextShineIn(() => 0.9999) < 6000);
});
