import { GRUNT_WEAPONS } from "./grunt.js";
import "./grunt.css";
import "./skeleton-idle.css";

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
export const gruntSheets = (rank) => SHEETS[GRUNT_WEAPONS[rank]];

// Extra markup for a grunt card: the flame and gem on the border, and the animated art in the centre.
export const gruntFrame = () => '<span class="grunt-flame" aria-hidden="true"></span><span class="grunt-gem" aria-hidden="true"></span>';
export const gruntArt = (weapon) => `<span class="grunt-art" aria-hidden="true"><span class="grunt-sprite ${weapon}"></span></span>`;

// main.js writes a monster's card anew whenever its price changes, which would start its idle and its flame from the beginning
// each time: so all of them run on one clock, and a new card takes up where the old one was. Call after every render. The time
// is set here and not in the markup, which has to stay the same while nothing else about the card changes.
export function wakeSkeletons(root, now = performance.now()) {
  root.querySelectorAll(".playing-card.monster:not([data-awake])").forEach((card) => {
    card.dataset.awake = "";
    card.style.setProperty("--clock", `${-Math.round(now)}ms`);
  });
}
