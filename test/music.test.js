import test from "node:test";
import assert from "node:assert/strict";
import { midiOf, octaves, readLoud, readVoice, readPart, nextPart } from "../src/music/notes.js";
import { INSTRUMENTS, renderNote, recordingOf, exact } from "../src/music/instruments.js";
import { SONGS } from "../src/music/songs.js";
import { TRACKS, drawTrack, newTrack, trackOfRun, musicEnabled, setMusicEnabled } from "../src/music.js";

const seconds = (song, parts) => parts.reduce((s, p) => s + readPart(song, p).seconds, 0);
const names = (song) => song.form;
// The first tune of a song: from the front to its first close, before the same tune comes again in other clothes.
const TUNES = { menu: ["a", "b"], lantern: ["a", "b", "a2"], ribs: ["a", "a2", "b", "a4"], scoundrel: ["a", "b", "a2"] };
const drum = (song, { voice }) => exact(song.voices[voice].play);
// What is on top, one note at a time.
function top(song, part) {
  const notes = readPart(song, part).notes.filter((n) => !drum(song, n)), at = [...new Set(notes.map((n) => n.at))];
  return at.map((t) => notes.filter((n) => n.at === t).reduce((a, b) => (b.midi > a.midi ? b : a)));
}

test("notes, lengths, marks and bar lines are read as they are written", () => {
  assert.deepEqual(["c4", "a4", "bb3", "f#5", "d-1"].map(midiOf), [60, 69, 58, 78, 2]);
  assert.deepEqual(readVoice("d4+f4:1! -:1/2 e4:3/2? | -:3", 3, 2), [
    { at: 0, len: 1, midi: 62, vel: 1.25 }, { at: 0, len: 1, midi: 65, vel: 1.25 }, { at: 1.5, len: 1.5, midi: 64, vel: 0.72 }]);
  assert.throws(() => readVoice("d4:1 | d4:2", 3, 1), /bar line/);
  assert.throws(() => readVoice("d4:2", 3, 1), /beats long/);
  assert.throws(() => readVoice("d4", 3, 1), /what is/);
  assert.throws(() => midiOf("h4"), /no such note/);
});

test("a hairpin swells evenly, jumps where it is told to, and lasts as long as its part", () => {
  const at = readLoud("p 2 f 0 p 2 mf", 4, 4);
  assert.deepEqual([0, 4, 7.999, 8, 16].map((b) => Number(at(b).toFixed(3))), [0.54, 0.945, 1.35, 0.54, 1]);
  assert.equal(readLoud("mp", 3, 8)(20), 0.75);
  assert.throws(() => readLoud("p 3 f", 4, 4), /lasts/);
  assert.throws(() => readLoud("p 4 loud", 4, 4), /how loud/);
  assert.equal(octaves("d5+bb4:3/2! -:1/2 f#5:1", -1), "d4+bb3:3/2! -:1/2 f#4:1");
});

test("every song breathes: it swells and fades in every part, and its loudest note is twice its softest", () => {
  for (const [name, song] of Object.entries(SONGS)) {
    const bar = song.beats * 60 / song.bpm, vels = names(song).flatMap((p) => readPart(song, p).notes.map((n) => n.vel));
    for (const p of names(song)) {
      const levels = Array.from({ length: song.parts[p].bars }, (_, i) => readLoud(song.parts[p].loud, song.beats, song.parts[p].bars)((i + 0.5) * song.beats));
      assert.ok(levels.some((v, i) => i && v > levels[i - 1]) && levels.some((v, i) => i && v < levels[i - 1]), `${name}, ${p} only goes one way`);
    }
    assert.ok(Math.max(...vels) / Math.min(...vels) >= 2, `${name} stays at one level`);
    const held = names(song).flatMap((p) => readPart(song, p).notes).filter((n) => INSTRUMENTS[song.voices[n.voice].play].hold && n.len > bar / 3);
    assert.ok(held.some((n) => n.to > n.vel) && held.some((n) => n.to < n.vel), `${name}: its long notes neither swell nor fade`);
  }
});

test("the tune never stops: no silence longer than a second in any song", () => {
  for (const [name, song] of Object.entries(SONGS)) {
    const from = []; let t = 0;
    for (const p of names(song)) { for (const n of readPart(song, p).notes) from.push(t + n.at); t += readPart(song, p).seconds; }
    from.sort((a, b) => a - b);
    const longest = Math.max(from[0] + t - from.at(-1), ...from.slice(1).map((v, i) => v - from[i]));
    assert.ok(longest < 1, `${name}: ${longest.toFixed(2)} s without a new note`);
  }
});

test("every song is written without a slip, in the dungeon's own key", () => {
  // D minor with its leading note, the major third and sixth that a cadence may borrow, and the subject's own G sharp. The sounds of the game are all in it.
  const key = new Set([2, 4, 5, 7, 9, 10, 0, 1, 6, 8, 11]), odd = new Set([1, 6, 8, 11]);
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
    assert.ok(strange / all < 0.16, `${name} wanders out of D minor: ${strange} of ${all}`);
  }
});

test("a song is short: one tune of about half a minute, once more in other clothes, and from the front again", () => {
  for (const [name, song] of Object.entries(SONGS)) {
    const tune = TUNES[name], once = seconds(song, tune), round = seconds(song, song.form);
    assert.deepEqual(song.form.slice(0, tune.length), tune);
    assert.ok(once >= 25 && once <= 45, `${name}: its tune takes ${once.toFixed(0)} s`);
    assert.ok(round <= 85, `${name}: it takes ${round.toFixed(0)} s to come round`);
    assert.deepEqual([nextPart(song, -1), nextPart(song, song.form.length - 1)], [[0, "a"], [0, "a"]]);
  }
});

test("every song opens with the subject, D F E G# A, says it again before the end, and closes on D with two knocks", () => {
  const SUBJECT = [3, -1, 4, 1];   // up a third and back a step, twice, sliding into the last from just below
  const says = (song, part) => Object.keys(song.voices).some((voice) => {
    const line = readPart(song, part).notes.filter((n) => n.voice === voice), steps = line.slice(1).map((n, i) => n.midi - line[i].midi);
    return steps.some((_, i) => SUBJECT.every((step, k) => steps[i + k] === step));
  });
  for (const [name, song] of Object.entries(SONGS)) {
    assert.deepEqual(top(song, "a").filter((n) => n.midi >= 72).slice(0, 5).map((n) => n.midi), [74, 77, 76, 80, 81], `${name} opens with something else`);
    for (const last of [TUNES[name].at(-1), song.form.at(-1)]) {
      const { notes, seconds: end } = readPart(song, last), bar = song.beats * 60 / song.bpm;
      assert.ok(says(song, last), `${name}, ${last}: the subject does not come back`);
      const low = notes.filter((n) => n.at >= end - bar - 1e-6 && !drum(song, n)).sort((a, b) => a.at - b.at || a.midi - b.midi)[0];
      assert.equal(low.midi % 12, 2, `${name}, ${last} does not come home`);
      const knocks = notes.filter((n) => drum(song, n) && n.at >= end - bar - 1e-6 && n.midi !== 45);
      assert.equal(new Set(knocks.map((n) => n.at)).size, 2, `${name}, ${last}: two knocks`);
    }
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
    const from = Math.round(hold[0] * 24000);   // the step over the seam is no bigger than the steps beside it
    const step = Math.abs(a[from] - a.at(-1)), beside = Math.max(...[1, 2, 3, 4].map((i) => Math.abs(a[from + i] - a[from + i - 1])));
    assert.ok(step < beside * 1.6 + 0.02, `${name} ${note}: ${step.toFixed(3)} beside ${beside.toFixed(3)}`);
  }
  assert.ok(all < 5.5e6, `${(all / 1e6).toFixed(1)} MB`);
});

test("every instrument is in tune", () => {
  for (const [name, { notes }] of Object.entries(INSTRUMENTS)) if (!exact(name)) for (const note of notes) {
    const a = renderNote(name, note).subarray(1200, 8400), hz = 440 * 2 ** ((note - 69) / 12);
    const loud = (f) => { let x = 0, y = 0; for (let i = 0; i < a.length; i++) { const w = a[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / a.length)), p = 2 * Math.PI * f * i / 24000; x += w * Math.cos(p); y += w * Math.sin(p); } return Math.hypot(x, y); };
    let best = -60;
    for (let cents = -60; cents <= 60; cents += 3) if (loud(hz * 2 ** (cents / 1200)) > loud(hz * 2 ** (best / 1200))) best = cents;
    assert.ok(Math.abs(best) <= 6, `${name} ${note} is ${best} cents off`);
  }
});

test("a song is never followed by itself, and a run keeps the one it drew", () => {
  for (const was of [null, ...TRACKS]) for (let i = 0; i < 20; i++) { const next = drawTrack(was, () => i / 20); assert.ok(TRACKS.includes(next)); if (TRACKS.length > 1) assert.notEqual(next, was); }
  const heard = new Set();
  let was = null;
  for (let run = 0; run < 60; run++) {
    const track = newTrack();
    assert.notEqual(track, was);
    for (let move = 0; move < 5; move++) assert.equal(trackOfRun(), track);
    heard.add(was = track);
  }
  assert.deepEqual([...heard].sort(), [...TRACKS].sort(), "every song has its turn");
});

test("the music has its own switch, on until it is turned off", () => {
  assert.equal(musicEnabled(), true);
  setMusicEnabled(false);
  assert.equal(musicEnabled(), false);
  setMusicEnabled(true);
  assert.equal(musicEnabled(), true);
});
