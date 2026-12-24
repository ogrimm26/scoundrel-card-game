// The tutorial start: a short lesson on the real screen, dealt so that every rule comes up in turn. Each step
// asks for one tap and only that tap plays. It is off unless the player turns it on under How to play, and it
// turns itself off once it is finished or skipped. Pure, except for the one switch it keeps.
import { createGame, createDeck, shuffle } from "./game.js";
import { read, write } from "./store.js";

const KEY = "scoundrel.tutorial";
export const tutorialOn = () => read(KEY) === "on";
export const setTutorialOn = (on) => { write(KEY, on ? "on" : "off"); };

// The first cards of the lesson's dungeon, in the order they are dealt. The rest are shuffled.
export const OPENING = [
  "♣-5", "♦-6", "♠-9", "♥-7",   // room 1; the 7♥ stays
  "♣-11", "♠-8", "♥-3",         // room 2; the J♣ stays
  "♠-12", "♣-13", "♠-14",       // the room to flee
  "♠-7", "♣-2", "♦-8", "♥-5"    // room 3
];

export function tutorialGame(random = Math.random) {
  const cards = createDeck();
  const first = OPENING.map((id) => cards.find((c) => c.id === id));
  const deck = [...first, ...shuffle(cards.filter((c) => !OPENING.includes(c.id)), random)];
  return { ...createGame(random), room: deck.slice(0, 4), deck: deck.slice(4) };
}

export const WEAPON = "weapon-btn", FLEE = "flee-btn";

// tap: the card to play, or the button to press. Every number in here is checked against the rules in the tests.
// Three lines at most on a 360 px phone, so 100 characters.
export const LESSON = [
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
