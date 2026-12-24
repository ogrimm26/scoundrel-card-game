import { SHINE_MS, FLOAT_MS, ICON_ORDER } from "./weapon-data.js";
import { floatTiming, nextShineIn, weaponArt } from "./weapon.js";
import "./weapon.css";

const pad = (rank) => String(rank).padStart(2, "0");
const STILL = {}, SHINE = {}, SHADOW = {};
for (let rank = 2; rank <= 10; rank++) {
  STILL[rank] = new URL(`./assets/weapon/weapon_${pad(rank)}.png`, import.meta.url).href;
  SHINE[rank] = new URL(`./assets/weapon/weapon_${pad(rank)}_shine.png`, import.meta.url).href;
}
for (const kind of ICON_ORDER) SHADOW[kind] = new URL(`./assets/weapon/shadow_${kind}.png`, import.meta.url).href;
export const ICONS_URL = new URL("./assets/weapon/weapon_icons_16.png", import.meta.url).href;
const FLOAT_TOTAL = FLOAT_MS[0] + FLOAT_MS[1];

const clock = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

// A card's markup must stay the same while it lies on the table, or main.js would redraw it on every tap.
const timings = new Map();

// The art for a weapon card: a floating sprite over its shadow, in the same 48px box as the skeletons.
export function weaponCardArt(card, now = clock()) {
  const art = weaponArt(card);
  if (!art) return "";
  if (!timings.has(card.id)) timings.set(card.id, floatTiming(card.id, now, FLOAT_TOTAL));
  const { period, delay } = timings.get(card.id);
  const style = `--wf-dur:${period}ms;--wf-delay:${delay}ms`;
  return `<span class="weapon-art ${art.kind}" style="${style}" aria-hidden="true">`
    + `<span class="weapon-shadow" style="background-image:url('${SHADOW[art.kind]}')"></span>`
    + `<span class="weapon-float"><span class="weapon-sprite" data-weapon-rank="${art.rank}" style="background-image:url('${STILL[art.rank]}')"></span></span>`
    + `</span>`;
}

// A 16px icon for the HUD weapon slot (the slot itself belongs to the HUD). Scale it with --wi (default 2).
export function weaponIcon(card, ghost = false) {
  const art = weaponArt(card);
  if (!art) return "";
  const i = ICON_ORDER.indexOf(art.kind);
  return `<span class="weapon-icon ${art.kind}${ghost ? " ghost" : ""}" role="img" aria-label="${art.name.toLowerCase()}" `
    + `style="background-image:url('${ICONS_URL}');--wi-x:${i};--wi-y:${ghost ? 1 : 0}"></span>`;
}

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Shines: each weapon sprite on the page glints at its own random moment every 3 to 6 seconds.
// Call after every render; sprites that were replaced simply stop.
export function wakeWeapons(root = typeof document !== "undefined" ? document : null) {
  if (!root || reducedMotion()) return;
  root.querySelectorAll(".weapon-sprite:not([data-shine])").forEach((sprite) => {
    sprite.dataset.shine = "1";
    schedule(sprite, 600 + Math.floor(Math.random() * 3000));
  });
}

function schedule(sprite, wait) {
  setTimeout(() => {
    if (!sprite.isConnected) return;
    shine(sprite, () => schedule(sprite, nextShineIn()));
  }, wait);
}

export function shine(sprite, done = () => {}) {
  const rank = Number(sprite.dataset.weaponRank);
  const durs = SHINE_MS[rank];
  if (!durs) return done();
  const n = durs.length;
  sprite.classList.add("shining");
  sprite.style.backgroundImage = `url('${SHINE[rank]}')`;
  sprite.style.backgroundSize = `calc(48px * var(--a) * ${n}) 100%`;
  let k = 0;
  const step = () => {
    if (!sprite.isConnected) return;
    if (k === n) {
      sprite.classList.remove("shining");
      sprite.style.backgroundImage = `url('${STILL[rank]}')`;
      sprite.style.backgroundSize = "";
      sprite.style.backgroundPositionX = "";
      return done();
    }
    sprite.style.backgroundPositionX = `calc(-48px * var(--a) * ${k})`;
    setTimeout(step, durs[k++]);
  };
  step();
}
