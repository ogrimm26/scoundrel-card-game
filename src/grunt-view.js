import { GRUNT_CLIPS } from "./grunt-data.js";
import "./grunt.css";

const SHEETS = {
  sword: {
    attack: new URL("./assets/grunt/sword_attack.png", import.meta.url).href,
    death_short: new URL("./assets/grunt/sword_death_short.png", import.meta.url).href,
    death: new URL("./assets/grunt/sword_death.png", import.meta.url).href
  },
  dagger: {
    attack: new URL("./assets/grunt/dagger_attack.png", import.meta.url).href,
    death_short: new URL("./assets/grunt/dagger_death_short.png", import.meta.url).href,
    death: new URL("./assets/grunt/dagger_death.png", import.meta.url).href
  }
};
const QUICK_MS = 320;       // a fight over a new card takes this long in all, attack and death together
export function quicken(frames) {
  const total = frames.reduce((sum, f) => sum + f.ms, 0);
  frames.forEach((f) => { f.ms *= Math.min(1, QUICK_MS / total); });
}
const LAST_HOLD_MS = 400;   // how long the final pile stays before the copy fades out

// Extra markup for a grunt card: the flame and gem on the border, and the animated art in the centre.
export const gruntFrame = () => '<span class="grunt-flame" aria-hidden="true"></span><span class="grunt-gem" aria-hidden="true"></span>';
export const gruntArt = (weapon) => `<span class="grunt-art" aria-hidden="true"><span class="grunt-sprite ${weapon}"></span></span>`;

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const live = new Set();

// Play the grunt's fight on a copy of its card, laid over the spot it was in. The game has already
// moved on: the copy ignores the pointer, and any tap or key press jumps it straight to its last frame.
export function playGruntFight(cardEl, weapon, clips, quick = false) {
  if (!cardEl || !clips.length || reducedMotion()) return;
  const r = cardEl.getBoundingClientRect();
  const ghost = cardEl.cloneNode(true);
  ghost.removeAttribute("data-card");
  ghost.classList.remove("selected");
  ghost.classList.add("grunt-ghost");
  ghost.setAttribute("aria-hidden", "true");
  ghost.tabIndex = -1;
  Object.assign(ghost.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`,
    height: `${r.height}px`, margin: "0", transform: "none" });
  const sprite = ghost.querySelector(".grunt-sprite");
  sprite.classList.add("clip");
  document.body.appendChild(ghost);

  const frames = clips.flatMap((clip) => GRUNT_CLIPS[clip].map((ms, i) => ({ clip, i, ms, n: GRUNT_CLIPS[clip].length })));
  frames[frames.length - 1].ms = LAST_HOLD_MS;
  // Quick: a new card already lies underneath, so the same frames play faster and the copy goes at once.
  if (quick) quicken(frames);
  const drop = () => { clearTimeout(entry.timer); ghost.remove(); live.delete(entry); };
  const entry = { ghost, timer: null, done: false, drop };
  const show = ({ clip, i, n }) => {
    sprite.style.backgroundImage = `url("${SHEETS[weapon][clip]}")`;
    sprite.style.backgroundSize = `calc(48px * var(--a) * ${n}) 100%`;
    sprite.style.backgroundPositionX = `calc(-48px * var(--a) * ${i})`;
  };
  const leave = (delay) => {
    if (quick) { entry.timer = setTimeout(drop, delay); return; }
    entry.done = true;
    clearTimeout(entry.timer);
    entry.timer = setTimeout(() => {
      ghost.classList.add("leaving");
      entry.timer = setTimeout(drop, 260);
    }, delay);
  };
  const step = (k) => {
    show(frames[k]);
    if (k + 1 < frames.length) entry.timer = setTimeout(() => step(k + 1), frames[k].ms);
    else leave(frames[k].ms);
  };
  entry.skip = () => {
    if (quick) return drop();
    if (!entry.done) { show(frames[frames.length - 1]); leave(150); }
  };
  live.add(entry);
  step(0);
}

const skipAll = () => live.forEach((entry) => entry.skip());
export const dropGruntFights = () => live.forEach((entry) => entry.drop());
if (typeof document !== "undefined") {
  document.addEventListener("pointerdown", skipAll, true);
  document.addEventListener("keydown", skipAll, true);
}
