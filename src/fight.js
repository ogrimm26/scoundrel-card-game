// The shots of a fight: which frame of which sheet shows, for how long, and which of the blow's big effects lies over
// it. Pure data, so the skeletons (fight-view.js), the effects and the sounds (fx.js) all keep time by one clock.
//
// A tap is already the player's wind-up, so the skeleton's own is short and its blow lands within a quarter of a
// second. Then the picture stands still for a moment (the hit-stop, longer for heavier weapons), and your strike
// catches the skeleton still at full stretch: it goes white there and falls, without walking back to its stance.

// Frames in every sheet, 48x48 px in one row. After an attack comes one white frame, "struck": its follow-through hit by you.
export const SHEET_FRAMES = { death: 16, death_short: 8 };
export const attackFrames = (rank) => ATTACKS[blowKind(rank)].frames;

// The skeletons' weapons, by what their blow looks like (src/assets/fx/blow_*.png).
// Their sheets: a picture this wide round the 48 px figure, in two rows (behind it and before it), this many frames.
// Frame 0 of the small ones is the tell, light on the raised blade; the rest are the blow, its follow-through and what is left.
export const BLOW_SHEETS = { dagger: { w: 96, frames: 4 }, sword: { w: 96, frames: 4 }, soldier: { w: 96, frames: 4 }, spear: { w: 96, frames: 4 }, greatsword: { w: 160, frames: 13 } };
export const blowKind = (rank) => rank <= 3 ? "dagger" : rank <= 5 ? "sword" : rank <= 9 ? "soldier" : rank <= 13 ? "spear" : "greatsword";

// Each shot is [frame, ms] or [frame, ms, effect]: the effect's own frame. home is only seen when you fall.
const ATTACKS = {
  dagger: { wind: [[1, 30], [2, 60], [2, 30, 0]], hit: [[3, 60, 1]], hold: [[4, 40, 2], [4, 40, 3]], home: [[4, 120], [5, 80], [6, 80], [7, 80]], struck: 8, frames: 9 },
  sword: { wind: [[1, 30], [2, 70], [2, 30, 0]], hit: [[3, 70, 1]], hold: [[4, 40, 2], [4, 40, 3]], home: [[4, 120], [5, 80], [6, 80], [7, 80]], struck: 8, frames: 9 },
  soldier: { wind: [[1, 40], [2, 70], [2, 40, 0]], hit: [[3, 90, 1]], hold: [[4, 40, 2], [4, 40, 3]], home: [[4, 140], [5, 80], [6, 80], [7, 80]], struck: 8, frames: 9 },
  spear: { wind: [[1, 40], [2, 100], [3, 30, 0]], hit: [[4, 80, 1]], hold: [[5, 50, 2], [5, 40, 3]], home: [[5, 120], [6, 80], [7, 60], [8, 60], [9, 20]], struck: 10, frames: 11 },
  // The tyrant's blade reaches past its sheet on every frame, so his effect sheet runs along with it.
  greatsword: { wind: [[0, 30, 0], [1, 40, 1], [11, 40, 11], [2, 90, 2], [3, 40, 3]], hit: [[4, 50, 4], [4, 50, 12], [5, 60, 5]], hold: [[6, 60, 6]], home: [[6, 120, 6], [7, 70, 7], [8, 60, 8], [9, 60, 9]], struck: 10, frames: 12 }
};
const STRUCK_MS = 70, BOSS_STRUCK_MS = 90;
// Deaths. After a blow the skeleton falls from its full stretch (from); unhurt, it is startled first (still).
const DEATHS = {
  death_short: { still: [[1, 40]], fall: [[3, 50], [4, 50], [5, 50], [6, 60], [7, 120]] },
  death: { still: [[1, 60], [3, 60], [4, 60]], fall: [[5, 60], [6, 60], [7, 60], [8, 60], [9, 70], [10, 60], [11, 60], [12, 70], [13, 80], [14, 90], [15, 400]] }
};
// A fight that ends the room plays over the card just dealt in its place, so all of it takes at most this long,
// and only what must be read is kept: the raised blade, the blow, the white frame, the fall and the pile.
export const QUICK_MS = 320;
const QUICK = {
  attack: { dagger: [[2, 60], [3, 60, 1], [4, 30, 2]], sword: [[2, 60], [3, 60, 1], [4, 30, 2]], soldier: [[2, 60], [3, 70, 1], [4, 30, 2]],
    spear: [[2, 70], [4, 70, 1], [5, 30, 2]], greatsword: [[2, 70, 2], [3, 30, 3], [4, 80, 4]] },
  fall: [[5, 40], [15, 50]], alone: [[1, 40], [5, 50], [8, 40], [15, 60]]
};

// clips: ["attack"], [a death] or ["attack", a death] (see grunt.js and skeleton.js). Returns the shots in order, each
// { clip, i, ms, fx, at, moment }, where at is its start and moment names the ones the effects wait for:
// "hit" when the skeleton's blow lands and "struck" when yours does.
export function fightShots(rank, clips, quick = false) {
  const kind = blowKind(rank), a = ATTACKS[kind];
  const attacks = clips[0] === "attack", death = clips.find((c) => c !== "attack");
  const shots = [];
  const put = (clip, list, moment) => list.forEach(([i, ms, fx = null], k) => shots.push({ clip, i, ms, fx, ...(moment && k === 0 ? { moment } : {}) }));
  if (attacks) {
    if (quick) {
      const list = QUICK.attack[kind], hit = list.findIndex(([i]) => i === a.hit[0][0]);
      put("attack", list.slice(0, hit)); put("attack", list.slice(hit), "hit");
    } else { put("attack", a.wind); put("attack", a.hit, "hit"); put("attack", a.hold); if (!death) put("attack", a.home); }
  }
  if (death) {
    const white = rank === 14 ? BOSS_STRUCK_MS : STRUCK_MS;
    if (attacks) put("attack", [[a.struck, quick ? 50 : white, kind === "greatsword" ? a.struck : null]], "struck");
    else put(death, [[0, quick ? 60 : white]], "struck");
    if (quick) put("death", attacks ? QUICK.fall : QUICK.alone);
    else { if (!attacks) put(death, DEATHS[death].still); put(death, DEATHS[death].fall); }
  }
  let at = 0;
  for (const s of shots) { s.at = at; at += s.ms; }
  return shots;
}

// When the blow, your strike and the skull land in those shots, and how long they last, in ms from the tap.
export function fightTimes(shots) {
  const at = (moment) => shots.find((s) => s.moment === moment)?.at ?? 0;
  const last = shots.at(-1);
  // The skull reaches the ground: frame 8 of the full death, 5 of the short one.
  const land = shots.find((s) => (s.clip === "death" && s.i >= 8) || (s.clip === "death_short" && s.i >= 5));
  return { hit: at("hit"), struck: at("struck"), land: land?.at ?? 0, total: last ? last.at + last.ms : 0 };
}
