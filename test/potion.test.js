import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { potionArt, potionTier, potionPhase, idleDelay, POTION_FRAMES, POTION_FRAME_MS, POTION_LOOP_MS,
  heartsFor, pipFillsAt, burstRow, stopperRow, BOIL_MS, HEART_FRAMES, HEART_FRAME_MS, HEART_SPREAD_MS } from "../src/potion.js";

const card = (suit, rank) => ({ suit, rank, id: `${suit}-${rank}` });

test("every heart from 2 to 10 has potion art, in the right tier; nothing else does", () => {
  const tiers = {};
  for (let rank = 2; rank <= 10; rank++) {
    const art = potionArt(card("♥", rank));
    assert.ok(art, `${rank}♥`);
    assert.equal(art.rank, rank);
    tiers[rank] = art.tier;
  }
  assert.deepEqual(tiers, { 2: "draught", 3: "draught", 4: "draught", 5: "tonic", 6: "tonic", 7: "tonic",
    8: "elixir", 9: "elixir", 10: "panacea" });
  for (const suit of ["♠", "♣", "♦"]) assert.equal(potionArt(card(suit, 5)), null);
  assert.equal(potionArt(null), null);
  assert.equal(potionTier(11), null);
});

const sizeOf = (name) => {
  const png = readFileSync(new URL(`../src/assets/${name}.png`, import.meta.url));
  assert.equal(png.toString("latin1", 1, 4), "PNG", name);
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
};

test("each potion has a strip of idle frames and one of four frames for its end, 48 px square", () => {
  for (let rank = 2; rank <= 10; rank++) {
    const name = `potion/potion_${String(rank).padStart(2, "0")}`;
    assert.deepEqual(sizeOf(`${name}_idle`), [48 * POTION_FRAMES, 48], `rank ${rank}`);
    assert.deepEqual(sizeOf(`${name}_pop`), [48 * 4, 48], `rank ${rank}`);
  }
  const css = readFileSync(new URL("../src/potion.css", import.meta.url), "utf8");
  assert.ok(css.includes(`potion-idle ${POTION_LOOP_MS / 1000}s steps(${POTION_FRAMES})`), "the page plays every frame of it");
});

test("the splash, the stopper, the hearts and the ash are the sizes fx.js cuts them by", () => {
  assert.deepEqual(sizeOf("fx/burst"), [96 * 6, 96 * 4]);
  assert.deepEqual(sizeOf("fx/stopper"), [16 * 4, 16 * 3]);
  assert.deepEqual(sizeOf("fx/hearts"), [16 * 6, 16]);
  assert.deepEqual(sizeOf("fx/swell"), [25 * 5, 25]);
  assert.deepEqual(sizeOf("fx/fizzle"), [64 * 8, 64]);
  assert.deepEqual([2, 4, 5, 7, 8, 9, 10].map(burstRow), [0, 0, 1, 1, 2, 2, 3]);
  assert.deepEqual([2, 4, 5, 7, 8, 9, 10].map(stopperRow), [0, 0, 0, 0, 1, 1, 2]);
});

test("a potion's hearts fill every pip it heals, left to right, and all of it is quick", () => {
  let last = 0;
  for (let rank = 2; rank <= 10; rank++) {
    for (let gained = 1; gained <= rank; gained++) {
      const from = 20 - gained, hearts = heartsFor(rank, from, 20);
      assert.deepEqual([...new Set(hearts.map((h) => h.pip))], Array.from({ length: gained }, (_, i) => from + i));
      const fills = Array.from({ length: gained }, (_, i) => pipFillsAt(hearts, from + i));
      assert.deepEqual(fills, [...fills].sort((a, b) => a - b));
      assert.ok(fills[0] >= 200 && fills.at(-1) <= BOIL_MS + HEART_SPREAD_MS + HEART_FRAMES * HEART_FRAME_MS, `${rank}: ${fills}`);
    }
    const n = heartsFor(rank, 0, rank).length;
    assert.ok(n > last, "a bigger potion, more hearts");
    last = n;
  }
});

test("the idle runs in step with the grunt's 200 ms beat and ranks 2 to 9 start on different frames", () => {
  assert.equal(200 % POTION_FRAME_MS, 0);
  assert.equal(POTION_LOOP_MS, 3200);
  const phases = [2, 3, 4, 5, 6, 7, 8, 9].map(potionPhase);
  assert.equal(new Set(phases).size, 8);
  for (const p of phases) assert.ok(p >= 0 && p < POTION_FRAMES);
});

test("the idle delay comes from one clock, so a re-render carries the loop on instead of restarting it", () => {
  for (const rank of [2, 6, 10]) {
    for (const now of [0, 137, 999.6, 12345]) {
      const d = idleDelay(rank, now);
      assert.ok(d <= 0 && d > -POTION_LOOP_MS, `${rank} at ${now}: ${d}`);
      // one frame's time later the same card is one frame further on, modulo the loop
      const later = idleDelay(rank, now + POTION_FRAME_MS);
      assert.equal(((later - d) % POTION_LOOP_MS + POTION_LOOP_MS) % POTION_LOOP_MS, POTION_LOOP_MS - POTION_FRAME_MS);
    }
  }
  // two different ranks rendered at the same moment are whole frames apart
  const gap = idleDelay(3, 500) - idleDelay(2, 500);
  assert.equal(((gap % POTION_FRAME_MS) + POTION_FRAME_MS) % POTION_FRAME_MS, 0);
});
