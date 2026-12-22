import { createGame, resolveCard, fleeRoom, cardName, rankLabel, isMonster, isPotion, isWeapon, remainingCards } from "./game.js";
import "./style.css";
import { gruntWeapon, fightClips } from "./grunt.js";
import { gruntFrame, gruntArt, playGruntFight } from "./grunt-view.js";

let game = createGame();
let selected = null;
let showRules = false;
const app = document.querySelector("#app");

function cardMarkup(card, index) {
  const monster = isMonster(card);
  const type = monster ? "MONSTER" : isPotion(card) ? "POTION" : "WEAPON";
  const tone = card.suit === "♥" || card.suit === "♦" ? "red" : "black";
  const disabled = game.status !== "playing" || selected !== null;
  const grunt = gruntWeapon(card);
  return `<button class="playing-card ${tone} ${monster ? "monster" : isPotion(card) ? "potion" : "weapon"}${grunt ? " grunt" : ""} ${selected === card.id ? "selected" : ""}" data-card="${card.id}" style="--i:${index}" ${disabled ? "disabled" : ""} aria-label="${cardName(card)}, ${type.toLowerCase()}">${grunt ? gruntFrame() : ""}
    <span class="corner"><b>${rankLabel(card.rank)}</b><i>${card.suit}</i></span>
    <span class="card-center">${grunt ? gruntArt(grunt) : `<span class="suit-large">${card.suit}</span><small>${type}</small><strong>${card.rank}</strong>`}</span>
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
        <div class="room-controls"><span class="hint">${game.deck.length === 0 ? "The final cards. Clear every remaining threat." : game.fledLastRoom ? "You cannot flee two rooms in succession." : "Resolve three cards. Leave one behind."}</span><button id="flee-btn" class="flee-button" ${!roomFull || game.fledLastRoom || game.status !== "playing" ? "disabled" : ""}>↗ &nbsp; FLEE THIS ROOM</button></div>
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

// Resolve a monster card. The game state moves on at once; a grunt's attack and death then play on a
// copy of its card that never blocks input (see grunt-view.js).
function fight(mode) {
  const card = game.room.find(c=>c.id===selected);
  const cardEl = document.querySelector(`[data-card="${selected}"]`);
  const before = game;
  game = resolveCard(game, selected, mode);
  selected = null;
  playGruntFight(cardEl, gruntWeapon(card), fightClips(before, game, card));
  render();
}

function bind() {
  document.querySelectorAll("[data-card]").forEach(el=>el.addEventListener("click",()=>{selected=el.dataset.card;render();}));
  document.querySelectorAll("[data-mode]").forEach(el=>el.addEventListener("click",()=>{fight(el.dataset.mode);}));
  document.getElementById("confirm-card")?.addEventListener("click",()=>{game=resolveCard(game,selected);selected=null;render();});
  document.querySelectorAll("#cancel-action").forEach(el=>el.addEventListener("click",()=>{selected=null;render();}));
  document.getElementById("flee-btn")?.addEventListener("click",()=>{game=fleeRoom(game);render();});
  document.getElementById("restart-btn")?.addEventListener("click",()=>{if(confirm("Start a new run? Your current adventure will be lost.")){game=createGame();selected=null;render();}});
  document.getElementById("play-again")?.addEventListener("click",()=>{game=createGame();selected=null;render();});
  document.getElementById("rules-btn")?.addEventListener("click",()=>{showRules=true;render();});
  document.getElementById("close-rules")?.addEventListener("click",()=>{showRules=false;render();});
  document.getElementById("rules-overlay")?.addEventListener("click",e=>{if(e.target.id==="rules-overlay"){showRules=false;render();}});
}

render();
