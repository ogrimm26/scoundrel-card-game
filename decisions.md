# Visual and Presentation Decisions

This document records the agreed visual direction for Scoundrel. Treat these as product decisions, not implementation details that cannot be revisited. New work should preserve the intent below unless the direction is explicitly changed.

## Core art direction

- **Cute dark aesthetic** is the guiding identity: cosy-spooky, whimsical gothic fantasy rather than grimdark horror or conventional high-fantasy seriousness.
- Aim for charming, expressive creatures and atmospheric environments. Monsters can be dangerous while still being cute, quirky, and full of personality.
- Use a cohesive pixel-art style. The exact pixel resolution and level of detail should be established through a representative environment and animated card prototype before producing the full asset set.
- Palette direction: midnight plum, charcoal, dark mauve, dusty violet, muted lavender, rose, and antique parchment/gold accents. Keep enough contrast for gameplay readability.

## Dungeon environments and stages

- The game should have a **strong gothic background**, with the gameplay UI layered over it rather than presented as a flat abstract interface.
- The background changes as the player progresses through stages. Each stage should have its own atmosphere and visual identity while remaining part of the same world.
- Environments should feel alive through restrained ambient animation: for example, flickering candles, drifting particles, moving shadows, and subtle distant activity.
- One palette for everything: the blue of a room's flames is the blue of the weapons' steel, and its red is the crimson of the cloaks. A room is never more colourful than the cards before it.
- Light has a source and a direction: stones are bright on the edge that faces the flame, joints and hollows stay dark, and whatever stands in the way throws a shadow. It falls in hard steps, one to a whole stone, never as a soft round glow. Shadows are violet, light has the room's colour.
- Each room has one thing to look at, in the part of the screen the cards leave free: the open door behind the portcullis, the skull at the end of the passage, the cage before the far light, the window, the throne against its red one. The wall behind the cards and the top bar stays quieter and darker than the cards.
- Stage changes should use dedicated transition screens or sequences, not just an abrupt background swap. The transition should communicate arrival in a new part of the dungeon.

## Cards and their presentation

- Cards are central animated objects in the scene, not static tiles.
- Card presentation should feel polished, tactile, and characterful. The card frame, card interior/background, rank and suit markings, artwork, and effects should be treated as distinct presentation elements.
- Cards should have subtle idle animation and responsive interaction animation. Examples include breathing, blinking, bobbing, slight tilts, glints, fluttering fabric, and restrained magical effects.
- Interactions should have clear, satisfying motion: cards entering a room, being selected, attacked, blocked, consumed, defeated, or returned to the deck.
- Animation must not compromise readability, responsiveness, or the pace of play. Keep routine feedback snappy; reserve more elaborate animation for meaningful events and bosses.
- Monsters, weapons, and potions should each have appropriate animation language. Monsters can idle and emote; weapons can glint or subtly shift; potions can bubble and shimmer.

## Modular asset approach

- Avoid generating a complete card sheet as the production asset. Whole-sheet generations are useful as moodboards or visual references, but are restrictive for iteration and runtime composition.
- Artwork and presentation must be modular so assets can be added, removed, replaced, or reused independently.
- Keep card data, game rules, artwork, card framing, backgrounds, and animation/effects separate.
- Prefer individual, consistently aligned assets or independently addressable layers with transparent backgrounds where appropriate. Define and document shared dimensions, anchor points, and naming conventions before producing assets at scale.
- Do not assume every rank must be assembled from many overlays. Use a complete individual sprite when that is the better artistic result; modularity means independent replaceability and composition, not forced fragmentation.
- The runtime should select presentation assets from data (such as family and rank) rather than hardcoding artwork into UI logic.
- Establish the asset pipeline with a small, representative prototype before generating the full deck.

## Monster rank progression

Each monster suit/family contains 13 ranks, with the same tier mapping:

| Tier | Ranks | Count |
|---|---|---:|
| Grunts | 2, 3, 4, 5 | 4 |
| Warriors | 6, 7, 8, 9 | 4 |
| Elites | 10, J, Q, K | 4 |
| Boss | A | 1 |

- Rank 2 is the weakest; rank A is the unique boss.
- Progression within a family should preserve its recognisable base identity while making the creature increasingly formidable.
- Grunts should have relatively small visual differences; warriors gain more substantial equipment or armour; elites become more distinctive and powerful; the ace is a unique boss design.
- The skeletons are four figures: a grunt in a crimson hood (2 to 5), a soldier whose hood is steel (6 to 9), a commander in blued steel and gold with a long cape and a spear (10 to K), and the tyrant, the grunt's hood again under the only full crown (A). Within a group each rank wears what the one below it wears and one small thing more.
- No thick armour, no comic hats, no costumes. They were tried (a pan, a kettle hat, full plate, wings, a gown, horns) and thrown out: they made the figures bulky and out of place. Every skeleton keeps the same slim body, with its ribs and legs bare, and one close hood round its skull. The tests hold them to that.
- Avoid making every rank an unrelated creature. The progression should be legible at a glance.
- The tier mapping is fixed unless explicitly revised. Do not use the earlier incorrect grouping of 2–3 as grunts, 4–6 as warriors, or 7–9 as elites.

## Health and game UI

- The UI should sit naturally on top of the gothic environments and share their visual language. It should not obscure the background or compete with the cards.
- Health should be represented in a distinctive, thematic way rather than a generic rectangular bar. Candidate directions include an ornate heart vessel or a gothic blood reservoir. The final design is not yet decided.
- Health changes should animate smoothly and give clear feedback when damage is taken or healing occurs.
- Preserve strong contrast, clear hierarchy, and immediate readability for health, rank, suit, and available actions.

## Design and implementation workflow

1. Explore and settle one representative gothic environment.
2. Design one complete card frame and one representative monster card.
3. Prototype the card's idle animation and the key interaction states in the actual game.
4. Validate readability, visual cohesion, performance, and responsiveness.
5. Only then expand the environment stages, monster families, weapons, potions, and animation library.

Use generated concept art to explore direction, not as a substitute for production-ready, independently usable assets. Avoid producing the entire deck or a large asset catalogue before the visual and animation prototype has been approved.

## First-person viewpoint and encounter structure

- The game is presented from a **first-person viewpoint (FPS)**. There is no visible player character, avatar, or body in the scene.
- The player experience is framed as being alone in the dungeon, facing the **four cards in the current room**. The cards are the focal point of the encounter.
- Do not design a third-person character, character portrait, player sprite, or over-the-shoulder composition. The environment should imply the player's presence through the viewpoint and UI only.
- A dungeon stage transition occurs **after every four fights**. Each transition signals that the player is delving deeper into the dungeon. This is a deliberate progression beat, not a transition after every room/card.
- Stage transitions should communicate depth and atmosphere while preserving the first-person viewpoint.

## Equipped weapon and weapon wear

- The UI includes a visible representation of the player's **currently equipped weapon**.
- The displayed weapon changes when the equipped weapon changes, and its visual design should communicate the weapon's strength/tier.
- Every rank is a weapon of its own, on its card and in the dock: nine silhouettes, from a chipped bone knife to a winged greatsword. (This replaces the rule that a higher rank only added details to one of four drawings.)
- Weapon presentation is part of the persistent player UI, distinct from weapon cards in the room.
- The equipped weapon accumulates **mild visual wear** as enemies are defeated. Wear is cosmetic feedback that builds gradually; it should remain subtle and must not imply mechanical degradation unless game rules explicitly add such a mechanic.
- Wear may be represented through small scratches, edge nicks, dulled highlights, or restrained marks. Keep the weapon recognisable and attractive at every wear level.
- Weapon strength and wear are separate visual dimensions: changing weapon strength selects the appropriate weapon design, while wear communicates use over time. Do not let wear obscure the weapon's tier or identity.

## Skeleton prototype: breathing idle animation

The first animation prototype is one cute-gothic skeleton grunt. The previous highly ornamented hooded-skeleton concept is not the production target: reduce decorative detail so the silhouette and motion read clearly at card size. Keep the sprite modular enough to revise, but do not add layers that do not serve the design or animation.

### Animation principles

- Build the breathing idle as a **coordinated whole-body action**, not a static sprite with only the chest bobbing.
- Motion should travel through linked body parts with overlap and slight delay. The rib cage/torso initiates the breath; shoulders and arms follow; the skull/head follows slightly later; loose cloth and held equipment have their own delayed follow-through.
- The legs participate through knee/ankle flex, a subtle weight shift, and tiny foot pivots. Keep the feet's ground-contact points anchored so the skeleton does not slide or float.
- Move pixel-art parts sparingly. One-pixel shifts and small silhouette changes can be enough; large uniform translation reads as bouncing rather than breathing.
- Preserve a clean, readable silhouette and repair joints/overlaps on every frame. Do not leave gaps where moved parts meet.
- The loop must return cleanly to its neutral pose and run continuously without a visible reset.
- Add personality sparingly: a blink, jaw movement, or tiny gear/weapon adjustment can occur occasionally across several breath cycles. Do not attach a conspicuous fidget to every breath.
- When multiple cards show the same creature, offset their idle-cycle start times so they do not move in perfect synchrony.

### First prototype target

- Start with a simple front-facing skeleton grunt: clear skull, rib cage, articulated arms and legs, a small ragged cloak/hood accent, and one simple weapon. Avoid excessive buckles, pouches, stitches, armour plates, and tiny ornaments.
- Use a compact, restricted palette and a consistent sprite canvas/anchor. Final dimensions and palette are to be selected by checking the sprite at its actual in-game card size.
- Prototype an approximately 6–8-frame breathing loop, roughly 1.2–1.6 seconds per cycle. Use uneven timing if it improves the inhale/hold/exhale feel; frame count and timing should be refined by playback, not treated as fixed rules.
- Every body/gear section should contribute movement, but not all parts should move in the same direction or by the same amount:
  1. Neutral grounded pose.
  2. Inhale begins: rib cage opens, torso rises slightly, shoulders lift.
  3. Arms and elbows follow; hands and weapon counter-sway.
  4. Skull/head follows the torso with a slight delay and tilt.
  5. Brief top-of-breath settle; cloak/hood follows through.
  6. Exhale: ribs close, torso and shoulders relax.
  7. Arms, head, cloak and weapon settle in sequence.
  8. Return to the exact neutral pose.
- Keep the feet grounded throughout; show leg motion through joints and weight transfer rather than moving the whole sprite vertically.
- Review the loop at actual card scale and at enlarged nearest-neighbour scale. Watch it continuously for at least 30 seconds, checking for a visible loop seam, jitter, unintended pixel drift, detached joints, foot sliding, and distracting motion.

### Production workflow

1. Draw/approve a simple neutral skeleton sprite before animating.
2. Separate only the useful moving pieces (for example: pelvis/legs, rib cage/torso, arms, skull, cloak, weapon). The sprite should not become an over-engineered rig.
3. Animate the base breath with onion-skinning and frame-by-frame cleanup.
4. Export individually addressable frames plus a small manifest containing canvas size, anchor/pivot, frame order, frame duration, and loop flag.
5. Test in the four-card room with staggered animation phases.
6. Approve the breathing loop before producing warcry, attack, and death sequences.

### Research references

- [AdamCYounis — Pixel Art Class: Simple Character Idle Animation](https://www.youtube.com/watch?v=vs-ierVdE7I): sub-pixel adjustments, chest motion, and secondary arm/accessory movement.
- [Kaiko-Roku — Pixel Art Tutorial 3](https://kaikoroku.wixsite.com/kaiko-roku/pixel-art-tutorial-3): a head/body/arms layered idle, progressive pixel offsets, and in-between cleanup.
- [AnimSchool — Breathing Life into Idle Animations](https://blog.animschool.edu/2024/06/14/breathing-life-into-idle-animations/): base loop, body-driven overlap, secondary motion, and variation across several loops.
- [Adafruit — Sprite Animation Fundamentals](https://learn.adafruit.com/makecode-arcade-pixel-animation/sprite-animation-fundamentals): idle as a reusable game animation cycle, from breathing/blinking to more expressive fidgets.

## Particles

- They come from something: a blade, a fire, a flask, a shield, a foot on the floor. They fly the way it was going, and fall, hop or rise as that would. Nothing glitters for no reason.
- Whole art pixels in the game's own colours. They cool from hot to cold through a row of colours; they never fade, and nothing is half transparent.
- More for more: a dagger throws a few, a greatsword a shower, and the tyrant's end is the most the game has. An ordinary move stays ordinary.
- They lie over the cards and under the numbers. What a card costs and what a blow took can always be read.
- A tap never waits for them and never cuts them off. They are gone within three seconds, most within one.
- On a table where nothing happens only an ace, a blade with runes and the great potion give off light, a speck at a time, and the small lights of the room float about: fireflies, wisps, the window's colours, embers. Each room has its own, and a tyrant turns them all to embers.
- Those lights are slow and few, never on the dock, and most of them are behind the cards. They glow and go dark by turns, and they shy away from a finger and a blow. The air lit round them is the one thing that shows what is behind it.
- With reduced motion there are none. A phone that can't keep up gets half as many.

## The end of a run

- Both endings show the same castle, so the picture tells you which one you got: sunlit, its gate open, for a win; black under a blood moon, with the skeleton that killed you before it, for a loss. The words under it stay short.
- There is no score: only winning matters. The three figures are ones that differ between runs. A figure that beats all your runs so far is gold, and the line says which record it is.
- The castle is drawn by `tools/ui/end_scene.py`; what the screen says is in `src/end.js`.

## The opening screen

- It is the same castle as at the end of a run, at night, before you go in: a pale moon, and blue torches at the gate because the first room behind it is lit blue. Sunlit is a win, a blood moon is a loss.
- One tap anywhere goes in, and the cards are there about a third of a second later. Play again deals at once and never comes back here.
- Few words: the way in, the tutorial, the stats, the sound, and whose card game it is. The tutorial stays off unless it is asked for, and it is called that everywhere.
- It rewards without telling: one more window is lit for each run won. Nobody stands at the gate: the castle holds the picture alone.
- Once a player has ended a run, the line under the weapon stops giving hints and only says what happened.

## Vibration

- It says what the picture and the sound say, on the same frame: a quick knock for a dagger, a long one for a greatsword, a rattle for bones, a growl for a waking skull, a rumble that grows for the tyrant's wind-up.
- A blow is as long as its damage is high. One that leaves you at 5 health or less ends on a heartbeat.
- It never holds up a tap. The next move replaces whatever is left, and a tap brings a blow still on its way forward.
- A single new card is not felt. A whole new room is.

## The tutorials

- There are two, Simplified and Detailed, and the player picks one each time. Neither starts unless it is asked for.
- Detailed explains each move in words and waits for the tap.
- Simplified shows the game, it doesn't explain it. Players said they won't sit and read, so a hand plays on the real table, and whoever only watches sees the whole lesson in about a minute. Tapping along is quicker and always allowed.
- One idea a step in Simplified: a sum in pictures and six words at most, on one line. What the step is not about goes dark and stands still, and the health it will cost blinks before it is lost.
- Every rule is seen to happen rather than stated: the weapon that can no longer reach a card, the potion that heals nothing, the blade that is still sharp because it was spared.
- The long version stays under How to play, for those who want it.

## A run is never lost

- Closing the page, a reload or a phone that clears its memory costs nothing: the opening screen says Continue, and the room is as it was. Only New run gives a run up.

## The Stats page

- Names and figures only. Nothing on it is explained, and it says nothing about where the numbers are kept.

## Sound

- All of it is made in code: no files, nothing to download or license. Bone is hollow knocks, steel rings, stone thuds and answers, and everything with a pitch is in D minor. Only getting out alive is in D major.
- What hits you is dark and dull; what you do is bright. Bigger is lower, longer and has more debris, not only louder.
- A blow or a strike lands on the picture's own frame. A tap never waits for a sound: it drops what only leads up to something and brings the rest forward.
- The rules can be heard. A blade's ring drops a step with every kill, down to a clunk when it can strike nothing more, and each stair down has a lower bell.
- What is heard most is the quietest and has several takes, never the same one twice in a row. The background has no moment an ear could recognise when it comes round, and what stirs in it waits for a lull.
- It has to work on a phone's small speaker, so nothing that matters is only in the deep.
- Loudness, on the loudest 50 ms: taps and cards about -30 dB, swings -20, blows and strikes -15 to -9, the tyrant -4, the background under -38.

## Taking a move back

- Undo takes back the first card played in a room, until the second is played. It turns up no new card, so it can't be used to look ahead.
- A flee is for good. So is the end of a run.
- Flee and Undo share one place in the dock, as only one of them can ever be used. For a moment after an undo the place ignores a tap, so that a double tap never flees.
- What is taken back never was: the run, the stats and the marks on the weapon go back with it. Only the time stays played.

## Music

- Four pieces: the castle's theme, for the opening screen and after a run, a slow waltz by candlelight; and three for the dungeon, drawn at random: a creeping dance (lantern), a polka (ribs) and a tango (scoundrel). A run draws one and keeps it to the end, also when it is left and picked up again; the next run draws another. (It used to change on the stairs.)
- One subject for the whole game: D F E G# A, up a third and back a step, twice, sliding into the last note from just below. Every song opens with it and brings it back before the end. It begins like the songs of winning and losing, and is in their key, so a blade or a bell never clashes with the music.
- A song is short. One tune of about half a minute: the subject, an answer, something else, the subject again, and a real ending on D with two knocks at the door. Then the same tune once more in other clothes, and from the front again. Nothing is drawn by chance.
- One instrument has the tune, from one end of a section to the other, and it starts on the beat. Under it something keeps moving, always. A strut full of stops, dotted notes and block chords was tried and sounded clunky; a tune made of rests, going down step by step, sounded like wandering.
- Songs breathe: every part has its crescendos and diminuendos in the score, and long notes swell and fade as they sound. The peak of a tune is its loudest place.
- Nothing new comes out of the blue. Before the castle's theme goes to the major it lingers in the minor, comes to rest, and asks twice, each time higher.
- The second time round, something real has changed: another instrument, an octave lower, a second voice in thirds.
- Songs of two minutes and more, in eight or ten sections, were tried. Nobody could tell where the tune was, or when it was over.
- Nothing in it is recorded: the scores are text and the instruments are made in code, like the sounds.
- It stays under the blows and steps back for the big ones. Behind a dialog it sounds as if a door had been shut.
- It has a switch of its own, because many players have music of their own on. No music plays without Sound.
