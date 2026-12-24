import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fightShots, fightTimes, blowKind, attackFrames, SHEET_FRAMES, QUICK_MS } from "../src/fight.js";

const RANKS = Array.from({ length: 13 }, (_, i) => i + 2);
const FIGHTS = [["attack", "death_short"], ["attack", "death"], ["death_short"], ["death"], ["attack"]];
const total = (shots) => shots.reduce((ms, s) => ms + s.ms, 0);

test("blows land fast: within 170 ms of the tap, the tyrant's within 250, and yours before half a second", () => {
  for (const rank of RANKS) {
    const t = fightTimes(fightShots(rank, ["attack", "death_short"]));
    assert.ok(t.hit >= 100 && t.hit <= (rank === 14 ? 250 : 170), `${rank} hits at ${t.hit}`);
    assert.ok(t.struck > t.hit && t.struck <= (rank === 14 ? 480 : 350), `${rank} is struck at ${t.struck}`);
    assert.ok(t.total < 1000);
  }
  assert.equal(fightTimes(fightShots(9, ["death_short"])).struck, 0);   // unhurt, your strike lands with the tap
});

test("the heavier the weapon, the longer the picture stands still on its blow", () => {
  const stop = (rank) => fightShots(rank, ["attack"]).find((s) => s.moment === "hit").ms;
  assert.ok(stop(2) < stop(4) && stop(4) < stop(6));
  const tyrant = fightShots(14, ["attack"]);
  const at = tyrant.findIndex((s) => s.moment === "hit");
  assert.ok(tyrant[at].ms + tyrant[at + 1].ms > stop(6));               // his blade stays out over two frames
});

test("a fight over a newly dealt card is over in time, and still shows the blow and your strike", () => {
  for (const rank of RANKS) for (const clips of [["attack", "death"], ["death"]]) {
    const shots = fightShots(rank, clips, true);
    assert.ok(total(shots) <= QUICK_MS, `${rank} ${clips}: ${total(shots)}`);
    assert.ok(shots.every((s) => s.ms >= 30), "no shot is too short to be seen");
    if (clips[0] === "attack") assert.ok(shots.find((s) => s.moment === "hit").ms >= 60);
    assert.ok(shots.some((s) => s.moment === "struck"));
  }
});

test("every shot exists in its sheet, starts where the last one ends, and every fight ends on the pile", () => {
  for (const rank of RANKS) for (const clips of FIGHTS) for (const quick of [false, true]) {
    if (quick && !clips.includes("death")) continue;
    let at = 0;
    const shots = fightShots(rank, clips, quick);
    for (const s of shots) {
      assert.equal(s.at, at); at += s.ms;
      assert.ok(s.i < (s.clip === "attack" ? attackFrames(rank) : SHEET_FRAMES[s.clip]));
    }
    assert.equal(fightTimes(shots).total, at);
    const last = shots.at(-1);
    if (last.clip !== "attack") assert.equal(last.i, SHEET_FRAMES[last.clip] - 1);
  }
});

test("a skeleton that hurt you is struck at full stretch and never walks back to its stance", () => {
  for (const rank of RANKS) {
    const shots = fightShots(rank, ["attack", "death_short"]);
    const hit = shots.findIndex((s) => s.moment === "hit"), struck = shots.findIndex((s) => s.moment === "struck");
    assert.equal(shots[struck].i, rank === 14 ? 10 : attackFrames(rank) - 1);
    assert.ok(shots.slice(hit, struck).every((s) => s.i - shots[hit].i <= 2));
    assert.ok(shots[struck + 1].clip === "death_short" && shots[struck + 1].i >= 3);
  }
});

test("each blow has its effect sheet: 96px frames, one row behind the figure and one before it", () => {
  const png = (name) => { const b = readFileSync(new URL(`../src/assets/fx/${name}.png`, import.meta.url)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
  for (const rank of RANKS) {
    const [w, h] = png(`blow_${blowKind(rank)}`);
    assert.equal(h, 192);
    for (const clips of FIGHTS) for (const s of fightShots(rank, clips)) if (s.fx !== null) assert.ok((s.fx + 1) * 96 <= w, `${rank} effect ${s.fx}`);
  }
  for (const name of ["cut_fist", "cut_dagger", "cut_sword", "cut_spear", "cut_greatsword", "splash", "gleam"]) assert.deepEqual(png(name), [288, 96]);
});
