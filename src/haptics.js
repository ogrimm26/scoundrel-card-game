// Haptics: runs the phone's motor, where there is one to run (Chrome and Samsung Internet on Android).
// feel.js says what each moment feels like. iPhone browsers and Firefox have no navigator.vibrate, so there it quietly
// does nothing.
// Desktop Chrome also has navigator.vibrate but no motor, and Chrome blocks it in cross-origin
// frames, so show a vibration switch only where hapticsUsable() is true.
// Nothing here touches the page at import time, so the module also loads under node for the tests.

import { compose, hurried, lengthOf, PATTERNS } from "./feel.js";

const STORAGE_KEY = "scoundrel.haptics";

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

let now = null;      // what is being felt: { beats, at, until }
const clock = () => globalThis.performance.now();

// Plays the beats of a move (feel.js), in place of whatever is still running.
export function feel(beats) {
  const pattern = compose(beats);
  if (!vibrate(pattern)) return false;
  now = { beats, at: clock(), until: clock() + lengthOf(pattern) };
  return true;
}
export const feelNow = (name) => feel([{ at: 0, p: PATTERNS[name] }]);

// A tap while a blow is still on its way: it is felt now.
export function hurryVibration() {
  if (!now || clock() >= now.until) return;
  const rest = hurried(now.beats, clock() - now.at);
  if (rest) feel(rest);
}

// A button under the finger. It never cuts short what says more.
export function feelPress() {
  return now && clock() < now.until ? false : vibrate(PATTERNS.press);
}

// Stop any pattern that is still running. Safe anywhere; returns whether the browser took it.
export function stopVibration() {
  now = null;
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
