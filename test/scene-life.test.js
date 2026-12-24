import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SCENES, SCENE_W, SCENE_H, SCENE_TALL_W, SCENE_TALL_H, FLAME_SPRITES } from "../src/scene-data.js";
import { LANDMARKS } from "../src/scene-life-data.js";
import { LIFE_SPRITES, RARE_MS, ROOMS_ALIVE, ACT_NAMES, createLife, startAct, stepLife, lifeDraws } from "../src/scene-life.js";
import { STAGES, flameOrder, spreadRows, arrivalRows, createField, lightRows } from "../src/light.js";

const pngSize = (path) => { const b = readFileSync(new URL(path, import.meta.url)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test("the life sheet holds every sprite, a flare for each kind of flame, and the stair fills one screen", () => {
  const [w, h] = pngSize("../src/assets/scenes/life.png");
  for (const [name, s] of Object.entries(LIFE_SPRITES)) assert.ok(s.x + s.w * s.frames <= w && s.y + s.h <= h, name);
  for (const kind of Object.keys(FLAME_SPRITES)) assert.ok(LIFE_SPRITES[`flare_${kind}`], kind);
  assert.deepEqual(pngSize("../src/assets/scenes/shaft.png"), [SCENE_W, SCENE_H]);
  assert.deepEqual(pngSize("../src/assets/scenes/shaft_tall.png"), [SCENE_TALL_W, SCENE_TALL_H]);
});

test("every room is alive, and whatever is drawn is whole, in the sheet and in the ramp", () => {
  assert.deepEqual([...ROOMS_ALIVE].sort(), SCENES.map((s) => s.slug).sort());
  for (const tall of [true, false]) {
    for (const run of LANDMARKS[tall ? "tall" : "wide"].skulls.flat()) assert.equal(run.length, 3);
    for (const slug of ROOMS_ALIVE) for (const name of ACT_NAMES) for (let seed = 1; seed < 6; seed++) {
      const life = createLife(slug, tall, seed), act = startAct(life, name);
      for (; act.t < act.life; act.t += 80) {
        const { back, runs, front } = lifeDraws(life);
        for (const [sprite, f, x, y] of [...back, ...front]) {
          assert.ok(LIFE_SPRITES[sprite], `${name}: ${sprite}`);
          assert.ok(Number.isInteger(f) && f >= 0 && f < LIFE_SPRITES[sprite].frames, `${name}: frame ${f}`);
          assert.ok(Number.isInteger(x) && Number.isInteger(y), `${name} at ${x},${y}`);
        }
        for (const [x, y, w, step, h] of runs) {
          assert.ok([x, y, w, step, h].every(Number.isInteger), `${name}: ${[x, y, w, step, h]}`);
          assert.ok(step > 0 && step < 10 && w > 0 && h >= 0, name);
        }
      }
    }
  }
});

test("visitors come one at a time, never closer than ten seconds, and none while the tyrant is here", () => {
  for (const slug of ROOMS_ALIVE) {
    const life = createLife(slug, true, 11), ends = [];
    let here = null, seen = 0;
    for (let t = 0; t < 180000; t += 80) {
      stepLife(life, 80);
      const rare = life.acts.filter((a) => a.rare);
      assert.ok(rare.length <= 1 && life.acts.length <= 5, slug);
      if (rare[0] && rare[0] !== here) { seen++; if (ends.length) assert.ok(t - ends.at(-1) >= Math.min(10000, RARE_MS[0]), `${slug}: ${t - ends.at(-1)}ms`); }
      if (here && !rare[0]) ends.push(t);
      here = rare[0] ?? null;
    }
    assert.ok(seen >= 6, `${slug}: ${seen} visitors in three minutes`);
    const watched = createLife(slug, true, 11);
    for (let t = 0; t < 60000; t += 80) { stepLife(watched, 80, true); assert.ok(!watched.acts.some((a) => a.rare)); }
  }
});

test("flames that stand together catch together, one group after another", () => {
  assert.deepEqual(flameOrder([{ x: 78, y: 82 }, { x: 394, y: 82 }]), [0, 1]);
  assert.deepEqual(flameOrder([{ x: 198, y: 268 }, { x: 202, y: 265 }, { x: 32, y: 268 }, { x: 97, y: 166 }]), [2, 2, 1, 0]);
  for (const s of SCENES) for (const flames of [s.flames, s.tallFlames]) assert.ok(Math.max(...flameOrder(flames)) < 4, s.slug);
});

test("a change of light reaches the wall by the flame first and the far corner last", () => {
  const w = 160, h = 40, field = createField(w, h), turns = new Uint8Array(w * h), arrival = new Uint8Array(w * h);
  lightRows(field, 0, h, [{ x: 20, y: 20, r: 60, power: 1, ramp: "torch", flicker: true, id: 1 }, { x: 140, y: 20, r: 60, power: 1, ramp: "torch", flicker: true, id: 2 }]);
  spreadRows(field, turns, 0, 7); spreadRows(field, turns, 7, h);
  const at = (a, x) => a[20 * w + x];
  assert.equal(at(turns, 20), 0);
  assert.equal(at(turns, 80), STAGES - 1);
  arrivalRows(field, turns, [0, 1], arrival, 0, h);
  assert.equal(at(arrival, 20), 0);
  assert.equal(at(arrival, 140), 1, "the second flame's own light comes with it");
  assert.equal(Math.max(...arrival), 2 + STAGES - 3);
});
