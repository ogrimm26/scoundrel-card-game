import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { potionArt, potionTier, potionPhase, idleDelay, POTION_FRAMES, POTION_FRAME_MS, POTION_LOOP_MS } from "../src/potion.js";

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

test("each potion sheet is a PNG strip of 8 frames, 48 px square", () => {
  for (let rank = 2; rank <= 10; rank++) {
    const png = readFileSync(new URL(`../src/assets/potion/potion_${String(rank).padStart(2, "0")}_idle.png`, import.meta.url));
    assert.equal(png.toString("latin1", 1, 4), "PNG", `rank ${rank}`);
    assert.equal(png.readUInt32BE(16), 48 * POTION_FRAMES, `width of rank ${rank}`);
    assert.equal(png.readUInt32BE(20), 48, `height of rank ${rank}`);
  }
});

test("the idle runs on the grunt's 200 ms beat and ranks 2 to 9 start on different frames", () => {
  assert.equal(POTION_FRAME_MS, 200);
  assert.equal(POTION_LOOP_MS, 1600);
  const phases = [2, 3, 4, 5, 6, 7, 8, 9].map(potionPhase);
  assert.equal(new Set(phases).size, 8);
  for (const p of phases) assert.ok(p >= 0 && p < POTION_FRAMES);
});

test("the idle delay comes from one clock, so a re-render carries the loop on instead of restarting it", () => {
  for (const rank of [2, 6, 10]) {
    for (const now of [0, 137, 999.6, 12345]) {
      const d = idleDelay(rank, now);
      assert.ok(d <= 0 && d > -POTION_LOOP_MS, `${rank} at ${now}: ${d}`);
      // 200 ms later the same card is one frame further on, modulo the loop
      const later = idleDelay(rank, now + POTION_FRAME_MS);
      assert.equal(((later - d) % POTION_LOOP_MS + POTION_LOOP_MS) % POTION_LOOP_MS, POTION_LOOP_MS - POTION_FRAME_MS);
    }
  }
  // two different ranks rendered at the same moment are whole frames apart
  const gap = idleDelay(3, 500) - idleDelay(2, 500);
  assert.equal(((gap % POTION_FRAME_MS) + POTION_FRAME_MS) % POTION_FRAME_MS, 0);
});
