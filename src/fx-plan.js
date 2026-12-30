import { isMonster, isPotion, isWeapon } from "./game.js";

// What effects to play between two game states. Pure: it only compares the state before and after
// a move, so the rules never need to know about effects. Each entry is { type, ...details }.
//
//   deal        new cards entered the room (ids in deal order)
//   hit         you lost health (amount, from, to)
//   heal        a potion restored health (cardId, amount, from, to)
//   fizzle      a potion had no effect (cardId)
//   equip       a weapon card was taken (cardId, replaced: whether an old weapon was dropped)
//   block       a weapon took the whole blow (0 damage with a weapon)
//   weaponKill  the equipped weapon killed a monster, so it wears a little more (weaponId, bound)
//   defeat      a monster was beaten (cardId, rank, attacked: whether it struck you first)
//   roomClear   a room was finished and the next one dealt
//   undo        the last card played was taken back (cardId); it is dealt again
//   flee        the room was sent back under the deck (ids of the cards that left)
//   win / lose  the run ended
export function isFreshGame(state) {
  return !!state && state.lastAction === null && state.log.length === 1 && state.roomsCleared === 0;
}

// The card that is back on the table because its play was taken back, or null. Everything else in the room is as it was.
function takenBack(prev, next) {
  const id = prev?.lastAction?.cardId;
  if (!id || prev.actionsThisRoom !== 1 || next.actionsThisRoom !== 0 || next.roomsCleared !== prev.roomsCleared) return null;
  const now = new Set(next.room.map((c) => c.id));
  return now.has(id) && next.room.length === prev.room.length + 1 && prev.room.every((c) => now.has(c.id)) ? id : null;
}

export function planEffects(prev, next) {
  if (!next || prev === next) return [];
  const undone = takenBack(prev, next);
  if (undone) return [{ type: "undo", cardId: undone }, { type: "deal", ids: [undone] }];
  if (!prev || isFreshGame(next)) return [{ type: "deal", ids: next.room.map((c) => c.id), fresh: true }];

  const effects = [];
  const prevIds = new Set(prev.room.map((c) => c.id));
  // fleeRoom sets fledLastRoom; the next resolved card clears it again, so a rise means a flee.
  const fled = next.fledLastRoom && !prev.fledLastRoom;

  if (fled) {
    effects.push({ type: "flee", ids: prev.room.map((c) => c.id) });
  } else {
    const action = next.lastAction;
    const card = action && prev.room.find((c) => c.id === action.cardId);
    if (card) {
      const lost = prev.health - next.health;
      if (isMonster(card)) {
        // Mirrors the rules in game.js: the weapon is used only if asked for and its binding allows it.
        const usedWeapon = action.mode === "weapon" && !!prev.weapon
          && (prev.weaponLastKill === null || card.rank < prev.weaponLastKill);
        if (lost > 0) effects.push({ type: "hit", amount: lost, from: prev.health, to: next.health, cardId: card.id, rank: card.rank });
        if (usedWeapon) {
          if (lost === 0) effects.push({ type: "block", cardId: card.id });
          effects.push({ type: "weaponKill", weaponId: prev.weapon.id, bound: card.rank });
        }
        // If the hero falls, the monster lives (the skeleton only attacks).
        if (next.status !== "lost") effects.push({ type: "defeat", cardId: card.id, rank: card.rank, attacked: lost > 0 });
      } else if (isPotion(card)) {
        const gained = next.health - prev.health;
        effects.push(gained > 0
          ? { type: "heal", cardId: card.id, amount: gained, from: prev.health, to: next.health }
          : { type: "fizzle", cardId: card.id });
      } else if (isWeapon(card)) {
        effects.push({ type: "equip", cardId: card.id, replaced: !!prev.weapon, oldId: prev.weapon?.id ?? null });
      }
    }
    if (next.roomsCleared > prev.roomsCleared && next.status === "playing") effects.push({ type: "roomClear" });
  }

  const dealt = next.room.filter((c) => fled || !prevIds.has(c.id)).map((c) => c.id);
  if (dealt.length && next.status === "playing") effects.push({ type: "deal", ids: dealt });
  if (next.status === "won" && prev.status !== "won") effects.push({ type: "win" });
  if (next.status === "lost" && prev.status !== "lost") effects.push({ type: "lose" });
  return effects;
}
