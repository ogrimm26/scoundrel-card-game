import { renderSound, SOUND_NAMES } from "./sound-synth.js";
import { read, write } from "./store.js";

// Plays Scoundrel's sounds (sound-synth.js makes them). fx.js says when; this module owns the audio, the switch and
// the browser's rules: no sound before the first touch, none from a page out of sight, and on an iPhone the silent
// switch and the player's own music are respected. Nothing here touches the page at import time.

const STORAGE_KEY = "scoundrel.sound";
const RATE = 32000;
const LEVEL = 0.7;
const MAX_VOICES = 14;
const VARIANTS = { bones: 3, cut_sword: 3, cut_dagger: 3 };   // the rest vary by pitch alone
const REPEAT_MS = 25;                 // the same sound twice within this would only get louder
const MAX_LEAD_MS = 80;

let ctx = null, master = null;
let wanted = false;                   // whether the browser's audio should be running: its own state lags behind
let wokenAt = -Infinity;
const samples = new Map();            // "name:variant" -> samples, made once
const buffers = new Map();            // the same as the browser's own buffers
const voices = new Set();
const lastAt = new Map();

const now = () => globalThis.performance?.now?.() ?? Date.now();
const Context = () => globalThis.AudioContext ?? globalThis.webkitAudioContext ?? null;
export const soundSupported = () => typeof Context() === "function";

export function soundEnabled() {
  return read(STORAGE_KEY) !== "off";
}
export function setSoundEnabled(on) {
  if (!on) stopSounds();
  write(STORAGE_KEY, on ? "on" : "off");
  if (on) wakeSound(); else rest();
}

const variantsOf = (name) => VARIANTS[name] ?? 1;
function sampleOf(name, variant) {
  const key = `${name}:${variant}`;
  if (!samples.has(key)) samples.set(key, renderSound(name, RATE, variant + 1));
  return samples.get(key);
}
function bufferOf(name, variant) {
  const key = `${name}:${variant}`;
  if (!buffers.has(key)) {
    const data = sampleOf(name, variant);
    const buffer = ctx.createBuffer(1, data.length, RATE);
    buffer.getChannelData(0).set(data);
    buffers.set(key, buffer);
  }
  return buffers.get(key);
}

// Makes the sounds one at a time while the browser is idle, so no tap ever waits for one. The long ones that end a run
// come last: nobody can need them yet.
export function prepareSounds() {
  if (!soundSupported()) return;
  const late = ["win", "lose"];
  const todo = [...SOUND_NAMES.filter((name) => !late.includes(name)), ...late].flatMap((name) => Array.from({ length: variantsOf(name) }, (_, v) => [name, v]));
  const idle = globalThis.requestIdleCallback ? (fn) => requestIdleCallback(fn, { timeout: 2000 }) : (fn) => setTimeout(fn, 60);
  const next = () => {
    const job = todo.shift();
    if (!job) return;
    try { sampleOf(...job); } catch (err) { console.error("sound", err); return; }
    idle(next);
  };
  idle(next);
}

// Browsers allow sound only from inside a touch, a click or a key press, so this is called from those.
export function wakeSound() {
  if (!soundEnabled() || !soundSupported() || globalThis.document?.visibilityState === "hidden") return;
  try {
    if (!ctx || ctx.state === "closed") {
      // "ambient" mixes with music that is already playing, and stays quiet when the phone is on silent.
      try { if (globalThis.navigator?.audioSession) navigator.audioSession.type = "ambient"; } catch { /* not there */ }
      ctx = new (Context())({ latencyHint: "interactive" });
      buffers.clear();
      master = ctx.createGain();
      master.gain.value = LEVEL;
      // Keeps a pile-up of sounds from clipping; a single one passes nearly untouched.
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -6; limiter.knee.value = 6; limiter.ratio.value = 12;
      limiter.attack.value = 0.002; limiter.release.value = 0.12;
      master.connect(limiter).connect(ctx.destination);
    }
    if (ctx.state === "running" && wanted) return;
    // Only the first call counts as waking up. If the phone keeps the sound for itself (a call), later taps ask again
    // but nothing is saved up meanwhile.
    if (!wanted) wokenAt = now();
    wanted = true;
    ctx.resume?.()?.then?.(() => { wokenAt = now(); }, () => {});
  } catch (err) { console.error("sound", err); ctx = null; }
}
const rest = () => { wanted = false; if (ctx && ctx.state !== "closed") ctx.suspend?.()?.catch?.(() => {}); };

// How long the phone takes to get a sound out, so a blow's sound can start that much before its picture.
export function soundLead() {
  if (!ctx || ctx.state !== "running") return 0;
  return Math.min(MAX_LEAD_MS, Math.round(((ctx.outputLatency || ctx.baseLatency || 0)) * 1000));
}

// opts: gain (1), rate (pitch and speed, 1), vary (how far the pitch strays each time, 0.05), x (where on the screen,
// 0 left to 1 right), skip (leave out this many seconds of its start). Returns whether it was played.
export function playSound(name, { gain = 1, rate = 1, vary = 0.05, x = 0.5, skip = 0 } = {}) {
  if (!ctx || !soundEnabled() || globalThis.document?.visibilityState === "hidden") return false;
  // Still waking up: what is asked for now is heard a moment later. A context that stays asleep must not save it all up.
  if (ctx.state !== "running" && now() - wokenAt > 400) return false;
  const t = now();
  if (t - (lastAt.get(name) ?? -Infinity) < REPEAT_MS) return false;
  if (voices.size >= MAX_VOICES) return false;
  try {
    const source = ctx.createBufferSource(), level = ctx.createGain();
    source.buffer = bufferOf(name, Math.floor(Math.random() * variantsOf(name)));
    source.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary);
    level.gain.value = gain;
    let end = source.connect(level);
    if (ctx.createStereoPanner && x !== 0.5) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = Math.max(-1, Math.min(1, (x - 0.5) * 0.9));
      end = end.connect(pan);
    }
    end.connect(master);
    voices.add(source);
    source.onended = () => voices.delete(source);
    source.start(0, skip);
    lastAt.set(name, t);
    return true;
  } catch (err) { console.error("sound", err); return false; }
}

export function stopSounds() {
  voices.forEach((source) => { try { source.stop(); } catch { /* already over */ } });
  voices.clear();
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  // On a touch screen only lifting the finger counts. These run before the game's own listeners, so the first tap is heard.
  for (const type of ["pointerup", "touchend", "click", "keydown"]) window.addEventListener(type, wakeSound, true);
  document.addEventListener("visibilitychange", () => { if (document.hidden) { stopSounds(); rest(); } else if (ctx) wakeSound(); });
}
