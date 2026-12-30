// The run under way, kept in this browser after every move: a phone closes pages it doesn't show, and that must not end a run.
//
// What is kept is not the table but how it came about: the deck as it was shuffled, and every move since. Reading it plays
// those moves again by the rules in game.js, so what comes back is always a table that play leads to, with its fights, its
// seats and its scene. Anything the rules don't allow, damaged, made up or from another version, counts as nothing kept.
//
// One run is kept, and it is played in one place: whichever tab went on with it last has it. A tab that finds something else
// here than it left (stale) lets go of its own and follows (main.js), so no move is taken back and no run ends twice.
// Nothing here touches the page, so it can be tested with a made-up store.
import { canUndo, createDeck, createGame, resolveCard, fleeRoom } from "./game.js";
import { sceneIndex } from "./scene.js";
import { seatCards } from "./seats.js";
import { DECK_SIZE, tallyMove } from "./stats.js";
import * as browserStore from "./store.js";

export const RUN_KEY = "scoundrel.run";
const VERSION = 1;        // one more whenever the rules change, or what is written here
const FLED = "flee", BARE = "bare ";   // moves: "flee", "♦-6" or, for a monster fought without the weapon, "bare ♠-9"

const moveOf = (after) => after.fledLastRoom && after.actionsThisRoom === 0 ? FLED
  : `${after.lastAction.mode === "bare" ? BARE : ""}${after.lastAction.cardId}`;

// The run in a kept text, or null: { game, back, seats, scene, sheathed, deck, moves, ms, slain, blocked }. back: the game before the
// last move, where that can still be taken back, or null.
export function readRun(text) {
  let kept;
  try { kept = JSON.parse(text); } catch { return null; }
  const { v, deck, moves, ms, sheathed } = kept ?? {};
  if (v !== VERSION || !Array.isArray(deck) || !Array.isArray(moves) || !moves.length) return null;
  const cards = new Map(createDeck().map((card) => [card.id, card]));
  if (deck.length !== DECK_SIZE || new Set(deck).size !== DECK_SIZE || !deck.every((id) => cards.has(id))) return null;
  const all = deck.map((id) => cards.get(id));
  let game = { ...createGame(), room: all.slice(0, 4), deck: all.slice(4) };
  let seats = seatCards([], game.room), scene = sceneIndex(game), slain = 0, blocked = 0, back = null;
  for (const move of moves) {
    if (typeof move !== "string") return null;
    const before = game, bare = move.startsWith(BARE);
    game = move === FLED ? fleeRoom(game) : resolveCard(game, bare ? move.slice(BARE.length) : move, bare ? "bare" : "weapon");
    if (game === before) return null;
    back = canUndo(before, game) ? before : null;
    const did = tallyMove(before, game);
    slain += did.slain;
    blocked += did.blocked;
    seats = seatCards(seats, game.room);
    scene = sceneIndex(game, scene);
  }
  if (game.status !== "playing") return null;
  return { game, back, seats, scene, sheathed: sheathed === true && Boolean(game.weapon), deck, moves, ms: Number.isFinite(ms) && ms > 0 ? ms : 0, slain, blocked };
}

export function createKeeper({ store = browserStore, me = Date.now().toString(36) + Math.random().toString(36).slice(2, 7) } = {}) {
  let deck = null, moves = [];
  let known = null;     // what was in the store when this tab last looked or wrote
  let held = false;     // whether the run is played in this tab. One that only waits on the opening screen may still be in play elsewhere

  function drop() {
    store.remove(RUN_KEY);
    known = store.read(RUN_KEY);
  }
  const keeper = {
    stale: () => store.read(RUN_KEY) !== known,
    load() {
      known = store.read(RUN_KEY);
      held = false;
      const run = readRun(known);
      if (run || moves.length) { deck = run?.deck ?? null; moves = run?.moves ?? []; }   // one dealt here and not begun can still be
      return run;
    },
    // A new run was dealt: the last one is over. Null for a lesson, which is never kept, nor is a run before its first move.
    deal(game) {
      deck = game && [...game.room, ...game.deck].map((card) => card.id);
      moves = [];
      held = true;
      drop();
    },
    move(before, after, how) {
      if (!deck || after === before) return;
      held = true;
      moves.push(moveOf(after));
      if (after.status === "playing") return keeper.save(how);
      deck = null;
      moves = [];
      drop();
    },
    // The last move is taken back. A run that has none left has not begun, and is not kept.
    undo(how) {
      if (!deck || !moves.length) return;
      held = true;
      moves.pop();
      if (moves.length) keeper.save(how); else drop();
    },
    // Whether the run under way would still be there on the next visit.
    kept: () => moves.length > 0 && known !== null && !keeper.stale(),
    // From here on the run is played in this tab, and any other lets go of it.
    claim(how) { held = true; keeper.save(how); },
    // how: { ms, sheathed }.
    save({ ms, sheathed }) {
      if (!held || !deck || !moves.length || keeper.stale()) return;
      // Refused: then what is there is old, and would take a move back.
      if (!store.write(RUN_KEY, JSON.stringify({ v: VERSION, by: me, ms: Math.round(ms), sheathed, deck, moves }))) return drop();
      known = store.read(RUN_KEY);
    }
  };
  return keeper;
}
