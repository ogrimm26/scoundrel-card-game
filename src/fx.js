import { planEffects } from "./fx-plan.js";
import { textBitmap, bitmapSvg } from "./gothic.js";
import { fightShots, fightTimes, blowKind } from "./fight.js";
import { skipFights } from "./fight-view.js";
import { weaponKind } from "./weapon.js";
import { playSound, soundLead, stopSounds, prepareSounds } from "./sound.js";
import { screenFlash, hitFlash, ringFlash, findMonsterGhost, skipFlashes } from "./fx-flash.js";
import { hapticPattern, hitWithContact, withRoomCoda, vibrate, stopVibration } from "./haptics.js";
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
  heart: [".kk.kk.", "kwrkrrk", "krrrrrk", "krrrrrk", ".krrrk.", "..krk..", "...k..."],
  spark: [
    ["w"],
    [".i.", "iwi", ".i."],
    ["..i..", "..l..", "ilwli", "..l..", "..i.."],
    ["..l..", ".....", "l...l", ".....", "..l.."],
    ["l...l", ".....", ".....", ".....", "l...l"]
  ],
  arc: [
    ["...iiiii...", ".ii.....ii.", "i.........i"],
    ["...lllll...", ".ll.....ll.", "l.........l"],
    ["...p.p.p...", ".p.......p.", "..........."]
  ],
  // A crack across the blade: bone with an ink edge, then fading to dust.
  crack: [
    ["kb.......", ".kb......", "..kbb....", "....kb...", ".....kbb.", "...kb....", "....kbb..", "......kb.", ".......kb"],
    ["u........", ".u.......", "..uu.....", "....u....", ".....uu..", "...u.....", "....uu...", "......u..", ".......u."]
  ],
  puff: [puffFrame(0), puffFrame(1), puffFrame(2)],
  // A small soul with two ink eyes and a wavy tail rises from a beaten skeleton.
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

// The big flashes: three frames of 96x96 art pixels, over a card's frame. Your own strike on a skeleton by what you
// hold, a potion bursting, and a new weapon catching the light.
const popSheet = (name) => new URL(`./assets/fx/${name}.png`, import.meta.url).href;
const POPS = Object.fromEntries(["cut_fist", "cut_dagger", "cut_sword", "cut_spear", "cut_greatsword", "splash", "gleam"].map((name) => [name, popSheet(name)]));
const CUT_MS = 40;

// ---------- the layer, timers and skipping ----------
let layer = null;
const timers = new Set();                 // plain timers: they run even if the player taps
const beats = new Map();                  // timer -> step waiting for a moment; a tap plays it at once
const cues = new Set();                   // sounds that lead up to a moment; a tap drops them, since the moment comes at once
const shakes = new Set();                 // the running screen shakes, stopped before anything is measured
const stale = new Set();                  // animations that would show an old state; a tap finishes them
const exits = new Map();                  // live monster copies -> their exit (a tap hurries it)
const watches = new Set();                // the observers watching those copies, to stop on a new run
let lastGame = null;
let front = null;                         // the layer over an open dialog (see getFront)
let endShownAt = 0;                       // when the last end screen came, or will come, into view
let pendingThud = null;                   // a hit's thud still to come in the running pattern
const wear = { weaponId: null, kills: 0 };

const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const snap = (v) => Math.round(v / P) * P;

// Before the first move: the strike sheets are fetched and unpacked, and the sounds are made while nothing else happens.
export function warmFx() {
  prepareSounds();
  if (typeof Image !== "undefined") [...Object.values(POPS), new URL("./assets/ui/end_scene.png", import.meta.url).href].forEach((src) => { const im = new Image(); im.src = src; im.decode?.()?.catch?.(() => {}); });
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

// Effects must never break the game, so every delayed step is guarded too.
function safe(fn) { try { fn(); } catch (err) { console.error("fx", err); } }

function later(ms, fn) {
  if (!ms) { safe(fn); return null; }
  const t = setTimeout(() => { timers.delete(t); safe(fn); }, ms);
  timers.add(t);
  return t;
}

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
    later(i * APART_MS, () => playSound(name, name === "bones" ? { ...opts, gain: 0.45 } : opts));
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
  if (pendingThud && performance.now() < pendingThud.at) vibrate([pendingThud.ms]);   // the blow's buzz, now
  pendingThud = null;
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

// Everything of the old run stops at once (a new run, or a reset): nothing waits, nothing is left.
function clearAll() {
  pendingThud = null;
  beats.forEach((_, t) => clearTimeout(t));
  beats.clear();
  dropCues();
  heard.forEach((_, t) => clearTimeout(t));
  heard.clear();
  stopSounds();
  timers.forEach(clearTimeout);
  timers.clear();
  stale.forEach((a) => { try { a.finish(); } catch { a.cancel(); } });
  stale.clear();
  [...watches].forEach((stop) => stop());
  exits.clear();
  skipFlashes();
  layer?.replaceChildren();
  front?.replaceChildren();
  endShownAt = Math.min(endShownAt, performance.now());
  if (typeof document !== "undefined") document.documentElement.style.removeProperty("--fx-end-delay");
}

// ---------- reading the page ----------
const rectOf = (el) => (el ? el.getBoundingClientRect() : null);
const healthEl = () => document.querySelector("[data-fx-health]") || document.querySelector(".health-track");
const healthTextEl = () => document.querySelector("[data-fx-health-text]") || document.querySelector("[data-fx-health] .hp-num") || document.querySelector(".gothic-health");
const pipEls = () => [...document.querySelectorAll("[data-fx-health] .pip")];
const socketEl = () => document.querySelector("[data-fx-weapon]") || document.querySelector(".weapon-slot");
// The weapon itself inside the socket (its icon and rank), never the socket's frame.
const weaponParts = () => {
  const s = socketEl();
  if (!s) return [];
  const parts = [...s.querySelectorAll(".px-icon:not(.ghost), .index, .weapon-icon:not(.ghost)")];
  if (parts.length) return parts;
  const mini = s.querySelector(".mini-card");
  return mini ? [mini] : [];
};
const shellEl = () => document.querySelector(".game-shell") || document.querySelector("#app");
const centre = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
// Where a card is, or was before this move.
let spots = new Map();
const cardSpot = (id) => rectOf(cardEl(id)) ?? spots.get(id)?.rect;
const cardEl = (id) => document.querySelector(`[data-card="${CSS.escape(id)}"]`);
const overlap = (a, b) => a && b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const unionRect = (els) => {
  const rs = els.map(rectOf).filter(Boolean);
  if (!rs.length) return null;
  const left = Math.min(...rs.map((r) => r.left)), top = Math.min(...rs.map((r) => r.top));
  const right = Math.max(...rs.map((r) => r.right)), bottom = Math.max(...rs.map((r) => r.bottom));
  return { left, top, right, bottom, width: right - left, height: bottom - top };
};

// Called just before the page is redrawn: where every card and the weapon socket are now.
export function captureFx() {
  steady();
  const cards = new Map();
  try {
    if (typeof document === "undefined") return { cards };
    document.querySelectorAll("[data-card]").forEach((el) => {
      cards.set(el.dataset.card, { rect: el.getBoundingClientRect(), html: el.outerHTML });
    });
    const slot = socketEl();
    const parts = weaponParts();
    return { cards, socket: slot ? { rect: slot.getBoundingClientRect(), html: parts.map((p) => p.outerHTML).join(""),
      partsRect: unionRect(parts), filled: parts.length > 0 && !slot.classList.contains("empty") } : null };
  } catch (err) {
    console.error("fx", err);
    return { cards };
  }
}

function ghostCard(saved) {
  if (!saved) return null;
  const t = document.createElement("template");
  t.innerHTML = saved.html.trim();
  const g = t.content.firstElementChild;
  if (!g) return null;
  g.removeAttribute("data-card");
  g.removeAttribute("disabled");
  g.classList.remove("selected", "pressed");
  g.classList.add("fx-ghost");
  g.tabIndex = -1;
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
// top tears away. Strength grows with the damage (1-3 art px), and a big hit holds its first jolt for
// an extra frame (a short hit-stop).
// sweep: the tyrant's blade drags the whole screen along with it, dead level.
function shake(strength = 1, stop = false, sweep = false) {
  if (reducedMotion()) return;
  const s = P * strength;
  const path = sweep ? [[-s, 0], [-s, 0], [-s, 0], [s - P, 0], [-P * 2, 0], [P, 0], [0, 0]]
    : [[s, 0], ...(stop ? [[s, 0]] : []), [-s, P], [P, -P], [0, 0]];
  const kf = path.map(([x, y]) => ({ transform: x || y ? `translate(${x}px,${y}px)` : "none" }));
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

// It is gone before your own strike lands (ms), so red never lies over what you do. blade: the tyrant's sword goes
// past the card to the screen's edge, so for its first moment the frame is only the rim, not the dither over the point.
function vignette(heavy = false, ms = 240, blade = false) {
  if (reducedMotion()) return;
  const last = Math.max(60, Math.min(heavy ? 240 : 120, ms));
  const el = add("", 0, 0, `fx-vignette fx-stale${heavy ? " heavy" : ""}${blade ? " rim" : ""}`);
  if (blade) later(Math.min(80, last / 2), () => el.classList.remove("rim"));
  removeAfter(el, last);
}

// A gothic number over the health ("-5" crimson, "+4" ember, "+0" ash). It lands with
// the blow, white, and bounces into its colour; from 8 damage up it is half as big again.
function floatNumber(sign, amount) {
  const anchor = rectOf(healthTextEl()) || rectOf(healthEl());
  if (!anchor) return;
  layer?.querySelectorAll(".fx-number").forEach((el) => el.remove());      // two at once can't be read
  const bitmap = signedBitmap(sign, amount);
  const big = sign === "-" && amount >= 8 && !reducedMotion() ? 3 : 2;      // CSS px to an art pixel
  const w = (bitmap[0].length + 1) * big, h = 12 * big;
  const panel = rectOf(healthTextEl()?.closest(".hud, .panel")) || anchor;
  const y = Math.max(P * 2, panel.top - h - P * 2);
  const el = add(bitmapSvg(bitmap, "gothic fx-number-svg"), anchor.left + anchor.width / 2 - w / 2, y, `fx-number${big > 2 ? " big" : ""}`);
  const color = sign === "-" ? C.scarlet : amount ? C.ember : C.ash;
  if (reducedMotion()) { el.style.color = color; removeAfter(el, 400); return; }
  // White as it lands, thrown up a step too far, then it settles and holds.
  const up = (k) => `translateY(${-P * k}px)`;
  frames(el, [{ color: C.white, transform: "none" }, { color: C.white, transform: up(5) }, ...Array(8).fill({ color, transform: up(3) })], 45);
  removeAfter(el, 450);
}

// The boxes of the health that changed: one per pip, or one stretch of a plain bar.
function healthBoxes(lo, hi, max) {
  const pips = pipEls();
  if (pips.length) return pips.slice(lo, Math.min(hi, pips.length)).map(rectOf);
  const bar = rectOf(healthEl());
  if (!bar || hi <= lo) return [];
  const per = bar.width / max;
  return [{ left: bar.left + per * lo, top: bar.top, width: per * (hi - lo), height: bar.height }];
}

// Lost health: the pips you are about to lose turn scarlet at the tap. As the blow lands they flash white, then
// go out right to left, 20 ms apart.
function doomHealth(from, to, max, ms) {
  if (!ms) return;
  healthBoxes(to, from, max).forEach((r) => {
    const el = add("", r.left, r.top, "fx-pip fx-doomed");
    place(el, r);
    el.style.background = C.scarlet;
  });
}
function loseHealth(from, to, max) {
  layer?.querySelectorAll(".fx-doomed").forEach((el) => el.remove());
  const motion = !reducedMotion();
  const boxes = healthBoxes(to, from, max);
  boxes.forEach((r, i) => {
    const el = add("", r.left, r.top, "fx-pip");
    place(el, r);
    const list = [{ background: motion ? C.white : C.wine }];
    const out = motion ? 2 + (boxes.length - 1 - i) : 1;
    for (let k = 1; k < out; k++) list.push({ background: C.wine });
    frames(el, list, motion ? 20 : 120);
    removeAfter(el, list.length * (motion ? 20 : 120));
  });
}

// Gained health: the pips stay dark until the hearts arrive, then each pops white and is full, left to right.
function gainHealth(from, to, max, arrive) {
  if (reducedMotion()) return;
  healthBoxes(from, to, max).forEach((r, i) => {
    const el = add("", r.left, r.top, "fx-pip fx-stale");
    place(el, r);
    el.style.background = C.ink;
    later(arrive + i * 10, () => { el.style.background = C.white; removeAfter(el, 40); });
  });
}

// Six outlined heart motes fly from the potion to the end of the health in three frames.
const HEART_MS = 40;
function heartMotes(fromRect, to, max) {
  const end = healthPoint(to, max);
  if (!end || !fromRect || reducedMotion()) return 0;
  const start = centre(fromRect);
  const half = 7 * P / 2;
  for (let k = 0; k < 6; k++) {
    const sx = start.x + (k - 2.5) * P * 5;
    const sy = start.y + (k % 2 ? P * 3 : -P * 3);
    const el = add(spriteSvg(SPRITES.heart), sx - half, sy - half);
    const dx = end.x - sx, dy = end.y - sy;
    const bow = (k % 2 ? 1 : -1) * P * 6;
    const at = (f, b = 0) => ({ transform: `translate(${snap(dx * f + b)}px, ${snap(dy * f)}px)` });
    frames(el, [at(0), at(0.45, bow), at(0.85, bow / 2)], HEART_MS);
    removeAfter(el, 3 * HEART_MS);
  }
  return 3 * HEART_MS;
}

// A card crumbles from the bottom up along a ragged edge in whole art pixels, throwing off specks in
// its own colours and its frame's. Hurried (after a tap) it takes 4 frames instead of 8.
const DUST = {
  potion: [C.scarlet, C.ember, C.dusk, C.plum, C.ink, C.lilac],
  ash: [C.ash, C.dust, C.mauve, C.dusk, C.ink],
  bone: [C.bone, C.ivory, C.lilac, C.dusk, C.plum, C.ink]
};
const hash = (a, b) => ((a * 73856093) ^ (b * 19349663)) >>> 0;
function crumble(el, r, colors, { delay = 0, steps = 8, frameMs = 30, drift = -1, unit = P, specks = 5 } = {}) {
  const W = Math.round(r.width), H = Math.round(r.height);
  const tooth = unit * 3;
  const edge = (y, s) => {
    const pts = ["0px 0px", `${W}px 0px`];
    for (let x = W, i = 0; x > 0; x -= tooth, i++) {
      const yy = Math.max(0, y - (hash(i, s) % 4) * unit);
      pts.push(`${x}px ${yy}px`, `${Math.max(0, x - tooth)}px ${yy}px`);
    }
    return `polygon(${pts.join(",")})`;
  };
  const rows = Array.from({ length: steps + 1 }, (_, s) => Math.round((H * (1 - s / steps)) / unit) * unit);
  const list = rows.map((y, s) => ({ clipPath: s === 0 ? "none" : edge(y, s), opacity: s === steps ? 0 : 1 }));
  later(delay, () => frames(el, list, frameMs));
  for (let s = 1; s <= steps; s++) {
    later(delay + (s - 1) * frameMs, () => {
      const y = r.top + rows[s];
      for (let k = 0; k < specks; k++) {
        const jitter = ((hash(k, s) % 9) - 4) * unit * 2;
        const x = r.left + ((k + 0.5) / specks) * r.width + jitter;
        const big = hash(s, k) % 4 === 0;
        speck(x, y, colors[(s * 3 + k) % colors.length], big ? unit * 2 : unit, (k - (specks - 1) / 2) * unit * 2,
          drift * unit * (3 + hash(k + 1, s) % 4), hash(k, s + 7) % 2 ? 30 : 0);
      }
    });
  }
}

// One speck: thrown out and up (or down), then falls, then gone. Four whole frames.
function speck(x, y, color, size, dx, dy, delay = 0) {
  const el = add("", x, y, "fx-mote");
  Object.assign(el.style, { width: `${size}px`, height: `${size}px`, background: color, visibility: delay ? "hidden" : "visible" });
  const at = (fx, fy) => ({ visibility: "visible", transform: `translate(${snap(dx * fx)}px,${snap(dy * fy)}px)` });
  frames(el, [at(0, 0), at(0.5, 0.7), at(0.8, 1), at(1, 0.8)], 60, { delay });
  removeAfter(el, delay + 240);
}

// Potion and wasted-potion cards: the flask flashes for one frame, then the card crumbles.
function dustOut(saved, kind = "potion") {
  const g = ghostCard(saved);
  if (!g) return;
  if (reducedMotion()) { removeAfter(g, 120); return; }
  const sprite = g.querySelector(".potion-sprite") || g;
  hitFlash(sprite, { color: kind === "ash" ? "lavender" : "white", blinks: 1 });
  if (kind === "potion") pop("splash", centre(rectOf(sprite)));
  crumble(g, saved.rect, DUST[kind] || DUST.potion, { delay: 40, steps: 6, drift: kind === "ash" ? 1 : -1, unit: artPx(g) });
  removeAfter(g, 40 + 7 * 30);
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
  const size = 96 * P;
  const el = add("", c.x - size / 2, c.y - size / 2, "fx-pop");
  Object.assign(el.style, { width: `${size}px`, height: `${size}px`, backgroundImage: `url("${POPS[name]}")`, backgroundSize: `${size * 3}px ${size}px` });
  frames(el, [0, 1, 2].map((k) => ({ backgroundPosition: `${-size * k}px 0px` })), CUT_MS);
  removeAfter(el, CUT_MS * 3);
}

// Bone chips thrown out from the wound on all sides, and a few sparks of the strike itself.
function chips(c, count, unit) {
  for (let k = 0; k < count; k++) {
    const a = (k + 0.5 + (hash(k, 3) % 5) / 10) / count * Math.PI * 2, far = unit * (16 + hash(k, 5) % 14);
    const x = Math.cos(a), y = Math.sin(a) * 0.8, near = unit * 10;
    speck(c.x + x * near, c.y + y * near, k % 4 === 3 ? C.ember : DUST.bone[k % 2], unit * (k % 3 === 0 ? 3 : k % 3), x * far, y * far);
  }
}

// A beaten skeleton. On the killing blow it goes white at full stretch (that frame is drawn in its sheet) while your
// strike crosses it: a cut in the shape of your weapon, or a burst for bare hands. It falls, and then the card
// crumbles into bone and violet specks and a small soul rises. Normally that starts as the skeleton's own fall
// ends (its copy gets "leaving"); a tap starts it at once, twice as fast. If the game removes the copy first (a new
// room), the card bursts into specks where it stood.
function defeat(e, saved, weapon, blow, quick) {
  const ghost = findMonsterGhost();
  const rect = saved.cards.get(e.cardId)?.rect;
  if (!ghost || !rect || reducedMotion()) return;
  ghost.removeAttribute("disabled");                // a copy made while a dialog was open would be dimmed
  beat(blow, () => {
    const c = centre(rectOf(ghost.querySelector(".grunt-sprite")) ?? rect);
    const mid = c.x ? c : centre(rect);
    pop(`cut_${weapon ?? "fist"}`, mid);
    chips(mid, e.rank >= 10 ? 14 : 9, artPx(ghost));
    if (e.rank >= 10) later(1, () => shake(1));       // once everything dealt in this move has been measured
  });
  let done = false;
  const unit = artPx(ghost);
  const stop = () => { watch.disconnect(); exits.delete(ghost); watches.delete(stop); };
  const exit = (hurried = false) => {
    if (done) return;
    done = true;
    stop();
    // The game removes its own copy when it likes (at once on a tap, or as a fast room-ending fight
    // ends), so the crumble runs on a clean copy of it on the effects layer, which no tap can hit,
    // and the game's copy is hidden. If the game cleared it for another reason, the card bursts into specks.
    // A fast fight's copy the game has just dropped still shows its last frame, so it stands in.
    const copy = ghost.isConnected || quick ? cleanCopy(ghost) : null;
    if (copy && quick) {
      // A new card already lies here: the pile goes in one cut and a handful of dust, or its body would mix with the old one's.
      copy.classList.add("fx-fell");
      removeAfter(copy, hurried ? CUT_MS : 10);
      later(hurried ? CUT_MS : 10, () => chips({ x: rect.left + rect.width / 2, y: rect.top + rect.height * 0.55 }, 12, unit));
      return;
    }
    if (copy) {
      if (hurried) copy.classList.add("fx-fell");
      if (ghost.isConnected) ghost.style.visibility = "hidden";
      // Hurried, it is still white from your strike: one more frame of that, or nobody would see it hit.
      crumble(copy, rect, DUST.bone, hurried ? { delay: CUT_MS, steps: 4, unit } : { unit });
      removeAfter(copy, (hurried ? 4 * 30 + CUT_MS : 8 * 30) + 30);
    } else {
      for (let k = 0; k < 12; k++) {
        speck(rect.left + rect.width * ((k + 0.5) / 12), rect.top + rect.height * (0.45 + (k % 3) * 0.12),
          DUST.bone[k % DUST.bone.length], k % 4 ? unit : unit * 2, (k - 5.5) * unit * 2, -unit * (3 + (k % 4) * 2));
      }
    }
    const c = centre(rect);
    const soul = flipbook(SPRITES.soul, c.x, rect.top + rect.height * 0.35, 100);
    frames(soul, [0, 1, 2].map((k) => ({ transform: `translateY(${-P * 4 * k}px)` })), 100);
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

// The new weapon: a flat card shape flies to the socket in two frames (no scaled art), the old weapon
// drops out in dust, and on landing the blade flashes ember, the socket's outline steps out and a
// glint crosses the blade.
const EQUIP_LAND_MS = 80;
function equip(saved, oldSocket) {
  const sock = rectOf(socketEl());
  if (!sock || !saved) return 0;
  const motion = !reducedMotion();
  if (motion && oldSocket?.filled && oldSocket.html && oldSocket.partsRect) {
    const r = oldSocket.partsRect;
    const old = add(oldSocket.html, r.left, r.top, "fx-old-weapon");
    place(old, r);
    frames(old, [0, 1, 2].map((k) => ({ transform: `translateY(${P * 3 * k}px)` })), 50);
    removeAfter(old, 150);
    for (let k = 0; k < 6; k++) later(50 + k * 15, () => speck(r.left + r.width * (0.1 + k * 0.16), r.bottom, k % 2 ? C.dust : C.ash, P, (k - 2.5) * P, P * 6));
  }
  if (motion) {
    const from = saved.rect, to = sock;
    const box = add("", from.left, from.top, "fx-flyer");
    const at = (f) => ({ left: `${snap(from.left + (to.left - from.left) * f)}px`, top: `${snap(from.top + (to.top - from.top) * f)}px`,
      width: `${snap(from.width + (to.width - from.width) * f)}px`, height: `${snap(from.height + (to.height - from.height) * f)}px` });
    place(box, from);
    frames(box, [at(0), at(0.55)], EQUIP_LAND_MS / 2);
    removeAfter(box, EQUIP_LAND_MS);
  }
  later(motion ? EQUIP_LAND_MS : 0, () => {
    const slot = rectOf(socketEl()) || sock;
    if (!motion) outline(slot);
    weaponParts().forEach((p) => hitFlash(p, { color: "ember", blinks: 1 }));
    glint(unionRect(weaponParts()));
    const blade = unionRect(weaponParts());
    if (blade) pop("gleam", centre(blade));
  });
  return motion ? EQUIP_LAND_MS : 0;
}

// A staircase glint, two art pixels wide, sweeps across the blade in five whole steps.
function glint(r) {
  if (!r || reducedMotion()) return;
  const box = add("", r.left, r.top, "fx-socket-glint");
  place(box, { left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) });
  const hPx = Math.ceil(r.height / P);
  let rects = "";
  for (let y = 0; y < hPx; y++) {
    const x = Math.floor((hPx - y) / 2);
    rects += `<rect x="${x}" y="${y}" width="2" height="1" fill="${C.white}"/><rect x="${x + 2}" y="${y}" width="1" height="1" fill="${C.lilac}"/>`;
  }
  const bandW = Math.ceil(hPx / 2) + 3;
  box.innerHTML = `<svg viewBox="0 0 ${bandW} ${hPx}" width="${bandW * P}" height="${hPx * P}" shape-rendering="crispEdges">${rects}</svg>`;
  const per = Math.ceil((r.width + bandW * P) / 5 / P) * P;
  frames(box.firstElementChild, Array.from({ length: 6 }, (_, k) => ({ transform: `translateX(${-bandW * P + per * k}px)` })), 40);
  removeAfter(box, 240);
}

// The weapon took the whole blow: an arc over the blade, a spark, the socket outline, an ember flash.
function block() {
  const sock = rectOf(socketEl());
  if (!sock) return;
  if (reducedMotion()) { outline(sock); return; }
  const blade = unionRect(weaponParts()) || sock;
  const c = centre(blade);
  ringFlash(c, "white", { from: 5, to: 14, steps: 4, frameMs: 40 });
  flipbook(SPRITES.arc, c.x, blade.top + P * 3, 60);
  flipbook(SPRITES.spark, c.x, c.y, 40);
  weaponParts().forEach((p) => hitFlash(p, { color: "ember", blinks: 1 }));
}

// Each kill leaves a small tally mark on the weapon socket's bottom edge (cosmetic only), up to four.
// The count moves on at once, so a tap still leaves the mark; only the crack waits for the blow.
function countKill(id) {
  if (wear.weaponId !== id) { wear.weaponId = id; wear.kills = 0; }
  wear.kills += 1;
  applyWear();
}

function weaponKillFlash() {
  if (reducedMotion()) return;
  applyWear(true);
  const blade = unionRect(weaponParts());
  if (blade) flipbook(SPRITES.crack, blade.left + blade.width / 2, blade.top + blade.height / 2, 60);
}

export function wearMarks(kills) {
  return Array.from({ length: Math.min(kills, 4) }, (_, i) => i);
}

function applyWear(fresh = false) {
  const host = socketEl();
  if (!host) return;
  host.querySelector(":scope > .fx-wear")?.remove();
  const marks = wearMarks(wear.kills);
  if (!marks.length || host.classList.contains("empty")) return;
  const w = Math.round(host.offsetWidth), h = Math.round(host.offsetHeight);
  const look = getComputedStyle(host);
  const edge = parseFloat(look.borderBottomWidth) || P * 3;
  const y = Math.round(h - edge / 2 - P);
  const x0 = Math.round(parseFloat(look.borderLeftWidth) || P * 3) + P;
  let rects = "";
  marks.forEach((i) => {
    const fill = fresh && i === marks.length - 1 ? C.ember : C.bone;
    rects += `<rect x="${x0 + i * P * 3}" y="${y}" width="${P * 2}" height="${P * 2}" fill="${fill}"/>`;
  });
  const el = document.createElement("span");
  el.className = "fx-wear";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges">${rects}</svg>`;
  host.appendChild(el);
  if (fresh) later(160, () => { if (el.isConnected) applyWear(false); });
}

// New cards are dealt face down and turned over fast: a card back drops in, narrows to an edge in two
// whole-pixel frames, and the real card appears. The whole room is down within about 120 ms. The real
// card keeps its full size the whole time (only invisible), so a tap on it is never lost. A crumbling
// potion copy still in that seat is cleared first. (A room-ending fight's copy is left alone: the game
// plays it quickly over the new card.)
function deal(ids, under = null, after = 0) {
  if (reducedMotion()) return;
  ids.forEach((id, i) => {
    const el = cardEl(id);
    if (!el) return;
    const r = el.getBoundingClientRect();
    let wait = after;
    getLayer().querySelectorAll(":scope > .fx-ghost:not(.fx-flee)").forEach((g) => {
      if (!overlap(g.getBoundingClientRect(), r)) return;
      // One your tap has just struck down is seen white for a moment first, and this card waits for it.
      if (g.classList.contains("fx-fell")) { wait = CUT_MS; removeAfter(g, CUT_MS); } else g.remove();
    });
    // A fight at speed is still playing over this seat: the new card just lies there under it, or its back would hide the blow.
    if (under && overlap(under, r)) return;
    const delay = wait + i * 20;
    const back = add("", r.left, r.top, "fx-back fx-stale");
    place(back, { left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) });
    back.style.visibility = "hidden";
    const q = snap(r.width / 4);
    frames(back, [
      { visibility: "visible", transform: `translateY(${-P * 4}px)`, clipPath: "inset(0 0 0 0)" },
      { visibility: "visible", transform: "none", clipPath: `inset(0 ${q}px 0 ${q}px)` },
      { visibility: "hidden" }
    ], 30, { delay, stale: true });
    removeAfter(back, delay + 90);
    frames(el, [{ opacity: 0 }, { opacity: 0 }, { opacity: 1 }], 30, { delay, fill: "backwards", stale: true });
  });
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
    frames(el, [{ transform: `translate(${snap(dx)}px, ${snap(dy)}px)` }, { transform: `translate(${snap(dx / 2)}px, ${snap(dy / 2)}px)` }, { transform: "none" }], 40, { fill: "none", stale: true });
  });
}

// Fleeing: the room sinks in three steps, each card leaving a puff of smoke.
function flee(ids, saved) {
  ids.forEach((id, i) => {
    const s = saved.cards.get(id);
    const g = ghostCard(s);
    if (!g) return;
    g.classList.add("fx-flee");             // the new cards are dealt into the same seats: keep these
    if (reducedMotion()) { removeAfter(g, 100); return; }
    frames(g, [0, 1, 2, 3].map((k) => ({ transform: `translateY(${P * 6 * k}px)`, opacity: k === 3 ? 0 : 1 })), 40, { delay: i * 15, fill: "both" });
    removeAfter(g, 160 + i * 15);
    later(i * 15 + 40, () => flipbook(SPRITES.puff, s.rect.left + s.rect.width / 2, s.rect.bottom - P * 4, 60));
  });
}

function particles(kind) {
  if (reducedMotion()) return;
  const W = window.innerWidth, H = window.innerHeight;
  const count = kind === "win" ? 30 : 22;
  const colors = kind === "win" ? [C.lilac, C.lavender, C.white, C.lilac, C.plum] : [C.ash, C.dust, C.mauve];
  for (let k = 0; k < count; k++) {
    const x = ((k * 37) % 100) / 100 * W;
    const delay = (k * 53) % 600;
    const n = 10 + ((k * 7) % 8);
    const size = k % 4 === 0 ? 2 : 1;
    later(delay, () => {
      const el = add("", x, kind === "win" ? H * (0.6 + ((k * 13) % 40) / 100) : H * (((k * 29) % 30) / 100), "fx-mote", getFront());
      Object.assign(el.style, { width: `${P * size}px`, height: `${P * size}px`, background: colors[k % colors.length] });
      const dy = (kind === "win" ? -1 : 1) * P * (2 + (k % 3));
      frames(el, Array.from({ length: n }, (_, j) => ({ transform: `translate(${(j % 4 < 2 ? 1 : -1) * (k % 2 ? P : 0)}px, ${dy * j}px)` })), 80);
      removeAfter(el, n * 80);
    });
  }
}

// The end screen waits for the last blow, and the lesson's for its last fight, then takes the focus; a tap
// shows it at once. main.js asks when it came into view, so a tap or key meant for the game never answers it.
const AFTER_LOSS_MS = 420, AFTER_WIN_MS = 640;   // the blow that fells you is seen out; so is the last skeleton's fall
const QUICK_FIGHT_MS = 320 + 150;   // a fight over a new card (fight.js), and its card's crumble
export const endScreenShownAt = () => endShownAt;
function holdEndScreen(ms) {
  endShownAt = performance.now() + ms;
  document.documentElement.style.setProperty("--fx-end-delay", `${Math.round(ms)}ms`);
  later(ms + 20, focusEndScreen);   // once it is visible, so it can take the focus
}
function focusEndScreen() {
  if (document.activeElement?.closest?.(".end-modal")) return;
  (document.querySelector("#play-again") ?? document.querySelector(".end-modal button"))?.focus({ preventScroll: true });
}

// ---------- the entry point ----------
// lessonOver: this move was the lesson's last, so its closing dialog is on the page.
export function playFx(game, saved = { cards: new Map() }, lessonOver = false) {
  const prev = lastGame;
  lastGame = game;
  try {
    if (game?.weapon?.id !== wear.weaponId) { wear.weaponId = game?.weapon?.id ?? null; wear.kills = 0; }
    applyWear();
    if (prev === game) return [];
    const effects = planEffects(prev, game);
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
  if (effects[0].fresh) { stopVibration(); clearAll(); }   // a new run: the old one's effects stop
  else flushBeats();                // a move made with no tap or key (a screen reader's click) ends the last one's wait
  pendingThud = null;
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

  // One vibration for the move, started at the tap: a hit is a contact tick now and its thud on the
  // blow, all in one pattern, so nothing waits on a timer and the next move simply replaces it.
  const pattern = hit && !has("lose") ? hitWithContact(hit.amount, impact) : hapticPattern(effects);
  if (pattern && vibrate(withRoomCoda(pattern, effects)) && pattern.length === 3 && hit) {
    pendingThud = { at: performance.now() + pattern[0] + pattern[1], ms: pattern[2] };
  }

  sounds(effects, { impact, blow, times, quick, motion, endAt, held: prev?.weapon, taken: game.weapon });
  if (!has("flee")) slideSurvivors(prev, game, saved);
  for (const e of effects) {
    switch (e.type) {
      case "hit": {
        const lost = game.status === "lost";
        const tyrant = e.rank === 14;
        doomHealth(e.from, e.to, max, impact);
        beat(impact, () => {
          floatNumber("-", e.amount);
          loseHealth(e.from, e.to, max);
          vignette(lost || tyrant || e.amount >= 8, blow ? blow - impact - 20 : 240, tyrant);
          shake(lost || tyrant || e.amount >= 8 ? 3 : e.amount >= 4 ? 2 : 1, e.amount >= 6, tyrant);
          if (lost) screenFlash("blood", { opacity: 0.3 });
          else if (tyrant || e.amount >= 6) screenFlash("scarlet", { opacity: 0.22 });
        });
        break;
      }
      case "heal": {
        const card = saved.cards.get(e.cardId);
        floatNumber("+", e.amount);
        dustOut(card);
        const arrive = heartMotes(card?.rect, e.to, max);
        gainHealth(e.from, e.to, max, arrive);
        later(arrive, () => { const p = healthPoint(e.to, max); if (p) ringFlash(p, "white", { from: 2, to: 5, steps: 3, rays: false }); });
        break;
      }
      case "fizzle": {
        const s = saved.cards.get(e.cardId);
        floatNumber("+", 0);
        dustOut(s, "ash");
        if (s && motion) flipbook(SPRITES.puff, s.rect.left + s.rect.width / 2, s.rect.top + s.rect.height / 2, 60);
        const p = healthPoint(game.health, max);
        if (p) ringFlash(p, "lavender", { from: 2, to: 4, steps: 2, rays: false });
        break;
      }
      case "equip": equip(saved.cards.get(e.cardId), e.replaced ? saved.socket : null); break;
      case "block": beat(blow, block); break;
      case "weaponKill": countKill(e.weaponId); beat(impact || blow, weaponKillFlash); break;
      case "defeat": defeat(e, saved, has("weaponKill") ? weaponKind(prev.weapon.rank) : null, blow, quick); break;
      case "flee": flee(e.ids, saved); break;
      case "deal": deal(e.ids, quick ? saved.cards.get(defeated.cardId)?.rect : null, has("flee") ? 100 : 0); break;
      case "win": {
        beat(motion ? times.land : 0, () => { screenFlash("lilac", { opacity: 0.3, into: getFront() }); particles("win"); });
        break;
      }
      case "lose": {
        beat(endAt, () => particles("lose"));
        break;
      }
    }
  }
}

// ---------- the sounds of a move ----------
// One place for all of them: which sound, how loud, and on which frame. Beats follow the picture (a tap plays them at
// once); cues only lead up to one, so a tap drops them.
const SWINGS = { dagger: 100, sword: 130, soldier: 150, spear: 130, greatsword: 240 };   // how long each lasts, in ms
const across = (rect) => (rect && window.innerWidth ? (rect.left + rect.width / 2) / window.innerWidth : 0.5);
function sounds(effects, { impact, blow, times, quick, motion, endAt, held, taken }) {
  for (const e of effects) {
    const x = e.cardId ? across(cardSpot(e.cardId)) : 0.5;
    switch (e.type) {
      case "hit": {
        const kind = blowKind(e.rank), boss = e.rank === 14;
        if (motion) {
          // It ends as the blow lands, for the ear too; if there is no time left for all of it, its start is left out.
          const rate = quick ? 1.5 : 1, start = impact - SWINGS[kind] / rate - soundLead();
          cue(start, `swing_${kind}`, { x, rate, skip: Math.max(0, -start) * rate / 1000 });
        }
        soundAt(impact, boss ? "hit_boss" : e.amount >= 8 ? "hit_heavy" : e.amount >= 4 ? "hit_mid" : "hit_light", { gain: boss ? 1 : 0.75 + Math.min(10, e.amount) * 0.025 });
        break;
      }
      case "defeat": {
        const mine = effects.some((f) => f.type === "weaponKill") ? weaponKind(held.rank) : "fist";
        const at = motion ? blow : e.attacked ? 140 : 0;                     // with motion off, only the ear tells the two apart
        soundAt(at, `cut_${mine}`, { x });
        soundAt(motion ? times.land : at + 170, "bones", { x, gain: quick ? 0.7 : e.rank >= 10 ? 1.1 : 0.9, rate: e.rank >= 10 ? 0.86 : 1.02 });
        break;
      }
      case "block": soundAt(blow, "block", { gain: 0.45, vary: 0.03 }); break;
      case "heal": playSound("potion", { x, vary: 0 }); break;
      case "fizzle": playSound("fizzle", { x }); break;
      case "equip":
        if (e.replaced) playSound("drop", { vary: 0.08 });
        cue(motion ? EQUIP_LAND_MS - 50 : 0, "equip", { rate: { dagger: 1.189, sword: 1, spear: 1.122, greatsword: 0.749 }[weaponKind(taken?.rank)] ?? 1, vary: 0.02 });
        break;
      case "flee": playSound("flee"); break;
      case "deal": e.ids.forEach((id, i) => cue(45 * i + (effects.some((f) => f.type === "flee") ? 100 : effects.length > 1 ? 30 : 0), "deal", { gain: e.ids.length > 1 ? 0.9 : 0.6, vary: 0.12, x: across(cardSpot(id)) })); break;
      case "roomClear": cue(blow + 90, "room", { vary: 0 }); break;
      case "win": soundAt(endAt, "win", { vary: 0 }); break;
      case "lose": soundAt(endAt, "lose", { vary: 0 }); break;
    }
  }
}

// For the preview page and tests: forget the last state, as if the page had just loaded.
export function resetFx() {
  lastGame = null;
  wear.weaponId = null;
  wear.kills = 0;
  stopVibration();
  clearAll();
}
