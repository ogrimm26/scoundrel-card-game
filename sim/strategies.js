// Players for the simulator. Each strategy is (state, random) => final state, built on sim/fast.js.
import { MONSTER, POTION, WEAPON, kindOf, rankOf, canWeapon, canFlee, resolve, flee, score, NONE } from "./fast.js";

// Uniformly random legal play; flees with probability pFlee whenever fleeing is allowed.
export const randomPlayer = (pFlee = 0.2) => (s, random) => {
  while (s.status === 0) {
    if (canFlee(s) && random() < pFlee) { s = flee(s); continue; }
    const i = Math.floor(random() * s.room.length);
    s = resolve(s, i, random() < 0.5);
  }
  return s;
};

// A sensible beginner: take a better weapon, drink when hurt, fight the weakest monster first (with the
// weapon when allowed), leave the strongest monster for later, never flee.
export const greedyPlayer = () => (s) => {
  while (s.status === 0) {
    const order = s.room.map((c, i) => ({ c, i })).sort((a, b) => priority(s, a.c) - priority(s, b.c));
    const { c, i } = order[0];
    s = resolve(s, i, kindOf(c) === MONSTER && canWeapon(s, c));
  }
  return s;
};
function priority(s, c) {
  const k = kindOf(c), r = rankOf(c);
  if (k === WEAPON) return r > s.w ? -100 + r : 50;
  if (k === POTION) return !s.pot && s.hp < 20 ? -50 : 60;
  return r;
}

// How useful the equipped weapon still is: its rank times the share of remaining monsters it may still
// fight under its binding. A fresh 10 is worth 10; a 6 bound below 8 is worth about 6 x 0.4.
export function weaponValue(s, monsters) {
  if (!s.w || monsters.length === 0) return 0;
  let usable = 0;
  for (const r of monsters) if (s.last === NONE || (s.lte ? r <= s.last : r < s.last)) usable++;
  return s.w * usable / monsters.length;
}
const remainingMonsters = (s) => {
  const out = [];
  for (const c of s.room) if (kindOf(c) === MONSTER) out.push(rankOf(c));
  for (const c of s.deck) if (kindOf(c) === MONSTER) out.push(rankOf(c));
  return out;
};
export const value = (s, lambda) =>
  s.status === -1 ? -1000 + s.hp : s.status === 1 ? 1000 + score(s) : s.hp + lambda * weaponValue(s, remainingMonsters(s));

// All ways to play out the current room: every order and every weapon/bare choice, until the room ends
// (three cards, or every card in the final room) or the game ends. Returns the end states.
export function roomOutcomes(s) {
  const out = [];
  const rec = (t, depth) => {
    if (t.status !== 0 || (depth > 0 && t.acts === 0)) { out.push(t); return; }
    for (let i = 0; i < t.room.length; i++) {
      const c = t.room[i];
      if (kindOf(c) === MONSTER && canWeapon(t, c)) rec(resolve(t, i, true), depth + 1);
      rec(resolve(t, i, false), depth + 1);
    }
  };
  rec(s, 0);
  return out;
}

// Plans each room by brute force over roomOutcomes, scoring end states with health plus lambda times the
// weapon's remaining value. Flees when the best plan still costs at least fleeAt health (or kills).
export const plannerPlayer = ({ lambda = 4, fleeAt = 9 } = {}) => (s) => {
  while (s.status === 0) {
    const outs = roomOutcomes(s);
    let best = outs[0], bv = -Infinity;
    for (const o of outs) { const v = value(o, lambda); if (v > bv) { bv = v; best = o; } }
    if (canFlee(s) && (best.status === -1 || (best.status === 0 && s.hp - best.hp >= fleeAt))) { s = flee(s); continue; }
    s = best;
  }
  return s;
};

// Clairvoyant search: knows the whole deck order and keeps the best `width` states at each room boundary.
// Finding a win proves the deal is winnable, so its win rate is a lower bound on the winnable fraction.
export const clairvoyantPlayer = ({ width = 200, lambda = 4 } = {}) => (s) => {
  let beam = [s];
  let bestEnd = null;
  while (beam.length) {
    const next = new Map();
    for (const t of beam) {
      const cands = roomOutcomes(t);
      if (canFlee(t)) cands.push(flee(t));
      for (const o of cands) {
        if (o.status !== 0) {
          if (!bestEnd || score(o) > score(bestEnd)) bestEnd = o;
          continue;
        }
        const key = `${o.hp}|${o.w}|${o.last}|${o.fled}|${o.room.join(",")}|${o.deck.join(",")}`;
        const prev = next.get(key);
        if (!prev) next.set(key, o);
      }
    }
    beam = [...next.values()].sort((a, b) => value(b, lambda) - value(a, lambda)).slice(0, width);
    if (bestEnd && bestEnd.status === 1 && score(bestEnd) === 30) break;
  }
  return bestEnd;
};

// Monte Carlo player: does not see the deck order. For each room it takes the planner's best few
// outcomes (and fleeing, when allowed), plays each forward `rollouts` times with the planner on freshly
// shuffled copies of the unseen cards, and picks the option with the best average result. Cards drawn
// when the room ends, or dealt after fleeing, are unseen at decision time, so they are reshuffled too.
export function sampleStart(s, o, random) {
  const pool = s.deck.slice();
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); const t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
  if (o.fled && !s.fled) return { ...o, room: pool.slice(0, 4), deck: pool.slice(4).concat(s.room) };
  const take = o.room.length - 1;
  return { ...o, room: [o.room[0], ...pool.slice(0, take)], deck: pool.slice(take) };
}

export const rolloutPlayer = ({ lambda = 2, candidates = 6, rollouts = 16 } = {}) => {
  const base = plannerPlayer({ lambda, fleeAt: Infinity });
  return (s, random) => {
    while (s.status === 0) {
      const outs = roomOutcomes(s).sort((a, b) => value(b, lambda) - value(a, lambda));
      const options = [];
      const seen = new Set();
      for (const o of outs) {
        const key = `${o.status}|${o.hp}|${o.w}|${o.last}|${o.room[0]}`;
        if (seen.has(key)) continue;
        seen.add(key); options.push(o);
        if (options.length >= candidates) break;
      }
      if (canFlee(s)) options.push(flee(s));
      if (options.length === 1) { s = options[0]; continue; }
      let best = options[0], bestScore = -Infinity;
      for (const o of options) {
        let v;
        if (o.status !== 0) v = o.status === 1 ? 1000 + score(o) : score(o);
        else {
          let total = 0;
          for (let k = 0; k < rollouts; k++) {
            const end = base(sampleStart(s, o, random));
            total += end.status === 1 ? 1000 + score(end) : score(end);
          }
          v = total / rollouts;
        }
        if (v > bestScore) { bestScore = v; best = o; }
      }
      s = best;
    }
    return s;
  };
};
