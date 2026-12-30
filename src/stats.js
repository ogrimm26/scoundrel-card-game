// What the player's runs have come to: the numbers behind the Stats page, and the clock that times play.
// Nothing here touches the page, so it can be tested with a made-up store and clock. stats-view.js draws it.
//
// What counts:
// - A run starts with its first move (a card played or a room fled). Dealing again before that leaves no trace.
// - A death is a loss. Leaving a run that has started, with New run, is "given up": its own tally, not a loss,
//   but it does count against the win rate and ends a winning streak.
// - A run cut off because the page closed is none of these: it is kept (run.js) and goes on as the same run, with the time and
//   the fights it had. If it can't be kept, nobody chose that: it is in no tally, but its time and its fights still count.
// - The lesson is dealt to teach, so none of it counts (main.js never starts a record for it).
// - Time is time spent playing: not while the page is hidden or a dialog is open, and at most IDLE_MS for any
//   one pause between touches, so a phone left on a table adds a minute, not an evening.
import { isMonster, isPotion, remainingCards } from "./game.js";
import { damageFrom } from "./arms.js";
import * as browserStore from "./store.js";

export const STATS_KEY = "scoundrel.stats";
export const IDLE_MS = 60_000;
export const DECK_SIZE = 44;
const RECORD_AFTER = 3;   // losses before one can be "your closest yet"

const COUNTS = ["won", "lost", "left", "ms", "slain", "blocked", "healed", "streak", "bestStreak", "bestHealth"];
const whole = (n) => Number.isFinite(n) && n > 0 ? Math.min(Number.MAX_SAFE_INTEGER, Math.floor(n)) : 0;
const tally = (o, min, max) => Object.fromEntries(Object.entries(o && typeof o === "object" ? o : {})
  .filter(([k]) => /^\d+$/.test(k) && k >= min && k <= max).map(([k, n]) => [k, whole(n)]).filter(([, n]) => n));

// Any saved text, however old or damaged, becomes a full record.
export function parseStats(text) {
  let saved = {};
  try { saved = JSON.parse(text) ?? {}; } catch { /* start again */ }
  return {
    v: 1,
    ...Object.fromEntries(COUNTS.map((k) => [k, whole(saved[k])])),
    fastest: whole(saved.fastest) || null,   // ms of the quickest win
    falls: tally(saved.falls, 1, DECK_SIZE),               // losses by how many cards were left
    killers: tally(saved.killers, 2, 14)            // losses by the killer's rank
  };
}

export const loadStats = (store = browserStore) => parseStats(store.read(STATS_KEY));

// What one move came to: { card, slain, blocked, healed }.
export function tallyMove(before, after) {
  const { cardId, mode } = after.lastAction ?? {};
  const card = after.actionsThisRoom === 0 && after.fledLastRoom ? null : before.room.find((c) => c.id === cardId) ?? null;
  const slain = card && isMonster(card) && after.status !== "lost";   // what kills you is not slain
  return { card, slain: slain ? 1 : 0, blocked: slain ? card.rank - damageFrom(before, card, mode) : 0,
    healed: card && isPotion(card) ? after.health - before.health : 0 };
}

const add = (o, key) => { o[key] = (o[key] ?? 0) + 1; };

export function createRecord({ store = browserStore, now = () => performance.now() } = {}) {
  let run = null;      // { moves, ms, slain, blocked, unsaved: { ms, slain, blocked, healed } }
  let ended = null;    // what the end screen says of the run that has just ended
  let mark = null;     // when the clock was last read; null while it stands still

  const nothing = () => ({ ms: 0, slain: 0, blocked: 0, healed: 0 });
  function clock() {
    if (!run || mark === null) return;
    const t = now(), ms = Math.min(IDLE_MS, Math.max(0, t - mark));
    mark = t;
    run.ms += ms;
    run.unsaved.ms += ms;
  }
  // Add what is new to whatever is saved now, so two open tabs don't wipe out each other's runs.
  function save(change = () => {}) {
    if (!run?.moves) return;
    const stats = loadStats(store);
    const { ms, ...counts } = run.unsaved;
    const wholeMs = Math.floor(ms);
    stats.ms += wholeMs;
    for (const [k, n] of Object.entries(counts)) stats[k] = Math.max(0, stats[k] + n);   // below nothing only where the stats were reset in between
    run.unsaved = { ...nothing(), ms: ms - wholeMs };
    change(stats);
    store.write(STATS_KEY, JSON.stringify(stats));
  }

  const fresh = () => ({ moves: 0, ms: 0, slain: 0, blocked: 0, unsaved: nothing() });
  const end = (records) => { ended = { ms: run.ms, slain: run.slain, blocked: run.blocked, records }; };

  return {
    // The run that has just ended: its time, its fights, and which of your records it beat. Null while one is played.
    ended: () => ended,
    // A new run was dealt. counted is false for the lesson. A run left halfway is given up.
    start(counted = true) {
      if (run?.moves) {
        clock();
        save((s) => { s.left += 1; s.streak = 0; });
      }
      run = counted ? fresh() : null;
      ended = null;
      if (mark !== null) mark = now();
    },
    // A run that was kept (run.js: { moves, ms, slain, blocked }) goes on, or with null none does. What was played here until
    // now goes on in another tab or ended there, so nothing is given up. All it has done so far is counted already, but its end.
    pickUp(kept) {
      clock();
      save();
      run = { ...fresh(), ...(kept && { moves: kept.moves.length, ms: kept.ms, slain: kept.slain, blocked: kept.blocked }) };
      ended = null;
    },
    // The time played in this run so far.
    time() { clock(); return run?.ms ?? 0; },
    touch: clock,
    pause() { clock(); mark = null; },
    resume() { mark ??= now(); },
    save() { clock(); save(); },
    // A move took the game from one state to the next.
    move(before, after) {
      if (!run || before === after || before.status !== "playing") return;
      clock();
      run.moves += 1;
      const { card, ...did } = tallyMove(before, after);
      run.slain += did.slain;
      run.blocked += did.blocked;
      for (const [k, n] of Object.entries(did)) run.unsaved[k] += n;
      if (after.status === "won") {
        save((s) => {
          end({ first: !s.won, health: s.won > 0 && after.health > s.bestHealth, quick: s.fastest !== null && Math.floor(run.ms) < s.fastest });
          s.won += 1;
          s.streak += 1;
          s.bestStreak = Math.max(s.bestStreak, s.streak);
          s.bestHealth = Math.max(s.bestHealth, after.health);
          s.fastest = Math.min(s.fastest ?? Infinity, Math.max(1, Math.floor(run.ms)));
        });
        run = null;
      } else if (after.status === "lost") {
        save((s) => {
          end({ closest: s.lost >= RECORD_AFTER && remainingCards(after) < closestFall(s) });
          s.lost += 1;
          s.streak = 0;
          add(s.falls, remainingCards(after));
          if (card) add(s.killers, card.rank);
        });
        run = null;
      } else save();   // with every move, as the run itself is kept
    },
    // The move from before to after is taken back, and all that it came to. The time stays played.
    undo(before, after) {
      if (!run?.moves) return;
      clock();
      const { card, ...did } = tallyMove(before, after);
      run.slain -= did.slain;
      run.blocked -= did.blocked;
      for (const [k, n] of Object.entries(did)) run.unsaved[k] -= n;
      save();
      run.moves -= 1;
    },
    // Every number back to nothing. A run under way goes on, and counts from here.
    reset() {
      clock();
      if (run) run.unsaved = nothing();
      store.remove(STATS_KEY);
    }
  };
}

// ---- the figures on the page ----

export const runsOf = (s) => s.won + s.lost + s.left;
export const winRate = (s) => runsOf(s) ? s.won / runsOf(s) : null;

// A share as a percentage, to a tenth below 10%, where Scoundrel's win rates live. It never rounds a win away, nor a loss.
export function percent(share) {
  const p = share * 100, shown = p < 9.95 ? Math.round(p * 10) / 10 : Math.round(p);
  return p > 0 && shown === 0 ? "under 0.1%" : p < 100 && shown === 100 ? "over 99%" : `${shown}%`;
}

// A count that has to stand on a bar 24px wide: 940, 3k, 12k.
export const short = (n) => n < 1000 ? String(n) : `${Math.floor(n / 1000)}k`;

export function duration(ms) {
  const s = Math.floor(ms / 1000), m = Math.floor(s / 60), h = Math.floor(m / 60);
  if (s < 60) return `${s} s`;
  if (m < 10) return s % 60 ? `${m} min ${s % 60} s` : `${m} min`;
  return h ? (m % 60 ? `${h} h ${m % 60} min` : `${h} h`) : `${m} min`;
}

// The rank that has ended the most runs. Of equals, the stronger one.
export function nemesis(s) {
  const [rank, times] = Object.entries(s.killers).map(([r, n]) => [Number(r), n]).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0] ?? [];
  return rank ? { rank, times } : null;
}

export const closestFall = (s) => {
  const left = Object.keys(s.falls).map(Number);
  return left.length ? Math.min(...left) : null;
};

// The median loss, by cards left; of two middle ones, the better.
export function typicalFall(s) {
  const sorted = Object.entries(s.falls).map(([left, n]) => [Number(left), n]).sort((a, b) => a[0] - b[0]);
  let half = sorted.reduce((sum, [, n]) => sum + n, 0) / 2;
  return sorted.find(([, n]) => (half -= n) <= 0)?.[0] ?? null;
}

// Losses in steps of four cards, from the first room down: [{ from: 44, to: 41, n }, ... { from: 4, to: 1, n }].
export const FALL_STEP = 4;
export function fallSteps(s) {
  const steps = Array.from({ length: DECK_SIZE / FALL_STEP }, (_, i) => {
    const from = DECK_SIZE - i * FALL_STEP;
    return { from, to: from - FALL_STEP + 1, n: 0 };
  });
  for (const [left, n] of Object.entries(s.falls)) {
    const step = steps.find((b) => left <= b.from && left >= b.to);
    if (step) step.n += n;
  }
  return steps;
}
