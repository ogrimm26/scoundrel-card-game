// The bones have a dance: a polka on a xylophone of ribs. The game's subject (menu.js) at a run, five notes in one breath, with a stamp after it.
//   a (8)   up it goes, curls round the top and drops; up again from higher; and the third time it runs all the way home. Two knocks.
//   b (8)   the other dancers: F major, a curl on every second beat, until an E major chord trips them up
// So the dance goes a, a again for two, b, and a with everyone: 33 seconds. Then the harpsichord takes it down to the cellar, an octave lower,
// the bones have b, and all of them end it.
import { octaves } from "./notes.js";

const KNOCK = "e2:1/2! e2:1/2";
const LOW = `
  d3:1/2! -:1/2 a2:1/2 -:1/2    | d3:1/2 -:1/2 a2:1/2 -:1/2    | g2:1/2! -:1/2 d3:1/2 -:1/2   | a2:1/2 -:1/2 e2:1/2 -:1/2
  d3:1/2! -:1/2 a2:1/2 -:1/2    | bb2:1/2 -:1/2 f2:1/2 -:1/2   | g2:1/2 -:1/2 a2:1/2 -:1/2    | d3:1/2! -:1/2 d2:1/2! -:1/2`;
const PAH = `
  -:1/2 f4+a4:1/2? -:1/2 f4+a4:1/2?   | -:1/2 f4+a4:1/2? -:1/2 f4+a4:1/2?    | -:1/2 g4+bb4:1/2? -:1/2 g4+bb4:1/2? | -:1/2 g4+c#5:1/2? -:1/2 e4+g4:1/2?
  -:1/2 f4+a4:1/2? -:1/2 f4+a4:1/2?   | -:1/2 f4+bb4:1/2? -:1/2 f4+a4:1/2?   | -:1/2 d4+g4:1/2? -:1/2 e4+g4:1/2?   | d4+f4:1/2 -:3/2`;
const FEET = `
  -:1/2 a2:1/2? -:1/2 a2:1/2?   | -:1/2 a2:1/2? -:1/2 a2:1/2?   | -:1/2 a2:1/2? -:1/2 a2:1/2?   | -:1/2 a2:1/2? -:1/2 a2:1/2?
  -:1/2 a2:1/2? -:1/2 a2:1/2?   | -:1/2 a2:1/2? -:1/2 a2:1/2?   | -:1/2 a2:1/2? -:1/2 a2:1/2?   | -:1 ${KNOCK}`;
const DANCE = `
  d5:1/4! f5:1/4 e5:1/4 g#5:1/4 a5:1/2! a5:1/2?      | bb5:1/4! a5:1/4 g#5:1/4? a5:1/4 f5:1/2 d5:1/2?
  g5:1/4! bb5:1/4 a5:1/4 c#6:1/4 d6:1/2! d6:1/2?     | c#6:1/4! bb5:1/4? a5:1/4 g5:1/4? e5:1/2 a4:1/2?
  d5:1/4! f5:1/4 e5:1/4 g#5:1/4 a5:1/2! d6:1/2       | bb5:1/4! d6:1/4 c6:1/4 bb5:1/4? a5:1/4 c6:1/4? bb5:1/4 a5:1/4?
  g5:1/4! bb5:1/4 a5:1/4 g5:1/4? f5:1/4 e5:1/4 c#5:1/4? e5:1/4 | d5:1/2! -:3/2`;
// A third or a sixth under it.
const PARTNER = `
  -:1 f5:1/2 f5:1/2?   | g5:1/4 f5:1/4 e5:1/4? f5:1/4 d5:1/2 a4:1/2?   | -:1 bb5:1/2 bb5:1/2?   | a5:1/4 g5:1/4? f5:1/4 e5:1/4? c#5:1/2 -:1/2
  -:1 f5:1/2 f5:1/2?   | d5:1/2 e5:1/2? f5:1/2 f5:1/2?   | bb4:1/2 d5:1/2? c#5:1/2 g4:1/2?   | f4+a4:1/2 -:3/2`;
const OTHERS = `
  c6:1/2! a5:1/6 bb5:1/6 a5:1/6 f5:1/2 a5:1/2?     | bb5:1/2! g5:1/6 a5:1/6 g5:1/6 e5:1/2 g5:1/2?
  a5:1/4 c6:1/4 f6:1/2! e6:1/4 d6:1/4? c6:1/4 a5:1/4?   | bb5:1/4 g5:1/4? e5:1/4 g5:1/4? f5:1/2! -:1/2
  d6:1/2! bb5:1/6 c6:1/6 bb5:1/6 g5:1/2 bb5:1/2?   | a5:1/2! f5:1/6 g5:1/6 f5:1/6 d5:1/2 f5:1/2?
  e5:1/4 g#5:1/4 b5:1/4 d6:1/4! c6:1/4? b5:1/4 a5:1/4? g#5:1/4   | a5:1/2! e5:1/4? g5:1/4 c#5:1/2 -:1/2`;
const LOW_B = `
  f2:1/2! -:1/2 c3:1/2 -:1/2    | c3:1/2 -:1/2 g2:1/2 -:1/2    | f2:1/2 -:1/2 a2:1/2 -:1/2    | c3:1/2 -:1/2 f2:1/2 -:1/2
  g2:1/2! -:1/2 bb2:1/2 -:1/2   | d3:1/2 -:1/2 a2:1/2 -:1/2    | e2:1/2! -:1/2 b2:1/2 -:1/2   | a2:1/2! -:1/2 a2:1/4 b2:1/4 c#3:1/2`;
const PAH_B = `
  -:1/2 f4+a4:1/2? -:1/2 f4+a4:1/2?   | -:1/2 e4+bb4:1/2? -:1/2 e4+bb4:1/2? | -:1/2 f4+a4:1/2? -:1/2 f4+a4:1/2?   | -:1/2 e4+bb4:1/2? f4+a4:1/2 -:1/2
  -:1/2 g4+bb4:1/2? -:1/2 g4+bb4:1/2? | -:1/2 f4+a4:1/2? -:1/2 f4+a4:1/2?   | -:1/2 d4+g#4:1/2? -:1/2 d4+g#4:1/2? | -:1/2 c#4+g4:1/2? c#4+g4:1/2 -:1/2`;
const FEET_B = `${Array(7).fill("-:1/2 a2:1/2? -:1/2 a2:1/2?").join(" | ")} | -:2`;

export default {
  name: "ribs", bpm: 116, beats: 2, gain: 0.33,
  voices: {
    bones: { play: "bones", gain: 1.5, x: 0.1, wet: 0.25 },
    lead: { play: "harpsichord", gain: 1.6, x: -0.25, wet: 0.25 },
    pipe: { play: "ocarina", gain: 0.95, x: 0.3, wet: 0.35 },
    pah: { play: "harp", gain: 0.62, x: -0.2, wet: 0.2 },
    bass: { play: "bass", gain: 0.85, wet: 0.1 },
    feet: { play: "drums", gain: 0.95, x: 0.2, wet: 0.25 }
  },
  parts: {
    a: { bars: 8, loud: "mp 4 mf 0 mp 3 f 1 mf", bones: DANCE, pah: PAH, bass: LOW, feet: FEET },
    a2: { bars: 8, loud: "mf 4 f 0 mf 3 f 1 f", bones: DANCE, lead: PARTNER, pah: PAH, bass: LOW, feet: FEET },
    b: { bars: 8, loud: "mp 3 mf 1 mp 2 mp 2 f", pipe: OTHERS, pah: PAH_B, bass: LOW_B, feet: FEET_B },
    a3: { bars: 8, loud: "mp 4 mf 0 mp 4 mf", lead: octaves(DANCE, -1), bones: octaves(PAH, 1), bass: LOW, feet: FEET },
    b2: { bars: 8, loud: "mp 3 mf 1 mp 2 mp 2 f", bones: OTHERS, pah: PAH_B, bass: LOW_B, feet: FEET_B,
      pipe: "f5:2? | e5:2? | f5:1? a5:1? | g5:1? a5:1/2 -:1/2 | bb5:2? | a5:2? | b5:2 | a5:1/2 -:3/2" },
    a4: { bars: 8, loud: "f 4 mf 3 ff 1 f", bones: DANCE, lead: DANCE, pipe: PARTNER, pah: PAH, bass: LOW, feet: FEET }
  },
  form: ["a", "a2", "b", "a4", "a3", "b2", "a4"]
};
