export const SUITS = ["♠", "♥", "♦", "♣"];
export const rankLabel = (rank) => ({ 11: "J", 12: "Q", 13: "K", 14: "A" })[rank] ?? String(rank);
export const cardName = (card) => `${rankLabel(card.rank)}${card.suit}`;
export const isMonster = (card) => card.suit === "♠" || card.suit === "♣";
export const isPotion = (card) => card.suit === "♥";
export const isWeapon = (card) => card.suit === "♦";

export function createDeck() {
  return SUITS.flatMap((suit) => {
    const max = suit === "♥" || suit === "♦" ? 10 : 14;
    return Array.from({ length: max - 1 }, (_, i) => ({ suit, rank: i + 2, id: `${suit}-${i + 2}` }));
  });
}

export function shuffle(cards, random = Math.random) {
  const result = [...cards];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function createGame(random = Math.random) {
  const deck = shuffle(createDeck(), random);
  return {
    deck,
    room: deck.splice(0, 4),
    discard: [],
    health: 20,
    maxHealth: 20,
    weapon: null,
    weaponLastKill: null,
    weaponKills: [],
    potionsUsed: false,
    fledLastRoom: false,
    roomsCleared: 0,
    actionsThisRoom: 0,
    status: "playing",
    log: ["You descend into the dungeon. Four cards wait in the dark."],
    lastAction: null
  };
}

function note(state, message) {
  state.log = [message, ...state.log].slice(0, 8);
}

function finishRoom(state) {
  state.roomsCleared += 1;
  state.potionsUsed = false;
  state.fledLastRoom = false;
  state.actionsThisRoom = 0;
  if (state.health <= 0) {
    state.health = 0;
    state.status = "lost";
    note(state, "Your light goes out. The dungeon claims another soul.");
    return;
  }
  if (state.deck.length === 0 && state.room.length === 0) {
    state.status = "won";
    note(state, "The dungeon is silent. You made it out alive.");
    return;
  }
  while (state.room.length < 4 && state.deck.length > 0) state.room.push(state.deck.shift());
  if (state.room.length === 0) {
    state.status = "won";
    note(state, "The dungeon is silent. You made it out alive.");
  }
}

export function resolveCard(game, cardId, mode = "weapon") {
  if (game.status !== "playing") return game;
  const index = game.room.findIndex((card) => card.id === cardId);
  if (index < 0) return game;
  const card = game.room[index];
  const state = structuredClone(game);
  state.room.splice(index, 1);
  state.lastAction = { cardId, mode };
  state.actionsThisRoom += 1;

  if (isMonster(card)) {
    const canUseWeapon = state.weapon && (state.weaponLastKill === null || card.rank < state.weaponLastKill);
    const useWeapon = mode === "weapon" && canUseWeapon;
    const damage = useWeapon ? Math.max(0, card.rank - state.weapon.rank) : card.rank;
    state.health -= damage;
    if (useWeapon) {
      state.weaponLastKill = card.rank;
      state.weaponKills = [...(state.weaponKills ?? []), card];
      note(state, damage === 0
        ? `Your ${cardName(state.weapon)} dispatches the ${cardName(card)} without a scratch.`
        : `You strike with ${cardName(state.weapon)}. The ${cardName(card)} deals ${damage} damage.`);
    } else {
      note(state, `Barehanded combat: the ${cardName(card)} deals ${damage} damage.`);
    }
    state.discard.push(card);
  } else if (isPotion(card)) {
    const healed = state.potionsUsed ? 0 : Math.min(card.rank, state.maxHealth - state.health);
    state.health += healed;
    state.potionsUsed = true;
    note(state, healed > 0 ? `You drink the ${cardName(card)} and recover ${healed} health.` : "The potion has no effect.");
    state.discard.push(card);
  } else if (isWeapon(card)) {
    const old = state.weapon;
    if (old) state.discard.push(old);
    state.weapon = card;
    state.weaponLastKill = null;
    state.weaponKills = [];
    note(state, `You equip the ${cardName(card)}.${old ? ` The ${cardName(old)} is left behind.` : ""}`);
  }

  if (state.health <= 0) {
    state.overkill = -state.health;   // the score counts it
    state.health = 0;
    state.status = "lost";
    note(state, "Your light goes out. The dungeon claims another soul.");
    return state;
  }

  if (state.room.length === 0) {
    state.roomsCleared += 1;
    state.status = "won";
    note(state, "The dungeon is silent. You made it out alive.");
  } else if (state.actionsThisRoom === 3 && state.room.length === 1) finishRoom(state);
  return state;
}

// Only from an untouched room, never twice in a row, and never with an empty dungeon: the same four cards would come back.
export const canFlee = (game) => game.status === "playing" && !game.fledLastRoom && game.room.length === 4 && game.deck.length > 0;

export function fleeRoom(game) {
  if (!canFlee(game)) return game;
  const state = structuredClone(game);
  state.deck.push(...state.room);
  state.room = [];
  state.fledLastRoom = true;
  state.potionsUsed = false;
  state.actionsThisRoom = 0;
  note(state, "You flee. The room returns to the bottom of the dungeon.");
  while (state.room.length < 4 && state.deck.length > 0) state.room.push(state.deck.shift());
  if (state.room.length === 0) state.status = "won";
  return state;
}

// The cards still to clear. A monster that killed you was not cleared.
export function remainingCards(game) {
  return game.deck.length + game.room.length + (game.status === "lost" ? 1 : 0);
}

// The printed scoring. A win scores the health left, and the last card's value too if that was a potion and health is
// full. A loss scores the health after the last blow, zero or below, less every monster still in the room and the dungeon.
export function scoreGame(game) {
  if (game.status === "won") {
    const last = game.discard.find((card) => card.id === game.lastAction?.cardId);
    return game.health + (last && isPotion(last) && game.health === game.maxHealth ? last.rank : 0);
  }
  if (game.status !== "lost") return null;
  return [...game.room, ...game.deck].filter(isMonster).reduce((score, card) => score - card.rank, 0 - (game.overkill ?? 0));
}
