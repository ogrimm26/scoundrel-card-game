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
- Weapon presentation is part of the persistent player UI, distinct from weapon cards in the room.
- The equipped weapon accumulates **mild visual wear** as enemies are defeated. Wear is cosmetic feedback that builds gradually; it should remain subtle and must not imply mechanical degradation unless game rules explicitly add such a mechanic.
- Wear may be represented through small scratches, edge nicks, dulled highlights, or restrained marks. Keep the weapon recognisable and attractive at every wear level.
- Weapon strength and wear are separate visual dimensions: changing weapon strength selects the appropriate weapon design, while wear communicates use over time. Do not let wear obscure the weapon's tier or identity.
