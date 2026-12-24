// The tutorials on the screen (tutorial.js says what is in them). Simplified: the hand that shows each tap, the pictures and few
// words where the top bar is, and the light on what matters. Detailed, whose steps have no pictures: the text there, and a pointer. It draws over the game and changes nothing in it; main.js plays the moves.
import { rankLabel } from "./game.js";
import { gothicText } from "./gothic.js";
import { icon, rich, faceMarkup, costMarkup } from "./hud.js";
import { weaponIcon } from "./weapon-view.js";
import { playSound } from "./sound.js";
import { pressSound } from "./sounds/table.js";
import { FLEE, GOAL, LESSON_MS, patience, stakes } from "./tutorial.js";
import "./tutorial.css";

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const SIGNS = ["to", "less", "makes", "yes", "no"];   // src/assets/ui/signs.png, left to right
const number = (n, cls = "") => `<span class="l-num ${cls}">${gothicText(String(n))}</span>`;

// One picture of a sum: a card ("♠-9"), health lost or won ("-3", "+7"), a sign, or a thing.
export function picture(name) {
  const [, suit, rank] = /^([♠♣♥♦])-(\d+)$/.exec(name) ?? [];
  if (suit === "♠" || suit === "♣") return `<span class="l-pic">${faceMarkup({ suit, rank: +rank }, false)}${number(rankLabel(+rank))}</span>`;
  if (suit === "♦") return `<span class="l-pic">${weaponIcon({ suit, rank: +rank })}${number(rank, "red")}</span>`;
  if (suit === "♥") return `<span class="l-pic">${icon("potion")}${number(rank, "red")}</span>`;
  if (/^[-+]\d+$/.test(name)) return `<span class="l-pic cost ${name[0] === "-" ? "hurts" : "heals"}"><i class="hp-heart"></i>${gothicText(name.slice(1))}</span>`;
  if (/^\d+$/.test(name)) return number(name);
  if (SIGNS.includes(name)) return `<i class="l-sign" style="--k:${SIGNS.indexOf(name)}"></i>`;
  if (name === "gone") return '<i class="l-gone"></i>';
  return icon({ deck: "cards" }[name] ?? name);
}
const lines = ({ say, pics }) => `<span class="l-sum" aria-hidden="true">${pics.map(picture).join("")}</span><span class="l-say">${say}</span>`;

// It stands in the top bar's place, so the rest of the screen is the one the player will use. Held sideways a phone has
// no room there, and the dock shows it instead (tutorial.css). The two are filled in by tell().
export const lessonMarkup = (step) => `<header class="topbar lesson ${step.pics ? "shown" : "told"} panel">${step.pics ? '<span class="tell"></span>' : `<p>${rich(step.say)}</p>`}
  <button class="px-btn" id="skip-lesson"><span>Skip</span></button></header>`;
export const lessonLine = (step) => step.pics ? '<span class="goal">Clear all 44 cards to win.</span><span class="tell"></span>'
  : `<span class="goal">${GOAL}</span><span class="say">${rich(step.say)}</span>`;

// What a screen reader hears of a step, all at once.
export const spoken = ({ lead, say, tap, swipe, pics }) => {
  if (!pics) return say;
  const [, suit, rank] = /^(.)-(\d+)$/.exec(tap) ?? [];
  const what = suit ? `the ${{ 11: "jack", 12: "queen", 13: "king", 14: "ace" }[rank] ?? rank} of ${{ "♠": "spades", "♣": "clubs", "♥": "hearts", "♦": "diamonds" }[suit]}` : "Flee";
  return `${lead ? `${lead.say} ` : ""}${say} ${swipe ? "Fight" : suit ? "Play" : "Press"} ${what}${swipe ? " barehanded" : ""}.`;
};

let app = null, hand = null, timers = [];
let now = null;                 // the step on show: { step, el, act }
let from = null;                // where the hand last was, so it comes from there
const wait = (ms, fn) => { timers.push(setTimeout(fn, ms)); };
const target = (tap) => document.getElementById(tap) ?? app.querySelector(`[data-card="${tap}"]`);

function tell(what) { app.querySelectorAll(".tell").forEach((el) => { el.innerHTML = lines(what); }); }
function light(lit) { app.querySelectorAll(".playing-card").forEach((el) => el.classList.toggle("unlit", !lit.includes(el.dataset.card))); }

// Takes the hand and the lights off. The next step puts them where they belong.
export function clearLesson() {
  timers.forEach(clearTimeout);
  timers = [];
  hand?.remove();
  hand = now = null;
  app?.querySelectorAll(".pointer").forEach((el) => el.remove());
  app?.querySelectorAll(".pointed,.unlit,.look,.stake").forEach((el) => el.classList.remove("pointed", "unlit", "look", "stake"));
}

// Shows a step. fresh: it has just begun, so the move before it gets its moment first. alongside: the player made that move.
// act plays the step's move. Taps are never held back meanwhile.
export function showStep(root, game, step, { fresh, alongside, act }) {
  app = root;
  clearLesson();
  if (!step.pics) return point(target(step.tap));
  now = { step, el: null, act, alongside };
  const still = reducedMotion();
  const lead = fresh ? step.lead : null;
  tell(lead ?? step);
  if (lead?.lit) wait(still ? 0 : LESSON_MS.settle, () => light(lead.lit));
  const arrive = () => {
    if (lead) tell(step);
    light([step.tap, ...(step.lit ?? [])]);
    now.el = target(step.tap);
    if (!now.el) return;
    now.el.classList.add("pointed");
    // A card's foot has the price of a tap. This one is to be swiped, so it shows that price instead.
    if (step.swipe) now.el.querySelector(".cost").outerHTML = costMarkup(game, game.room.find((c) => c.id === step.tap), false, "bare");
    for (const where of step.look ?? []) app.querySelector(where)?.classList.add("look");
    stake(game, stakes(game, step));
    raiseHand(still);
    // With less motion asked for, nothing moves by itself either: the hand only points.
    if (!still) wait(patience(alongside), demonstrate);
  };
  if (still && !lead) arrive(); else wait(lead ? LESSON_MS.lead : fresh ? LESSON_MS.settle : 120, arrive);
}

// Detailed: a brass pointer over the one thing to tap, at once.
function point(el) {
  el?.classList.add("pointed");
  el?.insertAdjacentHTML("beforeend", '<i class="pointer" aria-hidden="true"></i>');
}

// The pips the move will take, or fill, blink.
function stake(game, change) {
  if (!change) return;
  const [a, b] = change < 0 ? [game.health + change, game.health] : [game.health, game.health + change];
  [...app.querySelectorAll(".pip")].slice(Math.max(0, a), b).forEach((pip) => pip.classList.add("stake"));
}

const snap = (v) => Math.round(v / 2) * 2;
function spot() {
  const r = now.el.getBoundingClientRect(), card = now.el.matches(".playing-card");
  // Beside the figure and clear of the price on the card's foot.
  return { x: snap(r.left + r.width * (!card ? 0.6 : now.step.swipe ? 0.76 : 0.72)), y: snap(r.top + (card ? Math.min(r.height * 0.4, r.height - 140) : r.height * 0.55)) };
}
function raiseHand(still) {
  const at = spot();
  hand = document.createElement("i");
  hand.className = `hand${now.step.swipe ? " swipes" : ""}`;
  hand.setAttribute("aria-hidden", "true");
  hand.innerHTML = "<u></u><b></b>";
  Object.assign(hand.style, { left: `${at.x}px`, top: `${at.y}px` });
  app.append(hand);
  const start = from ?? { x: at.x + 40, y: window.innerHeight + 10 };
  from = at;
  if (still) return;
  const dx = start.x - at.x, dy = start.y - at.y;
  hand.animate([1, .55, .25, .08, -.03, 0].map((k) => ({ transform: `translate(${snap(dx * k)}px,${snap(dy * k)}px)`, easing: "step-end" })), { duration: 240 });
}
window.addEventListener("resize", () => {
  if (!hand || !now?.el) return;
  from = spot();
  Object.assign(hand.style, { left: `${from.x}px`, top: `${from.y}px` });
});

// Nobody has tapped, so the hand plays the move. Not while the page is out of sight, nor under a finger that is just coming down.
function demonstrate() {
  if (document.hidden || app.querySelector(".pressed")) return wait(600, demonstrate);
  const { step, el, act } = now;
  restart(hand, "plays");
  wait(step.swipe ? LESSON_MS.swipe : 0, () => { el.classList.add("pressed"); playSound(pressSound(el)); });
  wait((step.swipe ? LESSON_MS.swipe : 0) + LESSON_MS.press, () => { el.classList.remove("pressed"); act(); });
}
function restart(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}
// A tap anywhere else: the hand hops, and shows it once more. So does the pointer.
export function hop() {
  const el = hand ?? app?.querySelector(".pointer");
  if (el) restart(el, "hop");
}
// The next lesson's hand comes in from below again.
export function forgetHand() { from = null; }

const DONE = {
  simplified: `<span class="end-emblem l-sum">${icon("cards")}${number(44)}${picture("to")}${icon("flee")}</span>
    <h2>Your turn</h2>
    <p class="modal-copy">Clear all 44 cards. Stay alive.</p>
    <div class="choice-list"><button class="px-btn primary wide" id="first-run">${icon("sword")}<span>Start a real run</span></button></div>`,
  detailed: `<span class="end-emblem">${icon("sword")}</span>
    <h2>You know the rules</h2>
    <p class="modal-copy">Clear all 44 cards and you get out alive. Most runs don't. The next one is shuffled, and it counts.</p>
    <div class="choice-list"><button class="px-btn primary wide" id="first-run">${icon("restart")}<span>Start a real run</span></button></div>`
};
export const lessonDone = (kind) => DONE[kind];
