import { isPotion } from "./game.js";

// Potion art for the hearts (healing potions, ranks 2 to 10). One flask for every rank: the liquid rises
// two rows per rank, and each tier ADDS details on top of the one below (tools/potions/potions.py):
//   2-4 a bone-stoppered flask, 5-7 + twine and a parchment tag, 8-9 + a wax seal and a heart charm,
//   10 + a heart stopper, glowing liquid and sparkles.
// Every sheet is 32 frames of 48x48 px in one row, 100 ms each: a 3.2 s loop, exactly four grunt idles.
export const POTION_FRAMES = 32;
export const POTION_FRAME_MS = 100;
export const POTION_LOOP_MS = POTION_FRAMES * POTION_FRAME_MS;
export const POTION_TIERS = { draught: [2, 4], tonic: [5, 7], elixir: [8, 9], panacea: [10, 10] };

export function potionTier(rank) {
  return Object.keys(POTION_TIERS).find((t) => rank >= POTION_TIERS[t][0] && rank <= POTION_TIERS[t][1]) ?? null;
}

export function potionArt(card) {
  if (!card || !isPotion(card)) return null;
  const tier = potionTier(card.rank);
  return tier ? { rank: card.rank, tier } : null;
}

// Each rank starts at its own frame so potions in one room don't bubble in step. Ranks 2 to 9 all differ.
export const potionPhase = (rank) => (12 * rank) % POTION_FRAMES;

// The idle's animation-delay (ms, never positive) read off one clock. The game rebuilds its markup on
// every action, so a delay computed from the time keeps each potion's loop running on smoothly instead of
// restarting, and every frame change lands on the same beat.
export function idleDelay(rank, now) {
  const t = (now + potionPhase(rank) * POTION_FRAME_MS) % POTION_LOOP_MS;
  return t === 0 ? 0 : -Math.round(t);
}

// ---- drinking one (the pictures are in tools/potions/heal.py) ----
// The flask boils over for two frames, bursts, and its hearts fly to the health bar.
export const BOIL_MS = 60;
export const HEART_FRAMES = 7;
export const HEART_FRAME_MS = 28;
export const HEART_SPREAD_MS = 90;          // from the first heart to the last

// The rows of the splash sheet and of the stopper sheet.
export const burstRow = (rank) => Object.keys(POTION_TIERS).indexOf(potionTier(rank));
export const stopperRow = (rank) => Math.max(0, burstRow(rank) - 1);

// The hearts that fly for a potion of this rank, more for a bigger one: when each leaves (ms after the burst) and which of
// the pips from..to it lands on, so that they fill the bar from left to right.
export function heartsFor(rank, from, to) {
  const n = 3 + rank, gained = to - from;
  return Array.from({ length: n }, (_, i) => ({ delay: Math.round((i * HEART_SPREAD_MS) / (n - 1)), pip: from + Math.floor((i * gained) / n) }));
}

// When a pip fills, in ms from the tap: as the first heart lands on it. There are always more hearts than pips.
export const pipFillsAt = (hearts, pip) =>
  BOIL_MS + (hearts.find((h) => h.pip === pip) ?? hearts.at(-1)).delay + (HEART_FRAMES - 1) * HEART_FRAME_MS;
