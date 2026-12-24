// Flashes for the effects layer: a one-frame screen tint, the pixel "solid silhouette" hit flash and
// a hard-edged ring burst. fx.js decides when to call them; this module only draws.
//
// Skipping: this module keeps its own timers and WAAPI animations. skipFlashes() clears the timers
// (so a delayed flash never lands), finishes every animation (so a struck sprite gets its own look
// back at once) and empties the layer. fx.js calls it from its own skip listener; this module adds no
// listeners of its own. Calling it twice does no harm.
//
// Safety (WCAG 2.3.1): a flash big enough to count goes through canFlash(), which allows at most 3
// in any 1000 ms across the whole screen. Big enough means every screen tint, and any hit flash or
// ring whose box covers at least LARGE_FLASH_AREA CSS px² (about 141x141: WCAG's 25% of a 10° field at a
// phone's ~30 cm viewing distance; the familiar 341x256 is for a desktop screen at 60 cm).
// A card sprite or the weapon mini card is well below that and skips the limiter, so a potion's flash
// can never starve the heavy hit's tint. A screen tint is one frame (60 ms) at no more than 0.35
// opacity, lilac by default (a white tint at 0.35 would be too big a luminance step).
// Under prefers-reduced-motion there is no screen tint and no hit flash at all, and a ring is one
// still outline that is shown and then cut (no fade, no partial opacity).
//
// Pixel rules: every colour is a palette hex, frames switch with hard steps, nothing is ever drawn at
// partial opacity except the screen tint itself.
//
// Everything sits on #fx-flash, a fixed layer that ignores the pointer, just above fx.js's #fx. Every
// style the module needs is set inline, so it needs no stylesheet. No document access at import
// time, so node can load this file for the tests.

export const P = 2;                       // one art pixel, in CSS px (same as fx.js)
export const FLASH_COLORS = {
  ink: "#1b0f22", night: "#241530", dusk: "#3a2347", plum: "#59406a", mauve: "#5b4a72",
  lavender: "#8a78a0", lilac: "#b9a9cc", bone: "#dccfb6", ivory: "#f6eedb", white: "#fffaf0",
  wine: "#4a1a2c", blood: "#74283b", crimson: "#9c3d4c", scarlet: "#c8424f", ember: "#f2907f"
};
const C = FLASH_COLORS;

export const FLASH_LIMIT = 3;             // flashes allowed...
export const FLASH_WINDOW_MS = 1000;      // ...in any window this long
export const MAX_SCREEN_OPACITY = 0.35;
export const SCREEN_FLASH_MS = 60;        // about one frame of the art's animation
// Flashes at least this big (CSS px²) count against the limiter: 25% of a 10° field at phone viewing
// distance, about 341 x 256 CSS px. Screen tints always count.
export const LARGE_FLASH_AREA = 20000;
const FRAME_MS = 50;                      // three display frames: short, but still seen on a busy phone

// Ring colours fade towards the dark end of their own family, so a ring never turns grey.
const DARKER = {
  white: "lilac", ivory: "bone", bone: "lavender", lilac: "lavender", lavender: "plum", mauve: "dusk",
  plum: "dusk", dusk: "night", night: "ink", ink: "ink", ember: "scarlet", scarlet: "crimson",
  crimson: "blood", blood: "wine", wine: "night"
};

// ---------- pure helpers (tested under node) ----------

// A palette key or one of the palette's hex values; anything else falls back so no stray colour shows.
export function paletteColor(color, fallback = "white") {
  if (typeof color === "string") {
    if (C[color]) return C[color];
    const hex = color.toLowerCase();
    if (Object.values(C).includes(hex)) return hex;
  }
  return C[fallback] || C.white;
}

export function paletteKey(color) {
  const hex = paletteColor(color);
  return Object.keys(C).find((k) => C[k] === hex);
}

export function clampOpacity(o) {
  const n = Number(o);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(n, MAX_SCREEN_OPACITY);
}

// Times of the flashes let through, newest last. A sliding window, not a fixed second, so 3 at the
// end of one second and 3 at the start of the next can't add up to 6.
let flashTimes = [];

export function canFlash(now = clock()) {
  flashTimes = flashTimes.filter((t) => now - t < FLASH_WINDOW_MS);
  if (flashTimes.length >= FLASH_LIMIT) return false;
  flashTimes.push(now);
  return true;
}

// How many more flashes the window would let through right now, without using one.
export function flashesLeft(now = clock()) {
  return Math.max(0, FLASH_LIMIT - flashTimes.filter((t) => now - t < FLASH_WINDOW_MS).length);
}

export function resetFlashLimiter() { flashTimes = []; }

// Area in CSS px² of a DOMRect-like box, or of an element's bounding box. 0 when it can't be read.
export function flashArea(target) {
  let box = target;
  if (target && typeof target.getBoundingClientRect === "function") {
    try { box = target.getBoundingClientRect(); } catch { box = null; }
  }
  const w = Number(box?.width), h = Number(box?.height);
  return Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0 ? w * h : 0;
}

// Does a flash on this box or element count against the 3-per-second limit?
export function isLargeFlash(target) {
  return flashArea(target) >= LARGE_FLASH_AREA;
}

// Pixels on the outline of a circle of radius r (art pixels), centred on 0,0: the midpoint circle,
// so every step of the ring is a clean one-pixel staircase with no doubled corners.
export function ringPixels(r) {
  r = Math.max(0, Math.round(r));
  if (r === 0) return [[0, 0]];
  const seen = new Set(), out = [];
  const put = (x, y) => { const k = `${x},${y}`; if (!seen.has(k)) { seen.add(k); out.push([x, y]); } };
  let x = r, y = 0, d = 1 - r;
  while (x >= y) {
    for (const [a, b] of [[x, y], [y, x], [-y, x], [-x, y], [-x, -y], [-y, -x], [y, -x], [x, -y]]) put(a, b);
    y += 1;
    if (d < 0) d += 2 * y + 1;
    else { x -= 1; d += 2 * (y - x) + 1; }
  }
  return out;
}

// Radii for each step of a ring, from `from` to `to` art pixels, whole numbers, always growing.
export function ringRadii(from, to, steps = 4) {
  const n = Math.max(1, Math.round(steps));
  const out = [];
  for (let i = 0; i < n; i++) {
    const r = Math.round(from + ((to - from) * i) / Math.max(1, n - 1));
    out.push(Math.max(r, (out[i - 1] ?? -1) + 1));
  }
  return out;
}

// A ring `thick` art pixels wide, r at its outer edge, with no gaps between its circles.
export function bandPixels(r, thick = 1) {
  if (thick <= 1) return ringPixels(r);
  const out = [];
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = Math.hypot(x, y);
    if (d < r + 0.5 && d >= r + 0.5 - thick) out.push([x, y]);
  }
  return out;
}

// Ring pixels in angle order, counter-clockwise from 3 o'clock (screen y grows downwards, so this
// runs clockwise on screen). Every pixel of a midpoint circle has its own angle.
export function ringPixelsByAngle(r) {
  const ang = ([x, y]) => { const a = Math.atan2(y, x); return a < 0 ? a + 2 * Math.PI : a; };
  return ringPixels(r).map((p) => [p, ang(p)]).sort((a, b) => a[1] - b[1]).map(([p]) => p);
}

// The 8 rays of a ring of radius r: two-pixel spokes on the compass points, each with exactly one
// empty pixel between it and the ring. Cardinal rays start at r + 2 (the ring reaches r on the axes).
// Diagonal rays start two steps past the ring's own furthest pixel along the diagonal, m, so
// (m + 1, m + 1) stays empty and the ray never touches or floats off the ring, whatever r is.
export function rayPixels(r) {
  r = Math.max(0, Math.round(r));
  let m = 0;
  for (const [x, y] of ringPixels(r)) if (x > 0 && y > 0) m = Math.max(m, Math.min(x, y));
  const g = r + 2, d = m + 2;
  const out = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) out.push([dx * g, dy * g], [dx * (g + 1), dy * (g + 1)]);
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) out.push([sx * d, sy * d], [sx * (d + 1), sy * (d + 1)]);
  return out;
}

// One frame of a ring burst: { r, color, pixels } for each step. The first step is a white-hot core,
// the middle steps the ring's colour with 8 rays, the last a broken darker ring as it dies: every
// other pixel in angle order, so straight and 45° runs break up the same way. thick: a shock ring, that many art
// pixels wide as it leaves, and one less with each step, down to two.
export function ringFrames(fromR, toR, color = "lilac", steps = 4, rays = true, thick = 1) {
  const key = paletteKey(color);
  const radii = ringRadii(fromR, toR, steps);
  return radii.map((r, i) => {
    const last = i === radii.length - 1 && radii.length > 1;
    const first = i === 0 && radii.length > 2;
    let pixels = last ? ringPixelsByAngle(r).filter((_, k) => k % 2 === 0) : bandPixels(r, Math.max(Math.min(thick, 2), thick - i));
    if (rays && !first && !last) pixels = pixels.concat(rayPixels(r));
    const tone = first ? "white" : last ? DARKER[key] : key;
    return { r, color: C[tone], pixels };
  });
}

// ---------- the layer, timers and skipping ----------
let layer = null;
let defs = null;
const timers = new Set();
const anims = new Set();
let lastHit = new WeakMap();              // element -> its running hit flash, so two hits don't stack

const hasDom = () => typeof document !== "undefined" && !!document.body;
const reducedMotion = () => {
  try { return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches; }
  catch { return false; }
};
function clock() { return typeof performance !== "undefined" ? performance.now() : Date.now(); }

function getLayer() {
  // Kept last in <body> while it is empty, so it lies over fx.js's #fx (same z-index) even if #fx came later.
  if (layer?.isConnected) {
    if (!layer.firstChild && document.body.lastElementChild !== layer) document.body.appendChild(layer);
    return layer;
  }
  layer = document.createElement("div");
  layer.id = "fx-flash";
  layer.setAttribute("aria-hidden", "true");
  Object.assign(layer.style, { position: "fixed", inset: "0", zIndex: "6", pointerEvents: "none", overflow: "hidden" });
  document.body.appendChild(layer);
  return layer;
}

function later(ms, fn) {
  if (!ms) { fn(); return null; }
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

// Skip: timers stop (nothing delayed lands later), moving parts jump to their end (a struck sprite
// loses its flash), the layer empties and the hit bookkeeping is forgotten. The filter <svg> stays:
// it is an invisible 0x0 element and the next flash reuses it.
export function skipFlashes() {
  timers.forEach(clearTimeout);
  timers.clear();
  anims.forEach((a) => { try { a.finish(); } catch { try { a.cancel(); } catch { /* already gone */ } } });
  anims.clear();
  lastHit = new WeakMap();
  if (layer) layer.replaceChildren();
}

// ---------- reading the page ----------

// The newest monster fight copy on the page (fight-view.js), skipping one that is already fading out.
export function findMonsterGhost() {
  if (!hasDom()) return null;
  const all = [...document.body.querySelectorAll(".grunt-ghost")].filter((g) => !g.classList.contains("leaving"));
  return all.length ? all[all.length - 1] : null;
}

const isMonsterGhost = (el) => !!el.classList?.contains("grunt-ghost");

// On a monster fight copy, flash the skeleton, not the whole card: a card-sized slab reads as a
// glitch. Anything else (a sprite passed in directly, the weapon mini card) is flashed itself.
function flashTarget(el, whole) {
  if (whole || !isMonsterGhost(el)) return el;
  return el.querySelector?.("[data-fx-sprite], .grunt-sprite") || el;
}

// SVG filters that paint an element's shape in one palette colour, keeping its outline and holes.
// sRGB so the flood colour comes out as exactly the palette's hex.
function silhouette(key) {
  const id = `fx-flash-${key}`;
  if (!defs?.isConnected) {
    defs = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    defs.setAttribute("aria-hidden", "true");
    defs.setAttribute("width", "0");
    defs.setAttribute("height", "0");
    defs.style.position = "absolute";   // not display:none, which switches the filters off in some browsers
    defs.style.pointerEvents = "none";
    document.body.appendChild(defs);
  }
  if (!defs.querySelector(`#${id}`)) {
    defs.insertAdjacentHTML("beforeend",
      `<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">` +
      `<feFlood flood-color="${C[key]}"/><feComposite in2="SourceAlpha" operator="in"/></filter>`);
  }
  return `url(#${id})`;
}

// ---------- the effects ----------

// A one-frame tint over the whole screen, for big moments: a heavy hit (scarlet), losing (blood), a
// win (lilac). Always counts against the limiter. opts: opacity (default 0.28, never above 0.35),
// ms (default 60, kept to 50-70), delay (ms), into (another layer to draw it on). Returns the tint
// element, or null when it is not drawn or a delay is given (it is drawn later).
export function screenFlash(color = "lilac", opts = {}) {
  if (!hasDom() || reducedMotion()) return null;
  const hex = paletteColor(color, "lilac");
  const opacity = clampOpacity(opts.opacity ?? 0.28);
  const ms = Math.min(70, Math.max(50, opts.ms ?? SCREEN_FLASH_MS));
  if (!opacity) return null;
  let el = null;
  const draw = () => {
    if (reducedMotion() || !canFlash()) return;   // checked when it lands, so a delayed flash counts at the right time
    el = document.createElement("div");
    el.className = "fx-flash-tint";
    Object.assign(el.style, { position: "absolute", inset: "0", background: hex, opacity: "0", pointerEvents: "none" });
    (opts.into ?? getLayer()).appendChild(el);
    // steps(1, end) holds the tint for the whole frame, then cuts to nothing: one frame, no fade.
    const a = animate(el, [{ opacity }, { opacity: 0 }], { duration: ms, easing: "steps(1, end)", fill: "forwards" });
    const gone = () => el.remove();
    if (a) { a.addEventListener?.("finish", gone); a.addEventListener?.("cancel", gone); } else later(ms, gone);
  };
  later(opts.delay || 0, draw);
  return el;
}

// The classic hit flash: the struck thing turns into a solid palette-colour silhouette for one art
// frame, then back. Given a monster fight copy (.grunt-ghost) it flashes the skeleton
// sprite inside, unless opts.whole; given anything else (a sprite element, the weapon mini card) it
// flashes that element itself. opts: color (a palette key or hex, default white; e.g. ember,
// lavender, lilac), blinks (1 or 2), frameMs (50), whole, delay (ms). Only a flash whose element
// covers LARGE_FLASH_AREA or more uses limiter slots (one per blink; a second blink is dropped if no
// slot is left). Under reduced motion it draws nothing and returns null. Returns the flashed element.
export function hitFlash(el, opts = {}) {
  if (!hasDom() || !el?.isConnected || reducedMotion()) return null;
  const target = flashTarget(el, opts.whole);
  const key = paletteKey(opts.color ?? "white");
  const draw = () => {
    if (!target.isConnected || reducedMotion()) return;
    lastHit.get(target)?.cancel();
    const wanted = Math.min(2, Math.max(1, Math.round(opts.blinks ?? 1)));
    let blinks = wanted;
    if (isLargeFlash(target)) {
      blinks = 0;
      while (blinks < wanted && canFlash()) blinks += 1;
    }
    if (!blinks) return;
    const on = silhouette(key);
    const frame = Math.max(16, opts.frameMs ?? FRAME_MS);
    // Each keyframe holds until the next (steps(1, end) per keyframe): on, off, on, off.
    const hold = (filter, offset) => ({ filter, offset, easing: "steps(1, end)" });
    // One blink: on, then the animation ends. Two: on, off, on. Ending gives the element its own look back.
    const segs = blinks * 2 - 1;
    const frames = [];
    for (let i = 0; i < segs; i++) frames.push(hold(i % 2 ? "none" : on, i / segs));
    frames.push(hold("none", 1));
    const a = animate(target, frames, { duration: frame * segs, easing: "linear" });
    if (a) lastHit.set(target, a);
  };
  later(opts.delay || 0, draw);
  return target;
}

// A hard pixel ring that bursts out from a point in a few whole steps: around the weapon slot when it
// takes a blow, at the end of the health bar on a heal. rect: a DOMRect-like box (the ring starts just
// outside it) or a point { x, y }. opts: from/to radius in art pixels, steps (4), frameMs (50), rays,
// thick (1), delay (ms). Frames swap whole (no fades). A ring whose box is LARGE_FLASH_AREA or more takes one
// limiter slot; normal rings are far smaller and skip it. Under reduced motion: one still outline in
// the ring's colour, shown for 320 ms and then cut.
export function ringFlash(rect, color = "lilac", opts = {}) {
  if (!hasDom() || !rect) return null;
  const w = rect.width || 0, h = rect.height || 0;
  const cx = (rect.left ?? rect.x ?? 0) + w / 2;
  const cy = (rect.top ?? rect.y ?? 0) + h / 2;
  const from = Math.round(opts.from ?? (Math.max(w, h) / 2 / P + 1));
  const to = Math.round(opts.to ?? from + 8);
  const steps = opts.steps ?? 4;
  const frameMs = opts.frameMs ?? 50;
  const quiet = reducedMotion();
  const frames = quiet ? ringFrames(from, from, color, 1, false) : ringFrames(from, to, color, steps, opts.rays !== false, opts.thick);
  const reach = Math.max(...frames.flatMap((f) => f.pixels.map(([x, y]) => Math.max(Math.abs(x), Math.abs(y))))) + 1;
  const size = reach * 2 + 1;
  const svgOf = (f) => {
    let dots = "";
    for (const [x, y] of f.pixels) dots += `M${x + reach} ${y + reach}h1v1h-1z`;
    return `<svg viewBox="0 0 ${size} ${size}" width="${size * P}" height="${size * P}" shape-rendering="crispEdges" fill="${f.color}" style="display:block"><path d="${dots}"/></svg>`;
  };
  const snapPx = (v) => Math.round(v / P) * P;
  let el = null;
  const draw = () => {
    if (isLargeFlash({ width: size * P, height: size * P }) && !canFlash()) return;
    el = document.createElement("div");
    el.className = "fx-flash-ring";
    Object.assign(el.style, { position: "absolute", left: `${snapPx(cx - reach * P - P / 2)}px`, top: `${snapPx(cy - reach * P - P / 2)}px`,
      width: `${size * P}px`, height: `${size * P}px`, imageRendering: "pixelated", pointerEvents: "none" });
    getLayer().appendChild(el);
    if (quiet) {
      // A hard cut, not a fade: fully there, then gone.
      el.innerHTML = svgOf(frames[0]);
      later(320, () => el.remove());
      return;
    }
    frames.forEach((f, i) => later(i * frameMs, () => { if (el.isConnected) el.innerHTML = svgOf(f); }));
    later(frames.length * frameMs, () => el.remove());
  };
  later(opts.delay || 0, draw);
  return el;
}

// The monster that was just struck, flashed: the newest fight copy's skeleton. Returns it, or null.
export function flashMonster(opts = {}) {
  const ghost = findMonsterGhost();
  return ghost ? hitFlash(ghost, opts) : null;
}
