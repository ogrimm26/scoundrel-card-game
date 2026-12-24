import test from "node:test";
import assert from "node:assert/strict";
import { FELT, PATTERNS, STRIKES, EQUIPS, blow, moveBeats, compose, hurried, lengthOf } from "../src/feel.js";
import { fightShots, fightTimes, blowKind } from "../src/fight.js";
import { weaponKind } from "../src/weapon.js";
import { SONG_BEATS } from "../src/sounds/world.js";

const RANKS = Array.from({ length: 13 }, (_, i) => i + 2);
const starts = (p) => { const out = []; let at = 0; p.forEach((ms, i) => { if (i % 2 === 0 && ms) out.push([at, ms]); at += ms; }); return out; };
const near = (p, at) => starts(p).filter(([s]) => Math.abs(s - at) <= 15).map(([, ms]) => ms);
// A fight as fx.js plays it: fought barehanded, or struck down with nothing getting through.
function fight(rank, { amount = rank, quick = false, extra = [], mine = "fist", low = false } = {}) {
  const hit = amount > 0;
  const times = fightTimes(fightShots(rank, [...(hit ? ["attack"] : []), quick ? "death" : "death_short"], quick));
  const effects = [...(hit ? [{ type: "hit", amount, rank }] : [{ type: "block" }, { type: "weaponKill" }]), { type: "defeat", rank, attacked: hit }, ...extra];
  const t = { impact: hit ? times.hit : 0, blow: times.struck, land: times.land, endAt: 0, foe: hit && blowKind(rank), mine, low };
  return { times, p: compose(moveBeats(effects, t)) };
}

test("the blow, your strike and the bones are felt on their frames, for every rank and speed", () => {
  for (const rank of RANKS) for (const quick of [false, true]) {
    const { times, p } = fight(rank, { quick });
    assert.ok(near(p, times.hit).some((ms) => ms >= FELT), `rank ${rank} blow at ${times.hit}: ${p}`);
    assert.ok(near(p, times.struck).some((ms) => ms >= FELT), `rank ${rank} strike at ${times.struck}: ${p}`);
    assert.ok(near(p, times.land).length, `rank ${rank} bones at ${times.land}: ${p}`);
  }
});

test("every pattern is one the browser takes: whole numbers, on first and last, and not too many", () => {
  const all = [...Object.values(PATTERNS), ...Object.values(STRIKES), ...Object.values(EQUIPS)];
  for (const rank of RANKS) for (const quick of [false, true]) for (const amount of [0, 1, rank]) {
    all.push(fight(rank, { quick, amount, mine: "sword", low: true, extra: [{ type: "roomClear" }, { type: "deal", ids: [1, 2, 3] }] }).p);
  }
  for (const p of all) {
    assert.ok(p.length % 2 === 1 && p.length < 99, String(p));
    assert.ok(p.every((ms) => Number.isInteger(ms) && ms > 0), String(p));
  }
});

test("a knock that stands alone is long enough for a cheap motor", () => {
  const alone = [PATTERNS.contact, PATTERNS.off, PATTERNS.drop, ...Object.values(STRIKES), ...Object.values(EQUIPS), ...RANKS.map((r) => blow(r, blowKind(r)))];
  for (const p of alone) assert.ok(p[0] >= FELT, String(p));
});

test("a blow grows with the damage, and the tyrant's is the longest", () => {
  for (let n = 2; n <= 13; n++) assert.ok(blow(n, "sword")[0] >= blow(n - 1, "sword")[0]);
  assert.ok(blow(1, "greatsword")[0] > blow(13, "spear")[0]);
  assert.deepEqual(blow("x", "dagger"), [30]);
});

test("each weapon has its own strike, and its own weight in the hand", () => {
  for (const table of [STRIKES, EQUIPS]) assert.equal(new Set(Object.values(table).map(String)).size, Object.keys(table).length);
  for (let rank = 2; rank <= 10; rank++) assert.ok(STRIKES[weaponKind(rank)] && EQUIPS[weaponKind(rank)], `weapon ${rank}`);
});

test("the tap itself is always felt at once", () => {
  const t = { impact: 0, blow: 0, land: 100, endAt: 640, hearts: 120, equipped: 80, mine: "fist", taken: "sword" };
  const moves = [[{ type: "heal", amount: 5 }], [{ type: "fizzle" }], [{ type: "equip", replaced: false }], [{ type: "equip", replaced: true }],
    [{ type: "flee" }, { type: "deal", ids: [1, 2, 3, 4] }], [{ type: "defeat", rank: 5 }], [{ type: "deal", ids: [1, 2, 3, 4], fresh: true }]];
  for (const effects of moves) assert.ok(compose(moveBeats(effects, t))[0] > 0, JSON.stringify(effects));
  assert.equal(new Set(moves.map((m) => String(compose(moveBeats(m, t))))).size, moves.length);
});

test("a single new card is not felt; a new room is, after everything else", () => {
  assert.deepEqual(moveBeats([{ type: "deal", ids: [1] }], {}), []);
  const plain = fight(4).p, cleared = fight(4, { extra: [{ type: "roomClear" }, { type: "deal", ids: [1, 2, 3] }] }).p;
  assert.deepEqual(cleared.slice(0, plain.length), plain);
  assert.equal(cleared.length, plain.length + 6);
});

test("a blow that leaves you nearly dead ends on a heartbeat", () => {
  const p = fight(6, { low: true }).p;
  assert.deepEqual(p.slice(-3), PATTERNS.heartbeat);
  assert.notDeepEqual(fight(6).p.slice(-3), PATTERNS.heartbeat);
});

test("the end of a run keeps time with its song", () => {
  const lost = compose(moveBeats([{ type: "hit", amount: 5, rank: 5 }, { type: "lose" }], { impact: 130, endAt: 550, foe: "sword", low: true }));
  for (const at of [130, ...SONG_BEATS.lose.map((ms) => 550 + ms)]) assert.ok(near(lost, at).length, `lose ${at}: ${lost}`);
  const won = compose(moveBeats([{ type: "heal", amount: 3 }, { type: "win" }], { hearts: 120, endAt: 640 }));
  for (const at of SONG_BEATS.win.map((ms) => 640 + ms)) assert.ok(near(won, at).length, `win ${at}: ${won}`);
});

test("a beat that runs into the next is cut short for it", () => {
  assert.deepEqual(compose([{ at: 0, p: [100] }, { at: 80, p: [40] }]), [55, 25, 40]);
  assert.deepEqual(compose([{ at: 0, p: [30] }, { at: 30, p: [40] }]), [0, 30, 40]);
  assert.deepEqual(compose([]), []);
});

test("a tap brings what is left forward, in order and close together", () => {
  const beats = [{ at: 0, p: [30] }, { at: 105, p: [94] }, { at: 245, p: [48] }];
  assert.deepEqual(compose(hurried(beats, 50)), [94, 35, 48]);
  assert.deepEqual(compose(hurried(beats, 125)), [74, 35, 48]);      // mid-blow: it runs out first
  assert.equal(hurried(beats, 250), null);
  assert.ok(lengthOf(compose(hurried(beats, 1))) < 260);
});
