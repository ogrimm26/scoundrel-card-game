// The tutorial start: the game shown on the real table, for people who would rather watch than read. A hand comes to the
// one thing to tap and shows the tap; tap along, or leave it alone and it plays the move itself. The top bar shows
// what the move does as a sum of pictures, with a few words under it. The deck is dealt so that every rule comes up in
// turn. It is off unless the player turns it on, and it turns itself off once it is finished or skipped.
// Pure, except for the one switch it keeps. tutorial-view.js shows it.
import { createGame, createDeck, shuffle, isMonster, isPotion } from "./game.js";
import { damageFrom, healingFrom, tapMode } from "./arms.js";
import { read, write } from "./store.js";

const KEY = "scoundrel.tutorial";
export const tutorialOn = () => read(KEY) === "on";
export const setTutorialOn = (on) => { write(KEY, on ? "on" : "off"); };

// The first cards of the lesson's dungeon, in the order they are dealt. The rest are shuffled.
export const OPENING = [
  "♣-5", "♦-6", "♠-9", "♥-7",   // room 1; the 7♥ stays
  "♣-11", "♠-8", "♥-3",         // room 2; the J♣ stays
  "♠-12", "♣-13", "♠-14",       // the room to flee
  "♠-10", "♣-2", "♦-8", "♥-5"   // room 3
];

export function tutorialGame(random = Math.random) {
  const cards = createDeck();
  const first = OPENING.map((id) => cards.find((c) => c.id === id));
  const deck = [...first, ...shuffle(cards.filter((c) => !OPENING.includes(c.id)), random)];
  return { ...createGame(random), room: deck.slice(0, 4), deck: deck.slice(4) };
}

export const FLEE = "flee-btn";

// tap: the card to play, or the button to press. swipe: this one is swiped, to fight it barehanded.
// say: one line on a 360 px phone. pics: the sum over it, left to right (tutorial-view.js: picture). lead: shown first, while a
// new room is dealt. look: what else lights up, because the line is about it. lit: the cards that stay lit beside the
// one to tap; the others go dark. Every figure in here is checked against the rules in the tests.
export const LESSON = [
  { tap: "♣-5", lead: { say: "Clear all 44 cards.", pics: ["deck", "44"] },
    say: "Monsters hurt you.", pics: ["♣-5", "to", "-5"] },
  { tap: "♦-6", say: "Grab a weapon.", pics: ["♦-6", "to", "shield"] },
  { tap: "♠-9", say: "It blocks 6 of the 9.", pics: ["♠-9", "less", "♦-6", "makes", "-3"], look: ["#weapon-btn"] },
  { tap: "♠-8", lead: { say: "Three down, one stays.", pics: ["gone", "gone", "gone", "♥-7"], lit: ["♥-7"] },
    say: "Each kill dulls it.", pics: ["♦-6", "to", "♠-8", "yes", "♣-11", "no"], look: [".slain", ".reach"], lit: ["♣-11"] },
  { tap: "♥-7", say: "Red skull = death. Heal!", pics: ["♥-7", "to", "+7"], look: ['[data-card="♣-11"] .cost'], lit: ["♣-11"] },
  { tap: "♥-3", say: "One potion per room.", pics: ["♥-7", "yes", "♥-3", "no"] },
  { tap: FLEE, say: "Too deadly? Flee!", pics: ["♠-12", "♣-13", "♠-14", "to", "flee"], lit: ["♣-11", "♠-12", "♣-13", "♠-14"] },
  { tap: "♦-8", lead: { say: "They'll be back later.", pics: ["flee"] },
    say: "New weapon, sharp again.", pics: ["♦-8", "to", "♠-10", "yes"], lit: ["♠-10"] },
  { tap: "♣-2", swipe: true, say: "Save your blade: swipe.", pics: ["♣-2", "to", "-2"] },
  { tap: "♠-10", say: "Still sharp. Strike!", pics: ["♠-10", "less", "♦-8", "makes", "-2"], look: [".reach"] }
];

// The health a step's move takes (below zero) or gives, for the pips that blink before it. Null for a move that is not about health.
export function stakes(game, { tap, swipe }) {
  const card = game.room.find((c) => c.id === tap);
  if (!card) return null;
  if (isMonster(card)) return -damageFrom(game, card, swipe ? "bare" : tapMode(game, card)) || null;
  return isPotion(card) ? healingFrom(game, card) || null : null;
}

// How long each part of a step takes, in ms. The hand gives a watcher time for two taps before it plays the move; someone
// who tapped the last one is playing along, and is left alone for longer.
export const LESSON_MS = { settle: 560, lead: 1900, watch: 4400, along: 9000, press: 130, swipe: 420 };
export const patience = (alongside) => alongside ? LESSON_MS.along : LESSON_MS.watch;
