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

// Rule variants, for the balance simulator. The default follows the printed rules: after a kill, a weapon
// can only fight monsters of strictly lower rank ("lt"). "lte" is the common house rule that also allows
// a monster of equal rank.
export const DEFAULT_RULES = Object.freeze({ weaponCeiling: "lt" });

export function createGame(random = Math.random, rules = DEFAULT_RULES) {
  const deck = shuffle(createDeck(), random);
  return {
    rules: { ...DEFAULT_RULES, ...rules },
    deck,
    room: deck.splice(0, 4),
    discard: [],
    health: 20,
    maxHealth: 20,
    weapon: null,
    weaponLastKill: null,
    potionsUsed: false,
    fledLastRoom: false,
    roomsCleared: 0,
    actionsThisRoom: 0,
    status: "playing",
    log: ["You descend into the dungeon. Four cards wait in the dark."],
    lastAction: null
  };
}

// Whether the equipped weapon may fight this monster under the weapon's binding.
export function canUseWeapon(game, card) {
  if (!game.weapon || !isMonster(card)) return false;
  if (game.weaponLastKill === null) return true;
  return game.rules?.weaponCeiling === "lte" ? card.rank <= game.weaponLastKill : card.rank < game.weaponLastKill;
}

// Fleeing is only possible before touching a full room, never twice in a row, and only when there is a
// dungeon to flee into: with an empty dungeon the same four cards would simply come back.
export function canFlee(game) {
  return game.status === "playing" && !game.fledLastRoom && game.room.length === 4
    && game.actionsThisRoom === 0 && game.deck.length > 0;
}

// How many more cards must be resolved before the room ends. In the final room (dungeon empty) that is
// every card left, since the game is only won once all 44 cards are dealt with.
export function cardsToResolve(game) {
  if (game.status !== "playing") return 0;
  if (game.deck.length === 0) return game.room.length;
  return Math.max(0, 3 - game.actionsThisRoom);
}

// The printed scoring. A win scores the health left, plus the potion's value if the last card was a
// potion and health is full (best possible: 30). A loss scores the (non-positive) health minus every
// monster still in the room or the dungeon.
export function scoreGame(game) {
  const life = game.lifeAtEnd ?? game.health;
  if (game.status === "lost") {
    const left = [...game.room, ...game.deck].filter(isMonster).reduce((sum, c) => sum + c.rank, 0);
    return Math.min(0, life) - left;
  }
  if (game.status !== "won") return null;
  const last = game.lastAction && game.discard.find((c) => c.id === game.lastAction.cardId);
  return life + (last && isPotion(last) && life === game.maxHealth ? last.rank : 0);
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
    const useWeapon = mode === "weapon" && canUseWeapon(state, card);
    const damage = useWeapon ? Math.max(0, card.rank - state.weapon.rank) : card.rank;
    state.health -= damage;
    if (useWeapon) {
      state.weaponLastKill = card.rank;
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
    note(state, healed > 0 ? `You drink the ${cardName(card)} and recover ${healed} HP.` : "The potion has no effect.");
    state.discard.push(card);
  } else if (isWeapon(card)) {
    if (state.weapon) state.discard.push(state.weapon);
    state.weapon = card;
    state.weaponLastKill = null;
    note(state, `You equip the ${cardName(card)}. Your previous weapon is abandoned.`);
  }

  if (state.health <= 0) {
    state.lifeAtEnd = state.health;
    state.health = 0;
    state.status = "lost";
    note(state, "Your light goes out. The dungeon claims another soul.");
    return state;
  }

  if (state.room.length === 0) {
    state.roomsCleared += 1;
    state.lifeAtEnd = state.health;
    state.status = "won";
    note(state, "The dungeon is silent. You made it out alive.");
  } else if (state.actionsThisRoom === 3 && state.room.length === 1) finishRoom(state);
  return state;
}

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

export function remainingCards(game) {
  return game.deck.length + game.room.length;
}
