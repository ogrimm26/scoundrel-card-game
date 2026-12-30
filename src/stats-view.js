// The Stats page: three tallies, where the lost runs ended, and the rest as a plain list of names and figures, with
// nothing explained. Rows appear once there is something to say in them.
import { rankLabel } from "./game.js";
import { gothicText } from "./gothic.js";
import { loadStats, runsOf, winRate, percent, duration, short, nemesis, closestFall, typicalFall, fallSteps } from "./stats.js";
import { skeletonArt } from "./skeleton.js";
import { tierArt } from "./skeleton-view.js";
import "./stats.css";

// Figures in the gothic numerals, units in the text font. Screen readers get the plain words.
const figure = (text) => `<span class="sr">${text}</span><span class="figure" aria-hidden="true">${text.replace(/\d+|[^\d]+/g, (part) => /\d/.test(part) ? gothicText(part) : `<i>${part}</i>`)}</span>`;

function chartMarkup(s) {
  const steps = [...fallSteps(s), { n: s.won, out: true }];
  const top = Math.max(1, ...steps.map((b) => b.n));
  const spoken = steps.filter((b) => b.n).map((b) => b.out ? `${b.n} escaped` : `${b.n} fell with ${b.from} to ${b.to} cards left`).join(", ");
  return `<figure class="falls" role="img" aria-label="Where you fell, or got out: ${spoken}.">
    <figcaption>Where you fell, or got out</figcaption>
    <div class="falls-plot">${steps.map((b) => `<span class="fall${b.out ? " out" : ""}${b.n ? "" : " none"}" style="--h:${b.n ? Math.max(1, Math.round(b.n / top * 24)) : 0}">${b.n ? `<em>${short(b.n)}</em>` : ""}<b></b></span>`).join("")}</div>
    <div class="falls-axis"><span>44 cards left</span><span>1</span><span>Out</span></div>
  </figure>`;
}

function face(rank) {
  const art = skeletonArt({ suit: "♠", rank });
  return `<span class="portrait suit-spade">${tierArt(art.rank)}</span>`;
}

export function statsMarkup(s = loadStats()) {
  const tile = (label, n) => `<div class="end-stat"><b aria-hidden="true">${gothicText(String(n))}</b><span><span class="sr">${n} </span>${label}</span></div>`;
  const row = (label, value) => `<div class="stat-row"><dt>${label}</dt><dd>${figure(value)}</dd></div>`;
  const foe = nemesis(s), closest = closestFall(s), ended = s.won + s.lost;
  const rows = [
    runsOf(s) && row("Win rate", percent(winRate(s))),
    s.ms >= 1000 && row("Time played", duration(s.ms)),
    s.bestHealth && row("Best win", String(s.bestHealth)),
    s.fastest && row("Quickest win", duration(s.fastest)),
    s.bestStreak > 1 && row("Best winning streak", String(s.bestStreak)),
    closest !== null && row("Closest loss", String(closest)),
    s.lost > 2 && closest !== null && row("Typical loss", String(typicalFall(s))),
    foe && `<div class="stat-row foe"><dt>Your nemesis</dt><dd>${face(foe.rank)}<span class="sr">${rankLabel(foe.rank)}</span><span class="figure" aria-hidden="true">${gothicText(rankLabel(foe.rank))}</span></dd></div>`,
    s.slain && row("Monsters slain", String(s.slain)),
    s.blocked && row("Damage your weapons blocked", String(s.blocked)),
    s.healed && row("Health from potions", String(s.healed))
  ].filter(Boolean).join("");
  return `<h2>Stats</h2><div class="stats-content" tabindex="0" role="region" aria-label="Your numbers">
    <div class="end-stats">${tile("Won", s.won)}${tile("Lost", s.lost)}${tile("Given up", s.left)}</div>
    ${ended ? chartMarkup(s) : ""}
    ${rows ? `<dl>${rows}</dl>` : '<p class="modal-copy">No runs yet.</p>'}
    ${rows ? '<button class="px-btn wide" id="reset-stats"><span>Reset stats</span></button>' : ""}
  </div>`;
}
