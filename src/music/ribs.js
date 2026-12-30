// Ribs: the skeletons' own dance, when nobody is watching. A jig; the beat is a quaver, six to a bar.
//
// Here the motif does not limp: long and short, long and short is how a jig goes. It fits in one bar, lands on the next, and while it stands there the bones
// clack its last two notes back. Then it runs: two jumps up, and down the whole scale home. a: the dulcimer. a2: the bones dance along, note for
// note. b: those who sit it out sing: the pair in F, twice as slow over the dancing. c: a bagpipe's drone, and the ocarina has the motif upside down.
// b2, a4: all together.
import { octave } from "./notes.js";

const TURN = "f5:2 d5:1? bb5:2! e5:1? | f5:3 -:3 | e5:2 c#5:1? a5:2! d5:1? | e5:3 -:3 | f5:2 d5:1? bb5:3! | g5:2 e5:1? c6:3!";
const OPEN = `${TURN} | a5:2 f5:1? d5:3 | e5:3 -:3`;
const HOME = `${TURN} | a5:1! g5:1? f5:1 e5:1! d5:1? c#5:1 | d5:3! -:3`;
const CLACK = "-:9 e5:1? f5:1! f5:1?? | -:9 d5:1? e5:1! e5:1?? | -:24";
const SONG = "a4:4 f4:2? | d5:4! g4:2? | a4:6 | g4:4 e4:2? | c5:4! f4:2? | g4:6 | g4:3 bb4:3 | c#5:5! -:1";

// The left hand: boom on the one and the four, chuck before each next.
const inTwos = (list, one) => list.split(" ").map((x, i) => one(x, i % 2)).join(" ").replace(/((\S+ ){3}\S+) /g, "$1 | ");
const boom = (list) => inTwos(list, (n, second) => `${n}:2${second ? "?" : "!"} -:1`), chuck = (list) => inTwos(list, (c, second) => `-:2 ${c}:1${second ? "??" : "?"}`);
const BOOM = "d3 g2 d3 a2 a2 e3 c#3 a2 bb2 f2 e3 c3", CHUCK = "d4+f4 d4+g4 d4+f4 d4+f4 c#4+g4 c#4+e4 c#4+e4 c#4+g4 d4+f4 d4+f4 c4+e4 c4+e4";
const SAT = "f2 c3 bb2 g2 f2 a2 c3 g2 a2 f2 e2 c3 e2 g2 a2 a2", CLAP = "a3+c4 a3+c4 bb3+d4 bb3+d4 a3+c4 a3+c4 g3+c4 g3+c4 a3+c4 a3+c4 g3+c4 g3+c4 g3+bb3 bb3+d4 a3+c#4 g3+c#4";
const STAMP = "d2:2! d2:1?? d2:2? a2:1??", SKULL = "d2:2! d2:1?? d2:1? f2:1?? d2:1??", feet = (bars) => Array.from({ length: bars }, (_, i) => (i % 2 && i < bars - 1 ? SKULL : STAMP)).join(" | ");

export default {
  name: "ribs", bpm: 264, beats: 6, gain: 0.36,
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
    in: { bars: 2, bass: boom("d3 a2 d3 a2"), drum: feet(2) },
    a: { bars: 8, lead: OPEN, bones: CLACK, hand: chuck(`${CHUCK} d4+f4 d4+f4 c#4+e4 c#4+e4`), bass: boom(`${BOOM} f2 d3 a2 a2`), drum: feet(8) },
    a2: { bars: 8, lead: HOME, bones: HOME, hand: chuck(`${CHUCK} c#4+e4 c#4+g4 d4+f4 d4+f4`), bass: boom(`${BOOM} c#3 a2 d3 a2`), drum: feet(8) },
    b: { bars: 8, choir: SONG, hand: chuck(CLAP), bass: boom(SAT), drum: feet(8) },
    a3: { bars: 8, lead: HOME, bones: CLACK, hand: chuck(`${CHUCK} c#4+e4 c#4+g4 d4+f4 d4+f4`), bass: boom(`${BOOM} c#3 a2 d3 a2`), drum: feet(8) },
    c: { bars: 8,
      pipe: "d5:2 f5:1? a4:2! e5:1? | d5:3 -:3 | c#5:2 e5:1? g4:2! d5:1? | c#5:3 -:3 | d5:2 f5:1? a4:3! | e5:2 g5:1? c#5:3! | f5:2 a5:1? d5:3! | e5:3 -:3",
      drone: "a2+a3:46? -:2",
      bones: "-:9 a5:1! a5:1? a5:1?? | -:9 a5:1! a5:1? a5:1?? | -:24",
      drum: Array(8).fill("d2:3 d2:2?? a2:1??").join(" | ") },
    b2: { bars: 8, choir: SONG, bones: "-:12 | -:3 g5:1? a5:1 a5:1?? | -:12 | -:3 f5:1? g5:1 g5:1?? | -:12", hand: chuck(CLAP), bass: boom(SAT), drum: feet(8) },
    a4: { bars: 8, lead: HOME, pipe: octave(HOME, -1), hand: chuck(`${CHUCK} c#4+e4 c#4+g4 d4+f4 d4+f4`), bass: boom(`${BOOM} c#3 a2 d3 a2`), drum: feet(8) }
  },
  form: ["in", "a", "a2", "b", "a3", "c", "b2", "a4"], from: 1
};
