import { createGame, resolveCard, fleeRoom, canFlee, canUndo, rankLabel, isMonster, isPotion, isWeapon } from "./game.js";
import "./style.css";
import { gruntFrame, wakeSkeletons } from "./grunt-view.js";
import { playFight, dropFights, warmFights, tapWasCovered } from "./fight-view.js";
import { potionCardArt } from "./potion-view.js";
import { skeletonArt, tierClips } from "./skeleton.js";
import { tierArt } from "./skeleton-view.js";
import { gothicIndex } from "./gothic.js";
import "./skeleton.css";
import { suitClass, topbarMarkup, hudMarkup, costMarkup, tapLabel, rulesModalMarkup, confirmRestartMarkup, confirmResetMarkup, endModalMarkup,
  statsModalMarkup, menuMarkup, aloud, lessonDoneMarkup, lessonsMarkup, setSwitch, buzzText, soundText, musicText } from "./hud.js";
import { canStrike, tapMode, tapAnswer } from "./arms.js";
import { feelNow, feelPress, hapticsUsable, hapticsEnabled, setHapticsEnabled } from "./haptics.js";
import { SEATS, seatCards, emptySeat } from "./seats.js";
import { updateScene } from "./scene-view.js";
import "./ui.css";
import { captureFx, playFx, endScreenShownAt, steady, warmFx, tapWasBlind, resetFx } from "./fx.js";
import { playSound, shutDoor, soundSupported, soundEnabled, setSoundEnabled } from "./sound.js";
import { musicEnabled, setMusicEnabled, newTrack } from "./music.js";
import { handCues } from "./sounds/strikes.js";
import { pressSound } from "./sounds/table.js";
import { weaponArt } from "./weapon.js";
import { weaponCardArt, wakeWeapons } from "./weapon-view.js";
import "./cards.css";
import { wakeHud, warmHud } from "./hud-view.js";
import { createRecord, loadStats, runsOf } from "./stats.js";
import { createKeeper, RUN_KEY } from "./run.js";
import { createMover, buildOf, cameToDeal } from "./update.js";
import { statsMarkup } from "./stats-view.js";
import { LESSONS, WEAPON, FLEE, tutorialGame } from "./tutorial.js";
import { lessonMarkup, lessonLine, lessonDone, spoken, showStep, clearLesson, hop, forgetHand } from "./tutorial-view.js";
import "./end.css";
import { titleUp, raiseTitle, lowerTitle, goIn, goingIn, showTitleSound } from "./title.js";
import { onBack, backSupported } from "./back.js";
import "./atmosphere.css";   // last, over ui.css and cards.css

const record = createRecord();   // what the Stats page counts
const runs = createKeeper();     // the run under way, kept from one visit to the next
let course = null;      // the tutorial being played (tutorial.js: LESSONS), or null in a real run
let lesson = null;      // its step, or null
let game;
let armed = null;       // the deadly fight that has had its first tap: { id, mode, at, card, foot }
let showMenu = false;
let showLessons = false;   // the choice between the tutorials
let showRules = false;
let showStats = false;
let confirmRestart = false;
let confirmReset = false;  // over the Stats page, which it goes back to
let back = null;           // what Undo goes back to: { game, sheathed }, or null where there is nothing to take back
let undoneAt = -Infinity;
let seasoned = runsOf(loadStats()) > 0;   // a run has ended before, so the dock stops giving hints
let seats = [];
let sheathed = false;   // the weapon is put away: taps fight barehanded
let toggled = false;    // ... and that was the last thing done
let landed = null;      // the scene of a run just picked up, until it is drawn
let dealtAt = 0;        // when cards were last dealt, and which
let dealt = [];
const app = document.querySelector("#app");
pickUp(runs.load());
const stepNow = () => LESSONS[course]?.steps[lesson];

function cardMarkup(card, index) {
  const monster = isMonster(card);
  const tone = card.suit === "♥" || card.suit === "♦" ? "red" : "black";
  const disabled = game.status !== "playing";
  const skeleton = skeletonArt(card);
  const weapon = weaponArt(card);
  const cornerTop = `<span class="corner">${gothicIndex(rankLabel(card.rank), card.suit)}</span>`;
  const cornerBottom = `<span class="corner bottom">${gothicIndex(rankLabel(card.rank), card.suit)}</span>`;
  const open = `<button class="playing-card seat-${index} ${suitClass(card)} ${tone} ${monster ? "monster" : isPotion(card) ? "potion" : "weapon"}${skeleton || weapon ? " skeleton-card" : ""}${weapon ? " weapon-card" : ""}" data-card="${card.id}" style="--i:${index}" ${disabled ? "disabled" : ""} aria-label="${tapLabel(game, card, sheathed)}">${costMarkup(game, card, sheathed)}<i class="card-shade" aria-hidden="true"></i><i class="card-light" aria-hidden="true"></i><i class="card-shine" aria-hidden="true"><b></b></i>`;
  if (skeleton) {
    // Skeleton monsters: the pixel card frame, the animated skeleton centred, gothic indexes.
    const art = tierArt(skeleton.rank);
    return `${open}${gruntFrame()}
    ${cornerTop}
    <span class="card-center">${art}</span>
    ${cornerBottom}
  </button>`;
  }
  if (weapon) return `${open}${cornerTop}<span class="card-center">${weaponCardArt(card)}</span>${cornerBottom}</button>`;
  return `${open}
    ${cornerTop}
    ${potionCardArt(card)}
    ${cornerBottom}
  </button>`;
}

// The page is built once. Each render then rewrites only the parts whose markup changed, so a tap costs
// little and the cards that stay on the table keep moving without a restart.
app.innerHTML = `<div class="part" data-part="top"></div>
  <main class="game-shell">
    <h1 class="sr">Scoundrel</h1>
    <section class="room-table"><div class="room-cards">${'<div class="part" data-part="seat"></div>'.repeat(SEATS)}</div></section>
    <div class="part" data-part="hud"></div>
  </main>
  <div class="part" data-part="dialog"></div>
  <p class="heard" role="status" data-part="heard"></p>`;
const part = name => app.querySelector(`[data-part="${name}"]`);
const places = [...app.querySelectorAll('[data-part="seat"]')];
const shown = new Map();
function show(el, html) {
  if (shown.get(el) === html) return;
  shown.set(el, html);
  el.innerHTML = html;
}

function render() {
  disarm();
  const fxBefore = captureFx();
  const before = seats;
  rememberFocus();
  seats = seatCards(before, game.room);
  const fresh = seats.filter((card, i) => card && card.id !== before[i]?.id).map(card => card.id);
  if (fresh.length) { dealt = fresh; dealtAt = performance.now(); }
  const step = stepNow();
  show(part("top"), step ? lessonMarkup(step) : topbarMarkup(game));
  seats.forEach((card, i) => show(places[i], card ? cardMarkup(card, i) : emptySeat));
  show(part("hud"), hudMarkup(game, canFlee(game) && (!step || step.tap === FLEE), sheathed, toggled, step && lessonLine(step), seasoned, Boolean(back)));
  show(part("dialog"), showMenu ? menuMarkup({ sound: soundNow(), music: soundSupported() ? musicNow() : null, buzz: hapticsUsable() ? hapticsEnabled() : null })
    : confirmReset ? confirmResetMarkup()
    : showStats ? statsModalMarkup(statsMarkup())
    : showLessons ? lessonsMarkup(LESSONS, underWay())
    : showRules ? rulesModalMarkup(game)
    : confirmRestart ? confirmRestartMarkup() : titleUp() ? ""
    : lesson !== null && !step ? lessonDoneMarkup(lessonDone(course))
    : game.status !== "playing" ? endModalMarkup(game, record.ended()) : "");
  wakeWeapons(app);
  wakeSkeletons(app);
  openDialog();
  showLesson(step);
  updateScene(game, landed);
  landed = null;
  if (titleUp()) return;   // the first cards are dealt when the player walks in
  if (lesson === null && !untouched()) part("heard").textContent = aloud(game.log[0]);
  playFx(game, fxBefore, lesson !== null && !step);
  wakeHud(app);
}

// Rewriting a part takes the focus from the button in it. For keyboards and screen readers, put it back on the
// same button, or on the next card when that one is gone.
let focused = null, byKeys = false;
document.addEventListener("keydown", () => { byKeys = true; }, true);
document.addEventListener("pointerdown", () => { byKeys = false; }, true);
function rememberFocus() {
  const el = document.activeElement;
  if (el?.matches(".topbar button, .game-shell button")) focused = { id: el.id, seat: places.findIndex(place => place.contains(el)) };
  else if (!dialogId) focused = null;
}
function restoreFocus() {
  if (app.contains(document.activeElement) || titleUp()) return;
  if (!focused && byKeys) focused = { id: "", seat: 0 };   // in from the opening screen: Tab would otherwise leave the page
  if (!focused) return;
  const cards = [...places.slice(focused.seat), ...places].map(place => place.querySelector("button"));
  const el = focused.id ? document.getElementById(focused.id) : cards.find(Boolean);
  (el && !el.disabled ? el : cards.find(Boolean))?.focus({ preventScroll: true });
}

// While a dialog is open, the game behind it can't be reached and its safe choice has the focus. A second tap of
// a double tap must not land on a dialog that the first one opened, nor on the card behind one that it closed.
const SETTLE_MS = 300;
const CLOSERS = "#close-menu, #close-rules, #close-stats, #close-lessons, #keep-playing, #keep-stats";
const away = () => Boolean(dialogId) || titleUp();   // the game is out of reach and its clock stands still
const OPENED_BY = { "stats-overlay": "title-stats", "reset-overlay": "title-stats", "lessons-overlay": "title-tutorial", "confirm-overlay": "title-new" };   // on the opening screen
let dialogId = null;
let dialogOpenedAt = 0;
let dialogClosedAt = 0;
function openDialog() {
  const overlay = part("dialog").firstElementChild;
  const id = overlay?.id ?? null;
  const same = id === dialogId;
  if (!same) { if (id) dialogOpenedAt = performance.now(); else dialogClosedAt = performance.now(); }
  // Parchment between brass rods. The end of a run or of a lesson has its own music, and shows later than its dialog is made; coming
  // back to it from Stats is only the Stats closing.
  const ending = overlay?.querySelector(".end-modal");
  if (!same && (dialogId || !ending)) playSound(id && !ending ? "open" : "close", { rate: id === "menu-overlay" ? 1.12 : 1 });
  const back = document.getElementById(OPENED_BY[dialogId]) ?? document.getElementById("title-enter");
  shutDoor(Boolean(id) && !ending);
  dialogId = id;
  if (away()) record.pause(); else if (!document.hidden) record.resume();
  app.querySelectorAll(".topbar, .game-shell").forEach(el => { el.inert = away(); });
  document.getElementById("title")?.toggleAttribute("inert", Boolean(id));
  // Back closes what is open. In a run it steps out to the opening screen, where the run waits. There, it leaves.
  const close = overlay?.querySelector(CLOSERS);
  onBack(id ?? (titleUp() ? "title" : "game"), close ? () => close.click() : titleUp() ? null : stepOut);
  if (same) return restoreFocus();
  if (!id && titleUp()) return back.focus({ preventScroll: true });
  if (id) (overlay.querySelector("#keep-playing, #keep-stats, #play-again, .modal-close") ?? overlay.querySelector("button"))?.focus({ preventScroll: true });
  else restoreFocus();
}
app.addEventListener("click", e => {
  if (!e.target.closest(".overlay")) return;
  // An end screen can come into view after its dialog opened: the tap or key that brought it on is not an answer.
  if (performance.now() - endScreenShownAt() < SETTLE_MS) return e.stopPropagation();
  if (e.detail === 0) return;
  if (dialogId === "menu-overlay" && e.target.closest(".menu")) return;   // the menu opens away from the finger
  if (performance.now() - dialogOpenedAt < SETTLE_MS) e.stopPropagation();
}, true);
document.addEventListener("keydown", e => {
  if (e.key === "Escape" || e.key === "Tab") disarm();
  if (e.key === "Escape" && !backSupported()) document.querySelector(CLOSERS)?.click();
  if (titleUp() && !dialogId && !e.repeat && (e.key === "Enter" || e.key === " ") && !e.target.closest?.("button")) { e.preventDefault(); enter(); }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.repeat && e.key.toLowerCase() === "z") { e.preventDefault(); undo(); }
  if (e.key === "Enter" && e.repeat) e.preventDefault();   // a held key must not play on, or answer a dialog
});

// The first tap on a fight that would kill you only wakes the skull on its card (ui.css: .armed). Anything else you do
// puts it back to sleep. The card is changed in place, so its idle and the focus carry on.
function arm(card, mode) {
  disarm();
  const el = document.querySelector(`[data-card="${card.id}"]`);
  const foot = el?.querySelector(".cost");
  armed = { id: card.id, mode, at: performance.now(), card: el, foot: foot?.outerHTML };
  // A swipe can choose the other way to fight than a tap would: then the foot shows that one's price meanwhile.
  if (foot) foot.outerHTML = costMarkup(game, card, sheathed, mode);
  el?.classList.add("armed");
  part("heard").textContent = "Deadly. Again to fight.";
  feelNow("armed");
  playSound("arm", { vary: 0 });
}
function disarm() {
  if (!armed) return;
  const { card, foot } = armed;
  armed = null;
  card?.classList.remove("armed");
  const now = card?.querySelector(".cost");
  if (now && foot) now.outerHTML = foot;
  part("heard").textContent = "";
}

// Fight copies still playing from the last room would cover the new cards.
const clearCopies = dropFights;

// ---- the lesson (tutorial.js, tutorial-view.js): one move at a time, and only the one it shows ----
const UNDO_GUARD_MS = 600;   // Flee comes back where Undo was, and a double tap must not run away
const SKIP_GUARD_MS = 400;   // the end of a double tap must not skip the lesson
let stepAt = 0;
let taught = null;           // the step on show, so that coming back to it doesn't start it over
let byHand = false;          // the lesson's hand is making this move, not the player
let alongside = false;       // the player made the last one
function showLesson(step) {
  if (!step || away()) return clearLesson();
  const fresh = taught !== step;
  taught = step;
  if (fresh) part("heard").textContent = spoken(step);
  showStep(app, game, step, { fresh, alongside, act: () => {
    byHand = true;
    if (step.tap === FLEE) ACTIONS[FLEE](); else play(step.tap, { mode: step.swipe ? "bare" : null });
    byHand = false;
  } });
}
// Whether the lesson lets this move through. Any other makes the hand show its own again.
function allowed(tap, mode = null) {
  if (lesson === null) return true;
  const step = stepNow();
  if (step?.tap === tap && (!step.swipe || mode === "bare")) return true;
  hop();
  return false;
}
function nextStep() {
  if (lesson === null) return;
  lesson += 1;
  alongside = !byHand;
  stepAt = performance.now();
}

// Play a card at once. A monster is struck with the weapon or fought barehanded; only a fight that would
// kill the player waits for a second tap. The game state moves on immediately, and the skeleton's attack and
// death then play on a copy of its card that ignores the pointer, so input is never blocked.
function play(cardId, { mode = null, at = performance.now() } = {}) {
  const card = game.room.find(c => c.id === cardId);
  if (!card || game.status !== "playing" || !allowed(cardId, mode) || overtaken()) return;
  if (!isMonster(card)) {
    toggled = false;
    const before = game, away = sheathed;
    if (isWeapon(card)) sheathed = false;
    game = resolveCard(game, cardId);
    moved(before, away);
    if (game.roomsCleared > before.roomsCleared) clearCopies();
    render();
    return;
  }
  if (lesson !== null && !stepNow().swipe) mode = null;   // a swipe is a tap here
  const used = (mode ?? tapMode(game, card, sheathed)) === "weapon" && canStrike(game, card) ? "weapon" : "bare";
  const answer = tapAnswer(game, card, used, armed, at);
  if (answer === "arm") arm(card, used);
  if (answer !== "play") return;
  disarm();
  toggled = false;
  steady();
  const cardEl = document.querySelector(`[data-card="${cardId}"]`);
  const before = game;
  game = resolveCard(game, cardId, used);
  moved(before);
  const refilled = game.roomsCleared > before.roomsCleared && game.room.length > 0;   // a new card lies in its place
  if (refilled) clearCopies();
  playFight(cardEl, card.rank, tierClips(before, game, card), refilled);
  render();
}

// ---- the run, kept in this browser (run.js) ----
const standing = () => ({ ms: record.time(), sheathed });
const keep = () => { record.save(); runs.save(standing()); };
// A move was played. A lesson's is neither counted nor kept, nor can it be taken back. wasSheathed: whether the weapon was away before it.
function moved(before, wasSheathed = sheathed) {
  back = lesson === null && canUndo(before, game) ? { game: before, sheathed: wasSheathed } : null;
  record.move(before, game);
  runs.move(before, game, standing());
  if (lesson === null && game.status !== "playing") mover.look();
  nextStep();
}
// Takes back the first card played in this room, as if it had never been touched.
function undo() {
  if (!back || lesson !== null || away() || overtaken()) return;
  const after = game;
  clearCopies();
  ({ game, sheathed } = back);
  back = null;
  toggled = false;
  undoneAt = performance.now();
  record.undo(game, after);
  runs.undo(standing());
  render();
  part("heard").textContent = "Taken back.";
}
// Goes on with a run that was kept, just as it was left. With null there is none, and nothing has been played yet.
function pickUp(run) {
  course = lesson = null;
  game = run?.game ?? createGame();
  seats = run?.seats ?? [];
  landed = run?.scene ?? null;
  sheathed = run?.sheathed ?? false;
  back = run?.back ? { game: run.back, sheathed } : null;
  toggled = false;
  record.pickUp(run);
}
// Another tab, or the app beside the browser, has changed what is kept: it went on with this run, ended it, or began one. Then
// this page takes over how things stand, on the opening screen. Whether it had to.
function follow() {
  if (!runs.stale()) return false;
  const run = runs.load();
  if (!run && (lesson !== null || !underWay())) return false;
  resetFx();
  pickUp(run);
  showMenu = showRules = showStats = showLessons = confirmRestart = confirmReset = false;
  stepOut();
  return true;
}
// A lesson and an end screen are this page's own, and are left alone until the next run.
const overtaken = () => lesson === null && game.status === "playing" && !goingIn() && follow();

// ---- the opening screen (title.js) ----
const underWay = () => game.status === "playing" && !untouched();
const soundNow = () => soundSupported() ? soundEnabled() : null;
const musicNow = () => soundEnabled() && musicEnabled();   // no music without sound
function openTitle(first = false) {
  raiseTitle(app, { running: underWay(), wins: loadStats().won, sound: soundNow(), first });
}
function stepOut() {
  if (lesson !== null && !stepNow()) pickUp(null);   // a lesson that is over is nothing to go on with
  clearCopies();
  if (!underWay()) resetFx();   // the song, the shaking and the ash of a run that is over stay behind the gate
  part("heard").textContent = "";
  openTitle();
  render();
  moveOn();
}
// Through the gate, to the run that waits there or to a new one. A second tap doesn't wait for the picture.
function enter(kind = null) {
  if (!goingIn() && lesson === null && follow() && kind) return;   // a lesson would end a run that this page knew nothing of
  const resumes = underWay() && !kind;
  if (resumes) runs.claim(standing());
  else if (!goingIn()) newTrack();   // its song sets out with the player
  const arrive = resumes ? render : () => newRun(kind, true);
  goIn(() => { arrive(); dialogClosedAt = performance.now(); });   // the rest of a double tap is not a move
}

// kind: the tutorial to play, or null for a real run. drawn: whether its song has been drawn already.
function newRun(kind = null, drawn = false) {
  if (follow()) return;   // a run waits that this page knew nothing of
  if (!drawn) newTrack();
  clearCopies();
  lowerTitle();
  seasoned = runsOf(loadStats()) > 0;
  course = kind;
  lesson = kind ? 0 : null;
  stepAt = performance.now();
  taught = null;
  alongside = false;
  forgetHand();
  part("heard").textContent = "";
  game = kind ? tutorialGame(kind) : createGame();
  record.start(!kind);
  runs.deal(kind ? null : game);
  sheathed = toggled = false;
  back = null;
  confirmRestart = confirmReset = showStats = showMenu = showLessons = false;
  seats = [];
  render();
}

const SWIPE_PX = 48;
const UNSEEN_MS = 200;   // the second tap of a double tap must not play a card that was dealt under the finger
const PINCH_PX = 16, PINCH_MS = 250;
const presses = new Map();   // the fingers that are down, and the card under each, if it may be played

app.addEventListener("pointerdown", e => {
  if (goingIn()) return enter();
  const id = e.target.closest("[data-card]")?.dataset.card;
  if (armed && id !== armed.id) disarm();
  const unseen = tapWasCovered() || tapWasBlind() || performance.now() - dialogClosedAt < UNSEEN_MS
    || (dealt.includes(id) && performance.now() - dealtAt < UNSEEN_MS);
  if (e.isPrimary) presses.clear();   // the first finger down: any other still in here was lost
  if (e.button === 0) presses.set(e.pointerId, { id: unseen ? null : id, x: e.clientX, y: e.clientY, at: performance.now() });
});
window.addEventListener("pointercancel", e => { presses.delete(e.pointerId); });
// Cards act when the finger lifts, with no wait for the browser's click. Up to SWIPE_PX of slip is still a tap.
window.addEventListener("pointerup", e => {
  const press = presses.get(e.pointerId);
  if (!press) return;
  presses.delete(e.pointerId);
  const { id, x, y, at } = press;
  const dx = e.clientX - x, dy = e.clientY - y;
  // Two fingers that move, or that stay down, are a pinch: what lies under them is not played. Two quick thumbs are two taps.
  if (presses.size && (Math.max(Math.abs(dx), Math.abs(dy)) > PINCH_PX || performance.now() - at > PINCH_MS)) return presses.clear();
  if (!id || away()) return;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PX) return play(id, { at });
  const monster = "♠♣".includes(id[0]);
  if (monster && Math.abs(dx) > Math.abs(dy)) play(id, { mode: dx > 0 ? "weapon" : "bare", at });
  else if (!monster && -dy > Math.abs(dx)) play(id);
});

const closeDialog = () => {
  showMenu = showRules = showStats = showLessons = confirmRestart = confirmReset = false;
  render();
};
const untouched = () => game.status === "playing" && game.roomsCleared === 0 && game.actionsThisRoom === 0 && !game.fledLastRoom;
const turnSound = on => { setSoundEnabled(on); if (on) playSound("hello", { vary: 0 }); feelNow(on ? "on" : "off"); };
const showSounds = () => {
  setSwitch(document.getElementById("sound-switch"), soundEnabled(), soundText(soundEnabled()));
  setSwitch(document.getElementById("music-switch"), musicNow(), musicText(musicNow()));
};
const askLesson = () => { showMenu = false; showLessons = true; render(); };
function startLesson(kind) {
  if (!titleUp()) return newRun(kind);
  closeDialog();   // the castle is behind it, and the way in leads to the lesson
  enter(kind);
}
// A newer version comes in from the opening screen, where nobody is doing anything and nothing would be lost, or in place of the
// next deal: some players never see the opening screen again (update.js).
const mover = createMover({ here: buildOf(document.querySelector('script[type="module"][src]')?.outerHTML) });
const quiet = () => titleUp() && !goingIn() && !dialogId && !document.hidden && !document.querySelector(".pressed") && lesson === null && (!underWay() || runs.kept());
async function moveOn() {
  if (!quiet()) return;
  await mover.look();
  if (quiet()) mover.move();
}
// It was looked for a while ago, when the last run ended. The connection may be gone since, and then the worker must be there to answer.
const moveOnToDeal = () => Boolean(navigator.serviceWorker?.controller) && mover.move(true);
const keepStats = () => { confirmReset = false; render(); };
const ACTIONS = {
  "weapon-btn": () => { if (allowed(WEAPON)) { sheathed = !sheathed; toggled = true; feelNow(sheathed ? "sheathe" : "draw"); handCues(game, sheathed).forEach(({ name, ...how }) => playSound(name, how)); nextStep(); keep(); render(); } },
  "flee-btn": () => {
    if (performance.now() - undoneAt < UNDO_GUARD_MS || !allowed(FLEE) || overtaken()) return;
    clearCopies();
    toggled = false;
    const before = game;
    game = fleeRoom(game);
    moved(before);
    render();
  },
  "undo-btn": undo,
  "skip-lesson": () => { if (performance.now() - stepAt > SKIP_GUARD_MS) newRun(); },
  "menu-btn": () => { if (performance.now() - dialogClosedAt < SETTLE_MS) return; showMenu = true; render(); },
  "close-menu": closeDialog, "menu-overlay": closeDialog,
  "stats-btn": () => { record.save(); showMenu = false; showStats = true; render(); },
  "end-stats": () => { showStats = true; render(); },
  "reset-stats": () => { confirmReset = true; render(); },
  "keep-stats": keepStats, "reset-overlay": keepStats,
  "confirm-reset": () => {
    record.reset();
    seasoned = false;
    confirmReset = false;
    if (titleUp()) openTitle();   // its windows go dark
    render();
  },
  "rules-btn": () => { showMenu = false; showRules = true; render(); },
  "sound-switch": () => {
    turnSound(!soundEnabled());
    showSounds();
  },
  "music-switch": () => {
    const on = !musicNow();
    if (on && !soundEnabled()) turnSound(true);
    else playSound(on ? "switch_on" : "switch_off", { vary: 0 });
    setMusicEnabled(on);
    showSounds();
  },
  "buzz-switch": () => {
    const on = !hapticsEnabled();
    setHapticsEnabled(on);
    setSwitch(document.getElementById("buzz-switch"), on, buzzText(on));
    playSound(on ? "switch_on" : "switch_off", { vary: 0 });
    if (on) feelNow("on");
  },
  "title-enter": () => enter(), "title-tutorial": askLesson,
  "tutorial-btn": askLesson, "lesson-simplified": () => startLesson("simplified"), "lesson-detailed": () => startLesson("detailed"),
  "title-new": () => {
    if (lesson !== null) return newRun();   // a lesson isn't counted, so there is nothing to ask
    confirmRestart = true;
    render();
  },
  "title-stats": () => { record.save(); showStats = true; render(); },
  "title-sound": () => { turnSound(!soundEnabled()); showTitleSound(soundEnabled()); },
  "title-btn": () => { showMenu = false; stepOut(); },
  "restart-btn": () => { if (untouched()) return newRun(); showMenu = false; confirmRestart = true; render(); },
  "confirm-restart": () => newRun(), "play-again": () => { if (!moveOnToDeal()) newRun(); }, "first-run": () => newRun(),
  "close-rules": closeDialog, "close-stats": closeDialog, "close-lessons": closeDialog, "lessons-overlay": closeDialog, "stats-overlay": closeDialog, "keep-playing": closeDialog,
  "rules-overlay": closeDialog, "confirm-overlay": closeDialog   // the dimmed backdrop
};
app.addEventListener("click", e => {
  const button = e.target.closest("button");
  if (button?.dataset.card) return e.detail === 0 ? play(button.dataset.card, { mode: stepNow()?.swipe ? "bare" : null }) : undefined;   // keyboard and screen readers
  // Anywhere on the castle is the way in.
  if (!button && e.target.closest("#title")) return e.target.closest(".t-menu") ? undefined : enter();
  if (e.detail && ["flee-btn", "undo-btn", "weapon-btn"].includes(button?.id) && performance.now() - dialogClosedAt < UNSEEN_MS) return;
  ACTIONS[button ? button.id : e.target.id]?.();
});

// Every button goes down the moment it is touched, before the finger lifts.
const press = e => {
  const button = e.target.closest?.("button:not(:disabled)");
  if (!button) return;
  button.classList.add("pressed");
  playSound(pressSound(button));
  if (!button.dataset.card) feelPress();   // a card answers as it is played
};
const release = () => document.querySelectorAll(".pressed").forEach(el => el.classList.remove("pressed"));
document.addEventListener("pointerdown", press, true);
document.addEventListener("pointerup", release, true);
document.addEventListener("pointercancel", release, true);

// The clock for the time played stands still while the page is out of sight, and what it has is saved then: a phone
// may close a hidden page without another word.
const onTouch = () => record.touch();
document.addEventListener("pointerdown", onTouch, true);
document.addEventListener("keydown", onTouch, true);
const rest = () => { record.pause(); keep(); };
const wake = () => {
  if (document.hidden) return;
  overtaken();
  if (!away()) record.resume();
  moveOn();
};
document.addEventListener("visibilitychange", () => { if (document.hidden) rest(); else wake(); });
window.addEventListener("pagehide", rest);
window.addEventListener("pageshow", (e) => { if (e.persisted) wake(); });
window.addEventListener("storage", (e) => { if (e.key === RUN_KEY || e.key === null) overtaken(); });

openTitle(true);
render();
if (cameToDeal() && !underWay()) enter();
warmFights();
warmFx();
warmHud();

// Once opened, the game also starts with no connection (sw.js, made by vite.config.js).
if (import.meta.env?.PROD && "serviceWorker" in navigator) window.addEventListener("load", () => { navigator.serviceWorker.register("./sw.js").catch(() => {}); });
