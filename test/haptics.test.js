import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import {
  hapticPattern, hapticDelay, hitPattern, vibrate, hapticsEnabled, setHapticsEnabled, hapticsSupported,
  hapticsUsable, stopVibration, PATTERNS, MIN_PULSE_MS, hitWithContact, withRoomCoda } from "../src/haptics.js";

const total = (pattern) => pattern.reduce((a, b) => a + b, 0);
const pulses = (pattern) => pattern.filter((_, i) => i % 2 === 0);
const hit = (amount) => ({ type: "hit", amount, from: 20, to: 20 - amount, rank: amount, cardId: "spades-" + amount });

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

test("dealing alone never buzzes, nor does an empty move", () => {
  assert.equal(hapticPattern([{ type: "deal", ids: ["a", "b"] }]), null);
  assert.equal(hapticPattern([{ type: "deal", ids: ["a"], fresh: true }]), null);
  assert.equal(hapticPattern([]), null);
  assert.equal(hapticPattern(null), null);
});

test("one move gives one pattern, the strongest moment winning", () => {
  assert.deepEqual(hapticPattern([hit(5), { type: "lose" }]), PATTERNS.lose);
  assert.deepEqual(hapticPattern([{ type: "block", cardId: "x" }, { type: "weaponKill", weaponId: "w", bound: 4 }, { type: "win" }]), PATTERNS.win);
  assert.deepEqual(hapticPattern([{ type: "win" }, { type: "lose" }]), PATTERNS.lose);
  assert.deepEqual(hapticPattern([hit(3), { type: "weaponKill", weaponId: "w", bound: 9 }, { type: "roomClear" }, { type: "deal", ids: ["a"] }]), hitPattern(3));
  assert.deepEqual(hapticPattern([{ type: "block", cardId: "x" }, { type: "weaponKill", weaponId: "w", bound: 4 }]), PATTERNS.block);
  assert.deepEqual(hapticPattern([{ type: "heal", cardId: "h", amount: 5 }, { type: "roomClear" }, { type: "deal", ids: ["a"] }]), PATTERNS.heal);
  assert.deepEqual(hapticPattern([{ type: "flee", ids: ["a"] }, { type: "deal", ids: ["b"] }]), PATTERNS.flee);
  assert.deepEqual(hapticPattern([{ type: "weaponKill", weaponId: "w", bound: 4 }]), PATTERNS.tick);
  assert.deepEqual(hapticPattern([{ type: "roomClear" }, { type: "deal", ids: ["a"] }]), PATTERNS.tick);
  assert.deepEqual(hapticPattern([{ type: "fizzle", cardId: "h" }]), PATTERNS.fizzle);
});

test("a first weapon is one firm click; swapping blades is a two-part clunk", () => {
  assert.deepEqual(PATTERNS.equip, [40]);
  assert.deepEqual(hapticPattern([{ type: "equip", cardId: "d" }]), PATTERNS.equip);
  assert.deepEqual(hapticPattern([{ type: "equip", cardId: "d", replaced: false }]), PATTERNS.equip);
  assert.deepEqual(hapticPattern([{ type: "equip", cardId: "d", replaced: true, oldId: "e" }]), PATTERNS.swap);
  assert.equal(pulses(PATTERNS.swap).length, 2);
  assert.notDeepEqual(PATTERNS.swap, PATTERNS.equip);
  // A copy, so the caller can't change the table.
  hapticPattern([{ type: "equip", cardId: "d", replaced: true }]).push(1);
  assert.equal(PATTERNS.swap.length, 3);
});

test("hits scale with damage, from a light tap to a heavy thud", () => {
  assert.deepEqual(hitPattern(1), [30]);
  assert.deepEqual(hitPattern(2), [38]);
  assert.deepEqual(hitPattern(10), [102]);
  assert.deepEqual(hitPattern(14), hitPattern(10));
  assert.deepEqual(hitPattern(0), hitPattern(1));
  assert.deepEqual(hitPattern("x"), hitPattern(1));
  for (let n = 2; n < 14; n++) assert.ok(hitPattern(n)[0] >= hitPattern(n - 1)[0], `grows at ${n}`);
  assert.deepEqual(hapticPattern([hit(2), hit(9)]), hitPattern(9));
  hapticPattern([{ type: "lose" }]).push(999);
  assert.equal(PATTERNS.lose.length, 5);
});

test("a hit is a contact tick at the tap, then the thud on the blow, in one pattern", () => {
  assert.deepEqual(hitWithContact(4, 310), [30, 280, 54]);
  assert.deepEqual(hitWithContact(4, 50), [54]);       // blow too close to the tap: just the thud
  assert.deepEqual(hitWithContact(4, 0), [54]);
});

test("a room clear adds a short coda to the move's pattern", () => {
  assert.deepEqual(withRoomCoda([54], [hit(4), { type: "roomClear" }]), [54, 50, 30]);
  assert.deepEqual(withRoomCoda([54], [hit(4)]), [54]);
  assert.equal(withRoomCoda(null, [{ type: "roomClear" }]), null);
});

test("every pulse is long enough for a cheap motor to spin up", () => {
  assert.equal(MIN_PULSE_MS, 30);
  for (const [name, p] of Object.entries(PATTERNS)) {
    for (const ms of pulses(p)) assert.ok(ms >= MIN_PULSE_MS, `${name} has a ${ms} ms pulse`);
  }
  for (let n = 1; n <= 14; n++) for (const ms of pulses(hitPattern(n))) assert.ok(ms >= MIN_PULSE_MS, `hit ${n}`);
});

test("patterns for a move fit inside a quick tap; only win and lose run long", () => {
  for (const [name, p] of Object.entries(PATTERNS)) {
    assert.ok(total(p) <= (name === "lose" ? 500 : name === "win" ? 300 : 120), `${name} too long`);
    assert.ok(p.every((ms) => Number.isInteger(ms) && ms > 0), `${name} has bad values`);
    assert.equal(p.length % 2, 1, `${name} should end on a pulse`);
  }
  for (let n = 1; n <= 14; n++) assert.ok(total(hitPattern(n)) <= 120);
  const moves = ["block", "heal", "equip", "swap", "flee"].map((k) => PATTERNS[k].join(","));
  assert.equal(new Set(moves).size, moves.length);
});

test("a hit waits for the blow; everything else buzzes at once", () => {
  assert.equal(hapticDelay([hit(4)], 310), 310);
  assert.equal(hapticDelay([hit(20), { type: "lose" }], 110), 110);
  assert.equal(hapticDelay([{ type: "heal", amount: 3 }], 310), 0);
  assert.equal(hapticDelay([{ type: "block" }, { type: "weaponKill" }], 310), 0);
  assert.equal(hapticDelay([], 310), 0);
});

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
  vibrate(PATTERNS.lose);
  setHapticsEnabled(false);
  assert.deepEqual(calls, [PATTERNS.lose, 0]);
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

test("the room-clear coda only follows short patterns", () => {
  assert.deepEqual(withRoomCoda([40], [{ type: "roomClear" }]), [40, 50, 30]);
  assert.deepEqual(withRoomCoda([35, 45, 40], [{ type: "roomClear" }]), [35, 45, 40]);
});
