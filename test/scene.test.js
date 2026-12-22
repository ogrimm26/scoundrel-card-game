import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sceneIndex, coverScale, ROOMS_PER_SCENE, SCENES } from "../src/scene.js";
import { SCENE_W, SCENE_H, FLAME_SPRITES } from "../src/scene-data.js";
import { createGame, resolveCard, fleeRoom } from "../src/game.js";

const at = (roomsCleared, deckLeft = 20) => ({ roomsCleared, deck: Array(deckLeft).fill({}) });

test("the run descends one scene every few rooms cleared", () => {
  assert.equal(SCENES.length, 5);
  assert.equal(sceneIndex(at(0)), 0);
  assert.equal(sceneIndex(at(ROOMS_PER_SCENE - 1)), 0);
  assert.equal(sceneIndex(at(ROOMS_PER_SCENE)), 1);
  assert.equal(sceneIndex(at(ROOMS_PER_SCENE * 3)), 3);
  assert.equal(sceneIndex(at(99)), SCENES.length - 1);
});

test("the final cards always play in the throne room", () => {
  assert.equal(SCENES.at(-1).slug, "throne");
  assert.equal(sceneIndex(at(2, 0)), SCENES.length - 1);
});

test("a new run starts at the Crypt Gate and fleeing never moves the scene on", () => {
  const game = createGame(() => 0.42);
  assert.equal(sceneIndex(game), 0);
  const fled = fleeRoom(game);
  assert.equal(fled.roomsCleared, 0);
  assert.equal(sceneIndex(fled), sceneIndex(game));
});

test("clearing rooms in a real game advances the scene", () => {
  let game = createGame(() => 0.7);
  for (let guard = 0; game.status === "playing" && game.roomsCleared < ROOMS_PER_SCENE && guard < 50; guard++) {
    game = { ...game, health: 999, maxHealth: 999 };   // a hero who can't fall, so only the rooms matter
    game = resolveCard(game, game.room[0].id, "bare");
  }
  assert.equal(game.roomsCleared, ROOMS_PER_SCENE);
  assert.equal(sceneIndex(game), 1);
});

test("the cover scale is a whole number that fills the window", () => {
  for (const [w, h] of [[1440, 900], [1920, 1080], [390, 844], [1280, 720], [2560, 1440], [320, 568]]) {
    const s = coverScale(w, h);
    assert.ok(Number.isInteger(s) && s >= 1);
    assert.ok(SCENE_W * s >= w && SCENE_H * s >= h, `${w}x${h}`);
  }
  assert.equal(coverScale(1920, 1080), 4);
});

// PNG header: width and height are big-endian at bytes 16 and 20.
const pngSize = (path) => {
  const b = readFileSync(new URL(path, import.meta.url));
  assert.equal(b.toString("latin1", 1, 4), "PNG");
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

test("every scene sheet holds its light frames at 480x270", () => {
  for (const s of SCENES) {
    assert.deepEqual(pngSize(`../src/assets/scenes/${s.slug}.png`), [SCENE_W, SCENE_H * s.frames], s.slug);
    assert.ok(s.title.length > 0);
  }
});

test("every flame sits inside its scene and uses a sprite in the flame sheet", () => {
  const [fw, fh] = pngSize("../src/assets/scenes/flames.png");
  for (const sp of Object.values(FLAME_SPRITES)) assert.ok(sp.w * sp.frames <= fw && sp.y + sp.h <= fh);
  for (const s of SCENES) {
    for (const f of s.flames) {
      const sp = FLAME_SPRITES[f.kind];
      assert.ok(sp, `${s.slug}: ${f.kind}`);
      assert.ok(f.x >= 0 && f.y >= 0 && f.x + sp.w <= SCENE_W && f.y + sp.h <= SCENE_H, `${s.slug} flame at ${f.x},${f.y}`);
    }
  }
});
