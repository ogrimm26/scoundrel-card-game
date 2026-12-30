# The look: a gilded reliquary

Every card is a small shrine: an ebony frame with aged-gold corners, a jewel for its suit on the top rail, and a
gothic stone alcove in the suit's own dusk tint with a pool of light behind the figure. The dock, dialogs, buttons
and the weapons' fittings are made of the same gold, so the whole screen reads as one crafted object.

## Colours (dark to light)

| Ramp | Colours | Used for |
| --- | --- | --- |
| Gold | `2e1c20 5a3c2c 8e6a34 cba352 f6e3a4` | corners, crests, rims, hilts. Fittings only, never a fill |
| Ebony | `1b0f22 211527 2f1f38 453050` | card frames, panel mouldings. `1b0f22` is the shared ink outline |
| Spade face, jewel | `1d1129 2b1a38 3a2347 4a2f5a 5d3f70`, `4b2c86 a874f0 dcc6ff` | the Dusk violet, amethyst |
| Club face, jewel | `121826 1c2436 283249 37445f 4a5b78`, `1f4f4c 4a9a86 a9dfc4` | slate, verdigris |
| Heart face, jewel | `261020 36182f 482140 5c2d50 733d62`, `74283b c8424f f2907f` | plum, ruby |
| Diamond face, jewel | `161330 221d43 302a58 403a70 514b86`, `3b5488 7fa9dc dff0ff` | indigo, ice |
| Steel | `2f3a5e 52668f 97aecd dfebf8`, glint `fffaf0` | polished blades: a bright ground edge, a dark core, a cold bounce on the far edge |
| Worn iron | `3a2347 5d5a73 9896ad dcdbe8`, rust `7d4a38` | the plain weapons: 2 and 4, and the fittings of 9 |
| Oak, ebony | `4a2a2c 7d4a38 b27a50`, `1b0f22 2a1a33 453050 59406a` | the shafts of 7 and 8 |
| Leather, cloth | `4a1a2c 74283b 9c3d4c c8424f`, `241530 3a2347 59406a 8a78a0`, `4a2c2e 6e4438 96664c` | grips, and the ribbon, knot and pennon of 3, 5 and 8 |

`a874f0` is the enchanted violet: only the runes, stones and floor light of weapons 6 and 10 and the spade's jewel use it. It
is light inside a dark cut in the steel, with `4b2c86` where it stains the metal beside it; never an outline round a blade.

## Rules

1. Colour comes from a ramp above or the skeletons' palette (`tools/skeletons/rig.py`: KEYS). Steps are hard: no blur, opacity or smooth gradients.
2. Everything sits on whole art pixels at 2x. Card widths are an odd number of art pixels, so centred parts have a middle.
3. Light comes from the upper left: lit edges face up and left on every corner, including mirrored ones. (The rooms behind the cards are lit by their own flames.)
4. Ornament lives on the frame, crest, foot and arcade. The wall behind the figure and the rank stays quiet, at least
   two steps darker than the figure. Potions and weapons get the darker pool, because glass, gold and the violet glow
   sink into the lightest tone.
5. A suit is told by four things together: jewel shape, corner stones, arch shape and wall tint.
6. Every weapon card is a weapon of its own: nine silhouettes, nine hilts, each to be told apart in black at 2x and as its own
   16x16 icon in the dock. The kind (dagger, sword, spear, greatsword) says how it fights; within a kind the higher rank is the
   finer and larger one, from plain iron to gold and stones, and the greatswords fill their cells. `test/weapon.test.js` checks this.
7. The violet flame burns on monsters only.
8. The backs, and the empty seats cut after them, belong to no suit: the house's ruby in the corners, a skull in a rose
   window, two blades. The seat is that emblem in ebony alone, so it recedes.
9. A turning card is never squeezed. Half turned it is a narrower card, built from the same parts; edge on it is a gold bar.
10. A skeleton is told from the others by its outline first, then by colour and material. Metal has a hard glint, a dark band
    and a light from below on its shadow side; every part throws a shadow on what lies beneath it, down and to the right.
11. Fire (`74283b c8424f f2907f fffaf0`) is for one thing on a card: the fight that would kill you.
12. A card hangs in the room's light. Its frame catches the flames' own colour (the RAMPS of `src/light.js`) along the edges that
    face them, and blood red while the tyrant is there. Its shadow falls away from them in two steps, solid and then a checkerboard,
    never single pixels; two shadows that meet between cards are solid, so nothing blinks while the cards float (`src/cards.css`).
13. The niche is a real recess: a lit edge and a shaded reveal on the arch, dark in the top and the corners, a stone step with a front
    edge. Figures, bottles and weapons stand in it: dark under their feet, their own shape on the wall behind, down and to the right.

## Making the art

    python3 -I tools/cards/make_cards.py src/assets/cards
    python3 -I tools/cards/make_light.py src/assets/cards
    python3 -I tools/cards/make_table.py src/assets/cards PREVIEW_DIR
    python3 -I tools/weapons/export.py .
    python3 -I tools/weapons/flight.py .
    python3 -I tools/potions/potions.py src/assets/potion
    python3 -I tools/potions/heal.py src/assets/fx
    python3 -I tools/skeletons/build.py .
    python3 -I tools/fx/fight_fx.py src/assets/fx
    python3 -I tools/backgrounds/export.py
    python3 -I tools/backgrounds/life.py
    python3 -I tools/backgrounds/preview.py PREVIEW_DIR
    python3 -I tools/ui/ui_kit.py src/assets/ui PREVIEW_DIR

Each checks its colours; the weapon export also looks for stray pixels. `src/cards.css` puts the layers together.
