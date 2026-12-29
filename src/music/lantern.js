// Down the stairs with a lantern, on tiptoe. The motif keeps low, on a small harpsichord, and hurries its last two notes (short, long); then everyone stands
// still, and those two notes come back from round the corner. Asked and answered like that, it goes down the stairs in earnest: the whole motif once
// more on every step, D, C, B flat, A. Under it the bass walks, one toe to a beat, and never stops.
//
// a: the tune. a2: bones creep along behind it, note for note. b: the light falls into a room: the pair in F on the music box, twice as slow.
// a3: the ocarina has the tune. c: only the feet, and the motif down in the harp; something out there knocks its rhythm back.
import { octave } from "./notes.js";

const STILL = "bb4:3/2! a4:1/2 f4:1/2 e4:1 -:1/2 | -:3 e4:1/2? c#4:1/2 | a4:3/2! g4:1/2 e4:1/2 d4:1 -:1/2 | -:3 f4:1/2? d4:1/2";
const STAIRS = "bb4:3/2! a4:1/2 f4:1/2 e4:1/2 e4:1/2? c4:1/2 | a4:3/2! g4:1/2 e4:1/2 d4:1/2 d4:1/2? bb3:1/2";
const OPEN = `${STILL} | ${STAIRS} | g4:3/2! f4:1/2 d4:3/2 -:1/2 | c#4:1/2 -:1/2 e4:1/2 -:1/2 a4:1! f4:1/2? d4:1/2`;
const HOME = `${STILL} | ${STAIRS} | g4:3/2! f4:1/2 e4:1 c#4:1 | d4:3/2 -:5/2`;

const toes = (text) => text.replace(/[a-g]#?b?\d/g, (n) => `${n}:1/2`).replace(/(:1\/2[!?]*)/g, "$1 -:1/2");
const WALK = toes("d3! f3? a2 e3? | a2! e3? c#3 a2? | a2! c#3? a2 d3? | d3! a2? f2 a2? | d3! a2? d3 e3? | c3! g2? c3 e3?");
const FEET = "-:1 a2:1? -:1 a2:1?", feet = (bars) => Array(bars).fill(FEET).join(" | ");
// Something round the corner.
const ECHO = "-:4 | -:1 f5:1/2? e5:1? -:3/2 | -:4 | -:1 e5:1/2? d5:1? -:3/2 | -:16";

export default {
  name: "lantern", bpm: 100, beats: 4, swing: 0.26, gain: 0.46,
  voices: {
    lead: { play: "harpsichord", gain: 0.95, x: 0.1, wet: 0.25 },
    pipe: { play: "ocarina", gain: 0.85, x: 0.3, wet: 0.45 },
    box: { play: "box", gain: 0.85, x: -0.05, wet: 0.45 },
    low: { play: "harp", gain: 1, x: -0.1, wet: 0.3 },
    bones: { play: "bones", gain: 1, x: -0.4, wet: 0.35 },
    glow: { play: "viols", gain: 0.2, x: -0.2, wet: 0.35 },
    bass: { play: "bass", gain: 0.5, wet: 0.12 },
    feet: { play: "drums", gain: 0.7, x: 0.2, wet: 0.2 }
  },
  parts: {
    in: { bars: 2, lead: "-:4 | -:3 f4:1/2? d4:1/2", bass: `${toes("d3! a2? d3 f3?")} | d3:1/2! -:1/2 a2:1/2? -:1/2 d3:1/2 -:3/2`, feet: `-:4 | ${FEET}` },
    a: { bars: 8, lead: OPEN, pipe: ECHO, bass: `${WALK} | ${toes("bb2! f2? bb2 d3? | a2! e2? c#3 a2?")}`, feet: feet(8) },
    a2: { bars: 8, lead: HOME, pipe: ECHO, bones: octave(HOME, 1), bass: `${WALK} | ${toes("bb2! g2? a2 c#3? | d3! a2? d3 a2?")}`, feet: feet(8), box: "-:28 | -:2 a5:1? f5:1" },
    b: { bars: 8,
      box: `
        d6:3! c6:1 | a5:1 g5:2 g5:1/2? e5:1/2 | c6:3! bb5:1 | g5:1 f5:2 f5:1/2? d5:1/2
        bb5:3/2! a5:1/2 g5:1 g5:1/2? e5:1/2 | c6:3/2! bb5:1/2 a5:2 | bb5:3/2! a5:1/2 g5:1 e5:1/2? c#5:1/2 | a5:3/2! g5:1/2 e5:1 -:1`,
      glow: "f3+a3:4? | e3+c4:4? | e3+g3:4? | f3+a3:4? | g3+bb3:4? | f3+c4:4? | g3+d4:3? g3+c#4:1? | e3+c#4:3? -:1",
      bass: toes("f2! c3? a2 c3? | c3! g2? e2 g2? | c3! e3? g2 e3? | f2! c3? f2 a2? | g2! d3? bb2 g2? | f2! c3? a2 f2? | g2! d3? bb2 g2? | a2! e2? c#3 a2?"),
      feet: feet(8), pipe: "-:31 f5:1/2? d5:1/2" },
    a3: { bars: 8, pipe: octave(OPEN, 1).replace(/f5:1\/2\? d5:1\/2$/, "-:1"), low: "-:31 f3:1/2? d3:1/2", glow: "f3+d4:5/2? e3+c#4:3/2? | g3+c#4:4? | e3+c#4:5/2? f3+d4:3/2? | f3+d4:4? | f3+d4:5/2? e3+c4:3/2? | e3+c4:4? | g3+d4:4? | e3+c#4:3? f3+d4:1?",
      bass: `${WALK} | ${toes("bb2! f2? bb2 d3? | a2! e2? c#3 a2?")}`, bones: "-:4 | -:1 f5:1/2? e5:1/2? -:2 | -:4 | -:1 e5:1/2? d5:1/2? -:2 | -:16", feet: feet(8) },
    c: { bars: 8,
      low: `
        bb3:3/2! a3:1/2 f3:1/2 e3:3/2 | -:3 e3:1/2? c#3:1/2 | a3:3/2! g3:1/2 e3:1/2 d3:3/2 | -:3 d3:1/2? bb2:1/2
        g3:3/2! f3:1/2 d3:1/2 c3:3/2 | -:4 | g3:3/2! f3:1/2 e3:1/2 c#3:3/2 | -:4`,
      bones: `
        -:4 | e5:3/2 e5:1/2? e5:1/2? c#5:1/2? -:1 | -:4 | d5:3/2 d5:1/2? d5:1/2? a4:1/2? -:1
        -:4 | c5:3/2 c5:1/2? c5:1/2? a4:1/2? -:1 | -:4 | -:4`,
      bass: "d2:1 -:3 | a2:1 -:3 | a2:1 -:3 | d2:1 -:3 | bb2:1 -:3 | f2:1 -:3 | g2:1 -:1 a2:1 -:1 | a2:1 -:3",
      feet: feet(8), lead: "-:28 | c#4:1/2 -:1/2 e4:1/2 -:1/2 a4:1 f4:1/2? d4:1/2" }
  },
  form: ["in", "a", "a2", "b", "a3", "c"], from: 1
};
