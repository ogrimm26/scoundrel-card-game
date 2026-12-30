// Draws the particles (particles.js) on one canvas, a dot to an art pixel. It only runs while something is in the air: about thirty pictures a
// second like the rest of the effects, or half that while there is nothing but the quiet light of a card. It thins itself out on a phone
// that can't keep up.
import { createSwarm } from "./particles.js";

export const P = 2;                       // one art pixel, in CSS px (fx.js)
const FRAME = 30, CALM = 64, LONG = 60;   // ms between two pictures, and between two calm ones; and how late one may be before it counts as slow
const LIVELY = 2200;                      // how long after a throw it runs at full speed

// "#rrggbb" as the four bytes of a pixel; "#rrggbbaa" where something shows through (lights.js).
const inks = new Map();
function inkOf(hex) {
  if (!inks.has(hex)) inks.set(hex, new Uint32Array(new Uint8Array([1, 3, 5, 7].map((i) => i < hex.length ? parseInt(hex.slice(i, i + 2), 16) : 255)).buffer)[0]);
  return inks.get(hex);
}

const still = () => typeof window === "undefined" || !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// A canvas that takes runs of pixels, [x, y, width, height, "#rrggbb"]. host: a function that gives the element it lies in. That may be emptied:
// the canvas finds its way back.
export function createPane(host, name = "fx-particles") {
  let canvas = null, ctx = null, image = null, dots = null, dirty = null;
  return {
    get width() { return canvas?.width ?? 0; },
    get height() { return canvas?.height ?? 0; },
    // In its place and as big as the window. Whether it can be drawn on.
    ready() {
      const into = host(), w = Math.ceil(window.innerWidth / P), h = Math.ceil(window.innerHeight / P);
      if (!into) return false;
      if (!canvas) {
        canvas = document.createElement("canvas");
        canvas.className = name;
        canvas.setAttribute("aria-hidden", "true");
        ctx = canvas.getContext?.("2d") ?? null;
      }
      if (!ctx) return false;
      if (canvas.parentNode !== into) into.appendChild(canvas);
      // A phone's window can be a few pixels wider for a moment, while the page shakes: that is no reason for a new canvas.
      if (w > canvas.width || h > canvas.height || canvas.width > w + 20 || canvas.height > h + 60) {
        Object.assign(canvas, { width: w, height: h });
        Object.assign(canvas.style, { width: `${w * P}px`, height: `${h * P}px` });
        image = ctx.createImageData(w, h);
        dots = new Uint32Array(image.data.buffer);
        dirty = null;
      }
      return true;
    },
    // each(draw) calls draw with every run. The pixels are written into one picture, and only the part of it that has changed since the
    // last is put on the canvas.
    paint(each) {
      if (!ctx) return;
      const { width: W, height: H } = canvas, was = dirty;
      if (was) for (let y = was[1]; y < was[3]; y++) dots.fill(0, y * W + was[0], y * W + was[2]);
      let x0 = W, y0 = H, x1 = 0, y1 = 0;
      each(([x, y, w, h, c]) => {
        const l = Math.max(0, x), t = Math.max(0, y), r = Math.min(W, x + w), b = Math.min(H, y + h);
        if (l >= r || t >= b) return;
        const ink = inkOf(c);
        for (let j = t; j < b; j++) for (let i = l; i < r; i++) dots[j * W + i] = ink;
        if (l < x0) x0 = l; if (t < y0) y0 = t; if (r > x1) x1 = r; if (b > y1) y1 = b;
      });
      dirty = x1 > x0 ? [x0, y0, x1, y1] : null;
      const all = was && dirty ? [Math.min(was[0], x0), Math.min(was[1], y0), Math.max(was[2], x1), Math.max(was[3], y1)] : was ?? dirty;
      if (all) ctx.putImageData(image, 0, 0, all[0], all[1], all[2] - all[0], all[3] - all[1]);
    }
  };
}

// host: as above.
export function createSpray(host) {
  const swarm = createSwarm(), pane = createPane(host);
  let next = null, last = 0, lively = 0, share = 1, slow = 0;
  const paint = () => pane.paint(swarm.each);
  // The next picture. A timer waits out most of the time between two, so the page isn't woken for nothing.
  function book() {
    const wait = performance.now() < lively ? FRAME : CALM;
    next = setTimeout(() => { next = null; requestAnimationFrame(turn); }, wait - 14);
  }
  function turn(now) {
    if (next || !swarm.size) return;
    const gone = Math.max(0, now - last);
    // A phone that keeps falling behind gets half as many from now on.
    if (now < lively) { if (gone > LONG && gone < 1000) { if (++slow > 12) { share = 0.5; slow = 0; } } else if (slow) slow -= 0.25; }
    last = now;
    swarm.step(Math.min(0.07, gone / 1000), pane.width, pane.height);
    paint();
    if (swarm.size) book();
  }
  return {
    // Before the first throw: the canvas is made and has drawn once, so no tap waits for it.
    warm() { if (!still() && pane.ready()) paint(); },
    // list: particles, in art px of the window. calm: light that a card gives off while nothing happens.
    add(list, calm = false) {
      if (!list.length || still() || document.hidden || !pane.ready()) return;
      const idle = !swarm.size, now = performance.now();
      if (!calm) lively = now + LIVELY;
      swarm.add(share < 1 ? list.filter((_, i) => i % 2 === 0) : list);
      if (idle) { last = now; if (!next) book(); }
    },
    clear() {
      swarm.clear();
      if (next) clearTimeout(next);
      next = null;
      paint();
    },
    get size() { return swarm.size; }
  };
}
