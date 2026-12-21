import { createGame, resolveCard, fleeRoom, cardName, rankLabel, isMonster, isPotion, isWeapon, remainingCards } from "./game.js";
import "./style.css";

let game = createGame();
let selected = null;
let showRules = false;
let suppressCardClick = false;
const app = document.querySelector("#app");

function cardArt(card) {
  if (isMonster(card)) {
    const beast = card.suit === "♠" ? "MARAUDER" : "WRAITH";
    return `<svg class="card-art monster-art" viewBox="0 0 120 116" aria-hidden="true">
      <defs><linearGradient id="beastGlow" x2="0" y2="1"><stop stop-color="#a85c43"/><stop offset="1" stop-color="#291d20"/></linearGradient></defs>
      <path d="M8 105 18 76 12 54 30 63 39 28 53 48 67 17 77 48 99 35 91 65 111 83 91 105Z" fill="#171b1b" stroke="#b17a58" stroke-width="2"/>
      <path d="M35 68 45 53 60 58 75 51 88 69 83 91 62 101 40 91Z" fill="url(#beastGlow)" stroke="#d19a69" stroke-width="2"/>
      <path d="m43 72 12 3-9 5Zm32 0-12 3 9 5Z" fill="#f3bd73"/><path d="m53 88 9 5 9-5" fill="none" stroke="#e6c9a0" stroke-width="2"/>
      <path d="m28 60-15-19 25 9m45-2 18-20-7 30" fill="#3c2928" stroke="#b17a58" stroke-width="2"/>
      <text x="60" y="112" text-anchor="middle" fill="#d5a77b" font-size="7" letter-spacing="2">${beast}</text>
    </svg>`;
  }
  if (isPotion(card)) return `<svg class="card-art potion-art" viewBox="0 0 120 116" aria-hidden="true">
    <path d="M45 12h30v18l9 10v52q0 9-9 9H45q-9 0-9-9V40l9-10Z" fill="#6e3e39" stroke="#d6b98a" stroke-width="3"/>
    <path d="M39 60h42v32q0 5-6 5H45q-6 0-6-5Z" fill="#b44f54" opacity=".9"/>
    <path d="M45 12h30v10H45Z" fill="#d9c69c"/><path d="M48 48q12-12 24 0" fill="none" stroke="#f2c5a0" stroke-width="3"/>
    <path d="m60 57 4 9 10 1-8 7 2 10-8-5-8 5 2-10-8-7 10-1Z" fill="#f1c67e"/>
    <circle cx="29" cy="54" r="3" fill="#e5bd83"/><circle cx="92" cy="42" r="2" fill="#e5bd83"/>
    <text x="60" y="112" text-anchor="middle" fill="#d5b68b" font-size="7" letter-spacing="2">ELIXIR</text>
  </svg>`;
  return `<svg class="card-art weapon-art" viewBox="0 0 120 116" aria-hidden="true">
    <path d="M60 10 70 67 60 83 50 67Z" fill="#c7d0c9" stroke="#f0dfb7" stroke-width="2"/>
    <path d="m60 83 0 22m-21-25h42l-8 8H47Z" fill="#a67a43" stroke="#e0bd7e" stroke-width="2"/>
    <path d="M52 23 60 12 68 23 60 61Z" fill="#f3f0dc" opacity=".55"/>
    <circle cx="60" cy="86" r="4" fill="#e3c18b"/>
    <path d="M19 94 39 75m62 19L81 75" stroke="#9b754b" stroke-width="2"/>
    <text x="60" y="112" text-anchor="middle" fill="#d5b68b" font-size="7" letter-spacing="2">RELIC</text>
  </svg>`;
}

function cardMarkup(card, index) {
  const monster = isMonster(card);
  const type = monster ? "MONSTER" : isPotion(card) ? "POTION" : "WEAPON";
  const tone = card.suit === "♥" || card.suit === "♦" ? "red" : "black";
  const disabled = game.status !== "playing" || selected !== null;
  const gesture = monster ? "Swipe right: strike · left: brace" : isPotion(card) ? "Swipe up: drink" : "Swipe up: equip";
  return `<button class="playing-card ${tone} ${monster ? "monster" : isPotion(card) ? "potion" : "weapon"} ${selected === card.id ? "selected" : ""}" data-card="${card.id}" style="--i:${index}" ${disabled ? "disabled" : ""} aria-label="${cardName(card)}, ${type.toLowerCase()}. ${gesture}">
    <span class="corner"><b>${rankLabel(card.rank)}</b><i>${card.suit}</i></span>
    ${cardArt(card)}
    <span class="card-title">${monster ? card.suit === "♠" ? "DREAD KNIGHT" : "CAVE FIEND" : isPotion(card) ? "HEALING DRAUGHT" : "STEEL RELIC"}</span>
    <span class="card-value">${card.rank} <small>${type}</small></span>
    <span class="corner bottom"><b>${rankLabel(card.rank)}</b><i>${card.suit}</i></span>
  </button>`;
}

function render() {
  const hpPct = game.health / game.maxHealth * 100;
  const roomFull = game.room.length === 4;
  app.innerHTML = `
    <div class="ambient"></div>
    <header class="topbar">
      <a class="brand" href="#" aria-label="Scoundrel home"><span class="brand-mark">S</span><span>SCOUNDREL<small>A DUNGEON IN 44 CARDS</small></span></a>
      <div class="top-actions"><button class="text-button" id="rules-btn">HOW TO PLAY</button><button class="icon-button" id="restart-btn" aria-label="Restart game" title="New run">↻</button></div>
    </header>
    <main class="game-shell">
      <section class="intro"><div class="eyebrow"><span></span> THE DESCENT BEGINS</div><h1>Fortune favours<br><em>the reckless.</em></h1><p>One deck. Forty-four cards. One way out.</p></section>
      <section class="status-row">
        <div class="stat health-stat"><div class="stat-head"><span>VITALITY</span><b>${game.health}<small> / 20</small></b></div><div class="health-track"><i style="width:${hpPct}%"></i></div></div>
        <div class="stat"><span>YOUR BLADE</span><b>${game.weapon ? `${cardName(game.weapon)} <small>· ${game.weapon.rank} power${game.weaponLastKill === null ? "" : ` · bound below ${game.weaponLastKill}`}</small>` : '<small class="muted">Unarmed</small>'}</b></div>
        <div class="stat"><span>DUNGEON</span><b>${remainingCards(game)} <small>cards left</small></b></div>
      </section>
      <section class="room-section">
        <div class="room-heading"><div><span class="eyebrow">CURRENT ENCOUNTER</span><h2>The room <span>${game.room.length}/4</span></h2></div><div class="room-progress"><i style="width:${(4-game.room.length)/4*100}%"></i></div></div>
        <div class="room-table">
          <div class="room-cards">${game.room.map(cardMarkup).join("") || '<div class="empty-room">The corridor stretches into darkness…</div>'}</div>
          <div class="table-caption"><span>CHOOSE YOUR FATE</span><span>${game.room.length > 1 ? `${game.room.length-1} MORE TO RESOLVE` : "ROOM COMPLETE"}</span></div>
        </div>
        <div class="room-controls"><span class="hint">${game.deck.length === 0 ? "Final descent: clear every remaining threat." : game.fledLastRoom ? "You cannot flee two rooms in succession." : "Swipe monsters right to strike or left to brace. Swipe potions and weapons up."}</span><button id="flee-btn" class="flee-button" ${!roomFull || game.fledLastRoom || game.status !== "playing" ? "disabled" : ""}>↗ &nbsp; FLEE THIS ROOM</button></div>
      </section>
      <section class="lower-grid">
        <div class="action-panel">
          <div class="panel-heading"><span class="eyebrow">YOUR ADVENTURER</span><span class="live-dot">IN THE DUNGEON</span></div>
          <div class="adventurer-row">
            <div class="weapon-slot">${game.weapon ? `<div class="mini-card ${game.weapon.suit === "♦" ? "red" : ""}"><b>${rankLabel(game.weapon.rank)}</b><span>${game.weapon.suit}</span></div>` : '<div class="weapon-empty">—</div>'}</div>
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
    const canWeapon = game.weapon && (game.weaponLastKill === null || card.rank < game.weaponLastKill);
    const damage = canWeapon ? Math.max(0,card.rank-game.weapon.rank) : card.rank;
    return `<div class="overlay" id="action-overlay"><div class="modal"><button class="modal-close" id="cancel-action">×</button><span class="eyebrow">A MONSTER APPROACHES</span><h2>How will you fight?</h2><p class="modal-copy">The ${cardName(card)} has ${card.rank} strength.</p><div class="choice-list">${canWeapon ? `<button class="choice" data-mode="weapon"><span class="choice-icon">⚔</span><span><b>Strike with your weapon</b><small>${damage} damage · ${cardName(game.weapon)} (${game.weapon.rank} power)</small></span><strong>→</strong></button>` : ""}<button class="choice" data-mode="bare"><span class="choice-icon">✦</span><span><b>Fight barehanded</b><small>${card.rank} damage · ${canWeapon ? "Preserve your weapon's binding" : "No usable weapon"}</small></span><strong>→</strong></button></div></div></div>`;
  }
  return `<div class="overlay" id="action-overlay"><div class="modal"><span class="eyebrow">${isPotion(card)?"A MOMENT OF RESPITE":"A NEW WEAPON"}</span><h2>${isPotion(card)?"Drink this potion?":"Equip this weapon?"}</h2><p class="modal-copy">${isPotion(card) ? game.potionsUsed ? "You have already used a potion this room. This one will have no effect." : `Recover up to ${card.rank} health.` : `This ${card.rank}-power weapon will replace your current weapon.`}</p><div class="choice-list"><button class="choice" id="confirm-card"><span class="choice-icon">${isPotion(card)?"♥":"♦"}</span><span><b>${isPotion(card)?"Drink potion":"Equip weapon"}</b><small>Resolve this card</small></span><strong>→</strong></button><button class="choice secondary" id="cancel-action"><span><b>Not yet</b><small>Return to the room</small></span></button></div></div></div>`;
}

function rulesModal() {
  return `<div class="overlay" id="rules-overlay"><div class="modal rules-modal"><button class="modal-close" id="close-rules">×</button><span class="eyebrow">THE SURVIVOR'S HANDBOOK</span><h2>Rules of the dungeon</h2><div class="rules-content"><p><b>THE ROOM</b> Four cards are dealt. Resolve any three in any order; the fourth joins the next room.</p><p><b>MONSTERS · ♠ ♣</b> Fight barehanded and take their full value in damage, or use a weapon if its binding allows it.</p><p><b>WEAPONS · ♦</b> Equip a weapon to reduce damage by its value. After a weapon kills a monster, it can only fight monsters of strictly lower value. A new weapon resets the binding.</p><p><b>POTIONS · ♥</b> Heal by their value, up to 20 HP. Only the first potion in each room works.</p><p><b>FLEE</b> Return all four cards to the bottom of the dungeon. You cannot flee two rooms in a row.</p><p><b>VICTORY</b> Clear the entire dungeon without losing all your health.</p></div></div></div>`;
}

function endModal() {
  const won = game.status === "won";
  return `<div class="overlay"><div class="modal end-modal"><span class="eyebrow">${won?"DUNGEON CLEARED":"THE END OF THE DESCENT"}</span><h2>${won?"You made it out.":"The dungeon wins."}</h2><p class="modal-copy">${won?"Against all odds, you survived all 44 cards.":"Your adventure ends here. Every run teaches you something."}</p><div class="end-score"><b>${game.health}</b><span>FINAL HEALTH</span></div><button class="primary-button" id="play-again">↻ &nbsp; PLAY AGAIN</button></div></div>`;
}

function resolveGesture(cardId, direction) {
  const card = game.room.find(c => c.id === cardId);
  if (!card) return;
  if (isMonster(card)) {
    const canWeapon = game.weapon && (game.weaponLastKill === null || card.rank < game.weaponLastKill);
    if (direction === "right" && canWeapon) {
      game = resolveCard(game, cardId, "weapon");
      showImpact("slash", "STRIKE!");
    } else {
      game = resolveCard(game, cardId, "bare");
      showImpact("block", "BRACE!");
    }
  } else {
    game = resolveCard(game, cardId);
    showImpact(isPotion(card) ? "heal" : "equip", isPotion(card) ? "RESTORED" : "EQUIPPED");
  }
  selected = null;
  render();
  showImpact(isMonster(card) ? direction === "right" ? "slash" : "block" : isPotion(card) ? "heal" : "equip",
    isMonster(card) ? direction === "right" ? "STRIKE!" : "BRACE!" : isPotion(card) ? "RESTORED" : "EQUIPPED");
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
  document.querySelectorAll("[data-mode]").forEach(el => el.addEventListener("click", () => {
    game = resolveCard(game, selected, el.dataset.mode); selected = null; render();
    showImpact(el.dataset.mode === "weapon" ? "slash" : "block", el.dataset.mode === "weapon" ? "STRIKE!" : "BRACE!");
  }));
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
