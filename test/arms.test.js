import test from "node:test";
import assert from "node:assert/strict";
import { createGame, resolveCard } from "../src/game.js";
import { lastKill, strikeLimit, canStrike, tapMode, damageFrom, healingFrom, tapAnswer, ARM_GUARD_MS } from "../src/arms.js";

const card = (suit, rank) => ({ suit, rank, id: `${suit}-${rank}` });
const game = (...room) => ({ ...createGame(() => 0.5), room, deck: Array.from({ length: 8 }, (_, i) => card("♥", i + 2)) });

test("with no weapon there is no last kill and nothing can be struck", () => {
  const g = resolveCard(game(card("♠", 3), card("♣", 4)), "♠-3", "bare");
  assert.equal(lastKill(g), null);
  assert.equal(strikeLimit(g), null);
  assert.equal(canStrike(g, card("♠", 2)), false);
});

test("a fresh weapon strikes anything, then only monsters below its last kill", () => {
  let g = resolveCard(game(card("♦", 5), card("♠", 14), card("♣", 9), card("♣", 8)), "♦-5");
  assert.equal(strikeLimit(g), Infinity);
  assert.ok(canStrike(g, card("♠", 14)));
  g = resolveCard(g, "♣-9", "weapon");
  assert.deepEqual(lastKill(g), card("♣", 9));   // the very monster, suit included
  assert.equal(strikeLimit(g), 8);
  assert.ok(canStrike(g, card("♠", 8)));
  assert.equal(canStrike(g, card("♠", 9)), false);
});

test("bare-handed kills never count as the weapon's, even at the same rank", () => {
  let g = resolveCard(game(card("♦", 5), card("♠", 9), card("♣", 9), card("♣", 2)), "♦-5");
  g = resolveCard(g, "♠-9", "weapon");
  g = resolveCard(g, "♣-9", "weapon");           // too strong for it, so the game falls back to bare hands
  assert.deepEqual(lastKill(g), card("♠", 9));
});

test("a new weapon starts with no kills", () => {
  let g = resolveCard(game(card("♦", 5), card("♠", 6), card("♦", 7), card("♣", 2)), "♦-5");
  g = resolveCard(g, "♠-6", "weapon");
  g = resolveCard(g, "♦-7");
  assert.equal(lastKill(g), null);
  assert.equal(strikeLimit(g), Infinity);
});

test("what the HUD says always matches what the game allows", () => {
  for (let seed = 1; seed <= 300; seed++) {
    let a = seed;
    const random = () => (a = (a * 48271) % 2147483647) / 2147483647;
    let g = createGame(random);
    while (g.status === "playing") {
      const next = g.room[Math.floor(random() * g.room.length)];
      const after = resolveCard({ ...g, health: 99, maxHealth: 99 }, next.id, "weapon");
      if (next.suit === "♠" || next.suit === "♣") assert.equal(lastKill(after)?.id === next.id, canStrike(g, next));
      g = after;
    }
  }
});

test("a tap strikes with the weapon only when it can and is not put away", () => {
  let g = resolveCard(game(card("♦", 5), card("♠", 9), card("♣", 9), card("♣", 4)), "♦-5");
  assert.equal(tapMode(g, card("♣", 9)), "weapon");
  assert.equal(tapMode(g, card("♣", 9), true), "bare");
  g = resolveCard(g, "♠-9", "weapon");
  assert.equal(tapMode(g, card("♣", 9)), "bare");
  assert.equal(tapMode(g, card("♣", 4)), "weapon");
});

test("the number on a card is the health that the tap really changes", () => {
  const start = resolveCard(game(card("♦", 5), card("♠", 9), card("♣", 4), card("♥", 6)), "♦-5");
  for (const monster of [card("♠", 9), card("♣", 4)]) for (const sheathed of [false, true]) {
    const mode = tapMode(start, monster, sheathed);
    assert.equal(start.health - resolveCard(start, monster.id, mode).health, damageFrom(start, monster, mode));
  }
  assert.equal(healingFrom(start, card("♥", 6)), 0);                 // already at full health
  const hurt = resolveCard(start, "♠-9", "weapon");
  assert.equal(healingFrom(hurt, card("♥", 6)), 4);
  assert.equal(resolveCard(hurt, "♥-6").health - hurt.health, 4);
  assert.equal(healingFrom({ ...hurt, potionsUsed: 1 }, card("♥", 6)), 0);
});

test("a fight that would kill you takes a second tap on the same fight, and not the end of a double tap", () => {
  const foe = { suit: "♠", rank: 9, id: "♠-9" };
  const game = { health: 9, weapon: null, weaponLastKill: null };
  assert.equal(tapAnswer({ ...game, health: 10 }, foe, "bare", null, 0), "play");
  assert.equal(tapAnswer(game, foe, "bare", null, 0), "arm");
  const armed = { id: foe.id, mode: "bare", at: 1000 };
  assert.equal(tapAnswer(game, foe, "bare", armed, 1000 + ARM_GUARD_MS - 1), "wait");
  assert.equal(tapAnswer(game, foe, "bare", armed, 1000 + ARM_GUARD_MS), "play");
  assert.equal(tapAnswer(game, { ...foe, id: "♣-9" }, "bare", armed, 5000), "arm");
  // Safe with the weapon, deadly without it: a swipe arms the bare fight, and a tap still strikes at once.
  const held = { ...game, weapon: { suit: "♦", rank: 5, id: "♦-5" } };
  assert.equal(tapAnswer(held, foe, "weapon", armed, 5000), "play");
  assert.equal(tapAnswer(held, foe, "bare", { ...armed, mode: "weapon" }, 5000), "arm");
});
