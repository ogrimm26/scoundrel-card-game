import test from "node:test";
import assert from "node:assert/strict";
import { canUndo, createGame, resolveCard, fleeRoom, isMonster } from "../src/game.js";
import { canStrike } from "../src/arms.js";
import { createKeeper, readRun, RUN_KEY } from "../src/run.js";
import { createRecord, loadStats, runsOf } from "../src/stats.js";
import { sceneIndex } from "../src/scene.js";
import { seatCards } from "../src/seats.js";
import * as realStore from "../src/store.js";

const makeStore = () => { const data = new Map(); return { data, read: (k) => data.get(k) ?? null, write: (k, v) => { data.set(k, v); return true; }, remove: (k) => { data.delete(k); } }; };
const dice = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// One tab: what main.js does around the rules, without the page.
function tab(store, random, time = { t: 0 }) {
  const record = createRecord({ store, now: () => time.t }), runs = createKeeper({ store, me: String(random()) });
  const t = { record, runs, game: null, seats: [], scene: 0, sheathed: false,
    deal(kind) { t.game = createGame(random); t.seats = seatCards([], t.game.room); t.scene = sceneIndex(t.game); t.sheathed = false; record.start(!kind); runs.deal(kind ? null : t.game); },
    open() { const run = runs.load(); record.pickUp(run); record.resume(); if (run) runs.claim({ ms: run.ms, sheathed: run.sheathed }); if (run) Object.assign(t, { game: run.game, seats: run.seats, scene: run.scene, sheathed: run.sheathed }); return run; },
    move(next) { const before = t.game; if (next === before) return; t.game = next; t.seats = seatCards(t.seats, next.room); t.scene = sceneIndex(next, t.scene); record.move(before, next); runs.move(before, next, { ms: record.time(), sheathed: t.sheathed }); },
    any() { const c = t.game.room[Math.floor(random() * t.game.room.length)];
      return random() < 0.15 ? fleeRoom(t.game) : resolveCard(t.game, c.id, isMonster(c) && !(canStrike(t.game, c) && random() < 0.8) ? "bare" : "weapon"); } };
  return t;
}

test("a run comes back exactly as it was left, at any move, and is counted once however often the page closed", () => {
  const random = dice(11), store = makeStore(), time = { t: 0 };
  let won = 0, lost = 0, left = 0, slain = 0, blocked = 0, ms = 0;
  for (let i = 0; i < 150; i++) {
    let t = tab(store, random, time);
    t.open(); t.deal();
    const quit = random() < 0.15 ? 1 + Math.floor(random() * 8) : Infinity;
    for (let n = 0; t.game.status === "playing" && n < quit;) {
      const was = t.game;
      t.move(t.any());
      if (t.game === was) continue;
      n += 1; time.t += 700;
      if (t.game.status !== "playing") break;
      const keep = () => { t.record.save(); t.runs.save({ ms: t.record.time(), sheathed: t.sheathed }); };
      if (random() < 0.3) { t.sheathed = Boolean(t.game.weapon) && !t.sheathed; keep(); }
      if (random() < 0.4) {   // the phone closes the page, with or without a word
        if (random() < 0.5) keep();
        const old = t;
        t = tab(store, random, time);
        const run = t.open();
        assert.deepEqual(run.game, old.game);
        assert.deepEqual(run.seats, old.seats);
        assert.equal(run.scene, old.scene);
        assert.equal(run.sheathed, old.sheathed);
      }
    }
    if (t.game.status === "won") won++; else if (t.game.status === "lost") lost++; else { left++; ms += t.record.time(); t.deal(); }
    assert.equal(store.read(RUN_KEY), null, "an ended run is not kept");
    if (t.game.status !== "playing") { const e = t.record.ended(); slain += e.slain; blocked += e.blocked; ms += e.ms; }
  }
  const s = loadStats(store);
  assert.ok(lost && left);
  assert.deepEqual([s.won, s.lost, s.left], [won, lost, left]);
  assert.ok(s.slain >= slain && s.blocked >= blocked);
  assert.equal(s.ms, ms, "the time of all runs is the time of each");
});

test("the figures at the end are those of the whole run, not of the last visit", () => {
  const store = makeStore(), time = { t: 0 }, card = (id) => ({ suit: id[0], rank: +id.slice(2), id });
  const first = tab(store, dice(3), time);
  first.open(); first.deal();
  while (first.game.discard.filter(isMonster).length < 1) first.move(resolveCard(first.game, first.game.room[0].id, "bare"));
  if (first.game.status !== "playing") return assert.fail("pick another seed");
  time.t += 5000; first.record.pause(); first.record.save(); first.runs.save({ ms: first.record.time(), sheathed: false });
  time.t += 9e6;
  const then = tab(store, dice(4), time);
  assert.ok(then.open());
  time.t += 2000;
  const before = { ...then.game, health: 3, room: [card("♠-14"), ...then.game.room.slice(1)] };
  then.record.move(before, resolveCard(before, "♠-14", "bare"));
  assert.equal(then.record.ended().ms, 7000);
  assert.equal(then.record.ended().slain, 1);
  assert.equal(loadStats(store).ms, 7000);
});

test("a move can't be taken back by opening the page again, not even the last one", () => {
  const store = makeStore(), random = dice(5);
  const t = tab(store, random);
  t.open(); t.deal();
  while (t.game.status === "playing") {
    t.move(t.any());
    const again = createKeeper({ store }).load();
    if (t.game.status === "playing") assert.deepEqual(again.game, t.game); else assert.equal(again, null);
  }
  assert.equal(runsOf(loadStats(store)), 1);
});

test("a run that has not begun is not kept, nor is a lesson, and a lesson or a new run ends the kept one", () => {
  const store = makeStore(), t = tab(store, dice(6));
  t.open(); t.deal();
  t.runs.save({ ms: 5, sheathed: false });
  assert.equal(store.read(RUN_KEY), null);
  t.move(fleeRoom(t.game));
  assert.ok(readRun(store.read(RUN_KEY)));
  t.deal("simplified");
  assert.equal(store.read(RUN_KEY), null);
  assert.equal(loadStats(store).left, 1);
  t.move(fleeRoom(t.game));
  t.runs.save({ ms: 5, sheathed: false });
  assert.equal(store.read(RUN_KEY), null);
  assert.equal(runsOf(loadStats(store)), 1);
});

test("a damaged, made up or outdated run is dropped", () => {
  const store = makeStore(), t = tab(store, dice(8));
  t.open(); t.deal();
  for (let i = 0; i < 2; i++) t.move(resolveCard(t.game, t.game.room[0].id, "bare"));
  const good = JSON.parse(store.read(RUN_KEY));
  assert.ok(readRun(JSON.stringify(good)));
  const swap = (list, i, x) => list.map((y, k) => k === i ? x : y);
  const bad = [null, "", "{", "null", "7", "[]", '"flee"', store.read(RUN_KEY).slice(0, -9),
    ...[{ v: 0 }, { v: 2 }, { v: "1" }, { deck: null }, { deck: "x" }, { deck: [] }, { deck: good.deck.slice(1) }, { deck: [...good.deck, "♠-2"] },
      { deck: swap(good.deck, 5, good.deck[4]) }, { deck: swap(good.deck, 5, "♥-14") }, { deck: swap(good.deck, 5, { id: "♠-2" }) }, { deck: swap(good.deck, 5, null) },
      { moves: null }, { moves: [] }, { moves: {} }, { moves: [...good.moves, good.moves[0]] }, { moves: [...good.moves, "flee"] }, { moves: [good.deck[30]] }, { moves: [5] }, { moves: [null] },
      { moves: ["flee", "flee"] }, { moves: ["toString"] }, { moves: ["bare "] }].map((o) => JSON.stringify({ ...good, ...o }))];
  for (const text of bad) {
    assert.equal(readRun(text), null, String(text).slice(0, 90));
    if (text) { store.write(RUN_KEY, text); const k = createKeeper({ store }); assert.equal(k.load(), null); assert.equal(k.stale(), false); }
  }
  for (const ms of [-5, "9", null, undefined, 1e400]) assert.equal(readRun(JSON.stringify({ ...good, ms })).ms, 0);
  assert.equal(readRun(JSON.stringify({ ...good, sheathed: "yes" })).sheathed, false);
  // a run that is over is no run to go on with
  const end = tab(makeStore(), dice(9)); end.open(); end.deal();
  const deck = [...end.game.room, ...end.game.deck].map((c) => c.id), moves = [];
  while (end.game.status === "playing") { const id = end.game.room[0].id; end.move(resolveCard(end.game, id, "bare")); moves.push(`bare ${id}`); }
  assert.equal(readRun(JSON.stringify({ v: 1, deck, moves, ms: 1 })), null);
  assert.ok(readRun(JSON.stringify({ v: 1, deck, moves: moves.slice(0, -1), ms: 1 })));
});

test("one run in two tabs: the last to go on with it has it, and it is counted once", () => {
  const store = makeStore(), a = tab(store, dice(21)), b = tab(store, dice(22));
  a.open(); a.deal();
  a.move(fleeRoom(a.game));
  assert.ok(b.runs.load());
  const first = store.read(RUN_KEY);
  b.runs.save({ ms: 1, sheathed: false });          // only looking: the second tab waits on its opening screen
  assert.equal(store.read(RUN_KEY), first);
  assert.equal(a.runs.stale(), false);
  assert.ok(b.open());                              // Continue in the second tab
  assert.ok(a.runs.stale());
  const kept = store.read(RUN_KEY);
  a.runs.save({ ms: 99, sheathed: true });          // the first tab goes out of sight: it must not write over the other
  assert.equal(store.read(RUN_KEY), kept);
  while (b.game.status === "playing") b.move(resolveCard(b.game, b.game.room[0].id, "bare"));
  assert.ok(a.runs.stale());
  assert.equal(a.open(), null);                     // it lets go, and nothing is given up
  a.deal();
  assert.equal(runsOf(loadStats(store)), 1);
  assert.equal(b.runs.stale(), false);
});

test("with storage refused or full, play goes on, and no older table is left behind", () => {
  const store = makeStore(), t = tab(store, dice(31));
  t.open(); t.deal();
  t.move(fleeRoom(t.game));
  assert.ok(t.runs.kept());
  store.write = () => false;                        // full from here on
  t.move(resolveCard(t.game, t.game.room[0].id, "bare"));
  assert.equal(t.game.actionsThisRoom, 1);
  assert.equal(store.read(RUN_KEY), null);
  assert.equal(t.runs.stale(), false);
  assert.equal(t.runs.kept(), false);
});

test("the store itself says whether a value will last, and can let one go", () => {
  const data = new Map();
  let full = false;
  globalThis.localStorage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => { if (full) throw new Error("full"); data.set(k, v); }, removeItem: (k) => { data.delete(k); } };
  try {
    assert.equal(realStore.write("x", "1"), true);
    full = true;
    assert.equal(realStore.write("x", "2"), false);
    assert.equal(realStore.read("x"), "2");
    realStore.remove("x");
    assert.equal(realStore.read("x"), null);
    assert.equal(data.has("x"), false);
  } finally { delete globalThis.localStorage; }
  assert.equal(realStore.write("y", "1"), false);
  assert.equal(realStore.read("y"), "1");
  realStore.remove("y");
  assert.equal(realStore.read("y"), null);
});

test("a move taken back leaves the run, the stats and the next visit as if it had never been played", () => {
  const random = dice(5), store = makeStore();
  let undone = 0;
  for (let i = 0; i < 120; i++) {
    let t = tab(store, random);
    t.open(); t.deal();
    while (t.game.status === "playing") {
      const was = t.game, text = store.read(RUN_KEY), { ms: _, ...numbers } = loadStats(store);
      t.move(t.any());
      if (t.game === was || !canUndo(was, t.game)) continue;
      assert.deepEqual(readRun(store.read(RUN_KEY)).back, was, "it can still be taken back after a reload");
      if (random() < 0.5) continue;
      if (random() < 0.3) { t = tab(store, random); t.open(); }
      const after = t.game;
      t.game = was;
      t.record.undo(was, after);
      t.runs.undo({ ms: t.record.time(), sheathed: t.sheathed });
      t.seats = seatCards(t.seats, was.room);
      const { ms: __, ...now } = loadStats(store);
      assert.deepEqual(now, numbers);
      const moves = (kept) => kept && JSON.parse(kept).moves;
      assert.deepEqual(moves(store.read(RUN_KEY)), moves(text));
      undone++;
    }
  }
  assert.ok(undone > 100);
});
