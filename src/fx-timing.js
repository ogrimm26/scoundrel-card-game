import { GRUNT_CLIPS } from "./grunt-data.js";

// When the skeleton's blow lands and when its attack ends, so the hit and the kill line up with the art.
// The grunt strikes on the 4th frame of its attack sheet. Ranks 6 to A read the same from their own
// frame timings (skeleton-data.js: TIER_CLIPS and TIER_HIT, from the ranks 6 to A animation work) when
// that file exists; until then they play a short placeholder lunge that peaks early and lasts 260 ms.
// import.meta.glob finds the file at build time and gives {} when it is missing; under node it throws.
const sum = (a) => a.reduce((x, y) => x + y, 0);
const GRUNT_IMPACT = sum(GRUNT_CLIPS.attack.slice(0, 3));
const GRUNT_ATTACK = sum(GRUNT_CLIPS.attack);
let tierData = {};
try { tierData = Object.values(import.meta.glob("./skeleton-data.js", { eager: true }))[0] || {}; } catch { tierData = {}; }
export function setTierTimings(data) { tierData = data || {}; }   // for tests
export function impactMs(rank) {
  if (rank <= 5) return GRUNT_IMPACT;
  const clip = tierData.TIER_CLIPS?.[rank]?.attack, hit = tierData.TIER_HIT?.[rank]?.frame;
  return clip && Number.isInteger(hit) ? sum(clip.slice(0, hit)) : 110;
}
export function attackMs(rank) {
  if (rank <= 5) return GRUNT_ATTACK;
  const clip = tierData.TIER_CLIPS?.[rank]?.attack;
  return clip ? sum(clip) : 260;
}

// A fight that ends the room plays over the new card at speed: the game's skeleton code fits the whole
// fight (attack, if any, then the long death with its last frame held 400 ms) into 320 ms. The blow
// and the kill come that much sooner, so the effects scale by the same factor.
const QUICK_MS = 320, LAST_HOLD_MS = 400;
export function quickScale(rank, attacked) {
  const clips = rank <= 5 ? GRUNT_CLIPS : tierData.TIER_CLIPS?.[rank];
  if (!clips?.death) return 1;
  const death = [...clips.death.slice(0, -1), LAST_HOLD_MS];
  const total = sum(death) + (attacked && clips.attack ? sum(clips.attack) : 0);
  return Math.min(1, QUICK_MS / total);
}
