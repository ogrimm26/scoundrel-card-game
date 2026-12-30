import { SCENES, FLAME_SPRITES } from "./scene-data.js";
import { sceneIndex, sceneFormat, coverScale } from "./scene.js";
import { lightScene, setMood, snuff } from "./atmosphere.js";
import { lightCards } from "./card-light.js";
import { moodOf } from "./light.js";
import { airOfScene, DEPTHS } from "./sounds/air.js";
import { musicOfRun } from "./music.js";
import { playSound, soundLead } from "./sound.js";
import { rush, rubble } from "./particles.js";
import { createSpray, P } from "./particles-view.js";
import "./scene.css";

// Draws the dungeon scene on its own fixed layer outside #app, so the full re-render on every click
// never restarts its animation. Call updateScene(game) after each render.

// A picture for each scene and format, and the light on it (<name>_light).
const SHEETS = Object.fromEntries(SCENES.flatMap(({ slug }) => [slug, `${slug}_tall`]).flatMap((name) => [name, `${name}_light`]).map((name) => [name, new URL(`./assets/scenes/${name}.png`, import.meta.url).href]));
const FLAMES = new URL("./assets/scenes/flames.png", import.meta.url).href;
const SHAFTS = { wide: new URL("./assets/scenes/shaft.png", import.meta.url).href, tall: new URL("./assets/scenes/shaft_tall.png", import.meta.url).href };
const PLATE = ["plate_left", "plate_right", "plate_mid"].map((name) => new URL(`./assets/ui/${name}.png`, import.meta.url).href);
const FLAME_SHEET_W = Math.max(...Object.values(FLAME_SPRITES).map((f) => f.w * f.frames));
const FLAME_SHEET_H = Object.values(FLAME_SPRITES).reduce((h, f) => h + f.h, 0);

const nameOf = (slug, up) => up ? `${slug}_tall` : slug;

let root = null;
const dust = createSpray(() => root);   // what goes past you on the way down, behind the cards
let current = null;    // the scene the game is in
let painted = null;    // the scene on screen, which lags behind current during a descent
let tall = null;
let titleTimer = null;
let descentTimers = [];

function flameMarkup(scene) {
  return (tall ? scene.tallFlames : scene.flames).map((f, i) => {
    const s = FLAME_SPRITES[f.kind];
    // each flame runs at its own pace and phase so no two flicker in step
    const dur = 360 + ((i * 53) % 140);
    const delay = -((i * 97) % dur);
    return `<i class="scene-flame" style="--x:${f.x};--y:${f.y};--w:${s.w};--h:${s.h};--row:${s.y};--n:${s.frames};animation-duration:${dur}ms;animation-delay:${delay}ms"></i>`;
  }).join("");
}

// arriving: when the player lands in it, if this is the end of a descent.
function paint(index, arriving = 0) {
  const scene = SCENES[index];
  painted = index;
  const back = root.querySelector(".scene-back");
  back.style.backgroundImage = `url("${SHEETS[nameOf(scene.slug, tall)]}")`;
  root.querySelector(".scene-flames").innerHTML = flameMarkup(scene);
  root.dataset.scene = scene.slug;
  lightScene(root.querySelector(".scene-stage"), { slug: scene.slug, tall, arriving, flames: FLAMES, sheets: (slug, up) => SHEETS[nameOf(slug, up)], maps: (slug, up) => SHEETS[`${nameOf(slug, up)}_light`] });
  lightCards({ slug: scene.slug, tall }, arriving ? arriving - performance.now() : 0);
  const next = SCENES[index + 1];   // fetched now, so the descent never opens on an empty room
  if (next) for (const src of [SHEETS[nameOf(next.slug, tall)], SHEETS[`${nameOf(next.slug, tall)}_light`], SHAFTS[tall ? "tall" : "wide"], ...PLATE]) fetched(src);
}
const kept = new Map();   // the pictures stay unpacked, so the fall never waits for one
function fetched(src) {
  if (kept.has(src)) return;
  const image = new Image();
  image.src = src;
  image.decode?.()?.catch?.(() => {});
  kept.set(src, image);
}

function resize() {
  const { innerWidth: w, innerHeight: h } = window;
  const format = sceneFormat(w, h);
  root.style.setProperty("--s", coverScale(w, h));
  if (format.tall === tall) return;
  tall = format.tall;
  root.style.setProperty("--sw", format.w);
  root.style.setProperty("--sh", format.h);
  root.classList.toggle("tall", tall);
  if (painted !== null) paint(painted);
}

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function mount() {
  root = document.createElement("div");
  root.id = "scene";
  root.setAttribute("aria-hidden", "true");
  root.style.setProperty("--flames", `url("${FLAMES}")`);
  root.style.setProperty("--fw", FLAME_SHEET_W);
  root.style.setProperty("--fh", FLAME_SHEET_H);
  root.innerHTML = '<div class="scene-drop"><div class="scene-stage"><div class="scene-back"></div><div class="scene-flames"></div><i class="scene-shaft"></i></div></div>';
  document.body.prepend(root);
  dust.warm();
  const title = document.createElement("div");
  title.id = "scene-title";
  title.setAttribute("role", "status");
  document.body.append(title);
  window.addEventListener("resize", resize);
  resize();
  // any tap or key press clears the arrival title at once
  const skip = () => { if (titleTimer) dropTitle(); };
  document.addEventListener("pointerdown", skip, true);
  document.addEventListener("keydown", skip, true);
}

function dropTitle() {
  clearTimeout(titleTimer);
  titleTimer = null;
  document.getElementById("scene-title").className = "";
}

// The way down to a deeper scene (scene.css has the frames). The floor goes: the draught puts every flame out and the
// room rushes up past you, then a winding stair, and the next room comes to rest around you in the dark. There its own
// flames catch one by one (atmosphere.js) while its name unrolls. It all happens behind the cards, and nothing waits for it.
const FALL_MS = 240, LAND_MS = 360, NAME_AT = 280, NAME_MS = 1200;
const TOLL_AT = 600;   // the bell that says how deep: after the landing, as the first flame catches

function endDescent() {
  descentTimers.forEach(clearTimeout);
  descentTimers = [];
  root.classList.remove("falling", "landing");
}

function descend(index) {
  const title = document.getElementById("scene-title"), name = SCENES[index].title, still = reducedMotion();
  dropTitle();
  title.innerHTML = `<i class="plate"><i></i><i></i><i></i></i><small>Deeper into the dungeon</small><b data-name="${name}">${name}</b>`;
  titleTimer = setTimeout(() => {
    title.style.width = "";
    title.style.width = `${Math.ceil(title.offsetWidth / 40) * 40}px`;   // so the plate's ends stop on whole art pixels
    title.classList.add("show");
    titleTimer = setTimeout(dropTitle, NAME_MS);
  }, still ? 0 : NAME_AT);
  endDescent();
  const toll = () => playSound("depth", { gain: 0.8, vary: 0, rate: DEPTHS[index - 1] });
  if (still) { paint(index); toll(); return; }
  playSound("descend", { vary: 0, skip: soundLead() / 1000 });
  root.style.setProperty("--shaft", `url("${SHAFTS[tall ? "tall" : "wide"]}")`);
  snuff();
  void root.offsetWidth;
  root.classList.add("falling");
  const w = innerWidth / P, h = innerHeight / P;
  dust.add(rush({ w, h, n: 90, over: (FALL_MS + LAND_MS * 0.4) / 1000 }));
  descentTimers = [
    setTimeout(() => {   // only the stair is on screen now, the same stretch of it above the new room as below the old one
      paint(index, performance.now() + LAND_MS - 140);
      root.classList.replace("falling", "landing");
    }, FALL_MS),
    setTimeout(() => dust.add(rubble({ w, n: 40, over: 0.5 })), FALL_MS + LAND_MS - 60),   // you have come down hard
    setTimeout(toll, TOLL_AT - soundLead()),
    setTimeout(endDescent, FALL_MS + LAND_MS + 40)
  ];
}

// at: the scene a kept run was left in. It stands there at once, with no way down to it: this page has not seen the moves before.
export function updateScene(game, at = null) {
  if (typeof document === "undefined") return;
  if (!root) mount();
  setMood(game);
  lightCards({ tyrant: moodOf(game).tyrant });
  const newRun = game.roomsCleared === 0 && game.actionsThisRoom === 0;
  const index = at ?? sceneIndex(game, newRun ? null : current);
  const deeper = at === null && current !== null && index > current;
  // The flames take their sound with them as they go out, and the next room's comes up as they catch. A run that ends leaves its songs alone.
  airOfScene(SCENES[index].slug, game.status !== "playing", deeper ? { out: 0.15, wait: 0.75, fade: 2.4 } : { out: 0.8, fade: 2.2 });
  musicOfRun(game.status !== "playing");
  if (index === current) return;
  current = index;
  if (deeper) descend(index);
  else {   // the first scene and a new run swap straight in
    endDescent();
    dropTitle();
    paint(index);
  }
}
