import { GRUNT_CLIPS } from "./grunt-data.js";
import { quicken } from "./grunt-view.js";
import { TIER_CLIPS, TIER_HIT, TIER_QUICK } from "./skeleton-data.js";
import { keyFrames } from "./skeleton.js";

// Sheets for ranks 6 to A: 48x48 frames in one row. Idle: four frames, played like the grunt's idle.
// Attack, full death and short death: frame timings in skeleton-data.js (generated with the sheets).
const RANKS = [6, 7, 8, 9, 10, 11, 12, 13, 14];
const sheet = (rank, clip) => new URL(`./assets/skeleton/rank_${String(rank).padStart(2, "0")}_${clip}.png`, import.meta.url).href;
const SHEETS = Object.fromEntries(RANKS.map((rank) => [rank, {
  idle: sheet(rank, "idle"), attack: sheet(rank, "attack"), death: sheet(rank, "death"), death_short: sheet(rank, "death_short")
}]));
export const TIER_IDLE_MS = GRUNT_CLIPS.idle.reduce((a, b) => a + b, 0);
const LAST_HOLD_MS = 400;   // how long the final pile stays before the copy fades out, as for the grunt

export const tierArt = (rank) => `<span class="grunt-art" aria-hidden="true"><span class="grunt-sprite tier" data-rank="${rank}" style="background-image:url('${SHEETS[rank].idle}')"></span></span>`;

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const live = new Set();

// Play a tier skeleton's attack and death on a copy of its card, laid over the spot it was in, exactly
// like the grunt: the game has already moved on, the copy ignores the pointer, and any tap or key press
// jumps it straight to its last frame.
export function playTierFight(cardEl, clips, quick = false) {
  if (!cardEl || !clips.length || reducedMotion()) return;
  const sprite0 = cardEl.querySelector(".grunt-sprite.tier");
  const rank = Number(sprite0?.dataset.rank);
  if (!SHEETS[rank]) return;
  const r = cardEl.getBoundingClientRect();
  const ghost = cardEl.cloneNode(true);
  ghost.removeAttribute("data-card");
  ghost.classList.add("grunt-ghost");
  ghost.setAttribute("aria-hidden", "true");
  ghost.tabIndex = -1;
  Object.assign(ghost.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`,
    height: `${r.height}px`, margin: "0", transform: "none" });
  const sprite = ghost.querySelector(".grunt-sprite");
  sprite.classList.add("clip");
  document.body.appendChild(ghost);

  const timing = TIER_CLIPS[rank];
  let frames = clips.flatMap((clip) => timing[clip].map((ms, i) => ({ clip, i, ms, n: timing[clip].length })));
  frames[frames.length - 1].ms = LAST_HOLD_MS;
  // Quick: a new card already lies underneath, so the same frames play faster and the copy goes at once.
  if (quick) {
    quicken(frames);
    if (TIER_QUICK[rank]) frames = keyFrames(frames, TIER_QUICK[rank], TIER_HIT[rank].frame);
    ghost.classList.add("quick");
  }
  const drop = () => { clearTimeout(entry.timer); ghost.remove(); live.delete(entry); };
  const entry = { ghost, timer: null, done: false, drop };
  const hit = TIER_HIT[rank];
  if (hit) ghost.dataset.tier = hit.tier;
  // Restart a CSS effect even if the same class was added earlier in this clip.
  const kick = (cls) => {
    ghost.classList.remove("tier-hit-soldier", "tier-hit-commander", "tier-hit-tyrant", "tier-thud");
    void ghost.offsetWidth;
    ghost.classList.add(cls);
  };
  const show = ({ clip, i, n }) => {
    sprite.style.backgroundImage = `url("${SHEETS[rank][clip]}")`;
    sprite.style.backgroundSize = `calc(48px * var(--a) * ${n}) 100%`;
    sprite.style.backgroundPositionX = `calc(-48px * var(--a) * ${i})`;
    // The blow lands: the art pops toward the player and shakes, harder for higher tiers.
    if (clip === "attack" && hit && i === hit.frame) kick(`tier-hit-${hit.tier}`);
    // The killing blow shakes the card again (the sheet's first frame is a drawn white flash).
    if (clip === "death" && hit && i === 1) kick(`tier-hit-${hit.tier}`);
    // A small thud when the skull lands: frame 8 of the full death, frame 5 of the short one.
    if ((clip === "death" && i === 8) || (clip === "death_short" && i === 5)) kick("tier-thud");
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
export const dropTierFights = () => live.forEach((entry) => entry.drop());
if (typeof document !== "undefined") {
  document.addEventListener("pointerdown", skipAll, true);
  document.addEventListener("keydown", skipAll, true);
}
