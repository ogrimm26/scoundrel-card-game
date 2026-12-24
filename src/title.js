// The opening screen: the castle at night, before you go in. One tap anywhere goes through the gate. It lies over the
// game in #app and knows nothing of the rules; main.js says when it is up. Its styles are in title.css.
import { SCENE_W, SCENE_H, SCENE_TALL_W, SCENE_TALL_H } from "./scene-data.js";
import { sceneFormat, coverScale } from "./scene.js";
import { createAir, stepAir, airPixels, rgb } from "./light.js";
import { TITLE, GO_IN, GO_IN_MS, litWindows, placeTitle, logoScale } from "./title-data.js";
import { icon } from "./hud.js";
import { playSound } from "./sound.js";
import "./title.css";

const TICK_MS = 80;
const CAT = { sit: 0, flick: [1, 2, 1], blink: 3, alert: 4, leave: [4, 5, 6, 7, 8] };
const GUARD = { breath: [0, 1, 2, 3], blink: 4, look: 5, duck: 6 };

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const button = (id, name, picture, cls = "") => `<button class="px-btn ${cls}" id="${id}">${picture ? icon(picture) : ""}<span>${name}</span></button>`;

let root = null, stage = null, ctx = null;
let form = "tall", base = 2;
let won = 0;
let air = null, timer = null, clock = 0, last = 0;
let cat = null, guard = null;      // what each is doing: { frames, i } or null, and when it next does something
let going = null;                  // on the way in: { timers, done }

export const titleUp = () => Boolean(root);

function layout() {
  if (!root || going) return;
  const { innerWidth: vw, innerHeight: vh } = window;
  const next = sceneFormat(vw, vh).tall ? "tall" : "wide";
  base = coverScale(vw, vh);
  if (next !== form || !stage.dataset.form) {
    form = next;
    stage.dataset.form = form;
    root.classList.toggle("tall", form === "tall");
    stage.style.setProperty("--w", form === "tall" ? SCENE_TALL_W : SCENE_W);
    stage.style.setProperty("--h", form === "tall" ? SCENE_TALL_H : SCENE_H);
    const at = (el, [x, y, w, h]) => { for (const [k, v] of Object.entries({ x, y, bw: w, bh: h })) if (v !== undefined) el.style.setProperty(`--${k}`, v); };
    at(stage.querySelector(".t-gate"), TITLE[form].box);
    at(stage.querySelector(".t-cat"), TITLE[form].cat);
    at(stage.querySelector(".t-guard"), TITLE[form].guard);
    air = null;
    const canvas = stage.querySelector("canvas");
    canvas.width = form === "tall" ? SCENE_TALL_W : SCENE_W;
    canvas.height = form === "tall" ? SCENE_TALL_H : SCENE_H;
    stage.querySelector(".t-windows").innerHTML = litWindows(won, form)
      .map(([x, y, w, h]) => `<i style="--x:${x};--y:${y};--bw:${w};--bh:${h}"></i>`).join("");
  }
  put(1);
  root.style.setProperty("--l", logoScale(vw, vh, form));
}

function put(zoom) {
  const { s, left, top } = placeTitle(window.innerWidth, window.innerHeight, form, base, zoom);
  stage.style.setProperty("--s", s);
  stage.style.left = `${left}px`;
  stage.style.top = `${top}px`;
}

const show = (name, frame) => stage.querySelector(name).style.setProperty("--f", frame);

// The cat sits still, now and then flicks its tail or blinks, and the lookout breathes, blinks and glances down.
function idle() {
  if (cat.frames) { show(".t-cat", cat.frames.shift()); if (!cat.frames.length) cat = { next: clock + 1800 + Math.random() * 3200 }; }
  else if (clock > cat.next) cat = { frames: Math.random() < 0.45 ? [CAT.blink, CAT.blink, CAT.sit] : [1, 1, 2, 2, 2, 1, 1, CAT.sit] };
  if (guard.frames) { show(".t-guard", guard.frames.shift()); if (!guard.frames.length) guard = { next: clock + 2600 + Math.random() * 3600 }; }
  else if (clock > guard.next) guard = { frames: Math.random() < 0.6 ? [GUARD.blink, GUARD.blink, 0] : Array(14).fill(GUARD.look).concat(0) };
  else show(".t-guard", GUARD.breath[Math.floor(clock / 320) % 4]);
}

function sparks(dt) {
  if (!ctx) return;
  const { width: w, height: h } = ctx.canvas;
  air ??= createAir({ ember: { max: 16, rate: 7 }, mote: { max: 12, rate: 3 } }, w, h, TITLE[form].flames.map(([x, y]) => ({ x: x - 4, y: y - 6, w: 8 })), Date.now());
  stepAir(air, dt);
  ctx.clearRect(0, 0, w, h);
  for (const [x, y, n, colour] of airPixels(air, "torch")) { ctx.fillStyle = rgb(colour); ctx.fillRect(x, y, n, 1); }
}

function tick() {
  timer = null;
  if (!root || going || document.hidden || reducedMotion()) return;
  const now = performance.now(), dt = Math.min(200, now - last);
  last = now;
  clock += dt;
  idle();
  sparks(dt / 1000);
  timer = setTimeout(tick, TICK_MS);
}
function run() {
  if (timer || !root) return;
  last = performance.now();
  timer = setTimeout(tick, TICK_MS);
}

// running: a run is under way behind it, so the way in leads back to that run. wins: how many windows are lit.
// first: the page has just opened, so the name drops into place.
export function raiseTitle(app, { running = false, wins = 0, sound = null, first = false }) {
  lowerTitle();
  won = wins;
  root = document.createElement("section");
  root.id = "title";
  root.className = first ? "first" : "";
  root.setAttribute("aria-label", "Scoundrel, the opening screen");
  root.innerHTML = `<div class="t-stage" aria-hidden="true"><i class="t-layer t-sky"></i><i class="t-layer t-clouds"></i>
      <div class="t-at t-gate"><i class="t-room"></i><i class="t-bars"></i></div><i class="t-layer t-castle"></i>
      <div class="t-windows"></div><i class="t-at t-guard"></i><i class="t-at t-cat"><b></b></i><i class="t-layer t-front"></i><canvas class="t-layer"></canvas></div>
    <div class="t-ui"><h1 class="t-logo" aria-label="Scoundrel"></h1>
      <div class="t-menu">
        ${button("title-enter", running ? "Continue" : "Enter the dungeon", null, "primary")}
        <div class="t-row">${running ? button("title-new", "New run", "restart") : button("title-lesson", "Lesson", "sword")}${button("title-stats", "Stats", "stats")}
          ${sound === null ? "" : `<button class="px-btn icon-only" id="title-sound" role="switch" aria-label="Sound" aria-checked="${sound}">${icon("sound", sound ? "" : "ghost")}</button>`}</div>
        <p class="t-credit">A card game by Zach Gage and Kurt Bieg</p>
      </div></div>`;
  stage = root.querySelector(".t-stage");
  ctx = stage.querySelector("canvas").getContext?.("2d") ?? null;
  cat = { next: clock + 1500 };
  guard = { next: clock + 2400 };
  app.append(root);
  layout();
  window.addEventListener("resize", layout);
  document.addEventListener("visibilitychange", run);
  run();
}

export function lowerTitle() {
  if (!root) return;
  clearTimeout(timer);
  timer = null;
  going?.timers.forEach(clearTimeout);
  going = null;
  window.removeEventListener("resize", layout);
  document.removeEventListener("visibilitychange", run);
  root.remove();
  root = stage = ctx = air = null;
}

export function showTitleSound(on) {
  const el = root?.querySelector("#title-sound");
  if (!el) return;
  el.setAttribute("aria-checked", String(on));
  el.innerHTML = icon("sound", on ? "" : "ghost");
}

// Through the gate: the bars go up, the cat slips away ahead of you and the picture grows until the dark inside fills the
// screen. Then done() has the game stand there. Any tap on the way ends it at once.
export function goIn(done) {
  if (!root) return;
  if (going) return arrive();
  playSound("gate", { vary: 0 });
  if (reducedMotion()) { lowerTitle(); return done(); }
  clearTimeout(timer);
  timer = null;
  root.classList.add("going");
  show(".t-guard", GUARD.duck);
  going = { done, timers: [
    ...GO_IN.map(([ms, zoom]) => setTimeout(() => put(zoom), ms)),
    ...CAT.leave.map((f, i) => setTimeout(() => show(".t-cat", f), i * 45)),
    setTimeout(arrive, GO_IN_MS)
  ] };
}
function arrive() {
  const { done } = going;
  lowerTitle();
  done();
}
export const goingIn = () => Boolean(going);

// A tap on the cat or the lookout is for them, not for the gate. Says whether it was.
export function petted(target) {
  if (going || reducedMotion()) return false;
  if (target.closest?.(".t-cat")) {
    cat = { frames: [...Array(6).fill(CAT.alert), CAT.blink, CAT.blink, CAT.blink, CAT.sit] };
    playSound("mew", { vary: 0.08 });
    return true;
  }
  if (target.closest?.(".t-guard")) {
    guard = { frames: [...Array(9).fill(GUARD.duck), GUARD.look, GUARD.look, GUARD.look, GUARD.look, GUARD.blink, 0] };
    playSound("bones", { gain: 0.6, rate: 1.3 });
    return true;
  }
  return false;
}
