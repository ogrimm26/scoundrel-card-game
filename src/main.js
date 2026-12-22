import { createGame, resolveCard, fleeRoom, cardName, rankLabel, isMonster, isPotion, isWeapon, remainingCards } from "./game.js";
import "./style.css";
import { fightClips } from "./grunt.js";
import { gruntFrame, gruntArt, playGruntFight } from "./grunt-view.js";
import { skeletonArt, tierClips } from "./skeleton.js";
import { tierArt, playTierFight } from "./skeleton-view.js";
import { gothicIndex, gothicText } from "./gothic.js";
import "./skeleton.css";
import "./ui.css";
import { topbarMarkup, hudMarkup, roomHeadingMarkup, fleeButton, fightModalMarkup, cardModalMarkup, rulesModalMarkup, confirmRestartMarkup, endModalMarkup, resetHud } from "./hud.js";

let game = createGame();
let selected = null;
let showRules = false;
let confirmRestart = false;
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
  if (isPotion(card)) return `<svg class="card-art pixel-art" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="6" y="1" width="4" height="2" fill="#d9c49a"/><rect x="5" y="3" width="6" height="2" fill="#896044"/>
    <rect x="4" y="5" width="8" height="8" fill="#9c4d54"/><rect x="5" y="6" width="6" height="6" fill="#d36b68"/>
    <rect x="6" y="7" width="2" height="2" fill="#f4d59a"/><rect x="8" y="9" width="2" height="2" fill="#f4d59a"/>
    <rect x="3" y="8" width="1" height="3" fill="#f1c77d"/><rect x="12" y="6" width="1" height="3" fill="#f1c77d"/>
    <rect x="5" y="13" width="6" height="1" fill="#6e3940"/>
  </svg>`;
  return `<svg class="card-art pixel-art" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="7" y="1" width="2" height="10" fill="#dce4dc"/><rect x="6" y="3" width="4" height="6" fill="#f1e8c9"/>
    <rect x="3" y="10" width="10" height="2" fill="#9b7044"/><rect x="7" y="12" width="2" height="3" fill="#9b7044"/>
    <rect x="5" y="11" width="6" height="1" fill="#e1c18a"/><rect x="6" y="2" width="4" height="1" fill="#fff7dc"/>
  </svg>`;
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
  const roomFull = game.room.length === 4;
  app.innerHTML = `
    <div class="ambient"></div>
    ${topbarMarkup()}
    <main class="game-shell">
      ${hudMarkup(game)}
      <section class="room-section">
        ${roomHeadingMarkup(game)}
        <div class="room-table">
          <div class="room-cards">${game.room.map(cardMarkup).join("") || '<div class="empty-room">The corridor stretches into darkness…</div>'}</div>
          <div class="table-caption"><span>CHOOSE YOUR FATE</span><span>${game.room.length > 1 ? `${game.room.length-1} MORE TO RESOLVE` : "ROOM COMPLETE"}</span></div>
        </div>
        <div class="room-controls"><span class="hint">${game.deck.length === 0 ? "Final descent: clear every remaining threat." : game.fledLastRoom ? "You cannot flee two rooms in a row." : "Swipe monsters right to strike or left to brace. Swipe potions and weapons up."}</span>${fleeButton(game, !roomFull || game.fledLastRoom || game.status !== "playing")}</div>
      </section>
      <section class="lower-grid">
        <div class="log-panel panel"><div class="panel-heading"><span class="eyebrow">FIELD NOTES</span><span class="log-count">${game.roomsCleared} ROOMS CLEARED</span></div><div class="log-list">${game.log.slice(0,4).map((line,i)=>`<p class="${i===0?"latest":""}">${line}</p>`).join("")}</div></div>
      </section>
      <footer><span>SCOUNDREL <i>·</i> A solo card adventure</span><span>NO LUCK WITHOUT RISK</span></footer>
    </main>
    ${selected ? actionModal() : ""}
    ${showRules ? rulesModalMarkup() : ""}
    ${confirmRestart ? confirmRestartMarkup() : ""}
    ${game.status !== "playing" ? endModalMarkup(game) : ""}
  `;
  bind();
}

function actionModal() {
  const card = game.room.find(c=>c.id===selected);
  if (!card) return "";
  if (isMonster(card)) {
    const canWeapon = game.weapon && (game.weaponLastKill === null || card.rank < game.weaponLastKill);
    return fightModalMarkup(game, card, canWeapon);
  }
  return cardModalMarkup(game, card, isPotion(card));
}

function newRun() {
  game = createGame(); selected = null; confirmRestart = false; resetHud(); render();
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
  if (isMonster(card)) return fightMonster(cardId, direction === "right" ? "weapon" : "bare");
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

function bind() {
  document.querySelectorAll("[data-card]").forEach(el => {
    el.addEventListener("click", () => { if (suppressCardClick) { suppressCardClick = false; return; } selected = el.dataset.card; render(); });
    let startX = 0, startY = 0;
    el.addEventListener("pointerdown", e => { startX = e.clientX; startY = e.clientY; el.dataset.dragging = "1"; });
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
  document.getElementById("restart-btn")?.addEventListener("click", () => { confirmRestart = true; render(); });
  document.getElementById("confirm-restart")?.addEventListener("click", newRun);
  document.getElementById("keep-playing")?.addEventListener("click", () => { confirmRestart = false; render(); });
  document.getElementById("confirm-overlay")?.addEventListener("click", e => { if (e.target.id === "confirm-overlay") { confirmRestart = false; render(); } });
  document.getElementById("play-again")?.addEventListener("click", newRun);
  document.getElementById("rules-btn")?.addEventListener("click", () => { showRules = true; render(); });
  document.getElementById("close-rules")?.addEventListener("click", () => { showRules = false; render(); });
  document.getElementById("rules-overlay")?.addEventListener("click", e => { if (e.target.id === "rules-overlay") { showRules = false; render(); } });
}

render();
