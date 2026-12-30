import test from "node:test";
import assert from "node:assert/strict";
import { createGame, resolveCard, fleeRoom, isMonster } from "../src/game.js";
import { createRecord, parseStats, loadStats, percent, duration, short, nemesis, closestFall, typicalFall, fallSteps, winRate, runsOf, STATS_KEY, IDLE_MS } from "../src/stats.js";
import { endSummary, clockFace } from "../src/end.js";

const card = (suit, rank) => ({ suit, rank, id: `${suit}-${rank}` });
const at = (room, extra = {}) => ({ ...createGame(), deck: [], room, ...extra });

function setup() {
  const data = new Map(), time = { t: 1000 };
  const store = { read: (k) => data.get(k) ?? null, write: (k, v) => { data.set(k, v); } };
  const record = createRecord({ store, now: () => time.t });
  return { store, time, record, stats: () => loadStats(store) };
}
const play = (record, game, id, mode) => { const next = resolveCard(game, id, mode); record.move(game, next); return next; };

test("a win counts once, with its health, time and streak", () => {
  const { record, time, stats } = setup();
  record.resume(); record.start();
  const game = at([card("♠", 3), card("♥", 2)]);
  time.t += 5000;
  const mid = play(record, game, "♠-3");
  time.t += 2500;
  const end = play(record, mid, "♥-2");
  assert.equal(end.status, "won");
  record.move(end, end);
  const s = stats();
  assert.deepEqual([s.won, s.lost, s.left, s.streak, s.bestStreak, s.bestHealth, s.fastest, s.ms], [1, 0, 0, 1, 1, 19, 7500, 7500]);
  assert.equal(s.healed, 2);
  assert.equal(s.slain, 1);
  record.start();
  assert.equal(stats().left, 0);
});

test("a death counts as a loss, by its killer and the cards left, and ends the streak", () => {
  const { record, stats, store } = setup();
  store.write(STATS_KEY, JSON.stringify({ streak: 2, bestStreak: 2, won: 2 }));
  record.start();
  play(record, at([card("♠", 13), card("♥", 2)], { health: 5, deck: [card("♠", 4)] }), "♠-13");
  const s = stats();
  assert.deepEqual([s.won, s.lost, s.streak, s.bestStreak], [2, 1, 0, 2]);
  assert.deepEqual(s.falls, { 3: 1 });   // the killer still stands
  assert.deepEqual(s.killers, { 13: 1 });
  assert.equal(s.slain, 0);
});

test("New run gives up a run only once it has started; fleeing starts it too", () => {
  const { record, stats } = setup();
  record.start(); record.start();
  assert.equal(runsOf(stats()), 0);
  const game = createGame();
  record.move(game, fleeRoom(game));
  record.start();
  const s = stats();
  assert.deepEqual([s.won, s.lost, s.left, s.slain, s.healed], [0, 0, 1, 0, 0]);
});

test("the lesson leaves no trace", () => {
  const { record, stats, time } = setup();
  record.resume(); record.start(false);
  time.t += 9000;
  play(record, at([card("♠", 13)], { health: 5 }), "♠-13");
  record.save(); record.start();
  assert.deepEqual(stats(), parseStats(null));
});

test("the clock stands still while paused, and a long pause between touches adds a minute at most", () => {
  const { record, stats, time } = setup();
  record.resume(); record.start();
  const game = createGame();
  record.move(game, fleeRoom(game));
  time.t += 4000; record.pause();
  time.t += 3_600_000; record.resume();
  time.t += 1000; record.save();
  assert.equal(stats().ms, 5000);
  time.t += 3_600_000; record.touch(); record.save();
  assert.equal(stats().ms, 5000 + IDLE_MS);
});

test("saving twice adds nothing twice, and part milliseconds are not lost", () => {
  const { record, stats, time } = setup();
  record.resume(); record.start();
  const game = createGame();
  record.move(game, fleeRoom(game));
  for (let i = 0; i < 10; i++) { time.t += 0.5; record.save(); }
  assert.equal(stats().ms, 5);
});

test("two open tabs add to the same record", () => {
  const { store, stats } = setup();
  const a = createRecord({ store, now: () => 0 }), b = createRecord({ store, now: () => 0 });
  a.start(); b.start();
  play(a, at([card("♠", 13)], { health: 5 }), "♠-13");
  play(b, at([card("♠", 3)]), "♠-3");
  assert.deepEqual([stats().won, stats().lost], [1, 1]);
});

test("a weapon's block is what it took off the blow", () => {
  const { record, stats } = setup();
  record.start();
  const game = at([card("♠", 9), card("♣", 4), card("♠", 12), card("♥", 2)], { weapon: card("♦", 6), deck: [card("♥", 3)] });
  const one = play(record, game, "♠-9", "weapon");       // blocks 6
  const two = play(record, one, "♣-4", "weapon");        // blocks 4
  play(record, two, "♣-4", "weapon");                     // gone: nothing happens
  record.save();
  assert.equal(stats().blocked, 10);
  assert.equal(stats().slain, 2);
});

test("damaged or foreign saved text still gives a full record", () => {
  const empty = parseStats(null);
  for (const bad of ["", "{", "null", "7", "[]", '{"won":"x","ms":-4,"falls":[1],"killers":{"a":2}}']) {
    const s = parseStats(bad);
    assert.equal(s.won, 0);
    assert.equal(s.ms, 0);
    assert.deepEqual(Object.keys(s), Object.keys(empty));
  }
  assert.deepEqual(parseStats('{"lost":1,"killers":{"99":1,"1":4,"13":2},"falls":{"0":1,"45":1}}').killers, { 13: 2 });
  assert.equal(parseStats('{"won":1e300}').won, Number.MAX_SAFE_INTEGER);
  assert.equal(parseStats('{"won":3,"falls":{"12":2}}').falls[12], 2);
});

test("random whole runs: every run lands in exactly one tally, and the counts add up", () => {
  const { record, stats, store, time } = setup();
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let won = 0, lost = 0, left = 0, slain = 0;
  record.resume();
  for (let i = 0; i < 300; i++) {
    record.start();
    let g = createGame(random), moves = 0;
    const quitAt = random() < 0.2 ? 1 + Math.floor(random() * 6) : Infinity;
    if (i % 3 === 0) g = { ...g, health: 400, maxHealth: 400 };   // so that some are won
    while (g.status === "playing" && moves < quitAt) {
      const before = g, c = g.room[Math.floor(random() * g.room.length)];
      time.t += 100;
      g = random() < 0.1 ? fleeRoom(g) : resolveCard(g, c.id, "weapon");
      if (g === before) continue;
      record.move(before, g);
      moves += 1;
    }
    if (g.status === "won") won++; else if (g.status === "lost") lost++; else left++;
    slain += g.discard.filter(isMonster).length - (g.status === "lost" ? 1 : 0);
  }
  record.start();
  const s = stats();
  assert.ok(won && lost && left);
  assert.deepEqual([s.won, s.lost, s.left, s.slain], [won, lost, left, slain]);
  assert.equal(fallSteps(s).reduce((n, b) => n + b.n, 0), lost);
  assert.equal(Object.values(s.killers).reduce((a, b) => a + b, 0), lost);
});

test("figures read plainly", () => {
  assert.equal(percent(1 / 3000), "under 0.1%");
  assert.equal(percent(299 / 300), "over 99%");
  assert.equal(percent(1 / 27), "3.7%");
  assert.deepEqual([7, 940, 3000, 12999].map(short), ["7", "940", "3k", "12k"], "a count over a bar stays short");
  assert.equal(percent(3 / 50), "6%");
  assert.equal(percent(0.0996), "10%");
  assert.equal(percent(0), "0%");
  assert.equal(percent(1), "100%");
  assert.equal(winRate({ won: 1, lost: 2, left: 1 }), 0.25);
  assert.equal(winRate(parseStats(null)), null);
  assert.deepEqual([9000, 65_000, 120_000, 600_000, 3_600_000, 11_520_000].map(duration), ["9 s", "1 min 5 s", "2 min", "10 min", "1 h", "3 h 12 min"]);
  assert.deepEqual(nemesis({ killers: { 7: 2, 13: 2, 5: 1 } }), { rank: 13, times: 2 });
  assert.equal(nemesis({ killers: {} }), null);
  assert.equal(closestFall({ falls: { 12: 1, 3: 2 } }), 3);
  assert.equal(typicalFall({ falls: { 30: 2, 12: 1, 3: 2 } }), 12);
  assert.equal(typicalFall({ falls: { 30: 2, 12: 2 } }), 12);
  assert.equal(typicalFall({ falls: {} }), null);
  const steps = fallSteps({ falls: { 44: 1, 41: 1, 40: 1, 1: 4 } });
  assert.equal(steps.length, 11);
  assert.deepEqual([steps[0].n, steps[1].n, steps[10].n], [2, 1, 4]);
});

test("the end screen hears of the run that ended, and which records it beat", () => {
  const memory = new Map();
  const store = { read: (k) => memory.get(k) ?? null, write: (k, v) => { memory.set(k, v); } };
  let t = 0;
  const record = createRecord({ store, now: () => t });
  const card = (suit, rank) => ({ suit, rank, id: `${suit}-${rank}` });
  const finish = (health, foe, ms, deck = []) => {
    const before = { ...createGame(), room: [card("♠", foe)], deck, health, actionsThisRoom: 1 };
    record.start();
    assert.equal(record.ended(), null);
    record.resume();
    t += ms;
    record.move(before, resolveCard(before, `♠-${foe}`, "bare"));
    return record.ended();
  };
  assert.deepEqual(finish(10, 4, 30_000), { ms: 30_000, slain: 1, blocked: 0, records: { first: true, health: false, quick: false } });
  assert.deepEqual(finish(10, 4, 30_000).records, { first: false, health: false, quick: false });
  assert.deepEqual(finish(12, 4, 20_000).records, { first: false, health: true, quick: true });
  const filler = Array.from({ length: 9 }, (_, i) => card("♥", i + 2));
  for (let i = 0; i < 3; i += 1) assert.equal(finish(3, 9, 5_000, filler).records.closest, false);
  assert.equal(finish(3, 9, 5_000, filler.slice(0, 4)).records.closest, true);
  assert.equal(finish(3, 9, 5_000, filler.slice(0, 4)).records.closest, false);
});

test("the end screen names the killer and shows three figures", () => {
  const run = { ms: 281_000, slain: 8, blocked: 14, records: {} };
  const lost = resolveCard({ ...createGame(), room: [{ suit: "♠", rank: 13, id: "♠-13" }], health: 5 }, "♠-13", "bare");
  const loss = endSummary(lost, run);
  assert.equal(loss.killer.rank, 13);
  assert.equal(loss.line, "Slain by the K♠.");
  assert.deepEqual(loss.figures.map((f) => `${f.label} ${f.value}`), ["Cards left 41", "Slain 8", "Time 4:41"]);
  const win = (records) => endSummary({ ...createGame(), status: "won", health: 7 }, { ...run, records });
  assert.equal(win({}).line, "All 44 cards cleared.");
  assert.equal(win({ health: true }).line, "Your healthiest win yet.");
  assert.deepEqual(win({ health: true }).figures.map((f) => Boolean(f.best)), [true, false, false]);
  assert.equal(win({ health: true, quick: true }).line, "Your best win yet.");
  assert.deepEqual([clockFace(281_999), clockFace(59_000), clockFace(6_600_000)], [
    { label: "Time", value: "4:41" }, { label: "Time", value: "0:59" }, { label: "Minutes", value: "110" }]);
});

test("reset puts every number back to nothing, and a run under way counts from there", () => {
  const data = new Map(), store = { read: (k) => data.get(k) ?? null, write: (k, v) => { data.set(k, v); return true; }, remove: (k) => { data.delete(k); } };
  store.write(STATS_KEY, JSON.stringify({ won: 3, lost: 9, slain: 80, ms: 5000, falls: { 12: 9 }, killers: { 14: 9 }, fastest: 60000 }));
  const time = { t: 0 }, record = createRecord({ store, now: () => time.t });
  record.resume();
  record.start();
  const first = at([card("♠", 2), card("♣", 3), card("♠", 4), card("♥", 5)]), second = resolveCard(first, "♠-2"), third = resolveCard(second, "♣-3");
  record.move(first, second);
  record.reset();
  assert.deepEqual(loadStats(store), parseStats(""));
  record.undo(first, second);
  assert.equal(loadStats(store).slain, 0, "what was wiped can't be taken off again");
  record.move(first, second);
  record.move(second, third);
  assert.equal(loadStats(store).slain, 2);
});
