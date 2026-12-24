import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fightShots, fightTimes, blowKind, attackFrames, SHEET_FRAMES, BLOW_SHEETS, QUICK_MS } from "../src/fight.js";
import { BONE, BONE_PX, BONE_TURNS, BONE_KINDS, bonesOf, throwOf, tossPath, numberScale, numberTones, runsPath, burnFrames, shatterGlass, rimMap } from "../src/fight-bits.js";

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

const png = (name) => { const b = readFileSync(new URL(`../src/assets/fx/${name}.png`, import.meta.url)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test("each blow has its effect sheet: two rows, behind the figure and before it, and a frame for every shot", () => {
  for (const rank of RANKS) {
    const kind = blowKind(rank), { w, frames } = BLOW_SHEETS[kind];
    assert.deepEqual(png(`blow_${kind}`), [w * frames, 192]);
    for (const clips of FIGHTS) for (const quick of [false, true]) for (const s of fightShots(rank, clips, quick)) if (s.fx !== null) assert.ok(s.fx < frames, `${rank} effect ${s.fx}`);
  }
});

test("every blow shows its impact with the hit, not before it, and what is left of it after", () => {
  const impact = { dagger: 1, sword: 1, soldier: 1, spear: 1, greatsword: 4 };
  for (const rank of RANKS) for (const quick of [false, true]) {
    const shots = fightShots(rank, ["attack", "death"], quick), hit = shots.findIndex((s) => s.moment === "hit");
    assert.equal(shots[hit].fx, impact[blowKind(rank)]);
    if (!quick) assert.ok(shots[hit + 1].fx > shots[hit].fx);
  }
});

test("your strikes are six frames each, the potion's and the new weapon's three, and the bones and souls fit their sheets", () => {
  for (const name of ["cut_fist", "cut_dagger", "cut_sword", "cut_spear"]) assert.deepEqual(png(name), [96 * 6, 96]);
  assert.deepEqual(png("cut_greatsword"), [128 * 6, 128]);
  assert.deepEqual(png("bones"), [BONE_PX * BONE_TURNS, BONE_PX * BONE_KINDS]);
  assert.deepEqual([png("soul"), png("soul_elite"), png("soul_ace")], [[17 * 7, 20], [17 * 7, 22], [29 * 7, 32]]);
  assert.equal(Object.keys(BONE).length, BONE_KINDS);
});

// ---------- the small parts ----------
test("more bones fly the higher the rank, never more than a handful, and only the tyrant loses a crown", () => {
  const counts = RANKS.map((r) => bonesOf(r).length);
  assert.ok(counts.every((n, i) => i === 0 || n >= counts[i - 1]) && counts.at(-1) <= 14 && counts[0] >= 4);
  for (const r of RANKS) {
    assert.ok(bonesOf(r).every((kind) => kind in BONE));
    assert.equal(bonesOf(r).includes("crown"), r === 14);
    assert.equal(bonesOf(r).includes("skull"), r >= 10);
  }
});

test("a bone goes up, falls, bounces once and lies on the ground, all within 600 ms, in whole art pixels", () => {
  for (const r of RANKS) bonesOf(r).forEach((_, k, all) => {
    const path = tossPath(throwOf(k, all.length, r >= 10), 20);
    assert.ok(path.length <= 18);
    assert.ok(Math.min(...path.map((p) => p.y)) < path[0].y, "it goes up first");
    assert.ok(path.every((p) => p.y <= 20 && Number.isInteger(p.x) && Number.isInteger(p.y) && p.turn >= 0 && p.turn < BONE_TURNS));
    const landings = path.filter((p, i) => p.y === 20 && path[i - 1]?.y < 20).length;
    assert.ok(landings >= 1 && landings <= 2, `${landings} landings`);
    if (path.length < 18) assert.deepEqual(path.at(-1), path.at(-2));
  });
  assert.equal(new Set(bonesOf(14).map((_, k) => JSON.stringify(throwOf(k, 14, true)))).size, 14);
});

test("the number grows with the blow, always fits the card, and has an ink edge all round", () => {
  assert.ok(numberScale(9, 17, 85) > numberScale(3, 12, 85));
  for (const room of [50, 69, 85]) assert.ok(numberScale(14, 17, room) * 19 <= room);
  const bitmap = [[true, false, true], [true, true, true]].map((r) => r.map(Boolean));
  const t = numberTones(bitmap, 2);
  assert.deepEqual([t.w, t.h], [10, 9]);
  const lit = (g) => g.flatMap((row, y) => [...row].flatMap((on, x) => (on ? [[x, y]] : [])));
  assert.equal(lit(t.face).length + lit(t.warm).length, 5 * 4);
  for (const [x, y] of [...lit(t.face), ...lit(t.warm)]) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) assert.ok(t.edge[y + dy][x + dx], `${x},${y}`);
  assert.ok(lit(t.light).every(([x, y]) => t.warm[y][x] || t.face[y][x]));
});

test("runs of cells become one path", () => {
  assert.equal(runsPath([[1, 1, 0, 1], [0, 0, 0, 0]], 2), "M0 0h4v2h-4zM6 0h2v2h-2z");
  assert.equal(runsPath([[0]]), "");
});

test("a card burns from the bottom up, never grows back, and is gone at the last step", () => {
  const cols = 43, rows = 60, steps = 8, list = burnFrames(cols, rows, steps, { top: 9, bottom: 4 });
  const count = (g) => g.flat().filter(Boolean).length;
  assert.equal(list.length, steps + 1);
  assert.equal(count(list[0].left), (cols + 2) * (rows + 13));
  assert.equal(count(list[steps].left), 0);
  for (let s = 1; s <= steps; s++) {
    assert.ok(count(list[s].left) < count(list[s - 1].left));
    list[s].left.forEach((row, y) => row.forEach((on, x) => assert.ok(!on || list[s - 1].left[y][x])));
  }
  const half = list[4].left, at = (y0, y1) => count(half.slice(y0, y1));
  assert.ok(at(9, 29) > at(49, 69) * 3, "the top half outlives the bottom");
  assert.ok(list[3].edge.length > 10 && count(list[3].ember) > 0 && count(list[3].char) > 0);
  assert.equal(burnFrames(cols, rows, steps, { top: 9, bottom: 4 }), list);   // worked out once
});

test("the red keeps to the edge of the screen, and is shortest at the foot, over your health", () => {
  const w = 195, h = 422, map = rimMap(w, h, 24);
  const reach = (from, step, n) => { let d = 0; while (d < n && map[from + step * d]) d++; return d; };
  for (let y = 60; y < h - 60; y++) for (let x = 40; x < w - 40; x++) assert.equal(map[y * w + x], 0);
  let top = 0, foot = 0;
  for (let x = 40; x < w - 40; x++) { top += reach(x, w, 60); foot += reach((h - 1) * w + x, -w, 60); assert.ok(map[x] === 1); }
  assert.ok(foot < top * 0.8, `${foot} against ${top}`);
  assert.ok(foot / (w - 80) < 9);
});

test("the glass breaks from the screen's edge, near cracks first", () => {
  const w = 195, h = 422, { lines, panes } = shatterGlass(w, h, 80);
  assert.ok(lines.length > 40 && lines.length < 120 && panes.length > 2);
  assert.ok(lines.every(([, , near], i) => i === 0 || near >= lines[i - 1][2]));
  for (const [from, , near] of lines) if (near === 0) assert.ok([0, w - 1].includes(from[0]) || [0, h - 1].includes(from[1]));
  assert.deepEqual(shatterGlass(w, h, 80), { lines, panes });
});
