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

export const emptySeat = '<span class="seat" aria-hidden="true"></span>';
