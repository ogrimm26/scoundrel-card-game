// The pixel-art UI kit: top bar, HUD (health, weapon socket, counters), buttons and modals.
// Pure markup builders over a game state, so main.js only decides when to show each piece.
// Sprites are in src/assets/ui (made by scoundrel-ui-kit/tools/ui_kit.py), drawn at whole-pixel
// scales set by --u in ui.css (imported last in main.js, so it overrides style.css). Numbers use the gothic pixel numerals from gothic.js.
import { cardName, rankLabel, remainingCards } from "./game.js";
import { gothicIndex, gothicText } from "./gothic.js";

// Icons in src/assets/ui/icons_16.png, left to right.
export const ICONS = ["book", "restart", "flee", "sword", "shield", "potion", "diamond", "cards", "chain", "skull", "close"];
export const icon = (name, extra = "") => {
  const i = ICONS.indexOf(name);
  if (i < 0) throw new Error(`No UI icon "${name}"`);
  return `<i class="px-icon ${extra}" style="--ix:${i}" aria-hidden="true"></i>`;
};

export const LOW_HEALTH = 5;
const PIPS = 20;

// Health changes since the last HUD render, so lost pips flash and drain and gained pips fill in.
// Only the render right after a change carries the animation classes.
let shownHealth = null;
export function resetHud() { shownHealth = null; }

export function healthMarkup(game) {
  const hp = Math.max(0, Math.min(game.health, PIPS));
  const before = shownHealth === null ? hp : shownHealth;
  shownHealth = hp;
  const pips = Array.from({ length: PIPS }, (_, i) => {
    let cls = i < hp ? "full" : "";
    let delay = 0;
    if (i >= hp && i < before) { cls = "lost"; delay = (before - 1 - i) * 30; }    // drains right to left
    if (i < hp && i >= before) { cls = "full gained"; delay = (i - before) * 40; }  // fills left to right
    return `<i class="pip ${cls}"${delay ? ` style="--d:${delay}ms"` : ""}></i>`;
  }).join("");
  const state = game.status === "lost" || hp === 0 ? " dead" : hp <= LOW_HEALTH ? " low" : "";
  return `<div class="hp${state}${hp < before ? " hurt" : ""}" data-fx-health role="meter" aria-label="Health" aria-valuemin="0" aria-valuemax="${game.maxHealth}" aria-valuenow="${hp}" aria-valuetext="${hp} of ${game.maxHealth}">
    <i class="hp-heart" aria-hidden="true"></i><span class="hp-pips" aria-hidden="true">${pips}</span><span class="hp-num" aria-hidden="true">${gothicText(`${hp}/${game.maxHealth}`)}</span>
  </div>`;
}

export function weaponMarkup(game) {
  const w = game.weapon;
  if (!w) {
    return `<div class="hud-cell hud-weapon"><span class="socket empty" data-fx-weapon aria-hidden="true">${icon("sword", "ghost")}</span>
      <span class="hud-text"><span class="hud-label">WEAPON</span><b>Bare hands</b></span></div>`;
  }
  const bound = game.weaponLastKill !== null;
  return `<div class="hud-cell hud-weapon"><span class="socket" data-fx-weapon role="img" aria-label="Equipped weapon ${cardName(w)}"><span class="mini-card">${gothicIndex(rankLabel(w.rank), w.suit)}</span></span>
    <span class="hud-text"><span class="hud-label">WEAPON</span><b>Power ${gothicText(String(w.rank))}</b>
    <span class="binding${bound ? "" : " fresh"}">${bound ? `${icon("chain")}<span>only below</span>${gothicText(String(game.weaponLastKill))}` : "<span>fresh blade · fights anything</span>"}</span></span></div>`;
}

export function counterMarkup(game) {
  return `<div class="hud-cell hud-deck" role="img" aria-label="${remainingCards(game)} cards left in the dungeon">${icon("cards")}
    <span class="hud-text"><span class="hud-label">CARDS LEFT</span><b>${gothicText(String(remainingCards(game)))}</b></span></div>`;
}

export function hudMarkup(game) {
  return `<section class="hud panel" aria-label="Your adventurer">
    ${healthMarkup(game)}
    <div class="hud-row">${weaponMarkup(game)}${counterMarkup(game)}</div>
  </section>`;
}

export function topbarMarkup() {
  return `<header class="topbar px-topbar">
    <a class="wordmark" href="#" aria-label="Scoundrel"><i class="wordmark-art" aria-hidden="true"></i><small>A DUNGEON IN 44 CARDS</small></a>
    <div class="top-actions">
      <button class="px-btn icon-only" id="rules-btn" aria-label="How to play" title="How to play">${icon("book")}</button>
      <button class="px-btn icon-only" id="restart-btn" aria-label="New run" title="New run">${icon("restart")}</button>
    </div>
  </header>`;
}

// Room heading: the room number and a slot for each card still on the table.
export function roomHeadingMarkup(game) {
  const slots = Array.from({ length: 4 }, (_, i) => `<i class="slot${i < game.room.length ? " filled" : ""}"></i>`).join("");
  return `<div class="room-heading px-room-heading">
    <div><span class="eyebrow">CURRENT ENCOUNTER</span><h2>Room ${gothicText(String(game.roomsCleared + 1))}</h2></div>
    <div class="room-slots" role="img" aria-label="${game.room.length} of 4 cards in the room">${slots}</div>
  </div>`;
}

export function fleeButton(game, disabled) {
  return `<button id="flee-btn" class="px-btn" ${disabled ? "disabled" : ""}>${icon("flee")}<span>Flee room</span></button>`;
}

const modal = (id, body, { close = null, cls = "" } = {}) =>
  `<div class="overlay px-overlay" id="${id}"><div class="modal px-modal ${cls}" role="dialog" aria-modal="true">${close ? `<button class="px-btn icon-only modal-close" id="${close}" aria-label="Close">${icon("close")}</button>` : ""}${body}</div></div>`;

const choice = (attrs, iconName, title, sub, damage = null, primary = false) =>
  `<button class="px-btn choice${primary ? " primary" : ""}" ${attrs}>${icon(iconName)}<span class="choice-text"><b>${title}</b><small>${sub}</small></span>${damage === null ? "" : `<span class="dmg" aria-label="${damage} damage">${gothicText(String(damage))}</span>`}</button>`;

export function fightModalMarkup(game, card, canWeapon) {
  const damage = canWeapon ? Math.max(0, card.rank - game.weapon.rank) : card.rank;
  return modal("action-overlay", `<span class="eyebrow">A MONSTER APPROACHES</span><h2>How will you fight?</h2>
    <p class="modal-copy">The ${cardName(card)} has ${card.rank} strength. The number on each choice is the damage you take.</p>
    <div class="choice-list">
      ${canWeapon ? choice('data-mode="weapon"', "sword", "Strike with your weapon", `${cardName(game.weapon)} · ${game.weapon.rank} power`, damage, true) : ""}
      ${choice('data-mode="bare"', "shield", "Brace barehanded", canWeapon ? "Keeps your weapon's binding" : "No weapon can fight it", card.rank)}
    </div>`, { close: "cancel-action" });
}

export function cardModalMarkup(game, card, potion) {
  const copy = potion
    ? game.potionsUsed ? "You already drank a potion this room. This one will have no effect." : `Recover up to ${card.rank} health.`
    : `This ${card.rank}-power weapon replaces the one you hold.`;
  return modal("action-overlay", `<span class="eyebrow">${potion ? "A MOMENT OF RESPITE" : "A NEW WEAPON"}</span><h2>${potion ? "Drink this potion?" : "Equip this weapon?"}</h2>
    <p class="modal-copy">${copy}</p>
    <div class="choice-list">
      ${choice('id="confirm-card"', potion ? "potion" : "diamond", potion ? "Drink potion" : "Equip weapon", "Resolve this card", null, true)}
      <button class="px-btn ghost" id="cancel-action"><span>Not yet</span></button>
    </div>`, { close: "cancel-action" });
}

export function rulesModalMarkup() {
  return modal("rules-overlay", `<span class="eyebrow">THE SURVIVOR'S HANDBOOK</span><h2>Rules of the dungeon</h2><div class="rules-content">
    <p><b>THE ROOM</b> Four cards are dealt. Resolve any three in any order; the fourth joins the next room.</p>
    <p><b>MONSTERS ${icon("skull", "inline")}</b> Spades and clubs. Fight barehanded and take their full value in damage, or use a weapon if its binding allows it.</p>
    <p><b>WEAPONS ${icon("diamond", "inline")}</b> Diamonds. A weapon reduces damage by its value. After it kills a monster, it can only fight monsters of strictly lower value. A new weapon resets the binding.</p>
    <p><b>POTIONS ${icon("potion", "inline")}</b> Hearts. Heal by their value, up to 20. Only the first potion in each room works.</p>
    <p><b>FLEE ${icon("flee", "inline")}</b> Send all four cards to the bottom of the dungeon. You cannot flee two rooms in a row.</p>
    <p><b>VICTORY</b> Clear the entire dungeon without losing all your health.</p></div>`, { close: "close-rules", cls: "rules-modal" });
}

export function confirmRestartMarkup() {
  return modal("confirm-overlay", `<span class="eyebrow">ABANDON THE DESCENT</span><h2>Start a new run?</h2>
    <p class="modal-copy">Your current run will be lost.</p>
    <div class="choice-list two">
      <button class="px-btn ghost" id="keep-playing"><span>Keep playing</span></button>
      <button class="px-btn primary" id="confirm-restart">${icon("restart")}<span>New run</span></button>
    </div>`, { close: "keep-playing" });
}

export function endModalMarkup(game) {
  const won = game.status === "won";
  const stat = (label, value) => `<div class="end-stat"><b>${gothicText(String(value))}</b><span>${label}</span></div>`;
  return modal("end-overlay", `<span class="end-emblem">${icon(won ? "flee" : "skull")}</span>
    <span class="eyebrow">${won ? "DUNGEON CLEARED" : "THE END OF THE DESCENT"}</span>
    <h2>${won ? "You made it out." : "The dungeon wins."}</h2>
    <p class="modal-copy">${won ? "Against all odds, you survived all 44 cards." : "Your adventure ends here. Every run teaches you something."}</p>
    <div class="end-stats">${stat("HEALTH", game.health)}${stat("ROOMS", game.roomsCleared)}${stat("CARDS LEFT", remainingCards(game))}</div>
    <button class="px-btn primary wide" id="play-again">${icon("restart")}<span>Play again</span></button>`, { cls: `end-modal ${won ? "won" : "lost"}` });
}
