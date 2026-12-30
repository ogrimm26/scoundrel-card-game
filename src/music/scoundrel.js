// The scoundrel himself: a tango for a squeezebox and a harpsichord, over four even steps to a bar.
//   a (8)   the game's subject (menu.js) with a hitch in its walk; a sigh on the B flat, and it runs back down; both again from higher up, and left
//           open; then it reaches for the high D and comes home in one long line
//   b (8)   he turns on the charm: long notes that swell, C, B flat, and up to the F; and an E major chord with a run through it gives him away
// a, b, and a in thirds: 44 seconds. Then the ocarina has b, and the last a begins low and in secret and ends with everybody.
// A tango ends with two chords, chan and chan. Here they are the two knocks as well.
import { octaves } from "./notes.js";

const WALK = `
  d5:1/2! f5:1 e5:1/2 g#5:1/2! a5:3/2                                | bb5:3/2! a5:1/2 g5:1/2 f5:1/2 e5:1/2 d5:1/2
  g5:1/2! bb5:1 a5:1/2 c#6:1/2! d6:3/2                               | c6:3/2! bb5:1/2 a5:1/2 g5:1/2 f5:1/2 e5:1/2 |`;
const LINE = `
  f5:1/2! e5:1/2 f5:1/2 g5:1/2 a5:1 d6:1!                            | bb5:3/2! a5:1/2 g5:1/2 f#5:1/2 g5:1/2 bb5:1/2
  a5:1! g5:1/2 f5:1/2 e5:1/2! f5:1/2 c#5:1/2 e5:1/2                  | `;
const ON = "d5:2! -:1/2 g5:1/2 a5:1/2 bb5:1/2", CHAN = "d5:3/2! -:1/2 c#5+e5:1/2! -:1/2 d5:1/2! -:1/2";
const THIRDS = `
  -:2 d5:1/2 f5:3/2                                 | g5:3/2 f5:1/2 e5:1/2 d5:1/2 a4:1
  -:2 g5:1/2 bb5:3/2                                | g5:3/2 g5:1/2 f5:1/2 e5:1/2 d5:1/2 c#5:1/2`;
const THIRDS_ON = `
  d5:1 d5:1 f5:1 a5:1                               | g5:3/2 f#5:1/2 d5:1 d5:1/2 g5:1/2
  f5:1 e5:1/2 d5:1/2 c#5:1 a4:1                     | a4:3/2 -:1/2 g4+a4:1/2 -:1/2 f4+a4:1/2 -:1/2`;
const CHARM = `
  c6:5/2! a5:1/2 bb5:1/2 c6:1/2                     | bb5:5/2! g5:1/2 a5:1/2 bb5:1/2
  a5:3/2! c6:1/2 f6:3/2! e6:1/2                     | d6:3/2! c6:1/2 bb5:2
  bb5:3/2! a5:1/2 g5:1/2 a5:1/2 bb5:1/2 d6:1/2      | a5:5/2! f5:1/2 g5:1/2 a5:1/2
  g#5:1/2! a5:1/2 b5:1/2 d6:1/2! c6:1/2 b5:1/2 a5:1/2 g#5:1/2 | a5:3/2! g5:1/2 e5:1/2 f5:1/2 e5:1/2 c#5:1/2`;

// Four steps: loud, soft, loud, soft.
const four = (...bars) => bars.map((bar) => bar.split(" ").map((chord, i) => `${chord}:1/2${i % 2 ? "?" : ""} -:1/2`).join(" ")).join(" | ");
const STEPS_1 = four("a3+d4+f4 a3+d4+f4 b3+d4+f4 a3+d4+f4", "bb3+d4+g4 bb3+d4+g4 a3+c#4+g4 a3+d4", "bb3+d4+g4 bb3+d4+g4 bb3+c#4+g4 bb3+d4+g4",
  "bb3+c4+g4 bb3+c4+g4 bb3+d4+g4 a3+c#4+g4"), STEPS_2 = four("a3+d4+f4 a3+d4+f4 a3+d4+f4 a3+d4+f4", "bb3+d4+g4 bb3+d4+g4 bb3+d4+g4 bb3+d4+g4", "a3+d4+f4 a3+d4+f4 a3+c#4+g4 a3+c#4+g4");
const STEPS_ON = `${STEPS_1} | ${STEPS_2} | ${four("a3+d4+f4 a3+d4+f4 a3+d4+f4 bb3+c4+e4")}`, STEPS_END = `${STEPS_2} | a3+d4+f4:1/2 -:3/2 a3+c#4+g4:1/2! -:1/2 a3+d4+f4:1/2! -:1/2`;
const LOW = `
  d3:1! -:1 g#2:1/2 a2:3/2?  | g2:1! -:1 a2:1 d3:1?  | g2:1! -:1 c#3:1/2 d3:3/2?  | e2:1! -:1 g2:1 a2:1?
  d3:1! -:1 f2:1 -:1      | g2:1! -:1 bb2:1 -:1    | a2:1! -:1 a2:1 -:1     |`;
const LOW_ON = `${LOW} d3:1! -:1 d3:1/2 c3:1/2 bb2:1/2 c3:1/2`, LOW_END = `${LOW} d3:1! -:1 a2:1! d2:1!`;
// Under the charm the harp flows.
const flow = (...bars) => bars.map((bar) => bar.split(" ").map((n, i) => `${n}:1/2${i ? "?" : ""}`).join(" ")).join(" | ");
const FLOW = flow("f3 a3 c4 f4 a4 f4 c4 a3", "e3 g3 c4 e4 g4 e4 c4 g3", "f3 a3 c4 f4 d4 f4 a4 f4", "g3 bb3 d4 g4 bb4 g4 d4 bb3",
  "g3 bb3 d4 g4 bb4 g4 d4 bb3", "f3 a3 d4 f4 a4 f4 d4 a3", "e3 b3 d4 g#4 b4 g#4 d4 b3", "a3 c#4 e4 g4 e4 g4 e4 c#4");
const LOW_B = "f2:3! c3:1? | e2:3! c3:1? | f2:2! d3:2 | g2:3! d3:1? | g2:3! bb2:1? | d3:3! a2:1? | e2:2! e2:2 | a2:2! a2:1 c#3:1";
const FEET = `${Array(7).fill("-:1 a2:1? -:1 a2:1?").join(" | ")} | -:1 a2:1? `, KNOCKS = "e2:1! e2:1!";

export default {
  name: "scoundrel", bpm: 132, beats: 4, gain: 0.44,
  voices: {
    reed: { play: "reed", gain: 0.95, x: 0.08, wet: 0.25 },
    lead: { play: "harpsichord", gain: 1.1, x: 0.02, wet: 0.2 },       // on top of the reed: it gives every note an edge
    two: { play: "harpsichord", gain: 1.15, x: -0.3, wet: 0.25 },
    pipe: { play: "ocarina", gain: 0.72, x: 0.2, wet: 0.4 },
    harp: { play: "harp", gain: 0.46, x: -0.2, wet: 0.22 },
    bass: { play: "bass", gain: 0.8, wet: 0.1 },
    feet: { play: "drums", gain: 0.85, x: 0.2, wet: 0.25 }
  },
  parts: {
    a: { bars: 8, loud: "mp 1 mf 1 mp 1 f 1 mp 1 f 1 f 1 mf 1 mp", reed: `${WALK}${LINE}${ON}`, lead: `${WALK}${LINE}${ON}`, harp: STEPS_ON, bass: LOW_ON, feet: `${FEET} -:1 a2:1?` },
    b: { bars: 8, loud: "mp 1 mf 1 mp 1 f 1 mp 1 mf 1 mp 1 ff 1 mf", reed: CHARM, harp: FLOW, bass: LOW_B },
    a2: { bars: 8, loud: "mf 1 f 1 mf 1 ff 1 mf 1 f 1 f 1 f 1 ff", reed: `${WALK}${LINE}${CHAN}`, lead: `${WALK}${LINE}${CHAN}`, two: `${THIRDS} | ${THIRDS_ON}`, harp: `${STEPS_1} | ${STEPS_END}`, bass: LOW_END, feet: `${FEET}${KNOCKS}` },
    b2: { bars: 8, loud: "p 1 mp 1 p 1 f 1 mp 1 mf 1 mp 1 f 1 p", pipe: CHARM, harp: FLOW, bass: LOW_B,
      two: "-:3 f4:1/2? a4:1/2? | -:3 e4:1/2? g4:1/2? | -:4 | -:2 g4:1/2? bb4:1/2? d5:1? | -:4 | -:3 d5:1/2? a4:1/2? | -:4 | -:4" },
    a3: { bars: 8, loud: "p 2 mp 2 p 0 mf 3 ff 1 f", reed: `${octaves(WALK, -1)}${LINE}${CHAN}`, lead: `${octaves(WALK, -1)}${LINE}${CHAN}`, pipe: `-:16 | ${LINE}d5:3/2! -:5/2`, two: `-:16 | ${THIRDS_ON}`, harp: `${octaves(STEPS_1, 1)} | ${STEPS_END}`, bass: LOW_END, feet: `${FEET}${KNOCKS}` }
  },
  form: ["a", "b", "a2", "b2", "a3"]
};
