import { SCENES, SCENE_W, SCENE_H, SCENE_TALL_W, SCENE_TALL_H, FLAME_SPRITES } from "./scene-data.js";
import { rgb, RAMPS, STAGES, sceneLights, createField, readMap, mapRows, lightRows, shadeRows, spreadRows, flameOrder, arrivalRows, heatFlames, cleanPixels, createAir, stepAir, airPixels, lookOf, moodOf } from "./light.js";
import { LIFE_SPRITES, createLife, stepLife, lifeDraws } from "./scene-life.js";
import { createLights, turnInto, stepLights, stir, lightPixels, lightsOf, crowd } from "./lights.js";
import { createPane, P } from "./particles-view.js";

// Light, sparks, dust and whoever lives there (scene-life.js), over the dungeon scene: one small canvas in the scene's own pixels, behind the cards.
// Its styles are in atmosphere.css, which main.js loads last. Until the light is ready, or where a canvas can't be read, the plain scene
// shows. All the slow work runs in short slices between frames, so it can't hold up a tap.

const SLICE_MS = 5;
const TICK_MS = 80;
const SWELLS = [1, 1.07, 0.94], SWAYS = [0, 1, -1];    // the flicker frames: steady, flare, dip; and where the water has gone in each
const FLICKER = [[0, 260], [1, 90], [0, 170], [2, 110], [0, 320], [1, 130], [2, 80]];
const BEAT_MS = 600;                                  // in step with the health bar's low pulse
const SPREAD_MS = 60;                                 // one stage of a change of light, or one flame lit after another
const FLARE_MS = 190;                                 // how long a flame flares as it catches or changes colour
const LIFE = new URL("./assets/scenes/life.png", import.meta.url).href;

let canvas = null, ctx = null;
let place = null;          // { slug, tall, sheets, maps, flames }: the scene on screen
let mood = { lantern: 1, danger: false, tyrant: false };
let coming = mood;         // what it is about to be, and the parts of it that wait for their moment: "health", "tyrant"
const held = new Set();
let measuring = null;      // the light being worked out now
let shown = null;          // the lit frames on screen
let air = null;
let life = null;
let far = null, near = null;   // the small lights that float about: in the room behind the cards, and before them (lights.js)
const pane = createPane(() => document.body, "lights");
let spread = null;         // a change of light on its way over the room: { mix, to, turns, upto, last, at }
let caught = [];           // when each flame last caught fire, by the clock
let snuffed = null;        // the flames have been blown out: { at }, and the room is dark
let veils = null;
let timer = null, last = 0, clock = 0;
let build = 0;             // the newest lighting job; older ones stop
const ready = new Map();   // lit frames by scene and mood, newest last
const sources = new Map();
const pixelsOf = new Map();   // the same pictures once they are here, for what can't wait
const mapsOf = new Map();     // the light maps, one byte a pixel
const heated = new Map();     // flames.png and life.png in each ramp's colours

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

async function read(url, w, h) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const c = Object.assign(document.createElement("canvas"), { width: w || image.width, height: h || image.height });
  const x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(image, 0, 0);
  return x.getImageData(0, 0, c.width, c.height);
}

async function load(url, w, h) {
  const data = await read(url, w, h);
  cleanPixels(data.data);
  pixelsOf.set(url, data);
  return data;
}

// A scene's light map, or null where there is none to be had: the light is worked out without it then (light.js).
async function mapped(url, w, h) {
  if (!url) return null;
  if (!mapsOf.has(url)) mapsOf.set(url, read(url, w, h).then((image) => readMap(image.data)).catch(() => { mapsOf.delete(url); return null; }));
  return mapsOf.get(url);
}

// A sheet with its flames in the colours of a ramp, or null while it is still on its way.
function hot(url, ramp) {
  const key = `${url}|${ramp}`, data = pixelsOf.get(url);
  if (heated.has(key) || !data) return heated.get(key) ?? null;
  const c = Object.assign(document.createElement("canvas"), { width: data.width, height: data.height });
  c.getContext("2d").putImageData(ramp ? new ImageData(heatFlames(data.data, ramp), data.width, data.height) : data, 0, 0);
  heated.set(key, c);
  return c;
}

// Light one scene for one mood. Gives up as soon as a newer job starts.
async function light(slug, tall, m, url, mapUrl, flameUrl, job) {
  const key = keyOf(slug, tall, m);
  if (ready.has(key)) return ready.get(key);
  const [w, h] = size(tall);
  const [src, map] = await Promise.all([pixels(url, w, h), mapped(mapUrl, w, h), pixels(flameUrl), pixels(LIFE).catch(() => null)]);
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
  if (!await inSlices((a, b) => map ? mapRows(field, map, a, b, lights, look, spots, m) : lightRows(field, a, b, lights, look.dim))) return null;
  const memo = new Map();
  const frames = [];
  for (const [k, swell] of (reducedMotion() ? [1] : SWELLS).entries()) {
    const frame = new ImageData(w, h);
    if (!await inSlices((a, b) => shadeRows(field, src.data, frame.data, a, b, swell, memo, SWAYS[k]))) return null;
    frames.push(frame);
  }
  // The turns in which this light reaches each pixel: in a room that is lit already, and in one that was dark.
  const turns = new Uint8Array(w * h), order = flameOrder(spots), arrival = new Uint8Array(w * h);
  if (!await inSlices((a, b) => { spreadRows(field, turns, a, b); arrivalRows(field, turns, order, arrival, a, b); })) return null;
  const ramp = m.tyrant ? "blood" : look.flame;
  const water = (x, y) => x >= 0 && y >= 0 && x < w && y < h && src.data[(y * w + x) * 4] === 10;   // the scenes' void colour
  const set = { key, slug, tall, w, h, frames, dark: src, turns, order, arrival, ramp, spots, look, water };
  ready.set(key, set);
  if (ready.size > 4) ready.delete(ready.keys().next().value);
  return set;
}

// The tap that asked for new light is painted first. Only then does the work start.
const afterPaint = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0)));

function putUp(set) {
  const { slug, tall } = set;
  const moved = !shown || shown.slug !== slug || shown.tall !== tall;
  const before = spread?.mix ?? shown?.frames[0];
  shown = set;
  spread = null;
  if (moved) {
    canvas.width = set.w;
    canvas.height = set.h;
    veils = air = life = far = near = null;
    caught = set.spots.map(() => -Infinity);
  }
  if (!reducedMotion()) {
    if (moved && place.arriving) {   // a dark room: its flames catch one by one, and each brings its own light
      const at = clock + Math.max(0, place.arriving - performance.now()), last = Math.max(...set.order) + 1;
      snuffed = null;
      caught = set.order.map((n) => at + n * SPREAD_MS);
      spread = { mix: copyOf(set.dark), to: set, turns: set.arrival, upto: -1, last: last + STAGES - 3, at };
    } else if (!moved && before) spread = { mix: copyOf(before), to: set, turns: set.turns, upto: -1, last: STAGES - 1, at: clock };
  }
  canvas.closest("#scene").classList.add("lit");
  draw();
  run();
}
const copyOf = (image) => new ImageData(new Uint8ClampedArray(image.data.buffer.slice(0, image.width * image.height * 4)), image.width, image.height);

// The next stages of a spreading light, each copied over what it changes. The flames flare, so the light starts high too.
function spreadLight() {
  const upto = Math.min(spread.last, Math.floor((clock - spread.at) / SPREAD_MS));
  if (upto > spread.upto) {
    const { mix, to, turns } = spread;
    const out = new Uint32Array(mix.data.buffer), lit = new Uint32Array(to.frames.at(1)?.data.buffer ?? to.frames[0].data.buffer);
    for (let i = 0; i < turns.length; i++) if (turns[i] <= upto && turns[i] > spread.upto) out[i] = lit[i];
    spread.upto = upto;
  }
  if (clock >= spread.at + (spread.last + 1) * SPREAD_MS) spread = null;
}

// The flames answer the tyrant at once, in his colour; the light that belongs to them follows as soon as it is measured.
function flareUp() {
  if (!shown || spread || reducedMotion()) return;
  caught = shown.spots.map((_, i) => clock + (i % 2) * 40);
  requestAnimationFrame(draw);
}

// Called as the player goes down: the fall blows every flame out, and the room is left dark.
export function snuff() {
  if (!shown || !ctx || reducedMotion()) return;
  spread = null;
  snuffed = { at: performance.now() };
  far = near = null;                                       // the small lights go out with the flames
  pane.paint(() => {});
  draw();
}

// want: the mood to light for. One that is still on its way is only made ready.
async function relight(want = mood) {
  if (!place || !ctx) return;
  const job = ++build;
  const { slug, tall, sheets, maps, flames } = place;
  measuring = keyOf(slug, tall, want);
  // A scene lit for another mood is nearer the truth than an unlit one, so it stands in until the right one is done.
  const near = [...ready.values()].findLast((set) => set.slug === slug && set.tall === tall);
  if (near && (!shown || shown.slug !== slug || shown.tall !== tall)) putUp(near);
  await afterPaint();
  if (job !== build) return;
  try {
    const set = await light(slug, tall, want, sheets(slug, tall), maps?.(slug, tall), flames, job);
    if (!set || job !== build) return;
    measuring = null;
    if (snuffed || set.key !== keyOf(slug, tall, mood)) return;   // landMood() asks again when its moment comes
    if (set !== shown) putUp(set);
    // Light the next scene now, so the descent opens on it.
    const next = SCENES[SCENES.findIndex((s) => s.slug === slug) + 1];
    if (next) await light(next.slug, tall, { ...mood, tyrant: false }, sheets(next.slug, tall), maps?.(next.slug, tall), flames, job).catch(() => {});
  } catch {   // no canvas or no picture: keep the plain scene
    if (job !== build) return;
    measuring = null;
    canvas.closest("#scene")?.classList.remove("lit");
    shown = spread = null;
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
  // The flames are ahead of the light they give: they turn as soon as the mood does.
  const ramp = RAMPS[shown.ramp], burning = mood.tyrant ? "blood" : shown.look.flame;
  const flames = hot(place.flames, burning), cold = hot(LIFE, ""), warm = hot(LIFE, burning), glass = hot(LIFE, mood.tyrant ? "blood" : "glass");
  // sheet: warm ones burn in the light's colour, cold ones keep their own
  const put = (sheet, name, f, x, y, x0 = -99, x1 = 999) => {
    const s = LIFE_SPRITES[name], from = Math.max(0, x0 - x), to = Math.min(s.w, x1 - x);
    if (sheet && to > from) ctx.drawImage(sheet, s.x + f * s.w + from, s.y, to - from, s.h, x + from, y, to - from, s.h);
  };
  if (snuffed) {   // dark, with a thread of smoke where each flame was
    ctx.putImageData(shown.dark, 0, 0, 0, 0, shown.w, shown.h);
    const k = Math.floor((performance.now() - snuffed.at) / 80);
    if (k < 3) shown.spots.forEach((f) => { const s = FLAME_SPRITES[f.kind]; put(cold, "smoke", k, f.x + (s.w >> 1) - 3, f.y + s.h - 8 - k * 2); });
    return;
  }
  if (spread) spreadLight();
  let t = clock % FLICKER.reduce((n, [, ms]) => n + ms, 0), frame = 0;
  for (const [i, ms] of FLICKER) { if (t < ms) { frame = i; break; } t -= ms; }
  ctx.putImageData(spread?.mix ?? shown.frames[frame] ?? shown.frames[0], 0, 0);
  const moving = life && !reducedMotion() ? lifeDraws(life) : { back: [], runs: [], front: [] };
  moving.back.forEach(([name, ...at]) => put(name.startsWith("panes") ? glass : name.startsWith("banner") ? warm : cold, name, ...at));
  for (const [x, y, w, step, h] of moving.runs) { ctx.fillStyle = rgb(ramp[step]); ctx.fillRect(x, y, w, h); }
  if (mood.danger && !(spread && clock < spread.at)) {
    veils ??= dangerVeils();
    const { c, left, top } = veils[clock % BEAT_MS < BEAT_MS / 2 ? 0 : 1];
    ctx.drawImage(c, left, top);
  }
  shown.spots.forEach((f, i) => {
    const s = FLAME_SPRITES[f.kind], since = clock - caught[i];
    if (since < 0) return;   // not lit yet
    if (since < FLARE_MS && warm) {
      const big = LIFE_SPRITES[`flare_${f.kind}`];
      return put(warm, `flare_${f.kind}`, Math.floor(since / 60) % big.frames, f.x + ((s.w - big.w) >> 1), f.y + s.h - big.h);
    }
    const step = Math.floor(clock / (90 + (i * 13) % 35) + i * 1.7) % s.frames;   // no two flames in step
    if (flames) ctx.drawImage(flames, step * s.w, s.y, s.w, s.h, f.x, f.y, s.w, s.h);
  });
  if (far && !reducedMotion()) for (const [x, y, w, h, colour] of lightPixels(far)) { ctx.fillStyle = colour; ctx.fillRect(x, y, w, h); }
  if (air && !spread && !reducedMotion()) for (const [x, y, n, colour] of airPixels(air, shown.ramp)) { ctx.fillStyle = rgb(colour); ctx.fillRect(x, y, n, 1); }
  moving.front.forEach(([name, ...at]) => put(cold, name, ...at));
}

// The small lights: they come when the room is lit, and turn to embers while a tyrant is in it. Those before the cards keep off the dock.
let looked = 0;               // ticks since the prices on the cards were last looked for
function floatAbout(dt) {
  if (spread || snuffed) return;
  const kind = lightsOf(shown.slug, mood.tyrant);
  if (!far) {
    const room = { left: 4, top: 6, right: shown.w - 4, bottom: shown.h - 4 };
    far = createLights(kind, room, crowd(room, 6500, 12, 26), Date.now());
  }
  if (!near && pane.ready()) {
    const dock = document.querySelector("#app .hud")?.getBoundingClientRect().top ?? innerHeight * 0.8;
    const air = { left: 3, top: 26, right: innerWidth / P - 3, bottom: dock / P - 8 };
    near = createLights(kind, air, crowd(air, 6400, 7, 18), Date.now() + 1);
  }
  if (near && looked-- <= 0) {
    looked = 6;
    near.avoid = [...document.querySelectorAll("#app .cost")].map((el) => el.getBoundingClientRect()).filter((r) => r.width).map((r) => ({ left: r.left / P, top: r.top / P, right: r.right / P, bottom: r.bottom / P }));
  }
  for (const lights of [far, near]) if (lights) { turnInto(lights, kind); stepLights(lights, dt); }
  if (near) pane.paint((draw) => lightPixels(near).forEach(draw));
}
// Something happens at a point of the window (CSS px): the lights near it shy away. reach: how far it is felt, force: how hard.
export function startle(x, y, reach = 110, force = 60) {
  if (!shown || reducedMotion()) return;
  if (near) stir(near, x / P, y / P, reach / P, force);
  const r = far && canvas.getBoundingClientRect(), k = r && r.width / shown.w;
  if (k) stir(far, (x - r.left) / k, (y - r.top) / k, reach / k, (force * P) / k);
}

function tick() {
  timer = null;
  if (document.hidden || !shown || reducedMotion()) return;
  const now = performance.now(), dt = Math.min(200, now - last);
  last = now;
  clock += dt;
  life ??= createLife(shown.slug, shown.tall, Date.now());
  if (!spread && !snuffed) stepLife(life, dt, mood.tyrant);
  air ??= createAir(shown.look.air, shown.w, shown.h, shown.spots.map((f) => ({ ...f, w: FLAME_SPRITES[f.kind].w })), Date.now(), shown.water);
  stepAir(air, dt / 1000, mood.tyrant ? 2.5 : 1);
  floatAbout(dt / 1000);
  requestAnimationFrame(draw);
  timer = setTimeout(tick, spread ? SPREAD_MS : TICK_MS);
}

function run() {
  if (reducedMotion()) return;
  if (timer) { if (!spread) return; clearTimeout(timer); } else last = performance.now();
  timer = setTimeout(tick, spread ? SPREAD_MS : TICK_MS);
}

// Called by scene-view.js whenever it paints a scene. sheets(slug, tall) gives a scene's picture and maps(slug, tall) its light map. arriving: when the
// player lands in it (performance.now), if it is new and its flames are still to be lit.
export function lightScene(stage, scene) {
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.className = "scene-air";
    ctx = canvas.getContext?.("2d") ?? null;
    if (!ctx) return;
    stage.append(canvas);
    document.addEventListener("visibilitychange", () => { if (!document.hidden && shown) run(); });
    window.addEventListener("resize", () => { veils = near = null; });
    window.addEventListener("pointerdown", (e) => startle(e.clientX, e.clientY), { passive: true, capture: true });
    window.matchMedia?.("(prefers-reduced-motion: reduce)").addEventListener?.("change", () => { if (shown) { draw(); run(); } });
  }
  if (!ctx) return;
  place = scene;
  if (shown && (shown.slug !== scene.slug || shown.tall !== scene.tall)) stage.closest("#scene").classList.remove("lit");
  snuffed = null;
  relight();
}

// Called after each render. The light only answers big moments: health lost by the quarter, and the tyrant. It answers what
// is seen, not the tap: the effects hold a part of it back (holdMood) until the blow lands, he falls, or his card is turned up.
export function setMood(game) {
  coming = moodOf(game);
  held.clear();
  queueMicrotask(landMood);
}
export function holdMood(part) {
  held.add(part);
  if (place && lightOf(coming) !== lightOf(mood)) relight(coming);   // worked out meanwhile, so that it is there in time
}
const lightOf = (m) => `${m.lantern}|${m.tyrant}`;
export function landMood(part) {
  held.delete(part);
  const before = mood;
  mood = { lantern: held.size ? mood.lantern : coming.lantern, danger: held.has("health") ? mood.danger : coming.danger, tyrant: held.has("tyrant") ? mood.tyrant : coming.tyrant };
  if (!place) return;
  if (before.tyrant !== mood.tyrant) flareUp();
  if (lightOf(before) !== lightOf(mood) && measuring !== keyOf(place.slug, place.tall, mood)) relight();
}
