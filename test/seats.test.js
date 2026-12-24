import test from "node:test";
import assert from "node:assert/strict";
import { seatCards, leanWidth } from "../src/seats.js";

const c = (id) => ({ id });
const ids = (seats) => seats.map((s) => s?.id ?? null);

test("cards keep their places when others are resolved", () => {
  const seats = seatCards([], ["a", "b", "c", "d"].map(c));
  assert.deepEqual(ids(seats), ["a", "b", "c", "d"]);
  const after = seatCards(seats, ["a", "c", "d"].map(c));
  assert.deepEqual(ids(after), ["a", null, "c", "d"]);
  assert.deepEqual(ids(seatCards(after, ["a", "d"].map(c))), ["a", null, null, "d"]);
});

test("the card left over stays put and the new ones fill the empty places", () => {
  const seats = [null, null, c("c"), null];
  assert.deepEqual(ids(seatCards(seats, ["c", "e", "f", "g"].map(c))), ["e", "f", "c", "g"]);
});

test("the next room's cards take the place of the last one resolved and of a fled room", () => {
  assert.deepEqual(ids(seatCards([c("a"), null, null, c("d")], ["d", "e", "f", "g"].map(c))), ["e", "f", "g", "d"]);
  assert.deepEqual(ids(seatCards(["a", "b", "c", "d"].map(c), ["e", "f", "g", "h"].map(c))), ["e", "f", "g", "h"]);
});

test("a short final room leaves places empty", () => {
  assert.deepEqual(ids(seatCards([], ["a", "b"].map(c))), ["a", "b", null, null]);
});

test("a half turned card keeps its middle and stays on the 2px grid", () => {
  for (let width = 98; width <= 222; width += 4) {               // every width cards.css gives a card
    const lean = leanWidth(width);
    assert.equal(lean % 4, 2, `${width}: ${lean} is an odd number of art pixels`);
    assert.equal(((width - lean) / 2) % 2, 0, `${width}: its left edge lies on the grid`);
    assert.ok(lean > width * 0.55 && lean < width * 0.7);
  }
});
