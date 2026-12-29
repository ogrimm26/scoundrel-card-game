import test from "node:test";
import assert from "node:assert/strict";
import { midiOf, readVoice, readPart, nextPart } from "../src/music/notes.js";
import { INSTRUMENTS, renderNote, recordingOf, exact } from "../src/music/instruments.js";
import { SONGS, MOTIF, ANSWER } from "../src/music/songs.js";
import { TUNES } from "../src/sounds/world.js";
import { TRACKS, drawTrack, areasOf, musicEnabled, setMusicEnabled } from "../src/music.js";

const seconds = (song, parts) => parts.reduce((s, p) => s + readPart(song, p).seconds, 0);

test("notes, lengths, marks and bar lines are read as they are written", () => {
  assert.deepEqual(["c4", "a4", "bb3", "f#5", "d-1"].map(midiOf), [60, 69, 58, 78, 2]);
  assert.deepEqual(readVoice("d4+f4:1! -:1/2 e4:3/2? | -:3", 3, 2), [
    { at: 0, len: 1, midi: 62, vel: 1.25 }, { at: 0, len: 1, midi: 65, vel: 1.25 }, { at: 1.5, len: 1.5, midi: 64, vel: 0.72 }]);
  assert.throws(() => readVoice("d4:1 | d4:2", 3, 1), /bar line/);
  assert.throws(() => readVoice("d4:2", 3, 1), /beats long/);
  assert.throws(() => readVoice("d4", 3, 1), /what is/);
  assert.throws(() => midiOf("h4"), /no such note/);
});

// ---- what holds the soundtrack together ----
// Once through a song from its start and into the next round: [{ part, at, notes }], times in beats without the swing, so that rhythms can be compared.
function once(song) {
  const out = [];
  for (let i = -1, at = 0, over = false; !over;) {
    const [next, part] = nextPart(song, i), { bars, ...voices } = song.parts[part];
    over = i >= 0 && next <= i;
    out.push({ part, at, bars, over, tune: Object.keys(voices)[0], notes: Object.entries(voices).flatMap(([voice, text]) => readVoice(text, song.beats, bars).map((n) => ({ ...n, voice, at: n.at + at }))) });
    at += bars * song.beats;
    i = next;
  }
  return out;
}
const pitched = (song, voice) => !exact(song.voices[voice].play);
// A step of D minor's scale, whether it is raised or not.
const step = (note) => Math.floor((note - 2) / 12) * 7 + { 0: 0, 1: 0, 2: 1, 3: 2, 4: 2, 5: 3, 6: 3, 7: 4, 8: 5, 9: 5, 10: 6, 11: 6 }[(note - 2) % 12];
const steps = (line) => line.slice(1).map((n, i) => step(n.midi) - step(line[i].midi));
const CROUCH_POUNCE_SLINK = [-2, 5, -1, -2, -1];
// Where the motif starts in a line of single notes, the right way up or in a mirror: two short, a long one on the beat, a short one, and a long one to land on.
function motifs(line, beats) {
  const found = [];
  for (let i = 0; i + 6 <= line.length; i++) {
    const six = line.slice(i, i + 6), shape = steps(six), gap = six.slice(1).map((n, k) => n.at - six[k].at);
    const same = CROUCH_POUNCE_SLINK.every((s, k) => s === shape[k]) || CROUCH_POUNCE_SLINK.every((s, k) => s === -shape[k]);
    if (same && gap[0] === gap[1] && gap[2] >= 1.8 * gap[1] && gap[3] < gap[2] && six[5].len > gap[3] && six[2].at % beats === 0) found.push(six[0].at);
  }
  return found;
}
const lines = (song, round) => Object.keys(song.voices).filter((v) => pitched(song, v)).map((v) => round.flatMap((p) => p.notes.filter((n) => n.voice === v)).sort((a, b) => a.at - b.at || b.midi - a.midi).filter((n, i, all) => !i || n.at > all[i - 1].at));

test("the motif is one crouch, one pounce and one way home, and its answer is the same a step lower", () => {
  const [ask, answer] = [MOTIF, ANSWER].map((text) => readVoice(text, 6, 1));
  for (const line of [ask, answer]) assert.deepEqual(steps(line), CROUCH_POUNCE_SLINK);
  assert.deepEqual(ask.map((n) => [n.at, n.len]), answer.map((n) => [n.at, n.len]));
  assert.ok(ask.every((n, i) => step(answer[i].midi) === step(n.midi) - 1));
  assert.equal(ask.at(-1).midi % 12, 4, "it asks on E");
  assert.equal(answer.at(-1).midi % 12, 2, "and is answered on D");
});

test("every song has the motif, soon, and never goes on for more than eight bars without it", () => {
  for (const song of Object.values(SONGS)) {
    const round = once(song), end = round.at(-1).at, first = round[1].at, second = 60 / song.bpm;
    const at = [...new Set(lines(song, round).flatMap((line) => motifs(line, song.beats)))].sort((a, b) => a - b);
    assert.ok(at[0] * second < 6.5, `${song.name}: first after ${(at[0] * second).toFixed(1)} s`);
    const longest = Math.max(...at.slice(1).map((t, i) => t - at[i])) / song.beats;
    assert.ok(at.at(-1) > end - song.beats && longest <= 8, `${song.name}: ${longest} bars without it`);   // the last is the first of the next round
    assert.ok(at.length > (end - first) / song.beats / 5, `${song.name}: only ${at.length} times`);
  }
});

test("the theme is eight bars, stands at the front, and comes back before it is forgotten, in the same order every time", () => {
  for (const song of Object.values(SONGS)) {
    const round = once(song).filter((p) => !p.over).slice(song.from);
    const head = (p) => p.notes.filter((n) => n.voice === p.tune && n.at < p.at + 4 * song.beats).map((n) => `${n.at - p.at} ${n.midi % 12}`).join();   // its first four bars, in whatever octave
    const theme = head(round[0]), back = round.map((p, i) => (head(p) === theme ? i : -1)).filter((i) => i >= 0);
    assert.ok(back.length >= 2, `${song.name}: the theme is heard once`);
    const apart = [...back, round.length].slice(1).map((next, i) => round.slice(back[i] + 1, next).reduce((n, p) => n + p.bars, 0));
    // Whoever has the tune brings its own upbeat: split between two, the motif is lost.
    const whole = once(song);
    whole.forEach((p) => { if (head(p) === theme) assert.ok(motifs(whole.flatMap((q) => q.notes.filter((n) => n.voice === p.tune)).sort((a, b) => a.at - b.at), song.beats).some((t) => t < p.at && t >= p.at - song.beats), `${song.name}, ${p.part}: another voice has its upbeat`); });
    assert.ok(Math.max(...apart) <= 16, `${song.name}: ${apart} bars between one theme and the next`);
    assert.ok(round.every((p) => p.bars === 8 || p.bars === 4), song.name);
    assert.ok(song.form.every((p) => typeof p === "string"), `${song.name}: nothing in it is drawn by lot`);
  }
});

test("every song is written without a slip, and never leaves D minor", () => {
  const key = new Set([2, 4, 5, 7, 9, 10, 0, 1]);   // C, and C sharp where it leads home. The sounds of the game are all in it
  for (const [name, song] of Object.entries(SONGS)) {
    assert.equal(song.name, name);
    assert.ok(Object.keys(song.parts).every((p) => song.form.includes(p)), `${name} has a part that is never played`);
    let all = 0, led = 0;
    for (const p of song.form) for (const { midi, voice, vel } of readPart(song, p).notes) {
      const { play } = song.voices[voice];
      assert.ok(vel > 0);
      if (exact(play)) { assert.ok(INSTRUMENTS[play].notes.includes(midi), `${name}, ${p}: no such drum ${midi}`); continue; }
      const { rate } = recordingOf(play, midi);
      assert.ok(rate > 0.56 && rate < 1.6, `${name}, ${p}, ${voice}: ${midi} is too far from any recording of the ${play}`);
      assert.ok(key.has(midi % 12), `${name}, ${p}, ${voice}: ${midi} is out of key`);
      all += 1;
      if (midi % 12 === 1) led += 1;
    }
    assert.ok(led / all < 0.14, `${name}: ${led} of ${all} are C sharp`);
  }
});

test("the harmony stands on its feet: the theme starts and ends at home, and nothing grates on the first beat of a bar", () => {
  for (const song of Object.values(SONGS)) for (const p of once(song).filter((q) => !q.over).slice(song.from)) {
    const all = p.notes.filter((n) => pitched(song, n.voice)), sounding = (t) => all.filter((n) => n.at <= t + 1e-6 && n.at + n.len > t + 1e-6);
    const bass = (bar) => Math.min(...sounding(p.at + bar * song.beats).map((n) => n.midi)) % 12, where = `${song.name}, ${p.part}`;
    assert.ok([2, 5, 9].includes(bass(0)), `${where} starts on ${bass(0)}`);                 // D, its relative F, or its dominant A
    assert.ok([2, 9, 0].includes(bass(p.bars - 1)), `${where} ends on ${bass(p.bars - 1)}`);  // D, or the dominant of what comes next
    for (let bar = 0; bar < p.bars; bar++) {
      const now = sounding(p.at + bar * song.beats), tune = now.filter((n) => n.voice === p.tune);
      for (const t of tune) for (const n of now) assert.ok(![1, 11].includes(Math.abs(t.midi - n.midi) % 12), `${where}, bar ${bar + 1}: ${t.midi} on ${n.midi}`);
    }
  }
});

test("the tune is in front: louder than any other voice where a phone can play it, and never in a crowd", () => {
  // As loud as a recording is above 400 Hz over its first 0.4 seconds.
  const heard = new Map(), loud = (play, note) => {
    const { from } = recordingOf(play, note), key = `${play}:${from}`;
    if (!heard.has(key)) { const a = renderNote(play, from).subarray(0, 9600), k = 1 - Math.exp(-Math.PI * 2 * 400 / 24000); let low = 0, sum = 0; for (const v of a) { low += k * (v - low); sum += (v - low) ** 2; } heard.set(key, Math.sqrt(sum / a.length) * INSTRUMENTS[play].gain); }
    return heard.get(key);
  };
  for (const song of Object.values(SONGS)) for (const p of once(song).filter((q) => !q.over).slice(song.from)) {
    const level = (voice) => { const mine = p.notes.filter((n) => n.voice === voice), { play, gain = 1 } = song.voices[voice]; return gain * mine.reduce((s, n) => s + n.vel * loud(play, n.midi), 0) / mine.length; };
    const theirs = p.notes.filter((n) => n.voice === p.tune).map((n) => `${n.at} ${n.midi % 12}`), along = (v) => p.notes.filter((n) => n.voice === v).every((n) => theirs.includes(`${n.at} ${n.midi % 12}`));   // who doubles it helps it
    const last = p.at + (p.bars - 1) * song.beats, others = Object.keys(song.voices).filter((v) => v !== p.tune && pitched(song, v) && p.notes.some((n) => n.voice === v && n.at < last) && !along(v));
    for (const v of others) assert.ok(level(p.tune) > level(v) * 1.2, `${song.name}, ${p.part}: ${v} covers the tune, ${level(v).toFixed(3)} against ${level(p.tune).toFixed(3)}`);
    for (let t = p.at; t < p.at + p.bars * song.beats; t += 0.5) { const now = new Set(p.notes.filter((n) => n.at <= t && n.at + n.len > t).map((n) => n.voice)); assert.ok(now.size <= 5, `${song.name}, ${p.part}: ${[...now]}`); }
  }
});

test("a song goes round for ever, without a hole where it turns", () => {
  for (const song of Object.values(SONGS)) {
    assert.ok(seconds(song, song.form.slice(song.from ?? 0)) >= 55, song.name);
    const starts = [...new Set(once(song).flatMap((p) => p.notes.map((n) => n.at)))].sort((a, b) => a - b), end = once(song).at(-1).at;
    starts.forEach((t, i) => { if (t > end - song.beats && t <= end + song.beats) assert.ok((t - starts[i - 1]) * 60 / song.bpm < 1.3, `${song.name} is silent for ${((t - starts[i - 1]) * 60 / song.bpm).toFixed(1)} s`); });
    let i = -1, part;
    for (let k = 0; k < 60; k++) { [i, part] = nextPart(song, i); assert.ok(song.parts[part], `${song.name}: ${part}`); }
  }
});

test("a run ends on the motif: won, in major and up to a real close, lost, slower and slower and down to D", () => {
  const semitones = (tune) => tune.slice(1).map(([, n], i) => n - tune[i][1]), { win, lose } = TUNES;
  assert.deepEqual(semitones(win).slice(0, 5), [-4, 9, -2, -3, -2]);
  assert.deepEqual(semitones(lose).slice(0, 5), [-3, 8, -1, -4, -1]);
  assert.deepEqual(win.slice(-2).map(([, n]) => n % 12), [1, 2]);
  assert.equal(win.at(-1)[1], Math.max(...win.map(([, n]) => n)), "it ends at the very top");
  assert.equal(lose.at(-1)[1] % 12, 2);
  const late = lose.slice(4).map(([at], i) => at - lose[i + 3][0]);
  assert.ok(late.every((gap, i) => !i || gap > late[i - 1]), `it slows down: ${late}`);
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
