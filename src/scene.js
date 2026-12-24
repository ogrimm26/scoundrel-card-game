import { isMonster } from "./game.js";
import { SCENES, SCENE_W, SCENE_H, SCENE_TALL_W, SCENE_TALL_H } from "./scene-data.js";

// The dungeon behind the cards. The run descends through five scenes as monsters are fought, and the
// final cards always play in the Tyrant's Throne. This module is pure; scene-view.js draws it.

export const FIGHTS_PER_SCENE = 4;   // decisions.md: a stage transition after every four fights
export { SCENES };

export const fightsFought = (game) => game.discard.filter(isMonster).length;

// Which scene a game state shows. shown is the scene on screen, if any: it holds until the room is over,
// so the dungeon only moves on when new cards are dealt.
export function sceneIndex(game, shown = null) {
  const last = SCENES.length - 1;
  if (shown !== null && (game.actionsThisRoom > 0 || game.status !== "playing")) return shown;
  if (game.deck.length === 0) return last;
  return Math.min(last, Math.floor(fightsFought(game) / FIGHTS_PER_SCENE));
}

// Phones held upright get the tall version of each scene, so its subject is not cropped away.
export function sceneFormat(width, height) {
  return height > width ? { tall: true, w: SCENE_TALL_W, h: SCENE_TALL_H } : { tall: false, w: SCENE_W, h: SCENE_H };
}

// Whole-number scale that covers the window, so every scene pixel stays square and crisp.
export function coverScale(width, height) {
  const { w, h } = sceneFormat(width, height);
  return Math.max(1, Math.ceil(Math.max(width / w, height / h)));
}
