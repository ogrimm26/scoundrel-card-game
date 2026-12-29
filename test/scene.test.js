import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sceneIndex, sceneFormat, coverScale, fightsFought, FIGHTS_PER_SCENE, SCENES } from "../src/scene.js";
import { SCENE_W, SCENE_H, SCENE_TALL_W, SCENE_TALL_H, FLAME_SPRITES } from "../src/scene-data.js";
import { createGame, resolveCard, fleeRoom } from "../src/game.js";

const monster = { suit: "♠", rank: 5 };
const at = (fights, more = {}) => ({ status: "playing", actionsThisRoom: 0, discard: [...Array(fights).fill(monster), { suit: "♥", rank: 2 }], deck: Array(20).fill({}), ...more });

test("the run descends one scene after every four fights", () => {
  assert.equal(SCENES.length, 5);
  assert.equal(FIGHTS_PER_SCENE, 4);
  for (const [fights, scene] of [[0, 0], [3, 0], [4, 1], [7, 1], [8, 2], [12, 3], [16, 4], [26, 4]]) assert.equal(sceneIndex(at(fights)), scene, `${fights} fights`);
});

test("only monsters count as fights, not potions or old weapons", () => {
  assert.equal(fightsFought({ discard: [monster, { suit: "♥", rank: 9 }, { suit: "♦", rank: 4 }, { suit: "♣", rank: 14 }] }), 2);
});

test("the scene holds until the room is over, then moves on", () => {
  assert.equal(sceneIndex(at(4, { actionsThisRoom: 2 }), 0), 0);
  assert.equal(sceneIndex(at(4, { actionsThisRoom: 0 }), 0), 1);
  assert.equal(sceneIndex(at(4, { status: "lost" }), 0), 0);
});

test("the final cards always play in the throne room", () => {
  assert.equal(SCENES.at(-1).slug, "throne");
  assert.equal(sceneIndex(at(2, { deck: [] })), SCENES.length - 1);
});

test("a new run starts at the Crypt Gate and fleeing never moves the scene on", () => {
  const game = createGame(() => 0.42);
  assert.equal(sceneIndex(game), 0);
  assert.equal(sceneIndex(fleeRoom(game), 0), 0);
});

test("a whole real run visits the scenes in order and ends in the throne room", () => {
  let game = createGame(() => 0.7), shown = null;
  const seen = [];
  while (game.status === "playing") {
    shown = sceneIndex(game, shown);
    if (seen.at(-1) !== shown) seen.push(shown);
    game = resolveCard({ ...game, health: 999, maxHealth: 999 }, game.room[0].id, "bare");
  }
  assert.equal(game.status, "won");
  assert.deepEqual(seen, [...seen].sort());
  assert.equal(seen[0], 0);
  assert.equal(seen.at(-1), SCENES.length - 1);
});

test("the cover scale is a whole number that fills the window, tall on an upright phone", () => {
  for (const [w, h] of [[1440, 900], [1920, 1080], [412, 915], [390, 844], [360, 640], [844, 390], [768, 1024], [2560, 1440], [320, 568]]) {
    const s = coverScale(w, h), f = sceneFormat(w, h);
    assert.equal(f.tall, h > w);
    assert.ok(Number.isInteger(s) && s >= 1);
    assert.ok(f.w * s >= w && f.h * s >= h, `${w}x${h}`);
  }
  assert.equal(coverScale(1920, 1080), 4);
  assert.equal(coverScale(412, 915), 2);   // the same 2x pixels as the cards
});

// PNG header: width and height are big-endian at bytes 16 and 20.
const pngSize = (path) => {
  const b = readFileSync(new URL(path, import.meta.url));
  assert.equal(b.toString("latin1", 1, 4), "PNG");
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

test("every scene has a picture and a light map of the same size, in both formats", () => {
  for (const s of SCENES) {
    for (const end of ["", "_light"]) {
      assert.deepEqual(pngSize(`../src/assets/scenes/${s.slug}${end}.png`), [SCENE_W, SCENE_H], s.slug + end);
      assert.deepEqual(pngSize(`../src/assets/scenes/${s.slug}_tall${end}.png`), [SCENE_TALL_W, SCENE_TALL_H], `${s.slug} tall${end}`);
    }
    assert.ok(s.title.length > 0);
  }
});

test("every flame sits inside its scene and uses a sprite in the flame sheet", () => {
  const [fw, fh] = pngSize("../src/assets/scenes/flames.png");
  for (const sp of Object.values(FLAME_SPRITES)) assert.ok(sp.w * sp.frames <= fw && sp.y + sp.h <= fh);
  for (const s of SCENES) {
    for (const [flames, w, h] of [[s.flames, SCENE_W, SCENE_H], [s.tallFlames, SCENE_TALL_W, SCENE_TALL_H]]) {
      assert.ok(flames.length > 0, s.slug);
      for (const f of flames) {
        const sp = FLAME_SPRITES[f.kind];
        assert.ok(sp, `${s.slug}: ${f.kind}`);
        assert.ok(f.x >= 0 && f.y >= 0 && f.x + sp.w <= w && f.y + sp.h <= h, `${s.slug} flame at ${f.x},${f.y}`);
      }
    }
  }
});
