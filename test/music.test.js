import test from "node:test";
import assert from "node:assert/strict";
import { midiOf, readVoice, readPart, nextPart } from "../src/music/notes.js";
import { INSTRUMENTS, renderNote, recordingOf, exact } from "../src/music/instruments.js";
import { SONGS } from "../src/music/songs.js";
import { TRACKS, drawTrack, areasOf, musicEnabled, setMusicEnabled } from "../src/music.js";

const seconds = (song, parts) => parts.reduce((s, p) => s + readPart(song, p).seconds, 0);
const names = (song) => song.form.flat();

test("notes, lengths, marks and bar lines are read as they are written", () => {
  assert.deepEqual(["c4", "a4", "bb3", "f#5", "d-1"].map(midiOf), [60, 69, 58, 78, 2]);
  assert.deepEqual(readVoice("d4+f4:1! -:1/2 e4:3/2? | -:3", 3, 2), [
    { at: 0, len: 1, midi: 62, vel: 1.25 }, { at: 0, len: 1, midi: 65, vel: 1.25 }, { at: 1.5, len: 1.5, midi: 64, vel: 0.72 }]);
  assert.throws(() => readVoice("d4:1 | d4:2", 3, 1), /bar line/);
  assert.throws(() => readVoice("d4:2", 3, 1), /beats long/);
  assert.throws(() => readVoice("d4", 3, 1), /what is/);
  assert.throws(() => midiOf("h4"), /no such note/);
});

test("every song is written without a slip, in the dungeon's own key", () => {
  // D minor with its leading note, and the major third and sixth that a cadence may borrow. The sounds of the game are all in it.
  const key = new Set([2, 4, 5, 7, 9, 10, 0, 1, 6, 11]), odd = new Set([1, 6, 11]);
  for (const [name, song] of Object.entries(SONGS)) {
    assert.equal(song.name, name);
    assert.ok(Object.keys(song.parts).every((p) => names(song).includes(p)), `${name} has a part that is never played`);
    let all = 0, strange = 0;
    for (const p of names(song)) for (const { midi, voice, vel } of readPart(song, p).notes) {
      const { play } = song.voices[voice];
      assert.ok(vel > 0);
      if (exact(play)) { assert.ok(INSTRUMENTS[play].notes.includes(midi), `${name}, ${p}: no such drum ${midi}`); continue; }
      const { rate } = recordingOf(play, midi);
      assert.ok(rate > 0.56 && rate < 1.6, `${name}, ${p}, ${voice}: ${midi} is too far from any recording of the ${play}`);
      assert.ok(key.has(midi % 12), `${name}, ${p}, ${voice}: ${midi} is out of key`);
      all += 1;
      if (odd.has(midi % 12)) strange += 1;
    }
    assert.ok(strange / all < 0.14, `${name} wanders out of D minor: ${strange} of ${all}`);
  }
});

test("a song goes round for ever without playing the same minute twice", () => {
  for (const song of Object.values(SONGS)) {
    const start = song.from ?? 0, once = song.form.slice(start).map((p) => [p].flat()[0]);
    assert.ok(seconds(song, once) >= 55, `${song.name}: ${seconds(song, once).toFixed(0)} s`);
    let i = -1, part;
    for (let k = 0; k < 60; k++) { [i, part] = nextPart(song, i); assert.ok(song.parts[part], `${song.name}: ${part}`); }
  }
});

test("the instruments sound, are even, small, and go round without a seam", () => {
  let all = 0;
  for (const [name, { notes, hold }] of Object.entries(INSTRUMENTS)) for (const note of notes) {
    const a = renderNote(name, note);
    let peak = 0;
    for (const v of a) { assert.ok(Number.isFinite(v)); peak = Math.max(peak, Math.abs(v)); }
    assert.ok(peak > 0.2 && peak < 0.95, `${name} ${note}: ${peak}`);
    all += a.length * 4;
    if (!hold) { assert.ok(Math.abs(a.at(-1)) < 0.01, `${name} ${note} ends in a click`); continue; }
    const from = Math.round(hold[0] * 24000);   // the step over the seam is no bigger than the steps of the wave after it
    const step = Math.abs(a[from] - a.at(-1)), beside = Math.max(...Array.from({ length: 120 }, (_, i) => i + 1).map((i) => Math.abs(a[from + i] - a[from + i - 1])));
    assert.ok(step < beside * 1.6 + 0.02, `${name} ${note}: ${step.toFixed(3)} beside ${beside.toFixed(3)}`);
  }
  assert.ok(all < 5.5e6, `${(all / 1e6).toFixed(1)} MB`);
});

test("a track is never followed by itself, and lasts one area or two", () => {
  for (const was of [null, ...TRACKS]) for (let i = 0; i < 20; i++) { const next = drawTrack(was, () => i / 20); assert.ok(TRACKS.includes(next)); if (TRACKS.length > 1) assert.notEqual(next, was); }
  assert.deepEqual([0, 0.49, 0.5, 0.99].map((r) => areasOf(() => r)), [1, 1, 2, 2]);
});

test("the music has its own switch, on until it is turned off", () => {
  assert.equal(musicEnabled(), true);
  setMusicEnabled(false);
  assert.equal(musicEnabled(), false);
  setMusicEnabled(true);
  assert.equal(musicEnabled(), true);
});
