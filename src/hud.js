// The pixel-art UI kit: top bar, dock (health, weapon, last kill), buttons and modals.
// Pure markup builders over a game state, so main.js only decides when to show each piece.
// Sprites are in src/assets/ui (made by tools/ui/ui_kit.py), drawn at whole-pixel scales set by --u in
// ui.css (imported last in main.js, so it overrides style.css). Numbers use the gothic pixel numerals.
import { cardName, rankLabel, remainingCards, isMonster, isPotion } from "./game.js";
import { SUITS, bitmapSvg, gothicIndex, gothicText } from "./gothic.js";
import { gruntArt } from "./grunt-view.js";
import { lastKill, strikeLimit, tapMode, damageFrom, healingFrom } from "./arms.js";
import { skeletonArt } from "./skeleton.js";
import { tierArt } from "./skeleton-view.js";
import { weaponIcon } from "./weapon-view.js";
import { endSummary } from "./end.js";

// Text with its suits drawn as the cards' own pixel pips: the text font has none, and a phone would
// fall back to its emoji.
const SUIT_PIPS = Object.fromEntries(Object.entries(SUITS).map(([suit, rows]) =>
  [suit, bitmapSvg(rows.map((row) => [...row].map((c) => c === "#")), "gothic pip-svg")]));
const SUIT_WORDS = { "♠": "spades", "♣": "clubs", "♥": "hearts", "♦": "diamonds" };
export const rich = (text) => text.replace(/(\d+|[JQKA])([♠♣♥♦])/g, (_, rank, suit) =>
  `<span class="card-name${suit === "♥" || suit === "♦" ? " red" : ""}">${rank}<span class="sr"> of ${SUIT_WORDS[suit]}</span>${SUIT_PIPS[suit]}</span>`);

// Icons in src/assets/ui/icons_16.png, left to right.
export const ICONS = ["book", "restart", "flee", "sword", "shield", "potion", "diamond", "cards", "chain", "skull", "close", "stats", "buzz", "menu", "sound"];
export const icon = (name, extra = "") => {
  const i = ICONS.indexOf(name);
  if (i < 0) throw new Error(`No UI icon "${name}"`);
  return `<i class="px-icon ${extra}" style="--ix:${i}" aria-hidden="true"></i>`;
};

export const LOW_HEALTH = 5;
const HEALTH_PIPS = 20;

// Damage and heal effects are drawn over [data-fx-health] by the effects layer, not here.
export function healthMarkup(game) {
  const hp = Math.max(0, Math.min(game.health, HEALTH_PIPS));
  const pips = Array.from({ length: HEALTH_PIPS }, (_, i) => `<i class="pip${i < hp ? " full" : ""}"></i>`).join("");
  const state = game.status === "lost" || hp === 0 ? " dead" : hp <= LOW_HEALTH ? " low" : hp <= HEALTH_PIPS / 2 ? " worn" : "";
  return `<div class="hp${state}" data-fx-health role="meter" aria-label="Health" aria-valuemin="0" aria-valuemax="${game.maxHealth}" aria-valuenow="${hp}" aria-valuetext="${hp} of ${game.maxHealth}">
    <span class="hp-heart" aria-hidden="true"></span><span class="hp-pips" aria-hidden="true">${pips}</span><span class="hp-num" aria-hidden="true">${gothicText(`${hp}/${game.maxHealth}`)}</span>
  </div>`;
}

// Each suit has its own card face and colours (cards.css).
const SUIT_CLASS = { "♠": "suit-spade", "♣": "suit-club", "♥": "suit-heart", "♦": "suit-diamond" };
export const suitClass = (card) => SUIT_CLASS[card.suit];

// A monster's face (the top of its own sprite) with its rank and suit.
const faceMarkup = (card) => {
  const art = skeletonArt(card);
  return `<span class="portrait ${suitClass(card)}">${art.kind === "grunt" ? gruntArt(art.weapon) : tierArt(art.rank)}</span>
    <span class="index">${gothicIndex(rankLabel(card.rank), card.suit)}</span>`;
};

// What a tap on a card does to your health, shown on the card, so one tap is all it takes. A skull stands
// in for the heart when it would take all you have.
export function costMarkup(game, card, sheathed, mode = tapMode(game, card, sheathed)) {
  if (isMonster(card)) {
    const damage = damageFrom(game, card, mode);
    const deadly = damage >= game.health;
    return `<span class="cost${deadly ? " deadly" : damage ? " hurts" : ""}" aria-hidden="true">${deadly ? icon("skull") : '<i class="hp-heart"></i>'}${gothicText(String(damage))}</span>`;
  }
  if (!isPotion(card)) return "";
  const healed = healingFrom(game, card);
  return `<span class="cost${healed ? " heals" : ""}" aria-hidden="true"><i class="hp-heart"></i>${gothicText(String(healed))}</span>`;
}

export function tapLabel(game, card, sheathed) {
  if (isMonster(card)) {
    const mode = tapMode(game, card, sheathed);
    return `${cardName(card)}, monster. ${mode === "weapon" ? "Strike" : "Fight barehanded"}: ${damageFrom(game, card, mode)} damage${damageFrom(game, card, mode) >= game.health ? ", deadly" : ""}`;
  }
  return isPotion(card) ? `${cardName(card)}, potion. Heals ${healingFrom(game, card)}` : `${cardName(card)}, weapon. Equip it`;
}

function reachMarkup(game, sheathed) {
  const limit = strikeLimit(game);
  if (limit === null || sheathed) return "<b>Bare hands</b>";
  if (limit === Infinity) return "<b>Any monster</b>";
  if (limit < 2) return "<b>Nothing more</b>";
  return `<b>${gothicText(rankLabel(limit))}<span>${limit === 2 ? "only" : "or lower"}</span></b>`;
}

// The weapon and its last kill share one frame, and beside it stands what that leaves it able to strike.
// Tapping the weapon puts it away or draws it again, to fight barehanded and spare it.
export function armsMarkup(game, sheathed, canFlee) {
  const w = game.weapon;
  const kill = lastKill(game);
  const spoken = !w ? "No weapon. You fight barehanded."
    : !kill ? `Weapon ${cardName(w)}. No kills yet, so it can strike any monster.`
    : `Weapon ${cardName(w)}. Its last foe was ${cardName(kill)}, so it can strike ${strikeLimit(game) < 2 ? "nothing more" : `only ${rankLabel(strikeLimit(game))} or lower`}.`;
  const socket = w
    ? `<button class="socket weapon-slot${sheathed ? " sheathed" : ""}" id="weapon-btn" data-fx-weapon aria-label="${sheathed ? "Draw" : "Put away"} your ${cardName(w)}">${weaponIcon(w, sheathed)}<span class="index red">${gothicIndex(rankLabel(w.rank), w.suit)}</span></button>`
    : `<span class="socket weapon-slot empty" data-fx-weapon>${icon("sword", "ghost")}</span>`;
  return `<div class="arms" role="group" aria-label="${spoken}">
    <span class="hud-label">Weapon</span><span class="hud-label">Last Foe</span><span class="hud-label">${w && !sheathed ? "Can strike" : "You fight"}</span><span class="hud-label flee-label" aria-hidden="true">Flee</span>
    ${socket}
    <span class="socket slain${kill ? "" : " empty"}">${kill ? faceMarkup(kill) : icon("skull", "ghost")}</span>
    <span class="reach">${reachMarkup(game, sheathed)}</span>
    <button id="flee-btn" class="px-btn" aria-label="Flee" ${canFlee ? "" : "disabled"}>${icon("flee")}</button>
  </div>`;
}

// One line under the weapon: what to do in the first room, a warning when there is one, or the latest event. A seasoned
// player, who has ended a run before, gets no hints.
// It has a single line on a phone, about 47 characters, so that the cards get the height.
export function narration(game, sheathed, toggled = false, seasoned = false) {
  if (game.status !== "playing") return game.log[0];
  if (game.roomsCleared === 0 && game.actionsThisRoom === 0 && !game.fledLastRoom) return seasoned ? "Four cards wait in the dark." : "Clear three of four. Each shows its cost.";
  if (game.fledLastRoom && game.actionsThisRoom === 0) return "You fled once. You must face this room.";
  if (game.deck.length === 0 && game.actionsThisRoom === 0) return "The last cards. Clear them all to get out.";
  if (sheathed && toggled) return "Weapon put away. Tap it to draw it again.";
  if (!seasoned && game.lastAction?.cardId === game.weapon?.id && game.weapon) return `You hold the ${cardName(game.weapon)}. Tap it to fight barehanded.`;
  return game.log[0];
}

// say replaces the line under the weapon (the lesson's).
export function hudMarkup(game, canFlee, sheathed, toggled, say = null, seasoned = false) {
  return `<section class="hud panel" aria-label="Your adventurer">
    ${healthMarkup(game)}
    ${armsMarkup(game, sheathed, canFlee)}
    <p class="narration">${say ?? rich(narration(game, sheathed, toggled, seasoned))}</p>
  </section>`;
}

export function topbarMarkup(game) {
  const left = remainingCards(game);
  return `<header class="topbar px-topbar">
    <div class="wordmark"><i class="wordmark-art" role="img" aria-label="Scoundrel"></i>
      <span class="place">Room ${game.roomsCleared + (game.status === "won" ? 0 : 1)} <i>·</i> ${left}<span class="wide-only"> card${left === 1 ? "" : "s"}</span> left</span></div>
    <div class="top-actions">
      <button class="px-btn icon-only" id="menu-btn" aria-label="Menu" title="Menu" aria-haspopup="dialog">${icon("menu")}</button>
    </div>
  </header>`;
}

const modal = (id, label, body, { close = null, cls = "" } = {}) =>
  `<div class="overlay px-overlay" id="${id}"><div class="modal px-modal ${cls}" role="dialog" aria-modal="true" aria-label="${label}">${body}${close ? `<button class="px-btn icon-only modal-close" id="${close}" aria-label="Close">${icon("close")}</button>` : ""}</div></div>`;

// The lesson stands in the top bar's place, so the rest of the screen is the one the player will use.
export function lessonMarkup(step) {
  return `<header class="topbar lesson panel"><p>${rich(step.say)}</p>
    <button class="px-btn" id="skip-lesson"><span>Skip</span></button></header>`;
}

// On a phone held sideways there is no room up there, so the dock says it instead (tutorial.css shows one or the other).
export const lessonLine = (step, goal) => `<span class="goal">${goal}</span><span class="say">${rich(step.say)}</span>`;

// A switch as a whole row, so it is easy to hit. setSwitch() turns it in place, so the list keeps its scroll.
const switchRow = (id, picture, name, on, text) => `<li><button id="${id}" role="switch" aria-checked="${on}">${icon(picture)}<span><b>${name}</b><small>${text}</small></span><i class="px-switch" aria-hidden="true"></i></button></li>`;
export function setSwitch(button, on, text) {
  button.setAttribute("aria-checked", String(on));
  button.querySelector("small").textContent = text;
}
export const tutorialText = (on, now) => !on ? "Off. Learn by playing, one tap at a time."
  : now ? "On. It starts when you close this." : "On. It starts with your next run.";
export const soundText = (on) => on ? "On. Blows, blades and bones." : "Off.";
export const buzzText = (on) => on ? "On. Blows you can feel." : "Off.";

// The menu drops from its button, and the button closes it again. tutorial is { on, now }; sound and buzz are
// true or false where the browser can play sound and the phone can vibrate, and null elsewhere.
export function menuMarkup({ tutorial, sound = null, buzz = null }) {
  const go = (id, picture, name) => `<li><button id="${id}">${icon(picture)}<b>${name}</b></button></li>`;
  return `<div class="overlay px-overlay menu-overlay" id="menu-overlay" role="dialog" aria-modal="true" aria-label="Menu">
    <button class="px-btn icon-only" id="close-menu" aria-label="Close the menu">${icon("close")}</button>
    <div class="panel menu"><ul>
      ${go("stats-btn", "stats", "Stats")}
      ${go("rules-btn", "book", "How to play")}
      ${go("restart-btn", "restart", "New run")}
      ${go("title-btn", "flee", "Opening screen")}
      ${switchRow("tutorial-switch", "sword", "Tutorial start", tutorial.on, tutorialText(tutorial.on, tutorial.now))}
      ${sound === null ? "" : switchRow("sound-switch", "sound", "Sound", sound, soundText(sound))}
      ${buzz === null ? "" : switchRow("buzz-switch", "buzz", "Vibration", buzz, buzzText(buzz))}
    </ul></div></div>`;
}

export function rulesModalMarkup(game) {
  const rule = (name, picture, text) => `<li>${picture ? icon(picture) : "<i></i>"}<p><b>${name}</b> ${text}</p></li>`;
  return modal("rules-overlay", "How to play", `<h2>How to play</h2><ul class="rules-content">
    ${rule("The room", "cards", "Four cards are dealt. Clear any three, in any order. The fourth stays for the next room.")}
    ${rule("Monsters", "skull", "Spades and clubs. Fight barehanded and take their full rank as damage, or strike with a weapon. J is 11, Q 12, K 13 and A 14.")}
    ${rule("Weapons", "sword", "Diamonds. A weapon blocks damage up to its rank. After its first kill, it can only strike monsters below its last foe: after a 7, that is 6 or lower. A new weapon can strike anything.")}
    ${rule("Potions", "potion", "Hearts. They heal their rank, up to 20 health. Only the first potion in a room works.")}
    ${rule("Flee", "flee", "Before you touch a card, send all four to the bottom of the dungeon. You can't flee two rooms in a row.")}
    ${rule("Taps", "", "One tap plays a card, but a skull takes two. A monster shows the damage you'd take, a potion the health you'd gain. Tap your weapon to put it away and fight barehanded, or swipe a monster left to fight just that one barehanded.")}
    ${rule("Winning", "", "Clear the whole dungeon with health to spare.")}
    ${rule("Your last few moves", "", game.log.map((line) => `<span>${rich(line)}</span>`).join(""))}</ul>`, { close: "close-rules", cls: "rules-modal" });
}

export function confirmRestartMarkup() {
  return modal("confirm-overlay", "Start a new run", `<h2>Start a new run?</h2>
    <p class="modal-copy">This run will count as given up.</p>
    <div class="choice-list two">
      <button class="px-btn" id="keep-playing"><span>Keep playing</span></button>
      <button class="px-btn primary" id="confirm-restart">${icon("restart")}<span>New run</span></button>
    </div>`);
}

// The end of a run: the same castle in the sun, or in darkness with the skeleton that killed you before it. run: what the record says of it (stats.js: ended).
export function endModalMarkup(game, run) {
  const won = game.status === "won";
  const { killer, line, figures } = endSummary(game, run);
  // data-n is what it counts up to (hud-view.js); a clock stands still
  const tile = ({ label, value, best }) => `<div class="end-stat${best ? " best" : ""}"${Number.isFinite(Number(value)) ? ` data-n="${value}"` : ""}><b aria-hidden="true">${gothicText(value)}</b><span><span class="sr">${value} </span>${label}</span></div>`;
  const title = won ? "You made it out" : "The dungeon wins";
  const art = skeletonArt(killer);
  return modal("end-overlay", title, `<div class="end-scene" aria-hidden="true"><i class="end-view"></i>${art ? art.kind === "grunt" ? gruntArt(art.weapon) : tierArt(art.rank) : ""}</div>
    <div><h2 data-name="${title}">${title}</h2>
    <p class="modal-copy">${rich(line)}</p>
    <div class="end-stats">${figures.map(tile).join("")}</div>
    <div class="choice-list two">
      <button class="px-btn" id="end-stats">${icon("stats")}<span>Stats</span></button>
      <button class="px-btn primary" id="play-again">${icon("restart")}<span>Play again</span></button>
    </div></div>`, { cls: `end-modal run-end ${won ? "won" : "lost"}` });
}

export const statsModalMarkup = (body) => modal("stats-overlay", "Stats", body, { close: "close-stats", cls: "stats-modal" });

export function lessonDoneMarkup() {
  return modal("lesson-overlay", "You know the rules", `<span class="end-emblem">${icon("sword")}</span>
    <h2>You know the rules</h2>
    <p class="modal-copy">Clear all 44 cards and you get out alive. Most runs don't. The next one is shuffled, and it counts.</p>
    <div class="choice-list"><button class="px-btn primary wide" id="first-run">${icon("restart")}<span>Start a real run</span></button></div>`, { cls: "end-modal lesson-done" });
}
