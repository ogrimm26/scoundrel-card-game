import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { weaponArt, weaponKind, hasCloth, hasRunes, floatTiming, nextShineIn, WEAPON_KINDS, WEAPON_NAMES, flightPath, wearLevel, tallyMarks,
  EQUIP_FRAMES, EQUIP_FRAME_MS, ICON_ROWS, TALLY_MAX } from "../src/weapon.js";
import { SHINE_MS, SHINE_PAD, FLOAT_MS, TRIM_FRAMES, ICON_RANKS } from "../src/weapon-data.js";

const card = (suit, rank) => ({ suit, rank, id: `${suit}-${rank}` });
const asset = (name) => new URL(`../src/assets/weapon/${name}`, import.meta.url);

test("every diamond 2 to 10 has weapon art, in order dagger, sword, spear, greatsword", () => {
  const order = ["dagger", "sword", "spear", "greatsword"];
  let last = 0;
  for (let rank = 2; rank <= 10; rank++) {
    const art = weaponArt(card("♦", rank));
    assert.ok(art, `${rank}♦`);
    assert.equal(art.kind, weaponKind(rank));
    assert.ok(order.indexOf(art.kind) >= last, "weapons never step down");
    last = order.indexOf(art.kind);
  }
  assert.deepEqual(Object.keys(WEAPON_KINDS).map(Number), [2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.equal(weaponArt(card("♠", 5)), null);
  assert.equal(weaponArt(card("♥", 5)), null);
});

// The filled pixels of one of our own PNGs (indexed colours), as rows of true and false. Colour 0 is clear.
function mask(url) {
  const png = readFileSync(url), width = png.readUInt32BE(16), height = png.readUInt32BE(20), bits = png[24];
  assert.equal(png[25], 3, "indexed colour");
  const parts = [];
  for (let at = 8; at < png.length; at += 12 + png.readUInt32BE(at)) if (png.toString("latin1", at + 4, at + 8) === "IDAT") parts.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
  const raw = inflateSync(Buffer.concat(parts)), stride = Math.ceil(width * bits / 8), rows = [];
  let last = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const type = raw[y * (stride + 1)], line = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let i = 0; i < stride; i++) {
      const a = i ? line[i - 1] : 0, b = last[i], c = i ? last[i - 1] : 0, p = a + b - c;
      const paeth = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c;
      line[i] = (line[i] + [0, a, b, (a + b) >> 1, paeth][type]) & 255;
    }
    rows.push(Array.from({ length: width }, (_, x) => ((line[(x * bits) >> 3] >> (8 - bits - (x * bits) % 8)) & ((1 << bits) - 1)) > 0));
    last = line;
  }
  return rows;
}
const cut = (rows, x0, y0, size) => rows.slice(y0, y0 + size).map((row) => row.slice(x0, x0 + size));
const unlike = (a, b) => a.flat().filter((on, i) => on !== b.flat()[i]).length;
const count = (rows) => rows.flat().filter(Boolean).length;

test("cloth hangs from 3, 5 and 8, runes burn in 6 and 10, and every weapon has a name of its own", () => {
  assert.deepEqual(ICON_RANKS.filter(hasCloth), [3, 5, 8]);
  assert.deepEqual(ICON_RANKS.filter(hasRunes), [6, 10]);
  assert.equal(new Set(ICON_RANKS.map((rank) => WEAPON_NAMES[rank])).size, 9);
  assert.equal(weaponArt(card("♦", 4)).name, WEAPON_NAMES[4]);
});

test("nine weapons have nine silhouettes, on their cards and in the dock, and grow with their rank", () => {
  // As they hang on the card, cloth and all: the trim's first frame lies over the still.
  const cards = ICON_RANKS.map((rank) => {
    const pad = String(rank).padStart(2, "0"), still = mask(asset(`weapon_${pad}.png`));
    if (!hasCloth(rank)) return still;
    const trim = cut(mask(asset(`weapon_${pad}_trim.png`)), 0, 0, 48);
    return still.map((row, y) => row.map((on, x) => on || trim[y][x]));
  });
  const sheet = mask(asset("weapon_icons_16.png")), icons = ICON_RANKS.map((_, i) => cut(sheet, 16 * i, 0, 16));
  for (let i = 0; i < 9; i++) for (let j = i + 1; j < 9; j++) {
    assert.ok(unlike(cards[i], cards[j]) >= 150, `cards ${i + 2} and ${j + 2} have too much of one shape`);
    assert.ok(unlike(icons[i], icons[j]) >= 20, `icons ${i + 2} and ${j + 2} have too much of one shape`);
  }
  for (let i = 1; i < 9; i++) if (weaponKind(i + 2) === weaponKind(i + 1)) assert.ok(count(cards[i]) > count(cards[i - 1]), `${i + 2} is slighter than ${i + 1}`);
  const heaviest = Math.max(...cards.slice(0, 7).map(count));
  assert.ok(count(cards[8]) > heaviest * 1.25 && count(cards[7]) > heaviest, "the greatswords outweigh everything else");
});

test("every rank has a still and a shine sheet whose width matches its frame timings", () => {
  const size = (name) => { const png = readFileSync(asset(name)); return [png.readUInt32BE(16), png.readUInt32BE(20)]; };
  const css = readFileSync(new URL("../src/weapon.css", import.meta.url), "utf8"), shine = 48 + 2 * SHINE_PAD;
  assert.ok(css.includes(`.weapon-sprite.shining{inset:calc(-${SHINE_PAD}px*var(--a))}`), "a shine's cell is laid over the still");
  for (const rank of ICON_RANKS) {
    const pad = String(rank).padStart(2, "0");
    assert.deepEqual(size(`weapon_${pad}.png`), [48, 48]);
    assert.deepEqual(size(`weapon_${pad}_shine.png`), [shine * SHINE_MS[rank].length, shine], `rank ${rank} frames`);
    // What sways or glows is a layer of its own; the plain weapons have none.
    assert.equal(existsSync(asset(`weapon_${pad}_trim.png`)), hasCloth(rank) || hasRunes(rank), `rank ${rank} trim`);
    if (hasCloth(rank) || hasRunes(rank)) assert.deepEqual(size(`weapon_${pad}_trim.png`), [48 * TRIM_FRAMES, 48]);
  }
  assert.deepEqual(size("shadows.png"), [48 * 4, 48 * ICON_RANKS.length]);
  assert.deepEqual(size("weapon_icons_16.png"), [16 * ICON_RANKS.length, 16 * ICON_ROWS.count]);
  assert.ok(css.includes(`calc(${16 * ICON_RANKS.length}px*var(--wi)) calc(${16 * ICON_ROWS.count}px*var(--wi))`), "the style sheet knows the icon sheet's size");
});

test("wear stays mild: a worn icon keeps its shape but for a nick or two, and a spent one loses no more", () => {
  const sheet = mask(asset("weapon_icons_16.png")), at = (rank, row) => cut(sheet, 16 * ICON_RANKS.indexOf(rank), 16 * row, 16);
  for (const rank of ICON_RANKS) for (const row of [...ICON_ROWS.worn, ICON_ROWS.spent]) assert.ok(unlike(at(rank, 0), at(rank, row)) <= 3, `${rank}, row ${row}`);
  for (const rank of ICON_RANKS) assert.equal(unlike(at(rank, 0), at(rank, ICON_ROWS.away)), 0, "put away it is the dark shape of itself");
});

test("the hover's steps in the style sheet are the ones the art was timed for", () => {
  const css = readFileSync(new URL("../src/weapon.css", import.meta.url), "utf8");
  const total = FLOAT_MS.reduce((a, b) => a + b);
  let at = 0;
  const steps = FLOAT_MS.map((ms) => { const p = Math.round((at / total) * 1e4) / 100; at += ms; return p; });
  for (const name of ["weapon-float", "weapon-shadow"]) {
    const block = css.slice(css.indexOf(`@keyframes ${name}{`)).split("}}")[0];
    assert.deepEqual([...block.matchAll(/([\d.]+)%\{/g)].map((m) => Number(m[1])), steps, name);
  }
  assert.ok(css.includes(`steps(${TRIM_FRAMES})`));
});

test("a weapon flies from its card to the socket: up first, faster and faster, and there on the last frame", () => {
  const from = { x: 290, y: 275 }, to = { x: 40, y: 770 };
  const path = flightPath(from, to);
  assert.equal(path.length, EQUIP_FRAMES);
  assert.ok(EQUIP_FRAMES * EQUIP_FRAME_MS <= 200, "it lands within a fifth of a second");
  assert.ok(path[0].y < from.y && path[1].y < path[0].y, "it leaps off the card on the very first frame");
  assert.deepEqual(path.at(-1), to);
  const step = (k) => Math.hypot(path[k].x - path[k - 1].x, path[k].y - path[k - 1].y);
  for (let k = 4; k < EQUIP_FRAMES - 1; k++) assert.ok(step(k) > step(k - 1) * 0.8, `frame ${k} does not dawdle`);
  // What it leaves in the air behind it stands where it was half a frame and a frame before.
  assert.deepEqual(flightPath(from, to, 1).slice(1), path.slice(0, -1));
});

test("each weapon's flight and the icon's own sheet have the frames fx.js plays", () => {
  const size = (name) => { const png = readFileSync(new URL(`../src/assets/fx/${name}.png`, import.meta.url)); return [png.readUInt32BE(16), png.readUInt32BE(20)]; };
  for (let rank = 2; rank <= 10; rank++) assert.deepEqual(size(`spin_${String(rank).padStart(2, "0")}`), [64 * EQUIP_FRAMES, 64 * 3]);
  assert.deepEqual(size("blade"), [24 * 22, 24 * ICON_RANKS.length]);
  assert.deepEqual(size("clank"), [64 * 6, 64 * 2]);
  assert.deepEqual(size("ward"), [96 * 6, 96]);
});

test("wear grows gently and stops, and the tally is struck through at every fifth kill", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 12].map(wearLevel), [0, 1, 1, 2, 2, 3, 3, 3]);
  assert.deepEqual(tallyMarks(0), []);
  assert.deepEqual(tallyMarks(4).map((m) => m.across), [false, false, false, false]);
  assert.deepEqual(tallyMarks(5).map((m) => m.across), [false, false, false, false, true]);
  assert.equal(tallyMarks(30).length, TALLY_MAX);
  assert.ok(tallyMarks(10).every((m) => m.x >= -1 && m.x <= 23), "all of it fits on the socket");
});

test("the float keeps each card's own phase across re-renders and stays within ±10% of the period", () => {
  const a = floatTiming("♦-7", 1000, 1500), b = floatTiming("♦-7", 1000 + a.period, 1500);
  assert.equal(a.period, b.period);
  assert.equal(a.delay, b.delay);
  for (let r = 2; r <= 10; r++) {
    const { period, delay } = floatTiming(`♦-${r}`, 12345, 1500);
    assert.ok(period >= 1350 && period <= 1650);
    assert.ok(delay <= 0 && delay > -period);
  }
  assert.notEqual(floatTiming("♦-2", 0).delay, floatTiming("♦-3", 0).delay);
});

test("shines come every 3 to 6 seconds", () => {
  assert.equal(nextShineIn(() => 0), 3000);
  assert.ok(nextShineIn(() => 0.9999) < 6000);
});
