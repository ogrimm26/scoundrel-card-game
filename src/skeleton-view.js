import { GRUNT_CLIPS } from "./grunt-data.js";

// Idle sheets for ranks 6 to A: four 48x48 frames in one row, played like the grunt's idle.
const IDLE = Object.fromEntries([6, 7, 8, 9, 10, 11, 12, 13, 14].map((rank) => {
  const n = String(rank).padStart(2, "0");
  return [rank, new URL(`./assets/skeleton/rank_${n}_idle.png`, import.meta.url).href];
}));
export const TIER_IDLE_MS = GRUNT_CLIPS.idle.reduce((a, b) => a + b, 0);

export const tierArt = (rank) => `<span class="grunt-art" aria-hidden="true"><span class="grunt-sprite tier" style="background-image:url('${IDLE[rank]}')"></span></span>`;

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const live = new Set();

// Play a tier skeleton's lunge and fall on a copy of its card. Like the grunt, the game has already
// moved on: the copy ignores the pointer, and any tap or key press removes it at once.
export function playTierFight(cardEl, clips) {
  if (!cardEl || !clips.length || reducedMotion()) return;
  const r = cardEl.getBoundingClientRect();
  const ghost = cardEl.cloneNode(true);
  ghost.removeAttribute("data-card");
  ghost.classList.remove("selected");
  ghost.classList.add("grunt-ghost", "tier-ghost", ...clips.map((c) => `tier-${c}`));
  ghost.setAttribute("aria-hidden", "true");
  ghost.tabIndex = -1;
  Object.assign(ghost.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`,
    height: `${r.height}px`, margin: "0", transform: "none" });
  document.body.appendChild(ghost);
  const entry = { ghost, timer: null };
  const end = () => { clearTimeout(entry.timer); ghost.remove(); live.delete(entry); };
  entry.skip = end;
  live.add(entry);
  const ms = (clips.includes("lunge") ? 260 : 0) + (clips.includes("fall") ? 520 : 240);
  entry.timer = setTimeout(end, ms);
}

const skipAll = () => live.forEach((entry) => entry.skip());
if (typeof document !== "undefined") {
  document.addEventListener("pointerdown", skipAll, true);
  document.addEventListener("keydown", skipAll, true);
}
