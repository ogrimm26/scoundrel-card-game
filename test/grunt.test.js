import test from "node:test";
import assert from "node:assert/strict";
import { tierClips } from "../src/skeleton.js";
import { resolveCard } from "../src/game.js";

const card = (suit, rank) => ({ suit, rank, id: `${suit}-${rank}` });
const stateWith = (room, extra = {}) => ({
  deck: [], room, discard: [], health: 20, maxHealth: 20,
  weapon: null, weaponLastKill: null, potionsUsed: false,
  fledLastRoom: false, roomsCleared: 0, actionsThisRoom: 0, status: "playing", log: [], lastAction: null,
  ...extra
});

test("a grunt that deals damage attacks, then dies with the short death mid-room", () => {
  const m = card("♠", 4);
  const before = stateWith([m, card("♥", 2), card("♦", 3), card("♣", 9)], { deck: [card("♠", 7)] });
  const after = resolveCard(before, m.id, "bare");
  assert.deepEqual(tierClips(before, after, m), ["attack", "death_short"]);
});

test("a grunt killed without a scratch only dies", () => {
  const m = card("♣", 3);
  const before = stateWith([m, card("♥", 2), card("♠", 9), card("♣", 10)], { deck: [card("♠", 7)], weapon: card("♦", 5) });
  const after = resolveCard(before, m.id, "weapon");
  assert.deepEqual(tierClips(before, after, m), ["death_short"]);
});

test("the fight that ends the room gets the full death", () => {
  const m = card("♠", 2);
  const before = stateWith([m, card("♣", 9)], { deck: [card("♠", 7)], actionsThisRoom: 2 });
  const after = resolveCard(before, m.id, "bare");
  assert.ok(after.roomsCleared > before.roomsCleared);
  assert.deepEqual(tierClips(before, after, m), ["attack", "death"]);
});

test("if the hero falls the grunt only attacks", () => {
  const m = card("♣", 5);
  const before = stateWith([m, card("♥", 2), card("♦", 3), card("♣", 9)], { health: 3 });
  const after = resolveCard(before, m.id, "bare");
  assert.equal(after.status, "lost");
  assert.deepEqual(tierClips(before, after, m), ["attack"]);
});
