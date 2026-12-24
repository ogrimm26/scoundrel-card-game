// The four places a room's cards lie in. A card keeps its place until it is resolved, so nothing moves
// under the player's finger, and the card left at the end of a room stays put while new ones join it.
export const SEATS = 4;

// seats: the last render's array of cards or nulls. Returns the array for the cards now in the room.
export function seatCards(seats, room) {
  const inRoom = new Map(room.map((card) => [card.id, card]));
  const next = Array.from({ length: SEATS }, (_, i) => {
    const card = seats[i] && inRoom.get(seats[i].id);
    if (card) inRoom.delete(card.id);
    return card ?? null;
  });
  const waiting = [...inRoom.values()];
  return next.map((card) => card ?? waiting.shift() ?? null);
}

// How wide a card looks half turned away, in CSS px: about six tenths, but always an odd number of 2px art pixels like the
// card itself, so its emblem keeps a middle and it stands on the same grid.
export const leanWidth = (width) => Math.round((width * 0.62 - 2) / 4) * 4 + 2;

export const emptySeat = '<span class="seat" aria-hidden="true"></span>';
