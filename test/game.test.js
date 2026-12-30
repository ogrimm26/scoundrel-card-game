import test from "node:test";
import assert from "node:assert/strict";
import { createDeck, createGame, resolveCard, fleeRoom, canFlee, canUndo, isMonster } from "../src/game.js";

const fixedRandom = () => 0.5;
const card = (suit, rank) => ({ suit, rank, id: `${suit}-${rank}` });
const stateWith = (room, extra = {}) => ({
  deck: [], room, discard: [], health: 20, maxHealth: 20,
  weapon: null, weaponLastKill: null, potionsUsed: false,
  fledLastRoom: false, roomsCleared: 0, actionsThisRoom: 0, status: "playing", log: [], lastAction: null,
  ...extra
});

test("deck contains exactly 44 cards with the correct suit composition", () => {
  const deck = createDeck();
  assert.equal(deck.length, 44);
  assert.equal(deck.filter(c => isMonster(c)).length, 26);
  assert.equal(deck.filter(c => c.suit === "♦").length, 9);
  assert.equal(deck.filter(c => c.suit === "♥").length, 9);
  assert.equal(new Set(deck.map(c => c.id)).size, 44);
});

test("new game starts at 20 HP with a four-card room", () => {
  const game = createGame(fixedRandom);
  assert.equal(game.health, 20);
  assert.equal(game.room.length, 4);
  assert.equal(game.deck.length, 40);
});

test("weapon reduces damage and becomes bound to the last monster killed", () => {
  const game = stateWith([card("♠", 5), card("♣", 4)], { weapon: card("♦", 3) });
  const first = resolveCard(game, "♠-5", "weapon");
  assert.equal(first.health, 18);
  assert.equal(first.weaponLastKill, 5);
  const second = resolveCard(first, "♣-4", "weapon");
  assert.equal(second.health, 17);
  assert.equal(second.weaponLastKill, 4);
});

test("weapon cannot fight an equal or stronger monster after binding", () => {
  const game = stateWith([card("♠", 7), card("♣", 7)], {
    weapon: card("♦", 5), weaponLastKill: 7
  });
  const next = resolveCard(game, "♣-7", "weapon");
  assert.equal(next.health, 13);
  assert.equal(next.weaponLastKill, 7);
});

test("barehanded combat always deals full monster damage", () => {
  const game = stateWith([card("♠", 6)], { weapon: card("♦", 9) });
  const next = resolveCard(game, "♠-6", "bare");
  assert.equal(next.health, 14);
  assert.equal(next.weaponLastKill, null);
});

test("potions heal to a maximum of 20 and only one works per room", () => {
  const game = stateWith([card("♥", 8), card("♥", 5)], { health: 15 });
  const first = resolveCard(game, "♥-8");
  assert.equal(first.health, 20);
  const second = resolveCard(first, "♥-5");
  assert.equal(second.health, 20);
});

test("new weapon replaces old weapon and resets binding", () => {
  const game = stateWith([card("♦", 8)], {
    weapon: card("♦", 4), weaponLastKill: 3
  });
  const next = resolveCard(game, "♦-8");
  assert.equal(next.weapon.rank, 8);
  assert.equal(next.weaponLastKill, null);
  assert.equal(next.discard[0].rank, 4);
});

test("a room resolves after three cards and carries the fourth forward", () => {
  const game = stateWith([card("♥", 2), card("♦", 3), card("♠", 4), card("♣", 5)], {
    deck: [card("♥", 6), card("♦", 7), card("♠", 8)]
  });
  let next = resolveCard(game, "♥-2");
  next = resolveCard(next, "♦-3");
  next = resolveCard(next, "♠-4");
  assert.equal(next.room.length, 4);
  assert.equal(next.room[0].rank, 5);
  assert.equal(next.roomsCleared, 1);
});

test("flee moves the room to the bottom and cannot be repeated consecutively", () => {
  const room = [card("♠", 2), card("♣", 3), card("♥", 4), card("♦", 5)];
  const deck = [card("♠", 6), card("♣", 7), card("♥", 8), card("♦", 9)];
  const next = fleeRoom(stateWith(room, { deck }));
  assert.equal(next.room[0].rank, 6);
  assert.equal(next.deck.length, 4);
  assert.equal(next.fledLastRoom, true);
  assert.equal(fleeRoom(next), next);
});

test("death ends the run immediately", () => {
  const game = stateWith([card("♠", 14)], { health: 3 });
  const next = resolveCard(game, "♠-14", "bare");
  assert.equal(next.health, 0);
  assert.equal(next.status, "lost");
});

test("the final partial room must be completely cleared to win", () => {
  const game = stateWith([card("♥", 2), card("♦", 3), card("♠", 4), card("♣", 5)]);
  let next = resolveCard(game, "♥-2");
  next = resolveCard(next, "♦-3");
  next = resolveCard(next, "♠-4");
  assert.equal(next.status, "playing");
  assert.equal(next.room.length, 1);
  next = resolveCard(next, "♣-5", "bare");
  assert.equal(next.status, "won");
  assert.equal(next.room.length, 0);
});

test("fleeing is refused once the dungeon is empty, and in a touched or fled room", () => {
  const room = [card("♠", 2), card("♣", 3), card("♥", 4), card("♦", 5)];
  const last = stateWith(room);
  assert.equal(canFlee(last), false);
  assert.equal(fleeRoom(last), last);
  const open = stateWith(room, { deck: [card("♠", 9)] });
  assert.equal(canFlee(open), true);
  assert.deepEqual(fleeRoom(open).room.map((c) => c.id), ["♠-9", "♠-2", "♣-3", "♥-4"]);
  assert.equal(canFlee(resolveCard(open, "♥-4")), false);
  assert.equal(canFlee(fleeRoom(open)), false);
});

test("no run reaches a full room with an empty dungeon", () => {
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 600; i += 1) {
    let game = { ...createGame(random), ...(i % 3 ? {} : { health: 200, maxHealth: 200 }) };   // some hardy enough to win
    while (game.status === "playing") {
      assert.ok(game.room.length < 4 || game.deck.length > 0);
      if (canFlee(game) && random() < 0.2) { game = fleeRoom(game); continue; }
      game = resolveCard(game, game.room[Math.floor(random() * game.room.length)].id, random() < 0.7 ? "weapon" : "bare");
    }
  }
});

test("only the first card played in a room can be taken back: never the second, a flee, or the end of a run", () => {
  let seen = 0;
  for (let i = 0; i < 400; i++) {
    let game = createGame();
    while (game.status === "playing") {
      const before = game, flee = canFlee(game) && Math.random() < 0.2;
      game = flee ? fleeRoom(game) : resolveCard(game, game.room[Math.floor(Math.random() * game.room.length)].id);
      const undo = canUndo(before, game);
      assert.equal(undo, !flee && before.actionsThisRoom === 0 && game.status === "playing");
      if (!undo) continue;
      seen++;
      assert.deepEqual(game.deck, before.deck, "nothing new was turned up, so there is nothing to learn from it");
    }
  }
  assert.ok(seen > 400);
});
