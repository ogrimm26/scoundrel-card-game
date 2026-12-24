import { SCENES, SCENE_W, SCENE_H, SCENE_TALL_W, SCENE_TALL_H, FLAME_SPRITES } from "./scene-data.js";
import { rgb, sceneLights, createField, lightRows, shadeRows, heatFlames, createAir, stepAir, airPixels, lookOf, moodOf } from "./light.js";

// Light, sparks and dust over the dungeon scene: one small canvas in the scene's own pixels, behind the cards.
// Its styles are in atmosphere.css, which main.js loads last. Until the light is ready, or where a canvas can't be read, the plain scene
// shows. All the slow work runs in short slices between frames, so it can't hold up a tap.

const SLICE_MS = 5;
const TICK_MS = 80;
const SWELLS = [1, 1.07, 0.94];                       // the flicker frames: steady, flare, dip
const FLICKER = [[0, 260], [1, 90], [0, 170], [2, 110], [0, 320], [1, 130], [2, 80]];
const BEAT_MS = 600;                                  // in step with the health bar's low pulse

let canvas = null, ctx = null;
let place = null;          // { slug, tall, sheets, flames }: the scene on screen
let mood = { lantern: 1, danger: false, tyrant: false };
let shown = null;          // the lit frames on screen
let air = null;
let veils = null;
let timer = null, last = 0, clock = 0;
let build = 0;             // the newest lighting job; older ones stop
const ready = new Map();   // lit frames by scene and mood, newest last
const sources = new Map();

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const pause = () => new Promise((done) => setTimeout(done, 0));
const size = (tall) => tall ? [SCENE_TALL_W, SCENE_TALL_H] : [SCENE_W, SCENE_H];
const keyOf = (slug, tall, m) => `${slug}|${tall}|${m.lantern}|${m.tyrant}`;

async function pixels(url, w, h) {
  if (!sources.has(url)) {
    const loading = load(url, w, h);
    sources.set(url, loading);
    loading.catch(() => sources.delete(url));   // so a lost picture is asked for again
  }
  return sources.get(url);
}

async function load(url, w, h) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const c = Object.assign(document.createElement("canvas"), { width: w || image.width, height: h || image.height });
  const x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(image, 0, 0);
  return x.getImageData(0, 0, c.width, c.height);
}

// Light one scene for one mood. Gives up as soon as a newer job starts.
async function light(slug, tall, m, url, flameUrl, job) {
  const key = keyOf(slug, tall, m);
  if (ready.has(key)) return ready.get(key);
  const [w, h] = size(tall);
  const [src, flames] = await Promise.all([pixels(url, w, h), pixels(flameUrl)]);
  const scene = SCENES.find((s) => s.slug === slug);
  const look = lookOf(slug, tall);
  const field = createField(w, h);
  const spots = tall ? scene.tallFlames : scene.flames;
  const lights = sceneLights(spots, FLAME_SPRITES, look, m);
  const inSlices = async (rows) => {
    for (let y = 0; y < h;) {
      const start = performance.now();
      while (y < h && performance.now() - start < SLICE_MS) { rows(y, Math.min(h, y + 6)); y += 6; }
      await pause();
      if (job !== build) return false;
    }
    return true;
  };
  if (!await inSlices((a, b) => lightRows(field, a, b, lights, look.dim))) return null;
  const memo = new Map();
  const frames = [];
  for (const swell of reducedMotion() ? [1] : SWELLS) {
    const frame = new ImageData(w, h);
    if (!await inSlices((a, b) => shadeRows(field, src.data, frame.data, a, b, swell, memo))) return null;
    frames.push(frame);
  }
  const ramp = m.tyrant ? "blood" : look.flame;
  const hot = Object.assign(document.createElement("canvas"), { width: flames.width, height: flames.height });
  hot.getContext("2d").putImageData(new ImageData(heatFlames(flames.data, ramp), flames.width, flames.height), 0, 0);
  const water = (x, y) => x >= 0 && y >= 0 && x < w && y < h && src.data[(y * w + x) * 4] === 10;   // the scenes' void colour
  const set = { key, slug, tall, w, h, frames, hot, ramp, spots, look, water };
  ready.set(key, set);
  if (ready.size > 4) ready.delete(ready.keys().next().value);
  return set;
}

// The tap that asked for new light is painted first. Only then does the work start.
const afterPaint = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0)));

function putUp(set) {
  const { slug, tall } = set;
  const moved = !shown || shown.slug !== slug || shown.tall !== tall;
  shown = set;
  if (moved) {
    canvas.width = set.w;
    canvas.height = set.h;
    veils = air = null;
  }
  canvas.parentElement.parentElement.classList.add("lit");
  draw();
  run();
}

async function relight() {
  if (!place || !ctx) return;
  const job = ++build;
  const { slug, tall, sheets, flames } = place;
  // A scene lit for another mood is nearer the truth than an unlit one, so it stands in until the right one is done.
  const near = [...ready.values()].findLast((set) => set.slug === slug && set.tall === tall);
  if (near && (!shown || shown.slug !== slug || shown.tall !== tall)) putUp(near);
  await afterPaint();
  if (job !== build) return;
  try {
    const set = await light(slug, tall, mood, sheets(slug, tall), flames, job);
    if (!set || job !== build) return;
    if (set !== shown) putUp(set);
    // Light the next scene now, so the descent opens on it.
    const next = SCENES[SCENES.findIndex((s) => s.slug === slug) + 1];
    if (next) await light(next.slug, tall, { ...mood, tyrant: false }, sheets(next.slug, tall), flames, job).catch(() => {});
  } catch {   // no canvas or no picture: keep the plain scene
    if (job !== build) return;
    canvas.parentElement?.parentElement?.classList.remove("lit");
    shown = null;
  }
}

// Low health: crimson closes in from the edges of what is on screen, in dithered steps.
function dangerVeils() {
  const scale = canvas.getBoundingClientRect().width / shown.w || 1;
  const vw = Math.min(shown.w, Math.ceil(innerWidth / scale)), vh = Math.min(shown.h, Math.ceil(innerHeight / scale));
  const left = Math.floor((shown.w - vw) / 2), top = shown.tall ? 0 : Math.floor((shown.h - vh) / 2);
  const paints = [[0x9c, 0x3d, 0x4c, 255], [0x74, 0x28, 0x3b, 255]];
  return [8, 11].map((depth) => {   // two solid bands, then a checkerboard that reaches further on the beat
    const c = Object.assign(document.createElement("canvas"), { width: vw, height: vh });
    const image = new ImageData(vw, vh);
    for (let j = 0; j < vh; j++) for (let i = 0; i < vw; i++) {
      const edge = Math.min(i, vw - 1 - i, j, vh - 1 - j);
      if (edge < 5 || (edge < depth && (i + j) % 2 === 0)) image.data.set(paints[edge < 2 ? 0 : 1], (j * vw + i) * 4);
    }
    c.getContext("2d").putImageData(image, 0, 0);
    return { c, left, top };
  });
}

function draw() {
  if (!shown) return;
  let t = clock % FLICKER.reduce((n, [, ms]) => n + ms, 0), frame = 0;
  for (const [i, ms] of FLICKER) { if (t < ms) { frame = i; break; } t -= ms; }
  ctx.putImageData(shown.frames[frame] ?? shown.frames[0], 0, 0);
  if (mood.danger) {
    veils ??= dangerVeils();
    const { c, left, top } = veils[clock % BEAT_MS < BEAT_MS / 2 ? 0 : 1];
    ctx.drawImage(c, left, top);
  }
  shown.spots.forEach((f, i) => {
    const s = FLAME_SPRITES[f.kind];
    const step = Math.floor(clock / (90 + (i * 13) % 35) + i * 1.7) % s.frames;   // no two flames in step
    ctx.drawImage(shown.hot, step * s.w, s.y, s.w, s.h, f.x, f.y, s.w, s.h);
  });
  if (air && !reducedMotion()) for (const [x, y, n, colour] of airPixels(air, shown.ramp)) { ctx.fillStyle = rgb(colour); ctx.fillRect(x, y, n, 1); }
}

function tick() {
  timer = null;
  if (document.hidden || !shown || reducedMotion()) return;
  const now = performance.now(), dt = Math.min(200, now - last);
  last = now;
  clock += dt;
  air ??= createAir(shown.look.air, shown.w, shown.h, shown.spots.map((f) => ({ ...f, w: FLAME_SPRITES[f.kind].w })), Date.now(), shown.water);
  stepAir(air, dt / 1000, mood.tyrant ? 2.5 : 1);
  requestAnimationFrame(draw);
  timer = setTimeout(tick, TICK_MS);
}

function run() {
  if (timer || reducedMotion()) return;
  last = performance.now();
  timer = setTimeout(tick, TICK_MS);
}

// Called by scene-view.js whenever it paints a scene. sheets(slug, tall) gives a scene's picture.
export function lightScene(stage, scene) {
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.className = "scene-air";
    ctx = canvas.getContext?.("2d") ?? null;
    if (!ctx) return;
    stage.append(canvas);
    document.addEventListener("visibilitychange", () => { if (!document.hidden && shown) run(); });
    window.addEventListener("resize", () => { veils = null; });
    window.matchMedia?.("(prefers-reduced-motion: reduce)").addEventListener?.("change", () => { if (shown) { draw(); run(); } });
  }
  if (!ctx) return;
  place = scene;
  if (shown && (shown.slug !== scene.slug || shown.tall !== scene.tall)) stage.parentElement.classList.remove("lit");
  relight();
}

// Called after each render. The light only answers big moments: health lost by the quarter, and the tyrant.
export function setMood(game) {
  const before = mood;
  mood = moodOf(game);
  if (place && (before.lantern !== mood.lantern || before.tyrant !== mood.tyrant)) relight();
}
