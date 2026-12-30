// The two tutorials, both played on the real table with a dealt deck, so that every rule comes up in turn. Each step lets one
// move through. The player picks one on the opening screen or in the menu.
// - Simplified shows the game, for people who would rather watch than read: a hand makes each move, and the top bar has a sum of
//   pictures and a few words. Tap along, or leave it alone and it plays itself.
// - Detailed tells it: a brass pointer marks the one thing to tap, and the top bar says why. It waits for every tap.
// Pure: tutorial-view.js shows them.
import { createGame, createDeck, shuffle, isMonster, isPotion } from "./game.js";
import { damageFrom, healingFrom, tapMode } from "./arms.js";

// ---- Simplified ----
// The first cards of its dungeon, in the order they are dealt. The rest are shuffled.
const SIMPLIFIED_OPENING = [
  "♣-5", "♦-6", "♠-9", "♥-7",   // room 1; the 7♥ stays
  "♣-11", "♠-8", "♥-3",         // room 2; the J♣ stays
  "♠-12", "♣-13", "♠-14",       // the room to flee
  "♠-10", "♣-2", "♦-8", "♥-5"   // room 3
];

export const WEAPON = "weapon-btn", FLEE = "flee-btn";

// tap: the card to play, or the button to press. swipe: this one is swiped, to fight it barehanded.
// say: one line on a 360 px phone. pics: the sum over it, left to right (tutorial-view.js: picture). lead: shown first, while a
// new room is dealt. look: what else lights up, because the line is about it. lit: the cards that stay lit beside the
// one to tap; the others go dark. Every figure in here is checked against the rules in the tests.
const SIMPLIFIED = [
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

// ---- Detailed ----
const DETAILED_OPENING = [
  "♣-5", "♦-6", "♠-9", "♥-7",   // room 1; the 7♥ stays
  "♣-11", "♠-8", "♥-3",         // room 2; the J♣ stays
  "♠-12", "♣-13", "♠-14",       // the room to flee
  "♠-7", "♣-2", "♦-8", "♥-5"    // room 3
];

// tap as above, or the weapon. Three lines at most on a 360 px phone, so 100 characters.
const DETAILED = [
  { tap: "♣-5", say: "Spades and clubs are monsters. The number by the heart is what you lose: 5 for the 5♣. Tap it." },
  { tap: "♦-6", say: "Diamonds are weapons. Striking with the 6♦ takes 6 off the damage. Pick it up." },
  { tap: "♠-9", say: "The 9♠ now costs 3, not 9. Strike it. Three cards clear a room, and the fourth stays." },
  { tap: "♠-8", say: "Three more joined the 7♥. Your weapon killed a 9, so now it only strikes 8 or lower. Take the 8♠." },
  { tap: "♥-7", say: "J is 11 and you have 10 health: the red skull means death. Hearts heal, so drink the 7♥." },
  { tap: "♥-3", say: "Only a room's first potion heals, and never past 20. Spend the 3♥ to leave the J♣ for later." },
  { tap: FLEE, say: "Q, K and A are 12, 13 and 14. Flee: only from an untouched room, and never twice in a row." },
  { tap: "♠-7", say: "Those four went to the bottom. Your weapon now strikes 7 or lower, so the 7♠ costs 1. Take it." },
  { tap: "♦-8", say: "A new weapon replaces the old one and can strike anything again. Take the 8♦." },
  { tap: WEAPON, say: "Killing the 2♣ with it would leave it nothing lower to strike. Tap the weapon to put it away." },
  { tap: "♣-2", say: "Now the 2♣ costs you 2, and your 8♦ can still strike anything. Fight it barehanded." }
];
// What the dock says meanwhile.
export const GOAL = "To win, clear all 44 cards with health left.";

// How to play, behind the menu: the same pictures as Simplified, a line each. The figures are checked against the rules too.
export const RULES = [
  { say: "Clear all 44 cards and you get out alive.", pics: ["deck", "44", "to", "flee"] },
  { say: "Four cards make a room. Clear any three, and the last one stays.", pics: ["gone", "gone", "gone", "♥-7"] },
  { say: "A monster costs you its rank. J is\u00a011, Q\u00a012, K\u00a013 and A\u00a014.", pics: ["♣-11", "to", "-11"] },
  { say: "A weapon takes its own rank off that.", pics: ["♠-9", "less", "♦-6", "makes", "-3"] },
  { say: "Each kill dulls it: after a 9 it can only strike 8 or lower. A new weapon is sharp again.", pics: ["♦-6", "to", "♠-8", "yes", "♣-11", "no"] },
  { say: "Swipe a monster left to fight it barehanded and spare your blade. Or tap the weapon to put it away.", pics: ["♣-2", "swipe", "-2"] },
  { say: "Only the first potion in a room heals, and never past 20.", pics: ["♥-7", "yes", "♥-3", "no"] },
  { say: "A red skull means death, so it takes two taps.", pics: ["♠-14", "to", "x14"] },
  { say: "Flee a room you haven't touched, but never two in a row. Its cards come back at the end.", pics: ["♠-12", "♣-13", "♠-14", "to", "flee"] },
  { say: "Undo takes back a room's first card, until you play the next. It never takes back a flee.", pics: ["♥-7", "undo", "♥-7"] }
];

export const LESSONS = {
  simplified: { name: "Simplified", opening: SIMPLIFIED_OPENING, steps: SIMPLIFIED },
  detailed: { name: "Detailed", opening: DETAILED_OPENING, steps: DETAILED }
};

export function tutorialGame(kind, random = Math.random) {
  const { opening } = LESSONS[kind], cards = createDeck();
  const first = opening.map((id) => cards.find((c) => c.id === id));
  const deck = [...first, ...shuffle(cards.filter((c) => !opening.includes(c.id)), random)];
  return { ...createGame(random), room: deck.slice(0, 4), deck: deck.slice(4) };
}
