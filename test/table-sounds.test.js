import test from "node:test";
import assert from "node:assert/strict";
import { cuesOf, pressSound, riff, SOUNDS } from "../src/sounds/table.js";
import { beadRate } from "../src/hud-view.js";

const t = { dealt: (i) => 60 + 45 * i, hidden: () => false, hearts: 228, endAt: 0, game: { maxHealth: 20, roomsCleared: 0 }, x: () => 0.5 };
const named = (cues, name) => cues.filter((c) => c.name === name);
const heal = (rank, amount, more) => cuesOf([{ type: "heal", cardId: `♥-${rank}`, amount, from: 1, to: 1 + amount }], { ...t, ...more });

test("a room's cards come down on rising notes, each on its own frame, and the next room on others", () => {
  for (let room = 0; room < 6; room++) for (const n of [1, 2, 3, 4]) {
    const notes = riff(n, room);
    assert.equal(notes.length, n);
    assert.ok(notes.every((v, i) => !i || v > notes[i - 1]));
    assert.ok(notes.every((v) => [0, 3, 5, 7, 10].includes((v + 12) % 12)), "D F G A C");
  }
  assert.notDeepEqual(riff(4, 0), riff(4, 1));
  const deals = named(cuesOf([{ type: "deal", ids: ["♣-2", "♦-3", "♥-4", "♠-5"] }], t), "deal");
  assert.deepEqual(deals.map((c) => c.at), [60, 105, 150, 195]);
  assert.ok(deals.every((c, i) => c.lead && (!i || c.rate > deals[i - 1].rate)));
});

test("an ace is slower and louder than the rest and a bell tolls for it, but only as the fight over it ends", () => {
  const ids = ["♣-2", "♠-14", "♥-4"], open = cuesOf([{ type: "deal", ids }], t);
  const [two, ace] = named(open, "deal");
  assert.ok(ace.rate < two.rate && ace.gain > two.gain);
  assert.deepEqual(named(open, "toll").map((c) => c.at), [105]);
  const under = cuesOf([{ type: "deal", ids }], { ...t, endAt: 470, hidden: (id) => id === "♠-14" });
  assert.equal(named(under, "deal").length, 2);
  assert.deepEqual(named(under, "toll").map((c) => c.at), [470]);
  assert.equal(named(cuesOf([{ type: "deal", ids: ["♠-14", "♣-14"] }], t), "toll").length, 1, "one bell for both");
});

test("a bigger potion is a deeper drink and a longer run of hearts, which starts as they land", () => {
  const [small, big] = [heal(2, 2), heal(10, 10)];
  assert.equal(small[0].name, "potion");
  assert.equal(big[0].name, "potion_big");
  assert.ok(heal(5, 5)[0].rate < small[0].rate && big[0].rate < heal(6, 6)[0].rate);
  assert.equal(small[1].at, 228);
  const lengths = [1, 3, 5, 7, 9].map((amount) => SOUNDS[heal(9, amount)[1].name].s);
  assert.ok(lengths.every((s, i) => !i || s > lengths[i - 1]));
  assert.equal(heal(10, 10, { hearts: 0 })[1].at > 100, true, "with nothing flying, still after a swallow");
});

test("a card, a button and a gilded button are told apart by the finger", () => {
  const el = (card, ...cls) => ({ dataset: card ? { card } : {}, classList: { contains: (c) => cls.includes(c) } });
  assert.deepEqual([el("♠-2"), el(null, "px-btn"), el(null, "px-btn", "primary")].map(pressSound), ["tap", "press", "press_gold"]);
});

test("the beads of a count climb, however many there are", () => {
  for (const n of [1, 2, 9]) {
    const rates = Array.from({ length: n }, (_, i) => beadRate(i, n));
    assert.ok(rates.every((r, i) => r > 0.5 && r < 1.5 && (!i || r > rates[i - 1])));
  }
});
