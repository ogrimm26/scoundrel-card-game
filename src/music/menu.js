// The theme of the castle: a waltz on a music box, somewhere behind a lit window. The motif at its plainest (songs.js), in eight bars that anyone can
// hum: asked, answered, then twice up the stairs, a sixth at each jump, and down again. The first time it stops on the doorstep, the second it goes in.
//
// a, a2: the tune, alone with the harp and then in company. b: a fire is lit. The same pair in F, low and warm on the ocarina, and three jumps up again.
// a3: the tune on the dulcimer. c: the mirror: the viols have it upside down, while the box answers with the two notes it ends on. b2, a4: once more with
// everybody, and for once the last jump goes all the way up to the high D. It ends where it began, so the box plays on without a stop.
import { octave } from "./notes.js";

const ASK = "bb5:3/2! a5:1/2 f5:1 | e5:2 e5:1/2? c#5:1/2 | a5:3/2! g5:1/2 e5:1 | d5:2 f5:1/2? d5:1/2 | bb5:3/2! a5:1/2 g5:1/2? e5:1/2";
const OPEN = `${ASK} | c6:3/2! bb5:1/2 g5:1 | a5:3/2 g5:1/2 f5:1 | e5:2 f5:1/2? d5:1/2`;                 // onto the doorstep
const HOME = `${ASK} | c6:3/2! bb5:1/2 g5:1 | a5:3/2 g5:1/2 e5:1/2 c#5:1/2 | d5:3`;
const TOP = `${ASK} | c6:3/2! bb5:1/2 a5:1/2? f5:1/2 | d6:1!! c#6:1/2 a5:1/2 g5:1/2 e5:1/2 | d5:2 f5:1/2? d5:1/2`;
const FIRE = `
  d5:3/2! c5:1/2 a4:1 | g4:2 g4:1/2? e4:1/2 | c5:3/2! bb4:1/2 g4:1 | f4:2 f4:1/2? d4:1/2
  bb4:3/2! a4:1/2 g4:1/2? e4:1/2 | c5:3/2! bb4:1/2 a4:1/2? f4:1/2 | d5:3/2! c5:1/2 bb4:1/2? g4:1/2 | e5:2! -:1`;

// The waltz: the harp has the second and third beat, and the first as well until the bass is there. x/y: another chord on the third.
const pah = (list) => list.split(" ").map((c) => { const [two, three = two] = c.split("/"); return `${two}:1? ${three}:1??`; });
const waltz = (low, high) => pah(high).map((two, i) => `${low ? `${low.split(" ")[i]}:1` : "-:1"} ${two}`).join(" | ");
const PAH = "d4+f4/a3+f4 c#4+g4 c#4+e4 d4+f4 d4+g4 c4+e4", steps = (list) => list.split(" ").map((n) => `${n}:2! -:1`).join(" | ");
const LOW = "d3 a2 c#3 d3 g2 c3", CLOSE = "e2:1! a2:1 -:1 | d3:2! -:1";
// By the fire it flows, a chord to each bar.
const flow = (list) => list.split(" ").map((c) => { const [a, b, d] = c.split("+"); return `${a}:1/2 ${b}:1/2? ${d}:1/2? ${b}:1/2?? ${d}:1/2? ${b}:1/2??`; }).join(" | ");
const EMBERS = flow("f3+a3+c4 e3+g3+c4 e3+g3+bb3 f3+a3+c4 g3+bb3+d4 f3+a3+c4 f3+bb3+d4") + " | e3:1/2 a3:1/2? c#4:1/2? a3:1/2?? a3+d4:1??";
const HEARTH = "f2:2! c3:1? | c3:2! g2:1? | e2:2! g2:1? | f2:2! a2:1? | g2:2! d3:1? | a2:2! c3:1? | bb2:2! f2:1? | a2:2! -:1";
const held = (list) => list.split(" ").map((c) => `${c}:3?`).join(" | ");
const SAND = Array(7).fill("d2:1? a2:1?? a2:1??").join(" | ");

export default {
  name: "menu", bpm: 120, beats: 3, gain: 0.43,
  voices: {
    lead: { play: "box", gain: 1.1, x: 0.05, wet: 0.35 },
    dulcimer: { play: "dulcimer", gain: 1.05, x: 0.05, wet: 0.3 },
    song: { play: "ocarina", gain: 1.3, x: 0.1, wet: 0.4 },
    low: { play: "viols", gain: 1.2, x: -0.1, wet: 0.35 },
    glint: { play: "box", gain: 0.42, x: 0.4, wet: 0.6 },
    harp: { play: "harp", gain: 0.42, x: -0.3, wet: 0.3 },
    bass: { play: "bass", gain: 0.5, wet: 0.12 },
    pad: { play: "viols", gain: 0.2, x: -0.15, wet: 0.4 },
    ooh: { play: "choir", gain: 0.2, x: 0.2, wet: 0.5 },
    bell: { play: "bell", gain: 0.3, x: 0.35, wet: 0.6 },
    key: { play: "drums", gain: 0.55, x: 0.12, wet: 0.3 }
  },
  parts: {
    // The box is wound up, and off it goes.
    in: { bars: 2,
      lead: "-:3 | -:2 f5:1/2? d5:1/2",
      harp: `-:3 | ${waltz("d3", "d4+f4")}`,
      key: "f2:1/4? f2:1/4?? f2:1/4? f2:1/4?? f2:1/4? f2:1/4?? -:3/2 | -:3" },
    a: { bars: 8, lead: OPEN, harp: waltz(`${LOW} f2 a2`, `${PAH} c4+f4 c#4+e4/d4+f4`) },
    a2: { bars: 8, lead: HOME, harp: waltz("", `${PAH} c#4+g4 d4+f4`), bass: `${steps(LOW)} | ${CLOSE}`, pad: held("f3+d4 g3+c#4 e3+c#4 f3+d4 g3+d4 g3+e4 e3+c#4 f3+d4"),
      song: "-:21 | -:2 a4:1/2? f4:1/2" },
    b: { bars: 8, song: FIRE, harp: EMBERS, bass: HEARTH, dulcimer: "-:21 | -:2 f5:1/2? d5:1/2" },
    a3: { bars: 8, dulcimer: HOME, harp: waltz("", `${PAH} c#4+g4 d4+f4`), bass: `${steps(LOW)} | ${CLOSE}`, key: `${SAND} | d2:1? -:2`, low: "-:21 | -:2 d4:1/2? f4:1/2" },
    c: { bars: 8,
      low: `
        a3:3/2! bb3:1/2 d4:1 | e4:2 c#4:1/2? e4:1/2 | g3:3/2! a3:1/2 c#4:1 | d4:2 bb3:1/2? d4:1/2
        f3:3/2! g3:1/2 a3:1/2? c4:1/2 | e3:3/2! f3:1/2 g3:1/2? bb3:1/2 | d3:3/2! e3:1/2 g3:1 | g3:2 -:1`,
      glint: "-:3 | -:1 f5:1/2 e5:3/2? | -:3 | -:1 e5:1/2 d5:3/2? | -:3 | -:3 | -:3 | -:1 d5:1/2 c5:3/2?",
      harp: waltz("", "f4+a4 e4+g4 e4+g4 f4+a4 f4+bb4 e4+g4 d4+g4 e4+bb4/f4+a4"),
      bass: steps("d3 c#3 a2 d3 bb2 c3 bb2 c3"),
      bell: "d3:3? | -:21",
      song: "-:21 | -:2 a4:1/2? f4:1/2" },
    b2: { bars: 8, song: FIRE, harp: EMBERS, bass: HEARTH, ooh: held("f3+a3 g3+c4 g3+bb3 f3+a3 g3+bb3 f3+c4 f3+bb3 g3+c#4").replace(/:3\?$/, ":2? -:1"),
      glint: "-:3 | -:1 a5:1/2? g5:3/2?? | -:3 | -:1 g5:1/2? f5:3/2?? | -:12",
      lead: "-:21 | -:2 f5:1/2? d5:1/2" },
    a4: { bars: 8, lead: TOP, song: octave(TOP, -1).replace("d4:2 f4:1/2? d4:1/2", "d4:2 -:1"),
      harp: waltz("", `${PAH.replace("c4+e4", "c4+f4")} c#4+g4 d4+f4`), bass: `${steps("d3 a2 c#3 d3 g2 a2")} | g2:1! a2:1 -:1 | d3:2! -:1`, key: `${SAND} | d2:1? -:2` }
  },
  form: ["in", "a", "a2", "b", "a3", "c", "b2", "a4"], from: 1
};
