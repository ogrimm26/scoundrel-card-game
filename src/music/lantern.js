// Down the stairs with a lantern: a creeping dance in six-eight that never stands still. The game's subject (menu.js) fills one bar and is the
// whole hook, da-da-da DUM-da, and it leans hard on the G sharp.
//   a (8)   it is said, and falls back; said from higher up, and falls back; then three steps down, each on the heels of the last, and home
//   b (8)   the light falls into a room: long notes in F major, each with a curl after it, C, B flat, A; up to D; and an E major chord shuts the door
// The dance goes a, b, and a for two, in thirds: 34 seconds. Then the harpsichord goes down to the cellar with it, the box has the room, and all of them end it.
import { octaves } from "./notes.js";

const KNOCK = "e2:1/2! e2:1/2";
const TUNE = (end) => `
  d5:1/2! f5:1/2 e5:1/2 g#5:1! a5:1/2          | bb5:1/2! a5:1/2 g5:1/2 f5:3/2
  g5:1/2! bb5:1/2 a5:1/2 c#6:1! d6:1/2         | c6:1/2! bb5:1/2 a5:1/2 g5:3/2
  a5:1/2! bb5:1/2 a5:1/2 d5:1 f5:1/2           | g5:1/2! a5:1/2 g5:1/2 c#5:1 e5:1/2
  f5:1/2! g5:1/2 f5:1/2 e5:1/2 d5:1/2 c#5:1/2  | ${end}`;
// The same, with a curl where it falls.
const CURLED = TUNE("d5:3/2! -:3/2").replace("bb5:1/2! a5:1/2 g5:1/2 f5:3/2", "bb5:1/4! c6:1/4 bb5:1/4 a5:1/4 g5:1/2 f5:3/2").replace("c6:1/2! bb5:1/2 a5:1/2 g5:3/2", "c6:1/4! d6:1/4 c6:1/4 bb5:1/4 a5:1/2 g5:3/2");
const THIRDS = `
  -:3/2 f5:1 f5:1/2                       | g5:1/2 f5:1/2 e5:1/2 d5:3/2
  -:3/2 bb5:1 bb5:1/2                     | a5:1/2 g5:1/2 f5:1/2 e5:3/2
  f5:1/2 g5:1/2 f5:1/2 bb4:1 d5:1/2       | e5:1/2 f5:1/2 e5:1/2 a4:1 c#5:1/2
  d5:1/2 e5:1/2 d5:1/2 c#5:1/2 a4:1/2 a4:1/2 | a4:3/2 -:3/2`;
const ROOM = `
  c6:3/2! d6:1/2 c6:1/2 a5:1/2      | bb5:3/2! c6:1/2 bb5:1/2 g5:1/2
  a5:3/2! bb5:1/2 a5:1/2 f5:1/2     | g5:1/2 a5:1/2 bb5:1/2 d6:3/2!
  d6:3/2! e6:1/2 d6:1/2 bb5:1/2     | c6:3/2! d6:1/2 c6:1/2 a5:1/2
  g#5:1/2! a5:1/2 b5:1/2 d6:3/2!    | c#6:3/2! bb5:1/2 g5:1/2 e5:1/2`;

// The feet: one low, and two higher ones on the way to the next.
const pa = (...chords) => chords.map(([two, one]) => `-:1/2 ${one}:1/2? ${two}:1/2??`).join(" ");
const Dm = ["a3+d4", "f4"], Gm = ["bb3+d4", "g4"], C7 = ["bb3+e4", "g4"], F = ["a3+c4", "f4"], Bb = ["bb3+d4", "f4"], Em = ["bb3+d4", "e4"], A7 = ["a3+c#4", "g4"], E7 = ["b3+d4", "g#4"];
const steps = (list) => list.map(([a, b]) => pa(a, b)).join(" | ");
const HARP = `${steps([[Dm, Dm], [Dm, Dm], [Gm, Gm], [C7, C7], [F, Bb], [Em, A7], [Dm, A7]])} | `;
const HARP_B = steps([[F, F], [C7, C7], [Dm, Dm], [Gm, Gm], [Gm, Gm], [F, Dm], [E7, E7], [A7, A7]]);
const LOW = `
  d3:1! -:1/2 a2:1 -:1/2  | d3:1! -:1/2 f2:1 -:1/2  | g2:1! -:1/2 d3:1 -:1/2   | c3:1! -:1/2 e2:1 -:1/2
  f2:1! -:1/2 bb2:1 -:1/2 | e2:1! -:1/2 a2:1 -:1/2  | d3:1! -:1/2 a2:1 -:1/2   | `;
const LOW_B = `
  f2:1! -:1/2 c3:1 -:1/2  | e2:1! -:1/2 c3:1 -:1/2  | d3:1! -:1/2 a2:1 -:1/2   | bb2:1! -:1/2 g2:1 -:1/2
  g2:1! -:1/2 bb2:1 -:1/2 | a2:1! -:1/2 d3:1 -:1/2  | e2:1! -:1/2 b2:1 -:1/2   | a2:1! -:1/2 a2:1/2 b2:1/2 c#3:1/2`;
const OOH_B = "c4+f4:3 | c4+e4:3 | d4+f4:3 | d4+g4:3 | d4+g4:3 | c4+f4:3/2 d4+f4:3/2 | d4+g#4:3 | c#4+g4:5/2 -:1/2";
const on = { harp: `${HARP}${pa(Dm)} ${pa(Dm)}`, bass: `${LOW}d3:1! -:1/2 a2:1 -:1/2` };                       // it goes on
const home = { harp: `${HARP}a3+d4+f4:1/2 -:5/2`, bass: `${LOW}d3:1! -:3/2 a2:1/2?`, door: `-:21 | -:3/2 ${KNOCK} -:1/2` };   // it is over

export default {
  name: "lantern", bpm: 126, beats: 3, gain: 0.45,
  voices: {
    pipe: { play: "ocarina", gain: 0.72, x: 0.12, wet: 0.35 },
    lead: { play: "harpsichord", gain: 1.5, x: -0.12, wet: 0.25 },
    box: { play: "box", gain: 0.72, x: 0.2, wet: 0.45 },
    harp: { play: "harp", gain: 0.64, x: -0.25, wet: 0.25 },
    ooh: { play: "choir", gain: 0.17, wet: 0.55 },
    bass: { play: "bass", gain: 0.85, wet: 0.12 },
    door: { play: "drums", gain: 1, x: 0.2, wet: 0.4 }
  },
  parts: {
    a: { bars: 8, loud: "p 1 mp 1 p 1 mf 1 mp 2 f 2 mp", pipe: TUNE("d5:5/2! -:1/2"), ...on },
    b: { bars: 8, loud: "mp 3 mp 2 f 1 mf 1 ff 1 mp", pipe: ROOM, ooh: OOH_B, harp: HARP_B, bass: LOW_B },
    a2: { bars: 8, loud: "mf 1 f 1 mf 1 f 1 mf 2 ff 2 p", pipe: TUNE("d5:3/2! -:3/2"), lead: THIRDS, ...home },
    a3: { bars: 8, loud: "p 1 mp 1 p 1 mf 1 mp 2 f 2 mp", lead: octaves(TUNE("d5:5/2! -:1/2"), -1), box: `${octaves(HARP, 1)}${octaves(pa(Dm, Dm), 1)}`, bass: on.bass },
    b2: { bars: 8, loud: "mp 3 mp 2 f 1 mf 1 ff 1 f", box: ROOM, harp: HARP_B, bass: LOW_B,
      pipe: "f5:3? | e5:3? | d5:3? | d5:3/2? g5:3/2 | bb5:3? | a5:3/2? f5:3/2? | b4:3/2? g#5:3/2 | g5:3/2 -:3/2" },
    a4: { bars: 8, loud: "f 3 ff 1 mf 2 ff 2 p", pipe: CURLED, lead: CURLED, ooh: "d4+f4:3 | d4+f4:3 | d4+g4:3 | c4+e4:3 | c4+f4:3/2 d4+f4:3/2 | d4+e4:3/2 c#4+g4:3/2 | d4+f4:3/2 c#4+g4:3/2 | d4+f4:3/2 -:3/2", ...home }
  },
  form: ["a", "b", "a2", "a3", "b2", "a4"]
};
