// The soundtrack's notation. A song is written down like this (src/music/*.js), and played live from a few short notes of each
// instrument, so a tune of a minute costs no more than a page of text. Pure.
//
// { name, bpm, beats,                      beats: in a bar
//   voices: { lead: { play, gain, x, wet, swing } },     play: the instrument. x: -1 left to 1 right. wet: how much of the hall comes back
//   parts: { a: { bars, lead: "d5:1 f5:1 e5+g5:1 | -:3" } },
//   form: ["in", "a", "b", "a"], from }     the parts in order. After the last it goes on at "from"
//
// A voice is notes and rests (-) with their length in beats, any fraction of one; notes of a chord are joined by +. After the length: ! loud,
// ? soft, one or two of them. A bar line must fall on a bar, or the song is refused: that finds a slip of the pen. A voice may leave a part out.
const STEPS = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export function midiOf(name) {
  const [, letter, sign, octave] = /^([a-g])([#b]?)(-?\d)$/.exec(name) ?? [];
  if (!letter) throw new Error(`no such note: ${name}`);
  return 12 * (Number(octave) + 1) + STEPS[letter] + (sign === "#" ? 1 : sign === "b" ? -1 : 0);
}
// The same line, whole octaves higher or lower.
export const octave = (text, by) => text.replace(/([a-g][#b]?)(-?\d):/g, (_, name, at) => `${name}${Number(at) + by}:`);
const lengthOf = (text) => { const [a, b = 1] = text.split("/").map(Number); return a / b; };
const near = (a, b) => Math.abs(a - b) < 1e-6;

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

// A whole part, in seconds: { seconds, notes: [{ at, len, midi, vel, voice }] }. swing: how far the second of two quavers comes late, 0 to 0.33.
const read = new WeakMap();
export function readPart(song, name) {
  if (!read.has(song)) read.set(song, new Map());
  const known = read.get(song);
  if (!known.has(name)) {
    const { bars, ...voices } = song.parts[name], beat = 60 / song.bpm;
    const notes = Object.entries(voices).flatMap(([voice, text]) => {
      const { swing = song.swing ?? 0 } = song.voices[voice];
      const late = (at) => near((at * 2) % 2, 1) ? at + swing / 2 : at;
      return readVoice(text, song.beats, bars, `${song.name}, ${name}, ${voice}`).map((n) => ({ ...n, at: late(n.at) * beat, len: n.len * beat, voice }));
    });
    known.set(name, { seconds: bars * song.beats * beat, notes: notes.sort((a, b) => a.at - b.at) });
  }
  return known.get(name);
}
// The part that comes after i in the form, as [i, its name]. Always the same one: a tune is only known again if it comes when it is due.
export function nextPart(song, i) {
  const next = i + 1 < song.form.length ? i + 1 : song.from ?? 0;
  return [next, song.form[next]];
}
