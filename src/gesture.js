import { isMonster } from "./game.js";

export const SWIPE_MIN_PX = 48;

// What a swipe on a card asks for. Monsters take a mostly horizontal swipe (right: strike with the
// weapon, left: fight barehanded); potions and weapons take a mostly upward swipe. A swipe along the
// other axis, or a short one, never resolves a card by accident: it opens the card's choices instead,
// or does nothing if it was too short to be a swipe.
export function swipeIntent(card, dx, dy, minPx = SWIPE_MIN_PX) {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (Math.max(ax, ay) < minPx) return null;
  if (isMonster(card)) {
    return ax > ay ? { action: "fight", mode: dx > 0 ? "weapon" : "bare" } : { action: "select" };
  }
  return dy < 0 && ay > ax ? { action: "use" } : { action: "select" };
}
