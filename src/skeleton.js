import { isMonster } from "./game.js";

// Every monster is a skeleton, and each rank has a figure and sheets of its own (tools/skeletons/kits.py), in four tiers:
//   2-5 grunts in rags and what they could find, a knife at 2 and 3 and a rusty sword at 4 and 5,
//   6-9 soldiers with a sword (kettle hat, then a breastplate, then a shield, then full plate and a plume),
//   10-K commanders with a spear (a crested captain, a winged huntsman, a lady in a gown, a horned lord), A the tyrant.
export const TIER_NAMES = {
  2: "SKELETON GRUNT", 3: "SKELETON GRUNT", 4: "SKELETON GRUNT", 5: "SKELETON GRUNT",
  6: "SKELETON SOLDIER", 7: "SKELETON SOLDIER", 8: "SKELETON SOLDIER", 9: "SKELETON SOLDIER",
  10: "SKELETON COMMANDER", 11: "SKELETON COMMANDER", 12: "SKELETON COMMANDER", 13: "SKELETON COMMANDER",
  14: "SKELETON TYRANT"
};

export function skeletonArt(card) {
  return card && isMonster(card) && TIER_NAMES[card.rank] ? { kind: "tier", rank: card.rank } : null;
}

// Which animations a skeleton plays after a fight: it attacks when it deals damage, then dies, with the full collapse for
// big moments (the fight that ends the room or the dungeon) and the short death otherwise. If the hero falls, it only attacks.
export function tierClips(before, after, card) {
  if (!skeletonArt(card)) return [];
  const damage = Math.max(0, before.health - after.health);
  if (after.status === "lost") return ["attack"];
  const big = after.roomsCleared > before.roomsCleared || after.status === "won";
  const death = big ? "death" : "death_short";
  return damage > 0 ? ["attack", death] : [death];
}
