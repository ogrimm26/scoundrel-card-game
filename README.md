# Scoundrel

A small, atmospheric browser version of **Scoundrel**, the solo dungeon-crawling card game by Zach Gage and Kurt Bieg.

**[Play it here](https://ogrimm26.github.io/scoundrel-card-game/)**, on a phone or a computer. It needs a browser from 2022 or later (on an iPhone, iOS 15.5), can be put on the home screen, and works with no connection once it has been opened.

[![A castle under a full moon, and the name Scoundrel](public/share.png)](https://ogrimm26.github.io/scoundrel-card-game/)

## Run locally

```bash
npm ci
npm run dev
```

## Test and build

```bash
npm test
npm run build
```

## Release a version

The number in `package.json` is the one the game shows, in its menu and on its opening screen.

1. Put a new heading with the number at the top of `CHANGELOG.md`, and say below it what changed.
2. Run `npm version 1.1.0 --no-git-tag-version`, with your number. A test checks that the two agree.
3. Merge to `main`. GitHub tests it, builds it and puts it live.

## Rules implemented

- Standard 52-card deck, excluding jokers and J/Q/K/A of hearts and diamonds (44 cards remain).
- Clubs and spades are monsters (2–14); diamonds 2–10 are weapons; hearts 2–10 are potions.
- Start with 20 health. Rooms contain four cards; resolve three and carry the fourth into the next room.
- Weapons reduce damage by their rank. After a weapon kills a monster, it can only fight monsters of strictly lower rank. Barehanded combat is always available.
- Only the first potion in a room heals, up to 20 health.
- The first card played in a room can be taken back until the second one is played. A flee can't be, nor the end of a run.
- Fleeing returns the entire room to the bottom of the dungeon; consecutive escapes are forbidden, and so is fleeing from an empty dungeon.

## Project structure

- `src/game.js`: pure game rules and state transitions.
- `src/main.js`: browser UI and interaction flow.
- `src/version.js`: the version number, put in by the build.
- `src/hud.js`, `src/ui.css`, `src/arms.js`, `src/seats.js`: the phone-first screen: top bar, cards in fixed places, the dock with health, weapon and its last kill, and the dialogs. Sprites in `src/assets/ui` come from `tools/ui/ui_kit.py`.
- `src/stats.js`, `src/stats-view.js`, `src/stats.css`, `src/store.js`: the Stats page. The top of `stats.js` says what counts as a win, a loss and a given-up run, and how time is kept. The numbers live in this browser's storage (`scoundrel.stats`).
- `src/run.js`: the run under way, kept in this browser (`scoundrel.run`) as its deck and its moves, so a closed page or a reload goes on where it was.
- `src/update.js`: lets a page that has stayed open move to a newer version, on the opening screen or in place of the next deal, never in a run.
- `src/tutorial.js`, `src/tutorial-view.js`, `src/tutorial.css`: the two tutorials, chosen on the opening screen or in the menu. Simplified is ten moves that a hand shows on the real table; tap along, or it plays itself in about a minute. Detailed is eleven taps with the reasons in words, and waits for each. `tutorial.js` holds both scripts, and the tests check every figure in them against the rules. None of it counts in the stats.
- `src/scene*.js`, `src/scene.css`: the five dungeon scenes behind the cards, in a wide and a tall version, built, painted and lit by `tools/backgrounds` (one file a room; `scenes.py` says how). `FIGHTS_PER_SCENE` in `src/scene.js` sets how often the scene changes.
- `src/title.js`, `src/title-data.js`, `src/title.css`: the opening screen: the castle at night, one tap to go in. Its layers in `src/assets/title` come from `tools/title/title.py`, where things stand in them is in `title-data.js`. Each win lights one more window.
- `src/back.js`: the phone's Back button and gesture. It closes what is open, and in a run it steps out to the opening screen, where the run waits.
- `public/`, `tools/sw-template.js`: the app's icon (`tools/title/icon.py`), its manifest, the picture that links to the game show, and the offline start. `vite.config.js` writes `sw.js` with each build's list of files.
- `src/light.js`, `src/atmosphere.js`, `src/atmosphere.css`: the light over those scenes. Each picture has a light map beside it (`<name>_light.png`, explained in `tools/backgrounds/export.py`), which holds what the flames give each stone and every shadow they throw; `light.js` turns it into the room's colours, and works without it if it is lost. Each room has its own colour, set in `LOOKS` in `src/light.js`, with sparks, dust and water. Low health and an ace in the room change it. It draws on one canvas behind the cards and never holds up a tap.
- `src/style.css`: the base card styles (`ui.css` replaces most of the rest).
- `src/scene-life*.js`: what stirs in those scenes: waking skulls, eyes in the water, and now and then a bat, a spider or a rat.
- `src/grunt-view.js`, `src/grunt.css`: how a skeleton stands on its card, looks up at you and wakes. The breathing, blinks and habits of every skeleton are timelines in `src/skeleton-idle.css`, written with their sheets by `tools/skeletons/build.py`.
- `src/skeleton*.js`, `src/skeleton.css`: the skeletons of ranks 2 to A, in four groups that each grow from one figure, and the card frame they share. They are drawn from parts: `tools/skeletons/kits.py` is what each rank wears, `idle.py`, `attack.py` and `fall.py` are its poses.
- `src/fight.js`, `src/fight-view.js`, `src/fight.css`: the fights. `fight.js` holds the frame times of every attack and death, and the pictures, the effects and the sounds all keep time by it. The big slashes, which reach past the card, are in `src/assets/fx`, and `src/fight-bits.js` works out the flying bones, the burning cards and the numbers.
- `src/fx*.js`, `src/fx.css`: everything else that moves on a tap: slashes, numbers, shakes and the deal. Flashes are held to three a second.
- `src/particles.js`, `src/particles-view.js`: sparks, embers, drops, dust and light. The first says what each moment throws, how it flies and in which colours; the second draws it all on one small canvas, a dot to an art pixel. A new effect is one more function there and one line in `fx.js`.
- `src/lights.js`: the small lights that float about each room and the opening screen: how they wander, glow and shy away. `atmosphere.js` and `title.js` draw them.
- `src/hud-view.js`: marks what changed in the dock after a move, so only that moves, and counts up the figures on the end screen.
- `src/sounds/`: every sound, made in code when the game starts, so there are no sound files. `track.js` is the workbench; `blows.js` is what the skeletons do, `strikes.js` what you do with steel, `table.js` cards, buttons and potions, `world.js` the places, the gate, the way down and the two songs. Each file also says which of its sounds go with a move, and on which frame. `air.js` changes the background with the place, and lets something stir in it now and then.
- `src/sound.js`, `src/sound-synth.js`, `src/sound-worker.js`: playing them. `sound-worker.js` makes them beside the page, so nothing stutters; `sound.js` has the hall's echo, the background and the switch (`scoundrel.sound` in this browser's storage).
- `src/music.js`, `src/music/`: the soundtrack, played live from its scores. `music.js` says which song goes where, and keeps its switch (`scoundrel.music`) and the song of the run (`scoundrel.track`). `menu.js` is the castle's theme; `lantern.js`, `ribs.js` and `scoundrel.js` are the dungeon's, and all four open with the same five notes. `notes.js` explains how a score is written and `instruments.js` makes the instruments. A new track is one more file, listed in `songs.js`.
- `src/feel.js`, `src/haptics.js`: the vibration, on phones whose browser has it (Chrome and Samsung Internet on Android). `feel.js` says what each moment feels like, on the same frame times as the pictures and sounds; `haptics.js` runs the motor and keeps the switch (`scoundrel.haptics`).
- `src/gothic.js`: gothic pixel numerals and suits for card indexes and the health counter.
- `test/`: the tests. They hold the rules, the kept run and the stats to the letter, and check what can be checked of the art, the light, the effects, the sounds, the scores and the two tutorials.

## Credits

Scoundrel was designed by Zach Gage and Kurt Bieg. This is an independent implementation. Text is set in Jersey 10 and Jacquard 12 (SIL Open Font License, see `src/assets/fonts`).

## Copyright

Copyright (c) 2026 ogrimm26. All rights reserved. The code is here to look at, not to reuse: see [COPYRIGHT.md](COPYRIGHT.md).
