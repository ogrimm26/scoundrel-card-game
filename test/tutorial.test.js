import test from "node:test";
import assert from "node:assert/strict";
import { resolveCard, fleeRoom, rankLabel, remainingCards } from "../src/game.js";
import { damageFrom, tapMode, strikeLimit, healingFrom } from "../src/arms.js";
import { LESSON, OPENING, WEAPON, FLEE, tutorialGame, tutorialOn, setTutorialOn } from "../src/tutorial.js";

// Plays the lesson as main.js does. Gives the state before and after each step.
function walk() {
  let game = tutorialGame(), sheathed = false;
  const seen = [];
  for (const { tap, say } of LESSON) {
    const before = game, card = game.room.find((c) => c.id === tap);
    let cost = null;
    if (tap === WEAPON) { assert.ok(game.weapon); sheathed = !sheathed; }
    else if (tap === FLEE) game = fleeRoom(game);
    else {
      assert.ok(card, `${tap} is in the room`);
      const mode = tapMode(game, card, sheathed);
      if (card.suit === "♦") sheathed = false;
      if ("♠♣".includes(card.suit)) cost = damageFrom(game, card, mode);
      game = resolveCard(game, tap, mode);
    }
    if (tap !== WEAPON) assert.notEqual(game, before, `${tap} does something`);
    seen.push({ tap, say, before, after: game, cost, sheathed });
  }
  return seen;
}

test("the lesson's dungeon is a whole deck, dealt in the lesson's order", () => {
  const game = tutorialGame();
  const ids = [...game.room, ...game.deck].map((c) => c.id);
  assert.equal(new Set(ids).size, 44);
  assert.deepEqual(ids.slice(0, OPENING.length), OPENING);
  assert.equal(remainingCards(game), 44);
});

test("every step can be played, and what it says is what the rules do", () => {
  const steps = walk();
  const at = (tap) => steps.find((s) => s.tap === tap);
  assert.equal(at("♣-5").cost, 5);
  assert.equal(at("♠-9").cost, 3);
  assert.equal(strikeLimit(at("♠-8").before), 8);
  const jack = at("♥-7").before.room.find((c) => c.id === "♣-11");
  assert.ok(damageFrom(at("♠-8").before, jack, "weapon") < at("♠-8").before.health, "no skull a step early");
  assert.ok(damageFrom(at("♥-7").before, jack, "weapon") >= at("♥-7").before.health, "the red skull shows");
  assert.equal(healingFrom(at("♥-7").before, { rank: 7 }), 7);
  assert.equal(healingFrom(at("♥-3").before, { rank: 3 }), 0);
  assert.equal(at("♥-3").after.room[0].id, "♣-11");
  assert.deepEqual(at(FLEE).before.room.map((c) => rankLabel(c.rank)).sort(), ["A", "J", "K", "Q"]);
  assert.deepEqual(at(FLEE).after.deck.slice(-4).map((c) => c.id).sort(), at(FLEE).before.room.map((c) => c.id).sort());
  assert.equal(strikeLimit(at("♠-7").before), 7);
  assert.equal(at("♠-7").cost, 1);
  assert.equal(at("♥-7").before.health, 10);
  assert.equal(strikeLimit(at("♦-8").after), Infinity);
  const two = at(WEAPON).before.room.find((c) => c.rank === 2);
  assert.ok(strikeLimit(resolveCard(at(WEAPON).before, two.id, "weapon")) < 2, "it could strike nothing after the 2");
  assert.equal(at("♣-2").cost, 2);
  assert.equal(strikeLimit(at("♣-2").after), Infinity);
  assert.equal(at("♣-2").after.status, "playing");
});

test("each step is short enough for three lines on a small phone", () => {
  for (const { say } of LESSON) assert.ok(say.length <= 100, `${say.length}: ${say}`);
});

test("the tutorial start is off until it is turned on", () => {
  const data = new Map();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) } });
  assert.equal(tutorialOn(), false);
  setTutorialOn(true);
  assert.equal(tutorialOn(), true);
  setTutorialOn(false);
  assert.equal(tutorialOn(), false);
  Object.defineProperty(globalThis, "localStorage", { configurable: true, get() { throw new Error("refused"); } });
  setTutorialOn(true);
  assert.equal(tutorialOn(), true);
  delete globalThis.localStorage;
});
