import { isMonster } from "./game.js";

// The skeleton grunt is the art for low monsters: a dagger at ranks 2 and 3, a short sword at 4 and 5.
// Higher monsters keep the plain card until their own art exists.
export const GRUNT_WEAPONS = { 2: "dagger", 3: "dagger", 4: "sword", 5: "sword" };

export function gruntWeapon(card) {
  return card && isMonster(card) ? GRUNT_WEAPONS[card.rank] ?? null : null;
}

// Which animations to play after a fight, from the game state before and after it. The grunt attacks
// when it deals damage, then dies. The full collapse is kept for big moments (the fight that ends the
// room or the dungeon); otherwise it uses the short death. If the hero falls, the grunt survives.
export function fightClips(before, after, card) {
  if (!gruntWeapon(card)) return [];
  const damage = Math.max(0, before.health - after.health);
  if (after.status === "lost") return ["attack"];
  const big = after.roomsCleared > before.roomsCleared || after.status === "won";
  const death = big ? "death" : "death_short";
  return damage > 0 ? ["attack", death] : [death];
}
