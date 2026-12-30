import test from "node:test";
import assert from "node:assert/strict";
import { midiOf, readVoice, readPart, nextPart } from "../src/music/notes.js";
import { INSTRUMENTS, renderNote, recordingOf, exact } from "../src/music/instruments.js";
import { SONGS, MOTIF, ANSWER } from "../src/music/songs.js";
import { TUNES, SONG_BEATS } from "../src/sounds/world.js";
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
const ASKS = [-2, 5, -4, 1], COMES_HOME = [-2, 5, -5, 1];   // a third down, a sixth up, then down to a step under where it lands
// Where the motif starts in a line of single notes, the right way up or in a mirror: long and short, long and short, and a long one to land on, from a beat.
function motifs(line, beats) {
  const found = [];
  for (let i = 0; i + 5 <= line.length; i++) {
    const five = line.slice(i, i + 5), shape = steps(five), gap = five.slice(1).map((n, k) => n.at - five[k].at);
    const same = [ASKS, COMES_HOME].some((s) => [1, -1].some((way) => s.every((d, k) => d === way * shape[k])));
    if (same && gap[0] >= 1.5 * gap[1] && gap[2] >= 1.3 * gap[3] && five[4].len >= 0.9 * gap[2] && five[0].at % beats === 0) found.push(five[0].at);
  }
  return found;
}
const lines = (song, round) => Object.keys(song.voices).filter((v) => pitched(song, v)).map((v) => round.flatMap((p) => p.notes.filter((n) => n.voice === v)).sort((a, b) => a.at - b.at || b.midi - a.midi).filter((n, i, all) => !i || n.at > all[i - 1].at));

test("the motif is a crouch, a pounce and a landing, in a limp, and its answer is the same a step lower", () => {
  const [ask, answer] = [MOTIF, ANSWER].map((text) => readVoice(text, 3, 2));
  for (const line of [ask, answer]) assert.deepEqual(steps(line), ASKS);
  assert.deepEqual(ask.map((n) => [n.at, n.len]), answer.map((n) => [n.at, n.len]));
  assert.deepEqual(ask.map((n) => n.at), [0, 1, 1.5, 2.5, 3], "two in a bar of three");
  assert.ok(ask[2].vel > ask[0].vel, "it leans on the pounce");
  assert.ok(ask.every((n, i) => step(answer[i].midi) === step(n.midi) - 1));
  assert.deepEqual([ask, answer].map((line) => line.at(-1).midi % 12), [5, 4], "it lands on F, and asks on E");
});

// The first motif this music had turned out to be the opening of Dark Eyes, a waltz everybody knows: here it is, so that nobody writes it again.
test("it is not Dark Eyes: another rhythm, other notes on the beat, and its way down is in none of the songs", () => {
  const theirs = readVoice("-:2 e5:1/2 f5:1/2 | bb5:3/2 a5:1/2 f5:1 | e5:2 d5:1/2 e5:1/2 | a5:3/2 g5:1/2 e5:1 | d5:3", 3, 5).map((n) => ({ ...n, at: n.at - 3 }));
  const ours = readVoice(`${MOTIF} | ${ANSWER}`, 3, 4), at = (line, t) => line.find((n) => n.at === t)?.midi;
  // Wherever the two are laid over each other, and whatever key either is in, fewer than half of their notes fall together on the same pitch.
  for (let shift = -12; shift <= 12; shift += 0.5) for (let key = -12; key <= 12; key++) {
    const shared = ours.filter((n) => at(theirs, n.at + shift) === n.midi + key).length;
    assert.ok(shared < ours.length / 2, `${shared} notes in common, ${shift} beats and ${key} semitones apart`);
  }
  for (const bar of [0, 3, 6, 9]) assert.notEqual(at(ours, bar), at(theirs, bar), `the first beat of bar ${bar / 3 + 1}`);
  // A long note on the first beat, a short step down, a third down and a step down: that is how anybody would know it.
  for (const song of Object.values(SONGS)) for (const line of lines(song, once(song))) for (let i = 0; i + 4 <= line.length; i++) {
    const four = line.slice(i, i + 4), gap = four.slice(1).map((n, k) => n.at - four[k].at);
    assert.ok(!(four[0].at % song.beats === 0 && String(steps(four)) === "-1,-2,-1" && gap[0] >= 2 * gap[1]), `${song.name}, beat ${four[0].at}`);
  }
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
    for (const p of round) if (head(p) === theme) assert.equal(motifs(p.notes.filter((n) => n.voice === p.tune), song.beats)[0] ?? p.at, p.at, `${song.name}, ${p.part} does not open with the motif`);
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
  assert.deepEqual(semitones(win).slice(0, 4), [-4, 9, -7, 2]);
  assert.deepEqual(semitones(lose).slice(0, 4), [-3, 8, -6, 1]);
  assert.deepEqual(win.slice(-2).map(([, n]) => n % 12), [1, 2]);
  assert.equal(win.at(-1)[1], Math.max(...win.map(([, n]) => n)), "it ends at the very top");
  assert.equal(lose.at(-1)[1] % 12, 2);
  const beats = SONG_BEATS.lose, late = beats.slice(1).map((at, i) => at - beats[i]);
  assert.ok(late.every((gap, i) => !i || gap > late[i - 1]), `it slows down: ${late}`);
  assert.ok(beats.every((ms) => lose.some(([at]) => Math.abs(at * 1000 - ms) < 1)), "and is felt where it is heard");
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
