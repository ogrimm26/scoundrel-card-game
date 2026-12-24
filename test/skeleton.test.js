import test from "node:test";
import assert from "node:assert/strict";
import { skeletonArt, tierClips, TIER_NAMES } from "../src/skeleton.js";
import { GLYPHS, SUITS, textBitmap, indexBitmap, gothicIndex, gothicText } from "../src/gothic.js";
import { rankLabel, resolveCard } from "../src/game.js";
import { SHEET_FRAMES, attackFrames, blowKind } from "../src/fight.js";
import { readFileSync } from "node:fs";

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

test("a tier skeleton attacks when it hurts you, then dies; mid-room it uses the short death", () => {
  const m = card("♠", 9);
  const before = stateWith([m, card("♥", 2), card("♦", 3), card("♣", 4)], { deck: [card("♠", 7)] });
  assert.deepEqual(tierClips(before, resolveCard(before, m.id, "bare"), m), ["attack", "death_short"]);
  const armed = stateWith([m, card("♥", 2), card("♦", 3), card("♣", 4)], { deck: [card("♠", 7)], weapon: card("♦", 10) });
  assert.deepEqual(tierClips(armed, resolveCard(armed, m.id, "weapon"), m), ["death_short"]);
});

test("a tier skeleton gets the full death when its fight ends the room", () => {
  const m = card("♣", 9);
  const before = stateWith([m, card("♥", 2)], { deck: [card("♠", 7), card("♠", 8), card("♠", 9), card("♠", 10)],
    weapon: card("♦", 10), actionsThisRoom: 2 });
  const after = resolveCard(before, m.id, "weapon");
  assert.ok(after.roomsCleared > before.roomsCleared, "this fight should clear the room");
  assert.deepEqual(tierClips(before, after, m), ["death"]);
});

test("if the hero falls a tier skeleton only attacks, and grunts get no tier clips", () => {
  const m = card("♣", 14);
  const before = stateWith([m, card("♥", 2), card("♦", 3), card("♣", 4)], { health: 5 });
  const after = resolveCard(before, m.id, "bare");
  assert.equal(after.status, "lost");
  assert.deepEqual(tierClips(before, after, m), ["attack"]);
  const g = card("♠", 3);
  assert.deepEqual(tierClips(before, resolveCard(stateWith([g]), g.id, "bare"), g), []);
});

test("every skeleton's sheets have one 48px frame for each the fight counts on", () => {
  const png = (path) => { const b = readFileSync(new URL(`../src/assets/${path}.png`, import.meta.url)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
  const frames = (rank, clip) => clip === "attack" ? attackFrames(rank) : SHEET_FRAMES[clip];
  for (const clip of ["attack", "death", "death_short"]) {
    assert.deepEqual(png(`grunt/dagger_${clip}`), [48 * frames(2, clip), 48], `dagger ${clip}`);
    assert.deepEqual(png(`grunt/sword_${clip}`), [48 * frames(4, clip), 48], `sword ${clip}`);
    for (let rank = 6; rank <= 14; rank++) {
      assert.deepEqual(png(`skeleton/rank_${String(rank).padStart(2, "0")}_${clip}`), [48 * frames(rank, clip), 48], `${rank} ${clip}`);
    }
  }
});

// The idles' timelines, written by tools/skeletons/idle.py together with the sheets they play.
const css = readFileSync(new URL("../src/skeleton-idle.css", import.meta.url), "utf8");
const timeline = (name) => {
  const body = css.match(new RegExp(`@keyframes ${name}\\{(.*)\\}\\n`))[1];
  const at = [...body.matchAll(/([\d.%,]+)\{background-position-x:(?:0|calc\(-\d+px\*var\(--\w\)\*(\d+)\))\}/g)]
    .flatMap(([, when, cell]) => when.split(",").map((t) => [parseFloat(t), Number(cell ?? 0)]));
  return at.sort((a, b) => a[0] - b[0]);
};
const cellsOf = (path, cell = 48) => readFileSync(new URL(`../src/assets/${path}.png`, import.meta.url)).readUInt32BE(16) / cell;

test("each idle plays every cell of its sheet and no other, and starts and ends its round breathing", () => {
  const used = (name) => timeline(name).map(([, cell]) => cell);
  const common = ["skeleton-see", "skeleton-wake", "skeleton-seethe"].flatMap(used);   // the same cells in every sheet
  for (let rank = 2; rank <= 14; rank++) {
    const kind = blowKind(rank), idle = timeline(`idle-${kind}`);
    const path = rank <= 5 ? `grunt/${kind}_idle` : `skeleton/rank_${String(rank).padStart(2, "0")}_idle`;
    assert.deepEqual([...new Set([...idle.map(([, cell]) => cell), ...common])].sort((a, b) => a - b), [...Array(cellsOf(path)).keys()], path);
    assert.deepEqual([idle[0], idle.at(-1)[1]], [[0, 0], 7], path);
    assert.ok(idle.every(([t], i) => i === 0 || t > idle[i - 1][0]), "every cell has its moment");
  }
  assert.equal(Math.max(...used("grunt-flame")) + 1, cellsOf("grunt/card_flame", 15));
});

test("two skeletons of one kind in one room are not in step: most of the time they show different cells", () => {
  for (const kind of ["dagger", "sword", "soldier", "spear", "greatsword"]) {
    const [, round, lag] = css.match(new RegExp(`--idle:idle-${kind} ([\\d.]+)s step-end calc\\(var\\(--clock,0s\\) - var\\(--i,0\\)\\*([\\d.]+)s\\)`)).map(Number);
    const idle = timeline(`idle-${kind}`);
    const shows = (seat, t) => idle.findLast(([at]) => at <= ((t + seat * lag) % round) / round * 100)[1];
    for (const apart of [1, 2, 3]) {
      let same = 0;
      for (let k = 0; k < 400; k++) if (shows(0, k / 400 * round) === shows(apart, k / 400 * round)) same++;
      assert.ok(same / 400 < 0.25, `${kind}, ${apart} seats apart: ${same / 4}%`);
    }
  }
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
