import test from "node:test";
import assert from "node:assert/strict";
import { SOUNDS, cuesOf, handCues, ringOf } from "../src/sounds/strikes.js";
import { renderSound } from "../src/sound-synth.js";
import { createGame, resolveCard } from "../src/game.js";
import { planEffects } from "../src/fx-plan.js";
import { weaponKind } from "../src/weapon.js";
import { strikeLimit } from "../src/arms.js";

const RATE = 32000, KINDS = ["dagger", "sword", "spear", "greatsword"];
const card = (id) => ({ suit: id[0], rank: +id.slice(2), id });
const crossings = (a) => { let n = 0; for (let i = 1; i < a.length; i++) if ((a[i] < 0) !== (a[i - 1] < 0)) n++; return n / 2 / (a.length / RATE); };   // Hz, for a plain tone
// How long a sound takes to fall to a tenth of its peak, and stay there.
const ringing = (a) => { const top = a.reduce((m, v) => Math.max(m, Math.abs(v)), 0); let i = a.length; while (i-- > 0 && Math.abs(a[i]) < top / 10); return i / RATE; };

// The cues of a run of moves, one list for each: the cards' ids, or [id, "bare"].
function played(ids, { motion = true } = {}) {
  const cards = ids.map((m) => card([m].flat()[0]));
  let game = { ...createGame(), health: 99, maxHealth: 99, room: cards, deck: [card("♥-2"), card("♥-3"), card("♥-4"), card("♥-5")] };
  return ids.map((m) => {
    const [id, mode = "weapon"] = [m].flat(), prev = game;
    game = resolveCard(prev, id, mode);
    const effects = planEffects(prev, game);
    return cuesOf(effects, { blow: 0, equipped: 192, dropped: 416, motion, prev, game, x: () => 0.3,
      mine: effects.some((e) => e.type === "weaponKill") ? weaponKind(prev.weapon.rank) : "fist", taken: weaponKind(game.weapon?.rank) });
  });
}
const names = (cues) => cues.map((c) => c.name);
const ringIn = (cues) => cues.find((c) => c.name.startsWith("ring_"));

test("every kill leaves the ring a step lower, in D minor, and never longer or brighter; a spent blade has none", () => {
  for (const kind of ["dagger", "sword"]) {   // plain enough to count their waves
    const heard = Array.from({ length: 12 }, (_, i) => ringOf(kind, 13 - i)).map(({ name, rate }) => {
      const a = renderSound(name, RATE);
      return { take: +name.at(-1), hz: crossings(a.slice(a.length >> 2, a.length >> 1)) * rate };
    });
    heard.forEach(({ take, hz }, i) => {
      const note = 69 + 12 * Math.log2(hz / 440);
      assert.ok(Math.abs(note - Math.round(note)) < 0.2 && [0, 2, 4, 5, 7, 9].includes(Math.round(note) % 12), `${kind} ${13 - i} rings at ${hz.toFixed(0)} Hz`);
      if (i) assert.ok(hz < heard[i - 1].hz && take >= heard[i - 1].take, `${kind} ${13 - i}`);
    });
  }
  for (const kind of KINDS) {
    const long = Array.from({ length: 6 }, (_, take) => ringing(renderSound(`ring_${kind}_${take}`, RATE)));
    for (let i = 1; i < 6; i++) assert.ok(long[i] < long[i - 1] * 0.9, `${kind}: ${long.map((s) => s.toFixed(2)).join(" ")}`);
    assert.equal(ringOf(kind, 1), null);
  }
});

test("a fresh blade is at its brightest, whatever it meets first", () => {
  for (let limit = 2; limit <= 13; limit++) assert.ok(+ringOf("sword", limit, true).name.at(-1) <= 3 && +ringOf("sword", limit, true).name.at(-1) <= +ringOf("sword", limit).name.at(-1));
  assert.equal(ringOf("sword", Infinity).name, "ring_sword_0");
});

test("a run of kills is heard: the ring wears down, and the last one is a clunk", () => {
  const [, king, ten, seven, four, two] = played(["♦-5", "♠-13", "♠-10", "♠-7", "♠-4", "♠-2"]);
  const takes = [king, ten, seven, four].map((c) => +ringIn(c).name.at(-1));
  assert.deepEqual(takes, [...takes].sort((a, b) => a - b));
  assert.ok(takes[0] === 0 && takes[3] >= 4);
  assert.ok(!names(king).includes("block") && names(four).includes("block"));
  assert.ok(!ringIn(two) && names(two).includes("spent"));
});

test("steel rings, a fist does not, and a blow taken whole is a clang", () => {
  const [, bare, struck] = played(["♦-5", ["♠-9", "bare"], "♠-8"]);
  assert.deepEqual(names(bare), ["cut_fist"]);
  assert.ok(names(struck).includes("cut_sword") && ringIn(struck));
  // The first 60 ms tell them apart: bone and knuckles are dark, an edge is bright.
  const start = (name) => { const a = renderSound(name, RATE), from = Math.floor((SOUNDS[name].hit ?? 0) * RATE); return crossings(a.slice(from, from + RATE * 0.06)); };
  for (const name of ["cut_dagger", "cut_sword", "block"]) assert.ok(start(name) > start("cut_fist") * 1.4, `${name} ${start(name).toFixed(0)} fist ${start("cut_fist").toFixed(0)}`);
});

test("a better weapon has a longer flourish, the enchanted two a charm, and the old one falls as what it is", () => {
  const count = (rank) => names(played([`♦-${rank}`])[0]).filter((n) => n === "glint").length;
  assert.ok(count(2) < count(5) && count(5) < count(10));
  for (let rank = 2; rank <= 10; rank++) {
    const cues = names(played([`♦-${rank}`])[0]);
    assert.equal(cues.includes("charm"), rank === 6 || rank === 10, `${rank}`);
    assert.ok(cues.includes(`equip_${weaponKind(rank)}`) && !cues.some((n) => n.startsWith("drop_")));
  }
  assert.ok(names(played(["♦-7", "♦-9"])[1]).includes("drop_spear"));
});

test("the hand puts it away and draws it again, and a drawn blade sings what it has left", () => {
  const armed = (weaponLastKill) => ({ weapon: card("♦-8"), weaponLastKill });
  assert.deepEqual(names(handCues(armed(null), true)), ["sheathe"]);
  assert.deepEqual(names(handCues(armed(null), false)), ["draw", "ring_spear_0"]);
  assert.equal(handCues(armed(5), false)[1].name, ringOf("spear", strikeLimit(armed(5))).name);
  assert.deepEqual(names(handCues(armed(2), false)), ["draw"]);
});

test("every sound made here is played by some move", () => {
  const all = new Set(["sheathe", "draw", ...KINDS.flatMap((kind) => Array.from({ length: 12 }, (_, i) => ringOf(kind, i + 2).name))]);
  for (let rank = 2; rank <= 10; rank++) for (const list of played([`♦-${rank}`, "♠-3", "♠-2", ["♠-9", "bare"], "♦-2"])) names(list).forEach((n) => all.add(n));
  assert.deepEqual(Object.keys(SOUNDS).filter((n) => !all.has(n)), []);
  assert.deepEqual([...all].filter((n) => !SOUNDS[n]), []);
});
