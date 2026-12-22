// Balance simulator: plays many seeded games per strategy and rule variant and prints win rates with
// 95% Wilson intervals and mean scores. Usage: node sim/simulate.js [games=5000] [seed=1]
import { rng, shuffled, newGame, score } from "./fast.js";
import { randomPlayer, greedyPlayer, plannerPlayer, rolloutPlayer, clairvoyantPlayer } from "./strategies.js";

export function wilson(k, n, z = 1.96) {
  const p = k / n, d = 1 + z * z / n;
  const c = (p + z * z / (2 * n)) / d, h = (z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / d;
  return [c - h, c + h];
}

export function run(player, { games, seed, lte = false }) {
  let wins = 0, total = 0;
  const scores = [];
  for (let g = 0; g < games; g++) {
    const deck = shuffled(rng(seed + g));
    const end = player(newGame(deck, lte), rng(1e6 + seed + g));
    if (end.status === 1) wins++;
    const sc = score(end);
    scores.push(sc); total += sc;
  }
  return { games, wins, rate: wins / games, ci: wilson(wins, games), mean: total / games, scores };
}

const pct = (x) => `${(100 * x).toFixed(1)}%`;
export function line(name, r) {
  return `${name.padEnd(34)} ${pct(r.rate).padStart(6)}  [${pct(r.ci[0])}, ${pct(r.ci[1])}]  mean score ${r.mean.toFixed(1)}`;
}

// Strategies by name, cheapest first. "rollout" and "clairvoyant" are slow (seconds per deal).
export const STRATEGIES = {
  random: () => randomPlayer(0.2),
  greedy: () => greedyPlayer(),
  planner: () => plannerPlayer({ lambda: 2, fleeAt: Infinity }),
  "planner-flee": () => plannerPlayer({ lambda: 2, fleeAt: 12 }),
  rollout: () => rolloutPlayer({ lambda: 2, candidates: 6, rollouts: 16 }),
  clairvoyant: () => clairvoyantPlayer({ width: 1500, lambda: 2 })
};
const LABELS = {
  random: "random, flees 20%", greedy: "greedy beginner, never flees", planner: "room planner, never flees",
  "planner-flee": "room planner, flees at >= 12 dmg", rollout: "Monte Carlo look-ahead (no peeking)",
  clairvoyant: "clairvoyant search (sees the deck)"
};

// node sim/simulate.js <strategy|all-fast> [games=5000] [seed=1] [lt|lte]
if (import.meta.url === `file://${process.argv[1]}`) {
  const [which = "all-fast", g = "5000", sd = "1", rule = "lt"] = process.argv.slice(2);
  const games = Number(g), seed = Number(sd), lte = rule === "lte";
  const names = which === "all-fast" ? ["random", "greedy", "planner", "planner-flee"] : [which];
  console.log(`Weapon binding: ${lte ? "equal rank allowed (house rule)" : "strictly lower (printed rule)"}; ${games} deals from seed ${seed}`);
  for (const name of names) console.log(line(LABELS[name], run(STRATEGIES[name](), { games, seed, lte })));
}
