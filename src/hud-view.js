// What moves in the dock, the top bar and on the end screen. The dock is one part of the page and is written anew whenever
// anything in it changes, so nothing in it may carry an animation of its own: it would play again on every tap.
// main.js calls wakeHud() after each render instead. It compares the dock with the last one and marks what is
// different (ui.css has the frames), and it keeps the slow loops, like the heart, from starting over.
import { gothicText } from "./gothic.js";
import { playSound, soundLead } from "./sound.js";

const LOOP_MS = 36000;   // every loop in here lasts a whole part of this: 600, 1200, 1500, 3600 and 9000ms
const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Which marks the new dock gets. Pure: before and after are { health, reach, kill, line, flee }.
export function dockMarks(before, after) {
  if (!before) return {};
  const marks = {};
  if (after.health !== before.health) marks.health = after.health < before.health ? "down" : "up";
  if (after.reach !== before.reach) marks.reach = "changed";
  if (after.kill && after.kill !== before.kill) marks.kill = "landed";
  if (after.line !== before.line) marks.line = "said";
  if (after.flee && !before.flee) marks.flee = "woke";
  return marks;
}

const WHERE = { health: ".hp-num", reach: ".reach", kill: ".slain", line: ".narration", flee: "#flee-btn" };
const read = (hud) => ({
  health: Number(hud.querySelector(".hp")?.getAttribute("aria-valuenow")),
  reach: hud.querySelector(".reach")?.innerHTML,
  kill: hud.querySelector(".slain .index")?.innerHTML ?? "",
  line: hud.querySelector(".narration")?.textContent,
  flee: hud.querySelector("#flee-btn")?.disabled === false
});

// What the dock says is news of something you can see, so it comes with that: your health with the blow or the first heart, the
// slain face and what is left to strike with your own stroke, a new weapon's rank as it lands. Until then that place stands as it
// was. fx.js says how long, just before wakeHud(), and lends its own way to wait, which any tap cuts short.
let due = {}, wait = null;
export function holdDock(times, beat) { due = times; wait = beat; }
const PLACES = { health: [".hp", ".hp-num"], reach: [".reach", ".hud-label:nth-child(3)"], kill: [".slain"], rank: [".weapon-slot>.index"], line: [".narration"] };
const looks = new Map();                  // how each of them last was: { cls, html }
function keepLook(dock, sel, ms) {
  const el = dock.querySelector(sel), was = looks.get(sel), now = el && { cls: el.className, html: sel === ".hp" ? null : el.innerHTML };
  looks.set(sel, now);
  if (!ms || !now || (was?.cls === now.cls && was?.html === now.html)) return;
  const wear = (look) => { el.className = look.cls; if (look.html !== null) el.innerHTML = look.html; };
  wear(was ?? { cls: now.cls, html: "" });
  wait(ms, () => wear(now));
}

let hud = null, facts = null, top = null, end = null;
export function wakeHud(app) {
  const now = `${-Math.round(performance.now() % LOOP_MS)}ms`;
  const mark = app.querySelector(".wordmark");
  if (mark && mark !== top) { top = mark; mark.style.setProperty("--now", now); }
  const dock = app.querySelector(".hud");
  if (dock && dock !== hud) {
    const next = read(dock), marks = dockMarks(facts, next);
    dock.style.setProperty("--now", now);
    for (const [name, places] of Object.entries(PLACES)) places.forEach((sel) => keepLook(dock, sel, due[name]));
    for (const [name, cls] of Object.entries(marks)) { const mark = () => dock.querySelector(WHERE[name])?.classList.add(cls); if (due[name]) wait(due[name], mark); else mark(); }
    hud = dock;
    facts = next;
  }
  due = {};
  const modal = app.querySelector(".run-end");
  if (modal !== end) {
    stopCount();
    end = modal;
    if (modal) countUp(modal);
  }
}

// ---- the end screen's figures ----
// The numbers a figure shows on its way up (or down) to n: big strides first, small ones at the end, and n itself last.
export function countSteps(n, most = 9) {
  const size = Math.abs(n), out = [];
  for (let i = 1; i <= most; i++) {
    const v = Math.round(size * (1 - (1 - i / most) ** 2)) * Math.sign(n) || 0;
    if (v !== out.at(-1)) out.push(v);
  }
  if (out.at(-1) !== n) out.push(n);
  return out;
}
const face = (n) => gothicText(String(n));

const COUNT_AT = 260, COUNT_MS = 45;   // after the screen shows; the tiles themselves land by then (end.css)
const STAMP_S = 0.04;                    // the figure falls for a frame before it hits (end.css: stamp), and so does its sound
// The first figure alone is heard counting, on beads that climb as it does, just loud enough to come through the song.
export const beadRate = (i, n) => 0.84 + 0.5 * i / Math.max(1, n - 1);
let counting = null;
function countUp(modal) {
  if (reducedMotion() || document.documentElement.classList.contains("fx-skipped")) return;
  const wait = parseFloat(document.documentElement.style.getPropertyValue("--fx-end-delay")) || 0;
  const tiles = [...modal.querySelectorAll(".end-stat[data-n]")].map((tile, i) => ({ b: tile.querySelector("b"), tile, first: i === 0, steps: countSteps(Number(tile.dataset.n)) }))
    .map((t) => ({ ...t, whole: t.b.innerHTML }));
  if (!tiles.length) return;
  tiles.forEach((t) => { t.b.innerHTML = face(0); });
  counting = { tiles, timers: [], heardFrom: performance.now() + wait + COUNT_AT };
  for (const t of tiles) {
    const from = wait + COUNT_AT + (t.first ? 0 : 60);
    t.steps.slice(0, -1).forEach((n, i) => counting.timers.push(setTimeout(() => {
      t.b.innerHTML = face(n);
      if (t.first) playSound("tick", { gain: 2, rate: beadRate(i, t.steps.length - 1), vary: 0.02 });
    }, from + i * COUNT_MS)));
    counting.timers.push(setTimeout(() => { done(t); if (t.first) stampSound(); }, from + (t.steps.length - 1) * COUNT_MS));
  }
}
// The true figure, exactly as the page first had it, and the first of them is stamped.
function done(t) {
  t.b.innerHTML = t.whole;
  if (t.first) t.tile.classList.add("stamped");
}
const stampSound = (gain = 1) => playSound("stamp", { gain, vary: 0.02, skip: Math.min(STAMP_S, soundLead() / 1000) });
// hurried: by a tap. The stamp comes down then, if the count was being heard at all.
function stopCount(hurried) {
  if (!counting) return;
  counting.timers.forEach(clearTimeout);
  if (hurried && performance.now() >= counting.heardFrom && !counting.tiles[0].tile.classList.contains("stamped")) stampSound(0.7);
  counting.tiles.forEach(done);
  counting = null;
}

if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", stopCount, true);   // any tap shows the figures as they are
  window.addEventListener("keydown", stopCount, true);
}

// The pictures of what comes later are fetched while nothing else happens, so no dialog opens without its rods and no
// end screen without its sky.
const LATER = ["rods", "button_struck", "button_primary_struck", "button_pressed", "button_primary_pressed", "glint", "glint_gold", "star", "switch", "panel_modal", "end_scene", "end_dawn", "end_rise", "killer_eyes"]
  .map((name) => new URL(`./assets/ui/${name}.png`, import.meta.url).href);
export function warmHud() {
  if (typeof Image === "undefined") return;
  (window.requestIdleCallback ?? ((f) => setTimeout(f, 300)))(() => {
    LATER.forEach((src) => { new Image().src = src; });
    document.fonts?.load('1em "Jacquard 12"').catch(() => {});   // or the first dialog opens in another hand and changes it
  });
}
