// Ribs: the skeletons' own dance, when nobody is watching. A gigue; the beat is a quaver, six to a bar.
//
// The motif gets a skip in it (short, long) and all of it fits in one bar; in the next the bones clack its last two notes back. Then it runs: two jumps
// up, and down the whole scale home. a: the dulcimer. a2: the bones dance along, note for note. b: those who sit it out sing: the pair in F, in
// long notes over the dancing. c: a bagpipe's drone, and the ocarina has the motif upside down. b2, a4: all together.
import { octave } from "./notes.js";

const TURN = "bb5:2! a5:1 f5:1 e5:2 | -:4 e5:1? c#5:1 | a5:2! g5:1 e5:1 d5:2 | -:4 f5:1? d5:1 | bb5:2! a5:1 g5:2 e5:1? | c6:2! bb5:1 g5:3";
const OPEN = `${TURN} | a5:2! g5:1 f5:2 d5:1? | e5:4! f5:1? d5:1`;
const HOME = `${TURN} | a5:1! g5:1? f5:1 e5:1! d5:1? c#5:1 | d5:3! -:3`;
const ROUND = HOME.replace("d5:3! -:3", "d5:3! -:1 f5:1? d5:1");
const CLACK = "-:6 | f5:1! e5:1? e5:1?? -:3 | -:6 | e5:1! d5:1? d5:1?? -:3 | -:24";
const SONG = `
  d5:5! c5:1 | a4:2 g4:2 g4:1? e4:1 | c5:5! bb4:1 | g4:2 f4:2 f4:1? d4:1
  bb4:3! a4:1 g4:1? e4:1 | c5:3! bb4:1 a4:1? f4:1 | d5:3! c5:1 bb4:1? g4:1 | e5:4! -:2`;

// The left hand: boom on the one and the four, chuck before each next.
const boom = (list) => list.split(" ").map((n, i) => `${n}:2${i % 2 ? "?" : "!"} -:1`).reduce((s, x, i) => s + (i ? (i % 2 ? " " : " | ") : "") + x, "");
const chuck = (list) => list.split(" ").reduce((s, c, i) => s + (i ? (i % 2 ? " " : " | ") : "") + `-:2 ${c}:1${i % 2 ? "??" : "?"}`, "");
const BOOM = "d3 a2 a2 e3 a2 e3 d3 a2 g2 d3 c3 g2", CHUCK = "d4+f4 c#4+e4 c#4+g4 c#4+g4 c#4+e4 d4+f4 d4+f4 d4+f4 d4+g4 d4+g4 c4+e4 c4+e4";
const STAMP = "d2:2! d2:1?? d2:2? a2:1??", SKULL = "d2:2! d2:1?? d2:1? f2:1?? d2:1??", feet = (bars, last = STAMP) => [...Array(bars - 1).fill(0).map((_, i) => (i % 2 ? SKULL : STAMP)), last].join(" | ");

export default {
  name: "ribs", bpm: 264, beats: 6, gain: 0.31,
  voices: {
    lead: { play: "dulcimer", gain: 0.95, x: 0.05, wet: 0.22 },
    bones: { play: "bones", gain: 1.1, x: 0.4, wet: 0.2 },
    choir: { play: "choir", gain: 0.9, x: 0, wet: 0.45 },
    pipe: { play: "ocarina", gain: 1.05, x: 0.1, wet: 0.35 },
    hand: { play: "harp", gain: 0.45, x: -0.35, wet: 0.2 },
    drone: { play: "viols", gain: 0.3, x: -0.15, wet: 0.25 },
    bass: { play: "bass", gain: 0.5, wet: 0.12 },
    drum: { play: "drums", gain: 0.6, x: 0.15, wet: 0.2 }
  },
  parts: {
    in: { bars: 2, lead: "-:6 | -:4 f5:1? d5:1", bass: boom("d3 a2 d3 a2"), drum: feet(2) },
    a: { bars: 8, lead: OPEN, bones: CLACK, hand: chuck(`${CHUCK} c4+f4 c4+f4 c#4+e4 d4+f4`), bass: boom(`${BOOM} f2 f2 a2 a2`), drum: feet(8) },
    a2: { bars: 8, lead: HOME, bones: HOME.replaceAll("?", "??").replaceAll(/(\d)( |$)/g, "$1?$2"), hand: chuck(`${CHUCK} c#4+e4 c#4+g4 d4+f4 d4+f4`), bass: boom(`${BOOM} e2 a2 d3 a2`), drum: feet(8), choir: "-:42 | -:4 a4:1? f4:1" },
    b: { bars: 8, choir: SONG,
      hand: chuck("a3+c4 a3+c4 a3+c4 g3+c4 g3+bb3 g3+bb3 g3+bb3 a3+c4 bb3+d4 bb3+d4 a3+c4 a3+c4 bb3+d4 bb3+d4 a3+c#4 a3+d4"),
      bass: boom("f2 a2 f2 c3 c3 g2 c3 f2 g2 d3 f2 f2 bb2 f2 a2 a2"), drum: feet(8), lead: "-:46 f5:1? d5:1" },
    a3: { bars: 8, lead: HOME, bones: CLACK, hand: chuck(`${CHUCK} c#4+e4 c#4+g4 d4+f4 d4+f4`), bass: boom(`${BOOM} e2 a2 d3 a2`), drum: feet(8), pipe: "-:42 | -:4 d5:1? f5:1" },
    c: { bars: 8,
      pipe: `
        a4:2! bb4:1 d5:1 e5:2 | -:4 c#5:1? e5:1 | g4:2! a4:1 c#5:1 d5:2 | -:4 d5:1? f5:1
        a4:2! bb4:1 d5:1 e5:2 | f5:2! e5:1 d5:1? e5:2 | g4:2! a4:1 c#5:1 e5:2 | a5:3! -:3`,
      drone: "a2+a3:46? -:2",
      bones: "-:6 | a5:1! a5:1? a5:1?? -:3 | -:6 | a5:1! a5:1? a5:1?? -:3 | -:24",
      drum: Array(8).fill("d2:3 d2:2?? a2:1??").join(" | "), choir: "-:46 a4:1? f4:1" },
    b2: { bars: 8, choir: SONG, bones: "-:6 | a5:1? g5:1? g5:1?? -:3 | -:6 | g5:1? f5:1? f5:1?? -:3 | -:24",
      hand: chuck("a3+c4 a3+c4 a3+c4 g3+c4 g3+bb3 g3+bb3 g3+bb3 a3+c4 bb3+d4 bb3+d4 a3+c4 a3+c4 bb3+d4 bb3+d4 a3+c#4 a3+d4"),
      bass: boom("f2 a2 f2 c3 c3 g2 c3 f2 g2 d3 f2 f2 bb2 f2 a2 a2"), drum: feet(8), lead: "-:46 f5:1? d5:1" },
    a4: { bars: 8, lead: ROUND, pipe: octave(HOME, -1), hand: chuck(`${CHUCK} c#4+e4 c#4+g4 d4+f4 d4+f4`), bass: boom(`${BOOM} e2 a2 d3 a2`), drum: feet(8) }
  },
  form: ["in", "a", "a2", "b", "a3", "c", "b2", "a4"], from: 1
};
