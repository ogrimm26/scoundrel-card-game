import test from "node:test";
import assert from "node:assert/strict";
import { inflateSync } from "node:zlib";
import { skeletonArt, tierClips, TIER_NAMES } from "../src/skeleton.js";
import { GLYPHS, SUITS, textBitmap, indexBitmap, gothicIndex, gothicText } from "../src/gothic.js";
import { rankLabel, resolveCard } from "../src/game.js";
import { SHEET_FRAMES, attackFrames, blowKind } from "../src/fight.js";
import { readFileSync, readdirSync, statSync } from "node:fs";

const card = (suit, rank) => ({ suit, rank, id: `${suit}-${rank}` });
const stateWith = (room, extra = {}) => ({
  deck: [], room, discard: [], health: 20, maxHealth: 20,
  weapon: null, weaponLastKill: null, potionsUsed: false,
  fledLastRoom: false, roomsCleared: 0, actionsThisRoom: 0, status: "playing", log: [], lastAction: null,
  ...extra
});

const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
const sheetOf = (rank, clip) => `skeleton/rank_${String(rank).padStart(2, "0")}_${clip}`;

test("every monster rank has a figure of its own", () => {
  for (const suit of ["♠", "♣"]) {
    for (let rank = 2; rank <= 14; rank++) {
      const art = skeletonArt(card(suit, rank));
      assert.ok(art, `${rank}${suit}`);
      assert.deepEqual(art, { rank });
    }
  }
  assert.equal(skeletonArt(card("♥", 7)), null);
  assert.equal(skeletonArt(card("♦", 9)), null);
  assert.deepEqual(Object.keys(TIER_NAMES).map(Number), RANKS);
});

test("a tier skeleton attacks when it hurts you, then dies; mid-room it uses the short death", () => {
  const m = card("♠", 9);
  const before = stateWith([m, card("♥", 2), card("♦", 3), card("♣", 4)], { deck: [card("♠", 7)] });
  assert.deepEqual(tierClips(before, resolveCard(before, m.id, "bare"), m), ["attack", "death_short"]);
  const armed = stateWith([m, card("♥", 2), card("♦", 3), card("♣", 4)], { deck: [card("♠", 7)], weapon: card("♦", 10) });
  assert.deepEqual(tierClips(armed, resolveCard(armed, m.id, "weapon"), m), ["death_short"]);
});

test("a tier skeleton gets the full death when its fight ends the room", () => {
  const m = card("♣", 9);
  const before = stateWith([m, card("♥", 2)], { deck: [card("♠", 7), card("♠", 8), card("♠", 9), card("♠", 10)],
    weapon: card("♦", 10), actionsThisRoom: 2 });
  const after = resolveCard(before, m.id, "weapon");
  assert.ok(after.roomsCleared > before.roomsCleared, "this fight should clear the room");
  assert.deepEqual(tierClips(before, after, m), ["death"]);
});

test("if the hero falls a skeleton only attacks, and a grunt dies like the rest", () => {
  const m = card("♣", 14);
  const before = stateWith([m, card("♥", 2), card("♦", 3), card("♣", 4)], { health: 5 });
  const after = resolveCard(before, m.id, "bare");
  assert.equal(after.status, "lost");
  assert.deepEqual(tierClips(before, after, m), ["attack"]);
  const g = card("♠", 3);
  assert.deepEqual(tierClips(stateWith([g, m], { deck: [m] }), { ...stateWith([m]), health: 17 }, g), ["attack", "death_short"]);
  assert.deepEqual(tierClips(before, after, card("♥", 3)), []);
});

test("every skeleton's sheets have one 48px frame for each the fight counts on", () => {
  const png = (path) => { const b = readFileSync(new URL(`../src/assets/${path}.png`, import.meta.url)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
  const frames = (rank, clip) => clip === "attack" ? attackFrames(rank) : SHEET_FRAMES[clip];
  for (const clip of ["attack", "death", "death_short"]) {
    for (const rank of RANKS) assert.deepEqual(png(sheetOf(rank, clip)), [48 * frames(rank, clip), 48], `${rank} ${clip}`);
  }
});

// The sheets themselves: every cell as 48 rows of 48 colours, "" where it is clear. They are indexed, and may pack two pixels in a byte.
function cells(path) {
  const b = readFileSync(new URL(`../src/assets/${path}.png`, import.meta.url)), chunks = {};
  for (let at = 8; at < b.length; at += 12 + b.readUInt32BE(at)) {
    const name = b.toString("latin1", at + 4, at + 8);
    chunks[name] = Buffer.concat([chunks[name] ?? Buffer.alloc(0), b.subarray(at + 8, at + 8 + b.readUInt32BE(at))]);
  }
  const [w, h, bits, type] = [chunks.IHDR.readUInt32BE(0), chunks.IHDR.readUInt32BE(4), chunks.IHDR[8], chunks.IHDR[9]];
  assert.equal(type, 3, `${path} is indexed`);
  const wide = Math.ceil(w * bits / 8), raw = inflateSync(chunks.IDAT), out = Buffer.alloc(wide * h);
  for (let y = 0; y < h; y++) {
    const filter = raw[y * (wide + 1)];
    for (let i = 0; i < wide; i++) {
      const left = i ? out[y * wide + i - 1] : 0, up = y ? out[(y - 1) * wide + i] : 0, corner = i && y ? out[(y - 1) * wide + i - 1] : 0;
      const p = left + up - corner, near = [left, up, corner].sort((m, n) => Math.abs(p - m) - Math.abs(p - n))[0];
      out[y * wide + i] = raw[y * (wide + 1) + 1 + i] + [0, left, up, (left + up) >> 1, near][filter];
    }
  }
  const colour = (x, y) => {
    const i = (out[y * wide + (x * bits >> 3)] >> (8 - bits - x * bits % 8)) & ((1 << bits) - 1);
    return chunks.tRNS?.[i] === 0 ? "" : chunks.PLTE.toString("hex", 3 * i, 3 * i + 3);
  };
  return Array.from({ length: w / 48 }, (_, f) => Array.from({ length: h }, (_, y) => Array.from({ length: 48 }, (_, x) => colour(48 * f + x, y))));
}

// tools/skeletons/rig.py: KEYS. Ink and plum are the outline, the last is a glint, which may shine past it.
const DARK = ["", "1b0f22", "241530"], GLINT = "fffaf0";
const PALETTE = new Set([...DARK, GLINT, ..."3a2347 59406a 5b4a72 8a78a0 b9a9cc 4a1a2c 74283b 9c3d4c c8424f f2907f 5d5a73 9896ad dcdbe8 a08f8c dccfb6 f6eedb".split(" "),
  ..."5a3c2c 8e6a34 cba352 f6e3a4 4a2a2c 7d4a38 b27a50 2f3a5e 52668f 97aecd dfebf8 1f4f4c 4a9a86 a9dfc4".split(" ")]);
const CLIPS = ["idle", "attack", "death", "death_short"];

test("every frame of every skeleton keeps to the palette and has ink all round it", () => {
  for (const rank of RANKS) for (const clip of CLIPS) cells(sheetOf(rank, clip)).forEach((g, f) => {
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
      const k = g[y][x], where = `${rank} ${clip} ${f} at ${x}, ${y}`;
      assert.ok(PALETTE.has(k), `${where}: ${k}`);
      if (DARK.includes(k) || k === GLINT || (rank === 14 && clip === "attack" && y > 33)) continue;   // the tyrant's sweep is light
      for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) assert.notEqual(g[y + j]?.[x + i], "", `${where} has no outline`);
    }
  });
});

test("nothing a standing skeleton holds or wears is cut off by its cell: only ink may lie on the left, right and top edge", () => {
  for (const rank of RANKS) cells(sheetOf(rank, "idle")).forEach((g, f) => {
    for (let i = 0; i < 48; i++) for (const [x, y] of [[0, i], [47, i], [i, 0]]) assert.ok(DARK.includes(g[y][x]), `${rank} idle ${f} at ${x}, ${y}: ${g[y][x]}`);
  });
  // The swords and knives have their whole point in every frame, the last of the cut and the white one too.
  for (const rank of [2, 3, 4, 5, 6, 7, 8, 9]) cells(sheetOf(rank, "attack")).forEach((g, f) => {
    for (let i = 0; i < 48; i++) for (const [x, y] of [[0, i], [47, i], [i, 0], [i, 47]]) assert.ok(DARK.includes(g[y][x]), `${rank} attack ${f} at ${x}, ${y}: ${g[y][x]}`);
  });
});

test("a skeleton stands on the same spot in every frame but its falls, and falls onto the same ground", () => {
  const foot = (g) => Math.max(...g.flatMap((row, y) => row.some(Boolean) ? [y] : []));
  for (const rank of RANKS) {
    const rest = cells(sheetOf(rank, "idle"))[0];
    for (const clip of ["idle", "attack"]) cells(sheetOf(rank, clip)).forEach((g, f) => {
      for (const x of [18, 19, 20, 27, 28]) assert.equal(Boolean(g[45][x]), Boolean(rest[45][x]), `${rank} ${clip} ${f}: column ${x}`);
    });
    for (const clip of ["death", "death_short"]) for (const g of cells(sheetOf(rank, clip)).slice(5)) assert.ok(foot(g) >= 45 && foot(g) <= 47, `${rank} ${clip}`);
  }
});

test("a fight starts from the idle's first cell", () => {
  for (const rank of RANKS) if (rank < 14) assert.deepEqual(cells(sheetOf(rank, "attack"))[0], cells(sheetOf(rank, "idle"))[0], `${rank}`);   // the tyrant's sword is over his shoulder by then
});

// tools/skeletons/kits.py: 2 to 5, 6 to 9, 10 to K and A are four figures, and within a group each rank is the one below it and a little more.
const GROUPS = [[2, 3, 4, 5], [6, 7, 8, 9], [10, 11, 12, 13], [14]];
const rests = () => Object.fromEntries(RANKS.map((rank) => [rank, cells(sheetOf(rank, "idle"))[0]]));
const apart = (a, b, y0 = 0, y1 = 48) => { let n = 0; for (let y = y0; y < y1; y++) for (let x = 0; x < 48; x++) if (a[y][x] !== b[y][x]) n++; return n; };

test("a group is one figure that grows: ranks beside each other differ, but less than the groups do", () => {
  const rest = rests();
  for (const group of GROUPS) for (let i = 1; i < group.length; i++) {
    const n = apart(rest[group[i - 1]], rest[group[i]]);
    assert.ok(n >= 25, `${group[i - 1]} and ${group[i]} differ in only ${n} pixels`);
  }
  // The head says which group it is: the hood is one colour and one shape in each.
  for (const group of GROUPS) for (const other of GROUPS) if (group !== other) for (const a of group) for (const b of other) {
    const near = Math.max(...group.map((r) => apart(rest[a], rest[r], 10, 21)));
    assert.ok(apart(rest[a], rest[b], 10, 21) > near, `${a}'s hood is as near to ${b}'s as to its own group's`);
  }
});

test("nothing bulky: every rank keeps its bare ribs and legs, a hood close to its skull, and shoulders no wider than its hood", () => {
  const rest = rests(), bone = new Set(["f6eedb", "dccfb6", "a08f8c"]);
  const count = (g, x0, x1, y0, y1) => { let n = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (bone.has(g[y][x])) n++; return n; };
  for (const rank of RANKS) {
    const g = rest[rank];
    assert.ok(count(g, 18, 29, 26, 32) >= 24, `${rank}: ribs`);
    assert.ok(count(g, 15, 32, 39, 45) >= 40, `${rank}: legs`);
    for (let y = 12; y <= 20; y++) for (const x of [11, 36]) if (x === 11 || rank < 10) assert.equal(g[y][x], "", `${rank}: its hood is wide at ${x}, ${y}`);
    for (let y = 22; y <= 25; y++) if (rank < 14) assert.equal(g[y].slice(0, 11).join(""), "", `${rank}: its shoulder is wide in row ${y}`);   // his cape is the widest
  }
});

test("the skeletons' sheets stay small, for a phone fetches them all", () => {
  const dir = (name) => new URL(`../src/assets/${name}/`, import.meta.url);
  const size = ["skeleton", "grunt"].flatMap((name) => readdirSync(dir(name)).map((f) => statSync(new URL(f, dir(name))).size)).reduce((a, b) => a + b);
  assert.ok(size < 300 * 1024, `${size} bytes`);
});

// The idles' timelines, written by tools/skeletons/build.py together with the sheets they play.
const css = readFileSync(new URL("../src/skeleton-idle.css", import.meta.url), "utf8");
const timeline = (name) => {
  const body = css.match(new RegExp(`@keyframes ${name}\\{(.*)\\}\\n`))[1];
  const at = [...body.matchAll(/([\d.%,]+)\{background-position-x:(?:0|calc\(-\d+px\*var\(--\w\)\*(\d+)\))\}/g)]
    .flatMap(([, when, cell]) => when.split(",").map((t) => [parseFloat(t), Number(cell ?? 0)]));
  return at.sort((a, b) => a[0] - b[0]);
};
const cellsOf = (path, cell = 48) => readFileSync(new URL(`../src/assets/${path}.png`, import.meta.url)).readUInt32BE(16) / cell;

test("each idle plays every cell of its sheet and no other, and starts and ends its round breathing", () => {
  const used = (name) => timeline(name).map(([, cell]) => cell);
  const common = ["skeleton-see", "skeleton-wake", "skeleton-seethe"].flatMap(used);   // the same cells in every sheet
  for (const rank of RANKS) {
    const idle = timeline(`idle-${blowKind(rank)}`), path = sheetOf(rank, "idle");
    assert.deepEqual([...new Set([...idle.map(([, cell]) => cell), ...common])].sort((a, b) => a - b), [...Array(cellsOf(path)).keys()], path);
    assert.deepEqual([idle[0], idle.at(-1)[1]], [[0, 0], 7], path);
    assert.ok(idle.every(([t], i) => i === 0 || t > idle[i - 1][0]), "every cell has its moment");
  }
  assert.equal(Math.max(...used("grunt-flame")) + 1, cellsOf("grunt/card_flame", 15));
});

test("two skeletons of one kind in one room are not in step: most of the time they show different cells", () => {
  for (const kind of ["dagger", "sword", "soldier", "spear", "greatsword"]) {
    const [, round, lag] = css.match(new RegExp(`--idle:idle-${kind} ([\\d.]+)s step-end calc\\(var\\(--clock,0s\\) - var\\(--i,0\\)\\*([\\d.]+)s\\)`)).map(Number);
    const idle = timeline(`idle-${kind}`);
    const shows = (seat, t) => idle.findLast(([at]) => at <= ((t + seat * lag) % round) / round * 100)[1];
    for (const apart of [1, 2, 3]) {
      let same = 0;
      for (let k = 0; k < 400; k++) if (shows(0, k / 400 * round) === shows(apart, k / 400 * round)) same++;
      assert.ok(same / 400 < 0.25, `${kind}, ${apart} seats apart: ${same / 4}%`);
    }
  }
});

test("gothic glyphs are 11 rows of 7 and suits 7 by 7, as in the locked set", () => {
  for (const [ch, rows] of Object.entries(GLYPHS)) {
    assert.equal(rows.length, 11, ch);
    for (const row of rows) assert.match(row, /^[.#]{7}$/, ch);
  }
  for (const [ch, rows] of Object.entries(SUITS)) {
    assert.equal(rows.length, 7, ch);
    for (const row of rows) assert.match(row, /^[.#]{7}$/, ch);
  }
});

test("gothic text is proportional with a 1px gap, and each card index is rank over suit", () => {
  const one = textBitmap("1");
  assert.equal(one.length, 11);
  assert.equal(one[0].length, 4);                     // "1" inks only its first four columns
  const ten = textBitmap("10");
  assert.equal(ten[0].length, 4 + 1 + 6);             // "0" inks six columns
  assert.ok(ten.every((row) => row[4] === false));    // the gap column is empty
  for (let rank = 2; rank <= 14; rank++) {
    const idx = indexBitmap(rankLabel(rank), "♠");
    assert.equal(idx.length, 11 + 2 + 7);
    assert.ok(idx[11].every((p) => !p) && idx[12].every((p) => !p));
    assert.ok(idx.every((row) => row.length === idx[0].length));
  }
});

test("gothic SVG draws the ink in currentColor over a 1px shadow, and covers every card label", () => {
  for (let rank = 2; rank <= 14; rank++) {
    for (const suit of ["♠", "♣", "♥", "♦"]) {
      const svg = gothicIndex(rankLabel(rank), suit);
      assert.match(svg, /^<svg class="gothic gothic-index" viewBox="0 0 \d+ 21"/);
      assert.match(svg, /<g class="gothic-shadow">(<rect [^>]+\/>)+<\/g><g fill="currentColor">(<rect [^>]+\/>)+<\/g><\/svg>$/);
    }
  }
  assert.match(gothicText("20/20"), /viewBox="0 0 \d+ 12"/);
  assert.throws(() => gothicText("X"));
});
