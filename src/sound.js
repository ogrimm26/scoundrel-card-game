import { renderSound, soundInfo, makeJob, SOUND_NAMES } from "./sound-synth.js";
import { read, write } from "./store.js";

// Plays Scoundrel's sounds (src/sounds makes them, and says which go with a move; fx.js starts those). This module owns the audio, the switch and
// the browser's rules: no sound before the first touch, none from a page out of sight, and on an iPhone the silent
// switch and the player's own music are respected. Nothing here touches the page at import time.

const STORAGE_KEY = "scoundrel.sound";
const RATE = 32000;
const LOOP_RATE = 24000;              // the backgrounds are dark, and long: this keeps them small
const LEVEL = 0.7;
const MAX_VOICES = 18;                // beyond that, the oldest makes way
const WET = 0.12;                     // how much of the hall a sound gets that does not say
const REPEAT_MS = 25;                 // the same sound twice within this would only get louder
const MAX_LEAD_MS = 80;
const WAKE_MS = 400;                  // what is asked for this soon after a touch may wait for the audio to wake
const GIVE_UP_MS = 1000;              // and if it has not woken by then, that is thrown away
const STUCK_MS = 700;
const OPEN_HZ = 9000, SHUT_HZ = 620;  // what comes through that door
const HELPER_MS = 8000;               // a helper that has not answered by then never will
const HALLS = [[0.9, 2600], [2, 1500]];   // the near one and the deep one: how many seconds they ring, and how dark
const FIRST = ["press", "press_gold", "tap", "gate", "deal"];

let ctx = null, master = null, room = null, air = null, band = null;   // room: into the halls' echo. air: the background; it steps back for a blow, and so does the band (music.js)
let door = null, shut = false;        // the band plays behind a door, which is shut while a dialog is open
let halls = [];                       // the near hall and the deep one, each behind its own gain
let echo = [1, 0];                    // and how much of each is heard
let wanted = false;                   // whether the browser's audio should be running: its own state lags behind
let wokenAt = -Infinity, vain = 0;
let looked = null;                    // the audio's own clock when it was last seen to move, and when that was: { time, at }
const samples = new Map();            // "name:variant" -> samples, made once
const buffers = new Map();            // the same as the browser's own buffers
const voices = new Set();             // { source, level }, oldest first
const lastAt = new Map(), lastTake = new Map();
let background = null;                // what should be heard behind it all: { name, gain, fade, out, wait, next }
let playing = null;                   // and what is: { name, level, parts }

const now = () => globalThis.performance?.now?.() ?? Date.now();
const Context = () => globalThis.AudioContext ?? globalThis.webkitAudioContext ?? null;
export const soundSupported = () => typeof Context() === "function";

export function soundEnabled() {
  return read(STORAGE_KEY) !== "off";
}
export function setSoundEnabled(on) {
  if (!on) stopSounds();
  write(STORAGE_KEY, on ? "on" : "off");
  if (on) { wakeSound(); prepareSounds(); makeLoops(); } else rest();
}

const variantsOf = (name) => soundInfo(name).variants ?? 1;
// Another take than last time, if there are any. While they are still being made, only those that are there count: the page
// is not held up to make one more.
function takeOf(name) {
  const all = Array.from({ length: variantsOf(name) }, (_, v) => v), made = all.filter((v) => isMade(name, v)), from = made.length ? made : all;
  const others = from.filter((v) => v !== lastTake.get(name)), pick = others.length ? others : from, take = pick[Math.floor(Math.random() * pick.length)];
  lastTake.set(name, take);
  return take;
}
const isMade = (name, variant = 0) => samples.has(`${name}:${variant}`) || buffers.has(`${name}:${variant}`);
const rateOf = (name) => soundInfo(name).loop ? LOOP_RATE : RATE;
function sampleOf(name, variant) {
  const key = `${name}:${variant}`;
  if (!samples.has(key)) samples.set(key, renderSound(name, rateOf(name), variant + 1));
  return samples.get(key);
}
function bufferOf(name, variant) {
  const key = `${name}:${variant}`;
  if (!buffers.has(key)) {
    const data = sampleOf(name, variant);
    const buffer = ctx.createBuffer(1, data.length, rateOf(name));
    buffer.getChannelData(0).set(data);
    buffers.set(key, buffer);
    samples.delete(key);   // the browser has its own copy now
  }
  return buffers.get(key);
}

// The sounds are made one at a time, ahead of need: by a helper beside the page (sound-worker.js), or, where there is none, on the
// page itself while it is idle. One that is needed before its turn is simply made on the spot.
const todo = [];                      // jobs for makeJob (sound-synth.js), each with done(what was made)
let helper = null, busy = false, answered = false;   // helper: the worker, or false where it does not work
const idle = (fn) => { if (globalThis.requestIdleCallback) requestIdleCallback(fn, { timeout: 2000 }); else setTimeout(fn, 60); };
function work() {
  if (busy) return;
  let job;
  do job = todo.shift(); while (job?.name && isMade(job.name, job.variant));
  if (!job) return;
  busy = true;
  const finish = (made) => {
    busy = false;
    try { job.done(made ?? makeJob(job)); } catch (err) { console.error("sound", err); }
    work();
  };
  const { done, ...order } = job;
  if (helper === null) {
    try { helper = typeof Worker === "function" ? new Worker(new URL("./sound-worker.js", import.meta.url), { type: "module" }) : false; } catch { helper = false; }
  }
  if (!helper) { idle(() => finish()); return; }
  const failed = () => { clearTimeout(slow); helper.terminate(); helper = false; idle(() => finish()); };   // an old browser, or no connection
  const slow = answered ? 0 : setTimeout(failed, HELPER_MS);
  helper.onmessage = ({ data }) => { clearTimeout(slow); answered = true; finish(data); };
  helper.onerror = (e) => { e.preventDefault?.(); failed(); };
  helper.postMessage(order);
}
const orderOf = (name, variant = 0) => ({ name, variant, rate: rateOf(name), done: ([data]) => { if (!isMade(name, variant)) samples.set(`${name}:${variant}`, data); } });

// The band's notes (music.js), after what a tap needs.
export function askFor(order, done) {
  todo.splice(Math.min(todo.length, FIRST.length + 2), 0, { ...order, done });
  work();
}

// In the order they can be needed: the opening screen's, then a fight's, and last the long ones that nobody can need yet.
export function prepareSounds() {
  if (!soundSupported() || !soundEnabled()) return;
  const turn = (name) => FIRST.includes(name) ? 0 : soundInfo(name).late ? 2 : 1;
  const names = SOUND_NAMES.filter((name) => !soundInfo(name).loop).sort((a, b) => turn(a) - turn(b));   // loops are made as they are needed (makeLoops)
  todo.push(...names.flatMap((name) => Array.from({ length: variantsOf(name) }, (_, v) => orderOf(name, v))));
  work();
}

// Browsers allow sound only from inside a touch, a click or a key press, so this is called from those.
export function wakeSound() {
  if (!soundEnabled() || !soundSupported() || globalThis.document?.visibilityState === "hidden") return;
  try {
    if (ctx && stuck()) { ctx.close?.()?.catch?.(() => {}); ctx = null; }
    if (!ctx || ctx.state === "closed") {
      // "ambient" mixes with music that is already playing, and stays quiet when the phone is on silent.
      try { if (globalThis.navigator?.audioSession) navigator.audioSession.type = "ambient"; } catch { /* not there */ }
      ctx = new (Context())({ latencyHint: "interactive" });
      voices.clear();   // they went with the last one. The buffers belong to no context, and are kept
      master = ctx.createGain();
      master.gain.value = LEVEL;
      // Keeps a pile-up of sounds from clipping; a single one passes nearly untouched.
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -6; limiter.knee.value = 6; limiter.ratio.value = 12;
      limiter.attack.value = 0.002; limiter.release.value = 0.12;
      master.connect(limiter).connect(ctx.destination);
      room = ctx.createGain();
      halls = [];
      air = ctx.createGain();
      air.connect(master);
      band = ctx.createGain();
      door = ctx.createBiquadFilter?.() ?? null;
      if (door) { door.type = "lowpass"; door.Q.value = 0.4; door.frequency.value = shut ? SHUT_HZ : OPEN_HZ; band.connect(door).connect(master); } else band.connect(master);
      playing = looked = null;
      askHall(0);
    }
    breathe();   // where the player is may have changed while it was off
    if (ctx.state === "running" && wanted) return;
    // If the phone keeps the sound for itself (a call), every touch asks again. What a touch plays before the sound is back waits in
    // the audio, so it is thrown away when that touch did not bring it back, or a whole call would come out in a heap.
    if (!wanted || now() - wokenAt > WAKE_MS) {
      wokenAt = now();
      clearTimeout(vain);
      vain = setTimeout(() => { if (ctx && ctx.state !== "running") stopSounds(); }, GIVE_UP_MS);
    }
    wanted = true;
    ctx.resume?.()?.then?.(() => { wokenAt = now(); looked = null; }, () => {});
  } catch (err) { console.error("sound", err); ctx = playing = null; }
}
// A few browsers let a page be heard before the first touch, where the player comes often or has put the game on the home screen. Chrome only
// tells by trying, so a first, empty audio is opened and shut again.
export function wakeEarly() {
  if (ctx || !soundEnabled() || !soundSupported() || !globalThis.navigator?.userAgentData) return;
  try {
    const trial = new (Context())(), shut = () => { clearTimeout(end); trial.onstatechange = null; trial.close?.()?.catch?.(() => {}); };
    const end = setTimeout(shut, 1500);
    trial.onstatechange = () => { if (trial.state === "running") { shut(); wakeSound(); } };
  } catch { /* then not */ }
}
// After a call or another app an iPhone can say "running" while nothing comes out: then the audio's own clock stands still.
function stuck() {
  if (ctx.state !== "running" || !wanted) { looked = null; return false; }
  const time = ctx.currentTime;
  if (looked?.time !== time) looked = { time, at: now() };
  return time !== undefined && now() - looked.at > STUCK_MS;
}
const rest = () => { wanted = false; looked = null; if (ctx && ctx.state !== "closed") ctx.suspend?.()?.catch?.(() => {}); };

// The echo of a room, behind a gain of its own.
const hallRate = () => ctx.sampleRate ?? 48000;   // the echo, alone of all the sounds, must have the browser's own rate
function addHall(sides) {
  try {
    const rate = hallRate(), stone = ctx.createBuffer(2, sides[0].length, rate);
    sides.forEach((side, i) => stone.getChannelData(i).set(side));
    const conv = ctx.createConvolver(), level = ctx.createGain();
    conv.normalize = false;
    conv.buffer = stone;
    level.gain.value = echo[halls.length];
    room.connect(level).connect(conv).connect(master);
    halls.push(level);
  } catch (err) { console.error("sound", err); }
}
// Made beside the page like the sounds, but only now, as only now its rate is known: the first touch does not wait for it.
function askHall(which) {
  const mine = ctx;
  todo.unshift({ hall: HALLS[which], rate: hallRate(), done: (sides) => { if (ctx === mine && halls.length === which) addHall(sides); } });
  work();
}
// The deep hall is only heard further down, so it is asked for in a quiet moment (sounds/air.js).
export function buildDeepHall() { if (ctx && halls.length === 1 && !todo.some((job) => job.hall)) askHall(1); }
// Where the player stands: how much comes back from the near hall and from the deep one.
export function setHall(near, deep, fade = 0.6) {
  echo = [near, deep];
  if (ctx) halls.forEach((level, i) => level.gain.setTargetAtTime(echo[i], ctx.currentTime, fade / 3));
}

// How long the phone takes to get a sound out, so a blow's sound can start that much before its picture.
export function soundLead() {
  if (!ctx || ctx.state !== "running") return 0;
  return Math.min(MAX_LEAD_MS, Math.round(((ctx.outputLatency || ctx.baseLatency || 0)) * 1000));
}

// opts: gain (1), rate (pitch and speed, 1), vary (how far the pitch strays each time, 0.05), x (where on the screen,
// 0 left to 1 right), skip (leave out this many seconds of its start), wet (how much of the hall comes back; the sound's own if not given).
// Returns whether it was played.
export function playSound(name, { gain = 1, rate = 1, vary = 0.05, x = 0.5, skip = 0, wet = soundInfo(name).wet ?? WET } = {}) {
  if (!ctx || !soundEnabled() || globalThis.document?.visibilityState === "hidden") return false;
  // Still waking up: what is asked for now is heard a moment later. A context that stays asleep must not save it all up.
  if (ctx.state !== "running" && now() - wokenAt > WAKE_MS) return false;
  const t = now();
  if (t - (lastAt.get(name) ?? -Infinity) < REPEAT_MS) return false;
  if (voices.size >= MAX_VOICES) hush([...voices][0]);
  try {
    const source = ctx.createBufferSource(), level = ctx.createGain();
    source.buffer = bufferOf(name, takeOf(name));
    source.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary);
    level.gain.value = gain;
    let end = source.connect(level);
    if (ctx.createStereoPanner && x !== 0.5) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = Math.max(-1, Math.min(1, (x - 0.5) * 0.9));
      end = end.connect(pan);
    }
    end.connect(master);
    if (wet > 0) {
      const send = ctx.createGain();
      send.gain.value = wet;
      end.connect(send).connect(room);
    }
    const voice = { source, level }, { duck = 0 } = soundInfo(name);
    voices.add(voice);
    source.onended = () => voices.delete(voice);
    source.start(0, skip);
    if (duck) {   // the background steps back at once, and returns when the blow has rung
      const at = ctx.currentTime;
      for (const [{ gain: level }, much] of [[air, duck], [band, duck * 0.7]]) {
        level.cancelScheduledValues(at);
        level.setTargetAtTime(1 - much, at, 0.012);
        level.setTargetAtTime(1, at + 0.18, 0.35);
      }
    }
    lastAt.set(name, t);
    return true;
  } catch (err) { console.error("sound", err); return false; }
}

// Where the band plays: null while nothing may be heard.
export const studio = () => (ctx && ctx.state !== "closed" && wanted && soundEnabled() ? { ctx, out: band, room } : null);
export function shutDoor(is) {
  if (is === shut) return;
  shut = is;
  if (ctx && door) door.frequency.setTargetAtTime(shut ? SHUT_HZ : OPEN_HZ, ctx.currentTime, 0.06);
}

// Out without a click.
function hush(voice, seconds = 0.015) {
  voices.delete(voice);
  try {
    voice.level.gain.setTargetAtTime(0, ctx.currentTime, seconds / 3);
    voice.source.stop(ctx.currentTime + seconds);
    if (ctx.state !== "running") voice.level.disconnect();   // not even its first few ms, when the sound comes back
  } catch { /* already over */ }
}
export function stopSounds() { [...voices].forEach((voice) => hush(voice)); }

// How long nothing has been heard, in ms, so that a far-off detail can wait for a lull.
export const stillFor = () => now() - Math.max(-Infinity, ...lastAt.values());

// What is heard behind it all: one looping sound, or null for silence. It is remembered while the sound is off or the page
// is out of sight, and comes back with it.
// gain, fade: how loud, and the seconds it takes to come up. out: the seconds the last one takes to go. wait: the silence before it
// next: what will probably follow, made ahead while nothing happens
export function setBackground(name, { gain = 1, fade = 1.2, out = fade, wait = 0, next = null } = {}) {
  background = name ? { name, gain, fade, out, wait, next } : null;
  if (playing && playing.name !== name) leave(out);
  makeLoops();
  breathe();
}
// Loops are long, so only the one that is heard and the next are kept.
function makeLoops() {
  const want = [background?.name, background?.next].filter(Boolean);
  for (const name of SOUND_NAMES) if (soundInfo(name).loop && !want.includes(name)) { samples.delete(`${name}:0`); buffers.delete(`${name}:0`); }
  if (!soundSupported() || !soundEnabled()) return;
  for (let i = todo.length; i-- > 0;) if (todo[i].name && soundInfo(todo[i].name).loop) todo.splice(i, 1);
  const orders = want.filter((n) => !isMade(n)).map((name) => { const order = orderOf(name); return { ...order, done: (made) => { order.done(made); breathe(); } }; });
  todo.splice(ctx ? 0 : Math.min(todo.length, FIRST.length), 0, ...orders);
  work();
}
function breathe() {   // see to it that what should be heard is
  if (!ctx || ctx.state === "closed" || !soundEnabled()) return;
  if (playing?.name === background?.name) return;
  try {
    if (playing) leave(background?.out);
    if (!background) return;
    if (isMade(background.name)) playing = startLoop();   // or else when it is made
  } catch (err) { console.error("sound", err); }
}
// The loop is played as the layers its recipe asks for: the same samples again at another speed, each rising and falling by slow
// waves of its own (sway) and never quite keeping its pace (drift). So they never meet the same way twice, and no ear can find the
// place where it starts over.
function startLoop() {
  const { name, gain, fade, wait } = background, level = ctx.createGain(), parts = [], buffer = bufferOf(name, 0);
  level.gain.value = 0;
  level.gain.setTargetAtTime(gain, ctx.currentTime + wait, fade / 3);
  level.connect(air);
  const wave = (hz, depth, param) => {
    const slow = ctx.createOscillator(), much = ctx.createGain();
    slow.frequency.value = hz;
    much.gain.value = depth;
    slow.connect(much).connect(param);
    slow.start(0);
    parts.push(slow);
  };
  for (const { rate = 1, gain: loud = 1, x = 0, sway = [], drift } of soundInfo(name).layers ?? [{}]) {
    const source = ctx.createBufferSource(), own = ctx.createGain(), pan = ctx.createStereoPanner?.();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = rate;
    own.gain.value = loud;
    if (pan) pan.pan.value = x;
    (pan ? source.connect(own).connect(pan) : source.connect(own)).connect(level);
    source.start(0);
    parts.push(source);
    for (const [hz, depth] of sway) wave(hz, loud * depth, own.gain);
    if (drift) wave(drift[0], rate * drift[1], source.playbackRate);
  }
  return { name, level, parts };
}
function leave(seconds = 1.2) {
  const { level, parts } = playing, at = ctx.currentTime;
  playing = null;
  try {
    level.gain.cancelScheduledValues(at);
    level.gain.setTargetAtTime(0, at, seconds / 4);
    parts.forEach((part) => part.stop(at + seconds * 1.5));
  } catch { /* already over */ }
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  // On a touch screen only lifting the finger counts. These run before the game's own listeners, so the first tap is heard.
  for (const type of ["pointerup", "touchend", "click", "keydown"]) window.addEventListener(type, wakeSound, true);
  document.addEventListener("visibilitychange", () => { if (document.hidden) { stopSounds(); rest(); } else if (ctx) wakeSound(); });
  window.addEventListener("pageshow", (e) => { if (e.persisted && ctx) wakeSound(); });   // back from another page
}
