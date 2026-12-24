import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { TITLE, litWindows, placeTitle, logoScale, GO_IN, GO_IN_MS } from "../src/title-data.js";
import { coverScale, sceneFormat } from "../src/scene.js";
import { onBack } from "../src/back.js";

const file = (path) => new URL(`../${path}`, import.meta.url);
const pngSize = (path) => { const b = readFileSync(file(path)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const SCREENS = [[320, 568], [360, 640], [412, 785], [412, 915], [448, 998], [640, 300], [780, 360], [915, 412], [1366, 768], [1920, 1080]];

test("one window is lit for each win, until all are", () => {
  for (const form of ["tall", "wide"]) {
    const n = TITLE[form].windows.length;
    assert.deepEqual([0, 1, 5, n, n + 9].map((won) => litWindows(won, form).length), [0, 1, 5, n, n]);
  }
});

test("the picture covers every screen, and the walk in ends with the gate filling it", () => {
  for (const [vw, vh] of SCREENS) {
    const form = sceneFormat(vw, vh).tall ? "tall" : "wide", [w, h] = form === "tall" ? [240, 480] : [480, 270];
    const base = coverScale(vw, vh), rest = placeTitle(vw, vh, form, base);
    assert.ok(rest.left <= 0 && rest.top <= 0 && rest.left + w * rest.s >= vw && rest.top + h * rest.s >= vh, `${vw}x${vh} at rest`);
    for (const [, zoom] of GO_IN) assert.ok(Number.isInteger(placeTitle(vw, vh, form, base, zoom).s));
    const end = placeTitle(vw, vh, form, base, GO_IN.at(-1)[1]), [bx, by, bw, bh] = TITLE[form].box;
    // the gate is an arch, so only the middle of its box has to reach past the edges
    assert.ok(end.left + bx * end.s <= 0 && end.left + (bx + bw) * end.s >= vw, `${vw}x${vh} across`);
    assert.ok(end.top + (by + 12) * end.s <= 0 && end.top + (by + bh) * end.s >= vh * 0.95, `${vw}x${vh} down`);
  }
  assert.ok(GO_IN_MS <= 350, "nobody waits at the gate");
});

test("the name fits beside or above the buttons", () => {
  for (const [vw, vh] of SCREENS) {
    const form = sceneFormat(vw, vh).tall ? "tall" : "wide", l = logoScale(vw, vh, form);
    assert.ok(l * TITLE.logo.w <= (form === "tall" ? vw : vw * 0.54) - 20, `${vw}x${vh}`);
  }
});

test("the layers have the sizes the page draws them at", () => {
  for (const [form, w, h, cloud] of [["tall", 240, 480, 480], ["wide", 480, 270, 960]]) {
    const at = (name) => pngSize(`src/assets/title/${name}_${form}.png`);
    assert.deepEqual([at("sky"), at("front"), at("castle"), at("clouds")], [[w, h], [w, h], [w, h * 4], [cloud, h]]);
    assert.deepEqual([at("room"), at("bars")], [TITLE[form].box.slice(2), TITLE[form].box.slice(2)]);
  }
  assert.deepEqual(pngSize("src/assets/title/cat.png"), [30 * 9, 26]);
  assert.deepEqual(pngSize("src/assets/title/guard.png"), [28 * 7, 32]);
  assert.deepEqual(pngSize("src/assets/title/logo.png"), [TITLE.logo.w * 8, TITLE.logo.h]);
});

test("the app's manifest names icons that exist at the sizes it gives", () => {
  const manifest = JSON.parse(readFileSync(file("public/manifest.webmanifest"), "utf8"));
  for (const { src, sizes } of manifest.icons) assert.equal(pngSize(`public/${src}`).join("x"), sizes);
  assert.ok(manifest.icons.some((i) => i.purpose === "maskable"));
  const page = readFileSync(file("index.html"), "utf8");
  for (const [, path] of page.matchAll(/href="\.\/(icons\/[^"]+|manifest[^"]+)"/g)) assert.ok(existsSync(file(`public/${path}`)), path);
});

// ---- Back ----
afterEach(() => { delete globalThis.CloseWatcher; });
test("Back does the newest thing asked for, once, and leaves when there is nothing to do", () => {
  const live = new Set();
  globalThis.CloseWatcher = class { constructor() { live.add(this); } destroy() { live.delete(this); } };
  const press = () => { const w = [...live].at(-1); if (!w) return false; live.delete(w); w.onclose(); return true; };
  const did = [];
  onBack("game", () => did.push("out"));
  onBack("game", () => did.push("out again"));
  assert.equal(live.size, 1);
  onBack("menu", () => { did.push("close"); onBack("game", () => did.push("out")); });
  assert.ok(press()); assert.ok(press());
  assert.deepEqual(did, ["close", "out"]);
  onBack("title", null);
  assert.equal(press(), false);
});

test("taking up a weapon says only what happened, on one line of a phone", async () => {
  const { createGame, resolveCard } = await import("../src/game.js");
  const fresh = createGame(), room = [{ suit: "♦", rank: 10, id: "♦-10" }, ...fresh.room.slice(1)];
  assert.equal(resolveCard({ ...fresh, room }, "♦-10").log[0], "You equip the 10♦.");
  assert.equal(resolveCard({ ...fresh, room, weapon: { suit: "♦", rank: 5, id: "♦-5" } }, "♦-10").log[0], "You equip the 10♦. The 5♦ is left behind.");
});
