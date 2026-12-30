// Down the stairs with a lantern, on tiptoe. The game's subject (menu.js) with its breath held: it waits for the beat to pass, takes its five
// notes short, and stops to listen. The bass is the stairs, D C B flat A, and the subject goes down them too, one step to a bar.
//   bars 1-4    three steps down, and a stop before a door: two knocks
//   bars 5-8    somebody behind it answers, longer and rounder, and it closes
//   bars 9-12   the light falls into a room: the subject in F, then higher in G minor, up to the highest note
//   bars 13-16  back on the stairs, and quicker to the bottom. Two knocks.
// The second time the ocarina walks ahead, and the bones creep along behind it, half a bar late.
const KNOCK = "e2:1/2! e2:1/2";
const STAIRS = `
  d3:1/2! -:1/2 a2:1/2? -:1/2 d3:1/2 -:1/2 a2:1/2? -:1/2     | c3:1/2! -:1/2 g2:1/2? -:1/2 c3:1/2 -:1/2 g2:1/2? -:1/2
  bb2:1/2! -:1/2 f2:1/2? -:1/2 bb2:1/2 -:1/2 f2:1/2? -:1/2   | a2:1/2! -:1/2 e2:1/2? -:1/2 a2:1/2 -:3/2`;
const LOW_A = `${STAIRS}
  f2:1/2! -:1/2 c3:1/2? -:1/2 f2:1/2 -:1/2 a2:1/2? -:1/2     | e2:1/2! -:1/2 g2:1/2? -:1/2 c3:1/2 -:1/2 g2:1/2? -:1/2
  bb2:1/2! -:1/2 f2:1/2? -:1/2 a2:1/2 -:1/2 e2:1/2? -:1/2    | d3:1/2! -:1/2 a2:1/2? -:1/2 d2:1/2! -:3/2`;
const LOW_B = `
  f2:3/2! -:1/2 c3:1 a2:1?   | bb2:3/2 -:1/2 f2:1 a2:1?   | g2:3/2! -:1/2 d3:1 bb2:1?  | a2:3/2! -:1/2 e2:1/2? -:3/2
  d3:1/2! -:1/2 a2:1/2? -:1/2 d3:1/2 -:1/2 a2:1/2? -:1/2     | c3:1/2! -:1/2 g2:1/2? -:1/2 c3:1/2 -:1/2 g2:1/2? -:1/2
  bb2:1/2! -:1/2 f2:1/2? -:1/2 g2:1/2 -:1/2 a2:1/2 -:1/2     | d3:1/2! -:5/2 a2:1/2? c#3:1/2`;
const CHORDS_A = `
  -:1 a3+f4:1/2? -:3/2 a3+f4:1/2?? -:1/2    | -:1 g3+e4:1/2? -:3/2 g3+e4:1/2?? -:1/2   | -:1 f3+d4:1/2? -:3/2 f3+d4:1/2?? -:1/2   | -:1 g3+c#4:1/2? -:5/2
  -:1 a3+c4:1/2? -:3/2 a3+c4:1/2?? -:1/2    | -:1 g3+c4:1/2? -:3/2 g3+c4:1/2?? -:1/2   | -:1 f3+d4:1/2? -:3/2 g3+c#4:1/2? -:1/2   | -:1 f3+a3+d4:1/2? -:5/2`;
const CHORDS_B = `
  -:1/2 c4:1/2? f4:1/2? a4:1/2? f4:1/2? c4:1/2?? -:1   | -:1/2 d4:1/2? f4:1/2? bb4:1/2? f4:1/2? c4:1/2?? -:1
  -:1/2 d4:1/2? g4:1/2? bb4:1/2? g4:1/2? d4:1/2?? -:1  | -:1/2 e4:1/2? g4:1/2? c#4:1/2? -:2
  -:1 a3+f4:1/2? -:3/2 a3+f4:1/2?? -:1/2    | -:1 g3+e4:1/2? -:3/2 g3+e4:1/2?? -:1/2   | -:1 f3+d4:1/2? -:3/2 g3+c#4:1/2? -:1/2   | f3+a3+d4:1/2 -:7/2`;
const DOOR_A = `-:12 | -:3 ${KNOCK} | -:12 | -:3 ${KNOCK}`, DOOR_B = `-:12 | -:3 ${KNOCK} | -:12 | -:2 ${KNOCK} -:1`;
const DOWN = `
  -:1/2 d5:1/2 f5:1/2 e5:1/2? g#5:1/2 a5:1/2! -:1   | -:1/2 c5:1/2 e5:1/2 d5:1/2? f#5:1/2 g5:1/2! -:1`;
const ASKS = `${DOWN}
  -:1/2 bb4:1/2 d5:1/2 c5:1/2? e5:1/2 f5:1/2! g5:1/2? f5:1/2   | e5:1! c#5:1/2? -:1/2 a4:1/2? -:3/2`;
const ANSWERS = `
  a5:3/2! bb5:1/2? a5:1/2 g5:1/2? f5:1/2 e5:1/2?    | g5:3/2! a5:1/2? g5:1/2 f5:1/2? e5:1/2 d5:1/2?
  f5:1! d5:1/2? f5:1/2 e5:1 c#5:1/2? e5:1/2         | d5:3/2! -:5/2`;
const ROOM = `
  -:1/2 f5:1/2 a5:1/2 g5:1/2? b5:1/2 c6:3/2!        | d6:1! c6:1/2? bb5:1/2 a5:1/2 f5:1/2? -:1
  -:1/2 g5:1/2 bb5:1/2 a5:1/2? c#6:1/2 d6:3/2!      | e6:1! c#6:1/2? a5:1/2 g5:1/2 e5:1/2? -:1`;
const BACK = `${DOWN}
  -:1/2 bb4:1/2 d5:1/2 c5:1/2? e5:1/2 f5:1/2! e5:1/2 c#5:1/2?   | d5:1! -:3`;

export default {
  name: "lantern", bpm: 112, beats: 4, swing: 0.3, gain: 0.64,
  voices: {
    lead: { play: "harpsichord", gain: 1.9, x: 0.1, wet: 0.25 },
    pipe: { play: "ocarina", gain: 0.6, x: 0.3, wet: 0.4 },
    box: { play: "box", gain: 0.62, x: -0.2, wet: 0.45 },
    bones: { play: "bones", gain: 0.72, x: -0.4, wet: 0.3 },
    harp: { play: "harp", gain: 0.62, x: -0.15, wet: 0.3 },
    bass: { play: "bass", gain: 0.85, wet: 0.12 },
    door: { play: "drums", gain: 1, x: 0.2, wet: 0.4 }
  },
  parts: {
    a: { bars: 8, lead: `${ASKS} | -:16`, pipe: `-:16 | ${ANSWERS}`, bass: LOW_A, harp: CHORDS_A, door: DOOR_A,
      bones: "-:3 a4:1/2? d5:1/2?? | -:3 g4:1/2? c5:1/2?? | -:8 | -:16" },
    b: { bars: 8, box: `${ROOM} | -:16`, lead: `-:16 | ${BACK}`, bass: LOW_B, harp: CHORDS_B, door: DOOR_B,
      bones: "-:16 | -:3 a4:1/2? d5:1/2?? | -:3 g4:1/2? c5:1/2?? | -:8" },
    a2: { bars: 8, pipe: `${ASKS} | -:16`, lead: `-:16 | ${ANSWERS.replace("a5:3/2!", "a5:1/2! g#5:1/2? a5:1/2").replace("g5:3/2!", "g5:1/2! f#5:1/2? g5:1/2")}`, bass: LOW_A, harp: CHORDS_A, door: DOOR_A,
      bones: `
        -:5/2 d4:1/2 f4:1/2 e4:1/2?   | g#4:1/2 a4:1/2 -:3/2 c4:1/2 e4:1/2 d4:1/2?   | f#4:1/2 g4:1/2 -:3   | -:4
        -:3 c5:1/2? a4:1/2??   | -:3 c5:1/2? g4:1/2??   | -:8` },
    b2: { bars: 8, pipe: `${ROOM} | -:16`, bass: LOW_B, harp: CHORDS_B, door: DOOR_B,
      box: "-:3 c6:1/2? a5:1/2?? | -:3 f6:1/2? c6:1/2?? | -:3 d6:1/2? bb5:1/2?? | -:4 | -:16",
      lead: `-:16 | ${BACK}`, bones: `-:16 | ${BACK}` }
  },
  form: ["a", "b", "a2", "b2"]
};
