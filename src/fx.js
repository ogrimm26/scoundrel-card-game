import { planEffects } from "./fx-plan.js";
import { textBitmap, bitmapSvg } from "./gothic.js";
import "./fx.css";

// Game-feel effects: damage, healing, equipping, weapon wear, dealing, fleeing, winning and losing.
// main.js calls captureFx() before it redraws and playFx(game) after, and this module works out what
// happened by comparing the two states (fx-plan.js). Effects are drawn on a layer that ignores the
// pointer, so they never block input, and any tap or key press finishes them at once.
//
// Everything is pixel art on a 2px grid, in the card's own palette, and moves in whole steps.

export const P = 2;                       // one art pixel, in CSS px
export const FX_PALETTE = {
  ink: "#1b0f22", night: "#241530", dusk: "#3a2347", plum: "#59406a", mauve: "#5b4a72",
  lavender: "#8a78a0", lilac: "#b9a9cc", bone: "#dccfb6", ivory: "#f6eedb", white: "#fffaf0",
  wine: "#4a1a2c", blood: "#74283b", crimson: "#9c3d4c", scarlet: "#c8424f", ember: "#f2907f",
  ash: "#5d5a73", dust: "#a08f8c"
};
const C = FX_PALETTE;

// How long after a fight starts the skeleton's blow lands, so the hit lines up with it.
// The grunt's attack sheet strikes on its 4th frame (60 + 100 + 150 ms); the tiers' lunge peaks early.
const IMPACT_MS = { grunt: 310, tier: 110 };

// ---------- tiny pixel sprites (rows of palette keys; "." is clear) ----------
const KEY = { k: C.ink, n: C.night, d: C.dusk, p: C.plum, m: C.mauve, l: C.lavender, i: C.lilac, b: C.bone,
  v: C.ivory, w: C.white, r: C.scarlet, c: C.crimson, o: C.blood, e: C.ember, a: C.ash, u: C.dust };

export const SPRITES = {
  heart: [".r.r.", "rwrrr", "rrrrr", ".oro.", "..o.."],
  spark: [
    ["w"],
    [".i.", "iwi", ".i."],
    ["..i..", "..l..", "ilwli", "..l..", "..i.."],
    ["..l..", ".....", "l...l", ".....", "..l.."],
    ["l...l", ".....", ".....", ".....", "l...l"]
  ],
  arc: [
    ["...iii...", ".ii...ii.", "i.......i"],
    ["...lll...", ".ll...ll.", "l.......l"],
    ["...ppp...", ".p.....p.", "........."]
  ],
  puff: [
    [".u.", "uau", ".u."],
    [".aua.", "a...a", "u...u", "a...a", ".aua."],
    ["..a.a..", ".......", "a.....a", ".......", "u.....u", ".......", "..a.a.."]
  ],
  crack: [".w..", "..w.", ".w.w", "w..."]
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

// ---------- the layer, timers and skipping ----------
let layer = null;
const timers = new Set();
const anims = new Set();
let lastGame = null;
const wear = { weaponId: null, kills: 0 };

const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const snap = (v) => Math.round(v / P) * P;

function getLayer() {
  if (layer?.isConnected) return layer;
  layer = document.createElement("div");
  layer.id = "fx";
  layer.setAttribute("aria-hidden", "true");
  document.body.appendChild(layer);
  return layer;
}

function later(ms, fn) {
  const t = setTimeout(() => { timers.delete(t); fn(); }, ms);
  timers.add(t);
  return t;
}

function animate(el, frames, opts) {
  if (!el?.animate) return null;
  const a = el.animate(frames, opts);
  anims.add(a);
  const done = () => anims.delete(a);
  a.addEventListener?.("finish", done);
  a.addEventListener?.("cancel", done);
  return a;
}

function add(html, x, y, cls = "") {
  const el = document.createElement("div");
  el.className = `fx-item ${cls}`;
  el.innerHTML = html;
  el.style.left = `${snap(x)}px`;
  el.style.top = `${snap(y)}px`;
  getLayer().appendChild(el);
  return el;
}

const removeAfter = (el, ms) => later(ms, () => el.remove());

// Show a flip-book of frames at a point (centred), then remove it.
function flipbook(frames, x, y, frameMs, cls = "") {
  const el = add("", x, y, `fx-center ${cls}`);
  frames.forEach((rows, i) => later(i * frameMs, () => { el.innerHTML = spriteSvg(rows); }));
  removeAfter(el, frames.length * frameMs);
  return el;
}

// Any tap or key press finishes every effect: moving parts jump to their end, the layer is cleared.
export function skipFx() {
  timers.forEach(clearTimeout);
  timers.clear();
  anims.forEach((a) => { try { a.finish(); } catch { a.cancel(); } });
  anims.clear();
  if (layer) layer.replaceChildren();
  if (typeof document !== "undefined") applyWear();
}

if (typeof document !== "undefined") {
  document.addEventListener("pointerdown", skipFx, true);
  document.addEventListener("keydown", skipFx, true);
}

// ---------- reading the page ----------
const rectOf = (el) => (el ? el.getBoundingClientRect() : null);
const healthEl = () => document.querySelector("[data-fx-health]") || document.querySelector(".health-track");
const socketEl = () => document.querySelector("[data-fx-weapon]") || document.querySelector(".weapon-slot");
const shellEl = () => document.querySelector(".game-shell") || document.querySelector("#app");
const tableEl = () => document.querySelector(".room-table");
const centre = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

// Called just before the page is redrawn: where every card and the weapon socket are now.
export function captureFx() {
  const cards = new Map();
  if (typeof document === "undefined") return { cards };
  document.querySelectorAll("[data-card]").forEach((el) => {
    cards.set(el.dataset.card, { rect: el.getBoundingClientRect(), html: el.outerHTML });
  });
  const slot = socketEl();
  return { cards, socket: slot ? { rect: slot.getBoundingClientRect(), html: slot.innerHTML } : null };
}

function ghostCard(saved) {
  if (!saved) return null;
  const t = document.createElement("template");
  t.innerHTML = saved.html.trim();
  const g = t.content.firstElementChild;
  if (!g) return null;
  g.removeAttribute("data-card");
  g.removeAttribute("disabled");
  g.classList.remove("selected");
  g.classList.add("fx-ghost");
  g.tabIndex = -1;
  Object.assign(g.style, { left: `${saved.rect.left}px`, top: `${saved.rect.top}px`,
    width: `${saved.rect.width}px`, height: `${saved.rect.height}px` });
  getLayer().appendChild(g);
  return g;
}

// ---------- the effects ----------
function shake(strength = 1, frames = 4, ms = 120) {
  const el = shellEl();
  if (!el || reducedMotion()) return;
  const s = P * strength;
  const path = [[s, 0], [-s, P], [P, -P], [-P, 0], [s, P], [0, -P]].slice(0, frames - 1);
  animate(el, [{ transform: "none" }, ...path.map(([x, y]) => ({ transform: `translate(${x}px,${y}px)` })), { transform: "none" }],
    { duration: ms, easing: `steps(${path.length + 1}, end)` });
}

function vignette(heavy = false) {
  const el = add("", 0, 0, `fx-vignette${heavy ? " heavy" : ""}`);
  const hold = heavy ? 360 : 120;
  if (reducedMotion()) {
    animate(el, [{ opacity: 0.6 }, { opacity: 0 }], { duration: hold + 180, easing: "steps(2, end)", fill: "forwards" });
  } else {
    animate(el, [{ opacity: 1 }, { opacity: 1, offset: hold / (hold + 180) }, { opacity: 0.5 }, { opacity: 0 }],
      { duration: hold + 180, easing: "linear", fill: "forwards", composite: "replace" });
  }
  removeAfter(el, hold + 180);
}

// A gothic number that rises from the health bar ("-5" crimson, "+4" ember).
function floatNumber(sign, amount, to, max) {
  const bar = rectOf(healthEl());
  if (!bar) return;
  const svg = bitmapSvg(signedBitmap(sign, amount), "gothic fx-number-svg");
  const x = bar.left + bar.width * (to / max);
  const el = add(svg, x, bar.top - P * 14, `fx-number ${sign === "-" ? "hurt" : "mend"}`);
  const rise = reducedMotion() ? 0 : P * 6;
  animate(el, [
    { transform: "translate(-50%, 0)", opacity: 1 },
    { transform: `translate(-50%, ${-rise / 3}px)`, opacity: 1 },
    { transform: `translate(-50%, ${-rise * 2 / 3}px)`, opacity: 1 },
    { transform: `translate(-50%, ${-rise}px)`, opacity: 1, offset: 0.75 },
    { transform: `translate(-50%, ${-rise}px)`, opacity: 0 }
  ], { duration: 520, easing: "steps(4, end)", fill: "forwards" });
  removeAfter(el, 520);
}

// The lost part of the bar stays lit until the blow lands, flashes white, hangs as a violet ghost,
// then drains right to left.
function healthGhost(from, to, max, delay = 0) {
  const host = healthEl();
  const bar = rectOf(host);
  if (!bar || from <= to) return;
  const left = bar.left + bar.width * (to / max);
  const width = bar.width * ((from - to) / max);
  const el = add("", left, bar.top, "fx-bar-ghost");
  Object.assign(el.style, { left: `${left}px`, top: `${bar.top}px`, width: `${width}px`, height: `${bar.height}px` });
  // Until the blow lands, show the old fill so the bar doesn't drop before the skeleton strikes.
  const fill = host.querySelector("i");
  const look = fill ? getComputedStyle(fill) : null;
  if (look?.backgroundImage && look.backgroundImage !== "none") {
    Object.assign(el.style, { backgroundImage: look.backgroundImage,
      backgroundSize: `${bar.width * (from / max)}px 100%`, backgroundPosition: `${-bar.width * (to / max)}px 0` });
  } else el.style.backgroundColor = look?.backgroundColor || C.crimson;
  const drain = Math.max(120, 30 * (from - to));
  if (reducedMotion()) {
    animate(el, [{ backgroundImage: "none", backgroundColor: C.lavender, opacity: 1 }, { backgroundImage: "none", backgroundColor: C.lavender, opacity: 0 }],
      { duration: 400, delay, easing: "steps(2, end)", fill: "forwards" });
    removeAfter(el, delay + 400);
    return;
  }
  const total = 80 + 300 + drain;
  const flat = (color, w, offset) => ({ backgroundImage: "none", backgroundColor: color, width: `${w}px`, ...(offset === undefined ? {} : { offset }) });
  animate(el, [flat(C.white, width), flat(C.white, width, 80 / total), flat(C.lavender, width, 80 / total),
    flat(C.lavender, width, 380 / total), flat(C.lavender, 0)],
    { duration: total, delay, easing: "linear", fill: "forwards" });
  removeAfter(el, delay + total);
}

// The gained part of the bar fills left to right behind a one-pixel glint, after the motes arrive.
function healthFill(from, to, max, delay) {
  const bar = rectOf(healthEl());
  if (!bar || to <= from) return;
  const left = bar.left + bar.width * (from / max);
  const width = bar.width * ((to - from) / max);
  const track = getComputedStyle(healthEl()).backgroundColor || C.night;
  const cover = add("", left, bar.top, "fx-bar-cover");
  Object.assign(cover.style, { left: `${left}px`, top: `${bar.top}px`, width: `${width}px`, height: `${bar.height}px`, background: track });
  const fill = Math.max(160, 40 * (to - from));
  if (reducedMotion()) { later(delay, () => cover.remove()); return; }
  const n = Math.max(2, to - from);
  animate(cover, [{ clipPath: "inset(0 0 0 0)" }, { clipPath: "inset(0 0 0 100%)" }],
    { duration: fill, delay, easing: `steps(${n}, end)`, fill: "both" });
  const glint = add("", left, bar.top - P, "fx-glint");
  Object.assign(glint.style, { height: `${bar.height + P * 2}px` });
  animate(glint, [{ transform: "translateX(0)", opacity: 1 }, { transform: `translateX(${snap(width)}px)`, opacity: 1 }],
    { duration: fill, delay, easing: `steps(${n}, end)`, fill: "both" });
  removeAfter(cover, delay + fill);
  removeAfter(glint, delay + fill + 40);
}

// A card crumbles from the bottom up into violet motes.
function dustOut(saved) {
  const g = ghostCard(saved);
  if (!g) return;
  if (reducedMotion()) {
    animate(g, [{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: "steps(2, end)", fill: "forwards" });
    removeAfter(g, 240);
    return;
  }
  const steps = 6, ms = 360, r = saved.rect;
  animate(g, [{ clipPath: "inset(0 0 0% 0)" }, { clipPath: "inset(0 0 100% 0)" }], { duration: ms, easing: `steps(${steps}, end)`, fill: "forwards" });
  for (let s = 1; s <= steps; s++) {
    later((s - 1) * (ms / steps), () => {
      const y = r.bottom - (r.height * s) / steps;
      for (let k = 0; k < 3; k++) mote(r.left + r.width * ((k + 0.5 + (s % 2) * 0.4) / 3.4), y, s % 2 ? C.lilac : C.lavender, -P * 4, 240);
    });
  }
  removeAfter(g, ms);
}

function mote(x, y, color, dy, ms) {
  const el = add("", x, y, "fx-mote");
  el.style.background = color;
  animate(el, [{ transform: "translate(0,0)", opacity: 1 }, { transform: `translate(0,${snap(dy)}px)`, opacity: 0 }],
    { duration: ms, easing: "steps(3, end)", fill: "forwards" });
  removeAfter(el, ms);
}

// Six heart motes rise from the potion to the end of the bar.
function heartMotes(fromRect, to, max) {
  const bar = rectOf(healthEl());
  if (!bar || !fromRect || reducedMotion()) return 0;
  const start = centre(fromRect);
  const end = { x: bar.left + bar.width * (to / max), y: bar.top + bar.height / 2 };
  for (let k = 0; k < 6; k++) {
    later(k * 40, () => {
      const sx = start.x + (k - 2.5) * P * 5;
      const el = add(spriteSvg(SPRITES.heart), sx, start.y, "fx-center");
      const dx = end.x - sx, dy = end.y - start.y;
      const bow = (k % 2 ? 1 : -1) * P * 8;
      animate(el, [
        { transform: "translate(-50%,-50%)" },
        { transform: `translate(calc(-50% + ${snap(dx * 0.25 + bow)}px), calc(-50% + ${snap(dy * 0.3)}px))` },
        { transform: `translate(calc(-50% + ${snap(dx * 0.6 + bow / 2)}px), calc(-50% + ${snap(dy * 0.65)}px))` },
        { transform: `translate(calc(-50% + ${snap(dx * 0.85)}px), calc(-50% + ${snap(dy * 0.9)}px))` },
        { transform: `translate(calc(-50% + ${snap(dx)}px), calc(-50% + ${snap(dy)}px))`, opacity: 1 },
        { transform: `translate(calc(-50% + ${snap(dx)}px), calc(-50% + ${snap(dy)}px))`, opacity: 0 }
      ], { duration: 440, easing: "steps(5, end)", fill: "forwards" });
      removeAfter(el, 440);
    });
  }
  return 5 * 40 + 360;
}

function sparkAt(x, y) { if (!reducedMotion()) flipbook(SPRITES.spark, x, y, 60); }

// The new weapon's card flies to the socket; the old weapon drops out in dust; a glint runs down the blade.
function equip(saved, oldSocket) {
  const sock = rectOf(socketEl());
  if (!sock) return;
  const target = centre(sock);
  const motion = !reducedMotion();
  if (oldSocket?.html && oldSocket.html.includes("mini-card")) {
    const old = add(oldSocket.html, oldSocket.rect.left, oldSocket.rect.top, "fx-old-weapon");
    Object.assign(old.style, { width: `${oldSocket.rect.width}px`, height: `${oldSocket.rect.height}px` });
    animate(old, motion
      ? [{ transform: "translateY(0)", opacity: 1 }, { transform: `translateY(${P * 4}px)`, opacity: 0.7 }, { transform: `translateY(${P * 8}px)`, opacity: 0 }]
      : [{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: "steps(3, end)", fill: "forwards" });
    removeAfter(old, 300);
    if (motion) for (let k = 0; k < 4; k++) later(60 + k * 40, () => mote(oldSocket.rect.left + oldSocket.rect.width * (0.2 + k * 0.2), oldSocket.rect.bottom, C.dust, P * 5, 240));
  }
  const g = ghostCard(saved);
  let arrive = 0;
  if (g && motion) {
    const c = centre(saved.rect);
    const sc = saved.rect.height > 0 ? Math.max(0.2, sock.height / saved.rect.height) : 0.3;
    const dx = snap(target.x - c.x), dy = snap(target.y - c.y);
    animate(g, [
      { transform: "translate(0,0) scale(1)", opacity: 1 },
      { transform: `translate(${snap(dx / 3)}px, ${snap(dy / 3 - P * 6)}px) scale(${(1 + sc) / 1.6})`, opacity: 1 },
      { transform: `translate(${snap(dx * 2 / 3)}px, ${snap(dy * 2 / 3)}px) scale(${(0.6 + sc) / 1.6})`, opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) scale(${sc})`, opacity: 0 }
    ], { duration: 240, easing: "steps(3, end)", fill: "forwards" });
    removeAfter(g, 240);
    arrive = 200;
  } else if (g) {
    g.remove();
  }
  later(arrive, () => glint(sock));
}

// A staircase glint, two art pixels wide, sweeps across the socket in whole steps.
function glint(r) {
  if (!r) return;
  const box = add("", r.left, r.top, "fx-socket-glint");
  Object.assign(box.style, { width: `${r.width}px`, height: `${r.height}px` });
  const hPx = Math.ceil(r.height / P);
  let rects = "";
  for (let y = 0; y < hPx; y++) {
    const x = Math.floor((hPx - y) / 2);
    rects += `<rect x="${x}" y="${y}" width="2" height="1" fill="${C.white}"/><rect x="${x + 2}" y="${y}" width="1" height="1" fill="${C.lilac}"/>`;
  }
  const bandW = Math.ceil(hPx / 2) + 3;
  box.innerHTML = `<svg viewBox="0 0 ${bandW} ${hPx}" width="${bandW * P}" height="${hPx * P}" shape-rendering="crispEdges">${rects}</svg>`;
  const svg = box.firstElementChild;
  if (reducedMotion()) { removeAfter(box, 1); return; }
  const travel = snap(r.width + bandW * P);
  animate(svg, [{ transform: `translateX(${-bandW * P}px)` }, { transform: `translateX(${travel}px)` }],
    { duration: 360, easing: "steps(6, end)", fill: "forwards" });
  removeAfter(box, 360);
}

function block() {
  const sock = rectOf(socketEl());
  if (!sock || reducedMotion()) return;
  const c = centre(sock);
  flipbook(SPRITES.arc, c.x, sock.top - P * 2, 100);
  sparkAt(c.x, c.y);
}

// Each kill leaves a small nick on the equipped weapon (cosmetic only), up to four. The count moves on
// at once, so a skipped effect still leaves the nick; only the flash waits for the blow.
function countKill(id) {
  if (wear.weaponId !== id) { wear.weaponId = id; wear.kills = 0; }
  wear.kills += 1;
  applyWear();
}

function weaponKillFlash() {
  applyWear(true);
  const sock = rectOf(socketEl());
  if (sock && !reducedMotion()) {
    later(40, () => flipbook([SPRITES.crack, SPRITES.crack.map((r) => r.replace(/w/g, "u"))], sock.right - P * 3, sock.top + P * 4, 70));
  }
}

const NICKS = [[11, 4, 2], [2, 8, 2], [11, 14, 2], [3, 18, 2]];   // x, y, length in art pixels on the mini card
export function wearMarks(kills) {
  return NICKS.slice(0, Math.min(kills, NICKS.length));
}

function applyWear(fresh = false) {
  const card = document.querySelector(".weapon-slot .mini-card");
  if (!card) return;
  const marks = wearMarks(wear.kills);
  if (!marks.length) return;
  const w = Math.round(card.offsetWidth / P), h = Math.round(card.offsetHeight / P);
  let rects = "";
  marks.forEach(([x, y, len], i) => {
    for (let k = 0; k < len; k++) rects += `<rect x="${x + k}" y="${y - k}" width="1" height="1" fill="${fresh && i === marks.length - 1 ? C.white : C.dust}"/>`;
  });
  const el = document.createElement("span");
  el.className = "fx-wear";
  el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="${w * P}" height="${h * P}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
  card.querySelector(".fx-wear")?.remove();
  card.appendChild(el);
  if (fresh && !reducedMotion()) later(140, () => { if (el.isConnected) applyWear(false); });
}

function roomFlare() {
  const t = rectOf(tableEl());
  if (!t || reducedMotion()) return;
  const el = add("", t.left, t.top, "fx-flare");
  Object.assign(el.style, { width: `${t.width}px`, height: `${t.height}px` });
  animate(el, [{ borderColor: C.lilac }, { borderColor: C.lavender }, { borderColor: C.plum }, { borderColor: "transparent" }],
    { duration: 400, easing: "steps(4, end)", fill: "forwards" });
  removeAfter(el, 400);
}

function deal(ids, base = 0) {
  if (reducedMotion()) return;
  ids.forEach((id, i) => {
    const el = document.querySelector(`[data-card="${CSS.escape(id)}"]`);
    animate(el, [
      { transform: `translateY(${-P * 6}px) scaleX(0)`, filter: "brightness(0.35)" },
      { transform: `translateY(${-P * 4}px) scaleX(0.34)`, filter: "brightness(0.35)" },
      { transform: `translateY(${-P * 2}px) scaleX(0.67)`, filter: "none" },
      { transform: "none", filter: "none" }
    ], { duration: 240, delay: base + i * 70, easing: "steps(3, end)", fill: "backwards" });
  });
}

// Cards that stay in the room slide to their new place instead of jumping.
function slideSurvivors(prev, next, saved) {
  if (!prev || reducedMotion()) return;
  next.room.forEach((card) => {
    const before = saved.cards.get(card.id);
    const el = document.querySelector(`[data-card="${CSS.escape(card.id)}"]`);
    if (!before || !el) return;
    const now = el.getBoundingClientRect();
    const dx = before.rect.left - now.left, dy = before.rect.top - now.top;
    if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
    animate(el, [{ transform: `translate(${snap(dx)}px, ${snap(dy)}px)` }, { transform: `translate(${snap(dx / 2)}px, ${snap(dy / 2)}px)` }, { transform: "none" }],
      { duration: 180, easing: "steps(3, end)" });
  });
}

function flee(ids, saved) {
  ids.forEach((id, i) => {
    const s = saved.cards.get(id);
    const g = ghostCard(s);
    if (!g) return;
    const ms = 240;
    animate(g, reducedMotion()
      ? [{ opacity: 1 }, { opacity: 0 }]
      : [{ transform: "translateY(0)", opacity: 1 }, { transform: `translateY(${P * 6}px)`, opacity: 0.8 }, { transform: `translateY(${P * 12}px)`, opacity: 0.4 }, { transform: `translateY(${P * 18}px)`, opacity: 0 }],
      { duration: ms, delay: i * 30, easing: "steps(3, end)", fill: "both" });
    removeAfter(g, ms + i * 30);
    if (!reducedMotion()) later(i * 30 + 60, () => flipbook(SPRITES.puff, s.rect.left + s.rect.width / 2, s.rect.bottom, 90));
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
    const ms = 900 + ((k * 71) % 700);
    const size = k % 4 === 0 ? 2 : 1;
    later(delay, () => {
      const el = add("", x, kind === "win" ? H * (0.6 + ((k * 13) % 40) / 100) : H * (((k * 29) % 30) / 100), "fx-mote");
      Object.assign(el.style, { width: `${P * size}px`, height: `${P * size}px`, background: colors[k % colors.length] });
      const dy = kind === "win" ? -(H * 0.35 + ((k * 17) % 30) * P) : H * 0.3 + ((k * 11) % 20) * P;
      const sway = (k % 2 ? 1 : -1) * P * 3;
      const n = Math.round(ms / 80);
      animate(el, [
        { transform: "translate(0,0)", opacity: 1 },
        { transform: `translate(${sway}px, ${snap(dy / 2)}px)`, opacity: 1 },
        { transform: `translate(0, ${snap(dy)}px)`, opacity: 0 }
      ], { duration: ms, easing: `steps(${n}, end)`, fill: "forwards" });
      removeAfter(el, ms);
    });
  }
}

// ---------- the entry point ----------
export function playFx(game, saved = { cards: new Map() }) {
  const prev = lastGame;
  lastGame = game;
  try {
    if (game?.weapon?.id !== wear.weaponId) { wear.weaponId = game?.weapon?.id ?? null; wear.kills = 0; }
    applyWear();
    if (prev === game) return [];
    const effects = planEffects(prev, game);
    run(effects, prev, game, saved);
    return effects;
  } catch (err) {
    console.error("fx", err);            // effects must never break the game
    return [];
  }
}

function run(effects, prev, game, saved) {
  const max = game.maxHealth || 20;
  const fight = effects.find((e) => e.type === "hit");
  const impact = fight && !reducedMotion() ? (fight.rank <= 5 ? IMPACT_MS.grunt : IMPACT_MS.tier) : 0;
  const fled = effects.some((e) => e.type === "flee");
  if (!fled) slideSurvivors(prev, game, saved);
  for (const e of effects) {
    switch (e.type) {
      case "hit":
        healthGhost(e.from, e.to, max, impact);
        later(impact, () => { vignette(game.status === "lost"); shake(game.status === "lost" ? 2 : 1); floatNumber("-", e.amount, e.to, max); });
        break;
      case "heal": {
        const saveCard = saved.cards.get(e.cardId);
        dustOut(saveCard);
        const travel = heartMotes(saveCard?.rect, e.to, max);
        healthFill(e.from, e.to, max, travel);
        later(travel, () => floatNumber("+", e.amount, e.to, max));
        break;
      }
      case "fizzle": {
        const s = saved.cards.get(e.cardId);
        dustOut(s);
        if (s && !reducedMotion()) flipbook(SPRITES.puff, s.rect.left + s.rect.width / 2, s.rect.top + s.rect.height / 2, 80);
        break;
      }
      case "equip": equip(saved.cards.get(e.cardId), e.replaced ? saved.socket : null); break;
      case "block": later(impact || (e.cardId ? 180 : 0), block); break;
      case "weaponKill": countKill(e.weaponId); later(impact || 180, weaponKillFlash); break;
      case "roomClear": roomFlare(); break;
      case "flee": flee(e.ids, saved); break;
      case "deal": deal(e.ids, fled ? 150 : e.fresh ? 0 : 60); break;
      case "win": later(120, () => particles("win")); break;
      case "lose": later(impact + 200, () => particles("lose")); break;
    }
  }
}

// For the preview page and tests: forget the last state, as if the page had just loaded.
export function resetFx() { lastGame = null; wear.weaponId = null; wear.kills = 0; skipFx(); }
