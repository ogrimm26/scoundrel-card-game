// Particles: sparks, embers, drops, dust and light, by the hundred. This module says what is thrown, how it flies and which pixels it is at a
// moment; particles-view.js draws it on one canvas, and fx.js says when. It touches no page, so it can be tested.
//
// Everything is measured in art pixels of the screen (2 CSS px) and in seconds. A particle is
//   { x, y, vx, vy, life, ramp }   where, how fast, how long, and its colours from hot to cold: it steps down them as it ages, and never fades
// and may have
//   wait     seconds before it is there            fall    how hard it is pulled down (less than nothing: it rises)
//   drag     how soon the air stops it             sway    how far it rocks from side to side, in px a second
//   tail     a streak behind it, in seconds of its flight, no longer than `reach`        size    1, or 2 or 3 while it is young
//   floor    the height it comes down on, and hops: how often it bounces there before it lies still
//   to       [x, y]: it is drawn in there and is gone when it arrives
//   star     it opens into a small cross in the middle of its life
import { hasRunes } from "./weapon.js";

// Colours of the game's own (fx.js: FX_PALETTE, tools/cards/STYLE.md), each from hot to cold.
export const GLOWS = {
  spark: ["#fffaf0", "#fffaf0", "#f6e3a4", "#f6e3a4", "#f2907f", "#f2907f", "#c8424f", "#9c3d4c"],
  steel: ["#fffaf0", "#dff0ff", "#dff0ff", "#7fa9dc", "#7fa9dc", "#3b5488"],
  rune: ["#fffaf0", "#dcc6ff", "#dcc6ff", "#a874f0", "#a874f0", "#4b2c86"],
  gold: ["#fffaf0", "#f6e3a4", "#f6e3a4", "#cba352", "#cba352", "#8e6a34"],
  blood: ["#f2907f", "#f2907f", "#c8424f", "#c8424f", "#9c3d4c", "#74283b"],
  potion: ["#fffaf0", "#f2907f", "#f2907f", "#c8424f", "#c8424f", "#9c3d4c"],
  spade: ["#fffaf0", "#f6e3a4", "#f6e3a4", "#f2907f", "#f2907f", "#c8424f", "#9c3d4c", "#5d3f70"],
  club: ["#fffaf0", "#f6e3a4", "#f6e3a4", "#f2907f", "#f2907f", "#c8424f", "#9c3d4c", "#4a5b78"],
  soul: ["#fffaf0", "#dcc6ff", "#b9a9cc", "#b9a9cc", "#8a78a0", "#59406a"],
  bone: ["#f6eedb", "#dccfb6", "#dccfb6", "#a08f8c", "#5d5a73", "#3a2347"],
  dust: ["#a08f8c", "#a08f8c", "#5d5a73", "#5d5a73", "#5b4a72", "#3a2347"],
  grey: ["#b9a9cc", "#5d5a73", "#5d5a73", "#5b4a72", "#3a2347"]
};
const UP = -Math.PI / 2;

// ---- how they fly ----
export function stepParticle(p, dt) {
  if (p.wait > 0) { p.wait -= dt; return true; }
  p.age = (p.age ?? 0) + dt;
  if (p.age >= p.life) return false;
  if (p.to) {   // drawn in: slowly at first, then faster and faster
    const t = p.age / p.life, k = t * t * t, [x, y] = p.to;
    p.x0 ??= p.x; p.y0 ??= p.y;
    p.vx = (p.x0 + (x - p.x0) * k - p.x) / dt; p.vy = (p.y0 + (y - p.y0) * k - p.y) / dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    return true;
  }
  if (p.lies) return true;
  const slow = p.drag ? Math.exp(-p.drag * dt) : 1;
  p.vx *= slow;
  p.vy = p.vy * slow + (p.fall ?? 0) * dt;
  p.x += (p.vx + (p.sway ? Math.sin(p.age * 5 + (p.phase ?? 0)) * p.sway : 0)) * dt;
  p.y += p.vy * dt;
  if (p.floor !== undefined && p.y >= p.floor && p.vy > 0) {
    p.y = p.floor;
    if (p.hops > 0 && p.vy > 24) { p.hops -= 1; p.vy *= -0.42; p.vx *= 0.62; } else { p.lies = true; p.vx = p.vy = 0; }
  }
  return true;
}

// ---- what they look like: runs of pixels, [x, y, width, height, colour] ----
const LONGEST = 12;
export function pixelsOf(p) {
  if (p.wait > 0) return [];
  const t = (p.age ?? 0) / p.life, last = p.ramp.length - 1, i = Math.min(last, Math.floor(t * (last + 1)));
  const x = Math.round(p.x), y = Math.round(p.y), c = p.ramp[i], out = [];
  if (p.star && t > 0.25 && t < 0.6) return [[x, y - 2, 1, 5, c], [x - 2, y, 5, 1, c], [x, y, 1, 1, p.ramp[0]]];
  const size = (p.size ?? 1) - (t > 0.75 ? 2 : t > 0.45 ? 1 : 0);
  const n = p.tail && !p.lies ? Math.min(p.reach ?? LONGEST, Math.round(Math.hypot(p.vx, p.vy) * p.tail)) : 0;
  if (n > 1) {   // the streak is a step cooler than its head
    const far = Math.max(Math.abs(p.vx), Math.abs(p.vy)) || 1, dx = p.vx / far, dy = p.vy / far;
    const cool = p.ramp[Math.min(last, i + 1)], cold = p.ramp[Math.min(last, i + 2)];
    for (let k = n; k > 0; k--) out.push([Math.round(p.x - dx * k), Math.round(p.y - dy * k), 1, 1, k > n / 2 ? cold : cool]);
  }
  if (size >= 3) out.push([x - 1, y, 3, 1, c], [x, y - 1, 1, 3, c]); else out.push([x, y, Math.max(1, size), Math.max(1, size), c]);
  return out;
}

// All that is in the air. More than `most` at once and the oldest go first.
export function createSwarm({ most = 420 } = {}) {
  let list = [];
  return {
    get size() { return list.length; },
    add(more) { list = list.concat(more); if (list.length > most) list = list.slice(list.length - most); },
    step(dt, w = Infinity, h = Infinity) { list = list.filter((p) => stepParticle(p, dt) && (p.wait > 0 || (p.x > -12 && p.x < w + 12 && p.y < h + 4 && p.y > -40))); },
    each(draw) { for (const p of list) for (const run of pixelsOf(p)) draw(run); },
    clear() { list = []; }
  };
}

// ---- what is thrown ----
// Each takes { x, y } and returns the particles. s: how big it is drawn, 1 on most screens and a half on small ones. floor: the top of the
// dock, which sparks hop on. rand: for the tests.
const between = (rand, lo, hi) => lo + rand() * (hi - lo);
const pick = (rand, list) => list[Math.floor(rand() * list.length)];
const thrown = (x, y, angle, speed, life, ramp, more) => ({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life, ramp, ...more });
const many = (n, make) => Array.from({ length: Math.round(n) }, (_, i) => make(i, i / n));

// Along the cut your weapon makes (tools/fx/strikes.py), from where it starts to where it leaves: the sparks come off it as it passes,
// and fly on the way it was going. lines: [x0, y0, x1, y1] from the middle of the card.
const CUTS = {
  dagger: { n: 32, speed: [60, 210], wide: 0.75, lines: [[-20, -22, 22, 22], [-24, 20, 24, -22]] },
  sword: { n: 54, speed: [70, 260], wide: 0.6, lines: [[-24, 22, 6, 14], [6, 14, 38, -36]] },
  spear: { n: 48, speed: [130, 380], wide: 0.32, lines: [[-8, 8, 34, -28]] },
  greatsword: { n: 96, speed: [90, 330], wide: 0.6, lines: [[-52, 10, 0, 13], [0, 13, 52, -40]] }
};
const SWEEP = 0.06;
export function strike(kind, { x, y, s = 1, floor, rand = Math.random }) {
  const cut = CUTS[kind];
  const more = () => ({ fall: 330 * s, drag: 1.6, tail: 0.036, floor, hops: 2, size: rand() < 0.12 ? 3 : rand() < 0.6 ? 2 : 1 });
  if (!cut) return many(34, (i, f) => thrown(x, y, f * Math.PI * 2 + between(rand, -0.15, 0.15), between(rand, 70, 230) * s, between(rand, 0.25, 0.7), i % 3 ? GLOWS.spark : GLOWS.bone, more()));
  return many(cut.n, (i, f) => {
    const k = Math.min(cut.lines.length - 1, Math.floor(f * cut.lines.length)), [x0, y0, x1, y1] = cut.lines[k], along = f * cut.lines.length - k;
    const way = Math.atan2(y1 - y0, x1 - x0) + (rand() + rand() - 1) * cut.wide * 1.6;
    return thrown(x + (x0 + (x1 - x0) * along) * s, y + (y0 + (y1 - y0) * along) * s, way, between(rand, ...cut.speed) * s, between(rand, 0.3, 0.95), i % 5 === 4 ? GLOWS.steel : GLOWS.spark,
      { ...more(), wait: f * SWEEP });
  });
}

// A blow that takes health off you: drops, more for more of it, that fall on the dock and lie there for a moment.
export const hurt = ({ x, y, s = 1, amount = 1, floor, rand = Math.random }) => many(8 + amount * 3, () =>
  thrown(x, y, UP + between(rand, -1.7, 1.7), between(rand, 40, 120 + amount * 8) * s, between(rand, 0.55, 1.15), GLOWS.blood,
    { fall: 420 * s, drag: 0.6, tail: 0.024, floor, hops: 0, size: rand() < 0.25 ? 3 : rand() < 0.75 ? 2 : 1 }));

// Off a burning edge: embers that rise, rock and go out, some of them long after the card has gone, and flakes of ash.
export const embers = (points, { ramp = GLOWS.spade, s = 1, n = 6, rise = 1, rand = Math.random }) => points.length ? many(n, () => {
  const [x, y] = pick(rand, points), ash = rand() < 0.2;
  return thrown(x, y, UP * rise + between(rand, -0.5, 0.5), between(rand, 18, ash ? 34 : 78) * s, between(rand, 0.5, ash ? 1.4 : 1.8), ash ? GLOWS.dust : ramp,
    { fall: -14 * rise * s, drag: 0.9, sway: between(rand, 6, 18) * s, phase: rand() * 6, size: rand() < 0.1 ? 3 : rand() < 0.6 ? 2 : 1 });
}) : [];

// A ring of light thrown open: the last of a soul, a tyrant's end, a rocket.
export const burst = ({ x, y, s = 1, n = 14, ramp = GLOWS.soul, speed = [40, 110], life = [0.35, 0.8], fall = 60, drag = 2.4, star = 0.2, tail = 0.03, floor, wait = 0, rand = Math.random }) =>
  many(n, (i, f) => thrown(x, y, f * Math.PI * 2 + between(rand, -0.2, 0.2), between(rand, ...speed) * s, between(rand, ...life), Array.isArray(ramp[0]) ? ramp[i % ramp.length] : ramp,
    { fall: fall * s, drag, tail, floor, hops: 1, star: rand() < star, size: rand() < 0.45 ? 2 : 1, wait }));

// What a soul sheds on its way up.
export const wisp = ({ x, y, s = 1, n = 2, ramp = GLOWS.soul, rand = Math.random }) => many(n, () =>
  thrown(x + between(rand, -6, 6) * s, y + between(rand, 0, 8) * s, Math.PI / 2 + between(rand, -0.8, 0.8), between(rand, 4, 16) * s, between(rand, 0.4, 0.9), ramp, { drag: 1, sway: 5, phase: rand() * 6, size: rand() < 0.5 ? 2 : 1, star: rand() < 0.15 }));

// A potion bursts: its drops leap up and out and rain on the dock; bubbles go straight up.
export const splash = ({ x, y, s = 1, rank = 2, floor, rand = Math.random }) => [
  ...many(16 + rank * 3, () => thrown(x, y, UP + between(rand, -1.25, 1.25), between(rand, 60, 170 + rank * 9) * s, between(rand, 0.5, 1.1), GLOWS.potion,
    { fall: 430 * s, drag: 0.5, tail: 0.022, floor, hops: 1, size: rand() < 0.25 ? 3 : rand() < 0.7 ? 2 : 1 })),
  ...many(5 + rank / 2, () => thrown(x + between(rand, -16, 16) * s, y + between(rand, -4, 14) * s, UP, between(rand, 14, 40) * s, between(rand, 0.6, 1.5), GLOWS.potion,
    { fall: -20 * s, drag: 0.4, sway: 14 * s, phase: rand() * 6, size: rand() < 0.5 ? 2 : 1, star: rank === 10 && rand() < 0.5, wait: rand() * 0.25 }))];

// Light that rises off a bar or a frame. w: how wide it is.
export const shine = ({ x, y, w = 0, h = 0, n = 10, ramp = GLOWS.gold, over = 0.3, rand = Math.random }) => many(n, (i, f) =>
  thrown(x + (w ? f * w : 0) + between(rand, -2, 2), y + rand() * h, UP + between(rand, -0.3, 0.3), between(rand, 14, 52), between(rand, 0.45, 1.1), ramp,
    { drag: 1.2, sway: 6, phase: rand() * 6, star: rand() < 0.25, wait: f * over }));

// Steel comes down on the dock: a fan of sparks to both sides, that hop on its edge.
export const clang = ({ x, y, n = 22, ramps = [GLOWS.gold, GLOWS.steel], floor, speed = [70, 210], rand = Math.random }) => many(n, (i) =>
  thrown(x, y, UP + between(rand, -1.15, 1.15), between(rand, ...speed), between(rand, 0.3, 0.85), ramps[i % ramps.length], { fall: 460, drag: 0.8, tail: 0.032, floor, hops: 2, size: rand() < 0.5 ? 2 : 1 }));

// A shield breaks up along its own edge (tools/weapons/flight.py: ward), outwards.
export const ward = ({ x, y, s = 1, n = 30, floor, rand = Math.random }) => many(n, (i, f) => {
  const a = f * Math.PI * 2, edge = [Math.cos(a) * 31, Math.sin(a) * (Math.sin(a) > 0 ? 40 : 32)];
  return thrown(x + edge[0] * s, y + edge[1] * s, a + between(rand, -0.3, 0.3), between(rand, 30, 150) * s, between(rand, 0.35, 0.95), i % 4 ? GLOWS.gold : GLOWS.steel,
    { fall: 210 * s, drag: 1.8, tail: 0.025, floor, hops: 1, star: rand() < 0.15, size: rand() < 0.55 ? 2 : 1 });
});

// Grit from under a card that has come down, along the floor to both sides. r: the card, in art px.
export const grit = ({ left, right, y, n = 10, hard = 1, sides = [-1, 1], rand = Math.random }) => many(n, (i) => {
  const side = sides[i % sides.length];
  return thrown(side < 0 ? left + rand() * 6 : right - rand() * 6, y - rand() * 3, side < 0 ? Math.PI + between(rand, 0, 0.7) : -between(rand, 0, 0.7), between(rand, 20, 90) * hard, between(rand, 0.3, 0.8), GLOWS.dust,
    { fall: 130, drag: 2.6, floor: y + 3, hops: 1, size: rand() < 0.35 ? 2 : 1 });
});

// The vault shakes, and lets go of some of itself. w: how wide the screen is.
export const rubble = ({ w, n = 18, over = 0.35, rand = Math.random }) => many(n, () =>
  thrown(rand() * w, -2, Math.PI / 2, between(rand, 10, 70), between(rand, 0.8, 1.6), GLOWS.dust, { fall: 260, tail: 0.016, sway: 3, size: rand() < 0.3 ? 2 : 1, wait: rand() * over }));

// What the draught of a flight takes with it, to the left.
export const gust = ({ x, y, h, n = 9, rand = Math.random }) => many(n, () =>
  thrown(x + between(rand, -20, 20), y + rand() * h, Math.PI + between(rand, -0.12, 0.12), between(rand, 160, 460), between(rand, 0.2, 0.55), pick(rand, [GLOWS.dust, GLOWS.soul, GLOWS.dust]), { drag: 0.9, tail: 0.03, wait: rand() * 0.08 }));

// Down the shaft: everything goes up past you.
export const rush = ({ w, h, n = 60, over = 0.3, rand = Math.random }) => many(n, () =>
  thrown(rand() * w, h + 2, UP, between(rand, 700, 1500), 1.6, rand() < 0.35 ? GLOWS.soul : GLOWS.grey, { tail: 0.04, reach: 44, wait: rand() * over }));

// Through the gate: the sparks of its torches come past you, faster and faster.
export const stream = ({ x, y, n = 70, rand = Math.random }) => many(n, (i, f) => {
  const a = f * Math.PI * 2 + between(rand, -0.2, 0.2), far = between(rand, 10, 34);
  return thrown(x + Math.cos(a) * far, y + Math.sin(a) * far, a, between(rand, 24, 90), between(rand, 0.35, 0.6), pick(rand, [GLOWS.steel, GLOWS.steel, GLOWS.soul]), { drag: -5.5, tail: 0.03, reach: 26, size: rand() < 0.4 ? 2 : 1, wait: rand() * 0.16 });
});

// A move is taken back: its light comes home to the seat from all round.
export const gather = ({ x, y, w, h, n = 34, rand = Math.random }) => many(n, (i, f) => {
  const a = f * Math.PI * 2, far = between(rand, 1, 1.5);
  return { x: x + Math.cos(a) * w * 0.7 * far, y: y + Math.sin(a) * h * 0.62 * far, vx: 0, vy: 0, life: between(rand, 0.16, 0.34), ramp: [...GLOWS.soul].reverse(), tail: 0.03, to: [x + between(rand, -8, 8), y + between(rand, -12, 12)], size: rand() < 0.3 ? 2 : 1 };
});

// A rocket goes up and opens. ramps: the colours of its stars.
export function rocket({ x, y, top, wait = 0, ramps = [GLOWS.gold], n = 60, wide = 1, rand = Math.random }) {
  const life = between(rand, 0.42, 0.55), lean = between(rand, -14, 14);
  return [
    ...many(14, (_, f) => ({ x: x + lean * f, y: y + (top - y) * (1 - (1 - f) ** 2), vx: between(rand, -4, 4), vy: between(rand, 6, 20), life: between(rand, 0.2, 0.45), ramp: GLOWS.spark, wait: wait + f * life })),
    ...burst({ x: x + lean, y: top, n, ramp: ramps, speed: [60 * wide, 170 * wide], life: [0.7, 1.7], fall: 58, drag: 1.8, star: 0.35, tail: 0.045, wait: wait + life, rand })];
}

// ---- what a card gives off while it lies there ----
// An ace burns: sparks off the flame on its crest. A blade with runes and the great potion shed a little of their light. Null for all others.
export function auraOf({ suit, rank }) {
  if (rank === 14) return { every: 0.17, make: ({ x, top, rand = Math.random }) => thrown(x + between(rand, -7, 7), top - 6, UP + between(rand, -0.5, 0.5), between(rand, 14, 40), between(rand, 0.6, 1.3), GLOWS.soul,
    { fall: -10, drag: 0.5, sway: 12, phase: rand() * 6, size: rand() < 0.2 ? 2 : 1 }) };
  if (suit === "♦" && hasRunes(rank)) return { every: 0.42, make: ({ x, mid, rand = Math.random }) => thrown(x + between(rand, -18, 18), mid + between(rand, -16, 18), UP, between(rand, 5, 16), between(rand, 0.8, 1.5), GLOWS.rune,
    { sway: 5, phase: rand() * 6, star: rand() < 0.35 }) };
  if (suit === "♥" && rank === 10) return { every: 0.42, make: ({ x, mid, rand = Math.random }) => thrown(x + between(rand, -14, 14), mid + between(rand, -20, 6), UP, between(rand, 8, 22), between(rand, 0.8, 1.4), GLOWS.potion,
    { sway: 7, phase: rand() * 6, star: rand() < 0.35 }) };
  return null;
}
