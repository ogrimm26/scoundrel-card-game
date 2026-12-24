import test from "node:test";
import assert from "node:assert/strict";
import { SOUNDS, cuesOf } from "../src/sounds/blows.js";
import { renderSound, soundInfo } from "../src/sound-synth.js";
import { fightShots, fightTimes, blowKind } from "../src/fight.js";
import { compose, moveBeats, PATTERNS } from "../src/feel.js";

const RATE = 32000;
// A fight as fx.js plans it, and the times it gives the sounds.
function fight(rank, amount, { health = 20, quick = false, motion = true, more = [] } = {}) {
  const lost = amount >= health, to = Math.max(0, health - amount), end = lost ? [{ type: "lose" }] : [{ type: "defeat", cardId: "c", rank, attacked: amount > 0 }];
  const effects = [...(amount ? [{ type: "hit", amount, from: health, to, cardId: "c", rank }] : []), ...end, ...more];
  const times = fightTimes(fightShots(rank, [...(amount ? ["attack"] : []), ...(lost ? [] : [quick ? "death" : "death_short"])], quick));
  const impact = motion ? times.hit : 0, blow = motion ? times.struck : 140;
  const t = { impact, blow, land: motion ? times.land : blow + 170, endAt: lost ? impact + 420 : 0, quick, motion, foe: amount && blowKind(rank), mine: "fist", x: () => 0.3 };
  const cues = cuesOf(effects, t);
  return { effects, t, times, cues, names: cues.map((c) => c.name), at: (name) => cues.find((c) => c.name === name)?.at };
}

test("a blow is its weapon and its weight, both on the frame it lands", () => {
  for (const [rank, amount, weight] of [[2, 2, "hit_light"], [5, 5, "hit_mid"], [9, 9, "hit_heavy"], [9, 1, "hit_light"], [12, 6, "hit_mid"], [14, 14, "hit_boss"], [14, 4, "hit_boss"]]) {
    const { cues, times } = fight(rank, amount), kind = blowKind(rank);
    for (const name of [`swing_${kind}`, `bite_${kind}`, weight]) assert.equal(cues.find((c) => c.name === name)?.at, times.hit, `${rank} for ${amount}: ${name}`);
    assert.deepEqual(cues.filter((c) => c.name.startsWith("hit_")).map((c) => Boolean(c.lead)), [false], "a tap never loses the weight of a blow");
  }
  const heft = [1, 2, 3, 4, 7, 8, 10].map((n) => fight(13, n).cues.find((c) => c.name.startsWith("hit_")));
  for (let i = 1; i < heft.length; i++) assert.ok(heft[i].gain > heft[i - 1].gain && heft[i].rate < heft[i - 1].rate, "more damage is louder and lower");
});

test("every swing is over before its blow lands, and leaves it a hole", () => {
  for (const kind of ["dagger", "sword", "soldier", "spear", "greatsword"]) {
    const { s, hit } = SOUNDS[`swing_${kind}`];
    assert.ok(hit - s >= 0.008 && hit - s <= 0.04, kind);
  }
  assert.ok(SOUNDS.swing_greatsword.hit * 1000 <= fight(14, 14).times.hit, "the tyrant's wind-up starts at the tap, and none of it is cut off");
});

test("the bones fall by size, and the soul goes when they lie still", () => {
  for (const [rank, name] of [[2, "bones_small"], [5, "bones_small"], [6, "bones"], [9, "bones"], [10, "bones_big"], [13, "bones_big"], [14, "bones_ace"]]) {
    for (const amount of [0, 1]) {
      const { names, at, times } = fight(rank, amount);
      assert.equal(at(name), times.land);
      assert.equal(names.filter((n) => n.startsWith("bones")).length, 1);
      assert.equal(at(rank === 14 ? "soul_ace" : "soul"), times.total, "as its card catches fire");
    }
  }
  assert.ok(!fight(8, 3, { quick: true }).names.includes("soul"));
  assert.ok(!fight(8, 3, { motion: false }).names.some((n) => /^(soul|swing)/.test(n)), "with motion off nothing swings and no soul is seen");
  assert.ok(!fight(8, 3, { more: [{ type: "win" }] }).names.includes("soul"));
});

test("nearly dead, you hear your heart when you feel it, and nothing else then", () => {
  for (const [rank, amount] of [[3, 3], [8, 8], [12, 12], [14, 14]]) {
    const { effects, t, cues } = fight(rank, amount, { health: amount + 5 }), hearts = cues.filter((c) => c.name === "heart");
    assert.equal(hearts.length, 2);
    const p = compose(moveBeats(effects, { ...t, low: true })), felt = p.slice(0, -PATTERNS.heartbeat.length).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(hearts[0].at - felt) <= 20, `${hearts[0].at} ${felt}`);
    assert.ok(!cues.some((c) => c.name.startsWith("soul")));
  }
  assert.ok(!fight(8, 8, { health: 14 }).names.includes("heart"));
  assert.ok(!fight(8, 8, { health: 8 }).names.includes("heart"), "not when it has stopped");
});

test("the blow that kills you is the last thing you hear before the song", () => {
  const { cues, t } = fight(6, 6, { health: 2 });
  const last = Math.max(...cues.map(({ name, at }) => {
    const a = renderSound(name, RATE), top = a.reduce((m, v) => Math.max(m, Math.abs(v)), 0), end = a.findLastIndex((v) => Math.abs(v) > top * 0.03);
    return at + (end / RATE - (soundInfo(name).hit ?? 0)) * 1000;
  }));
  assert.ok(cues.some((c) => c.name === "hit_death") && last < t.endAt - 80, `${last} of ${t.endAt}`);
});
