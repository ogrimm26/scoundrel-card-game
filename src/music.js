// Plays the soundtrack: which song goes where, and its notes, live, a second or so ahead (music/notes.js has the notation, music/instruments.js
// the instruments). It keeps the browser's own clock, so a busy moment on the page is never heard in it.
import { studio, askFor, soundEnabled } from "./sound.js";
import { INSTRUMENTS, recordingOf } from "./music/instruments.js";
import { readPart, nextPart, voicesOf } from "./music/notes.js";
import { SONGS } from "./music/songs.js";
import { read, write } from "./store.js";

export const TRACKS = Object.keys(SONGS).filter((name) => name !== "menu");   // the dungeon's
const LEVEL = 0.46;                     // under everything that happens at the table
const TICK_MS = 250, AHEAD = 1.4;       // how often it looks, and how many seconds it writes down in advance
const NOTE_RATE = 24000;

// Its own switch, beside the one for all sound: many like the blades and have music of their own.
const STORAGE_KEY = "scoundrel.music";
export const musicEnabled = () => read(STORAGE_KEY) !== "off";
export function setMusicEnabled(on) {
  write(STORAGE_KEY, on ? "on" : "off");
  if (on) silence = 0.2; else leave(0.25);
  tick();
}

// ---- which one ----
// A run has one song, from its first room to its last. Its name is kept beside the run (run.js), so a run that is picked up again, on the next
// visit or in another tab, goes on with its own.
const TRACK_KEY = "scoundrel.track";
let title = false, over = null, wanted = null;   // over: whether the run has ended. Null: none has been shown yet
// Another than the last one.
export function drawTrack(was, random = Math.random) {
  const others = TRACKS.filter((name) => name !== was);
  return others[Math.floor(random() * others.length)];
}
// A new run begins, or a lesson: it draws its song.
export function newTrack(random) {
  over = false;
  const track = drawTrack(read(TRACK_KEY), random);
  write(TRACK_KEY, track);
  return track;
}
export function trackOfRun() {
  const kept = read(TRACK_KEY);
  return TRACKS.includes(kept) ? kept : newTrack();
}

export function musicOfTitle(up) {
  title = up;
  choose(up ? { out: 0.6, wait: 0.4 } : { out: 0.5, wait: 2.6 });
}
// After each move. Over the end screen the theme of the castle comes in once the song of the ending has been sung.
export function musicOfRun(isOver) {
  const ended = isOver && over === false;
  over = isOver;
  if (!title) choose(ended ? { out: 0.35, wait: 7.5 } : { out: 0.5, wait: 1.2 });
}
function choose(how) {
  const name = title || over ? "menu" : over === null ? null : trackOfRun();
  if (name === wanted) return;
  wanted = name;
  start(name && SONGS[name], how);
}

// ---- playing it ----
let song = null, on = null, timer = null, silence = 0;   // silence: the seconds to wait before the first note
// on: { ctx, level, strips, form, notes, i, start, end } while it is heard
const kept = new Map();                      // "instrument:note" -> samples, then the browser's own buffer
const asked = new Set();

function start(next, { out = 0.5, wait = 0 } = {}) {
  leave(out);
  song = next;
  if (song && musicEnabled()) gather(song);
  if (song && !timer) timer = setInterval(tick, TICK_MS);
  if (!song && timer) timer = clearInterval(timer) ?? null;
  silence = wait;
  tick();
}
const recordings = (one) => [...new Set(Object.values(one.parts).flatMap((part) => Object.keys(voicesOf(part))).map((v) => one.voices[v].play))]
  .flatMap((name) => INSTRUMENTS[name].notes.map((note) => [name, note]));
// Has its instruments made, beside the page.
function gather(one) {
  for (const [name, note] of recordings(one)) {
    const key = `${name}:${note}`;
    if (kept.has(key) || asked.has(key)) continue;
    asked.add(key);
    askFor({ tone: name, note, rate: NOTE_RATE }, ([data]) => { kept.set(key, data); });
  }
}
const ready = (one) => recordings(one).every(([name, note]) => kept.has(`${name}:${note}`));
function bufferOf(ctx, name, note) {
  const key = `${name}:${note}`, made = kept.get(key);
  if (!(made instanceof Float32Array)) return made;
  const buffer = ctx.createBuffer(1, made.length, NOTE_RATE);
  buffer.getChannelData(0).set(made);
  kept.set(key, buffer);
  return buffer;
}

function tick() {
  if (!song || !musicEnabled()) return;
  const at = studio();
  if (!at) { if (on && !soundEnabled()) leave(0.05); return; }   // it is off, or has not been woken yet
  if (on && on.ctx !== at.ctx) on = null;                         // the browser gave us another one
  try {
    if (!on) {
      if (!ready(song)) return gather(song);
      sit(at);
    }
    const now = at.ctx.currentTime, until = now + AHEAD;
    for (;;) {
      const note = on.notes[on.i];
      if (!note) {
        if (on.end > until) break;
        turn(on.end);
        continue;
      }
      if (on.start + note.at > until) break;
      if (on.start + note.at > now - 0.15) play(note, on.start + note.at);   // what a frozen page has missed is not made up for
      on.i += 1;
    }
  } catch (err) { console.error("music", err); leave(0.05); song = null; }
}
// Everyone takes their place: one strip for each voice.
function sit({ ctx, out, room }) {
  const level = ctx.createGain(), strips = {};
  level.gain.value = LEVEL * (song.gain ?? 1);
  level.connect(out);
  for (const [voice, { play, gain = 1, x = 0, wet = 0.25 }] of Object.entries(song.voices)) {
    const strip = ctx.createGain(), pan = ctx.createStereoPanner?.(), send = ctx.createGain();
    strip.gain.value = gain * INSTRUMENTS[play].gain;
    if (pan) pan.pan.value = x;
    const end = pan ? strip.connect(pan) : strip;
    end.connect(level);
    send.gain.value = wet * LEVEL * (song.gain ?? 1);
    end.connect(send).connect(room);
    strips[voice] = { strip, send };
  }
  on = { ctx, level, strips, form: -1, playing: new Set() };
  turn(ctx.currentTime + 0.1 + silence);
  silence = 0;
}
function turn(at) {
  const [form, name] = nextPart(song, on.form), { seconds, notes } = readPart(song, name);
  Object.assign(on, { form, notes, i: 0, start: at, end: at + seconds });
}
function play({ midi, len, vel, to, voice }, at) {
  const { ctx } = on, name = song.voices[voice].play, { hold, let: end } = INSTRUMENTS[name], { from, rate } = recordingOf(name, midi);
  const source = ctx.createBufferSource(), level = ctx.createGain(), late = Math.max(at + Math.random() * 0.008, ctx.currentTime);   // nobody plays like a clock
  source.buffer = bufferOf(ctx, name, from);
  source.playbackRate.value = rate;
  if (hold) Object.assign(source, { loop: true, loopStart: hold[0], loopEnd: hold[1] });
  const touch = 0.94 + Math.random() * 0.12;
  level.gain.value = vel * touch;
  source.connect(level).connect(on.strips[voice].strip);
  source.start(late);
  if (end) {
    if (hold && to !== vel) level.gain.setValueAtTime(vel * touch, late).linearRampToValueAtTime(to * touch, late + len);   // it swells, or fades
    level.gain.setTargetAtTime(0, late + len, end / 3);
    source.stop(late + len + end * 2);
  }
  const { playing } = on;
  playing.add(source);
  source.onended = () => { playing.delete(source); level.disconnect(); };
}
function leave(seconds) {
  if (!on) return;
  const { ctx, level, strips, playing } = on, at = ctx.currentTime;
  on = null;
  try {
    level.gain.setTargetAtTime(0, at, seconds / 4);
    for (const { send } of Object.values(strips)) send.gain.setTargetAtTime(0, at, seconds / 4);
    playing.forEach((source) => source.stop(at + seconds * 1.5));
  } catch { /* already over */ }
  setTimeout(() => { level.disconnect(); for (const { send } of Object.values(strips)) send.disconnect(); }, seconds * 2000 + 200);
}
