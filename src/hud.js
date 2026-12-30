// The pixel-art UI kit: top bar, dock (health, weapon, last kill), buttons and modals.
// Pure markup builders over a game state, so main.js only decides when to show each piece.
// Sprites are in src/assets/ui (made by tools/ui/ui_kit.py), drawn at whole-pixel scales set by --u in
// ui.css (imported last in main.js, so it overrides style.css). Numbers use the gothic pixel numerals.
import { cardName, rankLabel, remainingCards, isMonster, isPotion } from "./game.js";
import { SUITS, bitmapSvg, gothicIndex, gothicText } from "./gothic.js";
import { lastKill, strikeLimit, tapMode, damageFrom, healingFrom } from "./arms.js";
import { skeletonArt } from "./skeleton.js";
import { tierArt } from "./skeleton-view.js";
import { weaponIcon } from "./weapon-view.js";
import { endSummary } from "./end.js";
import { RULES } from "./tutorial.js";
import { VERSION } from "./version.js";

// Text with its suits drawn as the cards' own pixel pips: the text font has none, and a phone would
// fall back to its emoji.
const SUIT_PIPS = Object.fromEntries(Object.entries(SUITS).map(([suit, rows]) =>
  [suit, bitmapSvg(rows.map((row) => [...row].map((c) => c === "#")), "gothic pip-svg")]));
const SUIT_WORDS = { "♠": "spades", "♣": "clubs", "♥": "hearts", "♦": "diamonds" };
export const rich = (text) => text.replace(/(\d+|[JQKA])([♠♣♥♦])/g, (_, rank, suit) =>
  `<span class="card-name${suit === "♥" || suit === "♦" ? " red" : ""}">${rank}<span class="sr"> of ${SUIT_WORDS[suit]}</span>${SUIT_PIPS[suit]}</span>`);

// The same for the ear: "J♣" is the jack of clubs, not "J black club suit".
const RANK_WORDS = { J: "jack", Q: "queen", K: "king", A: "ace" };
export const aloud = (text) => text.replace(/(\d+|[JQKA])([♠♣♥♦])/g, (_, rank, suit) => `${RANK_WORDS[rank] ?? rank} of ${SUIT_WORDS[suit]}`);

// Icons in src/assets/ui/icons_16.png, left to right.
export const ICONS = ["book", "restart", "flee", "sword", "shield", "potion", "diamond", "cards", "chain", "skull", "close", "stats", "buzz", "menu", "sound", "music", "undo"];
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
export const faceMarkup = (card, index = true) => {
  const art = skeletonArt(card);
  return `<span class="portrait ${suitClass(card)}">${tierArt(art.rank)}</span>${index
    ? `<span class="index">${gothicIndex(rankLabel(card.rank), card.suit)}</span>` : ""}`;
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
  const name = aloud(cardName(card)).replace(/^./, (c) => c.toUpperCase());
  if (isMonster(card)) {
    const mode = tapMode(game, card, sheathed);
    return `${name}, monster. ${mode === "weapon" ? "Strike" : "Fight barehanded"}: ${damageFrom(game, card, mode)} damage${damageFrom(game, card, mode) >= game.health ? ", deadly" : ""}`;
  }
  return isPotion(card) ? `${name}, potion. Heals ${healingFrom(game, card)}` : `${name}, weapon. Equip it`;
}

function reachMarkup(game, sheathed) {
  const limit = strikeLimit(game);
  if (limit === null || sheathed) return "<b>Bare hands</b>";
  if (limit === Infinity) return "<b>Any monster</b>";
  if (limit < 2) return "<b>Nothing more</b>";
  return `<b>${gothicText(rankLabel(limit))}<span>${limit === 2 ? "only" : "or lower"}</span></b>`;
}

// The weapon and its last kill share one frame, and beside it stands what that leaves it able to strike.
// The last place is the way out: Flee, before the first card of a room is played, and then Undo, until the second one is.
// Tapping the weapon puts it away or draws it again, to fight barehanded and spare it.
export function armsMarkup(game, sheathed, canFlee, canUndo = false) {
  const w = game.weapon;
  const kill = lastKill(game);
  const spoken = !w ? "No weapon. You fight barehanded."
    : !kill ? `Weapon ${aloud(cardName(w))}. No kills yet, so it can strike any monster.`
    : `Weapon ${aloud(cardName(w))}. Its last foe was the ${aloud(cardName(kill))}, so it can strike ${strikeLimit(game) < 2 ? "nothing more" : `only ${rankLabel(strikeLimit(game))} or lower`}.`;
  const socket = w
    ? `<button class="socket weapon-slot${sheathed ? " sheathed" : ""}" id="weapon-btn" data-fx-weapon aria-label="${sheathed ? "Draw" : "Put away"} your ${aloud(cardName(w))}">${weaponIcon(w, sheathed)}<span class="index red">${gothicIndex(rankLabel(w.rank), w.suit)}</span></button>`
    : `<span class="socket weapon-slot empty" data-fx-weapon>${icon("sword", "ghost")}</span>`;
  return `<div class="arms" role="group" aria-label="${spoken}">
    <span class="hud-label">Weapon</span><span class="hud-label">Last foe</span><span class="hud-label">${w && !sheathed ? "Can strike" : "You fight"}</span><span class="hud-label flee-label" aria-hidden="true">${canUndo ? "Undo" : "Flee"}</span>
    ${socket}
    <span class="socket slain${kill ? "" : " empty"}">${kill ? faceMarkup(kill) : icon("skull", "ghost")}</span>
    <span class="reach">${reachMarkup(game, sheathed)}</span>
    ${canUndo ? `<button id="undo-btn" class="px-btn" aria-label="Undo: take back the last card">${icon("undo")}</button>`
    : `<button id="flee-btn" class="px-btn" aria-label="Flee" ${canFlee ? "" : "disabled"}>${icon("flee")}</button>`}
  </div>`;
}

// One line under the weapon: what to do in the first room, a warning when there is one, or the latest event. A seasoned
// player, who has ended a run before, gets no hints.
// It has a single line on a phone, about 47 characters, so that the cards get the height.
export function narration(game, sheathed, toggled = false, seasoned = false) {
  if (game.status !== "playing") return game.log[0];
  if (game.roomsCleared === 0 && game.actionsThisRoom === 0 && !game.fledLastRoom) return seasoned ? "Four cards wait in the dark." : "Clear three of four. Each shows its cost.";
  if (game.fledLastRoom && game.actionsThisRoom === 0) return "";   // the greyed-out door says it
  if (game.deck.length === 0 && game.actionsThisRoom === 0) return "The last cards. Clear them all to get out.";
  if (sheathed && toggled) return "Weapon put away. Tap it to draw it again.";
  if (!seasoned && game.lastAction?.cardId === game.weapon?.id && game.weapon) return `You hold the ${cardName(game.weapon)}. Tap it to fight barehanded.`;
  return game.log[0];
}

// say replaces the line under the weapon (the lesson's).
export function hudMarkup(game, canFlee, sheathed, toggled, say = null, seasoned = false, canUndo = false) {
  return `<section class="hud panel" aria-label="Your adventurer">
    ${healthMarkup(game)}
    ${armsMarkup(game, sheathed, canFlee, canUndo)}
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

// What stands in id="about" is read out with the name when a dialog opens.
const modal = (id, label, body, { close = null, cls = "" } = {}) =>
  `<div class="overlay px-overlay" id="${id}"><div class="modal px-modal ${cls}" role="dialog" aria-modal="true" aria-label="${label}"${/ id="about"/.test(body) ? ' aria-describedby="about"' : ""}>${body}${close ? `<button class="px-btn icon-only modal-close" id="${close}" aria-label="Close">${icon("close")}</button>` : ""}</div></div>`;

// A switch as a whole row, so it is easy to hit. setSwitch() turns it in place, so the list keeps its scroll.
const switchRow = (id, picture, name, on, text) => `<li><button id="${id}" role="switch" aria-checked="${on}">${icon(picture)}<span><b>${name}</b><small>${text}</small></span><i class="px-switch" aria-hidden="true"></i></button></li>`;
export function setSwitch(button, on, text) {
  button.setAttribute("aria-checked", String(on));
  button.querySelector("small").textContent = text;
}
export const soundText = (on) => on ? "On. Blades and bones." : "Off.";
export const musicText = (on) => on ? "On. Strings and bells." : "Off.";
export const buzzText = (on) => on ? "On. Blows you can feel." : "Off.";

// The menu drops from its button, and the button closes it again. sound, music and buzz are
// true or false where the browser can play sound and the phone can vibrate, and null elsewhere.
export function menuMarkup({ sound = null, music = null, buzz = null }) {
  const go = (id, picture, name) => `<li><button id="${id}">${icon(picture)}<b>${name}</b></button></li>`;
  return `<div class="overlay px-overlay menu-overlay" id="menu-overlay" role="dialog" aria-modal="true" aria-label="Menu">
    <button class="px-btn icon-only" id="close-menu" aria-label="Close the menu">${icon("close")}</button>
    <div class="panel menu"><ul>
      ${go("stats-btn", "stats", "Stats")}
      ${go("rules-btn", "book", "How to play")}
      ${go("restart-btn", "restart", "New run")}
      ${go("title-btn", "flee", "Opening screen")}
      ${go("tutorial-btn", "sword", "Tutorial")}
      ${sound === null ? "" : switchRow("sound-switch", "sound", "Sound", sound, soundText(sound))}
      ${music === null ? "" : switchRow("music-switch", "music", "Music", music, musicText(music))}
      ${buzz === null ? "" : switchRow("buzz-switch", "buzz", "Vibration", buzz, buzzText(buzz))}
    </ul><p class="version">Version ${VERSION}</p></div></div>`;
}

const SIGNS = ["to", "less", "makes", "yes", "no"];   // src/assets/ui/signs.png, left to right
export const number = (n, cls = "") => `<span class="l-num ${cls}">${gothicText(String(n))}</span>`;

// The tutorials' and the rules' pictures (tutorial.css). One picture of a sum: a card ("♠-9"), health lost or won ("-3", "+7"),
// a price that kills ("x14"), a sign, or a thing.
export function picture(name) {
  const [, suit, rank] = /^([♠♣♥♦])-(\d+)$/.exec(name) ?? [];
  if (suit === "♠" || suit === "♣") return `<span class="l-pic">${faceMarkup({ suit, rank: +rank }, false)}${number(rankLabel(+rank))}</span>`;
  if (suit === "♦") return `<span class="l-pic">${weaponIcon({ suit, rank: +rank })}${number(rank, "red")}</span>`;
  if (suit === "♥") return `<span class="l-pic">${icon("potion")}${number(rank, "red")}</span>`;
  if (/^[-+]\d+$/.test(name)) return `<span class="l-pic cost ${name[0] === "-" ? "hurts" : "heals"}"><i class="hp-heart"></i>${gothicText(name.slice(1))}</span>`;
  if (/^x\d+$/.test(name)) return `<span class="l-pic cost deadly">${icon("skull")}${gothicText(name.slice(1))}</span>`;
  if (/^\d+$/.test(name)) return number(name);
  if (SIGNS.includes(name)) return `<i class="l-sign" style="--k:${SIGNS.indexOf(name)}"></i>`;
  if (name === "swipe") return '<i class="l-swipe"></i>';
  if (name === "gone") return '<i class="l-gone"></i>';
  return icon({ deck: "cards" }[name] ?? name);
}

// Pictures first, a line each, and the last few moves for whoever wonders where their health went.
export function rulesModalMarkup(game) {
  return modal("rules-overlay", "How to play", `<h2>How to play</h2><ul class="rules-content" tabindex="0" aria-label="The rules">
    ${RULES.map(({ say, pics }) => `<li><span class="l-sum" aria-hidden="true">${pics.map(picture).join("")}</span><p>${say}</p></li>`).join("")}
    <li class="log"><p><b>Your last few moves</b>${game.log.slice(0, 5).map((line) => `<span>${rich(line)}</span>`).join("")}</p></li></ul>`, { close: "close-rules", cls: "rules-modal" });
}

export function confirmRestartMarkup() {
  return modal("confirm-overlay", "Start a new run", `<h2>Start a new run?</h2>
    <p class="modal-copy" id="about">This run will count as given up.</p>
    <div class="choice-list two">
      <button class="px-btn" id="keep-playing"><span>Keep playing</span></button>
      <button class="px-btn primary" id="confirm-restart">${icon("restart")}<span>New run</span></button>
    </div>`);
}

export function confirmResetMarkup() {
  return modal("reset-overlay", "Reset your stats", `<h2>Reset your stats?</h2>
    <p class="modal-copy" id="about">Every run, record and lit castle window goes. There is no way back.</p>
    <div class="choice-list two">
      <button class="px-btn" id="keep-stats"><span>Keep them</span></button>
      <button class="px-btn primary" id="confirm-reset"><span>Reset</span></button>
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
  return modal("end-overlay", title, `<div class="end-scene" aria-hidden="true"><i class="end-view"></i>${art ? tierArt(art.rank) : ""}</div>
    <div><h2 data-name="${title}">${title}</h2>
    <div id="about"><p class="modal-copy">${rich(line)}</p>
    <div class="end-stats">${figures.map(tile).join("")}</div></div>
    <div class="choice-list two">
      <button class="px-btn" id="end-stats">${icon("stats")}<span>Stats</span></button>
      <button class="px-btn primary" id="play-again">${icon("restart")}<span>Play again</span></button>
    </div></div>`, { cls: `end-modal run-end ${won ? "won" : "lost"}` });
}

export const statsModalMarkup = (body) => modal("stats-overlay", "Stats", body, { close: "close-stats", cls: "stats-modal" });

export const lessonDoneMarkup = (body) => modal("lesson-overlay", "Tutorial finished", body, { cls: "end-modal lesson-done" });

// Which tutorial. A run it would end is mentioned first.
export const lessonsMarkup = (lessons, running) => modal("lessons-overlay", "Tutorial", `<h2>Tutorial</h2>
    ${running ? '<p class="modal-copy" id="about">This run will count as given up.</p>' : ""}
    <div class="choice-list">${Object.entries(lessons).map(([kind, { name }]) =>
      `<button class="px-btn wide" id="lesson-${kind}">${icon(kind === "detailed" ? "book" : "sword")}<span>${name}</span></button>`).join("")}</div>`, { close: "close-lessons", cls: "lessons-modal" });
