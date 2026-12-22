import { SCENES, FLAME_SPRITES } from "./scene-data.js";
import { sceneIndex, coverScale } from "./scene.js";
import "./scene.css";

// Draws the dungeon scene on its own fixed layer outside #app, so the full re-render on every click
// never restarts its animation. Call updateScene(game) after each render.

const SHEETS = Object.fromEntries(SCENES.map((s) => [s.slug, new URL(`./assets/scenes/${s.slug}.png`, import.meta.url).href]));
const FLAMES = new URL("./assets/scenes/flames.png", import.meta.url).href;
const FLAME_SHEET_W = Math.max(...Object.values(FLAME_SPRITES).map((f) => f.w * f.frames));
const FLAME_SHEET_H = Object.values(FLAME_SPRITES).reduce((h, f) => h + f.h, 0);


let root = null;
let current = -1;
let titleTimer = null;

function flameMarkup(scene) {
  return scene.flames.map((f, i) => {
    const s = FLAME_SPRITES[f.kind];
    // each flame runs at its own pace and phase so no two flicker in step
    const dur = 360 + ((i * 53) % 140);
    const delay = -((i * 97) % dur);
    return `<i class="scene-flame" style="--x:${f.x};--y:${f.y};--w:${s.w};--h:${s.h};--row:${s.y};--n:${s.frames};animation-duration:${dur}ms;animation-delay:${delay}ms"></i>`;
  }).join("");
}

function paint(index) {
  const scene = SCENES[index];
  const back = root.querySelector(".scene-back");
  back.style.backgroundImage = `url("${SHEETS[scene.slug]}")`;
  back.style.setProperty("--frames", scene.frames);
  root.querySelector(".scene-flames").innerHTML = flameMarkup(scene);
  root.dataset.scene = scene.slug;
}

function resize() {
  if (root) root.style.setProperty("--s", coverScale(window.innerWidth, window.innerHeight));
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

// Arrival in a deeper scene: a dark wipe passes down over the old scene, the new one is revealed
// behind it, and its name shows for a moment. Nothing here blocks input.
function descend(index) {
  const title = document.getElementById("scene-title");
  title.innerHTML = `<small>DEEPER INTO THE DUNGEON</small><b>${SCENES[index].title}</b>`;
  clearTimeout(titleTimer);
  title.classList.remove("show");
  void title.offsetWidth;
  title.classList.add("show");
  titleTimer = setTimeout(() => title.classList.remove("show"), 2200);
  if (reducedMotion()) { paint(index); return; }
  root.classList.remove("descending");
  void root.offsetWidth;
  root.classList.add("descending");
  setTimeout(() => paint(index), 360);   // swap while the veil covers the scene
  setTimeout(() => root.classList.remove("descending"), 900);
}

export function updateScene(game) {
  if (typeof document === "undefined") return;
  if (!root) mount();
  const index = sceneIndex(game);
  if (index === current) return;
  const first = current === -1;
  const deeper = index > current;
  current = index;
  if (first || !deeper) paint(index);   // first load and a new run swap straight in
  else descend(index);
}
