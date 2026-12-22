import test from "node:test";
import assert from "node:assert/strict";
import { createGame, resolveCard, fleeRoom, canFlee as canFleeGame, scoreGame } from "../src/game.js";
import { rng, encode, newGame, resolve, flee, canFlee, score } from "../sim/fast.js";
import { plannerPlayer, roomOutcomes } from "../sim/strategies.js";

// Both engines must agree, step by step, on random games, so simulator results describe the real game.
test("the simulator's fast engine matches src/game.js over many random games, under both binding rules", () => {
  for (const weaponCeiling of ["lt", "lte"]) {
    for (let seed = 1; seed <= 400; seed++) {
      const r = rng(seed);
      let g = createGame(r, { weaponCeiling });
      let s = newGame(g.room.concat(g.deck).map(encode), weaponCeiling === "lte");
      const pick = rng(seed * 7919);
      while (g.status === "playing") {
        assert.equal(canFlee(s), canFleeGame(g));
        if (canFleeGame(g) && pick() < 0.25) { g = fleeRoom(g); s = flee(s); }
        else {
          const i = Math.floor(pick() * g.room.length), useWeapon = pick() < 0.7;
          g = resolveCard(g, g.room[i].id, useWeapon ? "weapon" : "bare");
          s = resolve(s, i, useWeapon);
        }
        assert.deepEqual(s.room, g.room.map(encode), `seed ${seed}: rooms differ`);
        assert.deepEqual(s.deck, g.deck.map(encode), `seed ${seed}: decks differ`);
        assert.equal(Math.max(0, s.hp), g.health);
        assert.equal(s.status, { playing: 0, won: 1, lost: -1 }[g.status]);
      }
      assert.equal(score(s), scoreGame(g), `seed ${seed}: scores differ`);
    }
  }
});

test("room outcomes end exactly at the room boundary", () => {
  const s = newGame(Array.from({ length: 44 }, (_, i) => i < 4 ? [2, 3, 32 + 5, 64 + 4][i] : 2 + (i % 9)));
  const outs = roomOutcomes(s);
  assert.ok(outs.length > 0);
  for (const o of outs) assert.ok(o.status !== 0 || (o.acts === 0 && o.room.length === 4 && o.deck.length === 37));
});

test("the planner is deterministic for a given deal", () => {
  const deal = newGame(createGame(rng(42)).room.concat(createGame(rng(42)).deck).map(encode));
  const a = plannerPlayer()(deal), b = plannerPlayer()(deal);
  assert.equal(score(a), score(b));
});

test("the look-ahead player's samples never reveal cards it has not seen", async () => {
  const { sampleStart } = await import("../sim/strategies.js");
  const s = newGame(createGame(rng(9)).room.concat(createGame(rng(9)).deck).map(encode));
  const sorted = (a) => [...a].sort((x, y) => x - y);
  const outs = roomOutcomes(s).filter(o => o.status === 0);
  const fled = flee(s);
  for (const o of [...outs.slice(0, 20), fled]) {
    const a = sampleStart(s, o, rng(1)), b = sampleStart(s, o, rng(2));
    assert.deepEqual(sorted(a.room.concat(a.deck)), sorted(o.room.concat(o.deck)));
    if (o === fled) assert.deepEqual(a.deck.slice(-4), s.room);
    else assert.equal(a.room[0], o.room[0]);
    // Different seeds give different unseen orders, so the real refill is not leaked.
    assert.notDeepEqual(a.room.concat(a.deck), b.room.concat(b.deck));
  }
});
