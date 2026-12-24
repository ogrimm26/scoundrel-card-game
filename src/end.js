// What the end screen says of a run. Pure, so it can be tested; hud.js draws it.
import { cardName, remainingCards } from "./game.js";

// Time on a tile: 4:41, and whole minutes where that would no longer fit.
export function clockFace(ms) {
  const s = Math.floor(ms / 1000), m = Math.floor(s / 60);
  return m < 100 ? { label: "Time", value: `${m}:${String(s % 60).padStart(2, "0")}` } : { label: "Minutes", value: String(m) };
}

// One line, and three figures that differ from run to run (a win always has 44 cards cleared, a loss no health left).
// A figure that beats all the runs before it is marked best. run: { ms, slain, blocked, records } from stats.js.
export function endSummary(game, { ms, slain, blocked, records }) {
  const time = clockFace(ms);
  if (game.status === "won") {
    const line = records.first ? "Your first win." : records.health && records.quick ? "Your best win yet."
      : records.health ? "Your healthiest win yet." : records.quick ? "Your quickest win yet." : "All 44 cards cleared.";
    return { killer: null, line, figures: [{ label: "Health", value: String(game.health), best: records.health },
      { label: "Blocked", value: String(blocked) }, { ...time, best: records.quick }] };
  }
  const killer = game.discard.find((card) => card.id === game.lastAction.cardId);
  return { killer, line: `Slain by the ${cardName(killer)}.${records.closest ? " Your closest run yet." : ""}`,
    figures: [{ label: "Cards left", value: String(remainingCards(game)), best: records.closest }, { label: "Slain", value: String(slain) }, time] };
}
