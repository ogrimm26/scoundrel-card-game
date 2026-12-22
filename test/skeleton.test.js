import test from "node:test";
import assert from "node:assert/strict";
import { skeletonArt, tierClips, TIER_NAMES } from "../src/skeleton.js";
import { GLYPHS, SUITS, textBitmap, indexBitmap, gothicIndex, gothicText } from "../src/gothic.js";
import { rankLabel, resolveCard } from "../src/game.js";

const card = (suit, rank) => ({ suit, rank, id: `${suit}-${rank}` });
const stateWith = (room, extra = {}) => ({
  deck: [], room, discard: [], health: 20, maxHealth: 20,
  weapon: null, weaponLastKill: null, potionsUsed: false,
  fledLastRoom: false, roomsCleared: 0, actionsThisRoom: 0, status: "playing", log: [], lastAction: null,
  ...extra
});

test("every monster rank has skeleton art: the grunt at 2 to 5, a tier at 6 to A", () => {
  for (const suit of ["♠", "♣"]) {
    for (let rank = 2; rank <= 14; rank++) {
      const art = skeletonArt(card(suit, rank));
      assert.ok(art, `${rank}${suit}`);
      assert.equal(art.kind, rank <= 5 ? "grunt" : "tier");
    }
  }
  assert.equal(skeletonArt(card("♥", 7)), null);
  assert.equal(skeletonArt(card("♦", 9)), null);
  assert.deepEqual(Object.keys(TIER_NAMES).map(Number), [6, 7, 8, 9, 10, 11, 12, 13, 14]);
});

test("a tier skeleton lunges when it hurts you, then falls; it only falls when it doesn't", () => {
  const m = card("♠", 9);
  const before = stateWith([m, card("♥", 2), card("♦", 3), card("♣", 4)], { deck: [card("♠", 7)] });
  assert.deepEqual(tierClips(before, resolveCard(before, m.id, "bare"), m), ["lunge", "fall"]);
  const armed = stateWith([m, card("♥", 2), card("♦", 3), card("♣", 4)], { deck: [card("♠", 7)], weapon: card("♦", 10) });
  assert.deepEqual(tierClips(armed, resolveCard(armed, m.id, "weapon"), m), ["fall"]);
});

test("if the hero falls a tier skeleton only lunges, and grunts get no tier clips", () => {
  const m = card("♣", 14);
  const before = stateWith([m, card("♥", 2), card("♦", 3), card("♣", 4)], { health: 5 });
  const after = resolveCard(before, m.id, "bare");
  assert.equal(after.status, "lost");
  assert.deepEqual(tierClips(before, after, m), ["lunge"]);
  const g = card("♠", 3);
  assert.deepEqual(tierClips(before, resolveCard(stateWith([g]), g.id, "bare"), g), []);
});

test("gothic glyphs are 11 rows of 7 and suits 7 by 7, as in the locked set", () => {
  for (const [ch, rows] of Object.entries(GLYPHS)) {
    assert.equal(rows.length, 11, ch);
    for (const row of rows) assert.match(row, /^[.#]{7}$/, ch);
  }
  for (const [ch, rows] of Object.entries(SUITS)) {
    assert.equal(rows.length, 7, ch);
    for (const row of rows) assert.match(row, /^[.#]{7}$/, ch);
  }
});

test("gothic text is proportional with a 1px gap, and each card index is rank over suit", () => {
  const one = textBitmap("1");
  assert.equal(one.length, 11);
  assert.equal(one[0].length, 4);                     // "1" inks only its first four columns
  const ten = textBitmap("10");
  assert.equal(ten[0].length, 4 + 1 + 6);             // "0" inks six columns
  assert.ok(ten.every((row) => row[4] === false));    // the gap column is empty
  for (let rank = 2; rank <= 14; rank++) {
    const idx = indexBitmap(rankLabel(rank), "♠");
    assert.equal(idx.length, 11 + 2 + 7);
    assert.ok(idx[11].every((p) => !p) && idx[12].every((p) => !p));
    assert.ok(idx.every((row) => row.length === idx[0].length));
  }
});

test("gothic SVG draws the ink in currentColor over a 1px shadow, and covers every card label", () => {
  for (let rank = 2; rank <= 14; rank++) {
    for (const suit of ["♠", "♣", "♥", "♦"]) {
      const svg = gothicIndex(rankLabel(rank), suit);
      assert.match(svg, /^<svg class="gothic gothic-index" viewBox="0 0 \d+ 21"/);
      assert.match(svg, /<g class="gothic-shadow">(<rect [^>]+\/>)+<\/g><g fill="currentColor">(<rect [^>]+\/>)+<\/g><\/svg>$/);
    }
  }
  assert.match(gothicText("20/20"), /viewBox="0 0 \d+ 12"/);
  assert.throws(() => gothicText("X"));
});
