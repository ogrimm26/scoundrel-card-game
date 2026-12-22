// A fast, allocation-light copy of the rules in src/game.js, for simulating many games. Cards are small
// integers: kind * 32 + (clubs ? 16 : 0) + rank, with kind 0 = monster, 1 = potion, 2 = weapon.
// test/sim.test.js plays the same random games through both engines and checks they agree step by step.
import { createDeck, isMonster, isPotion } from "../src/game.js";

export const MONSTER = 0, POTION = 1, WEAPON = 2;
export const NONE = 99;
export const kindOf = (c) => c >> 5;
export const rankOf = (c) => c & 15;

export const encode = (card) =>
  (isMonster(card) ? MONSTER : isPotion(card) ? POTION : WEAPON) * 32 + (card.suit === "♣" ? 16 : 0) + card.rank;

export const DECK = createDeck().map(encode);

export function shuffled(random) {
  const d = DECK.slice();
  for (let i = d.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const t = d[i]; d[i] = d[j]; d[j] = t;
  }
  return d;
}

// status: 0 playing, 1 won, -1 lost. last: rank of the weapon's last kill, NONE when fresh.
export function newGame(deck, lte = false) {
  const d = deck.slice();
  return { deck: d.slice(4), room: d.slice(0, 4), hp: 20, w: 0, last: NONE, pot: false, fled: false,
    acts: 0, status: 0, lastCard: -1, lte };
}

export const clone = (s) => ({ ...s, deck: s.deck, room: s.room.slice() });

export function canWeapon(s, c) {
  if (!s.w || kindOf(c) !== MONSTER) return false;
  if (s.last === NONE) return true;
  return s.lte ? rankOf(c) <= s.last : rankOf(c) < s.last;
}

export const canFlee = (s) => s.status === 0 && !s.fled && s.room.length === 4 && s.acts === 0 && s.deck.length > 0;

// Resolve room[i]; useWeapon only matters for monsters. Returns a new state; the deck array is shared
// and never mutated, so cloning stays cheap.
export function resolve(s0, i, useWeapon) {
  const s = clone(s0);
  const c = s.room[i];
  s.room.splice(i, 1);
  s.acts += 1;
  s.lastCard = c;
  const k = kindOf(c), r = rankOf(c);
  if (k === MONSTER) {
    const use = useWeapon && canWeapon(s, c);
    s.hp -= use ? Math.max(0, r - s.w) : r;
    if (use) s.last = r;
  } else if (k === POTION) {
    if (!s.pot) s.hp = Math.min(20, s.hp + r);
    s.pot = true;
  } else {
    s.w = r; s.last = NONE;
  }
  if (s.hp <= 0) { s.status = -1; return s; }
  if (s.room.length === 0) { s.status = 1; return s; }
  if (s.acts === 3 && s.room.length === 1) {
    s.pot = false; s.fled = false; s.acts = 0;
    const take = Math.min(3, s.deck.length);
    s.room.push(...s.deck.slice(0, take));
    s.deck = s.deck.slice(take);
  }
  return s;
}

export function flee(s0) {
  if (!canFlee(s0)) return s0;
  const s = clone(s0);
  const all = s.deck.concat(s.room);
  s.room = all.slice(0, 4);
  s.deck = all.slice(4);
  s.fled = true; s.pot = false; s.acts = 0;
  return s;
}

// The printed scoring (see scoreGame in src/game.js).
export function score(s) {
  if (s.status === -1) {
    let left = 0;
    for (const c of s.room) if (kindOf(c) === MONSTER) left += rankOf(c);
    for (const c of s.deck) if (kindOf(c) === MONSTER) left += rankOf(c);
    return Math.min(0, s.hp) - left;
  }
  if (s.status === 1) return s.hp + (s.hp === 20 && kindOf(s.lastCard) === POTION ? rankOf(s.lastCard) : 0);
  return null;
}

// Seeded generator (mulberry32).
export function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
