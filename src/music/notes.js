// The soundtrack's notation. A song is written down like this (src/music/*.js), and played live from a few short notes of each
// instrument, so a tune of a minute costs no more than a page of text. Pure.
//
// { name, bpm, beats,                      beats: in a bar
//   voices: { lead: { play, gain, x, wet, swing } },     play: the instrument. x: -1 left to 1 right. wet: how much of the hall comes back
//   parts: { a: { bars, loud: "p 4 f", lead: "d5:1 f5:1 e5+g5:1 | -:3" } },
//   form: ["a", "b", "a2", "b2"] }           the parts in order. After the last it starts again from the front
//
// A voice is notes and rests (-) with their length in beats, any fraction of one; notes of a chord are joined by +. After the length: ! loud,
// ? soft, one or two of them. A bar line must fall on a bar, or the song is refused: that finds a slip of the pen. A voice may leave a part out.
//
// loud: how loud everybody is, from pp to ff, and the bars it takes to get from one to the next: "p 4 f 0 p 4 mf" swells for four bars, drops
// at once and swells again. A held note swells or fades while it sounds.
export const LOUD = { pp: 0.42, p: 0.54, mp: 0.75, mf: 1, f: 1.35, ff: 1.7 };
const STEPS = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export function midiOf(name) {
  const [, letter, sign, octave] = /^([a-g])([#b]?)(-?\d)$/.exec(name) ?? [];
  if (!letter) throw new Error(`no such note: ${name}`);
  return 12 * (Number(octave) + 1) + STEPS[letter] + (sign === "#" ? 1 : sign === "b" ? -1 : 0);
}
const lengthOf = (text) => { const [a, b = 1] = text.split("/").map(Number); return a / b; };
const near = (a, b) => Math.abs(a - b) < 1e-6;

// The same line so many octaves higher, or lower.
export const octaves = (text, by) => text.replace(/([a-g][#b]?)(\d)/g, (_, name, octave) => name + (Number(octave) + by));

// One voice of one part: [{ at, len, midi, vel }], in beats, in order.
export function readVoice(text, beats, bars, where = "") {
  const notes = [];
  let at = 0;
  for (const word of text.trim().split(/\s+/)) {
    if (word === "|") {
      if (!near(at / beats, Math.round(at / beats))) throw new Error(`${where}: a bar line at beat ${at}`);
      continue;
    }
    const [, names, length, mark] = /^([^:]+):([\d./]+)([!?]{0,2})$/.exec(word) ?? [];
    const len = names ? lengthOf(length) : NaN;
    if (!(len > 0)) throw new Error(`${where}: what is "${word}"?`);
    const vel = { "": 1, "!": 1.25, "!!": 1.5, "?": 0.72, "??": 0.5 }[mark];
    if (names !== "-") for (const name of names.split("+")) notes.push({ at, len, midi: midiOf(name), vel });
    at += len;
  }
  if (!near(at, beats * bars)) throw new Error(`${where}: ${at} beats long, and not ${beats * bars}`);
  return notes;
}

// How loud it is at a beat: a function of the beat.
export function readLoud(text, beats, bars, where = "") {
  const words = text.trim().split(/\s+/), marks = [];
  let at = 0;
  words.forEach((word, i) => {
    if (i % 2) { at += lengthOf(word) * beats; if (!(lengthOf(word) >= 0)) throw new Error(`${where}: how many bars is "${word}"?`); return; }
    if (!(word in LOUD)) throw new Error(`${where}: how loud is "${word}"?`);
    marks.push([at, LOUD[word]]);
  });
  if (!(words.length % 2) || (words.length > 1 && !near(at, beats * bars))) throw new Error(`${where}: "${text}" lasts ${at / beats} bars, and not ${bars}`);
  return (beat) => {
    const next = marks.findIndex(([b]) => b > beat + 1e-6);
    if (next < 1) return marks.at(next).at(1);
    const [a, from] = marks[next - 1], [b, to] = marks[next];
    return from + (to - from) * (beat - a) / (b - a);
  };
}
export const voicesOf = ({ bars, loud, ...voices }) => voices;

// A whole part, in seconds: { seconds, notes: [{ at, len, midi, vel, to, voice }] }. vel, to: how loud a note begins, and ends. swing: how far the second of two quavers comes late, 0 to 0.33.
const read = new WeakMap();
export function readPart(song, name) {
  if (!read.has(song)) read.set(song, new Map());
  const known = read.get(song);
  if (!known.has(name)) {
    const part = song.parts[name], { bars } = part, beat = 60 / song.bpm, loud = readLoud(part.loud ?? "mf", song.beats, bars, `${song.name}, ${name}, loud`);
    const notes = Object.entries(voicesOf(part)).flatMap(([voice, text]) => {
      const { swing = song.swing ?? 0 } = song.voices[voice];
      const late = (at) => near((at * 2) % 2, 1) ? at + swing / 2 : at;
      return readVoice(text, song.beats, bars, `${song.name}, ${name}, ${voice}`).map((n) => ({
        ...n, vel: n.vel * loud(n.at), to: n.vel * loud(n.at + n.len - 1e-3), at: late(n.at) * beat, len: n.len * beat, voice }));
    });
    known.set(name, { seconds: bars * song.beats * beat, notes: notes.sort((a, b) => a.at - b.at) });
  }
  return known.get(name);
}
// The part that comes after i in the form, as [i, its name].
export function nextPart(song, i) {
  const next = (i + 1) % song.form.length;
  return [next, song.form[next]];
}
