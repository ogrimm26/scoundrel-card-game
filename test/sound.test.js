import test, { afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { SOUND_NAMES, renderSound, soundInfo } from "../src/sound-synth.js";
import { playSound, wakeSound, setSoundEnabled, soundEnabled, soundSupported, stopSounds, soundLead, setBackground } from "../src/sound.js";

const RATE = 32000;
const peak = (a) => a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
// Loudest 50 ms, after taking away what a phone's small speaker can't play (two steps of 6 dB below 500 Hz).
function loud(a, phone = true) {
  let x = a;
  if (phone) for (let pass = 0; pass < 2; pass++) { const k = 1 / (1 + 2 * Math.PI * 500 / RATE); let y = 0, was = 0; x = x.map((v) => { y = k * (y + v - was); was = v; return y; }); }
  const n = RATE * 0.05; let sum = 0, best = 0;
  for (let i = 0; i < x.length; i++) { sum += x[i] ** 2 - (i >= n ? x[i - n] ** 2 : 0); best = Math.max(best, sum); }
  return 10 * Math.log10(best / n + 1e-12);
}

test("every sound is clean: finite, never clipped, centred, and quiet again at its end", () => {
  for (const name of SOUND_NAMES) {
    const a = renderSound(name, RATE);
    assert.ok(a.every(Number.isFinite), name);
    assert.ok(peak(a) > 0.1 && peak(a) <= 0.95, `${name} peaks at ${peak(a)}`);
    assert.ok(Math.abs(a.reduce((s, v) => s + v, 0) / a.length) < 0.01, `${name} is off centre`);
    if (soundInfo(name).loop) continue;   // it has no end: world.test.js looks at its seam
    assert.ok(peak(a.slice(-32)) < 0.01, `${name} ends with a click`);
    assert.ok(Math.abs(a[0]) < 0.15, `${name} starts with a click`);
  }
});

test("the same seed gives the same sound, another seed another heap of bones", () => {
  assert.deepEqual(renderSound("bones", RATE, 1), renderSound("bones", RATE, 1));
  assert.notDeepEqual(renderSound("bones", RATE, 1), renderSound("bones", RATE, 2));
});

test("the heavier the blow the louder, on a phone's speaker too, and a tap is far below them all", () => {
  const order = ["tap", "hit_light", "hit_mid", "hit_heavy", "hit_boss"].map((n) => loud(renderSound(n, RATE)));
  for (let i = 1; i < order.length; i++) assert.ok(order[i] > order[i - 1], order.map((v) => v.toFixed(1)).join(" "));
  assert.ok(order[1] - order[0] > 8);
});

test("sounds of quick moves are short", () => {
  for (const name of ["tap", "press", "tick", "deal", "swing_dagger", "swing_sword", "swing_soldier", "swing_spear"]) assert.ok(renderSound(name, RATE).length / RATE <= 0.15, name);
});

test("every sound the game asks for exists, and every one made is used", () => {
  const files = readdirSync(new URL("../src/", import.meta.url), { recursive: true }).filter((f) => f.endsWith(".js") && f !== "sounds/track.js");
  const src = files.map((f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8").replace(/^  \w+: \{ s: /gm, "")).join("\n");
  const asked = new Set([...src.matchAll(/"(\w+)"/g)].map((m) => m[1]));
  for (const name of SOUND_NAMES) assert.ok(asked.has(name) || /^(swing|bite|cut|ring|equip|drop)_/.test(name), `${name} is never played`);
  for (const kind of ["dagger", "sword", "soldier", "spear", "greatsword"]) assert.ok(SOUND_NAMES.includes(`swing_${kind}`) && SOUND_NAMES.includes(`bite_${kind}`));
  for (const kind of ["fist", "dagger", "sword", "spear", "greatsword"]) assert.ok(SOUND_NAMES.includes(`cut_${kind}`));
});

// ---- the player, against a stand-in for the browser's audio ----
const KEYS = ["AudioContext", "document", "localStorage", "navigator"];
const saved = new Map(KEYS.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
const stub = (key, value) => Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
afterEach(() => { stopSounds(); for (const [k, d] of saved) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; });
const started = [];
const param = () => ({ setTargetAtTime() {}, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} });
const node = () => ({ connect: (to) => to, gain: param(), pan: {}, playbackRate: {}, threshold: {}, knee: {}, ratio: {}, attack: {}, release: {} });
class FakeContext {
  constructor() { this.state = "suspended"; this.destination = {}; this.outputLatency = 0.03; FakeContext.last = this; }
  createGain() { return node(); } createDynamicsCompressor() { return node(); } createStereoPanner() { return node(); } createConvolver() { return node(); }
  createBuffer(_, n) { return { getChannelData: () => new Float32Array(n) }; }
  createBufferSource() { const s = { ...node(), start: () => started.push(s), stop: () => { s.stopped = true; } }; return s; }
  createOscillator() { return { ...node(), frequency: {}, start() {}, stop() {} }; }
  resume() { this.state = "running"; return Promise.resolve(); }
  suspend() { this.state = "suspended"; return Promise.resolve(); }
}

test("no sound before the first touch, one after it, none when switched off or out of sight, and the switch sticks", () => {
  const store = new Map();
  stub("localStorage", { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) });
  const doc = { visibilityState: "visible" };
  stub("document", doc); stub("AudioContext", FakeContext); stub("navigator", { audioSession: {} });
  assert.ok(soundSupported() && soundEnabled());
  assert.equal(playSound("tap"), false);
  wakeSound();
  assert.equal(navigator.audioSession.type, "ambient");
  assert.equal(playSound("tap"), true);
  assert.equal(playSound("tap"), false, "the same sound twice at once is played once");
  assert.equal(soundLead(), 30);
  doc.visibilityState = "hidden";
  assert.equal(playSound("deal"), false);
  doc.visibilityState = "visible";
  setSoundEnabled(false);
  assert.equal(playSound("block"), false);
  assert.equal(store.get("scoundrel.sound"), "off");
  assert.equal(FakeContext.last.state, "suspended");
  setSoundEnabled(true);
  assert.equal(store.get("scoundrel.sound"), "on");
  assert.equal(playSound("block"), true);
  assert.equal(started.length, 2);
});

test("the background waits for the first touch, changes with the place, and what changed while it was off comes back with the sound", async () => {
  const store = new Map(), idle = () => new Promise((done) => setTimeout(done, 400));
  stub("localStorage", { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) });
  stub("document", { visibilityState: "visible" }); stub("AudioContext", FakeContext); stub("navigator", {});
  if (FakeContext.last) FakeContext.last.state = "closed";   // as if nothing had been heard yet
  const loops = () => started.filter((s) => s.loop && !s.stopped).length, layers = (name) => soundInfo(name).layers.length;
  setBackground("candles", { next: "night" });
  await idle();
  assert.equal(loops(), 0);
  wakeSound();
  assert.equal(loops(), layers("candles"));
  wakeSound();
  assert.equal(loops(), layers("candles"), "every later touch leaves it alone");
  setBackground("night");
  assert.equal(loops(), layers("night"), "the next one was ready, and the last one goes");
  setSoundEnabled(false);
  setBackground("candles");
  await idle();
  assert.equal(loops(), 0);
  setSoundEnabled(true);
  await idle();
  assert.equal(loops(), layers("candles"));
  setBackground(null);
  assert.equal(loops(), 0);
});

test("a browser with no audio, or no storage, is no trouble", () => {
  delete globalThis.AudioContext;
  Object.defineProperty(globalThis, "localStorage", { configurable: true, get() { throw new Error("refused"); } });
  assert.equal(soundSupported(), false);
  assert.doesNotThrow(() => { wakeSound(); setSoundEnabled(false); });
  assert.equal(soundEnabled(), false, "switched off stays off, stored or not");
  setSoundEnabled(true);
  assert.equal(soundEnabled(), true);
});

test("a helper beside the page makes the sounds, and where it fails the page makes them itself", async () => {
  const store = new Map(), asked = [];
  stub("localStorage", { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) });
  stub("document", { visibilityState: "visible" }); stub("AudioContext", FakeContext); stub("navigator", {});
  let sound;
  class Helper {
    postMessage(job) {
      asked.push(job);
      if (asked.length === 3) setTimeout(() => this.onerror({}));
      else setTimeout(() => this.onmessage({ data: [renderSound(job.name, job.rate, job.variant + 1)] }));
    }
    terminate() { this.over = true; }
  }
  stub("Worker", Helper);
  try {
    sound = await import("../src/sound.js?helped");
    sound.prepareSounds();
    await new Promise((done) => setTimeout(done, 300));
    assert.deepEqual(asked.map((j) => j.name).slice(0, 1), ["tap"], "what is needed first is made first");
    assert.equal(asked.length, 3, "after it has failed it is not asked again");
    assert.ok(asked.every((j) => !("done" in j)));
    sound.wakeSound();
    const before = started.length;
    assert.ok(sound.playSound("tap") && sound.playSound("win"), "made or not, it plays");
    assert.equal(started.length, before + 2);
  } finally { stub("Worker", undefined); }
});
