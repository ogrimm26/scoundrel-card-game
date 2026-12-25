// The sums behind a fight's small parts (fx.js draws them): which bones fly and how they fall, how big the number is,
// how a card burns away and how the screen cracks. Pure, and the same every time, so nothing here needs a page.

export const hash = (a, b) => ((a * 73856093) ^ (b * 19349663)) >>> 0;
const part = (a, b) => (Math.imul(hash(a + 1, b + 1) ^ (hash(b + 7, a + 3) >>> 5), 2654435761) >>> 0) / 2 ** 32;   // 0 to 1

// ---------- bones ----------
// Rows of bones.png (tools/fx/bits.py), eight turns to a row, 13 px each.
export const BONE = { femur: 0, rib: 1, knuckle: 2, tooth: 3, skull: 4, crown: 5, splinter: 6 };
export const BONE_PX = 13, BONE_TURNS = 8, BONE_KINDS = 7;
const SMALL = ["femur", "tooth", "rib", "knuckle", "tooth"];
const ARMED = ["splinter", "femur", "rib", "tooth", "splinter", "knuckle", "femur"];
const ELITE = ["skull", "femur", "splinter", "rib", "tooth", "femur", "splinter", "knuckle", "rib", "tooth"];
const ROYAL = ["crown", "femur", "rib", "skull", "splinter", "femur", "rib", "tooth", "splinter", "femur", "knuckle", "rib", "tooth", "knuckle"];
export const bonesOf = (rank) => (rank <= 5 ? SMALL : rank <= 9 ? ARMED : rank <= 13 ? ELITE : ROYAL);

// How bone k of n flies: out and up from the wound on alternate sides, the last ones furthest. In art px to a step;
// x and y are where it breaks loose, so that they don't all start in one heap.
export function throwOf(k, n, heavy = false) {
  const side = k % 2 ? 1 : -1, reach = (k + 1) / n;
  return { x: Math.round(side * (3 + 11 * reach)), y: Math.round((part(k, 13) - 0.6) * 22), vx: side * (0.8 + 3.4 * reach + part(k, 3) * 0.8),
    vy: -(4 + part(k, 5) * 5.4 + (heavy ? 1.2 : 0)), spin: side * (1 + (hash(k, 9) % 2)), turn: hash(k, 11) % BONE_TURNS };
}

// It falls, bounces once at a bit under half its speed, and lies for two steps. floor: how far below the start the ground is.
// Every step is { x, y, turn } in whole art px and eighths of a turn.
export const GRAVITY = 1.9;
export function tossPath({ x = 0, y = 0, vx, vy, spin = 1, turn = 0 }, floor, most = 18) {
  const path = [];
  let t = turn, bounced = false, still = 0;
  while (path.length < most && still < 2) {
    path.push({ x: Math.round(x), y: Math.round(y), turn: ((t % BONE_TURNS) + BONE_TURNS) % BONE_TURNS });
    if (bounced && vy === 0) { still++; continue; }
    x += vx; y += vy; vy += GRAVITY; t += spin;
    if (y >= floor && vy > 0) {
      y = floor;
      if (bounced) vy = 0; else { bounced = true; vy = -vy * 0.42; vx *= 0.5; }
    }
  }
  return path;
}

// ---------- the number ----------
// Art px to a dot of the numeral: it grows with what the blow took, and always fits the card it stands on.
export function numberScale(amount, dots, room) {
  const want = amount >= 8 ? 3 : 2;
  return Math.max(1, Math.min(want, Math.floor(room / (dots + 2))));
}

// The runs of true cells in a grid of rows, as one SVG path. at: the size of a cell.
export function runsPath(rows, size = 1, dx = 0, dy = 0) {
  let d = "";
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (!row[x]) continue;
      let end = x;
      while (end + 1 < row.length && row[end + 1]) end++;
      d += `M${dx + x * size} ${dy + y * size}h${(end - x + 1) * size}v${size}h${-(end - x + 1) * size}z`;
      x = end;
    }
  });
  return d;
}

// A numeral cut into its tones, each a grid of art px: ink all round, the face, light along its upper edges and shade along
// its lower ones. warm: the upper part of the face, in the brighter of its two colours, as on the health pips.
export function numberTones(bitmap, scale, ink = 2) {
  const h = bitmap.length * scale, w = bitmap[0].length * scale;
  const grid = () => Array.from({ length: h + ink * 2 + 1 }, () => new Uint8Array(w + ink * 2));
  const box = (g, x0, y0, x1, y1) => { for (let y = y0; y < y1; y++) g[y].fill(1, x0, x1); };
  const on = (x, y) => !!bitmap[y]?.[x];
  const edge = grid(), face = grid(), warm = grid(), light = grid(), shade = grid(), cut = Math.round(h * 0.45) + ink;
  bitmap.forEach((row, y) => row.forEach((lit, x) => {
    if (!lit) return;
    const x0 = x * scale + ink, y0 = y * scale + ink, x1 = x0 + scale, y1 = y0 + scale;
    box(edge, x0 - ink, y0 - ink + 1, x1 + ink, y1 + ink);                      // an octagon round every dot, one px longer below
    box(edge, x0 - ink + 1, y0 - ink, x1 + ink - 1, y1 + ink + 1);
    box(warm, x0, y0, x1, Math.max(y0, Math.min(y1, cut)));
    box(face, x0, Math.min(y1, Math.max(y0, cut)), x1, y1);
    if (!on(x, y - 1)) box(light, x0, y0, x1, y0 + 1);
    if (!on(x, y + 1)) box(shade, x0, y1 - 1, x1, y1);
  }));
  return { w: w + ink * 2, h: h + ink * 2 + 1, edge, face, warm, light, shade };
}

// ---------- a card burning away ----------
// Each cell has its own moment, 0 to 1: the lowest first, along a ragged front with tongues that run ahead of it.
export function burnField(cols, rows) {
  const knot = (x, y, n) => part(x + n * 31, y + n * 57);
  const soft = (x, y, size, n) => {                         // value noise, smoothed
    const u = x / size, v = y / size, i = Math.floor(u), j = Math.floor(v), s = (t) => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j);
    return (knot(i, j, n) * (1 - a) + knot(i + 1, j, n) * a) * (1 - b) + (knot(i, j + 1, n) * (1 - a) + knot(i + 1, j + 1, n) * a) * b;
  };
  return Array.from({ length: rows }, (_, y) => Array.from({ length: cols }, (_, x) =>
    Math.min(0.999, Math.max(0, 0.64 * (1 - (y + 0.5) / rows) + 0.31 * soft(x, y * 0.7, 7, 1) + 0.05 * knot(x, y, 2)))));
}

// The picture at each step: what is left of the card, and the bands along its edge from the outside in: loose ash, the
// white-hot rim, the ember behind it, and the paper charring ahead of both. The last step is empty.
const BANDS = { rim: 0.03, ember: 0.08, char: 0.135 };
const burns = new Map();                                    // cards are all one size, so this is worked out once
export function burnFrames(cols, rows, steps, bleed = { top: 0, bottom: 0 }) {
  const key = [cols, rows, steps, bleed.top, bleed.bottom].join();
  if (burns.has(key)) return burns.get(key);
  if (burns.size > 11) burns.clear();                       // a window pulled about has many sizes
  const f = burnField(cols, rows);
  const list = Array.from({ length: steps + 1 }, (_, s) => {
    const t = s === 0 ? -1 : (s / steps) ** 0.9 * 1.02;
    const pick = (test) => f.map((row, y) => row.map((v, x) => test(v - t, x, y)));
    // What stands out over the card's edge (the flame and crest above it, the foot below) goes with the row beside it.
    const left = pick((d) => d > 0), wide = (row) => [row[0], ...row, row[cols - 1]];
    const body = [...Array.from({ length: bleed.top }, () => wide(left[0])), ...left.map(wide), ...Array.from({ length: bleed.bottom }, () => wide(left[rows - 1]))];
    const rim = pick((d) => d > 0 && d <= BANDS.rim);
    return {
      left: body, rim, ember: pick((d) => d > BANDS.rim && d <= BANDS.ember), char: pick((d) => d > BANDS.ember && d <= BANDS.char),
      ash: pick((d, x, y) => d <= 0 && d > -0.1 && hash(x, y) % 5 === 0),
      edge: rim.flatMap((row, y) => row.flatMap((on, x) => (on ? [[x, y]] : [])))
    };
  });
  burns.set(key, list);
  return list;
}

// ---------- the screen breaking ----------
// Stars of broken glass at the screen's edge, in art px: long and short cracks in turn from the point of the blow, each with
// a kink at its joint and some forked, and here and there a straight one across from one to the next.
// lines: [from, to, 0 near the point or 1 further out], the near ones first. panes: the pieces that have gone red.
export function shatterGlass(w, h, reach) {
  const lines = [], panes = [];
  const stars = [[0, 0.24, 0, 1], [1, 0.62, 180, 0.95], [0.3, 1, -90, 0.6], [0.92, 0, 118, 0.6]];
  stars.forEach(([fx, fy, deg, size], n) => {
    const at = [Math.round(fx * (w - 1)), Math.round(fy * (h - 1))], count = 7;
    const go = ([x, y], a, far) => [Math.round(x + Math.cos(a) * far), Math.round(y + Math.sin(a) * far)];
    const rays = Array.from({ length: count }, (_, k) => {
      const a = ((deg - 80 + (160 * (k + 0.8 * part(k, n))) / count) * Math.PI) / 180, long = reach * size * (k % 2 ? 0.7 + 0.5 * part(n, k + 3) : 0.22 + 0.2 * part(n, k + 3));
      const knee = go(at, a, long * (0.3 + 0.2 * part(k, n + 21))), turn = a + (part(k, n + 9) - 0.5) * 0.7, end = go(knee, turn, long * 0.6);
      lines.push([at, knee, 0], [knee, end, 1]);
      if (k % 2 && part(k, n + 5) > 0.3) lines.push([knee, go(knee, turn + (part(n, k + 40) > 0.5 ? 0.6 : -0.6), long * 0.34), 1]);
      return [knee, end];
    });
    rays.slice(1).forEach(([knee], k) => {
      const roll = part(k + 3, n * 5 + 1);
      if (roll > 0.42) lines.push([rays[k][0], knee, 1]);
      if (roll > 0.42 && roll < 0.8) panes.push([at, rays[k][0], knee]);
    });
  });
  return { lines: lines.sort((a, b) => a[2] - b[2]), panes };
}

// The red at the screen's edge: 0 for none, 1 where it is solid, then 2 and 3 as a hard dither breaks it up. It runs in
// from every side in uneven tongues, like something running down the glass: longest from the top and in the corners, and
// short at the foot of the screen, where your health stands.
export function rimMap(w, h, deep) {
  const map = new Uint8Array(w * h);
  const sides = [[w, h, 1, (a, d) => [a, d]], [h, w, 0.8, (a, d) => [d, a]], [h, w, 0.8, (a, d) => [w - 1 - d, a]], [w, h, 0.55, (a, d) => [a, h - 1 - d]]];
  sides.forEach(([long, across, share, at], n) => {
    for (let a = 0; a < long; a++) {
      const tongue = part(Math.floor(a / 5), n + 1) ** 2 * (0.55 + 0.45 * Math.sin((((a % 5) + 0.5) / 5) * Math.PI));
      const swell = 0.4 + 0.3 * Math.sin(a / 11 + n * 2) * Math.sin(a / 4.3 + n);
      const corner = Math.max(0, 1 - Math.min(a, long - 1 - a) / (deep * 2.2)) * (n === 3 ? 0.4 : 1);
      const reach = Math.max(1, deep * share * (swell + 0.6 * tongue + corner));
      for (let d = 0; d < reach && d < across; d++) {
        const v = 1 - d / reach, [x, y] = at(a, d), i = y * w + x;
        const tone = v > 0.62 ? 1 : v > 0.34 ? ((x + y) % 2 ? 1 : 2) : v > 0.12 ? (x % 2 === 0 && y % 2 === 0 ? 2 : 0) : x % 4 === 0 && y % 4 === 0 ? 3 : 0;
        if (tone && (!map[i] || tone < map[i])) map[i] = tone;
      }
    }
  });
  return map;
}
