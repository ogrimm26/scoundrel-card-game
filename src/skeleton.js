import { isMonster } from "./game.js";
import { gruntWeapon } from "./grunt.js";

// Every monster is a skeleton. Ranks 2 to 5 are the animated grunt (grunt.js). Ranks 6 to A are the
// higher tiers from the art plan, each adding details on top of the one below:
//   6-9 soldiers with a sword (shoulder plates, then a tuft), 10-K commanders with a spear
//   (J fur trim, Q crimson cape, K demonic eyes), A the tyrant with a greatsword and crown.
export const TIER_NAMES = {
  6: "SKELETON SOLDIER", 7: "SKELETON SOLDIER", 8: "SKELETON SOLDIER", 9: "SKELETON SOLDIER",
  10: "SKELETON COMMANDER", 11: "SKELETON COMMANDER", 12: "SKELETON COMMANDER", 13: "SKELETON COMMANDER",
  14: "SKELETON TYRANT"
};

export function skeletonArt(card) {
  if (!card || !isMonster(card)) return null;
  const weapon = gruntWeapon(card);
  if (weapon) return { kind: "grunt", weapon };
  return TIER_NAMES[card.rank] ? { kind: "tier", rank: card.rank } : null;
}

// The key frames of a fight that is played at speed, from its frames already shortened to fit. Each clip keeps the time
// it had, and so does the moment of the blow, so the effects (fx-timing.js) still land on it.
export function keyFrames(frames, keys, hit) {
  const out = [];
  for (const clip of new Set(frames.map((f) => f.clip))) {
    const all = frames.filter((f) => f.clip === clip);
    const picks = keys?.[clip];
    if (!picks) { out.push(...all); continue; }
    const sum = (list) => list.reduce((ms, f) => ms + f.ms, 0);
    const before = clip === "attack" ? sum(all.slice(0, hit)) : sum(all) / picks.length;
    picks.forEach((i, k) => out.push({ ...all[i], ms: k === 0 ? before : (sum(all) - before) / (picks.length - 1) }));
  }
  return out;
}

// Which animations a higher-tier skeleton plays after a fight, chosen like the grunt's: it attacks when
// it deals damage, then dies, with the full collapse for big moments (the fight that ends the room or the
// dungeon) and the short death otherwise. If the hero falls, it only attacks.
export function tierClips(before, after, card) {
  const art = skeletonArt(card);
  if (!art || art.kind !== "tier") return [];
  const damage = Math.max(0, before.health - after.health);
  if (after.status === "lost") return ["attack"];
  const big = after.roomsCleared > before.roomsCleared || after.status === "won";
  const death = big ? "death" : "death_short";
  return damage > 0 ? ["attack", death] : [death];
}
