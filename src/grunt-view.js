import { GRUNT_WEAPONS } from "./grunt.js";
import "./grunt.css";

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
