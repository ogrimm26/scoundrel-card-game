// The small lights that float about a room: fireflies, wisps, embers. This module says how they wander, when they glow and which pixels they
// are; atmosphere.js draws them, some in the room behind the cards and a few before them, and title.js over the graveyard. It touches no page.
//
// Measured in pixels of whatever they are drawn on, and in seconds. Each colour row goes from the heart of the light to its rim.
import { seeded } from "./light.js";

const GOLD = ["#fffaf0", "#f6e3a4", "#cba352", "#8e6a34"], PALE = ["#fffaf0", "#dcc6ff", "#8a78a0", "#59406a"], GREEN = ["#fffaf0", "#a9dfc4", "#4a9a86", "#2a565c"],
  ROSE = ["#fffaf0", "#f2907f", "#c87289", "#783b69"], VIOLET = ["#fffaf0", "#dcc6ff", "#a874f0", "#4b2c86"], HOT = ["#fffaf0", "#f6e3a4", "#f2907f", "#9c3d4c"], COAL = ["#f6e3a4", "#f2907f", "#c8424f", "#74283b"];

// pace: px a second. turn: how much they change their mind about the way. rise: how they are drawn up. glow: seconds alight, and dark.
// trail: they leave a thread of light behind them.
export const KINDS = {
  firefly: { ramps: [GOLD], pace: [7, 18], turn: 2.4, rise: 0, glow: [[0.9, 2], [0.5, 2.2]] },
  wisp: { ramps: [PALE], pace: [5, 12], turn: 1.1, rise: -2.5, glow: [[2.4, 4.5], [0.5, 1.2]], trail: true },
  marsh: { ramps: [GREEN], pace: [4, 11], turn: 1.3, rise: -0.6, glow: [[1.8, 3.6], [0.6, 1.8]], trail: true },
  glass: { ramps: [ROSE, GOLD, VIOLET], pace: [4, 9], turn: 1, rise: 1.6, glow: [[1.6, 3], [0.5, 1.8]] },
  ember: { ramps: [HOT, COAL, COAL], pace: [5, 12], turn: 1.8, rise: -11, glow: [[1.2, 2.4], [0.1, 0.5]], flickers: true }
};
// avoid: boxes that must stay clear, the prices of the cards. They fly round them, and one that is swept over one is not seen there.
const CLEAR = 4, WIDE = 11;
const within = (l, { left, top, right, bottom }, by) => l.x > left - by && l.x < right + by && l.y > top - by && l.y < bottom + by;
const FADE = 0.45;       // how long it takes to come alight, and to go out
const EDGE = 10;         // they turn back this far from the edge
const between = (rand, [a, b]) => a + rand() * (b - a);

// box: { left, top, right, bottom }, where they may be.
function light(rand, kind, box, { from = null } = {}) {
  const { ramps, pace } = KINDS[kind], way = rand() * Math.PI * 2;
  return { kind, x: box.left + rand() * (box.right - box.left), y: from === "below" ? box.bottom - rand() * 6 : box.top + rand() * (box.bottom - box.top), way, pace: between(rand, pace), px: 0, py: 0,
    ramp: ramps[Math.floor(rand() * ramps.length)], size: rand() < 0.4 ? 2 : 1, lit: false, t: -rand() * 2.5, for: 0.01, phase: rand() * 6, past: [] };
}

export function createLights(kind, box, count, seed = 7) {
  const rand = seeded(seed);
  return { kind, box, count, rand, avoid: [], all: Array.from({ length: count }, () => light(rand, kind, box)) };
}

// They become another kind: each as it next goes dark, so the change goes through the room one by one.
export function turnInto(lights, kind) { lights.kind = kind; }

export function stepLights(lights, dt) {
  const { rand, box } = lights;
  lights.all.forEach((l, i) => {
    const { turn, rise, glow, trail } = KINDS[l.kind];
    l.t += dt;
    if (l.t >= l.for) {
      l.t = 0;
      l.lit = !l.lit;
      l.for = between(rand, glow[l.lit ? 0 : 1]) + (l.lit ? FADE * 2 : 0);
      // In the dark one that has left, or is of the old kind, begins somewhere else.
      if (!l.lit && (l.kind !== lights.kind || l.y < box.top + 2 || l.y > box.bottom - 1)) { lights.all[i] = light(rand, lights.kind, box, { from: KINDS[lights.kind].rise < -5 && rand() < 0.6 ? "below" : null }); return; }
    }
    l.way += (rand() - 0.5) * 2 * turn * Math.sqrt(dt * 6);
    // Back from the edge, by turning towards the middle.
    if (l.x < box.left + EDGE || l.x > box.right - EDGE || (rise > -5 && (l.y < box.top + EDGE || l.y > box.bottom - EDGE))) {
      const home = Math.atan2((box.top + box.bottom) / 2 - l.y, (box.left + box.right) / 2 - l.x), off = Math.atan2(Math.sin(home - l.way), Math.cos(home - l.way));
      l.way += off * Math.min(1, dt * 2.5);
    }
    for (const b of lights.avoid) if (within(l, b, WIDE)) {
      const dx = (l.x - (b.left + b.right) / 2) / (b.right - b.left), dy = (l.y - (b.top + b.bottom) / 2) / (b.bottom - b.top), far = Math.hypot(dx, dy) || 1;
      l.px += (dx / far) * 60 * dt; l.py += (dy / far) * 60 * dt;
      l.way = Math.atan2(dy, dx);
    }
    if (trail && l.lit) { l.past.unshift([l.x, l.y]); l.past.length = Math.min(l.past.length, 9); } else l.past.length = 0;
    const calm = Math.exp(-2.2 * dt);
    l.px *= calm; l.py *= calm;
    l.x += (Math.cos(l.way) * l.pace + l.px) * dt;
    l.y += (Math.sin(l.way) * l.pace * 0.7 + rise + Math.sin(l.t * 2 + l.phase) * 1.5 + l.py) * dt;
  });
}

// Something happens at x, y: those near it are swept away from there, and come alight with the fright.
export function stir(lights, x, y, reach, force) {
  for (const l of lights.all) {
    const dx = l.x - x, dy = l.y - y, far = Math.hypot(dx, dy) || 1;
    if (far > reach) continue;
    const push = force * (1 - far / reach);
    l.px += (dx / far) * push; l.py += (dy / far) * push;
    l.way = Math.atan2(dy, dx);
    if (!l.lit) { l.lit = true; l.t = 0; l.for = 1 + FADE * 2; }
  }
}

// How bright one is, from 0 to 1.
export function glowOf(l) {
  if (!l.lit) return 0;
  const g = Math.min(1, l.t / FADE, (l.for - l.t) / FADE);
  return Math.max(0, KINDS[l.kind].flickers ? g * (0.8 + 0.2 * Math.sin(l.t * 17 + l.phase * 5)) : g);
}

// A round of light in rows, [x, y, width], about 0, 0.
const round = (r) => { const out = []; for (let y = -Math.floor(r); y <= r; y++) { const x = Math.floor(Math.sqrt(r * r - y * y)); out.push([-x, y, x * 2 + 1]); } return out; };
const HALO = [[4.4, "26"], [2.9, "3c"]].map(([r, thin]) => [round(r), thin]), GLOW = [[2.9, "2e"]].map(([r, thin]) => [round(r), thin]);

// The pixels of them all, as [x, y, width, height, colour]. A light is a white heart in its colour, and about it the air is lit: in one or two
// whole steps, and thin, so that what is behind it shows through. That is all in the game that does.
export function lightPixels(lights) {
  const out = [], seen = lights.all.map((l) => [l, lights.avoid.some((b) => within(l, b, CLEAR)) ? 0 : glowOf(l)]).filter(([, g]) => g > 0.08);
  for (const [l, g] of seen) if (g >= 0.35) {
    const x = Math.round(l.x), y = Math.round(l.y);
    for (const [rows, thin] of l.size === 2 && g >= 0.7 ? HALO : GLOW) for (const [dx, dy, w] of rows) out.push([x + dx, y + dy, w, 1, l.ramp[1] + thin]);
  }
  for (const [l, g] of seen) {
    const x = Math.round(l.x), y = Math.round(l.y), [heart, near, rim, dusk] = l.ramp;
    l.past.forEach(([px, py], k) => { if (k % 2 === 1 && g > 0.5) { const a = Math.round(px), b = Math.round(py); if (Math.abs(a - x) + Math.abs(b - y) > 2) out.push([a, b, 1, 1, k < 4 ? rim : dusk]); } });
    if (g < 0.35) out.push([x, y, 1, 1, rim]);
    else if (g < 0.7) out.push([x, y, 1, 1, near]);
    else if (l.size === 1) out.push([x - 1, y, 3, 1, rim], [x, y - 1, 1, 3, rim], [x, y, 1, 1, heart]);
    else out.push([x - 1, y - 1, 3, 3, rim], [x - 1, y, 3, 1, near], [x, y - 1, 1, 3, near], [x, y, 1, 1, heart]);
  }
  return out;
}

// Which float where: each room its own, and embers wherever a tyrant is.
const HOMES = { crypt_gate: "firefly", ossuary: "wisp", drowned: "marsh", chapel: "glass", throne: "ember" };
export const lightsOf = (slug, tyrant) => tyrant ? "ember" : HOMES[slug] ?? "firefly";
// How many: by the room there is.
export const crowd = ({ left, top, right, bottom }, one, least, most) => Math.max(least, Math.min(most, Math.round(((right - left) * (bottom - top)) / one)));
