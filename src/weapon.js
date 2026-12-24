import { isWeapon } from "./game.js";

// Weapon cards (diamonds 2 to 10). Four weapons, matching the ones the skeletons carry, in order of power:
//   2-3 dagger, 4-6 sword (the soldiers' longsword), 7-8 spear, 9-10 greatsword.
// Within a weapon each rank only ADDS a detail: the second card adds a crimson tassel, the third (6) keeps it
// and adds glowing violet runes; 10, the best weapon in the deck, has both.
export const WEAPON_KINDS = {
  2: "dagger", 3: "dagger",
  4: "sword", 5: "sword", 6: "sword",
  7: "spear", 8: "spear",
  9: "greatsword", 10: "greatsword"
};
export const WEAPON_NAMES = { dagger: "DAGGER", sword: "SWORD", spear: "SPEAR", greatsword: "GREATSWORD" };

export const weaponKind = (rank) => WEAPON_KINDS[rank] ?? null;
export const hasTassel = (rank) => [3, 5, 6, 8, 10].includes(rank);
export const hasRunes = (rank) => rank === 6 || rank === 10;

// What a card's weapon art is, or null for anything that isn't a weapon with art.
export function weaponArt(card) {
  if (!card || !isWeapon(card)) return null;
  const kind = weaponKind(card.rank);
  return kind ? { rank: card.rank, kind, name: WEAPON_NAMES[kind] } : null;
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
