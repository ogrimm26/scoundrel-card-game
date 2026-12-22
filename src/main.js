import { createGame, resolveCard, fleeRoom, cardName, rankLabel, isMonster, isPotion, isWeapon, remainingCards, canUseWeapon, canFlee, cardsToResolve, scoreGame } from "./game.js";
import { swipeIntent } from "./gesture.js";
import "./style.css";
import { fightClips } from "./grunt.js";
import { gruntFrame, gruntArt, playGruntFight } from "./grunt-view.js";
import { skeletonArt, tierClips } from "./skeleton.js";
import { tierArt, playTierFight } from "./skeleton-view.js";
import { gothicIndex, gothicText } from "./gothic.js";
import "./skeleton.css";

let game = createGame();
let selected = null;
let showRules = false;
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
  const hpPct = game.health / game.maxHealth * 100;
  app.innerHTML = `
    <div class="ambient"></div>
    <header class="topbar">
      <a class="brand" href="#" aria-label="Scoundrel home"><span class="brand-mark">S</span><span>SCOUNDREL<small>A DUNGEON IN 44 CARDS</small></span></a>
      <div class="top-actions"><button class="text-button" id="rules-btn">HOW TO PLAY</button><button class="icon-button" id="restart-btn" aria-label="Restart game" title="New run">↻</button></div>
    </header>
    <main class="game-shell">
      <section class="intro"><div class="eyebrow"><span></span> THE DESCENT BEGINS</div><h1>Fortune favours<br><em>the reckless.</em></h1><p>One deck. Forty-four cards. One way out.</p></section>
      <section class="status-row">
        <div class="stat health-stat"><div class="stat-head"><span>VITALITY</span><b class="gothic-health" role="img" aria-label="${game.health} of 20 health">${gothicText(`${game.health}/20`)}</b></div><div class="health-track"><i style="width:${hpPct}%"></i></div></div>
        <div class="stat"><span>YOUR BLADE</span><b>${game.weapon ? `${cardName(game.weapon)} <small>· ${game.weapon.rank} power${game.weaponLastKill === null ? "" : ` · bound below ${game.weaponLastKill}`}</small>` : '<small class="muted">Unarmed</small>'}</b></div>
        <div class="stat"><span>DUNGEON</span><b>${remainingCards(game)} <small>cards left</small></b></div>
      </section>
      <section class="room-section">
        <div class="room-heading"><div><span class="eyebrow">CURRENT ENCOUNTER</span><h2>The room <span>${game.room.length}/4</span></h2></div><div class="room-progress"><i style="width:${(4-game.room.length)/4*100}%"></i></div></div>
        <div class="room-table">
          <div class="room-cards">${game.room.map(cardMarkup).join("") || '<div class="empty-room">The corridor stretches into darkness…</div>'}</div>
          <div class="table-caption"><span>CHOOSE YOUR FATE</span><span>${cardsToResolve(game) > 0 ? `${cardsToResolve(game)} MORE TO RESOLVE` : "ROOM COMPLETE"}</span></div>
        </div>
        <div class="room-controls"><span class="hint">${game.deck.length === 0 ? "Final descent: clear every remaining threat." : game.fledLastRoom ? "You cannot flee two rooms in succession." : "Swipe monsters right to strike or left to brace. Swipe potions and weapons up."}</span><button id="flee-btn" class="flee-button" ${canFlee(game) ? "" : "disabled"}>↗ &nbsp; FLEE THIS ROOM</button></div>
      </section>
      <section class="lower-grid">
        <div class="action-panel">
          <div class="panel-heading"><span class="eyebrow">YOUR ADVENTURER</span><span class="live-dot">IN THE DUNGEON</span></div>
          <div class="adventurer-row">
            <div class="weapon-slot">${game.weapon ? `<div class="mini-card ${game.weapon.suit === "♦" ? "red" : ""}" role="img" aria-label="${cardName(game.weapon)}">${gothicIndex(rankLabel(game.weapon.rank), game.weapon.suit)}</div>` : '<div class="weapon-empty">—</div>'}</div>
            <div><strong>${game.weapon ? "Armed and dangerous" : "No weapon equipped"}</strong><p>${game.weapon ? game.weaponLastKill === null ? "Your blade is fresh. It can take on any monster." : `Last kill: ${game.weaponLastKill}. Only weaker monsters can be fought with it.` : "A weapon might be hiding in the next room."}</p></div>
          </div>
          <div class="rule-note"><span>✦</span> A weapon can only fight monsters weaker than its last kill.</div>
        </div>
        <div class="log-panel"><div class="panel-heading"><span class="eyebrow">FIELD NOTES</span><span class="log-count">${game.roomsCleared} ROOMS CLEARED</span></div><div class="log-list">${game.log.slice(0,4).map((line,i)=>`<p class="${i===0?"latest":""}">${line}</p>`).join("")}</div></div>
      </section>
      <footer><span>SCoundrel <i>·</i> A solo card adventure</span><span>NO LUCK WITHOUT RISK</span></footer>
    </main>
    ${selected ? actionModal() : ""}
    ${showRules ? rulesModal() : ""}
    ${game.status !== "playing" ? endModal() : ""}
  `;
  bind();
}

function actionModal() {
  const card = game.room.find(c=>c.id===selected);
  if (!card) return "";
  if (isMonster(card)) {
    const canWeapon = canUseWeapon(game, card);
    const damage = canWeapon ? Math.max(0,card.rank-game.weapon.rank) : card.rank;
    return `<div class="overlay" id="action-overlay"><div class="modal"><button class="modal-close" id="cancel-action">×</button><span class="eyebrow">A MONSTER APPROACHES</span><h2>How will you fight?</h2><p class="modal-copy">The ${cardName(card)} has ${card.rank} strength.</p><div class="choice-list">${canWeapon ? `<button class="choice" data-mode="weapon"><span class="choice-icon">⚔</span><span><b>Strike with your weapon</b><small>${damage} damage · ${cardName(game.weapon)} (${game.weapon.rank} power)</small></span><strong>→</strong></button>` : ""}<button class="choice" data-mode="bare"><span class="choice-icon">✦</span><span><b>Fight barehanded</b><small>${card.rank} damage · ${canWeapon ? "Preserve your weapon's binding" : "No usable weapon"}</small></span><strong>→</strong></button></div></div></div>`;
  }
  return `<div class="overlay" id="action-overlay"><div class="modal"><span class="eyebrow">${isPotion(card)?"A MOMENT OF RESPITE":"A NEW WEAPON"}</span><h2>${isPotion(card)?"Drink this potion?":"Equip this weapon?"}</h2><p class="modal-copy">${isPotion(card) ? game.potionsUsed ? "You have already used a potion this room. This one will have no effect." : `Recover up to ${card.rank} health.` : `This ${card.rank}-power weapon will replace your current weapon.`}</p><div class="choice-list"><button class="choice" id="confirm-card"><span class="choice-icon">${isPotion(card)?"♥":"♦"}</span><span><b>${isPotion(card)?"Drink potion":"Equip weapon"}</b><small>Resolve this card</small></span><strong>→</strong></button><button class="choice secondary" id="cancel-action"><span><b>Not yet</b><small>Return to the room</small></span></button></div></div></div>`;
}

function rulesModal() {
  return `<div class="overlay" id="rules-overlay"><div class="modal rules-modal"><button class="modal-close" id="close-rules">×</button><span class="eyebrow">THE SURVIVOR'S HANDBOOK</span><h2>Rules of the dungeon</h2><div class="rules-content"><p><b>THE ROOM</b> Four cards are dealt. Resolve any three in any order; the fourth joins the next room.</p><p><b>MONSTERS · ♠ ♣</b> Fight barehanded and take their full value in damage, or use a weapon if its binding allows it.</p><p><b>WEAPONS · ♦</b> Equip a weapon to reduce damage by its value. After a weapon kills a monster, it can only fight monsters of strictly lower value. A new weapon resets the binding.</p><p><b>POTIONS · ♥</b> Heal by their value, up to 20 HP. Only the first potion in each room works.</p><p><b>FLEE</b> Return all four cards to the bottom of the dungeon. You cannot flee two rooms in a row.</p><p><b>VICTORY</b> Clear the entire dungeon without losing all your health. Your score is the health you have left; finish at full health on a potion and its value is added. If you fall, you score your health minus every monster still waiting.</p></div></div></div>`;
}

function endModal() {
  const won = game.status === "won";
  return `<div class="overlay"><div class="modal end-modal"><span class="eyebrow">${won?"DUNGEON CLEARED":"THE END OF THE DESCENT"}</span><h2>${won?"You made it out.":"The dungeon wins."}</h2><p class="modal-copy">${won?"Against all odds, you survived all 44 cards.":"Your adventure ends here. Every run teaches you something."}</p><div class="end-score"><b>${scoreGame(game)}</b><span>SCORE</span></div><button class="primary-button" id="play-again">↻ &nbsp; PLAY AGAIN</button></div></div>`;
}

// Resolve a monster. The game state moves on at once; the skeleton's attack and death then play on a
// copy of its card that ignores the pointer, so input is never blocked (see grunt-view.js).
function fightMonster(cardId, mode) {
  const card = game.room.find(c => c.id === cardId);
  if (!card) return;
  const cardEl = document.querySelector(`[data-card="${cardId}"]`);
  const canWeapon = canUseWeapon(game, card);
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
    el.addEventListener("pointerdown", e => { startX = e.clientX; startY = e.clientY; el.dataset.dragging = "1"; el.setPointerCapture?.(e.pointerId); });
    el.addEventListener("pointerup", e => {
      if (el.dataset.dragging !== "1") return;
      delete el.dataset.dragging;
      const dx = e.clientX - startX, dy = e.clientY - startY;
      const card = game.room.find(c => c.id === el.dataset.card);
      const intent = card && swipeIntent(card, dx, dy);
      if (!intent) return;
      e.preventDefault();
      suppressCardClick = true;
      setTimeout(() => { suppressCardClick = false; }, 350);
      if (intent.action === "fight") resolveGesture(card.id, intent.mode === "weapon" ? "right" : "left");
      else if (intent.action === "use") resolveGesture(card.id, "up");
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
  document.getElementById("restart-btn")?.addEventListener("click", () => { if (confirm("Start a new run? Your current adventure will be lost.")) { game = createGame(); selected = null; render(); } });
  document.getElementById("play-again")?.addEventListener("click", () => { game = createGame(); selected = null; render(); });
  document.getElementById("rules-btn")?.addEventListener("click", () => { showRules = true; render(); });
  document.getElementById("close-rules")?.addEventListener("click", () => { showRules = false; render(); });
  document.getElementById("rules-overlay")?.addEventListener("click", e => { if (e.target.id === "rules-overlay") { showRules = false; render(); } });
}

render();
