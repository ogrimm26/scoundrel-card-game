// The air of the place you are in: which loop is heard behind it all, how its hall answers, and what stirs in the dark now and then.
// title.js and scene-view.js say where the player is; the sounds themselves are in world.js.
import { buildDeepHall, playSound, setBackground, setHall, stillFor } from "../sound.js";

// loop, gain: the background, and how loud. next: the place that follows, made ahead. hall: how much comes back from the near hall and
// from the deep one. stirs: what may be heard, [name, how loud, how far its pitch strays]. every: the seconds between two of them.
export const PLACES = {
  title: { loop: "night", gain: 0.2, next: "crypt_gate", hall: [0.8, 0], stirs: [["owl", 0.13, 0.02], ["gust", 0.32], ["bat", 0.55]], every: [7, 18] },
  crypt_gate: { loop: "torches", gain: 0.2, next: "ossuary", hall: [1, 0], stirs: [["gust", 0.26], ["chain", 0.36], ["bat", 0.55], ["grit", 0.5]], every: [7, 19] },
  ossuary: { loop: "candles", gain: 0.14, next: "drowned", hall: [0.6, 0], stirs: [["settle", 0.42], ["grit", 0.5], ["chain", 0.18]], every: [7, 20] },
  drowned: { loop: "water", gain: 0.19, next: "chapel", hall: [0.65, 0.6], stirs: [["drip", 0.2], ["drip", 0.12], ["chain", 0.18]], every: [6, 13] },
  chapel: { loop: "hum", gain: 0.15, next: "throne", hall: [0.45, 0.9], stirs: [["sigh", 0.065, 0], ["settle", 0.36], ["grit", 0.4]], every: [8, 20] },
  throne: { loop: "braziers", gain: 0.22, next: "title", hall: [0.3, 1], stirs: [["breath", 0.36], ["chain", 0.26], ["grit", 0.45]], every: [8, 19] }
};
// The bell of a descent, as the speed it is played at in each scene below the first: A, G, E and D, down the dungeon's own scale.
export const DEPTHS = [1.498, 1.335, 1.122, 1];
const LULL_MS = 1400;   // nothing stirs until it has been still for this long

let title = false, scene = null, over = false;
let here = null, timer = null, last = null;

// Which one comes next: never the one that was heard last.
export function nextStir(place, was, random = Math.random) {
  const others = PLACES[place].stirs.filter((s) => s !== was);
  return others[Math.floor(random() * others.length)];
}

function change(how) {
  const place = title ? "title" : over ? null : scene;
  if (place === here) return;
  here = place;
  clearTimeout(timer);
  const at = PLACES[place];
  setBackground(at?.loop ?? null, { ...how, ...(at && { gain: at.gain, next: PLACES[at.next].loop }) });
  if (!at) return;
  setHall(...at.hall);
  wait();
}
const wait = (from = PLACES[here].every[0], to = PLACES[here].every[1]) => { timer = setTimeout(stir, 1000 * (from + Math.random() * (to - from))); };
// Nothing stirs over an open dialog, or on top of a move: then it waits for the next lull.
function stir() {
  if (document.hidden || document.querySelector(".overlay") || stillFor() < LULL_MS) return wait(1.5, 4);
  buildDeepHall();
  last = nextStir(here, last);
  const side = Math.random() < 0.5 ? -1 : 1;
  const [name, gain, vary = 0.06] = last;
  playSound(name, { gain: gain * (0.7 + Math.random() * 0.4), vary, x: 0.5 + side * (0.15 + Math.random() * 0.3) });
  wait();
}

// how: { fade, out, wait } for setBackground.
export function airOfTitle(up, how = {}) { title = up; change(how); }
export function airOfScene(slug, ended, how = {}) { scene = slug; over = ended; change(how); }
