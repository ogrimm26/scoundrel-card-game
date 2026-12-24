import { potionArt, idleDelay } from "./potion.js";
import "./potion.css";

const SHEETS = {};
export const POTION_POPS = {};     // four frames for each: two of it boiling over, two of it gone flat (fx.js)
for (let rank = 2; rank <= 10; rank++) {
  SHEETS[rank] = new URL(`./assets/potion/potion_${String(rank).padStart(2, "0")}_idle.png`, import.meta.url).href;
  POTION_POPS[rank] = new URL(`./assets/potion/potion_${String(rank).padStart(2, "0")}_pop.png`, import.meta.url).href;
}

const clock = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

// The centre of a potion card: the animated flask over the shared ground shadow, in the same 48px box as
// the skeletons. The card's frame and corners come from potion.css.
export function potionCardArt(card, now = clock()) {
  const art = potionArt(card);
  if (!art) return "";
  return `<span class="card-center"><span class="potion-art ${art.tier}" aria-hidden="true">`
    + `<span class="potion-sprite" style="background-image:url('${SHEETS[art.rank]}');animation-delay:${idleDelay(art.rank, now)}ms"></span>`
    + `</span></span>`;
}
