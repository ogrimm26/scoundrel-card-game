// What the equipped weapon last killed, and what that leaves it able to strike. Pure, so it can be tested.

export const lastKill = (game) => game.weaponKills?.at(-1) ?? null;

// The highest rank the weapon may still strike: null with no weapon, Infinity while it is fresh.
export function strikeLimit(game) {
  if (!game.weapon) return null;
  return game.weaponLastKill === null ? Infinity : game.weaponLastKill - 1;
}

export const canStrike = (game, card) => strikeLimit(game) !== null && card.rank <= strikeLimit(game);
