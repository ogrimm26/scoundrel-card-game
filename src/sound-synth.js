// All of Scoundrel's sounds, from the four files that make them (src/sounds), and what a move sounds like. Pure.
//
// A sound is { s, make } and, where it needs them:
//   hit       how far into it its moment is, in seconds: a card's clack, the end of a swing. That lands on the picture's frame
//   variants  how many different takes to make; the same one is never heard twice in a row
//   wet       how much of the stone hall comes back with it: 0 for what is in your hand, 0.3 for what is far off
//   duck      how far the background steps back for it, 0 to 1
//   loop      it goes on without a seam, for the background
//   late      made last, as nobody can need it yet
import { Track, hall } from "./sounds/track.js";
import { renderNote } from "./music/instruments.js";
import * as blows from "./sounds/blows.js";
import * as strikes from "./sounds/strikes.js";
import * as table from "./sounds/table.js";
import * as world from "./sounds/world.js";

const PARTS = [blows, strikes, table, world];
const ALL = Object.assign({}, ...PARTS.map((p) => p.SOUNDS));
if (Object.keys(ALL).length !== PARTS.reduce((n, p) => n + Object.keys(p.SOUNDS).length, 0)) throw new Error("two sounds have the same name");

export const SOUND_NAMES = Object.keys(ALL);
export const soundInfo = (name) => ALL[name];
export function renderSound(name, sampleRate = 32000, seed = 1) {
  const { s, make } = ALL[name];
  return make(new Track(sampleRate, s, seed));
}

// What sound.js has made ahead, here or beside the page (sound-worker.js), as a list of channels: a sound { name, variant }, the echo of a
// hall { hall: [seconds, dark] }, or one note of an instrument { tone, note }. rate: samples a second.
export const makeJob = (job) => job.hall ? hall(job.rate, job.hall[0], 11, job.hall[1]) : [job.tone ? renderNote(job.tone, job.note, job.rate) : renderSound(job.name, job.rate, job.variant + 1)];

// Every sound of a move, as { name, at, lead, rushed, ...options for playSound }. at: when its moment is, in ms from the tap.
// lead: it only leads up to something, so the next tap drops it; the others are brought forward, at the volume "rushed".
// effects: what fx-plan.js says of the move. t, from fx.js:
//   impact, blow, land    when the skeleton's blow, yours, and its bones land
//   hearts, equipped, dropped, dealt(i), endAt   when the potion's hearts arrive, the new weapon lands, the old one falls, each card
//                         comes down, and the end screen shows
//   foe, mine, taken      whose blow it is, what you strike with, and the weapon you took, by kind
//   quick, motion         whether the fight plays at speed over a new card; whether the picture moves at all
//   x(id), hidden(id)     where a card lies, 0 left to 1 right; whether it is dealt under a fight
//   prev, game            the states before and after
export const cuesOf = (effects, t) => PARTS.flatMap((p) => p.cuesOf(effects, t));
