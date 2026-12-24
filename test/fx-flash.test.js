import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import {
  canFlash, flashesLeft, resetFlashLimiter, FLASH_LIMIT, FLASH_WINDOW_MS, LARGE_FLASH_AREA, flashArea, isLargeFlash,
  paletteColor, paletteKey, clampOpacity, MAX_SCREEN_OPACITY, FLASH_COLORS,
  ringPixels, bandPixels, ringPixelsByAngle, rayPixels, ringRadii, ringFrames,
  screenFlash, hitFlash, ringFlash, findMonsterGhost, flashMonster, skipFlashes
} from "../src/fx-flash.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cheb = ([a, b], [c, d]) => Math.max(Math.abs(a - c), Math.abs(b - d));

// ---------- a tiny fake page, just enough for the module to draw on ----------
const KEYS = ["document", "window"];
const saved = new Map(KEYS.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
function stub(key, value) {
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true, enumerable: true });
}
let pages = [];
afterEach(() => {
  skipFlashes();
  for (const doc of pages) disconnect(doc.body);
  pages = [];
  for (const [key, desc] of saved) {
    if (desc) Object.defineProperty(globalThis, key, desc);
    else delete globalThis[key];
  }
  resetFlashLimiter();
});
function disconnect(el) { el.isConnected = false; el.children.forEach(disconnect); }

function fakeAnim(frames, opts) {
  const on = { finish: [], cancel: [] };
  const a = {
    frames, opts, state: "running",
    addEventListener(type, fn) { on[type]?.push(fn); },
    finish() { a.state = "finished"; on.finish.forEach((f) => f()); },
    cancel() { a.state = "cancelled"; on.cancel.forEach((f) => f()); }
  };
  return a;
}
function fakeEl(tag, { w = 0, h = 0, classes = [], sprite = null } = {}) {
  const el = {
    tagName: tag, style: {}, attrs: {}, children: [], parent: null, isConnected: false, html: "", innerHTML: "", anims: [],
    classList: { contains: (c) => classes.includes(c) },
    setAttribute(k, v) { el.attrs[k] = v; },
    appendChild(c) {
      c.remove();
      el.children.push(c); c.parent = el; c.isConnected = el.isConnected;
      return c;
    },
    remove() {
      if (el.parent) el.parent.children = el.parent.children.filter((x) => x !== el);
      el.parent = null; el.isConnected = false;
    },
    replaceChildren() { [...el.children].forEach((c) => c.remove()); },
    get firstChild() { return el.children[0] || null; },
    get lastElementChild() { return el.children.at(-1) || null; },
    insertAdjacentHTML(_pos, html) { el.html += html; },
    querySelector(sel) {
      if (sel.startsWith("#")) return el.html.includes(`id="${sel.slice(1)}"`) ? {} : null;
      return sprite;
    },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { left: 0, top: 0, width: w, height: h }; },
    animate(frames, opts) { const a = fakeAnim(frames, opts); el.anims.push(a); return a; }
  };
  return el;
}
function page({ reduced = false } = {}) {
  const listeners = [];
  const body = fakeEl("body");
  body.isConnected = true;
  const doc = {
    body,
    createElement: (t) => fakeEl(t),
    createElementNS: (_ns, t) => fakeEl(t),
    addEventListener: (...args) => listeners.push(args),
    listeners
  };
  stub("document", doc);
  stub("window", { matchMedia: (q) => ({ matches: reduced && q === "(prefers-reduced-motion: reduce)" }), addEventListener: (...a) => listeners.push(a) });
  pages.push(doc);
  return doc;
}
// An element already on the page.
function onPage(doc, opts) { const el = fakeEl("div", opts); doc.body.appendChild(el); return el; }
const layerOf = (doc) => doc.body.children.find((c) => c.attrs && c.id === "fx-flash");
const defsOf = (doc) => doc.body.children.find((c) => c.tagName === "svg");

// ---------- the limiter ----------

test("the limiter lets 3 flashes through in any second and refuses the 4th", () => {
  resetFlashLimiter();
  assert.equal(FLASH_LIMIT, 3);
  assert.equal(FLASH_WINDOW_MS, 1000);
  assert.equal(canFlash(0), true);
  assert.equal(canFlash(100), true);
  assert.equal(canFlash(200), true);
  assert.equal(canFlash(300), false);
  assert.equal(canFlash(999), false);
  assert.equal(flashesLeft(999), 0);
  // The window slides: the first flash drops out at 1000 ms, so one more is allowed, then refused again.
  assert.equal(canFlash(1000), true);
  assert.equal(canFlash(1050), false);
  assert.equal(canFlash(1100), true);
  assert.equal(canFlash(1200), true);
  assert.equal(canFlash(1300), false);
  // A refused flash does not use a slot.
  assert.equal(flashesLeft(1300), 0);
  assert.equal(flashesLeft(2150), 2);
});

test("no 1000 ms window ever holds more than 3 flashes, however fast they are asked for", () => {
  resetFlashLimiter();
  const passed = [];
  for (let t = 0; t < 5000; t += 17) if (canFlash(t)) passed.push(t);
  for (let i = 0; i + FLASH_LIMIT < passed.length; i++) assert.ok(passed[i + FLASH_LIMIT] - passed[i] >= FLASH_WINDOW_MS);
  assert.ok(passed.length >= 15);
});

test("resetting the limiter clears it", () => {
  resetFlashLimiter();
  canFlash(0); canFlash(1); canFlash(2);
  assert.equal(canFlash(3), false);
  resetFlashLimiter();
  assert.equal(flashesLeft(3), 3);
  assert.equal(canFlash(3), true);
});

test("only flashes of at least 20,000 CSS px² (a phone at 30 cm) count as large", () => {
  assert.equal(LARGE_FLASH_AREA, 20000);
  assert.equal(flashArea({ width: 341, height: 256 }), 341 * 256);
  assert.equal(isLargeFlash({ width: 200, height: 100 }), true);       // exactly 20,000
  assert.equal(isLargeFlash({ width: 200, height: 99 }), false);
  assert.equal(isLargeFlash({ width: 160, height: 224 }), true);       // a whole phone card
  assert.equal(isLargeFlash({ width: 96, height: 96 }), false);        // a sprite
  assert.equal(isLargeFlash(fakeEl("div", { w: 400, h: 300 })), true); // reads an element's box
  assert.equal(flashArea(null), 0);
  assert.equal(flashArea({}), 0);
  assert.equal(flashArea({ width: -5, height: 10 }), 0);
  assert.equal(flashArea({ getBoundingClientRect() { throw new Error("gone"); } }), 0);
});

test("a small hit flash skips the limiter, so a full limiter can't drop it", () => {
  const doc = page();
  for (let i = 0; i < FLASH_LIMIT; i++) assert.equal(canFlash(), true);
  assert.equal(flashesLeft(), 0);
  const mini = onPage(doc, { w: 62, h: 86 });
  assert.equal(hitFlash(mini, { blinks: 2 }), mini);
  assert.equal(mini.anims.length, 1);
  // Both blinks kept: on, off, on, then back.
  assert.deepEqual(mini.anims[0].frames.map((f) => f.filter === "none" ? "off" : "on"), ["on", "off", "on", "off"]);
});

test("a small hit flash uses no limiter slot", () => {
  const doc = page();
  const card = onPage(doc, { w: 96, h: 96 });
  hitFlash(card); hitFlash(card); hitFlash(card); hitFlash(card);
  assert.equal(flashesLeft(), FLASH_LIMIT);
  assert.equal(card.anims.length, 4);
});

test("a large hit flash goes through the limiter, one slot per blink", () => {
  const doc = page();
  const big = onPage(doc, { w: 400, h: 300 });
  hitFlash(big, { blinks: 2 });
  assert.equal(flashesLeft(), FLASH_LIMIT - 2);
  assert.equal(big.anims.length, 1);
  // One slot left: a second two-blink flash is cut to one blink.
  hitFlash(big, { blinks: 2 });
  assert.equal(flashesLeft(), 0);
  assert.equal(big.anims[1].frames.length, 2);
  // None left: nothing drawn.
  hitFlash(big);
  assert.equal(big.anims.length, 2);
});

test("screen tints always count, default to lilac and are capped at 0.35", () => {
  const doc = page();
  const tint = screenFlash();
  assert.ok(tint);
  assert.equal(tint.style.background, FLASH_COLORS.lilac);
  assert.equal(tint.style.pointerEvents, "none");
  assert.equal(flashesLeft(), FLASH_LIMIT - 1);
  const strong = screenFlash("white", { opacity: 0.9 });
  assert.equal(strong.anims[0].frames[0].opacity, MAX_SCREEN_OPACITY);
  assert.equal(strong.anims[0].opts.easing, "steps(1, end)");
  assert.equal(screenFlash("not-a-colour").style.background, FLASH_COLORS.lilac);
  assert.equal(flashesLeft(), 0);
  assert.equal(screenFlash("scarlet"), null);          // the 4th in a second is refused
  // The layer carries its own styles; no stylesheet is needed.
  const layer = layerOf(doc);
  assert.equal(layer.style.position, "fixed");
  assert.equal(layer.style.pointerEvents, "none");
  assert.equal(layer.attrs["aria-hidden"], "true");
});

// ---------- hit flash targets and colours ----------

test("hit flash honours palette colours with an exact flood colour", () => {
  const doc = page();
  for (const name of ["ember", "lavender", "lilac", "#c8424f"]) {
    const el = onPage(doc, { w: 40, h: 40 });
    hitFlash(el, { color: name });
    const key = paletteKey(name);
    assert.equal(el.anims[0].frames[0].filter, `url(#fx-flash-${key})`);
    assert.ok(defsOf(doc).html.includes(`<filter id="fx-flash-${key}"`));
    assert.ok(defsOf(doc).html.includes(`flood-color="${paletteColor(name)}"`));
  }
  // Off-palette colours fall back to white rather than showing a stray colour.
  const el = onPage(doc, { w: 40, h: 40 });
  hitFlash(el, { color: "hotpink" });
  assert.equal(el.anims[0].frames[0].filter, "url(#fx-flash-white)");
});

test("hit flash picks the skeleton inside a fight copy, and flashes anything else itself", () => {
  const doc = page();
  const sprite = onPage(doc, { w: 96, h: 96 });
  const ghost = onPage(doc, { w: 145, h: 203, classes: ["grunt-ghost"], sprite });
  assert.equal(hitFlash(ghost), sprite);
  assert.equal(sprite.anims.length, 1);
  assert.equal(ghost.anims.length, 0);
  assert.equal(hitFlash(ghost, { whole: true }), ghost);
  assert.equal(ghost.anims.length, 1);
  // A sprite passed in directly, or a card that merely contains one, is flashed itself.
  const potionSprite = onPage(doc, { w: 64, h: 64 });
  assert.equal(hitFlash(potionSprite), potionSprite);
  const plainCard = onPage(doc, { w: 145, h: 203, sprite });
  assert.equal(hitFlash(plainCard), plainCard);
  // An element off the page is ignored.
  assert.equal(hitFlash(fakeEl("div", { w: 10, h: 10 })), null);
});

test("under reduced motion hit flash draws nothing, not even a brightness filter", () => {
  const doc = page({ reduced: true });
  const el = onPage(doc, { w: 145, h: 203 });
  assert.equal(hitFlash(el), null);
  assert.equal(hitFlash(el, { color: "ember", whole: true }), null);
  assert.equal(el.anims.length, 0);
  assert.equal(screenFlash("lilac"), null);
  assert.equal(flashesLeft(), FLASH_LIMIT);
});

test("under reduced motion a ring is one still outline, then a hard cut", async () => {
  const doc = page({ reduced: true });
  const ring = ringFlash({ left: 100, top: 100, width: 20, height: 20 }, "ember");
  assert.ok(ring);
  assert.equal(ring.anims.length, 0);               // no opacity animation at all
  assert.ok(!("opacity" in ring.style));
  assert.ok(ring.innerHTML.includes(`fill="${FLASH_COLORS.ember}"`));
  assert.equal(layerOf(doc).children.length, 1);
  await sleep(360);
  assert.equal(layerOf(doc).children.length, 0);
});

test("rings swap whole frames with no opacity and ignore the limiter at normal size", () => {
  const doc = page();
  for (let i = 0; i < FLASH_LIMIT; i++) canFlash();
  const ring = ringFlash({ left: 10, top: 10, width: 30, height: 40 }, "lilac");
  assert.ok(ring);
  assert.equal(ring.anims.length, 0);
  assert.ok(!("opacity" in ring.style));
  assert.ok(ring.innerHTML.includes('shape-rendering="crispEdges"'));
  assert.ok(ring.innerHTML.includes('style="display:block"'));
  assert.equal(ring.style.pointerEvents, "none");
  assert.equal(layerOf(doc).children.length, 1);
  // A huge ring would be a large flash, and the full limiter refuses it.
  assert.equal(ringFlash({ left: 0, top: 0, width: 400, height: 400 }, "lilac"), null);
});

// ---------- skipping ----------

test("skip ends running flashes and stops delayed ones from landing", async () => {
  const doc = page();
  const el = onPage(doc, { w: 40, h: 40 });
  hitFlash(el);
  const running = el.anims[0];
  const tint = screenFlash("lilac");
  hitFlash(el, { delay: 30 });
  screenFlash("scarlet", { delay: 30 });
  ringFlash({ x: 50, y: 50 }, "ember", { delay: 30 });
  skipFlashes();
  assert.equal(running.state, "finished");
  assert.equal(tint.isConnected, false);
  assert.equal(layerOf(doc).children.length, 0);
  await sleep(60);
  assert.equal(el.anims.length, 1);                 // the delayed hit never drew
  assert.equal(layerOf(doc).children.length, 0);    // nor the delayed tint or ring
  assert.equal(flashesLeft(), FLASH_LIMIT - 1);     // only the first tint used a slot
  assert.doesNotThrow(() => skipFlashes());
});

test("the module adds no listeners of its own", () => {
  const doc = page();
  hitFlash(onPage(doc, { w: 40, h: 40 }));
  screenFlash();
  ringFlash({ x: 1, y: 1 });
  skipFlashes();
  assert.equal(doc.listeners.length, 0);
});

// ---------- colours and rings (pure) ----------

test("only palette colours get through", () => {
  assert.equal(paletteColor("scarlet"), "#c8424f");
  assert.equal(paletteColor("#C8424F"), "#c8424f");
  assert.equal(paletteColor("#ffffff"), FLASH_COLORS.white);
  assert.equal(paletteColor("red"), FLASH_COLORS.white);
  assert.equal(paletteColor(undefined, "ember"), FLASH_COLORS.ember);
  assert.equal(paletteKey("#f2907f"), "ember");
  assert.equal(Object.keys(FLASH_COLORS).length, 15);
});

test("screen tint opacity is capped", () => {
  assert.equal(MAX_SCREEN_OPACITY, 0.35);
  assert.equal(clampOpacity(0.2), 0.2);
  assert.equal(clampOpacity(0.9), 0.35);
  assert.equal(clampOpacity(-1), 0);
  assert.equal(clampOpacity("x"), 0);
});

test("ring outlines are one-pixel circles with no repeats", () => {
  assert.deepEqual(ringPixels(0), [[0, 0]]);
  for (const r of [1, 2, 5, 9, 14]) {
    const px = ringPixels(r);
    const keys = new Set(px.map(([x, y]) => `${x},${y}`));
    assert.equal(keys.size, px.length);
    for (const [x, y] of px) assert.ok(Math.abs(Math.hypot(x, y) - r) < 1, `${x},${y} off radius ${r}`);
    // Symmetric in both axes.
    for (const [x, y] of px) assert.ok(keys.has(`${-x},${y}`) && keys.has(`${x},${-y}`));
  }
});

test("rings grow in whole steps and fade to a darker palette colour", () => {
  assert.deepEqual(ringRadii(4, 12, 4), [4, 7, 9, 12]);
  assert.deepEqual(ringRadii(3, 3, 3), [3, 4, 5]);       // never stands still
  const frames = ringFrames(6, 14, "lilac", 4);
  assert.equal(frames.length, 4);
  assert.equal(frames[0].color, FLASH_COLORS.white);
  assert.equal(frames[1].color, FLASH_COLORS.lilac);
  assert.equal(frames[3].color, FLASH_COLORS.lavender);
  const palette = new Set(Object.values(FLASH_COLORS));
  for (const f of ringFrames(2, 10, "ember", 4)) assert.ok(palette.has(f.color));
  for (const f of frames) for (const [x, y] of f.pixels) assert.ok(Number.isInteger(x) && Number.isInteger(y));
});

test("a shock ring is a solid band without gaps that thins as it opens, and still dies as a broken circle", () => {
  for (const [r, thick] of [[9, 2], [16, 3], [32, 4]]) {
    const px = bandPixels(r, thick), keys = new Set(px.map((p) => p.join(",")));
    for (const [x, y] of px) assert.ok(Math.hypot(x, y) < r + 0.5 && Math.hypot(x, y) >= r + 0.5 - thick);
    for (let a = 0; a < 360; a++) for (let d = 0; d < thick; d++) {
      const x = Math.round(Math.cos(a * Math.PI / 180) * (r - d - 0.01)), y = Math.round(Math.sin(a * Math.PI / 180) * (r - d - 0.01));
      if (Math.hypot(x, y) < r + 0.5 && Math.hypot(x, y) >= r + 0.5 - thick) assert.ok(keys.has(`${x},${y}`));
    }
  }
  assert.deepEqual(bandPixels(7), ringPixels(7));
  const frames = ringFrames(16, 32, "ember", 5, false, 4);
  const wide = frames.map((f) => f.pixels.filter(([x, y]) => y === 0 && x > 0).length);
  assert.deepEqual(wide.slice(0, 4), [4, 3, 2, 2]);
  assert.ok(frames.at(-1).pixels.length < ringPixels(32).length);
});

test("the dying ring drops every other pixel in angle order", () => {
  for (const r of [3, 5, 8, 11, 14, 20]) {
    const order = ringPixelsByAngle(r);
    assert.equal(order.length, ringPixels(r).length);
    assert.equal(order.length % 4, 0);
    const angles = order.map(([x, y]) => (Math.atan2(y, x) + 2 * Math.PI) % (2 * Math.PI));
    for (let i = 1; i < angles.length; i++) assert.ok(angles[i] > angles[i - 1]);
    const frames = ringFrames(r - 2, r, "lilac", 3);
    const last = frames.at(-1);
    assert.equal(last.r, r);
    const kept = new Set(last.pixels.map((p) => p.join(",")));
    assert.equal(kept.size, order.length / 2);
    // Exactly alternating all the way round: kept, dropped, kept, dropped...
    order.forEach((p, i) => assert.equal(kept.has(p.join(",")), i % 2 === 0, `r ${r} pixel ${i}`));
    // So the 45° runs break up too: each diagonal octant keeps about half its pixels.
    const diag = order.filter(([x, y]) => x > 0 && y > 0 && Math.abs(x - y) <= 2);
    const diagKept = diag.filter((p) => kept.has(p.join(","))).length;
    assert.ok(diagKept > 0 && diagKept < diag.length, `r ${r} diagonal all ${diagKept ? "solid" : "gone"}`);
  }
});

test("rays keep exactly one empty pixel between them and the ring, on every frame", () => {
  for (let r = 0; r <= 24; r++) {
    const ring = ringPixels(r);
    const rays = rayPixels(r);
    assert.equal(rays.length, 16);
    for (const p of rays) {
      const d = Math.min(...ring.map((q) => cheb(p, q)));
      assert.ok(d >= 2, `r ${r}: ray pixel ${p} touches the ring`);
    }
    // The inner pixel of each ray (even indexes) sits exactly 2 away: one empty pixel, no float.
    for (let i = 0; i < rays.length; i += 2) {
      const d = Math.min(...ring.map((q) => cheb(rays[i], q)));
      assert.equal(d, 2, `r ${r}: ray ${i / 2} at ${rays[i]} is ${d} from the ring`);
      // Two pixels long, pointing straight out.
      assert.equal(cheb(rays[i], rays[i + 1]), 1);
    }
  }
  // In a burst, every middle frame has its rays at that frame's own gap.
  for (const f of ringFrames(4, 14, "ember", 5).slice(1, -1)) {
    const ring = ringPixels(f.r);
    const ringKeys = new Set(ring.map((p) => p.join(",")));
    const rays = f.pixels.filter((p) => !ringKeys.has(p.join(",")));
    assert.equal(rays.length, 16);
    for (const p of rays) assert.ok(Math.min(...ring.map((q) => cheb(p, q))) >= 2);
  }
  // The core and the dying frame have no rays.
  const frames = ringFrames(4, 14, "ember", 4);
  assert.equal(frames[0].pixels.length, ringPixels(frames[0].r).length);
  assert.ok(frames[3].pixels.length < ringPixels(frames[3].r).length);
});

test("without a page every effect is a quiet no-op", () => {
  resetFlashLimiter();
  assert.equal(screenFlash("white"), null);
  assert.equal(hitFlash({}), null);
  assert.equal(ringFlash({ x: 1, y: 2 }), null);
  assert.equal(findMonsterGhost(), null);
  assert.equal(flashMonster(), null);
  assert.doesNotThrow(() => skipFlashes());
  // Nothing drawn, so nothing used a limiter slot.
  assert.equal(flashesLeft(0), 3);
});
