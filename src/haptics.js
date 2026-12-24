// Haptics: one short vibration per move, on phones that support it (Chrome and Samsung Internet on
// Android). iPhone browsers and Firefox have no navigator.vibrate, so there it quietly does nothing.
// Desktop Chrome also has navigator.vibrate but no motor, and Chrome blocks it in cross-origin
// frames, so show a vibration switch only where hapticsUsable() is true.
// Nothing here touches the page at import time, so the module also loads under node for the tests.

const STORAGE_KEY = "scoundrel.haptics";

// Patterns alternate vibrate / pause, in ms. Each moment has its own shape so they can be told apart
// without looking: thuds for damage, ticks for the weapon, a soft heartbeat for healing.
// Every "on" pulse is at least MIN_PULSE_MS: the cheap motors in many Android phones need about
// 25-40 ms to spin up, so anything shorter is felt as nothing.
export const MIN_PULSE_MS = 30;
// Players tap through moves every 150-250 ms, and a new vibrate() replaces whatever is still running,
// so every pattern for a move stays within about 120 ms. Only win and lose, which end the run, run long.
export const PATTERNS = {
  lose: [100, 70, 60, 70, 180],   // a heavy blow, a stagger, then a long fade: the run is over
  win: [30, 50, 30, 50, 120],     // two quick ticks rising into a long swell
  block: [30, 30, 30],            // crisp steel-on-steel double tick
  heal: [35, 45, 40],             // lub-dub: a short heartbeat
  equip: [40],                    // one firm click as the first weapon is taken up
  swap: [30, 40, 45],             // the old blade's clunk, then the new one settling in
  flee: [30, 50, 30],             // two hurried footsteps
  tick: [30],                     // weapon wears down: barely there
  fizzle: [30]                    // a potion that did nothing: one dull tap
};

// A hit is one pulse that grows with the damage: 1 point is a 30 ms tap, 10 or more a 102 ms thud.
export function hitPattern(amount) {
  const dmg = Math.max(1, Math.min(10, Math.round(Number(amount) || 1)));
  return [30 + (dmg - 1) * 8];
}

// A hit felt in two beats with no timer: a contact tick the moment the finger lands, then the thud
// when the skeleton's blow lands. The next move's vibrate() replaces whatever of it is left.
export function hitWithContact(amount, impactMs) {
  const thud = hitPattern(amount);
  const gap = Math.round(Number(impactMs) || 0) - 30;
  return gap >= 40 ? [30, gap, ...thud] : thud;
}

// The strongest moment in one move's effects, as a single pattern, so one move never buzzes twice.
export function hapticPattern(effects) {
  if (!Array.isArray(effects) || !effects.length) return null;
  const has = (type) => effects.some((e) => e && e.type === type);
  if (has("lose")) return [...PATTERNS.lose];
  if (has("win")) return [...PATTERNS.win];
  const hits = effects.filter((e) => e && e.type === "hit");
  if (hits.length) return hitPattern(Math.max(...hits.map((e) => e.amount || 0)));
  if (has("block")) return [...PATTERNS.block];
  if (has("heal")) return [...PATTERNS.heal];
  const equip = effects.find((e) => e && e.type === "equip");
  if (equip) return [...(equip.replaced ? PATTERNS.swap : PATTERNS.equip)];
  if (has("flee")) return [...PATTERNS.flee];
  if (has("weaponKill") || has("roomClear")) return [...PATTERNS.tick];
  if (has("fizzle")) return [...PATTERNS.fizzle];
  // Dealing happens on every move, so it never buzzes on its own.
  return null;
}

// A move that clears the room ends with a short extra pulse, so the clear is felt too.
export function withRoomCoda(pattern, effects) {
  if (!pattern || !Array.isArray(effects) || !effects.some((e) => e && e.type === "roomClear")) return pattern;
  if (pattern.length === 1 && pattern[0] === PATTERNS.tick[0]) return pattern;
  // Only on short patterns, so the buzz is over before the next tap (a hit's pattern waits for its blow).
  if (pattern.reduce((a, b) => a + b, 0) > 80) return pattern;
  return [...pattern, 50, 30];
}

// Hits buzz when the skeleton's blow lands, not when the card is tapped.
export function hapticDelay(effects, impactMs) {
  const hit = Array.isArray(effects) && effects.some((e) => e && e.type === "hit");
  return hit ? Math.max(0, Number(impactMs) || 0) : 0;
}

function storage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function hapticsEnabled() {
  try {
    return storage()?.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setHapticsEnabled(on) {
  if (!on) stopVibration();
  try {
    const store = storage();
    if (!store) return;
    if (on) store.removeItem(STORAGE_KEY);
    else store.setItem(STORAGE_KEY, "off");
  } catch {
    // Private mode or a full store: the switch just won't stick between visits.
  }
}

export function hapticsSupported() {
  try {
    return typeof globalThis.navigator?.vibrate === "function";
  } catch {
    return false;
  }
}

// Can a buzz actually be felt here? navigator.vibrate alone is not enough: desktop Chrome has it but
// no motor, and Chrome blocks it inside cross-origin frames (such as a preview embedded in another
// page). So: supported, not framed, and a touch screen as the main pointer. False under node.
export function hapticsUsable() {
  if (!hapticsSupported()) return false;
  try {
    const win = globalThis.window;
    if (!win) return false;
    if (win.self !== win.top) return false;          // framed (reading top of a cross-origin frame may throw)
    if (!win.matchMedia?.("(pointer: coarse)").matches) return false;
    // Touch Chromebooks and Windows tablets have a coarse pointer and navigator.vibrate but no motor.
    const nav = globalThis.navigator;
    return nav.userAgentData?.mobile ?? /Android|Mobi/i.test(nav.userAgent || "");
  } catch {
    return false;
  }
}

// Stop any pattern that is still running. Safe anywhere; returns whether the browser took it.
export function stopVibration() {
  if (!hapticsUsable()) return false;
  if (globalThis.navigator.userActivation?.hasBeenActive === false) return false;   // nothing can be running yet
  try {
    return globalThis.navigator.vibrate(0) !== false;
  } catch {
    return false;
  }
}

export function vibrate(pattern) {
  if (!Array.isArray(pattern) || !pattern.length) return false;
  // Only where the switch is shown (a phone, not framed): nowhere else can it be turned off.
  if (!hapticsUsable() || !hapticsEnabled()) return false;
  // A buzz from a background tab would be confusing, and browsers drop vibrate before the first tap.
  if (globalThis.document?.visibilityState === "hidden") return false;
  const activation = globalThis.navigator.userActivation;
  if (activation && activation.hasBeenActive === false) return false;
  try {
    return globalThis.navigator.vibrate(pattern) !== false;
  } catch {
    return false;
  }
}
