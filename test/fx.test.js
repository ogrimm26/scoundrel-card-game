import test from "node:test";
import assert from "node:assert/strict";
import { planEffects, isFreshGame } from "../src/fx-plan.js";
import { createGame, resolveCard, fleeRoom } from "../src/game.js";

const card = (suit, rank) => ({ suit, rank, id: `${suit}-${rank}` });
const stateWith = (room, extra = {}) => ({
  deck: [], room, discard: [], health: 20, maxHealth: 20,
  weapon: null, weaponLastKill: null, potionsUsed: false,
  fledLastRoom: false, roomsCleared: 0, actionsThisRoom: 0, status: "playing", log: ["start", "x"], lastAction: null,
  ...extra
});
const types = (effects) => effects.map((e) => e.type);

test("a new run deals all four cards and nothing else", () => {
  const game = createGame(() => 0.5);
  assert.ok(isFreshGame(game));
  const fx = planEffects(null, game);
  assert.deepEqual(types(fx), ["deal"]);
  assert.deepEqual(fx[0].ids, game.room.map((c) => c.id));
  // Restarting mid-run also counts as a fresh deal.
  const moved = resolveCard(game, game.room[0].id, "bare");
  assert.deepEqual(types(planEffects(moved, createGame(() => 0.3))), ["deal"]);
});

test("redrawing the same state plays nothing", () => {
  const game = createGame(() => 0.5);
  assert.deepEqual(planEffects(game, game), []);
});

test("barehanded fight: a hit for the full value", () => {
  const before = stateWith([card("♠", 6), card("♥", 2), card("♦", 3), card("♣", 4)], { deck: [card("♠", 9)] });
  const after = resolveCard(before, "♠-6", "bare");
  const fx = planEffects(before, after);
  assert.deepEqual(types(fx), ["hit", "defeat"]);
  assert.equal(fx[0].amount, 6);
  assert.equal(fx[0].from, 20);
  assert.equal(fx[0].to, 14);
  assert.equal(fx[0].rank, 6);
});

test("weapon fight that takes the whole blow: block and a nick on the weapon, no hit", () => {
  const before = stateWith([card("♣", 5), card("♥", 2), card("♦", 3), card("♠", 4)], { weapon: card("♦", 8) });
  const after = resolveCard(before, "♣-5", "weapon");
  const fx = planEffects(before, after);
  assert.deepEqual(types(fx), ["block", "weaponKill", "defeat"]);
  assert.equal(fx[1].weaponId, "♦-8");
  assert.equal(fx[1].bound, 5);
});

test("weapon fight that still hurts: hit and a nick, no block", () => {
  const before = stateWith([card("♣", 9), card("♥", 2), card("♦", 3), card("♠", 4)], { weapon: card("♦", 4) });
  const fx = planEffects(before, resolveCard(before, "♣-9", "weapon"));
  assert.deepEqual(types(fx), ["hit", "weaponKill", "defeat"]);
  assert.equal(fx[0].amount, 5);
});

test("a weapon too worn for the monster fights barehanded: no nick", () => {
  const before = stateWith([card("♣", 9), card("♥", 2), card("♦", 3), card("♠", 4)], { weapon: card("♦", 4), weaponLastKill: 6 });
  const fx = planEffects(before, resolveCard(before, "♣-9", "weapon"));
  assert.deepEqual(types(fx), ["hit", "defeat"]);
  assert.equal(fx[0].amount, 9);
});

test("potions heal once per room, then fizzle", () => {
  const before = stateWith([card("♥", 5), card("♥", 4), card("♦", 3), card("♠", 4)], { health: 12 });
  const first = resolveCard(before, "♥-5");
  const fx1 = planEffects(before, first);
  assert.deepEqual(types(fx1), ["heal"]);
  assert.deepEqual([fx1[0].from, fx1[0].to, fx1[0].amount, fx1[0].cardId], [12, 17, 5, "♥-5"]);
  const fx2 = planEffects(first, resolveCard(first, "♥-4"));
  assert.deepEqual(types(fx2), ["fizzle"]);
});

test("a potion at full health fizzles", () => {
  const before = stateWith([card("♥", 5), card("♥", 4), card("♦", 3), card("♠", 4)]);
  assert.deepEqual(types(planEffects(before, resolveCard(before, "♥-5"))), ["fizzle"]);
});

test("equipping says whether an old weapon is dropped", () => {
  const before = stateWith([card("♦", 7), card("♥", 4), card("♦", 3), card("♠", 4)]);
  const first = resolveCard(before, "♦-7");
  assert.deepEqual(planEffects(before, first), [{ type: "equip", cardId: "♦-7", replaced: false, oldId: null }]);
  const second = resolveCard(first, "♦-3");
  assert.deepEqual(planEffects(first, second), [{ type: "equip", cardId: "♦-3", replaced: true, oldId: "♦-7" }]);
});

test("the third card clears the room: flare and a deal of only the new cards", () => {
  const kept = card("♠", 4);
  const before = stateWith([card("♥", 2), kept], { actionsThisRoom: 2, deck: [card("♣", 2), card("♣", 3), card("♥", 6), card("♠", 7)] });
  const after = resolveCard(before, "♥-2");
  const fx = planEffects(before, after);
  assert.deepEqual(types(fx), ["fizzle", "roomClear", "deal"]);
  assert.deepEqual(fx[2].ids, ["♣-2", "♣-3", "♥-6"]);
  assert.ok(!fx[2].ids.includes(kept.id));
});

test("fleeing sends the old cards away and deals a fresh room", () => {
  const room = [card("♠", 9), card("♣", 8), card("♦", 3), card("♥", 4)];
  const before = stateWith(room, { deck: [card("♣", 2), card("♣", 3), card("♥", 6), card("♠", 7)] });
  const after = fleeRoom(before);
  const fx = planEffects(before, after);
  assert.deepEqual(types(fx), ["flee", "deal"]);
  assert.deepEqual(fx[0].ids, room.map((c) => c.id));
  assert.deepEqual(fx[1].ids, ["♣-2", "♣-3", "♥-6", "♠-7"]);
});

test("fleeing with a thin deck still deals, even cards that come straight back", () => {
  const room = [card("♠", 9), card("♣", 8), card("♦", 3), card("♥", 4)];
  const before = stateWith(room, { deck: [card("♣", 2), card("♣", 3)] });
  const fx = planEffects(before, fleeRoom(before));
  assert.deepEqual(types(fx), ["flee", "deal"]);
  assert.equal(fx[1].ids.length, 4);
});

test("the killing blow: hit, then lose", () => {
  const before = stateWith([card("♠", 9), card("♥", 2), card("♦", 3), card("♣", 4)], { health: 5 });
  const fx = planEffects(before, resolveCard(before, "♠-9", "bare"));
  assert.deepEqual(types(fx), ["hit", "lose"]);
  assert.equal(fx[0].to, 0);
});

test("clearing the last card: win", () => {
  const before = stateWith([card("♣", 2)], { weapon: card("♦", 9) });
  const fx = planEffects(before, resolveCard(before, "♣-2", "weapon"));
  assert.deepEqual(types(fx), ["block", "weaponKill", "defeat", "win"]);
});

test("a beaten monster says whether it struck first; a monster that kills you is not beaten", () => {
  const before = stateWith([card("♠", 9), card("♥", 2), card("♦", 3), card("♣", 4)]);
  const beaten = planEffects(before, resolveCard(before, "♠-9", "bare")).find((e) => e.type === "defeat");
  assert.deepEqual(beaten, { type: "defeat", cardId: "♠-9", rank: 9, attacked: true });
  const dying = stateWith([card("♠", 9), card("♥", 2)], { health: 3 });
  assert.ok(!planEffects(dying, resolveCard(dying, "♠-9", "bare")).some((e) => e.type === "defeat"));
});

test("fleeing after playing earlier cards is still a flee", () => {
  let game = stateWith([card("♠", 2), card("♥", 3), card("♦", 4), card("♣", 5)], {
    deck: [card("♣", 6), card("♣", 7), card("♥", 6), card("♠", 7), card("♦", 5), card("♠", 8), card("♣", 9)]
  });
  game = resolveCard(game, "♠-2", "bare");
  game = resolveCard(game, "♥-3");
  game = resolveCard(game, "♦-4");
  assert.equal(game.room.length, 4);
  const fx = planEffects(game, fleeRoom(game));
  assert.deepEqual(types(fx), ["flee", "deal"]);
});

test("a play that is taken back is dealt again, and nothing else is played", () => {
  const room = [card("♠", 9), card("♥", 5), card("♦", 6), card("♣", 3)];
  for (const log of [["start"], ["start", "x"]]) {       // in a run's first room too, which looks like a new game
    const before = stateWith(room, { log, weaponKills: [] });
    for (const c of room) {
      const after = resolveCard(before, c.id);
      assert.deepEqual(planEffects(after, before), [{ type: "undo", cardId: c.id }, { type: "deal", ids: [c.id] }]);
    }
  }
  const before = createGame(), after = resolveCard(before, before.room[0].id);
  assert.equal(planEffects(after, createGame())[0].fresh, true, "a new run is still a new run");
});
