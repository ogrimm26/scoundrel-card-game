import { SCENES, FLAME_SPRITES } from "./scene-data.js";
import { sceneIndex, sceneFormat, coverScale } from "./scene.js";
import { lightScene, setMood } from "./atmosphere.js";
import "./scene.css";

// Draws the dungeon scene on its own fixed layer outside #app, so the full re-render on every click
// never restarts its animation. Call updateScene(game) after each render.

const SHEETS = Object.fromEntries(SCENES.flatMap(({ slug }) => [slug, `${slug}_tall`]).map((name) => [name, new URL(`./assets/scenes/${name}.png`, import.meta.url).href]));
const FLAMES = new URL("./assets/scenes/flames.png", import.meta.url).href;
const FLAME_SHEET_W = Math.max(...Object.values(FLAME_SPRITES).map((f) => f.w * f.frames));
const FLAME_SHEET_H = Object.values(FLAME_SPRITES).reduce((h, f) => h + f.h, 0);

let root = null;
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

function paint(index) {
  const scene = SCENES[index];
  painted = index;
  const back = root.querySelector(".scene-back");
  back.style.backgroundImage = `url("${SHEETS[tall ? `${scene.slug}_tall` : scene.slug]}")`;
  back.style.setProperty("--frames", scene.frames);
  root.querySelector(".scene-flames").innerHTML = flameMarkup(scene);
  root.dataset.scene = scene.slug;
  lightScene(root.querySelector(".scene-stage"), { slug: scene.slug, tall, flames: FLAMES, sheets: (slug, up) => SHEETS[up ? `${slug}_tall` : slug] });
  const next = SCENES[index + 1];   // fetched now, so the descent never opens on an empty room
  if (next) new Image().src = SHEETS[tall ? `${next.slug}_tall` : next.slug];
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
  root.innerHTML = '<div class="scene-stage"><div class="scene-back"></div><div class="scene-flames"></div></div><div class="scene-veil"></div>';
  document.body.prepend(root);
  const title = document.createElement("div");
  title.id = "scene-title";
  title.setAttribute("role", "status");
  document.body.append(title);
  window.addEventListener("resize", resize);
  resize();
  // any tap or key press clears the arrival title at once
  const skip = () => { if (title.classList.contains("show")) { clearTimeout(titleTimer); title.classList.remove("show"); } };
  document.addEventListener("pointerdown", skip, true);
  document.addEventListener("keydown", skip, true);
}

function endDescent() {
  descentTimers.forEach(clearTimeout);
  root.classList.remove("descending");
}

// Arrival in a deeper scene: a dark wipe passes down over the old scene, the new one is revealed
// behind it, and its name shows for a moment. Nothing here blocks input.
function descend(index) {
  const title = document.getElementById("scene-title");
  title.innerHTML = `<small>Deeper into the dungeon</small><b>${SCENES[index].title}</b>`;
  clearTimeout(titleTimer);
  title.classList.remove("show");
  void title.offsetWidth;
  title.classList.add("show");
  titleTimer = setTimeout(() => title.classList.remove("show"), 1200);
  if (reducedMotion()) { paint(index); return; }
  endDescent();
  void root.offsetWidth;
  root.classList.add("descending");
  descentTimers = [
    setTimeout(() => paint(index), 160),   // swap while the veil covers the scene
    setTimeout(endDescent, 400)
  ];
}

export function updateScene(game) {
  if (typeof document === "undefined") return;
  if (!root) mount();
  setMood(game);
  const newRun = game.roomsCleared === 0 && game.actionsThisRoom === 0;
  const index = sceneIndex(game, newRun ? null : current);
  if (index === current) return;
  const deeper = current !== null && index > current;
  current = index;
  if (deeper) descend(index);
  else {   // the first scene and a new run swap straight in
    endDescent();
    document.getElementById("scene-title").classList.remove("show");
    paint(index);
  }
}
