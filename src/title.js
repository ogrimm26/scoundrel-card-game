// The opening screen: the castle at night, before you go in. One tap anywhere goes through the gate. It lies over the
// game in #app and knows nothing of the rules; main.js says when it is up. Its styles are in title.css.
import { SCENE_W, SCENE_H, SCENE_TALL_W, SCENE_TALL_H } from "./scene-data.js";
import { sceneFormat, coverScale } from "./scene.js";
import { createAir, stepAir, airPixels, rgb } from "./light.js";
import { TITLE, GO_IN, GO_IN_MS, litWindows, placeTitle, logoScale } from "./title-data.js";
import { icon } from "./hud.js";
import { VERSION } from "./version.js";
import { playSound, wakeEarly } from "./sound.js";
import { airOfTitle } from "./sounds/air.js";
import { musicOfTitle } from "./music.js";
import { feelNow } from "./haptics.js";
import { stream } from "./particles.js";
import { createSpray, P } from "./particles-view.js";
import { createLights, stepLights, stir, lightPixels, crowd } from "./lights.js";
import "./title.css";

const TICK_MS = 80;
const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const button = (id, name, picture, cls = "") => `<button class="px-btn ${cls}" id="${id}">${picture ? icon(picture) : ""}<span>${name}</span></button>`;

let root = null, stage = null, ctx = null;
let form = "tall", base = 2;
let won = 0;
let air = null, flies = null, timer = null, last = 0;
const spray = createSpray(() => root);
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
    air = flies = null;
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

function sparks(dt) {
  if (!ctx) return;
  const { width: w, height: h } = ctx.canvas;
  air ??= createAir({ ember: { max: 16, rate: 7 }, mote: { max: 12, rate: 3 } }, w, h, TITLE[form].flames.map(([x, y]) => ({ x: x - 4, y: y - 6, w: 8 })), Date.now());
  stepAir(air, dt);
  if (!flies) { const graves = { left: 6, top: h * 0.4, right: w - 6, bottom: h * (form === "tall" ? 0.9 : 0.97) }; flies = createLights("firefly", graves, crowd(graves, 3000, 14, 22), Date.now()); }
  stepLights(flies, dt);
  ctx.clearRect(0, 0, w, h);
  for (const [x, y, n, colour] of airPixels(air, "torch")) { ctx.fillStyle = rgb(colour); ctx.fillRect(x, y, n, 1); }
  for (const [x, y, n, m, colour] of lightPixels(flies)) { ctx.fillStyle = colour; ctx.fillRect(x, y, n, m); }
}

function tick() {
  timer = null;
  if (!root || going || document.hidden || reducedMotion()) return;
  const now = performance.now(), dt = Math.min(200, now - last);
  last = now;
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
      <div class="t-windows"></div><i class="t-layer t-front"></i><canvas class="t-layer"></canvas></div>
    <div class="t-ui"><h1 class="t-logo" aria-label="Scoundrel"></h1>
      <div class="t-menu">
        ${button("title-enter", running ? "Continue" : "Enter the dungeon", null, "primary")}
        <div class="t-row">${running ? button("title-new", "New run", "restart") : button("title-tutorial", "Tutorial", "sword")}${button("title-stats", "Stats", "stats")}
          ${sound === null ? "" : `<button class="px-btn icon-only" id="title-sound" role="switch" aria-label="Sound" aria-checked="${sound}">${icon("sound", sound ? "" : "ghost")}</button>`}</div>
        <p class="t-credit">A card game by Zach Gage and Kurt Bieg<span><i> · </i>v${VERSION}</span></p>
      </div></div>`;
  stage = root.querySelector(".t-stage");
  ctx = stage.querySelector("canvas").getContext?.("2d") ?? null;
  app.append(root);
  airOfTitle(true, { fade: 2, out: 0.6 });
  musicOfTitle(true);
  wakeEarly();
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
  airOfTitle(false);
  musicOfTitle(false);
}

export function showTitleSound(on) {
  const el = root?.querySelector("#title-sound");
  if (!el) return;
  el.setAttribute("aria-checked", String(on));
  el.innerHTML = icon("sound", on ? "" : "ghost");
}

// Through the gate: the bars go up and the picture grows until the dark inside fills the
// screen. Then done() has the game stand there. Any tap on the way ends it at once.
export function goIn(done) {
  if (!root) return;
  if (going) return arrive();
  playSound("gate", { vary: 0 });
  airOfTitle(false, { out: 0.5, wait: GO_IN_MS / 1000, fade: 2.2 });   // the night stays outside, and the dungeon's own air comes up
  musicOfTitle(false);
  feelNow("gate");
  if (reducedMotion()) { lowerTitle(); return done(); }
  clearTimeout(timer);
  timer = null;
  root.classList.add("going");
  const gate = stage.querySelector(".t-gate").getBoundingClientRect();
  spray.add(stream({ x: (gate.left + gate.width / 2) / P, y: (gate.top + gate.height / 2) / P }));
  going = { done, timers: [
    ...GO_IN.map(([ms, zoom]) => setTimeout(() => put(zoom), ms)),
    setTimeout(arrive, GO_IN_MS)
  ] };
}
function arrive() {
  const { done } = going;
  lowerTitle();
  done();
}
export const goingIn = () => Boolean(going);
