import { blowKind } from "./fight.js";

// Sheets for ranks 2 to A: 48x48 frames in one row. The idle is played by grunt.css, on the timeline of the skeleton's weapon
// (skeleton-idle.css), the rest by fight-view.js.
export const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
const sheet = (rank, clip) => new URL(`./assets/skeleton/rank_${String(rank).padStart(2, "0")}_${clip}.png`, import.meta.url).href;
const SHEETS = Object.fromEntries(RANKS.map((rank) => [rank, {
  idle: sheet(rank, "idle"), attack: sheet(rank, "attack"), death: sheet(rank, "death"), death_short: sheet(rank, "death_short")
}]));
export const tierSheets = (rank) => SHEETS[rank];

export const tierArt = (rank) => `<span class="grunt-art" aria-hidden="true"><span class="grunt-sprite tier ${blowKind(rank)}" data-rank="${rank}" style="background-image:url('${SHEETS[rank].idle}')"></span></span>`;
