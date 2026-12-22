# Balance simulator

`sim/fast.js` is a compact copy of the rules in `src/game.js`; `test/sim.test.js` plays 800 random games
through both engines and checks that rooms, decks, health, status and score agree after every step.
Deals come from a seeded generator (mulberry32), so every number below can be reproduced, and every
strategy is played on the same deals (common random numbers), which makes the comparisons paired.

```bash
npm run simulate                          # the fast strategies, 5000 deals, printed rule
node sim/simulate.js all-fast 20000 1 lte # 20000 deals from seed 1, equal-rank house rule
node sim/simulate.js rollout 1000 1 lt    # the Monte Carlo player (about 2 minutes)
node sim/simulate.js clairvoyant 100 1 lt # the deck-seeing search (about 5 minutes)
```

## Strategies

- **random**: a uniformly random legal move; flees with probability 0.2 when allowed.
- **greedy**: takes a better weapon, drinks when hurt, fights the weakest monster first with the weapon
  when the binding allows, never flees.
- **planner**: brute-forces every order and weapon/bare choice for the current room (at most 192 lines)
  and scores the end state as health + 2 × (weapon rank × share of remaining monsters the weapon may
  still fight). It counts cards but does not know their order. "planner-flee" also flees when the best
  line still costs 12 or more health.
- **rollout**: for each room, takes the planner's 6 best lines plus fleeing, plays each forward 16 times
  with the planner on reshuffled copies of the unseen cards, and keeps the best average. Cards it cannot
  have seen (the refill after a room, the room dealt after fleeing) are reshuffled too; a test checks
  this.
- **clairvoyant**: sees the whole deck order and runs a beam search (1500 states per room boundary).
  Any win it finds proves the deal winnable, so its win rate is a lower bound on the share of winnable
  deals, and it grows with the beam width (300 states: 10% on a 60-deal sample; 1500: 47%).

## Results (seed 1, 22 Dec 2026)

Win rate with a 95% Wilson interval, and mean printed score.

| Strategy | Deals | Strictly lower (printed) | Equal rank allowed (house rule) |
|---|---:|---|---|
| random | 20000 | 0.0%, mean −180 | 0.0%, mean −180 |
| greedy | 20000 | 0.0%, mean −171 | 0.0%, mean −170 |
| planner | 20000 | 0.5% [0.4, 0.6], mean −69 | 2.3% [2.1, 2.5], mean −61 |
| planner-flee | 20000 | 0.5% [0.4, 0.6], mean −66 | 2.0% [1.8, 2.2], mean −58 |
| rollout | 1000 | 4.4% [3.3, 5.9], mean −55 | 12.0% [10.1, 14.2], mean −52 |
| clairvoyant | 100 | ≥ 45% [36, 55], mean −4.5 | ≥ 73% [64, 81], mean +4.8 |

Reading it:

- The game is hard by design: the best player here that cannot see the deck wins about 1 deal in 23
  under the printed rule, while at least 45% of deals are winnable with full knowledge. Part of that
  gap is information (seeing the deck lets the search time its flees) and part is the look-ahead
  player's own limits; either way, card counting and flee timing are where skill shows.
- Allowing a weapon to kill a monster of equal rank roughly triples the look-ahead player's win rate
  (4.4% to 12.0%) on the same deals.
- These are heuristic players, so their rates are lower bounds on what strong human play achieves.
