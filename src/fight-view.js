import { canFlash } from "./fx-flash.js";
import { fightShots, blowKind, attackFrames, SHEET_FRAMES, BLOW_SHEETS } from "./fight.js";
import { RANKS, tierSheets } from "./skeleton-view.js";
import "./fight.css";

// Plays a skeleton's fight on a copy of its card, laid over the spot it was in. The game has already moved on: the
// copy ignores the pointer, and any tap or key press ends it. The one that felled you stays where it stands until the next run.
const blowSheet = (kind) => new URL(`./assets/fx/blow_${kind}.png`, import.meta.url).href;
const BLOWS = Object.fromEntries(["dagger", "sword", "soldier", "spear", "greatsword"].map((kind) => [kind, blowSheet(kind)]));
const FLARE = new URL("./assets/fx/flare.png", import.meta.url).href;   // drawn by fight.css
const TIERS = { dagger: "grunt", sword: "grunt", soldier: "soldier", spear: "commander", greatsword: "tyrant" };
const GONE_MS = 40;                       // the effects take their own copy of it as soon as it leaves (fx.js: defeat)

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const live = new Set();
let covered = false;
const warm = [];                          // kept, so the browser keeps the unpacked pictures too

// Fetches and unpacks what is only seen in a fight before the first one, or a skeleton could be blank for its whole attack.
export function warmFights() {
  if (warm.length || typeof Image === "undefined") return;
  const sheets = RANKS.flatMap((rank) => Object.values(tierSheets(rank)));
  [...Object.values(BLOWS), FLARE, ...sheets].forEach((src) => { const im = new Image(); im.src = src; im.decode?.()?.catch?.(() => {}); warm.push(im); });
}

export function playFight(cardEl, rank, clips, quick = false) {
  const sprite0 = cardEl?.querySelector(".grunt-sprite");
  if (!sprite0 || !clips.length || reducedMotion()) return;
  const kind = blowKind(rank), sheets = tierSheets(rank);
  const r = cardEl.getBoundingClientRect();
  const ghost = cardEl.cloneNode(true);
  ghost.removeAttribute("data-card");
  ghost.classList.add("grunt-ghost");
  if (quick) ghost.classList.add("quick");
  ghost.dataset.tier = TIERS[kind];
  ghost.setAttribute("aria-hidden", "true");
  ghost.tabIndex = -1;
  Object.assign(ghost.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`,
    height: `${r.height}px`, margin: "0", transform: "none" });
  const sprite = ghost.querySelector(".grunt-sprite");
  sprite.classList.add("clip");
  // The blow's big effect: one layer behind the figure and one in front, over the card's frame.
  const blows = ["behind", "before"].map((side) => {
    const el = document.createElement("span");
    el.className = `blow ${side}`;
    el.style.backgroundImage = `url("${BLOWS[kind]}")`;
    el.style.setProperty("--w", BLOW_SHEETS[kind].w);
    el.style.setProperty("--n", BLOW_SHEETS[kind].frames);
    el.hidden = true;
    sprite.insertAdjacentElement(side === "behind" ? "beforebegin" : "afterend", el);
    return el;
  });
  // An elite's alcove goes black for a moment as your strike lands, and light rushes in at it (fight.css).
  const flare = rank >= 10 ? document.createElement("span") : null;
  if (flare) {
    flare.className = "flare";
    ghost.prepend(flare);
  }
  document.body.appendChild(ghost);

  const shots = fightShots(rank, clips, quick);
  const count = (clip) => clip === "attack" ? attackFrames(rank) : SHEET_FRAMES[clip];
  // Restart a CSS effect even if the same class was added earlier in this fight.
  const kick = (cls) => {
    ghost.classList.remove("fight-wind", "fight-hit", "fight-struck", "fight-thud");
    void ghost.offsetWidth;
    ghost.classList.add(cls);
  };
  const show = ({ clip, i, fx, moment, at }) => {
    sprite.style.backgroundImage = `url("${sheets[clip]}")`;
    sprite.style.backgroundSize = `calc(48px * var(--a) * ${count(clip)}) 100%`;
    sprite.style.backgroundPositionX = `calc(-48px * var(--a) * ${i})`;
    blows.forEach((el) => { el.hidden = fx === null; if (fx !== null) el.style.setProperty("--i", fx); });
    if (clip === "attack" && at === 0 && !quick && rank < 14) kick("fight-wind");   // the tyrant only turns, on his heel
    if (moment === "hit") kick("fight-hit");
    if (moment === "struck") { if (flare) flare.hidden = !canFlash(); kick("fight-struck"); }   // it fills the card, so it counts as a big flash
    // The skull lands: frame 8 of the full death, frame 5 of the short one.
    if ((clip === "death" && i === 8) || (clip === "death_short" && i === 5)) kick("fight-thud");
  };

  // Every shot is timed from the start, not from the one before, so late timers never add up and the effects stay in step.
  const t0 = performance.now();
  const drop = () => { clearTimeout(entry.timer); ghost.remove(); live.delete(entry); };
  const entry = { ghost, timer: null, shot: 0, done: false, drop };
  const leave = () => {
    if (quick) return drop();
    entry.done = true;
    if (!clips.some((clip) => clip !== "attack")) return;
    ghost.classList.add("leaving");
    entry.timer = setTimeout(drop, GONE_MS);
  };
  const step = (k) => {
    if (k >= shots.length) return leave();
    entry.shot = k;
    show(shots[k]);
    entry.timer = setTimeout(() => step(k + 1), Math.max(0, shots[k].at + shots[k].ms - (performance.now() - t0)));
  };
  // A tap ends it: a skeleton that you beat goes white where it stands, and the effects crumble it (fx.js).
  entry.skip = () => {
    if (entry.done) return;
    clearTimeout(entry.timer);
    const struck = shots.findIndex((s) => s.moment === "struck");
    if (struck < 0) show({ ...shots.at(-1), fx: null });
    else if (entry.shot < struck) show(shots[struck]);
    if (quick) return drop();
    leave();
  };
  live.add(entry);
  step(0);
}

export const dropFights = () => live.forEach((entry) => entry.drop());

// A tap or a key ends every fight that is still playing. The effects call this first thing in their own listener
// (fx.js: skipFx), because they take a copy of the skeleton as it then stands. A copy may still cover the card dealt
// beneath it: whether this tap was on one is noted here, before the copy goes, so main.js can leave that card alone.
export const tapWasCovered = () => covered;
export function skipFights(e) {
  covered = e?.type === "pointerdown" && [...live].some(({ ghost }) => {
    const r = ghost.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  });
  live.forEach((entry) => entry.skip());
}
