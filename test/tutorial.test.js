import test from "node:test";
import assert from "node:assert/strict";
import { resolveCard, fleeRoom, rankLabel, remainingCards } from "../src/game.js";
import { damageFrom, tapMode, strikeLimit, healingFrom, canStrike } from "../src/arms.js";
import { LESSONS, WEAPON, FLEE, LESSON_MS, patience, stakes, tutorialGame, RULES } from "../src/tutorial.js";

const LESSON = LESSONS.simplified.steps;

// Plays Simplified as main.js does. Gives the state before and after each step.
function walk() {
  let game = tutorialGame("simplified");
  return LESSON.map((step) => {
    const before = game, card = game.room.find((c) => c.id === step.tap);
    if (step.tap === FLEE) game = fleeRoom(game);
    else {
      assert.ok(card, `${step.tap} is in the room`);
      game = resolveCard(game, step.tap, step.swipe ? "bare" : tapMode(game, card));
    }
    assert.notEqual(game, before, `${step.tap} does something`);
    return { ...step, before, after: game, change: game.health - before.health };
  });
}
const cardIn = (game, id) => game.room.find((c) => c.id === id);

test("each lesson's dungeon is a whole deck, dealt in the lesson's order", () => {
  for (const [kind, { opening }] of Object.entries(LESSONS)) {
    const game = tutorialGame(kind);
    const ids = [...game.room, ...game.deck].map((c) => c.id);
    assert.equal(new Set(ids).size, 44);
    assert.deepEqual(ids.slice(0, opening.length), opening);
    assert.equal(remainingCards(game), 44);
  }
});

test("every step can be played, and what it shows is what the rules do", () => {
  const steps = walk();
  const at = (tap) => steps.find((s) => s.tap === tap);
  for (const { tap, pics, before, change } of steps) {
    // A sum that ends in health ends in what the move really does to it, and its parts add up.
    const end = pics.at(-1);
    if (/^[-+]\d+$/.test(end)) assert.equal(Number(end), change, `${tap}: ${end}`);
    if (pics.includes("less")) {
      const [foe, , blade] = pics;
      assert.equal(foe, tap);
      assert.equal(blade, before.weapon.id);
      assert.equal(Number(foe.slice(2)) - Number(blade.slice(2)), -Number(end));
    }
  }
  // "Each kill dulls it": after the 9 it can strike the 8 and not the jack.
  const dull = at("♠-8");
  assert.equal(strikeLimit(dull.before), 8);
  assert.deepEqual(dull.pics.filter((p) => p !== "to"), ["♦-6", "♠-8", "yes", "♣-11", "no"]);
  assert.ok(canStrike(dull.before, cardIn(dull.before, "♠-8")) && !canStrike(dull.before, cardIn(dull.before, "♣-11")));
  // "Red skull = death": it shows at this step, and not a step early.
  const jack = cardIn(dull.before, "♣-11");
  assert.ok(damageFrom(dull.before, jack, "weapon") < dull.before.health);
  assert.ok(damageFrom(at("♥-7").before, jack, "weapon") >= at("♥-7").before.health);
  // "One potion per room."
  assert.equal(healingFrom(at("♥-3").before, { rank: 3 }), 0);
  assert.equal(at("♥-3").after.room[0].id, "♣-11");
  // "Too deadly? Flee!" and "They'll be back later."
  assert.deepEqual(at(FLEE).before.room.map((c) => rankLabel(c.rank)).sort(), ["A", "J", "K", "Q"]);
  assert.deepEqual(at(FLEE).after.deck.slice(-4).map((c) => c.id).sort(), at(FLEE).before.room.map((c) => c.id).sort());
  // "New weapon, sharp again": the 10 was out of reach, and now is not. A blade that is spared stays sharp.
  const fresh = at("♦-8"), ten = cardIn(fresh.before, "♠-10");
  assert.ok(!canStrike(fresh.before, ten) && canStrike(fresh.after, ten));
  assert.equal(strikeLimit(at("♣-2").after), Infinity);
  assert.ok(!canStrike(resolveCard(at("♣-2").before, "♣-2", "weapon"), ten), "struck with the blade, the 2 would have cost the 10");
  assert.equal(at("♠-10").after.status, "playing");
});

test("How to play agrees with the rules, picture by picture", () => {
  const card = (id) => ({ suit: id[0], rank: +id.slice(2), id });
  const game = (over) => ({ ...tutorialGame("simplified"), ...over });
  for (const { say, pics } of RULES) {
    assert.ok(say.length <= 100, `${say} is short`);
    const [first, sign, second] = pics, end = pics.at(-1);
    if (sign === "less") assert.equal(-damageFrom(game({ weapon: card(second) }), card(first), "weapon"), Number(end), say);
    else if (/^-/.test(end)) assert.equal(-damageFrom(game({ weapon: card("♦-6") }), card(first), "bare"), Number(end), say);
    else if (/^x/.test(end)) assert.equal(damageFrom(game({}), card(first), "bare"), Number(end.slice(1)), say);
  }
  const line = (start) => RULES.find(({ say }) => say.startsWith(start));
  assert.equal(line("Clear all").pics[1], String(remainingCards(game({}))));
  // "after a 9 it can only strike 8 or lower"
  const dull = game({ weapon: card("♦-6"), weaponLastKill: 9 });
  assert.equal(strikeLimit(dull), 8);
  assert.deepEqual(line("Each kill").pics.filter((p) => /^♠|^♣/.test(p)).map((id) => canStrike(dull, card(id))), [true, false]);
  assert.match(line("A monster").say, /J is.11, Q.12, K.13 and A.14/);
  assert.deepEqual([11, 12, 13, 14].map(rankLabel), ["J", "Q", "K", "A"]);
});

test("a room's three cards and the one that stays are the ones shown", () => {
  for (const { lead, before } of walk().filter((s) => s.lead?.lit)) {
    assert.equal(before.actionsThisRoom, 0);
    assert.equal(before.roomsCleared, 1);
    assert.deepEqual(lead.pics, ["gone", "gone", "gone", before.room[0].id]);
    assert.deepEqual(lead.lit, [before.room[0].id]);
  }
});

test("the pips that blink are the ones the move takes or fills", () => {
  for (const step of walk()) assert.equal(stakes(step.before, step) ?? 0, step.change, step.tap);
});

test("the cards that stay lit are in the room", () => {
  for (const { lit = [], before } of walk()) for (const id of lit) assert.ok(cardIn(before, id), id);
});

test("nobody has to read: a few words a step, on one line of a small phone", () => {
  for (const { say } of LESSON.flatMap((s) => [s, s.lead ?? s])) {
    assert.ok(say.length <= 24, `${say.length}: ${say}`);
    assert.ok(say.split(" ").length <= 6, say);
  }
});

test("left alone, the lesson plays itself in about a minute, and waits longer for someone who taps along", () => {
  const watching = LESSON.reduce((ms, s) => ms + (s.lead ? LESSON_MS.lead : LESSON_MS.settle) + patience(false) + LESSON_MS.press + (s.swipe ? LESSON_MS.swipe : 0), 0);
  assert.ok(watching > 45_000 && watching < 65_000, String(watching));
  assert.ok(patience(true) > patience(false));
});

// ---- Detailed ----
// Plays it as main.js does. Gives the state before and after each step.
function walkDetailed() {
  let game = tutorialGame("detailed"), sheathed = false;
  const seen = [];
  for (const { tap, say } of LESSONS.detailed.steps) {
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

test("Detailed: every step can be played, and what it says is what the rules do", () => {
  const steps = walkDetailed();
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

test("Detailed: each step is short enough for three lines on a small phone", () => {
  for (const { say } of LESSONS.detailed.steps) assert.ok(say.length <= 100, `${say.length}: ${say}`);
});
