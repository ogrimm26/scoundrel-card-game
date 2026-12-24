// What the equipped weapon last killed, and what that leaves it able to strike. Pure, so it can be tested.

export const lastKill = (game) => game.weaponKills?.at(-1) ?? null;

// The highest rank the weapon may still strike: null with no weapon, Infinity while it is fresh.
export function strikeLimit(game) {
  if (!game.weapon) return null;
  return game.weaponLastKill === null ? Infinity : game.weaponLastKill - 1;
}

export const canStrike = (game, card) => strikeLimit(game) !== null && card.rank <= strikeLimit(game);

// What a tap on a monster does: strike with the weapon when it can, unless it is put away.
export const tapMode = (game, card, sheathed = false) => !sheathed && canStrike(game, card) ? "weapon" : "bare";

export const damageFrom = (game, card, mode) =>
  mode === "weapon" && canStrike(game, card) ? Math.max(0, card.rank - game.weapon.rank) : card.rank;

export const healingFrom = (game, card) => game.potionsUsed ? 0 : Math.min(card.rank, game.maxHealth - game.health);
