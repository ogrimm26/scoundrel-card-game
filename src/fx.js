import { planEffects } from "./fx-plan.js";
import { textBitmap } from "./gothic.js";
import { fightShots, fightTimes, blowKind } from "./fight.js";
import { skipFights, dropFights } from "./fight-view.js";
import { weaponKind, hasRunes, flightPath, wearLevel, tallyMarks, EQUIP_FRAMES, EQUIP_FRAME_MS, ICON_ROWS } from "./weapon.js";
import { ICON_RANKS } from "./weapon-data.js";
import { heartsFor, pipFillsAt, burstRow, stopperRow, BOIL_MS, HEART_FRAMES, HEART_FRAME_MS } from "./potion.js";
import { POTION_POPS } from "./potion-view.js";
import { strikeLimit } from "./arms.js";
import { leanWidth } from "./seats.js";
import { playSound, soundLead, stopSounds, prepareSounds } from "./sound.js";
import { cuesOf, soundInfo } from "./sound-synth.js";
import { screenFlash, hitFlash, ringFlash, findMonsterGhost, skipFlashes } from "./fx-flash.js";
import { hash, bonesOf, throwOf, tossPath, BONE, BONE_PX, BONE_TURNS, BONE_KINDS, numberScale, numberTones, runsPath, burnFrames, shatterGlass, rimMap } from "./fight-bits.js";
import { moveBeats } from "./feel.js";
import { feel, hurryVibration, stopVibration } from "./haptics.js";
import { LOW_HEALTH } from "./light.js";
import { holdMood, landMood, startle } from "./atmosphere.js";
import { holdDock } from "./hud-view.js";
import { GLOWS, strike, hurt, embers, burst, wisp, splash, shine, clang, ward, grit, rubble, gust, gather, rocket, auraOf } from "./particles.js";
import { createSpray } from "./particles-view.js";
import "./fx.css";

// Game-feel effects: damage, healing, equipping, weapon wear, dealing, fleeing, winning and losing.
// main.js calls captureFx() before it redraws and playFx(game) after, and this module works out what
// happened by comparing the two states (fx-plan.js). Effects are drawn on a layer that ignores the
// pointer, so they never block input.
//
// Snappy first ("click click click"): every move answers the moment the finger lands (the number, the
// pips, a vibration), and the next tap always acts at once. A tap never erases the last move's
// feedback: short things already flying (specks, a crumbling card, a rising number, a soul) finish on
// their own, beats still waiting for the skeleton's blow play at once, and only what would show a
// stale state (a card back, the end-screen hold) is cut.
//
// Everything is pixel art on a 2px grid, in the card's own palette, and moves in whole frames: each
// keyframe is held, then cut to the next (frames()), never blended, and nothing is half transparent.

export const P = 2;                       // one art pixel, in CSS px
export const FX_PALETTE = {
  ink: "#1b0f22", night: "#241530", dusk: "#3a2347", plum: "#59406a", mauve: "#5b4a72",
  lavender: "#8a78a0", lilac: "#b9a9cc", bone: "#dccfb6", ivory: "#f6eedb", white: "#fffaf0",
  wine: "#4a1a2c", blood: "#74283b", crimson: "#9c3d4c", scarlet: "#c8424f", ember: "#f2907f",
  ash: "#5d5a73", dust: "#a08f8c"
};
const C = FX_PALETTE;

// ---------- tiny pixel sprites (rows of palette keys; "." is clear) ----------
const KEY = { k: C.ink, n: C.night, d: C.dusk, p: C.plum, m: C.mauve, l: C.lavender, i: C.lilac, b: C.bone,
  v: C.ivory, w: C.white, r: C.scarlet, c: C.crimson, o: C.blood, e: C.ember, a: C.ash, u: C.dust };

const grid = (n, fn) => Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => fn(x, y) || ".").join(""));

// Smoke, 11x11: a solid core that opens into a ring and breaks up.
const puffFrame = (k) => grid(11, (x, y) => {
  const r = Math.hypot(x - 5, y - 5);
  if (k === 0) return r <= 2.5 ? "u" : r <= 3.6 ? "a" : null;
  if (k === 1) return r <= 1.5 ? "a" : r >= 3 && r <= 4.4 ? ((x + y) % 2 ? "a" : "u") : null;
  return r >= 4.2 && r <= 5.4 && (x * 7 + y * 3) % 4 === 0 ? "a" : null;
});

export const SPRITES = {
  spark: [
    ["w"],
    [".i.", "iwi", ".i."],
    ["..i..", "..l..", "ilwli", "..l..", "..i.."],
    ["..l..", ".....", "l...l", ".....", "..l.."],
    ["l...l", ".....", ".....", ".....", "l...l"]
  ],
  // The nick a kill leaves in the blade's edge: a short white cut across it, thrown open, and two crumbs of steel.
  crack: [
    ["w......", ".w.....", "..ww...", "...ww..", "....ww.", ".....ww", "......w"],
    ["i......", ".......", ".iw....", "...w...", "....wi.", ".......", "......i"],
    [".......", "l......", ".......", ".......", ".......", "......l", "......."]
  ],
  puff: [puffFrame(0), puffFrame(1), puffFrame(2)],
  // One of the small souls that the tyrant kept, let go with his own (freeSoul).
  soul: [
    [".iii.", "iwiwi", "ikiki", "iiiii", ".iii.", "..ii.", ".ii..", "..i.."],
    [".iii.", "iwiwi", "ikiki", "iiiii", ".iii.", ".ii..", "..ii.", "...i."],
    [".lll.", "l.l.l", "lklkl", "lllll", ".lll.", "..ll.", ".l...", "....."]
  ]
};

export function spriteSvg(rows, scale = P, cls = "fx-sprite") {
  const h = rows.length, w = rows[0].length;
  let rects = "";
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch !== "." && KEY[ch]) rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${KEY[ch]}"/>`;
  }));
  return `<svg class="${cls}" viewBox="0 0 ${w} ${h}" width="${w * scale}" height="${h * scale}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
}

// Gothic signs to go with the locked numerals (11 rows, 2px strokes like the digits).
const SIGNS = {
  "-": ["....", "....", "....", "....", "....", "####", "####", "....", "....", "....", "...."],
  "+": ["......", "......", "......", "..##..", "..##..", "######", "######", "..##..", "..##..", "......", "......"]
};
export function signedBitmap(sign, n) {
  const digits = textBitmap(String(n));
  return SIGNS[sign].map((row, y) => [...[...row].map((c) => c === "#"), false, ...digits[y]]);
}

// The big flashes, over a card's frame: square frames in one row. Your own strike on a skeleton by what you hold
// (tools/fx/strikes.py; six frames, the greatsword's wider than the card).
const fxSheet = (name) => new URL(`./assets/fx/${name}.png`, import.meta.url).href;
const pops = (names, size, frames, ms) => names.map((name) => [name, { src: fxSheet(name), size, frames, ms }]);
const POPS = Object.fromEntries([...pops(["cut_fist", "cut_dagger", "cut_sword", "cut_spear"], 96, 6, 34), ...pops(["cut_greatsword"], 128, 6, 36)]);
const CUT_MS = 40;                        // one more look at a skeleton that your tap has just struck down
// What flies off a beaten skeleton (tools/fx/bits.py): its bones, its soul by rank, and the last light on its frame.
const BONES = fxSheet("bones"), GLINTS = fxSheet("glints");
const SOULS = { soul: { src: fxSheet("soul"), w: 17, h: 20, ms: 66 }, elite: { src: fxSheet("soul_elite"), w: 17, h: 22, ms: 70 }, ace: { src: fxSheet("soul_ace"), w: 29, h: 32, ms: 90 } };

// ---------- the layer, timers and skipping ----------
let layer = null;
const timers = new Set();                 // plain timers: they run even if the player taps
const rings = new Set();                  // the same, for sounds that a tap has brought forward
const beats = new Map();                  // timer -> step waiting for a moment; a tap plays it at once
const cues = new Set();                   // sounds that lead up to a moment; a tap drops them, since the moment comes at once
const shakes = new Set();                 // the running screen shakes, stopped before anything is measured
const stale = new Set();                  // animations that would show an old state; a tap finishes them
const exits = new Map();                  // live monster copies -> their exit (a tap hurries it)
const watches = new Set();                // the observers watching those copies, to stop on a new run
let lastGame = null;
let front = null;                         // the layer over an open dialog (see getFront)
let endShownAt = 0;                       // when the last end screen came, or will come, into view
const wear = { weaponId: null, kills: 0, spent: false };

const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const snap = (v) => Math.round(v / P) * P;

// Before the first move: the strike sheets are fetched and unpacked, and the sounds are made while nothing else happens.
export function warmFx() {
  prepareSounds();
  safe(warmItems);
  safe(spray.warm);
  if (typeof Image !== "undefined") [...Object.values(POPS), ...Object.values(SOULS), { src: BONES }, { src: GLINTS }].forEach(({ src }) => { const im = new Image(); im.src = src; im.decode?.()?.catch?.(() => {}); });
  warmShapes(800);
}
// What is worked out once for this screen: the red edge and the burning of a card, a piece at a time while nothing else happens.
// Once more when the phone has been turned (settle), or the next tap would have to do it.
let warming = 0;
function warmShapes(wait) {
  if (typeof document === "undefined" || reducedMotion()) return;
  const card = () => { const el = document.querySelector("[data-card]"); return [rectOf(el), artPx(el)]; };
  const todo = [() => rimSheet(true), () => rimSheet(false), ...[8, 6, 5, 4].map((steps) => () => burnOf(...card(), steps))];
  const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 200));
  const next = () => { const fn = todo.shift(); if (fn) { safe(fn); idle(next); } };
  clearTimeout(warming);
  warming = setTimeout(() => idle(next), wait);
}

function getLayer() {
  if (layer?.isConnected) return layer;
  layer = document.createElement("div");
  layer.id = "fx";
  layer.setAttribute("aria-hidden", "true");
  document.body.appendChild(layer);
  return layer;
}

// Dialogs lie over the effects, so nothing left of the last move flashes across one. Only what belongs to
// the end screen itself, its flash and its sparks, plays on this second layer in front of it.
function getFront() {
  if (front?.isConnected) return front;
  front = document.createElement("div");
  front.id = "fx-front";
  front.setAttribute("aria-hidden", "true");
  document.body.appendChild(front);
  return front;
}

// ---------- the particles (particles.js) ----------
// They take art pixels: a point on the page is at(x, y). Those already in the air are never cut short by a tap.
const spray = createSpray(getLayer), sky = createSpray(getFront);
const at = (x, y, unit = P) => ({ x: x / P, y: y / P, s: unit / P, floor: groundAt(x, y) });
// The top edge of the dock, for what falls on it from above. Read once a move (run), before anything is drawn.
let ground = null;
const groundAt = (x, y) => (ground && y < ground.top && x > ground.left && x < ground.right ? (ground.top - P * 2) / P : undefined);

// Effects must never break the game, so every delayed step is guarded too.
function safe(fn) { try { fn(); } catch (err) { console.error("fx", err); } }

function later(ms, fn, among = timers) {
  if (!ms) { safe(fn); return null; }
  const t = setTimeout(() => { among.delete(t); safe(fn); }, ms);
  among.add(t);
  return t;
}

// Something drawn for a moment still to come, that a tap makes out of date before it is there.
const unborn = new Set();
const FRAME_MS = 16;
function soon(ms, fn) {
  const t = setTimeout(() => { unborn.delete(t); safe(fn); }, ms);
  unborn.add(t);
}
const dropUnborn = () => { unborn.forEach(clearTimeout); unborn.clear(); };

// A step that belongs to a moment still to come (the skeleton's blow): a tap plays it at once.
function beat(ms, fn) {
  if (!ms) { safe(fn); return; }
  const t = setTimeout(() => { beats.delete(t); safe(fn); }, ms);
  beats.set(t, fn);
}

function cue(ms, name, opts) {
  if (ms <= 0) { playSound(name, opts); return; }
  const t = setTimeout(() => { cues.delete(t); playSound(name, opts); }, ms);
  cues.add(t);
}
// The room's light changes with what causes it (atmosphere.js).
function keep(part, ms) { if (ms) { holdMood(part); beat(ms, () => landMood(part)); } }
const dropCues = () => { cues.forEach(clearTimeout); cues.clear(); };
// A sound for a moment: it starts a little before the picture, by as much as the phone needs to get it out.
const heard = new Map();                  // sounds waiting for a moment: timer -> { at, name, opts }
function soundAt(ms, name, opts) {
  const at = Math.max(0, ms - soundLead());
  if (!at) { playSound(name, opts); return; }
  const t = setTimeout(() => { heard.delete(t); playSound(name, opts); }, at);
  heard.set(t, { at, name, opts });
}
// A tap brings them all forward, but in their order and a breath apart, or a blow, your strike and the bones are one mush.
const APART_MS = 60;
function flushSounds() {
  const waiting = [...heard].sort((a, b) => a[1].at - b[1].at);
  heard.clear();
  waiting.forEach(([t, { name, opts }], i) => {
    clearTimeout(t);
    later(i * APART_MS, () => playSound(name, opts?.rushed ? { ...opts, gain: opts.rushed } : opts), rings);
  });
}

// A flip-book of keyframes: each one is shown for frameMs, then cut to the next. The last one is held
// with fill "forwards" unless told otherwise. Nothing is ever drawn between two keyframes.
// opts.stale: a tap finishes it at once (for things that show an old state).
function frames(el, list, frameMs, opts = {}) {
  if (!el?.animate || !list.length) return null;
  const { stale: isStale, ...rest } = opts;
  const n = list.length;
  const kf = list.map((f, i) => ({ ...f, offset: i / n, easing: "steps(1, end)" }));
  kf.push({ ...list[n - 1], offset: 1 });
  const a = el.animate(kf, { duration: frameMs * n, easing: "linear", fill: "forwards", ...rest });
  if (isStale) {
    stale.add(a);
    const done = () => stale.delete(a);
    a.addEventListener?.("finish", done);
    a.addEventListener?.("cancel", done);
  }
  return a;
}

function add(html, x, y, cls = "", into = getLayer()) {
  const el = document.createElement("div");
  el.className = `fx-item ${cls}`;
  el.innerHTML = html;
  el.style.left = `${snap(x)}px`;
  el.style.top = `${snap(y)}px`;
  into.appendChild(el);
  return el;
}

const removeAfter = (el, ms) => later(ms, () => el.remove());
const place = (el, r) => Object.assign(el.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });

// A sprite flip-book centred on a point (centred in JS, so odd sizes stay on the 2px grid).
function flipbook(list, x, y, frameMs, scale = P) {
  const w = list[0][0].length * scale, h = list[0].length * scale;
  const el = add(spriteSvg(list[0], scale), x - w / 2, y - h / 2);
  list.slice(1).forEach((rows, i) => later((i + 1) * frameMs, () => { el.innerHTML = spriteSvg(rows, scale); }));
  removeAfter(el, list.length * frameMs);
  return el;
}

// A tap: waiting beats play now, live monster copies start crumbling now, anything showing an old
// state is finished, and the end screen shows. Short things already flying are left to finish.
// Listening on window in the capture phase runs this before any listener on the page.
function flushBeats() {
  dropCues();
  flushSounds();
  const waiting = [...beats];
  beats.clear();
  waiting.forEach(([t, fn]) => { clearTimeout(t); safe(fn); });
}

export function skipFx(e) {
  skipFights(e);
  skipFlashes();
  flushBeats();
  hurryVibration();
  dropUnborn();
  stale.forEach((a) => { try { a.finish(); } catch { a.cancel(); } });
  stale.clear();
  if (layer) layer.querySelectorAll(".fx-stale").forEach((el) => el.remove());
  [...exits.values()].forEach((exit) => safe(() => exit(true)));
  endShownAt = Math.min(endShownAt, performance.now());
  if (typeof document !== "undefined") {
    document.documentElement.classList.add("fx-skipped");
    focusEndScreen();
    safe(() => applyWear());
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", skipFx, true);
  window.addEventListener("keydown", skipFx, true);
}

// The phone was turned, or the window pulled to another size: whatever is in the air was measured on the page as it was, so
// all of it ends here, and what was still to come has come. The sounds play on.
const sizeNow = () => (typeof window !== "undefined" ? `${window.innerWidth}x${window.innerHeight}` : "");
let size = sizeNow();
function settle() {
  const same = size === sizeNow();
  size = sizeNow();
  if (!same) warmShapes(400);
  if (same || !lastGame || !(beats.size || timers.size || document.querySelector(".grunt-ghost"))) return;
  dropUnborn();
  flushBeats();
  timers.forEach(clearTimeout);
  timers.clear();
  [...watches].forEach((stop) => stop());
  exits.clear();
  dropFights();
  skipFlashes();
  faceDown.clear();
  document.getAnimations?.().forEach((a) => { if (!("animationName" in a) && !("transitionProperty" in a)) a.finish(); });   // ours: a style sheet's have a name
  layer?.replaceChildren();
  front?.replaceChildren();
  spray.clear();
  sky.clear();
  endShownAt = Math.min(endShownAt, performance.now());
  document.documentElement.classList.add("fx-skipped");
  focusEndScreen();
  applyWear();
}
if (typeof window !== "undefined") window.addEventListener("resize", () => safe(settle));

// Everything of the old run stops at once (a new run, or a reset): nothing waits, nothing is left.
function clearAll() {
  dropUnborn();
  beats.forEach((_, t) => clearTimeout(t));
  beats.clear();
  dropCues();
  heard.forEach((_, t) => clearTimeout(t));
  heard.clear();
  stopSounds();
  [timers, rings].forEach((set) => { set.forEach(clearTimeout); set.clear(); });
  stale.forEach((a) => { try { a.finish(); } catch { a.cancel(); } });
  stale.clear();
  [...watches].forEach((stop) => stop());
  exits.clear();
  skipFlashes();
  layer?.replaceChildren();
  front?.replaceChildren();
  spray.clear();
  sky.clear();
  endShownAt = Math.min(endShownAt, performance.now());
  if (typeof document !== "undefined") document.documentElement.style.removeProperty("--fx-end-delay");
}

// ---------- reading the page ----------
const rectOf = (el) => (el ? el.getBoundingClientRect() : null);
const healthEl = () => document.querySelector("[data-fx-health]") || document.querySelector(".health-track");
const healthTextEl = () => document.querySelector("[data-fx-health-text]") || document.querySelector("[data-fx-health] .hp-num") || document.querySelector(".gothic-health");
const pipEls = () => [...document.querySelectorAll("[data-fx-health] .pip")];
const socketEl = () => document.querySelector("[data-fx-weapon]") || document.querySelector(".weapon-slot");
const shellEl = () => document.querySelector(".game-shell") || document.querySelector("#app");
const centre = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
// Where a card is, or was before this move.
let spots = new Map();
const cardSpot = (id) => rectOf(cardEl(id)) ?? spots.get(id)?.rect;
const cardEl = (id) => document.querySelector(`[data-card="${CSS.escape(id)}"]`);
const overlap = (a, b) => a && b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

// Called just before the page is redrawn: where every card is now.
export function captureFx() {
  steady();
  const cards = new Map();
  try {
    if (typeof document === "undefined") return { cards };
    document.querySelectorAll("[data-card]").forEach((el) => {
      cards.set(el.dataset.card, { rect: el.getBoundingClientRect(), html: el.outerHTML });
    });
    return { cards };
  } catch (err) {
    console.error("fx", err);
    return { cards };
  }
}

// A copy of a card (or of its saved markup) that the game never takes for the card itself.
function cardCopy(card) {
  const t = document.createElement("template");
  if (typeof card === "string") t.innerHTML = card.trim();
  const g = typeof card === "string" ? t.content.firstElementChild : card.cloneNode(true);
  if (!g) return null;
  g.removeAttribute("data-card");
  g.removeAttribute("disabled");
  g.classList.remove("selected", "pressed", "armed", "pointed");
  g.classList.add("fx-ghost");
  g.tabIndex = -1;
  return g;
}
function ghostCard(saved) {
  const g = saved ? cardCopy(saved.html) : null;
  if (!g) return null;
  place(g, saved.rect);
  getLayer().appendChild(g);
  return g;
}

// The size of one art pixel on a card (--a in the card CSS: 1 or 2).
function artPx(el) {
  const a = el ? parseInt(getComputedStyle(el).getPropertyValue("--a"), 10) : NaN;
  return a === 1 || a === 2 ? a : P;
}

// Where the health ends at a given value: the centre of that pip, or that point along the bar.
function healthPoint(value, max) {
  const pips = pipEls();
  if (pips.length) {
    const r = rectOf(pips[Math.max(0, Math.min(pips.length - 1, value - 1))]);
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  const bar = rectOf(healthEl());
  return bar ? { x: bar.left + bar.width * (value / max), y: bar.top + bar.height / 2 } : null;
}

// ---------- the effects ----------
// The screen shake moves the page, the effect layers and every fight copy together, so nothing drawn on
// top tears away. Strength grows with the damage (1-4 art px), and a big hit holds its first jolt for
// an extra frame (a short hit-stop). It swings level, one axis at a time and in whole art px, so it is never a smear.
// sweep: the tyrant's blade drags the whole screen along with it. fall: the last blow, and then the floor.
function shake(strength = 1, stop = false, sweep = false, fall = false) {
  if (reducedMotion()) return;
  const s = strength;
  const path = sweep ? [-s, -s, -s, s - 1, s - 1, -2, 1, 0] : s > 2 ? [s, s, -s, s - 1, 1 - s, 1, 0] : s > 1 ? [s, ...(stop ? [s] : []), -s, 1, 0] : [1, -1, 0];
  const steps = [...path.map((x) => [x, 0]), ...(fall ? [[0, 4], [0, 4], [0, -2], [0, 1], [0, 0]] : [])];
  const kf = steps.map(([x, y]) => ({ transform: x || y ? `translate(${x * P}px,${y * P}px)` : "none" }));
  const ghosts = [...document.querySelectorAll(".grunt-ghost")];
  [shellEl(), layer, document.getElementById("fx-flash"), ...ghosts].forEach((el) => {
    const a = frames(el, kf, 30, { fill: "none" });
    if (!a) return;
    shakes.add(a);
    a.addEventListener?.("finish", () => shakes.delete(a));
  });
}
// Everything back in its place, so a card measured in the middle of a shake is not put down beside its seat.
export function steady() {
  shakes.forEach((a) => a.cancel());
  shakes.clear();
}

// The red at the screen's edge (fight-bits.js: rimMap): three frames, each shallower than the last, drawn once for a
// screen's size at one dot to an art pixel.
const rimSheets = new Map();
function rimSheet(heavy) {
  const w = Math.ceil(window.innerWidth / P), h = Math.ceil(window.innerHeight / P), key = `${w}x${h}${heavy}`;
  if (rimSheets.has(key)) return rimSheets.get(key);
  if (rimSheets.size > 3) rimSheets.clear();              // the phone was turned
  const tones = [C.blood, C.crimson, C.scarlet].map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
  const list = (heavy ? [24, 15, 8] : [12, 7]).map((deep) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h, className: "fx-rim" });
    const g = canvas.getContext("2d"), img = g.createImageData(w, h);
    rimMap(w, h, deep).forEach((tone, i) => { if (tone) { const [r, gr, b] = tones[tone - 1]; img.data[i * 4] = r; img.data[i * 4 + 1] = gr; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255; } });
    g.putImageData(img, 0, 0);
    return canvas;
  });
  rimSheets.set(key, list);
  return list;
}

// It is gone before your own strike lands (ms), so red never lies over what you do. blade: the tyrant's sword goes
// past the card to the screen's edge, so for its first moment the frame is only the thin rim, not the teeth over the point.
function vignette(heavy = false, ms = 240, blade = false) {
  if (reducedMotion()) return;
  const last = Math.max(60, Math.min(heavy ? 240 : 120, ms));
  const list = rimSheet(heavy);
  const el = add("", 0, 0, "fx-vignette fx-stale");
  const order = blade ? [list.at(-1), ...list] : list;
  order.forEach((canvas, i) => later((last * i) / order.length, () => el.replaceChildren(canvas)));
  removeAfter(el, last);
}

// The blow that kills you breaks the picture like glass: stars of cracks at the screen's edge, in two jumps, with a few of
// their panes gone red, until the end screen covers them. Ember at the heart of each, then scarlet, over an ink edge.
function shatter(ms) {
  if (reducedMotion()) return;
  const w = Math.ceil(window.innerWidth / P), h = Math.ceil(window.innerHeight / P);
  const { lines, panes } = shatterGlass(w, h, Math.round(Math.min(w, h) * 0.42));
  const draw = (upTo) => {
    let ink = "", red = "", hot = "";
    for (const [[x0, y0], [x1, y1], near] of lines) {
      if (near > upTo) break;
      const long = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1), thick = near ? 1 : 2;
      for (let k = 0; k <= long; k++) {
        const x = Math.round(x0 + ((x1 - x0) * k) / long), y = Math.round(y0 + ((y1 - y0) * k) / long);
        const dot = `M${x} ${y}h${thick}v${thick}h${-thick}z`;
        ink += `M${x} ${y}h${thick + 1}v${thick + 1}h${-thick - 1}z`;
        if (!near && k < 5) hot += dot; else red += dot;
      }
    }
    const glass = upTo < 1 ? "" : panes.map((p) => `M${p.map((c) => c.join(" ")).join("L")}z`).join("");
    return `<svg viewBox="0 0 ${w} ${h}" width="${w * P}" height="${h * P}" shape-rendering="crispEdges"><path fill="${C.blood}" d="${glass}"/><path fill="${C.ink}" d="${ink}"/><path fill="${C.scarlet}" d="${red}"/><path fill="${C.ember}" d="${hot}"/></svg>`;
  };
  const el = add(draw(0), 0, 0, "fx-shatter fx-stale");
  later(45, () => { el.innerHTML = draw(1); });
  removeAfter(el, ms);
}

// A gothic number, cut like the health pips: ember above, scarlet below, lit along its upper edges, in a thick ink edge.
// What a blow took ("-5") jumps out of the price at the foot of the card you fought (at, its middle): white and a size too
// big, thrown up, then it settles, and drops away. From 8 damage up it is half as big again, and shakes. A potion's "+4"
// or "+0" is ember or ash, and with no place of its own it stands small over the health.
const NUMBER_MS = 45;
function numberSvg(bitmap, scale, [warm, face, light, shade]) {
  const t = numberTones(bitmap, scale);
  const paint = (rows, fill) => `<path fill="${fill}" d="${runsPath(rows)}"/>`;
  return `<svg viewBox="0 0 ${t.w} ${t.h}" width="${t.w * P}" height="${t.h * P}" shape-rendering="crispEdges" style="margin:${-Math.round(t.h / 2) * P}px 0 0 ${-Math.round(t.w / 2) * P}px">`
    + `${paint(t.edge, C.ink)}${paint(t.face, face)}${paint(t.warm, warm)}${paint(t.shade, shade)}${paint(t.light, light)}</svg>`;
}
function floatNumber(sign, amount, at = null, brief = false) {
  const anchor = rectOf(healthTextEl()) || rectOf(healthEl());
  if (!anchor && !at) return;
  layer?.querySelectorAll(".fx-number").forEach((el) => el.remove());      // two at once can't be read
  const bitmap = signedBitmap(sign, amount), hurt = sign === "-";
  const scale = at ? numberScale(hurt ? amount : Math.min(amount, 5), bitmap[0].length, at.width / P) : 1;
  const tones = hurt ? [C.ember, C.scarlet, C.ivory, C.blood] : amount ? [C.ivory, C.ember, C.white, C.scarlet] : [C.lilac, C.lavender, C.white, C.ash];
  const panel = at ? null : rectOf(healthTextEl()?.closest(".hud, .panel")) || anchor;
  const x = at ? at.x : anchor.left + anchor.width / 2, y = at ? at.y : Math.max(P * 12, panel.top - P * 9);
  const settled = numberSvg(bitmap, scale, tones);
  const el = add(settled, x, y + (scale > 2 ? P * 5 : 0), "fx-number");
  if (reducedMotion()) { removeAfter(el, 600); return; }
  const white = [C.white, C.white, C.white, C.lilac];
  el.innerHTML = numberSvg(bitmap, at ? scale + 1 : scale, white);
  later(NUMBER_MS, () => { el.innerHTML = numberSvg(bitmap, scale, white); });
  later(NUMBER_MS * 2, () => { el.innerHTML = settled; });
  const heavy = hurt && amount >= 8;
  const to = (dx, dy) => ({ transform: `translate(${dx * P}px,${dy * P}px)` });
  // brief: a new card already lies here, with a price of its own, so it is gone with the old card.
  const path = [to(0, 0), to(0, -7), to(0, -5), ...(heavy ? [to(-1, -2), to(1, 0), to(-1, 1)] : [to(0, -2), to(0, 1)]), ...Array(brief ? 0 : heavy ? 9 : 6).fill(to(0, 0)), to(0, -2), to(0, 4), to(0, 14)].slice(brief && heavy ? 1 : 0);
  frames(el, path, NUMBER_MS);
  removeAfter(el, path.length * NUMBER_MS);
}

// The foot of a card, where its price stood: that is what the blow took.
const footOf = (r) => (r ? { x: r.left + r.width / 2, y: r.top + Math.min(r.height - P * 20, r.height / 2 + P * 34), width: r.width } : null);

// The boxes of the health that changed: one per pip, or one stretch of a plain bar.
function healthBoxes(lo, hi, max) {
  const pips = pipEls();
  if (pips.length) return pips.slice(lo, Math.min(hi, pips.length)).map(rectOf);
  const bar = rectOf(healthEl());
  if (!bar || hi <= lo) return [];
  const per = bar.width / max;
  return [{ left: bar.left + per * lo, top: bar.top, width: per * (hi - lo), height: bar.height }];
}

// Lost health: the pips you are about to lose stay lit until the blow lands. Then all of them flash white at once, turn
// ember, and go out from right to left, 20 ms apart, each throwing a splinter that falls off the bar.
function doomHealth(from, to, max, ms) {
  if (!ms) return;
  healthBoxes(to, from, max).forEach((r) => {
    const el = add("", r.left, r.top, "fx-pip fx-doomed");
    place(el, r);
  });
}
const PIP_MS = 20;
function loseHealth(from, to, max) {
  layer?.querySelectorAll(".fx-doomed").forEach((el) => el.remove());
  const motion = !reducedMotion();
  const boxes = healthBoxes(to, from, max);
  boxes.forEach((r, i) => {
    const el = add("", r.left, r.top, "fx-pip");
    place(el, r);
    if (!motion) { el.style.background = C.wine; removeAfter(el, 120); return; }
    const up = `translateY(${-P}px)`, last = boxes.length - 1 - i;       // it stands up out of the bar as it is struck
    frames(el, [...Array(3).fill({ background: C.white, transform: up }), ...Array(2).fill({ background: C.ember, transform: "none" }),
      ...Array(last + 1).fill({ background: C.crimson, transform: "none" }), { background: C.wine, transform: "none" }], PIP_MS);
    removeAfter(el, (last + 7) * PIP_MS);
    if (last < 12) later((last + 6) * PIP_MS, () => splinter(r, i));
  });
}
// A splinter of a pip: hops off the bar and falls past the panel's rows.
function splinter(r, i) {
  const el = add("", r.left + (i % 3) * P, r.top + P * 2, "fx-mote");
  const tall = 2 + (hash(i, 4) % 3);
  Object.assign(el.style, { width: `${P * (1 + (i % 2))}px`, height: `${P * tall}px`, background: `linear-gradient(${C.ember} 0 ${P}px,${C.scarlet} 0)` });
  const path = tossPath({ vx: (hash(i, 2) % 5 - 2) * 0.6, vy: -2.4 - (hash(i, 6) % 3) * 0.5 }, 99, 9);
  frames(el, path.map(({ x, y }) => ({ transform: `translate(${x * P}px,${y * P}px)` })), 34);
  removeAfter(el, path.length * 34);
}

// Gained health: the pips stay dark until the hearts arrive, then each pops white, a pixel too big, and is full, left to
// right. Then a shimmer runs along them, or along the whole bar with stars on it when you are whole again.
// boxes: every pip. The new ones stay dark until their heart arrives; the light that runs over them all is only drawn just before it does.
function gainHealth(from, to, max, hearts, boxes) {
  if (reducedMotion() || !hearts.length) return;
  const at = (i) => pipFillsAt(hearts, i), last = at(to - 1), full = to >= max;
  const run = boxes.slice(full ? 0 : from, to), step = full ? 9 : 14, start = last + 60;
  run.slice(full ? from : 0).forEach((r, i) => {
    const el = add("", r.left, r.top, "fx-pip fx-stale");
    place(el, r);
    Object.assign(el.style, { background: C.ink, boxShadow: `inset 0 0 0 ${P}px ${C.plum}` });   // as an empty pip looks (ui.css)
    const pop = { background: C.white, boxShadow: `0 0 0 ${P}px ${C.white}` }, warm = { background: C.ember, boxShadow: "none" };
    frames(el, [pop, pop, warm], 24, { delay: at(from + i) });
    removeAfter(el, at(from + i) + 72);
  });
  if (full && boxes.length) { const a = boxes[0], b = boxes.at(-1); later(start, () => spray.add(shine({ x: a.left / P, y: a.top / P, w: (b.right - a.left) / P, h: a.height / P, n: 34, ramp: GLOWS.gold }))); }
  soon(last, () => run.forEach((r, i) => {
    const el = add("", r.left, r.top, "fx-pip fx-stale fx-shimmer"), wait = start - last + i * step;
    place(el, r);
    frames(el, [{ visibility: "visible" }], 42, { delay: wait });
    removeAfter(el, wait + 42);
    if (full && i % 4 === 1) later(wait, () => { if (el.isConnected) flipbook(SPRITES.spark, r.left + r.width / 2, i % 8 === 1 ? r.top : r.bottom, 45); });
  }));
}

// The dock's own heart takes a beat as the hearts reach it, and two for a big potion.
function swellHeart(ms, big) {
  const heart = document.querySelector("[data-fx-health] .hp-heart");
  if (!heart || reducedMotion()) return;
  later(ms, () => {
    if (!heart.isConnected) return;
    const beats = big ? [0, 1, 1, 2, 3, 0, 1, 2, 3, 4] : [0, 1, 1, 2, 3, 4];
    frames(heart, [{ visibility: "hidden" }], beats.length * 34, { fill: "none" });
    playSheet("swell", centre(rectOf(heart)), { list: beats, ms: 34 });
  });
}

// ---------- the sheets of the potions and weapons (tools/potions/heal.py, tools/weapons/flight.py) ----------
// Longer and of other sizes than the big flashes above. name: [a cell's side in art pixels, frames in a row, rows]
const ITEMS = { burst: [96, 6, 4], stopper: [16, 4, 3], hearts: [16, 6, 1], swell: [25, 5, 1], fizzle: [64, 8, 1],
  blade: [24, 22, 9], clank: [64, 6, 2], ward: [96, 6, 1] };
const SPIN = 64, SPINS = {};                // each weapon's flight has a sheet of its own
for (let rank = 2; rank <= 10; rank++) SPINS[rank] = fxSheet(`spin_${String(rank).padStart(2, "0")}`);
const ITEM_URLS = Object.fromEntries(Object.keys(ITEMS).map((name) => [name, fxSheet(name)]));
const warmed = [];                          // kept, so the browser keeps the unpacked pictures too
function warmItems() {
  if (warmed.length || typeof Image === "undefined") return;
  [...Object.values(ITEM_URLS), ...Object.values(SPINS), ...Object.values(POTION_POPS)].forEach((src) => {
    const im = new Image(); im.src = src; im.decode?.()?.catch?.(() => {}); warmed.push(im);
  });
}
// An element that shows one cell of a sheet, its middle on a point; cellAt() is the keyframe for another.
function sheetEl(url, size, cols, rows, c, cls = "") {
  const el = add("", c.x - size * P / 2, c.y - size * P / 2, `fx-sheet ${cls}`);
  Object.assign(el.style, { width: `${size * P}px`, height: `${size * P}px`, backgroundImage: `url("${url}")`, backgroundSize: `${size * P * cols}px ${size * P * rows}px` });
  return el;
}
const cellAt = (size, k, row = 0) => ({ backgroundPosition: `${-size * P * k}px ${-size * P * row}px` });
function playSheet(name, c, { row = 0, list = null, ms = 40, cls = "" } = {}) {
  if (reducedMotion()) return null;
  const [size, cols, rows] = ITEMS[name], cells = list ?? Array.from({ length: cols }, (_, k) => k);
  const el = sheetEl(ITEM_URLS[name], size, cols, rows, c, cls);
  frames(el, cells.map((k) => cellAt(size, k, row)), ms);
  removeAfter(el, cells.length * ms);
  return el;
}

// The hearts burst out of the flask with the splash, then stream along a curve to the pips they fill, each with two specks
// behind it. Returns the plan they keep (potion.js), which the pips fill by.
// points: the middle of every pip. The hearts are drawn while the flask still boils, not in the frame of the tap.
function heartMotes(c, rank, from, to, points) {
  if (!c || !points.length || reducedMotion()) return [];
  const hearts = heartsFor(rank, from, to), ends = hearts.map((h) => points[Math.min(points.length - 1, h.pip)]);
  const [size, cols] = ITEMS.hearts, look = [0, 1, 1, 1, 2, 2, 3], along = [0, 0, 0.1, 0.3, 0.56, 0.82, 1];
  const mix = (list, i) => { const lo = Math.floor(i), b = list[lo + 1] ?? list[lo]; return list[lo] + (b - list[lo]) * (i - lo); };
  const drawn = performance.now();
  later(FRAME_MS, () => hearts.forEach(({ delay }, i) => {
    const boil = Math.max(0, BOIL_MS - (performance.now() - drawn));
    const end = ends[i], n = hearts.length;
    const turn = Math.PI * 2 * ((i * 5) % n) / n, far = P * (13 + (hash(i, rank) % 3) * 5);
    const out = { x: c.x + Math.cos(turn) * far, y: c.y + Math.sin(turn) * far * 0.8 - P * 4 };
    const bow = { x: out.x + (end.x - out.x) * 0.35 + Math.cos(turn) * P * 30, y: Math.min(out.y, end.y) + (end.y - out.y) * 0.25 };
    const spot = (k) => {
      const t = mix(along, k), u = 1 - t, open = Math.min(1, 0.55 + k * 0.45);
      const go = (v) => u * u * (c[v] + (out[v] - c[v]) * open) + 2 * u * t * bow[v] + t * t * end[v];
      return { x: go("x"), y: go("y") };
    };
    const shift = (k) => { const { x, y } = spot(k); return `translate(${snap(x - c.x)}px,${snap(y - c.y)}px)`; };
    // It sheds a little light on its way, and lands in a few sparks.
    const due = (k) => (boil + delay + k * HEART_FRAME_MS) / 1000, there = HEART_FRAMES - 1;
    spray.add([...[2.5, 3.5, 4.5].flatMap((k) => wisp({ ...at(spot(k).x, spot(k).y), ramp: GLOWS.potion }).map((q) => ({ ...q, wait: due(k) }))),
      ...burst({ ...at(end.x, end.y), n: 5, ramp: GLOWS.potion, speed: [20, 70], life: [0.2, 0.5], floor: undefined, wait: due(there) })]);
    for (const back of [1.1, 0.6, 0]) {       // its trail first, so that it lies under it
      const el = sheetEl(ITEM_URLS.hearts, size, cols, 1, c, "fx-waiting");
      frames(el, look.map((cell, k) => ({ visibility: k < back ? "hidden" : "visible", transform: shift(Math.max(0, k - back)), ...cellAt(size, back > 1 ? 5 : back ? 4 : cell) })),
        HEART_FRAME_MS, { delay: boil + delay });
      removeAfter(el, boil + delay + HEART_FRAMES * HEART_FRAME_MS);
    }
  }));
  return hearts;
}

// A card burns away from the bottom up in whole art pixels (fight-bits.js: burnFrames): the paper chars, a ragged edge of
// white heat and ember eats it, ash is left hanging for a moment, and embers rise off the fire and hang in the air after the
// card is gone. Hurried (after a tap) it takes 4 frames instead of 8.
// kind: whose embers they are (particles.js: GLOWS), and with it the edge it burns along, from the heat to the char: fire, but a potion goes in
// its own red, a wasted one is cold ash, and a weapon's card melts in the diamond's ice.
const FIRE = [C.ivory, C.ember, C.wine];
const EDGES = { potion: [C.ember, C.scarlet, C.blood], grey: [C.lilac, C.ash, C.ink], steel: ["#dff0ff", "#7fa9dc", "#3b5488"] };
const BURN_CELL = 2;                                       // art px to a cell of the fire's edge
const BLEED = { top: 9, bottom: 4 };                       // the flame and the crest stand out over the card, the foot under it
const burnOf = (r, unit, steps) => burnFrames(Math.ceil(r.width / (unit * BURN_CELL)), Math.ceil(r.height / (unit * BURN_CELL)), steps, BLEED);
function crumble(el, r, kind, { delay = 0, steps = 8, frameMs = 30, unit = P } = {}) {
  const glow = EDGES[kind] ?? FIRE, cold = kind === "grey";
  const cell = unit * BURN_CELL, cols = Math.ceil(r.width / cell), rows = Math.ceil(r.height / cell);
  const list = burnOf(r, unit, steps);
  const clip = ({ left }) => `path("${runsPath(left, cell, -cell, -BLEED.top * cell) || "M0 0z"}")`;
  const fire = add("", 0, 0, "fx-fire");
  place(fire, r);
  const draw = ({ rim, ember, char, ash }) => `<svg viewBox="0 0 ${cols} ${rows}" width="${cols * cell}" height="${rows * cell}" shape-rendering="crispEdges">`
    + [[char, glow[2]], [ember, glow[1]], [rim, glow[0]], [ash, C.dust]].map(([on, fill]) => `<path fill="${fill}" d="${runsPath(on)}"/>`).join("") + "</svg>";
  for (let s = 1; s <= steps; s++) {
    later(delay + (s - 1) * frameMs, () => {               // the card and the fire on its edge change in the same breath
      if (!el.isConnected) { fire.remove(); return; }      // a new card has been dealt over it
      el.style.clipPath = clip(list[s]);
      if (s === steps) el.style.visibility = "hidden";
      fire.innerHTML = draw(list[s]);
      const edge = list[s].edge.map(([cx, cy]) => [(r.left + (cx + 0.5) * cell) / P, (r.top + cy * cell) / P]);
      spray.add(embers(edge, { ramp: GLOWS[kind], s: unit / P, n: 88 / steps, rise: cold ? -0.4 : 1 }));
    });
  }
  removeAfter(fire, delay + (steps + 0.5) * frameMs);
}

// Potion and wasted-potion cards. A good one: the stopper flies, it boils over and bursts, and its card crumbles behind it.
// One that does nothing goes flat and grey, coughs, and gives up. Returns the point it bursts from.
function dustOut(saved, kind = "potion", rank = 2) {
  const g = ghostCard(saved);
  if (!g) return null;
  if (reducedMotion()) { removeAfter(g, 120); return null; }
  const sprite = g.querySelector(".potion-sprite"), r = rectOf(sprite) ?? saved.rect;
  const box = { x: r.left + r.width / 2, y: r.top + r.height / 2 }, unit = artPx(g);
  if (kind === "ash") {
    if (sprite) {
      Object.assign(sprite.style, { animation: "none", backgroundImage: `url("${POTION_POPS[rank]}")`, backgroundSize: "400% 100%" });
      frames(sprite, [2, 2, 3].map((k) => ({ backgroundPosition: `${-r.width * k}px 0px` })), 45);
    }
    playSheet("fizzle", { x: box.x, y: box.y - P * 5 }, { ms: 54 });
    crumble(g, saved.rect, "grey", { delay: 150, steps: 6, unit });
    removeAfter(g, 150 + 7 * 30);
    return null;
  }
  // The flask and all that comes out of it stand on their own: a new card may be dealt over this one at once.
  if (sprite) sprite.style.visibility = "hidden";
  const flask = sheetEl(POTION_POPS[rank], 48, 4, 1, box);
  frames(flask, [cellAt(48, 0), cellAt(48, 1)], BOIL_MS / 2);
  removeAfter(flask, BOIL_MS);
  const stopper = sheetEl(ITEM_URLS.stopper, ...ITEMS.stopper, { x: box.x, y: box.y - P * (rank === 10 ? 16 : 14) });
  frames(stopper, [[2, -8], [5, -18], [9, -26], [13, -31], [17, -33], [21, -32], [25, -28], [29, -21], [33, -11], [37, 3]]
    .map(([x, y], k) => ({ transform: `translate(${x * P}px,${y * P}px)`, ...cellAt(ITEMS.stopper[0], k % 4, stopperRow(rank)) })), 30);
  removeAfter(stopper, 300);
  const c = { x: box.x, y: box.y + P * 6 };
  later(BOIL_MS, () => { playSheet("burst", c, { row: burstRow(rank), ms: 44 }); spray.add(splash({ ...at(c.x, c.y, unit), rank })); });
  frames(g, [{ transform: "none" }, { transform: "none" }, { transform: `translateY(${P * (rank >= 8 ? 2 : 1)}px)` }, { transform: "none" }], BOIL_MS / 2);
  crumble(g, saved.rect, "potion", { delay: BOIL_MS + 40, steps: 6, unit });
  removeAfter(g, BOIL_MS + 40 + 7 * 30);
  return c;
}

// A copy of a monster's fight copy for the effects layer, without the classes the game reads or
// animates (so the game never takes it for its own copy, and no hit or thud replays on it).
const GAME_GHOST_CLASS = /^(grunt-ghost|leaving|fight-.*|quick|pressed|selected)$/;
function cleanCopy(ghost) {
  const copy = ghost.cloneNode(true);
  [...copy.classList].filter((c) => GAME_GHOST_CLASS.test(c)).forEach((c) => copy.classList.remove(c));
  copy.classList.add("fx-ghost");
  copy.style.visibility = "";
  copy.style.transition = "none";
  getLayer().prepend(copy);                          // under the strike and the chips already flying
  return copy;
}

// One of the big flashes, centred on a point.
function pop(name, c) {
  if (reducedMotion()) return;
  const { src, size: px, frames: n, ms } = POPS[name], size = px * P;
  const el = add("", c.x - size / 2, c.y - size / 2, "fx-pop");
  Object.assign(el.style, { width: `${size}px`, height: `${size}px`, backgroundImage: `url("${src}")`, backgroundSize: `${size * n}px ${size}px` });
  frames(el, Array.from({ length: n }, (_, k) => ({ backgroundPosition: `${-size * k}px 0px` })), ms);
  removeAfter(el, ms * n);
}

// Its bones fly out from the wound, turning, fall in an arc, bounce once on the step it stood on, and are gone. How many, and which, by rank (fight-bits.js). ground: where they land.
const BONE_MS = 33;
function chips(c, rank, unit, ground = c.y + unit * 21) {
  const kinds = bonesOf(rank), heavy = rank >= 10, size = BONE_PX * unit;
  kinds.forEach((kind, k) => {
    const el = add("", c.x - size / 2, c.y - size / 2, "fx-bone");
    Object.assign(el.style, { width: `${size}px`, height: `${size}px`, backgroundImage: `url("${BONES}")`, backgroundSize: `${size * BONE_TURNS}px ${size * BONE_KINDS}px` });
    const path = tossPath(throwOf(k, kinds.length, heavy), Math.round((ground - c.y) / unit) + (hash(k, 7) % 5) - 3);
    frames(el, path.map(({ x, y, turn }) => ({ transform: `translate(${x * unit}px,${y * unit}px)`, backgroundPosition: `${-size * turn}px ${-size * BONE[kind]}px` })), BONE_MS);
    removeAfter(el, path.length * BONE_MS);
  });
}

// The soul it was bound with slips out, sways up with a smile and pops into sparkles; an elite's has horns. The tyrant's
// is a king's, the one thing in the game besides his flame that is the enchanted violet, and it lets four small ones go.
function freeSoul(x, y, rank) {
  const { src, w, h, ms } = SOULS[rank === 14 ? "ace" : rank >= 10 ? "elite" : "soul"], n = 7, rise = rank === 14 ? 8 : 5;
  const el = add("", x - (w * P) / 2, y - (h * P) / 2, "fx-soul");
  Object.assign(el.style, { width: `${w * P}px`, height: `${h * P}px`, backgroundImage: `url("${src}")`, backgroundSize: `${w * P * n}px 100%` });
  const sway = [0, 2, -2, 1, 1, 1, 1], up = [0, 1, 2, 3, 3.4, 3.4, 3.4];
  frames(el, sway.map((dx, k) => ({ backgroundPosition: `${-w * P * k}px 0px`, transform: `translate(${dx * P}px,${-Math.round(up[k] * rise) * P}px)` })), ms);
  removeAfter(el, n * ms);
  const boss = rank === 14, way = (k) => ({ x: (x + sway[k] * P) / P, y: y / P - Math.round(up[k] * rise) });
  for (let k = 0; k < n - 2; k++) later(k * ms, () => spray.add([...wisp({ ...way(k), ramp: boss ? GLOWS.rune : GLOWS.soul }), ...(boss ? wisp({ ...way(k), ramp: GLOWS.gold }) : [])]));
  later((n - 2) * ms, () => spray.add(burst({ ...way(n - 2), n: boss ? 54 : rank >= 10 ? 24 : 14, ramp: boss ? [GLOWS.rune, GLOWS.gold, GLOWS.soul] : GLOWS.soul, speed: boss ? [40, 190] : [24, 86], life: boss ? [0.6, 1.5] : [0.35, 0.9], fall: 24 })));
  if (rank < 14) return;
  [[-1, 26, 12], [1, 28, 4], [-1, 16, -14], [1, 18, -18]].forEach(([side, dx, dy], k) => later(ms * (1 + k * 0.5), () => {
    const small = flipbook(SPRITES.soul, x + side * P * 8, y + P * 6, 110);
    frames(small, [0.3, 0.7, 1].map((f) => ({ transform: `translate(${Math.round(side * dx * f) * P}px,${Math.round((dy - 14) * f) * P}px)` })), 110);
  }));
}

// As the card catches fire, its gold and its jewel catch the light once more: a glint on each corner and one on the crest.
const JEWELS = ["spade", "club", "heart", "diamond"];
function lastGlint(r, suit) {
  const cell = 9 * P, far = P * 5;
  [[r.left + far, r.top + far, 0], [r.right - far, r.bottom - far, 0], [r.right - far, r.top + far, 30], [r.left + far, r.bottom - far, 30], [r.left + r.width / 2, r.top + P, 15]].forEach(([x, y, wait], k) => {
    later(wait, () => {
      const el = add("", x - cell / 2, y - cell / 2, "fx-glint");
      const row = k === 4 ? 1 + JEWELS.indexOf(suit) : 0;
      Object.assign(el.style, { width: `${cell}px`, height: `${cell}px`, backgroundImage: `url("${GLINTS}")`, backgroundSize: "400% 500%" });
      frames(el, [0, 1, 2, 3].map((i) => ({ backgroundPosition: `${-cell * i}px ${-cell * row}px` })), 34);
      removeAfter(el, 4 * 34);
    });
  });
}
// A beaten skeleton. On the killing blow it goes white at full stretch (that frame is drawn in its sheet) while your
// strike crosses it: a cut in the shape of your weapon, or a burst for bare hands, and its bones fly. It falls, and then
// the card burns away in its suit's colours and the soul rises. Normally that starts as the skeleton's own fall
// ends (its copy gets "leaving"); a tap starts it at once, twice as fast. If the game removes the copy first (a new
// room), the card bursts into bones where it stood.
function defeat(e, saved, weapon, blow, quick) {
  const ghost = findMonsterGhost();
  const rect = saved.cards.get(e.cardId)?.rect;
  if (!ghost || !rect || reducedMotion()) return;
  ghost.removeAttribute("disabled");                // a copy made while a dialog was open would be dimmed
  const elite = e.rank >= 10, boss = e.rank === 14, suit = ghost.classList.contains("suit-club") ? "club" : "spade";
  beat(blow, () => {
    const c = centre(rectOf(ghost.querySelector(".grunt-sprite")) ?? rect);
    const mid = c.x ? c : centre(rect), unit = artPx(ghost);
    if (elite || weapon === "greatsword") ringFlash(mid, boss ? "lilac" : "ember", { from: 16, to: 32, steps: 5, frameMs: 34, thick: 3, rays: false });
    if (boss) ringFlash(mid, "white", { from: 24, to: 56, steps: 5, frameMs: 40, thick: 4, rays: false, delay: 60 });
    pop(`cut_${weapon ?? "fist"}`, mid);
    chips(mid, e.rank, unit);
    spray.add(strike(weapon ?? "fist", at(mid.x, mid.y, unit)));
    startle(mid.x, mid.y, boss ? 900 : elite ? 320 : 220, boss ? 190 : elite ? 130 : 100);       // the lights about the room shy away
    if (elite) spray.add(burst({ ...at(mid.x, mid.y, unit), n: boss ? 70 : 20, ramp: boss ? [GLOWS.rune, GLOWS.gold, GLOWS.spark] : GLOWS.spark, speed: boss ? [90, 330] : [80, 190], life: [0.4, boss ? 1.3 : 0.8], fall: 150 }));
    if (boss) spray.add(rubble({ w: window.innerWidth / P, n: 30 }));
    if (elite) later(1, () => shake(boss ? 3 : 2, boss));       // once everything dealt in this move has been measured
  });
  let done = false;
  const unit = artPx(ghost);
  const stop = () => { watch.disconnect(); exits.delete(ghost); watches.delete(stop); };
  const exit = (hurried = false) => {
    if (done) return;
    done = true;
    stop();
    // The last card of the dungeon needn't burn behind the end screen.
    if (lastGame?.status === "won" && (hurried || performance.now() >= endShownAt)) { ghost.style.visibility = "hidden"; return; }
    // The game removes its own copy when it likes (at once on a tap, or as a fast room-ending fight
    // ends), so the fire runs on a clean copy of it on the effects layer, which no tap can hit,
    // and the game's copy is hidden. If the game cleared it for another reason, the card bursts into bones.
    // A fast fight's copy the game has just dropped still shows its last frame, so it stands in.
    const copy = ghost.isConnected || quick ? cleanCopy(ghost) : null;
    const c = centre(rect);
    if (copy && quick) {
      // A new card already lies here: the pile goes in one cut, or its body would mix with the old one's, and only the
      // soul is left, on its way up and out over the card's top edge.
      copy.classList.add("fx-fell");
      removeAfter(copy, hurried ? CUT_MS : 10);
      later(hurried ? CUT_MS : 10, () => freeSoul(c.x, rect.top + rect.height * 0.2, e.rank));
      return;
    }
    if (copy) {
      if (hurried) copy.classList.add("fx-fell");
      if (ghost.isConnected) ghost.style.visibility = "hidden";
      // Hurried, it is still white from your strike: one more frame of that, or nobody would see it hit.
      crumble(copy, rect, suit, hurried ? { delay: CUT_MS, steps: 4, unit } : { unit });
      lastGlint(rect, suit);
      removeAfter(copy, (hurried ? 4 * 30 + CUT_MS : 8 * 30) + 30);
    } else {
      chips({ x: c.x, y: rect.top + rect.height * 0.55 }, Math.min(e.rank, 9), unit);
      spray.add(burst({ ...at(c.x, rect.top + rect.height * 0.55, unit), n: 18, ramp: GLOWS.bone, speed: [50, 150], fall: 240 }));
    }
    later(hurried ? CUT_MS * 2 : 0, () => freeSoul(c.x, rect.top + rect.height * 0.42, e.rank));   // not under the strike
  };
  const watch = new MutationObserver(() => safe(() => { if (!ghost.isConnected || ghost.classList.contains("leaving")) exit(false); }));
  watch.observe(ghost, { attributes: true, attributeFilter: ["class"] });
  watch.observe(document.body, { childList: true });
  exits.set(ghost, exit);
  watches.add(stop);
  setTimeout(stop, 8000);                            // not a fx timer: a tap must not keep it alive
}

// With motion off, a still outline round the weapon says that something happened to it.
function outline(r) {
  if (!r) return;
  const el = add("", r.left, r.top, "fx-burst");
  Object.assign(el.style, { left: `${snap(r.left) - P}px`, top: `${snap(r.top) - P}px`, width: `${snap(r.width) + P * 2}px`, height: `${snap(r.height) + P * 2}px`, borderColor: C.white });
  removeAfter(el, 160);
}

// The new weapon leaps off its card white-hot and spins through the air to the socket, drawn smaller with every turn, with
// two shapes of itself in the air behind it; its card dissolves meanwhile. It lands with a clank: the socket gives, sparks
// fly, light runs up the blade, and the weapon that lay there is knocked out and falls off the dock.
const EQUIP_LAND_MS = EQUIP_FRAMES * EQUIP_FRAME_MS;
const iconEl = () => socketEl()?.querySelector(".weapon-icon") ?? null;
const hideBlade = { backgroundPosition: "-999px 0px" };          // the wall behind it stays
const FLASH = [0, 1, 2, 3, 4, 5, 6, 7], AWAY = [8, 9, 10, 11, 12, 13], TUMBLE = 14;   // the columns of blade.png
// The blade in the socket, drawn over its icon from that sheet: only the blade ever lights up, never the wall behind it.
function bladeEl(rank, cls = "") {
  const icon = iconEl(), r = rectOf(icon), [size, cols, rows] = ITEMS.blade;
  if (!r || !rank) return null;
  const el = sheetEl(ITEM_URLS.blade, size, cols, rows, centre(r), cls);
  Object.assign(el.style, { left: `${r.left + r.width / 2 - size * P / 2}px`, top: `${r.top + r.height / 2 - size * P / 2}px` });
  return el;
}
const bladeAt = (rank, k) => cellAt(ITEMS.blade[0], k, ICON_RANKS.indexOf(rank));     // every weapon has a row
function flashBlade(rank, list, ms = 32) {
  const el = bladeEl(rank);
  if (!el) return null;
  frames(el, list.map((k) => bladeAt(rank, k)), ms);
  removeAfter(el, list.length * ms);
  return el;
}
// The socket is knocked aside, and what lies over it goes with it. Measured first, moved after.
function jolt(els, path, ms = 30) {
  els.filter(Boolean).forEach((el) => {
    const a = frames(el, path.map(([x, y]) => ({ transform: x || y ? `translate(${x * P}px,${y * P}px)` : "none" })), ms, { fill: "none" });
    if (a) { shakes.add(a); a.addEventListener?.("finish", () => shakes.delete(a)); }
  });
}

function equip(weapon, saved, old) {
  const icon = iconEl();
  if (!icon || !saved) return;
  if (reducedMotion()) { outline(rectOf(socketEl())); return; }
  const g = ghostCard(saved), art = g?.querySelector(".weapon-art");
  const from = centre(rectOf(art) ?? saved.rect), to = centre(rectOf(icon));
  if (art) art.style.visibility = "hidden";
  if (g) {
    crumble(g, saved.rect, "steel", { delay: EQUIP_FRAME_MS * 2, steps: 5, frameMs: 28, unit: artPx(g) });
    removeAfter(g, EQUIP_FRAME_MS * 2 + 6 * 28);
  }
  frames(icon, [hideBlade], EQUIP_LAND_MS, { fill: "none", stale: true });
  const rest = old ? bladeEl(old.rank, "fx-old-weapon fx-stale") : null;      // it lies there until it is hit
  if (rest) frames(rest, [bladeAt(old.rank, TUMBLE)], EQUIP_LAND_MS);
  const flying = [rest];
  for (const back of [1, 0.5, 0]) {
    const path = flightPath(from, to, back), el = sheetEl(SPINS[weapon.rank], SPIN, EQUIP_FRAMES, 3, from, "fx-flyer fx-stale");
    flying.push(el);
    frames(el, path.map(({ x, y }, k) => ({ visibility: back && k < 2 ? "hidden" : "visible", transform: `translate(${snap(x - from.x)}px,${snap(y - from.y)}px)`,
      ...cellAt(SPIN, back ? Math.max(0, k - 1) : k, back * 2) })), EQUIP_FRAME_MS);
    if (back) continue;
    const ramp = hasRunes(weapon.rank) ? GLOWS.rune : GLOWS.steel;                            // it sheds light as it goes
    path.slice(1).forEach(({ x, y }, k) => later((k + 1) * EQUIP_FRAME_MS, () => { if (el.isConnected) spray.add(wisp({ ...at(x, y), n: 6, ramp })); }));
  }
  beat(EQUIP_LAND_MS, () => {
    flying.forEach((el) => el?.remove());
    if (lastGame?.weapon?.id === weapon.id) landed(weapon.rank, old?.rank);
  });
}
function landed(rank, old) {
  const slot = socketEl(), icon = iconEl();
  if (!icon) return;
  const c = centre(rectOf(icon)), dock = rectOf(slot.closest(".hud, .panel") ?? slot), heavy = { dagger: 1, greatsword: 3 }[weaponKind(rank)] ?? 2;
  playSheet("clank", c, { ms: 34 });
  const foot = (dock.bottom - P * 4) / P;
  spray.add(clang({ x: c.x / P, y: c.y / P, n: 12 + heavy * 9, ramps: hasRunes(rank) ? [GLOWS.rune, GLOWS.steel] : [GLOWS.gold, GLOWS.steel], floor: foot, speed: [70, 170 + heavy * 25] }));
  const blade = flashBlade(rank, FLASH);
  slot.querySelectorAll(".index").forEach((p) => hitFlash(p, { color: "white", blinks: 1 }));
  jolt([slot, blade], [[0, heavy], [0, heavy], [0, -1], [0, 0]]);
  if (!old) return;
  // Up, over and down onto the dock's edge, once more into the air, and off the screen.
  const floor = (dock.bottom - c.y) / P - 8;
  const path = [[3, -9], [8, -19], [13, -25], [18, -27], [23, -24], [27, -14], [31, 2], [35, floor], [39, floor - 9], [43, floor - 13], [47, floor - 9], [51, floor + 5], [54, floor + 24], [57, floor + 48]];
  const el = sheetEl(ITEM_URLS.blade, ...ITEMS.blade, c, "fx-old-weapon");
  frames(el, path.map(([x, y], k) => ({ transform: `translate(${snap(x * P)}px,${snap(y * P)}px)`, ...bladeAt(old, TUMBLE + (k + 1) % 8) })), 32);
  removeAfter(el, path.length * 32);
  later(7 * 32, () => spray.add(clang({ x: c.x / P + 35, y: c.y / P + floor + 6, n: 9, speed: [30, 100], floor: foot })));
}

// The weapon took the whole blow. A gilded shield flashes up where it is turned, as if on a coat of arms, and in the socket
// two blades' light crosses in a hard ring; the blade rings white twice, and the blow drives it back a little.
function block(cardId) {
  const slot = socketEl(), icon = iconEl();
  if (!icon) return;
  if (reducedMotion()) { outline(rectOf(slot)); return; }
  const card = spots.get(cardId)?.rect;
  if (card) {
    const c = centre(card);
    playSheet("ward", { x: c.x, y: c.y - P * 4 }, { list: [0, 1, 1, 2, 2, 3, 3, 4, 5], ms: 28 });
    later(28 * 5, () => spray.add(ward(at(c.x, c.y - P * 4))));                                // as it starts to break up
  }
  const s = centre(rectOf(icon));
  playSheet("clank", s, { row: 1, ms: 36 });
  spray.add(clang({ x: s.x / P, y: s.y / P, n: 16, ramps: [GLOWS.steel], floor: (rectOf(slot).bottom + P * 10) / P, speed: [60, 170] }));
  const blade = flashBlade(lastGame.weapon.rank, [0, 1, 0, 1, 6, 7], 36);
  jolt([slot, blade], [[-2, 1], [-2, 1], [1, 0], [0, 0]]);
}

// Each kill leaves a notch on the socket's rim and wears the blade a little, only for show: a nick in its edge, more after
// the third and the fifth, and when it can strike nothing more the light goes out of it. The count moves on at once, but
// the mark is cut when the blade strikes (a tap brings that on).
function countKill(id) {
  if (wear.weaponId !== id) { wear.weaponId = id; wear.kills = 0; }
  wear.kills += 1;
}

const spent = () => !!lastGame?.weapon && strikeLimit(lastGame) < 2;
// after: the weapon has just rung with a block, so its notch is cut a moment later.
function weaponKillFlash(after = 0) {
  wear.spent = spent();
  applyWear(!reducedMotion());
  if (reducedMotion()) return;
  later(after, () => {
    const icon = iconEl(), mark = socketEl()?.querySelector(".fx-wear .new");
    // A blow that also hurt is shaking the screen, this layer with it: measure from the layer, or it counts twice.
    const by = rectOf(getLayer());
    if (mark) { const m = centre(rectOf(mark)); flipbook(SPRITES.spark, m.x - by.left, m.y - by.top - P, 36); }
    if (!icon) return;
    const r = rectOf(icon), x = r.left - by.left + 11 * P, y = r.top - by.top + 6 * P;     // about where the nicks are
    flipbook(SPRITES.crack, x, y, 44);
    spray.add(clang({ x: x / P, y: y / P, n: 7, ramps: [GLOWS.steel], speed: [30, 90] }));
  });
  if (spent()) later(after + 120, () => { if (spent()) slideBlade(true); });
}

// Put away, the blade slides into the dark with the light running down it, and clicks home; drawn, it comes back out and
// catches the light at its tip.
function slideBlade(away) {
  const icon = iconEl(), rank = lastGame?.weapon?.rank, el = icon && !reducedMotion() ? bladeEl(rank, "fx-stale") : null;
  if (!el) return;
  const list = away ? AWAY : [...AWAY.slice(0, 5).reverse(), 6, 7], ms = 28;
  frames(icon, [hideBlade], list.length * ms, { fill: "none", stale: true });
  frames(el, list.map((k) => bladeAt(rank, k)), ms);
  removeAfter(el, list.length * ms);
}

const GOLD = { hi: "#f6e3a4", lit: "#cba352" };                 // the frames' own (tools/cards/STYLE.md)
function applyWear(fresh = false) {
  const host = socketEl();
  if (!host) return;
  host.querySelector(":scope > .fx-wear")?.remove();
  if (!wear.weaponId || host.classList.contains("empty")) { wear.away = false; return; }
  // Drawn or put away since the last look, and still the same weapon.
  const away = host.classList.contains("sheathed");
  if (wear.awayOf === wear.weaponId && away !== wear.away) slideBlade(away);
  wear.away = away; wear.awayOf = wear.weaponId;
  if (!away) host.querySelector(".weapon-icon")?.style.setProperty("--wi-y", wear.spent ? ICON_ROWS.spent : ICON_ROWS.worn[wearLevel(wear.kills)]);
  const marks = tallyMarks(wear.kills);
  if (!marks.length) return;
  // Strokes cut into the socket's lower rim, in art pixels: bone where the light falls in, gold at the foot, ink beside them.
  const look = getComputedStyle(host), edge = (side) => Math.round(parseFloat(look[`border${side}Width`]) || 0);
  const w = Math.round(host.offsetWidth / P), h = Math.round(host.offsetHeight / P), x0 = 5, y0 = h - 6;
  const px = (x, y, fill, tall = 1) => `<rect x="${x}" y="${y}" width="1" height="${tall}" fill="${fill}"/>`;
  const strokes = marks.map(({ x, across }, i) => {
    const hot = fresh && i === marks.length - 1, tone = (c) => hot ? C.white : c;
    const line = across
      ? Array.from({ length: 12 }, (_, k) => px(x0 + x + k, y0 + 3 - Math.floor(k / 4), tone(k > 7 ? GOLD.hi : GOLD.lit))).join("")
      : px(x0 + x + 1, y0, C.ink, 5) + px(x0 + x, y0, tone(C.ivory)) + px(x0 + x, y0 + 1, tone(C.bone), 3) + px(x0 + x, y0 + 4, tone(GOLD.hi));
    return `<g${i === marks.length - 1 ? ' class="new"' : ""}>${line}</g>`;
  }).join("");
  const el = document.createElement("span");
  el.className = "fx-wear";
  el.setAttribute("aria-hidden", "true");
  Object.assign(el.style, { left: `${-edge("Left")}px`, top: `${-edge("Top")}px` });
  el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="${w * P}" height="${h * P}" shape-rendering="crispEdges">${strokes}</svg>`;
  host.appendChild(el);
  if (fresh) later(170, () => { if (el.isConnected) applyWear(false); });
}

// A card in the hand: it can be seen from every side as it turns. No side is ever squeezed. A card half turned away is a
// narrower card (its frame and alcove are made of parts, so they fit any width) with an emblem drawn narrow, and edge on
// it is a bar of lit gold. All sides lie in one box, hidden, and a turn shows them one at a time.
const FACES = ["front", "slant"];                                           // one element, wide and narrow
function inHand(r, card) {
  const box = add("", r.left, r.top, "fx-hand fx-stale");
  const width = Math.round(r.width), half = leanWidth(width);
  place(box, { left: r.left, top: r.top, width, height: Math.round(r.height) });
  const centred = (w) => ({ left: `${(width - w) / 2}px`, width: `${w}px` });
  const side = (cls, w = width) => {
    const el = Object.assign(document.createElement("div"), { className: cls });
    if (w !== width) Object.assign(el.style, centred(w));
    return box.appendChild(el);
  };
  return { box, face: box.appendChild(cardCopy(card)), full: centred(width), narrow: centred(half),
    sides: { trail: side("fx-trail"), back: side("fx-back"), lean: side("fx-back lean", half), edge: side("fx-edge", 7 * P) } };
}

// steps: [side, x, y, trail] for each frame: which side shows, how far from its seat, and whether it streaks.
function turn({ box, face, full, narrow, sides }, steps, frameMs, opts) {
  const seen = (yes) => ({ visibility: yes ? "visible" : "hidden" });
  frames(box, steps.map(([, x, y]) => ({ transform: `translate(${snap(x)}px,${snap(y)}px)` })), frameMs, opts);
  frames(face, [...steps.map(([side]) => ({ ...seen(FACES.includes(side)), ...(side === "front" ? full : narrow) })), { ...seen(false), ...narrow }], frameMs, opts);
  Object.entries(sides).forEach(([name, el]) =>
    frames(el, [...steps.map(([side, , , trail]) => seen(side === name || (trail && name === "trail"))), seen(false)], frameMs, opts));
}

// One of the sheets for the cards, played once: its class (fx.css), the width of a frame in CSS px, and how many.
const DUST_SHEET = ["fx-dust", 52, 4], FLARE_SHEET = ["fx-flare", 90, 6], STAR_SHEET = ["fx-twinkle", 22, 5];
function play([cls, w, n], x, y, frameMs, more = "") {
  const el = add("", x, y, cls + more);
  frames(el, Array.from({ length: n }, (_, k) => ({ backgroundPositionX: `${-w * k}px` })), frameMs);
  removeAfter(el, n * frameMs);
  return el;
}

// Dust thrown out at both feet of a card that has just come down, or behind one that bolts.
function kickDust(r, { left = true, right = true, hard = 1 } = {}) {
  if (left) play(DUST_SHEET, r.left - P * 19, r.bottom - P * 12, 40);
  if (right) play(DUST_SHEET, r.right - P * 7, r.bottom - P * 12, 40, " right");
  spray.add(grit({ left: r.left / P, right: r.right / P, y: r.bottom / P, sides: [left && -1, right && 1].filter(Boolean), n: left && right ? 12 : 6, hard }));
}

// Light slides over a face as it opens.
function sheen(r, delay) {
  const el = add("", r.left, r.top, "fx-sheen fx-stale");
  place(el, { left: r.left, top: r.top, width: Math.round(r.width), height: Math.round(r.height) });
  const from = -P * 89, way = r.width - from - P * 20, n = 5;
  frames(el, Array.from({ length: n }, (_, k) => ({ visibility: "visible", backgroundPositionX: `${snap(from + way * (k + 1) / (n + 1))}px` })), 30, { delay });
  removeAfter(el, delay + n * 30);
}

// New cards are dealt one after another, clack, clack, clack: each falls face down from the deck behind the top bar in
// two streaked frames, lands a step too low in a puff of dust, and is turned over past its bright edge while light slides
// across it. One card is down and readable after 180 ms, a whole room after 315. The real card lies there at its full
// size from the start, only unseen, so a tap turns the room up at once (stale) and finds it.
// under: the seat over which a fight at speed is still playing. The new card just lies there beneath it, and the others
// drop in from close by, or their backs would fly across the blow.
const DEAL_MS = 30, DEAL_LAND = 2 * DEAL_MS, DEAL_GAP_MS = 45, FLEE_DEAL_MS = 165;
const isAce = (id) => id.endsWith("-14");
const faceDown = new Map();                // cards still on their backs -> when they will have been turned over
function deal(ids, under = null, after = 0) {
  faceDown.clear();
  if (reducedMotion()) return;
  const deck = window.innerWidth / 2, t0 = performance.now();
  const seats = ids.map((id) => ({ id, el: cardEl(id), r: rectOf(cardEl(id)) })).filter(({ el }) => el);   // all read before anything is drawn
  const left = [...getLayer().querySelectorAll(":scope > .fx-ghost")].map((g) => ({ g, at: rectOf(g) }));
  let nth = 0;
  seats.forEach(({ id, el, r }) => {
    const ace = isAce(id);
    if (under && overlap(under, r)) { if (ace) { keep("tyrant", QUICK_FIGHT_MS); later(QUICK_FIGHT_MS, () => aceFlare(id, r)); } return; }
    let delay = after + nth++ * DEAL_GAP_MS;
    left.filter(({ at }) => overlap(at, r)).forEach(({ g }) => {
      // What is left of the last card goes as the new one comes down on it. One your tap has just struck down is seen
      // white for a moment first, and this card waits for it.
      if (g.classList.contains("fx-fell")) delay += CUT_MS;
      g.classList.add("fx-stale");
      removeAfter(g, delay + DEAL_MS);
    });
    const dx = under ? 0 : (deck - r.left - r.width / 2) * 0.7, dy = under ? -P * 40 : -(r.top + r.height * 0.7);
    const heavy = ace ? [["back", 0, P * 4], ["back", 0, P * 3]] : [["back", 0, P * 2]];
    const steps = [["back", dx * 0.5, dy * 0.5, true], ["back", dx * 0.14, dy * 0.14, true], ...heavy,
      ["lean", 0, -P * 2], ["edge", 0, -P * 3], ["slant", 0, -P]];
    const up = steps.length * DEAL_MS, shown = t0 + delay + up;
    faceDown.set(id, shown);
    if (ace) keep("tyrant", delay + up);                                    // the flames don't tell before the card does
    const unseen = frames(el, [{ opacity: 0 }], delay + up + DEAL_GAP_MS, { fill: "none", stale: true });
    // Each card is taken up as the one before it lands, not all of them in the frame of the tap.
    later(Math.max(0, delay - DEAL_GAP_MS), () => {
      if (faceDown.get(id) !== shown) return;                               // a tap has turned the room up
      const wait = t0 + delay - performance.now();
      const hand = inHand(r, el);
      turn(hand, steps, DEAL_MS, { delay: wait, stale: true });
      removeAfter(hand.box, wait + up + DEAL_MS);
      sheen(r, wait + up);
      // Started together with its hand, so the one is gone as the other shows.
      frames(el, [...steps.map(() => ({ opacity: 0 })), { opacity: 1 }], DEAL_MS, { delay: wait, fill: "backwards", stale: true });
      unseen?.cancel();
    });
    later(delay + DEAL_LAND, () => {
      kickDust(r);
      if (!ace) return;
      shake(1);                                                             // an ace comes down hard, and the dust goes further
      later(DEAL_MS * 2, () => kickDust({ left: r.left - P * 12, right: r.right + P * 12, bottom: r.bottom }, { hard: 1.8 }));
      spray.add(rubble({ w: window.innerWidth / P, n: 16 }));
    });
    later(delay + up, () => {
      if (cardEl(id) !== el) return;                                        // a tap has already played it
      if (ace) aceFlare(id, r);
      // The figure comes down a beat after its card.
      frames(el.querySelector(".card-center"), [{ transform: `translateY(${-P * 2}px)` }, { transform: `translateY(${P}px)` }, { transform: "none" }], DEAL_MS, { fill: "none" });
    });
  });
}

// An ace is turned up: the flame on its crest leaps.
function aceFlare(id, r) {
  if (!cardEl(id)) return;
  play(FLARE_SHEET, r.left + r.width / 2 - P * 22.5, r.top - P * 48, 50);
  spray.add(shine({ x: (r.left + r.width / 2) / P - 8, y: r.top / P - 14, w: 16, h: 8, n: 30, ramp: GLOWS.soul, over: 0.25 }));
}

// A finger on a card that still lies face down turns the room up (skipFx), but must not play what it could not see.
let blind = false;
export const tapWasBlind = () => blind;
if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", (e) => {
    const id = e.target?.closest?.("[data-card]")?.dataset.card;
    blind = !!id && (faceDown.get(id) ?? 0) > performance.now();
    faceDown.clear();
  }, true);
  window.addEventListener("keydown", () => faceDown.clear(), true);
}

// Cards that stay in the room slide to their new place instead of jumping (fixed seats make this rare).
function slideSurvivors(prev, next, saved) {
  if (!prev || reducedMotion()) return;
  next.room.forEach((card) => {
    const before = saved.cards.get(card.id);
    const el = cardEl(card.id);
    if (!before || !el) return;
    const here = el.getBoundingClientRect();
    const dx = before.rect.left - here.left, dy = before.rect.top - here.top;
    if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
    // Fast at first, a step past its place, and back.
    const at = (f) => ({ transform: `translate(${snap(dx * f)}px, ${snap(dy * f)}px)` }), over = (d) => -Math.sign(snap(d)) * P;
    frames(el, [at(1), at(0.35), { transform: `translate(${over(dx)}px, ${over(dy)}px)` }, { transform: "none" }], DEAL_MS, { fill: "none", stale: true });
  });
}

// Fleeing: the room bolts. Every card starts at once, a step the wrong way; then, from the left, they turn their backs and
// are swept off past the left edge, streaking, with dust where they stood. The last is away as the first new card lands.
const FLEE_MS = 25, FLEE_GAP_MS = 18;
function flee(ids, saved) {
  const cards = ids.map((id) => saved.cards.get(id)).filter(Boolean);
  if (reducedMotion()) { cards.forEach((s) => { const g = ghostCard(s); if (g) removeAfter(g, 100); }); return; }
  [...cards].sort((a, b) => a.rect.left - b.rect.left || a.rect.top - b.rect.top).forEach((s, i) => {
    const r = s.rect, way = -(r.right + P * 10);
    const steps = [["front", P * 3, 0], ["slant", P * 4, -P * 2], ["edge", way * 0.03, -P * 3],
      ["lean", way * 0.16, -P * 2], ["back", way * 0.46, -P, true], ["back", way * 0.84, 0, true]];
    const delay = i * FLEE_GAP_MS;
    const hand = inHand(r, s.html);
    hand.box.classList.add("bolts");
    turn(hand, steps, FLEE_MS, { delay, fill: "both", stale: true });
    removeAfter(hand.box, delay + steps.length * FLEE_MS);
    later(delay + 2 * FLEE_MS, () => { kickDust(r, { left: false }); spray.add(gust({ x: (r.left + r.width / 2) / P, y: r.top / P, h: r.height / P })); });
  });
}

// A room is cleared: light runs from the crest of the card you carry on, down both sides of its frame, and meets in the
// jewel at its foot, and the count of rooms hops as it ticks over.
const RUN_STEPS = 9, RUN_MS = 34;
function roomClear(prev, game, saved) {
  if (reducedMotion() || lastGame !== game) return;
  const place0 = document.querySelector(".place");
  frames(place0, [[-3, C.white], [-2, "#f6e3a4"], [1, "#f6e3a4"], [0, "#f6e3a4"], [0, "#f6e3a4"]].map(([y, color]) => ({ transform: `translateY(${P * y}px)`, color })), 50, { fill: "none" });
  const carried = prev?.room.find((c) => game.room.some((d) => d.id === c.id));
  const r = carried && cardEl(carried.id) && saved.cards.get(carried.id)?.rect;   // it lies where it lay, and the page may be shaking now
  if (!r) return;
  const w = Math.round(r.width), h = Math.round(r.height), a = P * 2, mid = w / 2;
  const el = add(`<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges" fill="none" stroke-width="${P * 2}">${
    [`M${mid} ${a}H${w - a}V${h - a}H${mid}`, `M${mid} ${a}H${a}V${h - a}H${mid}`].map((d) => `<path d="${d}" stroke="#f6e3a4"/><path d="${d}" stroke="${C.white}"/>`).join("")}</svg>`, r.left, r.top, "fx-runner fx-stale");
  place(el, r);
  const long = w + h, per = long / RUN_STEPS;
  el.querySelectorAll("path").forEach((path, i) => {
    const tail = i % 2 ? per * 0.6 : per * 2;                             // a white head on a gold tail
    path.style.strokeDasharray = `${tail} ${long * 3}`;
    frames(path, Array.from({ length: RUN_STEPS + 1 }, (_, k) => ({ strokeDashoffset: `${tail - per * (k + 1)}` })), RUN_MS);
  });
  const star = (at, x, y) => later(Math.round(at / per) * RUN_MS, () => { if (!el.isConnected) return; play(STAR_SHEET, r.left + x - P * 5.5, r.top + y - P * 5.5, 40);
    spray.add(burst({ x: (r.left + x) / P, y: (r.top + y) / P, n: 9, ramp: GLOWS.gold, speed: [16, 64], fall: 90, life: [0.4, 0.9] })); });
  [mid, mid + h].forEach((at, i) => [P * 4, w - P * 4].forEach((x) => star(at, x, i ? h - P * 4 : P * 4)));   // the corner stones, as it passes
  star(long, mid, h - P * 3.5);
  removeAfter(el, (RUN_STEPS + 1) * RUN_MS);
}

// The finger lifts off a card: four gold brackets spring from its corners, whatever the tap then does.
let touched = null;
function bracket(r) {
  if (reducedMotion()) return;
  const el = add("<i></i><i></i><i></i><i></i>", r.left, r.top, "fx-bracket");
  const at = (d) => ({ left: `${r.left - d * P}px`, top: `${r.top - d * P}px`, width: `${r.width + d * P * 2}px`, height: `${r.height + d * P * 2}px` });
  Object.assign(el.style, at(1));
  [3, 5, 6].forEach((d, k) => later((k + 1) * 28, () => { Object.assign(el.style, at(d)); if (k) el.classList.add("cool"); }));
  removeAfter(el, 4 * 28);
  // and a few flecks of its gilding with them
  [[r.left, r.top], [r.right, r.top], [r.left, r.bottom], [r.right, r.bottom]].forEach(([x, y]) => spray.add(burst({ x: x / P, y: y / P, n: 4, ramp: GLOWS.gold, speed: [24, 70], life: [0.18, 0.4], fall: 120, star: 0 })));
}
if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", (e) => {
    const card = e.target?.closest?.("[data-card]:not(:disabled)");
    touched = card && !blind && e.button === 0 ? { card, r: card.getBoundingClientRect() } : null;
  }, true);
  window.addEventListener("pointerup", () => {
    const was = touched;
    touched = null;
    if (was?.card.isConnected) safe(() => bracket(was.r));
  }, true);
}

// Getting out alive. Chunky confetti in the gold of the cards and the lilac of the dark you leave is shot up from both
// lower corners of the castle's picture, tumbles over it and drifts down, and is gone before it reaches the words; a few
// embers follow it up. It lies over the dialog and takes no taps.
const CONFETTI = ["#f6e3a4", C.lilac, "#cba352", C.white, C.ember, "#f6e3a4", C.lavender];
const PAPER = ["inset(0 0 0 0)", `inset(0 0 ${P}px 0)`, "inset(0 0 0 0)", `inset(0 ${P}px 0 0)`];   // a square, seen flat and on edge
function celebrate() {
  if (reducedMotion()) return;
  const W = window.innerWidth, H = window.innerHeight, n = 24;
  const view = rectOf(document.querySelector(".end-scene")) ?? { left: W / 2 - 180, right: W / 2 + 180, bottom: H / 2 };
  for (let k = 0; k < 56; k++) {
    const right = k % 2, side = right ? 1 : -1, r = (i) => (hash(k + 1, i) % 100) / 100;
    const size = P * [4, 2, 3, 2, 3][k % 5];
    // thrown up and mostly outwards; the air soon takes the speed out of it, and it falls no faster than paper
    let x = right ? view.right - P * 4 : view.left + P * 2, y = view.bottom - P * 4;
    let vx = side * (r(1) * 14 - 10.5) * P, vy = -(12 + r(2) * 19) * P * Math.max(0.6, Math.min(1.2, view.bottom / 380));
    const el = add("", x, y, "fx-mote", getFront());
    Object.assign(el.style, { width: `${size}px`, height: `${size}px`, background: CONFETTI[k % CONFETTI.length] });
    const x0 = x, y0 = y, path = [];
    for (let j = 0; j < n; j++) {
      path.push({ transform: `translate(${snap(x - x0)}px,${snap(y - y0)}px)`, clipPath: PAPER[(j + k) % 4] });
      x += vx + (vy > 0 ? (((j >> 1) + k) % 2 ? P : -P) : 0); y += vy;
      vx *= 0.88; vy = Math.min(P * (3 + r(3) * 2), vy * 0.86 + P * 0.9);
    }
    frames(el, path, 50, { delay: (k >> 1) % 4 * 25, fill: "both" });
    removeAfter(el, n * 50 + 75);
  }
  // Rockets from behind the castle. They open in the dark over the picture, or, where there is no room above it, in its sky.
  const x0 = view.left / P, across = (view.right - view.left) / P, low = view.bottom / P - 6, room = (view.top ?? 0) / P, sky0 = room > 60 ? room : room + 50;
  [[0.28, 0.45, 0.15, [GLOWS.gold]], [0.76, 0.62, 0.55, [GLOWS.rune, GLOWS.soul]], [0.5, 0.35, 1, [GLOWS.spark, GLOWS.gold]], [0.16, 0.65, 1.5, [GLOWS.steel, GLOWS.soul]], [0.84, 0.4, 1.9, [GLOWS.potion, GLOWS.gold]], [0.5, 0.5, 2.6, [GLOWS.gold, GLOWS.rune, GLOWS.spark]]]
    .forEach(([x, down, wait, ramps], i) => later(wait * 1000, () => sky.add(rocket({ x: x0 + across * x, y: low, top: sky0 * down, ramps, n: i === 5 ? 110 : 60, wide: i === 5 ? 1.5 : 1 }))));
  for (let k = 0; k < 14; k++) {
    const x = ((k * 37) % 100) / 100 * W, steps = 12 + (k * 7) % 8;
    later(300 + (k * 53) % 700, () => {
      const el = add("", x, H * (0.6 + ((k * 13) % 40) / 100), "fx-mote", getFront());
      Object.assign(el.style, { width: `${k % 4 ? P : P * 2}px`, height: `${k % 4 ? P : P * 2}px`, background: CONFETTI[(k * 3) % CONFETTI.length] });
      frames(el, Array.from({ length: steps }, (_, j) => ({ transform: `translate(${(j % 4 < 2 ? 1 : -1) * (k % 2 ? P : 0)}px,${-P * (3 + k % 3) * j}px)` })), 70);
      removeAfter(el, steps * 70);
    });
  }
}

// You have burned out: ash sinks over the end screen, rocking from side to side, broad flakes near and dust behind, and a
// few that still glow and go out on the way.
function ashfall() {
  if (reducedMotion()) return;
  const W = window.innerWidth, H = window.innerHeight;
  // The last of the fire goes up as the ash comes down.
  sky.add(embers(Array.from({ length: 24 }, (_, k) => [(k / 23) * W / P, H / P - 2]), { n: 46, ramp: GLOWS.blood }).map((q, k) => ({ ...q, vy: q.vy * 1.8, life: q.life * 1.6, wait: (k % 23) * 0.07 })));
  for (let k = 0; k < 34; k++) {
    later((k * 97) % 1100, () => {
      const near = k % 3 === 0, glows = k % 5 === 1, el = add("", (((k * 37) % 100) / 100) * W, -P * 4 + (k % 3 === 2 ? 0 : (((k * 29) % 60) / 100) * H), "fx-mote", getFront());
      Object.assign(el.style, { width: `${P * (near ? 3 : 1 + (k % 2))}px`, height: `${P * (near ? 2 : 1)}px` });
      const n = 26 + (hash(k, 3) % 12), fall = near ? 7 : 4, wide = near ? 4 : 2;
      frames(el, Array.from({ length: n }, (_, j) => {
        const rock = [0, 1, 2, 2, 1, 0, -1, -1][(j + k) % 8];
        return { transform: `translate(${rock * wide * P}px,${(j * fall + (rock === 2 || rock === -1 ? -1 : 0)) * P}px)`,
          background: glows && j < n / 3 ? C.ember : glows && j < n / 2 ? C.crimson : near ? (j % 8 < 4 ? C.dust : C.ash) : C.ash, visibility: n - j < 6 && j % 2 ? "hidden" : "visible" };
      }), 80);
      removeAfter(el, n * 80);
    });
  }
}

// The end screen waits for the last blow, and the lesson's for its last fight, then takes the focus; a tap
// shows it at once. main.js asks when it came into view, so a tap or key meant for the game never answers it.
const AFTER_LOSS_MS = 420, AFTER_WIN_MS = 640;   // the blow that fells you is seen out; so is the last skeleton's fall
const QUICK_FIGHT_MS = 320 + 150;   // a fight over a new card (fight.js), and its card's crumble
const SHOWN_MS = 20;                // it is drawn a frame after its time has come
export const endScreenShownAt = () => endShownAt;
function holdEndScreen(ms) {
  endShownAt = performance.now() + ms;
  document.documentElement.style.setProperty("--fx-end-delay", `${Math.round(ms)}ms`);
  later(ms + SHOWN_MS, focusEndScreen);   // once it is visible, so it can take the focus
}
function focusEndScreen() {
  if (document.activeElement?.closest?.(".end-modal")) return;
  (document.querySelector("#play-again") ?? document.querySelector(".end-modal button"))?.focus({ preventScroll: true });
}

// ---------- what a card gives off while it lies there ----------
// The flame of an ace, the runes on a blade, the great potion (particles.js: auraOf). Nothing while a dialog or the opening screen is over the table.
const AURA_MS = 85;
let auras = [], auraTimer = null;
function haunt(room) {
  auras = room.map((card) => ({ id: card.id, due: 0, ...auraOf(card) })).filter((a) => a.make);
  if (auraTimer) clearInterval(auraTimer);
  auraTimer = auras.length && !reducedMotion() ? setInterval(() => safe(breathe), AURA_MS) : null;
}
function breathe() {
  if (document.hidden || document.querySelector("#app .overlay, #title")) return;
  const now = performance.now();
  for (const a of auras) {
    if ((a.due -= AURA_MS / 1000) > 0 || (faceDown.get(a.id) ?? 0) > now) continue;
    const r = rectOf(cardEl(a.id));
    a.due = a.every * (0.6 + Math.random() * 0.8);
    if (r) spray.add([a.make({ x: (r.left + r.width / 2) / P, top: r.top / P, mid: (r.top + r.height * 0.52) / P })], true);
  }
}

// ---------- the entry point ----------
// lessonOver: this move was the lesson's last, so its closing dialog is on the page.
export function playFx(game, saved = { cards: new Map() }, lessonOver = false) {
  const prev = lastGame;
  lastGame = game;
  try {
    if (game?.weapon?.id !== wear.weaponId) { wear.weaponId = game?.weapon?.id ?? null; wear.kills = game?.weaponKills.length ?? 0; }   // a kept run's blade has been used
    const effects = planEffects(prev, game);
    if (effects[0]?.type === "undo") wear.kills = game.weaponKills.length;
    if (!effects.some((e) => e.type === "weaponKill")) wear.spent = spent();
    applyWear();
    haunt(game?.status === "playing" ? game.room : []);
    if (prev === game) return [];
    run(effects, prev, game, saved, lessonOver);
    return effects;
  } catch (err) {
    console.error("fx", err);            // effects must never break the game
    return [];
  }
}

function run(effects, prev, game, saved, lessonOver) {
  if (!effects.length) return;
  spots = saved.cards;
  ground = rectOf(healthEl()?.closest(".hud, .panel"));
  if (effects[0].fresh || effects[0].type === "undo") { stopVibration(); clearAll(); }   // a new run, or a move that never was: the old one's effects stop
  else flushBeats();                // a move made with no tap or key (a screen reader's click) ends the last one's wait
  const max = game.maxHealth || 20;
  const motion = !reducedMotion();
  const has = (t) => effects.find((e) => e.type === t);
  const hit = has("hit"), defeated = has("defeat");
  // A fight that ends the room and leaves a new card in its place plays at speed (fight.js).
  const quick = motion && defeated && prev && game.status === "playing" && game.roomsCleared > prev.roomsCleared && game.room.length > 0;
  // The same shots as the skeleton's own (fight-view.js), so every effect and sound lands on its frame.
  const foe = defeated ?? (hit && has("lose") ? hit : null);
  const times = foe ? fightTimes(fightShots(foe.rank, [...(hit ? ["attack"] : []), ...(defeated ? [quick || game.status === "won" ? "death" : "death_short"] : [])], quick)) : null;
  const impact = hit && motion ? times.hit : 0;
  const blow = defeated && motion ? times.struck : 0;
  // Set before anything below reads the page, so the end screen is never drawn first.
  document.documentElement.classList.remove("fx-skipped");
  document.documentElement.style.removeProperty("--fx-end-delay");
  const endAt = !motion ? 0 : has("win") ? blow + AFTER_WIN_MS : has("lose") ? impact + AFTER_LOSS_MS : quick ? QUICK_FIGHT_MS : 0;
  if (has("win") || has("lose") || lessonOver) holdEndScreen(endAt);

  // One vibration for the whole move, started at the tap, with every beat on its frame: nothing waits on a timer, and
  // the next move simply replaces it.
  const strikeAt = motion ? blow : defeated?.attacked ? 140 : 0;
  feel(moveBeats(effects, { impact, blow: strikeAt, land: motion ? times?.land ?? 0 : strikeAt + 170, endAt,
    hearts: motion ? BOIL_MS + (HEART_FRAMES - 1) * HEART_FRAME_MS : 0, equipped: motion ? EQUIP_LAND_MS : 0, foe: hit && blowKind(hit.rank),
    mine: has("weaponKill") ? weaponKind(prev.weapon.rank) : "fist", taken: weaponKind(game.weapon?.rank),
    low: game.health <= LOW_HEALTH }));

  sounds(effects, { impact, quick, motion, endAt, prev, game, blow: strikeAt, land: motion ? times?.land ?? 0 : strikeAt + 170,
    hearts: motion ? BOIL_MS + (HEART_FRAMES - 1) * HEART_FRAME_MS : 0, equipped: motion ? EQUIP_LAND_MS : 0, dropped: motion ? EQUIP_LAND_MS + 7 * 32 : 60,
    dealt: (i) => DEAL_GAP_MS * i + (has("flee") ? FLEE_DEAL_MS : 0) + DEAL_LAND,
    foe: hit && blowKind(hit.rank), mine: has("weaponKill") ? weaponKind(prev.weapon.rank) : "fist", taken: weaponKind(game.weapon?.rank) });
  if (!has("flee")) slideSurvivors(prev, game, saved);
  // What the dock and the room's light say changes when it is seen to happen, not at the tap (hud-view.js, atmosphere.js).
  const dock = hit || defeated ? { health: impact, reach: blow, kill: blow, line: Math.max(impact, blow) } : {};
  if (hit) keep("health", impact);
  if (defeated?.rank === 14) keep("tyrant", blow);
  for (const e of effects) {
    switch (e.type) {
      case "hit": {
        const lost = game.status === "lost";
        const tyrant = e.rank === 14;
        doomHealth(e.from, e.to, max, impact);
        const struck = saved.cards.get(e.cardId)?.rect, wound = struck && centre(struck);
        beat(impact, () => {
          if (wound) spray.add(hurt({ ...at(wound.x, wound.y), amount: e.amount }));
          if (lost || tyrant || e.amount >= 8) spray.add(rubble({ w: window.innerWidth / P, n: lost || tyrant ? 34 : 18 }));
          floatNumber("-", e.amount, footOf(saved.cards.get(e.cardId)?.rect), quick);
          loseHealth(e.from, e.to, max);
          vignette(lost || tyrant || e.amount >= 8, blow ? blow - impact - 20 : 240, tyrant);
          shake(lost || tyrant ? 4 : e.amount >= 8 ? 3 : e.amount >= 4 ? 2 : 1, e.amount >= 6, tyrant, lost);
          if (lost) shatter(AFTER_LOSS_MS + 60);
          if (lost) screenFlash("blood", { opacity: 0.3 });
          else if (tyrant || e.amount >= 6) screenFlash("scarlet", { opacity: 0.22 });
        });
        break;
      }
      case "heal": {
        const card = saved.cards.get(e.cardId), rank = prev.room.find((c) => c.id === e.cardId).rank;
        const boxes = healthBoxes(0, max, max);          // read before anything is drawn, or the page is laid out again for each
        floatNumber("+", e.amount, footOf(card?.rect), game.roomsCleared > prev.roomsCleared);
        const hearts = heartMotes(dustOut(card, "potion", rank), rank, e.from, e.to, boxes.map(centre));
        gainHealth(e.from, e.to, max, hearts, boxes);
        if (hearts.length) { const first = pipFillsAt(hearts, e.from); swellHeart(first, rank >= 8); keep("health", first); dock.health = first; }
        break;
      }
      case "fizzle": {
        floatNumber("+", 0, footOf(saved.cards.get(e.cardId)?.rect), game.roomsCleared > prev.roomsCleared);
        dustOut(saved.cards.get(e.cardId), "ash", prev.room.find((c) => c.id === e.cardId).rank);
        const p = healthPoint(game.health, max);
        if (p) ringFlash(p, "lavender", { from: 2, to: 4, steps: 2, rays: false });
        break;
      }
      case "equip": equip(game.weapon, saved.cards.get(e.cardId), e.replaced ? prev.weapon : null); if (motion) dock.rank = dock.reach = dock.kill = EQUIP_LAND_MS; break;
      case "block": beat(blow, () => block(e.cardId)); break;
      case "weaponKill": countKill(e.weaponId); beat(blow, () => weaponKillFlash(has("block") ? 130 : 0)); break;
      case "defeat": defeat(e, saved, has("weaponKill") ? weaponKind(prev.weapon.rank) : null, blow, quick); break;
      case "flee": flee(e.ids, saved); break;
      case "undo": {
        const r = rectOf(cardEl(e.cardId));
        if (r) spray.add(gather({ x: (r.left + r.width / 2) / P, y: (r.top + r.height / 2) / P, w: r.width / P, h: r.height / P }));
        break;
      }
      case "deal": deal(e.ids, quick ? saved.cards.get(defeated.cardId)?.rect : null, has("flee") ? FLEE_DEAL_MS : 0); break;
      case "roomClear": later(blow + 60, () => roomClear(prev, game, saved)); break;
      case "win": {
        // As the last skull lands, or the last card has done its work.
        beat(motion ? times?.land ?? (has("equip") ? EQUIP_LAND_MS : BOIL_MS + (HEART_FRAMES - 1) * HEART_FRAME_MS) : 0, () => screenFlash("lilac", { opacity: 0.3, into: getFront() }));
        beat(endAt + SHOWN_MS, celebrate);      // with the end screen, as the light comes up on the castle
        break;
      }
      case "lose": {
        beat(endAt + SHOWN_MS, ashfall);
        break;
      }
    }
  }
  holdDock(dock, beat);
}

// ---------- the sounds of a move ----------
// src/sounds says which, how loud, and on which frame. Beats follow the picture (a tap plays them at once); cues only lead
// up to one, so a tap drops them. If there is no time left for all of a sound before its moment, its start is left out.
const across = (rect) => (rect && window.innerWidth ? (rect.left + rect.width / 2) / window.innerWidth : 0.5);
function sounds(effects, t) {
  const fallen = effects.find((e) => e.type === "defeat");
  const x = (id) => (id ? across(cardSpot(id)) : 0.5), hidden = (id) => Boolean(t.quick && fallen && overlap(cardSpot(id), cardSpot(fallen.cardId)));
  for (const { name, at = 0, lead = false, ...opts } of cuesOf(effects, { ...t, x, hidden })) {
    const hit = soundInfo(name).hit ?? 0, rate = opts.rate ?? 1, start = at - hit * 1000 / rate;
    const late = Math.min(hit, Math.max(0, soundLead() - start) * rate / 1000);
    if (late > 0.004) opts.skip = late;
    if (lead) cue(start - soundLead(), name, opts); else soundAt(Math.max(0, start), name, opts);
  }
}

// Forget the last state, as if the page had just loaded: when the player leaves a run that is over, and in the preview page and tests.
export function resetFx() {
  lastGame = null;
  wear.weaponId = null;
  wear.kills = 0;
  haunt([]);
  stopVibration();
  clearAll();
}
