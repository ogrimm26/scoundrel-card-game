import test from "node:test";
import assert from "node:assert/strict";
import {
  createGame, resolveCard, fleeRoom, canUseWeapon, canFlee, cardsToResolve, scoreGame, isMonster, remainingCards
} from "../src/game.js";
import { swipeIntent } from "../src/gesture.js";

const card = (suit, rank) => ({ suit, rank, id: `${suit}-${rank}` });
const stateWith = (room, extra = {}) => ({
  rules: { weaponCeiling: "lt" },
  deck: [], room, discard: [], health: 20, maxHealth: 20,
  weapon: null, weaponLastKill: null, potionsUsed: false,
  fledLastRoom: false, roomsCleared: 0, actionsThisRoom: 0, status: "playing", log: [], lastAction: null,
  ...extra
});
const filler = (n) => Array.from({ length: n }, (_, i) => card("♣", 2 + (i % 9)));

// A seeded generator so whole games are reproducible.
function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test("weapon binding is strict by default and allows equal rank only under the lte variant", () => {
  const bound = { weapon: card("♦", 5), weaponLastKill: 9 };
  assert.equal(canUseWeapon(stateWith([], bound), card("♠", 9)), false);
  assert.equal(canUseWeapon(stateWith([], bound), card("♠", 8)), true);
  assert.equal(canUseWeapon(stateWith([], { ...bound, rules: { weaponCeiling: "lte" } }), card("♠", 9)), true);
  assert.equal(canUseWeapon(stateWith([], bound), card("♥", 3)), false);
  assert.equal(canUseWeapon(stateWith([]), card("♠", 2)), false);
});

test("a state without rules (saved before the variant existed) keeps the strict binding", () => {
  const legacy = stateWith([card("♠", 9)], { weapon: card("♦", 5), weaponLastKill: 9 });
  delete legacy.rules;
  assert.equal(resolveCard(legacy, "♠-9", "weapon").health, 11);
});

test("fleeing is refused once a card in the room has been resolved", () => {
  const room = [card("♠", 2), card("♣", 3), card("♥", 4), card("♦", 5)];
  const next = resolveCard(stateWith(room, { deck: filler(8) }), "♠-2", "bare");
  assert.equal(canFlee(next), false);
  assert.equal(fleeRoom(next), next);
});

test("after fleeing, clearing the next room allows fleeing again", () => {
  const room = [card("♠", 2), card("♣", 3), card("♥", 4), card("♦", 5)];
  let g = fleeRoom(stateWith(room, { deck: filler(8) }));
  assert.equal(canFlee(g), false);
  for (const id of g.room.slice(0, 3).map(c => c.id)) g = resolveCard(g, id, "bare");
  assert.equal(g.roomsCleared, 1);
  assert.equal(canFlee(g), true);
});

test("fleeing with an empty dungeon is refused instead of dealing the same room back", () => {
  const room = [card("♠", 2), card("♣", 3), card("♥", 4), card("♦", 5)];
  const g = stateWith(room);
  assert.equal(canFlee(g), false);
  assert.equal(fleeRoom(g), g);
});

test("fleeing with fewer than four cards in the dungeon mixes them back in order", () => {
  const room = [card("♠", 2), card("♣", 3), card("♥", 4), card("♦", 5)];
  const g = fleeRoom(stateWith(room, { deck: [card("♠", 9), card("♣", 10)] }));
  assert.deepEqual(g.room.map(c => c.id), ["♠-9", "♣-10", "♠-2", "♣-3"]);
  assert.deepEqual(g.deck.map(c => c.id), ["♥-4", "♦-5"]);
});

test("the potion allowance resets with each new room but not within one", () => {
  const room = [card("♥", 5), card("♥", 6), card("♠", 2), card("♣", 3)];
  let g = stateWith(room, { health: 10, deck: [card("♥", 7), card("♠", 4), card("♠", 5)] });
  g = resolveCard(g, "♥-5");
  g = resolveCard(g, "♥-6");
  assert.equal(g.health, 15);
  g = resolveCard(g, "♠-2", "bare");
  assert.equal(g.potionsUsed, false);
  g = resolveCard(g, "♥-7");
  assert.equal(g.health, 20);
});

test("cards to resolve counts down within a room and covers every card in the final room", () => {
  const room = [card("♠", 2), card("♣", 3), card("♥", 4), card("♦", 5)];
  let g = stateWith(room, { deck: [card("♠", 6), card("♣", 7)] });
  assert.equal(cardsToResolve(g), 3);
  g = resolveCard(g, "♠-2", "bare");
  assert.equal(cardsToResolve(g), 2);
  g = resolveCard(g, "♣-3", "bare");
  g = resolveCard(g, "♥-4");
  // Final room: the carried card plus the last two cards of the dungeon, all three must be resolved.
  assert.equal(g.room.length, 3);
  assert.equal(cardsToResolve(g), 3);
  g = resolveCard(g, "♦-5");
  g = resolveCard(g, "♠-6", "weapon");
  assert.equal(cardsToResolve(g), 1);
  g = resolveCard(g, "♣-7", "weapon");
  assert.equal(g.status, "won");
  assert.equal(cardsToResolve(g), 0);
});

test("a win scores the health left", () => {
  const g = resolveCard(stateWith([card("♠", 6)], { health: 14 }), "♠-6", "bare");
  assert.equal(g.status, "won");
  assert.equal(scoreGame(g), 8);
});

test("a win at full health on a potion adds the potion's value", () => {
  const g = resolveCard(stateWith([card("♥", 7)], { health: 20 }), "♥-7");
  assert.equal(scoreGame(g), 27);
  const topUp = resolveCard(stateWith([card("♥", 10)], { health: 15 }), "♥-10");
  assert.equal(scoreGame(topUp), 30);
  const short = resolveCard(stateWith([card("♥", 3)], { health: 15 }), "♥-3");
  assert.equal(scoreGame(short), 18);
});

test("a loss scores the overkill health minus every monster left in the room and dungeon", () => {
  const room = [card("♠", 14), card("♣", 5), card("♥", 9), card("♦", 4)];
  const g = resolveCard(stateWith(room, { health: 10, deck: [card("♠", 9), card("♥", 2)] }), "♠-14", "bare");
  assert.equal(g.status, "lost");
  assert.equal(g.health, 0);
  assert.equal(scoreGame(g), -4 - 5 - 9);
});

test("a game in progress has no score", () => {
  assert.equal(scoreGame(createGame(() => 0.3)), null);
});

test("random legal play over many seeded games always ends, conserves the 44 cards and scores in range", () => {
  for (let seed = 1; seed <= 300; seed++) {
    const rand = mulberry32(seed);
    let g = createGame(rand);
    let steps = 0;
    while (g.status === "playing") {
      if (++steps > 500) assert.fail(`seed ${seed} did not end`);
      const total = remainingCards(g) + g.discard.length + (g.weapon ? 1 : 0);
      assert.equal(total, 44, `seed ${seed} lost a card`);
      if (canFlee(g) && rand() < 0.2) { g = fleeRoom(g); continue; }
      const c = g.room[Math.floor(rand() * g.room.length)];
      g = resolveCard(g, c.id, rand() < 0.5 ? "weapon" : "bare");
    }
    const s = scoreGame(g);
    if (g.status === "won") assert.ok(s >= 1 && s <= 30, `seed ${seed} score ${s}`);
    else assert.ok(s <= 0 && s >= -208 - 13, `seed ${seed} score ${s}`);
  }
});

test("swipes: horizontal fights a monster, vertical never does", () => {
  const m = card("♠", 7), p = card("♥", 5), w = card("♦", 4);
  assert.deepEqual(swipeIntent(m, 80, 10), { action: "fight", mode: "weapon" });
  assert.deepEqual(swipeIntent(m, -80, -10), { action: "fight", mode: "bare" });
  assert.deepEqual(swipeIntent(m, 5, -90), { action: "select" });
  assert.equal(swipeIntent(m, 20, 20), null);
  assert.deepEqual(swipeIntent(p, 4, -70), { action: "use" });
  assert.deepEqual(swipeIntent(w, 90, -60), { action: "select" });
  assert.deepEqual(swipeIntent(w, 0, 70), { action: "select" });
});
