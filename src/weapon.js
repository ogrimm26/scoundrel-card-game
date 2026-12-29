import { isWeapon } from "./game.js";

// Weapon cards (diamonds 2 to 10). Four kinds, in order of power, and a fight goes by the kind: 2-3 dagger, 4-6 sword,
// 7-8 spear, 9-10 greatsword. Every rank is a weapon of its own, with its own shape and hilt (tools/weapons/weapons.py), and
// takes up more room than the one before it. Runes burn in 6 and 10; from 3, 5 and 8 hangs some cloth.
export const WEAPON_KINDS = {
  2: "dagger", 3: "dagger",
  4: "sword", 5: "sword", 6: "sword",
  7: "spear", 8: "spear",
  9: "greatsword", 10: "greatsword"
};
export const WEAPON_NAMES = {
  2: "Bone knife", 3: "Stiletto",
  4: "Falchion", 5: "Knight's sword", 6: "Rune sword",
  7: "Boar spear", 8: "Partisan",
  9: "Flamberge", 10: "Evensong"
};

export const weaponKind = (rank) => WEAPON_KINDS[rank] ?? null;
export const hasCloth = (rank) => [3, 5, 8].includes(rank);          // a ribbon, a sword knot, a pennon
export const hasRunes = (rank) => rank === 6 || rank === 10;

// What a card's weapon art is, or null for anything that isn't a weapon with art.
export function weaponArt(card) {
  if (!card || !isWeapon(card)) return null;
  const kind = weaponKind(card.rank);
  return kind ? { rank: card.rank, kind, name: WEAPON_NAMES[card.rank] } : null;
}

// The idle float runs on one clock: a card's place in the cycle comes from the time, so it carries on
// smoothly when the room re-renders, and each card has its own offset and a slightly different period.
export function floatTiming(cardId, now, base = 1500) {
  let h = 2166136261;
  for (const ch of String(cardId)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const u = (h >>> 0) / 4294967296;                 // 0..1, fixed per card
  const period = Math.round(base * (0.9 + 0.2 * u)); // ±10%
  const phase = Math.round(u * 7919) % period;
  return { period, delay: -Math.round((now + phase) % period) };
}

// How long until a card's next shine: 3 to 6 seconds, different every time.
export const nextShineIn = (random = Math.random) => 3000 + Math.floor(random() * 3000);

// ---- taking a weapon up: how it flies from its card to the socket (the pictures are in tools/weapons/flight.py) ----
export const EQUIP_FRAMES = 8;
export const EQUIP_FRAME_MS = 24;
// Its place along the way at each frame: it lifts off the card, hangs for a moment, and then falls faster and faster.
const ALONG = [0, 0, 0.08, 0.24, 0.45, 0.68, 0.88, 1];
const HOP = [6, 14, 0, 0, 0, 0, 0, 0];             // how far it has jumped up off its hook, in CSS px

// Points from one place to another along an arc that rises and bows outward first. back: how many frames behind, for
// what it leaves in the air behind it.
export function flightPath(from, to, back = 0) {
  const bend = { x: Math.max(from.x, to.x) + 36, y: from.y - 44 };
  return Array.from({ length: EQUIP_FRAMES }, (_, k) => {
    const i = Math.max(0, k - back), lo = Math.floor(i), f = i - lo;
    const mix = (list) => list[lo] + ((list[lo + 1] ?? list[lo]) - list[lo]) * f;
    const t = mix(ALONG), u = 1 - t;
    const at = (axis) => u * u * from[axis] + 2 * u * t * bend[axis] + t * t * to[axis];
    return { x: at("x"), y: at("y") - mix(HOP) };
  });
}

// ---- wear: only for show ----
// How worn the icon looks: a nick at the first kill, more at the third and the fifth.
export const wearLevel = (kills) => kills <= 0 ? 0 : Math.min(3, Math.ceil(kills / 2));
// The rows of the icon sheet (tools/weapons/export.py).
export const ICON_ROWS = { whole: 0, away: 1, worn: [0, 2, 3, 4], spent: 5, count: 6 };

// The tally on the socket: four strokes and a fifth across them, twice at most. In art pixels from the first stroke.
export const TALLY_MAX = 10;
export function tallyMarks(kills) {
  return Array.from({ length: Math.max(0, Math.min(kills, TALLY_MAX)) }, (_, i) => {
    const group = Math.floor(i / 5), stroke = i % 5;
    return { x: group * 14 + (stroke < 4 ? stroke * 3 : -1), across: stroke === 4 };
  });
}
