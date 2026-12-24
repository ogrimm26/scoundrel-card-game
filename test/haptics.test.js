import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import {
  feel, feelNow, feelPress, hurryVibration, vibrate, hapticsEnabled, setHapticsEnabled, hapticsSupported, hapticsUsable, stopVibration
} from "../src/haptics.js";
import { PATTERNS } from "../src/feel.js";

// Stub browser globals with defineProperty (node's own navigator is a getter) and put them back after.
const KEYS = ["navigator", "document", "localStorage", "window"];
const saved = new Map(KEYS.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
function stub(key, value) {
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true, enumerable: true });
}
afterEach(() => {
  for (const [key, desc] of saved) {
    if (desc) Object.defineProperty(globalThis, key, desc);
    else delete globalThis[key];
  }
});

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    data
  };
}
function phone({ active = true } = {}) {
  const calls = [];
  stub("navigator", { vibrate: (p) => { calls.push(p); return true; }, userActivation: { hasBeenActive: active }, userAgent: "Mozilla/5.0 (Linux; Android 14) Mobile" });
  stub("document", { visibilityState: "visible" });
  stub("localStorage", memoryStorage());
  const win = { matchMedia: (q) => ({ matches: q === "(pointer: coarse)" }) };
  win.self = win; win.top = win;
  stub("window", win);
  return calls;
}
// A browser window: top-level unless framed, with a touch screen unless coarse is false.
function browserWindow({ framed = false, coarse = true, topThrows = false } = {}) {
  const win = { matchMedia: (q) => ({ matches: q === "(pointer: coarse)" ? coarse : false }) };
  win.self = win;
  if (topThrows) Object.defineProperty(win, "top", { get() { throw new Error("SecurityError"); } });
  else win.top = framed ? {} : win;
  stub("window", win);
  return win;
}

test("vibrate returns false without throwing where it isn't supported", () => {
  stub("navigator", {});
  stub("document", { visibilityState: "visible" });
  assert.equal(hapticsSupported(), false);
  assert.equal(vibrate([30]), false);
  stub("navigator", undefined);
  assert.equal(vibrate([30]), false);
});

test("vibrate buzzes with the pattern on a phone that has been tapped", () => {
  const calls = phone();
  assert.equal(hapticsSupported(), true);
  assert.equal(vibrate([30, 40, 30]), true);
  assert.deepEqual(calls, [[30, 40, 30]]);
  assert.equal(vibrate(null), false);
  assert.equal(vibrate([]), false);
  assert.equal(calls.length, 1);
});

test("vibrate stays quiet when switched off, hidden, or before the first tap", () => {
  let calls = phone();
  setHapticsEnabled(false);
  assert.equal(globalThis.localStorage.getItem("scoundrel.haptics"), "off");
  assert.equal(hapticsEnabled(), false);
  assert.equal(vibrate([30]), false);
  setHapticsEnabled(true);
  assert.equal(hapticsEnabled(), true);
  assert.equal(vibrate([30]), true);
  // Switching off stopped any running buzz (vibrate(0)); switching on did not buzz.
  assert.deepEqual(calls, [0, [30]]);

  calls = phone();
  globalThis.document.visibilityState = "hidden";
  assert.equal(vibrate([30]), false);
  assert.equal(calls.length, 0);

  calls = phone({ active: false });
  assert.equal(vibrate([30]), false);
  assert.equal(calls.length, 0);
});

test("switching vibration off stops a pattern that is still running", () => {
  const calls = phone();
  vibrate([100, 50, 100]);
  setHapticsEnabled(false);
  assert.deepEqual(calls, [[100, 50, 100], 0]);
  // Off again: still stops, never throws.
  setHapticsEnabled(false);
  assert.equal(calls.at(-1), 0);
});

test("stopVibration cancels with vibrate(0), and is safe anywhere", () => {
  const calls = phone();
  assert.equal(stopVibration(), true);
  assert.deepEqual(calls, [0]);
  globalThis.navigator.vibrate = () => { throw new Error("nope"); };
  assert.equal(stopVibration(), false);
  stub("navigator", {});
  assert.equal(stopVibration(), false);
  stub("navigator", undefined);
  assert.equal(stopVibration(), false);
  stub("navigator", undefined);
  assert.doesNotThrow(() => setHapticsEnabled(false));
});

test("haptics are usable only on a touch phone, in its own tab", () => {
  // Under node: no window, so never.
  phone();
  stub("window", undefined);
  assert.equal(hapticsUsable(), false);

  phone();
  browserWindow();
  assert.equal(hapticsUsable(), true);

  // Inside a frame (Chrome blocks vibrate in cross-origin frames).
  browserWindow({ framed: true });
  assert.equal(hapticsUsable(), false);
  browserWindow({ topThrows: true });
  assert.equal(hapticsUsable(), false);

  // A touch Chromebook: coarse pointer and navigator.vibrate, but not a phone.
  stub("navigator", { vibrate: () => true, userAgent: "Mozilla/5.0 (X11; CrOS x86_64)" });
  browserWindow();
  assert.equal(hapticsUsable(), false);
  phone();

  // Desktop Chrome: navigator.vibrate exists, but a mouse is the main pointer and there is no motor.
  browserWindow({ coarse: false });
  assert.equal(hapticsUsable(), false);

  // No matchMedia at all.
  const win = browserWindow();
  delete win.matchMedia;
  assert.equal(hapticsUsable(), false);

  // No vibrate at all (iPhone browsers, Firefox).
  browserWindow();
  stub("navigator", {});
  assert.equal(hapticsUsable(), false);
  stub("navigator", undefined);
  assert.equal(hapticsUsable(), false);
});

test("a vibrate that throws is caught", () => {
  phone();
  globalThis.navigator.vibrate = () => { throw new Error("nope"); };
  assert.equal(vibrate([30]), false);
});

test("the switch defaults to on when storage is missing or throws", () => {
  stub("localStorage", undefined);
  assert.equal(hapticsEnabled(), true);
  assert.doesNotThrow(() => setHapticsEnabled(false));
  const broken = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); }, removeItem() { throw new Error("denied"); } };
  stub("localStorage", broken);
  assert.equal(hapticsEnabled(), true);
  assert.doesNotThrow(() => setHapticsEnabled(false));
  Object.defineProperty(globalThis, "localStorage", { get() { throw new Error("SecurityError"); }, configurable: true });
  assert.equal(hapticsEnabled(), true);
  assert.doesNotThrow(() => setHapticsEnabled(true));
});

test("vibrate stays quiet where there is no switch: a desktop, or the page in a frame", () => {
  let calls = phone();
  browserWindow({ coarse: false });
  assert.equal(vibrate([30]), false);
  assert.equal(stopVibration(), false);
  assert.deepEqual(calls, []);
  calls = phone();
  browserWindow({ framed: true });
  assert.equal(vibrate([30]), false);
  assert.deepEqual(calls, []);
});

test("a tap brings a blow that is still on its way forward, once", () => {
  const calls = phone();
  assert.equal(feel([{ at: 0, p: [30] }, { at: 5000, p: [94] }]), true);
  assert.deepEqual(calls.at(-1), [30, 4970, 94]);
  hurryVibration();
  assert.ok(calls.at(-1).at(-1) === 94 && calls.at(-1).reduce((a, b) => a + b) < 200, String(calls.at(-1)));
  stopVibration();
  const n = calls.length;
  hurryVibration();
  assert.equal(calls.length, n);
});

test("a button's tick never cuts short what says more", () => {
  const calls = phone();
  assert.equal(feelPress(), true);
  feelNow("gate");
  assert.equal(feelPress(), false);
  assert.deepEqual(calls, [PATTERNS.press, PATTERNS.gate]);
  stopVibration();
  assert.equal(feelPress(), true);
  setHapticsEnabled(false);
  assert.equal(feelNow("on"), false);
  assert.equal(feelPress(), false);
});
