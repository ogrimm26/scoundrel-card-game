import { createGame, resolveCard, fleeRoom, cardName, rankLabel, isMonster, isPotion, isWeapon } from "./game.js";
import "./style.css";
import { fightClips } from "./grunt.js";
import { gruntFrame, gruntArt, playGruntFight } from "./grunt-view.js";
import { potionCardArt } from "./potion-view.js";
import { skeletonArt, tierClips } from "./skeleton.js";
import { tierArt, playTierFight } from "./skeleton-view.js";
import { gothicIndex } from "./gothic.js";
import "./skeleton.css";
import { icon, topbarMarkup, hudMarkup, fightModalMarkup, cardModalMarkup, rulesModalMarkup, confirmRestartMarkup, endModalMarkup } from "./hud.js";
import { canStrike } from "./arms.js";
import { seatCards, emptySeat } from "./seats.js";
import { updateScene } from "./scene-view.js";
import "./ui.css";

let game = createGame();
let selected = null;
let showRules = false;
let confirmRestart = false;
let seats = [];
let suppressCardClick = false;
const app = document.querySelector("#app");

function cardArt(card) {
  if (isMonster(card)) {
    const wraith = card.suit === "♠";
    return `<svg class="card-art pixel-art" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="5" y="1" width="2" height="2" fill="#d7a45f"/><rect x="9" y="1" width="2" height="2" fill="#d7a45f"/>
      <rect x="3" y="3" width="10" height="2" fill="#46332d"/><rect x="2" y="5" width="12" height="6" fill="${wraith?"#697b75":"#9a5540"}"/>
      <rect x="4" y="4" width="8" height="7" fill="${wraith?"#91a59a":"#c1784e"}"/>
      <rect x="4" y="6" width="2" height="2" fill="#f5d27a"/><rect x="10" y="6" width="2" height="2" fill="#f5d27a"/>
      <rect x="6" y="9" width="4" height="1" fill="#302321"/><rect x="5" y="11" width="6" height="2" fill="#46332d"/>
      <rect x="1" y="8" width="2" height="4" fill="#46332d"/><rect x="13" y="8" width="2" height="4" fill="#46332d"/>
      <rect x="3" y="13" width="10" height="2" fill="#292a25"/>
    </svg>`;
  }
  if (isPotion(card)) return potionCardArt(card);
  return `<span class="card-art plain-weapon">${icon("sword")}</span>`;
}

function cardMarkup(card, index) {
  const monster = isMonster(card);
  const type = monster ? "MONSTER" : isPotion(card) ? "POTION" : "WEAPON";
  const tone = card.suit === "♥" || card.suit === "♦" ? "red" : "black";
  const disabled = game.status !== "playing" || selected !== null;
  const gesture = monster ? "Swipe right: strike · left: brace" : isPotion(card) ? "Swipe up: drink" : "Swipe up: equip";
  const skeleton = skeletonArt(card);
  const cornerTop = `<span class="corner">${gothicIndex(rankLabel(card.rank), card.suit)}</span>`;
  const cornerBottom = `<span class="corner bottom">${gothicIndex(rankLabel(card.rank), card.suit)}</span>`;
  const open = `<button class="playing-card ${tone} ${monster ? "monster" : isPotion(card) ? "potion" : "weapon"}${skeleton ? " skeleton-card" : ""} ${selected === card.id ? "selected" : ""}" data-card="${card.id}" style="--i:${index}" ${disabled ? "disabled" : ""} aria-label="${cardName(card)}, ${type.toLowerCase()}. ${gesture}">`;
  if (skeleton) {
    // Skeleton monsters: the pixel card frame, the animated skeleton centred, gothic indexes.
    const art = skeleton.kind === "grunt" ? gruntArt(skeleton.weapon) : tierArt(skeleton.rank);
    return `${open}${gruntFrame()}
    ${cornerTop}
    <span class="card-center">${art}</span>
    ${cornerBottom}
  </button>`;
  }
  return `${open}
    ${cornerTop}
    ${cardArt(card)}
    <span class="card-title">${monster ? card.suit === "♠" ? "DREAD KNIGHT" : "CAVE FIEND" : isPotion(card) ? "HEALING DRAUGHT" : "STEEL RELIC"}</span>
    <span class="card-value">${card.rank} <small>${type}</small></span>
    ${cornerBottom}
  </button>`;
}

function render() {
  const canFlee = game.room.length === 4 && !game.fledLastRoom && game.status === "playing";
  seats = seatCards(seats, game.room);
  app.innerHTML = `
    ${topbarMarkup(game)}
    <main class="game-shell">
      <section class="room-table" aria-label="Room ${game.roomsCleared + 1}">
        <div class="room-cards">${seats.map((card, i) => card ? cardMarkup(card, i) : emptySeat).join("")}</div>
      </section>
      ${hudMarkup(game, canFlee)}
    </main>
    ${selected ? actionModal() : ""}
    ${showRules ? rulesModalMarkup(game) : ""}
    ${confirmRestart ? confirmRestartMarkup() : ""}
    ${game.status !== "playing" ? endModalMarkup(game) : ""}
  `;
  bind();
  openDialog();
  updateScene(game);
}

// While a dialog is open, the game behind it can't be reached and the first choice has the focus. A second tap
// of a double tap must not land on the dialog that the first one opened, so it ignores taps at first.
let dialogOpen = false;
let dialogOpenedAt = 0;
function openDialog() {
  const dialog = app.querySelector("[role=dialog]");
  if (dialog && !dialogOpen) dialogOpenedAt = performance.now();
  dialogOpen = Boolean(dialog);
  if (!dialog) return;
  app.querySelectorAll(".topbar, .game-shell").forEach(el => { el.inert = true; });
  dialog.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
}
app.addEventListener("click", e => {
  if (e.detail > 0 && e.target.closest(".overlay") && performance.now() - dialogOpenedAt < 250) e.stopPropagation();
}, true);
document.addEventListener("keydown", e => {
  if (e.key === "Escape") document.querySelector("#cancel-action, #close-rules, #keep-playing")?.click();
});

function actionModal() {
  const card = game.room.find(c=>c.id===selected);
  if (!card) return "";
  if (isMonster(card)) return fightModalMarkup(game, card);
  return cardModalMarkup(game, card, isPotion(card));
}

// Resolve a monster. The game state moves on at once; the skeleton's attack and death then play on a
// copy of its card that ignores the pointer, so input is never blocked (see grunt-view.js).
function fightMonster(cardId, mode) {
  const card = game.room.find(c => c.id === cardId);
  if (!card) return;
  const cardEl = document.querySelector(`[data-card="${cardId}"]`);
  const canWeapon = game.weapon && (game.weaponLastKill === null || card.rank < game.weaponLastKill);
  const used = mode === "weapon" && canWeapon ? "weapon" : "bare";
  const before = game;
  game = resolveCard(game, cardId, used);
  selected = null;
  const art = skeletonArt(card);
  if (art?.kind === "grunt") playGruntFight(cardEl, art.weapon, fightClips(before, game, card));
  else if (art?.kind === "tier") playTierFight(cardEl, tierClips(before, game, card));
  render();
  showImpact(used === "weapon" ? "slash" : "block", used === "weapon" ? "STRIKE!" : "BRACE!");
}

function resolveGesture(cardId, direction) {
  const card = game.room.find(c => c.id === cardId);
  if (!card) return;
  if (isMonster(card)) {
    // A strike the weapon can't make opens the choices instead of quietly becoming a barehanded fight.
    if (direction === "right" && !canStrike(game, card)) { selected = cardId; render(); return; }
    return fightMonster(cardId, direction === "right" ? "weapon" : "bare");
  }
  game = resolveCard(game, cardId);
  selected = null;
  render();
  showImpact(isPotion(card) ? "heal" : "equip", isPotion(card) ? "RESTORED" : "EQUIPPED");
}

function showImpact(kind, label) {
  const layer = document.createElement("div");
  layer.className = `impact impact-${kind}`;
  layer.innerHTML = `<span>${kind === "slash" ? "⚔" : kind === "block" ? "⬡" : kind === "heal" ? "✦" : "✧"}</span><b>${label}</b>`;
  document.querySelector(".room-table")?.append(layer);
  setTimeout(() => layer.remove(), 850);
}

function newRun() {
  game = createGame();
  selected = null;
  confirmRestart = false;
  seats = [];
  render();
}

function bind() {
  document.querySelectorAll("[data-card]").forEach(el => {
    el.addEventListener("click", () => { if (suppressCardClick) { suppressCardClick = false; return; } selected = el.dataset.card; render(); });
    let startX = 0, startY = 0;
    el.addEventListener("pointerdown", e => { suppressCardClick = false; startX = e.clientX; startY = e.clientY; el.dataset.dragging = "1"; });
    el.addEventListener("pointerup", e => {
      if (el.dataset.dragging !== "1") return;
      delete el.dataset.dragging;
      const dx = e.clientX - startX, dy = e.clientY - startY;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 48) return;
      e.preventDefault();
      suppressCardClick = true;
      setTimeout(() => { suppressCardClick = false; }, 350);
      const card = game.room.find(c => c.id === el.dataset.card);
      if (!card) return;
      if (isMonster(card)) resolveGesture(card.id, dx > 0 ? "right" : "left");
      else if (dy < 0) resolveGesture(card.id, "up");
      else { selected = card.id; render(); }
    });
    el.addEventListener("pointercancel", () => delete el.dataset.dragging);
  });
  document.querySelectorAll("[data-mode]").forEach(el => el.addEventListener("click", () => fightMonster(selected, el.dataset.mode)));
  document.getElementById("confirm-card")?.addEventListener("click", () => {
    const card = game.room.find(c => c.id === selected);
    game = resolveCard(game, selected); selected = null; render();
    showImpact(card && isPotion(card) ? "heal" : "equip", card && isPotion(card) ? "RESTORED" : "EQUIPPED");
  });
  document.querySelectorAll("#cancel-action").forEach(el => el.addEventListener("click", () => { selected = null; render(); }));
  document.getElementById("flee-btn")?.addEventListener("click", () => { game = fleeRoom(game); render(); });
  document.getElementById("restart-btn")?.addEventListener("click", () => { if (game.status === "playing" && game.roomsCleared === 0 && game.actionsThisRoom === 0 && !game.fledLastRoom) return newRun(); confirmRestart = true; render(); });
  document.getElementById("confirm-restart")?.addEventListener("click", newRun);
  document.getElementById("keep-playing")?.addEventListener("click", () => { confirmRestart = false; render(); });
  document.getElementById("play-again")?.addEventListener("click", newRun);
  document.getElementById("rules-btn")?.addEventListener("click", () => { showRules = true; render(); });
  document.getElementById("close-rules")?.addEventListener("click", () => { showRules = false; render(); });
  document.getElementById("action-overlay")?.addEventListener("click", e => { if (e.target.id === "action-overlay") { selected = null; render(); } });
  document.getElementById("confirm-overlay")?.addEventListener("click", e => { if (e.target.id === "confirm-overlay") { confirmRestart = false; render(); } });
  document.getElementById("rules-overlay")?.addEventListener("click", e => { if (e.target.id === "rules-overlay") { showRules = false; render(); } });
}

render();
