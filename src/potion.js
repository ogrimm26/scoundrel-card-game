import { isPotion } from "./game.js";

// Potion art for the hearts (healing potions, ranks 2 to 10). One flask for every rank: the liquid rises
// two rows per rank, and each tier ADDS details on top of the one below (tools/potions/potions.py):
//   2-4 a bone-stoppered flask, 5-7 + twine and a parchment tag, 8-9 + a wax seal and a heart charm,
//   10 + a heart stopper, glowing liquid and sparkles.
// Every sheet is 8 frames of 48x48 px in one row, 200 ms each: a 1.6 s loop, exactly two grunt idles.
export const POTION_FRAMES = 8;
export const POTION_FRAME_MS = 200;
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
export const potionPhase = (rank) => (3 * rank) % POTION_FRAMES;

// The idle's animation-delay (ms, never positive) read off one clock. The game rebuilds its markup on
// every action, so a delay computed from the time keeps each potion's loop running on smoothly instead of
// restarting, and every frame change lands on the same 200 ms beat.
export function idleDelay(rank, now) {
  const t = (now + potionPhase(rank) * POTION_FRAME_MS) % POTION_LOOP_MS;
  return t === 0 ? 0 : -Math.round(t);
}
