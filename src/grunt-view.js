import "./grunt.css";
import "./skeleton-idle.css";

// Extra markup for a monster's card: the flame and gem on the border. The figure itself is in skeleton-view.js.
export const gruntFrame = () => '<span class="grunt-flame" aria-hidden="true"></span><span class="grunt-gem" aria-hidden="true"></span>';

// main.js writes a monster's card anew whenever its price changes, which would start its idle and its flame from the beginning
// each time: so all of them run on one clock, and a new card takes up where the old one was. Call after every render. The time
// is set here and not in the markup, which has to stay the same while nothing else about the card changes.
export function wakeSkeletons(root, now = performance.now()) {
  root.querySelectorAll(".playing-card.monster:not([data-awake])").forEach((card) => {
    card.dataset.awake = "";
    card.style.setProperty("--clock", `${-Math.round(now)}ms`);
  });
}
