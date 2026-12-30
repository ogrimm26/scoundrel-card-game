import { SCENES, FLAME_SPRITES } from "./scene-data.js";
import { LOOKS } from "./light.js";

// Whose light falls on the cards, and from where. scene-view.js says which room is on screen; this sets, once, the colour of its
// flames (data-flame) and the side each seat is lit from (--lx0, --ly0, --near0 ...) on the page's root, and cards.css does the
// rest. Nothing is written on a card, so its markup stays as it is, and its copies in the air are lit like it.

// About where the middle of each seat's card is, in the scene's own pixels.
const SEATS_AT = { tall: [[73, 140], [167, 140], [73, 276], [167, 276]], wide: [[144, 122], [208, 122], [272, 122], [336, 122]] };

// The light on each seat: x is 1 from the left and -1 from the right, y is 1 from above and -1 from below. A card is lit by the
// flames on its own side of the room, from below only where they all stand lower than its middle. near: it lies next to a wall.
export function seatLights(slug, tall) {
  const { flames, tallFlames } = SCENES.find((s) => s.slug === slug), all = tall ? tallFlames : flames, seats = SEATS_AT[tall ? "tall" : "wide"];
  const middle = (seats[0][0] + seats.at(-1)[0]) / 2;
  return seats.map(([sx, sy], i) => {
    const left = sx < middle, own = all.filter((f) => f.x + FLAME_SPRITES[f.kind].w / 2 < middle === left);
    return { x: left ? 1 : -1, y: own.some((f) => f.y <= sy) ? 1 : -1, near: tall || i === 0 || i === seats.length - 1 };
  });
}
// Which of the RAMPS lights the frames: the room's own flames, or the tyrant's blood.
export const flameOf = (slug, tyrant) => (tyrant ? "blood" : LOOKS[slug].flame);

const COMES_MS = 330, FALLS_MS = 700;   // the frames turn with the room: as an ace is turned up (fx.js: deal), and as it falls
const now = { slug: null, tall: false, tyrant: false };
let timer = null;

// change: what is new of { slug, tall, tyrant }. dark: for how long the room is still dark, in ms, after a way down.
export function lightCards(change, dark = 0) {
  const moved = change.slug && (change.slug !== now.slug || change.tall !== now.tall), turned = !moved && "tyrant" in change && change.tyrant !== now.tyrant;
  Object.assign(now, change);
  if (!now.slug || !(moved || turned)) return;
  const root = document.documentElement, still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (moved) seatLights(now.slug, now.tall).forEach(({ x, y, near }, i) => {
    root.style.setProperty(`--lx${i}`, x); root.style.setProperty(`--ly${i}`, y); root.style.setProperty(`--near${i}`, near ? 1 : 0);
  });
  clearTimeout(timer);
  const shine = () => { root.dataset.flame = flameOf(now.slug, now.tyrant); };
  const wait = still ? 0 : moved ? dark : now.tyrant ? COMES_MS : FALLS_MS;
  if (moved && wait) delete root.dataset.flame;
  if (wait > 0) timer = setTimeout(shine, wait); else shine();
}
