import test from "node:test";
import assert from "node:assert/strict";
import { KINDS, createLights, stepLights, turnInto, stir, glowOf, lightPixels, lightsOf, crowd } from "../src/lights.js";
import { SCENES } from "../src/scene-data.js";

const box = { left: 3, top: 26, right: 192, bottom: 330 }, STEP = 0.08;
const pass = (lights, seconds, each = () => {}) => { for (let t = 0; t < seconds; t += STEP) { stepLights(lights, STEP); each(); } };

test("the lights of a room stay in it for minutes, and there are always as many", () => {
  for (const kind of Object.keys(KINDS)) {
    const lights = createLights(kind, box, 9, 3);
    pass(lights, 180, () => {
      assert.equal(lights.all.length, 9);
      for (const l of lights.all) {
        assert.ok(Number.isFinite(l.x) && Number.isFinite(l.y));
        if (glowOf(l) > 0) assert.ok(l.x > box.left - 8 && l.x < box.right + 8 && l.y > box.top - 60 && l.y < box.bottom + 8, `${kind} at ${l.x.toFixed(0)}, ${l.y.toFixed(0)}`);
      }
    });
  }
});

test("they come alight and go dark by turns, softly, and never all at once", () => {
  for (const kind of Object.keys(KINDS)) {
    const lights = createLights(kind, box, 12, 5);
    let lit = 0, looks = 0, all = 0;
    pass(lights, 5);
    pass(lights, 60, () => {
      const g = lights.all.map(glowOf), n = g.filter((v) => v > 0.35).length;
      assert.ok(g.every((v) => v >= 0 && v <= 1));
      lit += n; looks += 1; all += n === 12;
    });
    assert.ok(lit / looks > 3 && lit / looks < 11, `${kind}: ${(lit / looks).toFixed(1)} of 12 alight`);
    assert.ok(all / looks < 0.35, `${kind}: they glow as one`);
  }
});

test("a light is whole pixels: a white heart, and thin air about it", () => {
  const lights = createLights("firefly", box, 12, 5);
  let hearts = 0;
  pass(lights, 30, () => lightPixels(lights).forEach(([x, y, w, h, c]) => {
    assert.ok([x, y, w, h].every(Number.isInteger) && w > 0 && h > 0);
    assert.match(c, /^#[0-9a-f]{6}([0-9a-f]{2})?$/);
    if (c.length > 7) assert.ok(parseInt(c.slice(7), 16) < 80, "the air is as thick as the light");
    hearts += c === "#fffaf0";
  }));
  assert.ok(hearts > 100);
});

test("a tyrant turns them all to embers, one by one, and they turn back", () => {
  const lights = createLights("firefly", box, 9, 3);
  const kinds = () => new Set(lights.all.map((l) => l.kind));
  pass(lights, 4);
  turnInto(lights, "ember");
  assert.deepEqual([...kinds()], ["firefly"]);
  pass(lights, 8);
  assert.deepEqual([...kinds()], ["ember"]);
  turnInto(lights, "firefly");
  pass(lights, 8);
  assert.deepEqual([...kinds()], ["firefly"]);
});

test("they shy away from what happens near them, and the others don't mind", () => {
  const lights = createLights("wisp", box, 30, 9), far = (l) => Math.hypot(l.x - 100, l.y - 180);
  const before = lights.all.map((l) => [l, far(l), l.px]);
  stir(lights, 100, 180, 60, 90);
  const close = before.filter(([, d]) => d < 50), away = before.filter(([, d]) => d > 60);
  assert.ok(close.length && away.length);
  assert.ok(away.every(([l]) => l.px === 0 && l.py === 0));
  pass(lights, 0.5);
  for (const [l, d] of close) { assert.ok(far(l) > d, "one came nearer"); assert.ok(l.lit); }
});

test("no light is seen on a card's price, and they fly round it", () => {
  for (const kind of Object.keys(KINDS)) {
    const lights = createLights(kind, box, 14, 11), price = { left: 40, top: 140, right: 66, bottom: 152 };
    lights.avoid = [price];
    let over = 0, looks = 0;
    pass(lights, 90, () => {
      lights.all.forEach((l) => { looks++; over += l.x > price.left && l.x < price.right && l.y > price.top && l.y < price.bottom; });
      for (const [x, y, w, h, c] of lightPixels(lights)) if (c === "#fffaf0") assert.ok(x + w <= price.left || x >= price.right || y + h <= price.top || y >= price.bottom, `${kind}: a heart on the price`);
    });
    assert.ok(over / looks < 0.004, `${kind}: ${(100 * over / looks).toFixed(2)}% of the time over it`);
  }
});

test("every room has its own lights, and any room with a tyrant has embers", () => {
  const kinds = SCENES.map(({ slug }) => lightsOf(slug, false));
  assert.equal(new Set(kinds).size, SCENES.length);
  assert.ok(kinds.every((k) => KINDS[k]));
  assert.ok(SCENES.every(({ slug }) => lightsOf(slug, true) === "ember"));
  assert.ok(crowd(box, 6400, 7, 18) >= 7 && crowd({ left: 0, top: 0, right: 2000, bottom: 1200 }, 6400, 7, 18) === 18);
});
