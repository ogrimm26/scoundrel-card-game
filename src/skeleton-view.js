import { GRUNT_CLIPS } from "./grunt-data.js";
import { TIER_CLIPS, TIER_HIT } from "./skeleton-data.js";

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
export function playTierFight(cardEl, clips) {
  if (!cardEl || !clips.length || reducedMotion()) return;
  const sprite0 = cardEl.querySelector(".grunt-sprite.tier");
  const rank = Number(sprite0?.dataset.rank);
  if (!SHEETS[rank]) return;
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

  const timing = TIER_CLIPS[rank];
  const frames = clips.flatMap((clip) => timing[clip].map((ms, i) => ({ clip, i, ms, n: timing[clip].length })));
  frames[frames.length - 1].ms = LAST_HOLD_MS;
  const entry = { ghost, timer: null, done: false };
  const hit = TIER_HIT[rank];
  const show = ({ clip, i, n }) => {
    sprite.style.backgroundImage = `url("${SHEETS[rank][clip]}")`;
    sprite.style.backgroundSize = `calc(48px * var(--a) * ${n}) 100%`;
    sprite.style.backgroundPositionX = `calc(-48px * var(--a) * ${i})`;
    // The blow lands: the art pops toward the player and shakes, harder for higher tiers.
    if (clip === "attack" && hit && i === hit.frame) ghost.classList.add(`tier-hit-${hit.tier}`);
    // The killing blow: on the full death's hit frame the copy flashes and shakes; a small thud when the skull lands.
    if (clip === "death" && hit && i === 1) ghost.classList.add("tier-death-hit", `tier-hit-${hit.tier}`);
    if (clip === "death" && i === 8) { ghost.classList.remove(`tier-hit-${hit?.tier}`); ghost.classList.add("tier-thud"); }
  };
  const leave = (delay) => {
    entry.done = true;
    clearTimeout(entry.timer);
    entry.timer = setTimeout(() => {
      ghost.classList.add("leaving");
      setTimeout(() => { ghost.remove(); live.delete(entry); }, 260);
    }, delay);
  };
  const step = (k) => {
    show(frames[k]);
    if (k + 1 < frames.length) entry.timer = setTimeout(() => step(k + 1), frames[k].ms);
    else leave(frames[k].ms);
  };
  entry.skip = () => { if (!entry.done) { show(frames[frames.length - 1]); leave(150); } };
  live.add(entry);
  step(0);
}

const skipAll = () => live.forEach((entry) => entry.skip());
if (typeof document !== "undefined") {
  document.addEventListener("pointerdown", skipAll, true);
  document.addEventListener("keydown", skipAll, true);
}
