// Who lives behind the cards. Pure: it decides what moves in each scene and when, and atmosphere.js draws it with the
// sheet from tools/backgrounds/life.py. Every room has one quiet habit of its own (an idle: skulls that wake, light
// crossing the window) and, at most every ten seconds, one visitor (a rare: a bat, a spider, eyes in the water).
import { LIFE_SPRITES, LANDMARKS } from "./scene-life-data.js";
import { seeded } from "./light.js";

export const RARE_MS = [11000, 20000];   // between two visitors, from the end of one to the start of the next
const FLAP = [0, 1, 2, 1];
const pick = (rand, list) => list[Math.floor(rand() * list.length)];
const between = (rand, a, b) => a + rand() * (b - a);
const whole = (rand, a, b) => Math.round(between(rand, a, b));

// How bright a socket burns, in steps of the room's ramp, 80 ms each: it catches, holds, blinks once and goes out.
const WAKE = [4, 6, 9, 8, 8, 8, 8, 8, 9, 8, 8, 0, 0, 8, 8, 8, 8, 8, 8, 6, 5, 4];
// The frames of a pair of eyes (open, left, right, half shut, or none).
const PEER = [3, 0, 0, 0, 0, 0, 0, 3, null, 3, 0, 0, 1, 1, 1, 1, 1, 0, 2, 2, 2, 2, 0, 0, 3, null, 0, 0, 0, 3];
const BEAT = 80;
const beatOf = (list, t) => list[Math.min(list.length - 1, Math.floor(t / BEAT))];

// ---- the acts: make(rand, tall, marks) gives one, with its length in ms; draw(act, t, out) lists what shows at t ----
// out.back lies under the flames and sparks, out.front over them. Sprites are [name, frame, x, y], optionally cut
// to the columns [x0, x1). out.runs are [x, y, w, step, h], in the steps of the room's ramp.
const ACTS = {
  skull: {
    make: (rand, tall, marks) => ({ runs: pick(rand, marks.skulls), life: WAKE.length * BEAT }),
    draw: (a, t, out) => { const step = beatOf(WAKE, t); if (step) a.runs.forEach(([x, y, w]) => out.runs.push([x, y, w, step, 1])); }
  },
  cage: {   // the prisoner of the hanging cage
    make: (rand, tall, { cage: [x, y] }) => ({ runs: [19, 20].flatMap((j) => [[x + 6, y + j, 2], [x + 11, y + j, 2]]), life: WAKE.length * BEAT }),
    draw: (a, t, out) => { const step = Math.min(7, beatOf(WAKE, t)); if (step) a.runs.forEach(([x, y, w]) => out.runs.push([x, y, w, step, 1])); }   // its bone is pale, so it burns deeper
  },
  tyrant: {
    make: (rand, tall, marks) => ({ runs: marks.tyrant, life: 2600 }),
    // The sockets fill, then the pupils burn in them, in the first of the rows where a socket is widest.
    draw: (a, t, out) => {
      const k = t < 160 || t > 2440 ? 4 : t < 320 || t > 2280 ? 6 : 0, wide = Math.max(...a.runs.map(([, , w]) => w));
      a.runs.forEach(([x, y, n]) => out.runs.push([x, y, n, k || 5, 1]));
      if (!k && Math.floor(t / BEAT) % 17 !== 9) for (const [x, y, w] of a.runs.filter(([, , w]) => w === wide).slice(0, 2)) out.runs.push([x + 1, y + 1, w - 2, 9, 1], [x + 1, y, w - 2, 7, 1]);
    }
  },
  panes: {
    make: (rand, tall, { window: [x, y] }) => ({ x, y, sheet: tall ? "panes_tall" : "panes", life: 8 * 120 }),
    draw: (a, t, out) => out.back.push([a.sheet, Math.floor(t / 120), a.x, a.y])
  },
  peer: {   // someone is behind the gate, or in the dark of a wall
    make: (rand, tall, marks, slug) => {
      const [x, from, to] = pick(rand, marks.gate);
      const at = slug === "crypt_gate" ? [x, whole(rand, from, to)] : tall ? [whole(rand, 106, 130), whole(rand, 48, 66)] : pick(rand, [[232, 70], [246, 74]]);
      return { x: at[0], y: at[1], life: PEER.length * BEAT };
    },
    draw: (a, t, out) => { const f = beatOf(PEER, t); if (f !== null) out.back.push(["eyes_far", f, a.x, a.y]); }
  },
  watcher: {   // rises out of the water, looks about, and sinks
    make: (rand, tall) => ({ x: tall ? whole(rand, 40, 190) : whole(rand, 150, 320), y: tall ? whole(rand, 204, 208) : whole(rand, 180, 204), life: 3600 }),
    draw: (a, t, out) => {
      const up = t > 400 && t < 3200, ring = (since) => {
        const r = Math.floor((t - since) / 120) * 3 + 5;
        if (t < since || r > 17) return;
        out.runs.push([a.x + 4 - r, a.y + 3, 3, r < 11 ? 8 : 5, 1], [a.x + 1 + r, a.y + 3, 3, r < 11 ? 8 : 5, 1], [a.x + 6 - r, a.y + 4, 2 * r - 4, r < 11 ? 6 : 4, 1]);
      };
      ring(0); ring(400); ring(3200);
      if (!up) return;
      const f = t < 520 || t > 3080 ? 3 : beatOf(PEER, t - 440);
      if (f !== null) out.back.push(["eyes", f, a.x, a.y]);
      out.runs.push([a.x - 1, a.y + 3, 10, 7, 1]);
    }
  },
  bat: {
    make: (rand, tall) => {
      const w = tall ? 240 : 480, dir = rand() < 0.5 ? -1 : 1, speed = between(rand, 95, 120);
      return { dir, w, speed, y: tall ? whole(rand, 30, 52) : whole(rand, 34, 60), dip: between(rand, 7, 14), phase: rand() * 6, life: (w + 30) / speed * 1000 };
    },
    draw: (a, t, out) => {
      const along = t / 1000 * a.speed - 15, k = Math.floor(t / BEAT);
      const x = Math.round(a.dir > 0 ? along : a.w - 13 - along), y = Math.round(a.y + Math.sin(t / 340 + a.phase) * a.dip) + [0, 1, -1, 0][k % 4];
      out.front.push(["bat", k % 11 > 8 ? 1 : FLAP[k % 4], x, y]);
    }
  },
  flock: {   // small ones, far off, all one way
    make: (rand, tall) => ({ bats: Array.from({ length: 4 }, (_, i) => ({ x: -12 - i * whole(rand, 13, 19), y: (tall ? 26 : 30) + whole(rand, 0, 26), k: i })), w: tall ? 240 : 480, dir: rand() < 0.5 ? -1 : 1, life: ((tall ? 240 : 480) + 80) / 130 * 1000 }),
    draw: (a, t, out) => a.bats.forEach((b) => {
      const along = Math.round(b.x + t * 0.13), k = Math.floor(t / BEAT) + b.k;
      out.front.push(["batlet", k % 2, a.dir > 0 ? along : a.w - 7 - along, b.y + [0, -1, -2, -1, 0, 1][k % 6]]);
    })
  },
  wing: {   // a shadow passes outside the chapel's window
    make: (rand, tall, { window: [x, y] }) => ({ x0: x + 4, x1: x + 55, y: y + (tall ? whole(rand, 30, 40) : whole(rand, 34, 44)), dir: rand() < 0.5 ? -1 : 1, life: 1040 }),
    draw: (a, t, out) => {
      const k = Math.floor(t / BEAT), along = k * 5 - 5;
      out.back.push(["batlet", k % 2, a.dir > 0 ? a.x0 + along : a.x1 - 7 - along, a.y + [0, 1, 1, 0, -1, -1][k % 6], a.x0, a.x1]);
    }
  },
  spider: {   // drops on its thread in jerks, hangs there, and goes home
    make: (rand, tall) => ({ x: tall ? pick(rand, [whole(rand, 40, 84), whole(rand, 140, 176)]) : pick(rand, [whole(rand, 70, 190), whole(rand, 290, 410)]), low: tall ? whole(rand, 38, 58) : whole(rand, 46, 66), life: 4400 }),
    draw: (a, t, out) => {
      const k = Math.floor(t / BEAT);
      const down = k < 9 ? [4, 12, 20, 20, 30, 40, 40, 48, 52][k] / 50 : k < 42 ? (k === 9 ? 1.04 : k % 14 === 6 ? 0.96 : 1) : Math.max(0, 1 - (k - 41) * 0.08);
      const y = Math.round(a.low * down);
      out.runs.push([a.x + 4, 0, 1, 5, y]);
      out.front.push(["spider", k < 9 ? 1 : k < 42 ? (k % 14 < 2 ? 1 : 0) : k % 2, a.x, y - 1]);
    }
  },
  rat: {   // runs the length of the floor, and stops once to sniff
    make: (rand, tall) => ({ w: tall ? 240 : 480, y: tall ? 208 : whole(rand, 196, 206), stop: Math.round(rand() * 6) + 9, life: tall ? 3100 : 5000 }),
    draw: (a, t, out) => {
      const k = Math.floor(t / BEAT), run = k < a.stop ? k : k < a.stop + 9 ? a.stop : k - 9;
      out.front.push(["rat", k >= a.stop && k < a.stop + 9 ? 0 : k % 3, run * 9 - 14 + (a.w === 240 ? 14 : 0), a.y + (k % 3 === 2 && run !== a.stop ? -1 : 0)]);
    }
  },
  grit: {   // something heavy moves above
    make: (rand, tall) => ({ specks: Array.from({ length: 9 }, () => ({ x: (tall ? pick(rand, [60, 120, 170]) : pick(rand, [90, 240, 380])) + whole(rand, -9, 9), late: whole(rand, 0, 5), step: pick(rand, [5, 6, 7]) })), life: 1300 }),
    draw: (a, t, out) => a.specks.forEach(({ x, late, step }) => { const k = Math.floor(t / BEAT) - late; if (k >= 0) out.runs.push([x, 14 + k * k + 2 * k, 1, step, k > 4 ? 2 : 1]); })
  }
};

// idle: [act, every so many ms]. rare: who comes by.
const ROOMS = {
  crypt_gate: { idle: ["peer", [4500, 9000]], rare: ["bat", "rat", "grit", "bat"] },
  ossuary: { idle: ["skull", [900, 2600]], rare: ["spider", "bat", "spider", "rat"] },
  drowned: { idle: ["cage", [5000, 10000]], rare: ["watcher", "flock", "watcher"] },
  chapel: { idle: ["panes", [4000, 7000]], rare: ["wing", "spider", "wing"] },
  throne: { idle: ["tyrant", [7000, 12000]], rare: ["flock", "bat"] }
};
export const ROOMS_ALIVE = Object.keys(ROOMS);
export const ACT_NAMES = Object.keys(ACTS);

export function createLife(slug, tall, seed = 7) {
  const rand = seeded(seed), room = ROOMS[slug];
  return { slug, tall, rand, room, marks: LANDMARKS[tall ? "tall" : "wide"], clock: 0, acts: [], idle: between(rand, 600, 1800), rare: between(rand, 5000, 9000), turn: whole(rand, 0, 3) };
}

export function startAct(life, name) {
  const act = { name, t: 0, ...ACTS[name].make(life.rand, life.tall, life.marks, life.slug) };
  life.acts.push(act);
  return act;
}

// tyrant: the ace is in the room, and the room knows it. No visitors come then.
export function stepLife(life, ms, tyrant = false) {
  life.clock += ms;
  life.acts.forEach((a) => { a.t += ms; });
  life.acts = life.acts.filter((a) => a.t < a.life);
  const [name, wait] = life.room.idle;
  if ((life.idle -= ms) <= 0) { startAct(life, name); life.idle = Math.max(name === "skull" ? 0 : life.acts.at(-1).life, 0) + between(life.rand, ...wait); }
  if (tyrant || life.acts.some((a) => a.rare)) return;
  if ((life.rare -= ms) <= 0) {
    startAct(life, life.room.rare[life.turn++ % life.room.rare.length]).rare = true;
    life.rare = between(life.rand, ...RARE_MS);
  }
}

export function lifeDraws(life) {
  const out = { back: [], runs: [], front: [] };
  if (life.slug === "throne") {   // the banners stir in the braziers' draught
    const f = Math.floor(life.clock / 170), end = life.tall ? "_tall" : "";
    life.marks.banners.forEach((at, i) => out.back.push([`banner_${i ? "r" : "l"}${end}`, (f + 3 * i) % 6, ...at]));
  }
  for (const a of life.acts) ACTS[a.name].draw(a, a.t, out);
  return out;
}

export { LIFE_SPRITES };
