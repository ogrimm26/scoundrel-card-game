import { SCENES, SCENE_W, SCENE_H } from "./scene-data.js";

// The dungeon behind the cards. The run descends through five scenes as rooms are cleared, and the
// final cards always play in the Tyrant's Throne. This module is pure; scene-view.js draws it.

export const ROOMS_PER_SCENE = 3;
export { SCENES };

// Which scene a game state shows. Fleeing doesn't clear a room, so it never moves the scene on.
export function sceneIndex(game) {
  const last = SCENES.length - 1;
  if (game.deck.length === 0) return last;
  return Math.min(last, Math.floor(game.roomsCleared / ROOMS_PER_SCENE));
}

// Whole-number scale that covers the window, so every scene pixel stays square and crisp.
export const coverScale = (width, height) => Math.max(1, Math.ceil(Math.max(width / SCENE_W, height / SCENE_H)));
