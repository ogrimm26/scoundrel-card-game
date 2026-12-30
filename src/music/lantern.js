// Down the stairs with a lantern, on tiptoe. The motif keeps low, on a small harpsichord, and in four beats its limp goes three, three and two; then everyone
// stands still, and the two notes it lands on come back from round the corner. Asked and answered like that, it goes down the stairs in earnest: the whole
// motif once more on every step, D, C, B flat, A. Under it the bass walks, one toe to a beat, and never stops.
//
// a: the tune. a2: bones creep along behind it, note for note. b: the light falls into a room: the pair in F on the music box, twice as slow.
// a3: the ocarina has the tune. c: only the feet, and the motif on the harp; something out there knocks its rhythm back.
import { octave } from "./notes.js";

const STILL = "f4:1 d4:1/2? bb4:1! e4:1/2? f4:1 | -:4 | e4:1 c#4:1/2? a4:1! d4:1/2? e4:1 | -:4";
const STAIRS = "f4:1 d4:1/2? bb4:1! e4:1/2? f4:1 | e4:1 c4:1/2? a4:1! d4:1/2? e4:1";
const OPEN = `${STILL} | ${STAIRS} | d4:1 bb3:1/2? g4:1! c4:1/2? d4:1 | c#4:1/2 -:1/2 e4:1/2 -:1/2 a4:3/2! -:1/2`;
const BACK = "d4:1 bb3:1/2? g4:1! e4:1/2? c#4:1", HOME = `${STILL} | ${STAIRS} | ${BACK} | d4:3/2 -:5/2`;

const toes = (text) => text.replace(/([a-g][#b]?\d)([!?]*)/g, "$1:1/2$2 -:1/2");
const WALK = toes("d3! a2? d3 a2? | d3! a2? f2 g2? | a2! e3? c#3 a2? | a2! g2? a2 c#3? | d3! a2? d3 a2? | c3! g2? c3 g2?");
const DOOR = toes("bb2! f2? bb2 f2? | a2! e2? a2 c#3?"), LANDING = toes("bb2! g2? e2 a2? | d3! a2? d3 a2?");
const FEET = "-:1 a2:1? -:1 a2:1?", feet = (bars) => Array(bars).fill(FEET).join(" | ");
// Something round the corner.
const ECHO = "-:4 | -:3/2 e5:1/2? f5:1? -:1 | -:4 | -:3/2 d5:1/2? e5:1? -:1 | -:16";

export default {
  name: "lantern", bpm: 100, beats: 4, swing: 0.26, gain: 0.55,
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
    in: { bars: 1, bass: toes("d3! a2? d3 a2?"), feet: FEET },
    a: { bars: 8, lead: OPEN, pipe: ECHO, bass: `${WALK} | ${DOOR}`, feet: feet(8) },
    a2: { bars: 8, lead: HOME, pipe: ECHO, bones: octave(HOME, 1), bass: `${WALK} | ${LANDING}`, feet: feet(8) },
    b: { bars: 8,
      box: `
        a5:2 f5:1? d6:2! g5:1? a5:2 | g5:2 e5:1? c6:2! f5:1? g5:2
        f5:1 d5:1/2? bb5:5/2! | g5:1 e5:1/2? c6:5/2! | a5:1 f5:1/2? d5:5/2 | e5:3 -:1`,
      glow: "f3+a3:4? | f3+a3:4? | g3+c4:4? | g3+c4:4? | f3+bb3:4? | g3+c4:4? | f3+a3:4? | e3+c#4:4?",
      bass: toes("f2! c3? a2 c3? | f2! a2? c3 a2? | c3! g2? e2 g2? | c3! g2? e2 g2? | bb2! f2? bb2 d3? | e3! c3? g2 c3? | f2! a2? d3 a2? | a2! e2? a2 c#3?"),
      feet: feet(8) },
    a3: { bars: 8, pipe: octave(OPEN, 1), glow: "f3+d4:4? | f3+d4:4? | e3+c#4:4? | g3+c#4:4? | f3+d4:4? | e3+c4:4? | g3+bb3:4? | e3+c#4:4?",
      bass: `${WALK} | ${DOOR}`, bones: ECHO, feet: feet(8) },
    c: { bars: 8,
      low: `f4:1 d4:1/2? bb4:1! e4:1/2? f4:1 | -:4 | e4:1 c#4:1/2? a4:1! d4:1/2? e4:1 | -:4 | d4:1 bb3:1/2? g4:1! c4:1/2? d4:1 | -:4 | ${BACK} | -:4`,
      bones: `
        -:4 | d5:1 d5:1/2? f5:1! d5:1/2? d5:1 | -:4 | c#5:1 c#5:1/2? e5:1! c#5:1/2? c#5:1
        -:4 | bb4:1 bb4:1/2? d5:1! bb4:1/2? bb4:1 | -:8`,
      bass: `d3:1 -:3 | a2:1 -:3 | a2:1 -:3 | c#3:1 -:3 | bb2:1 -:3 | g2:1 -:3 | g2:1 -:2 a2:1 | ${toes("a2! e2? a2 c#3?")}`,
      feet: feet(8), lead: "-:28 | c#4:1/2 -:1/2 e4:1/2 -:1/2 a4:3/2! -:1/2" }
  },
  form: ["in", "a", "a2", "b", "a3", "c"], from: 1
};
