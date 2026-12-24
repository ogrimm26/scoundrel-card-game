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
export const LESSON = [
  { tap: "♣-5", say: "Skeletons strike back. With bare hands, the 5♣ costs you its full 5 health. Tap it." },
  { tap: "♦-6", say: "Diamonds are weapons. Pick up the 6♦ and it takes 6 off every blow." },
  { tap: "♠-9", say: "The number on a card is what it will cost. For the 9♠ that's now 3, not 9. Strike it." },
  { tap: "♠-8", say: "The fourth card stayed. Your weapon killed a 9, so now it only strikes 8 or lower. Take the 8♠." },
  { tap: "♥-7", say: "A red skull means the J♣ would kill you, so it asks for a second tap. Drink the 7♥ instead." },
  { tap: "♥-3", say: "Only the first potion in a room heals. Spend the 3♥ anyway, and the J♣ waits for the next room." },
  { tap: FLEE, say: "J, Q, K, A: too much. Before you touch a card you can flee, but never two rooms in a row." },
  { tap: "♠-7", say: "Those four wait at the bottom now. Your weapon strikes 7 or lower, so work down: the 7♠ first." },
  { tap: WEAPON, say: "Killing the 2♣ would leave your weapon nothing lower to strike. Tap it to put it away." },
  { tap: "♣-2", say: "Now take the 2♣ with your bare hands. It costs 2, and your weapon stays good for 6 or lower." },
  { tap: "♦-8", say: "A new weapon starts fresh and strikes anything. Take the 8♦, and that's the lesson." }
];
