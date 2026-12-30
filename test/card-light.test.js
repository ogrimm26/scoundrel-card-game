import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { seatLights, flameOf } from "../src/card-light.js";
import { SCENES } from "../src/scene-data.js";
import { RAMPS, LOOKS } from "../src/light.js";

const css = readFileSync(new URL("../src/cards.css", import.meta.url), "utf8");

test("every card is lit from its own side of the room, so the shadows of the middle cards fall towards each other", () => {
  for (const { slug } of SCENES) {
    assert.deepEqual(seatLights(slug, true).map((l) => l.x), [1, -1, 1, -1], slug);
    assert.deepEqual(seatLights(slug, false).map((l) => l.x), [1, 1, -1, -1], slug);
    for (const tall of [true, false]) assert.ok(seatLights(slug, tall).every((l) => Math.abs(l.y) === 1), slug);
  }
});

test("the frames take the colour of the room's flames, and of blood while the tyrant is there", () => {
  for (const { slug } of SCENES) {
    assert.equal(flameOf(slug, false), LOOKS[slug].flame);
    assert.equal(flameOf(slug, true), "blood");
    assert.ok(RAMPS[flameOf(slug, false)], slug);
    for (const part of ["top", "side", "foot", "far", "flare", "dock"]) {
      for (const flame of [flameOf(slug, false), "blood"]) assert.ok(existsSync(new URL(`../src/assets/cards/rim_${flame}_${part}.png`, import.meta.url)), `${flame} ${part}`);
    }
  }
});

test("a card's shadow is solid to the middle of the gap and ends short of the ring round the next card", () => {
  const side = css.match(/\.card-shade:after\{left[^}]*\}/)[0];
  assert.match(side, /width:calc\(var\(--gap,16px\) - 4px\)/);
  assert.match(side, /linear-gradient\(#0a0610 0 0\) 0 4px\/var\(--half\)/);
  assert.match(css, /--half:calc\(var\(--gap,16px\)\/2\)/);
});
