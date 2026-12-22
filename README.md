# Scoundrel

A small, atmospheric browser version of **Scoundrel**, the solo dungeon-crawling card game by Zach Gage and Kurt Bieg.

## Run locally

```bash
npm install
npm run dev
```

## Test and build

```bash
npm test
npm run build
```

## Rules implemented

- Standard 52-card deck, excluding jokers and J/Q/K/A of hearts and diamonds (44 cards remain).
- Clubs and spades are monsters (2–14); diamonds 2–10 are weapons; hearts 2–10 are potions.
- Start with 20 health. Rooms contain four cards; resolve three and carry the fourth into the next room.
- Weapons reduce damage by their rank. After a weapon kills a monster, it can only fight monsters of strictly lower rank. Barehanded combat is always available.
- Only the first potion in a room heals, up to 20 health.
- Fleeing returns the entire room to the bottom of the dungeon, only before any card in it is resolved; consecutive escapes are forbidden, and there is nothing to flee into once the dungeon is empty.
- The game is won by resolving all 44 cards. Scoring follows the printed rules: a win scores the health left, plus the value of the last card if it was a potion drunk at full health (best 30); a loss scores the health at death minus every monster left in the room and the dungeon.

## Project structure

- `src/game.js`: pure game rules and state transitions.
- `src/main.js`: browser UI and interaction flow.
- `src/style.css`: responsive visual system.
- `src/grunt*.js`, `src/grunt.css`: the animated skeleton grunt on monster cards of rank 2 to 5.
- `src/skeleton*.js`, `src/skeleton.css`: the skeleton soldiers, commanders and tyrant on ranks 6 to A, and the card frame they share.
- `src/gothic.js`: gothic pixel numerals and suits for card indexes and the health counter.
- `src/gesture.js`: which swipe does what on each kind of card.
- `sim/`: a seeded balance simulator (see `sim/README.md`); `npm run simulate`.
- `test/`: deterministic tests for the rules engine, the skeleton art choices and the gothic numerals.

## Credits

Scoundrel was designed by Zach Gage and Kurt Bieg. This is an independent implementation.
