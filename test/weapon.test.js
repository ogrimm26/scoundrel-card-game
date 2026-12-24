import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { weaponArt, weaponKind, hasTassel, hasRunes, floatTiming, nextShineIn, WEAPON_KINDS } from "../src/weapon.js";
import { SHINE_MS, FLOAT_MS, ICON_ORDER } from "../src/weapon-data.js";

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
  }
  for (const kind of ICON_ORDER) assert.ok(existsSync(asset(`shadow_${kind}.png`)), kind);
  const icons = readFileSync(asset("weapon_icons_16.png"));
  assert.equal(icons.readUInt32BE(16), 16 * ICON_ORDER.length);
  assert.equal(FLOAT_MS.length, 2);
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
