// The theme of the castle, and the tune of the whole game: a scoundrel's strut, sixteen bars and home again in 35 seconds.
//
// The subject is five notes, D F E G# A: up a third and back a step, twice, and the second time it slides into its last note from just below.
// Every song of the game opens with it (lantern.js on tiptoe, ribs.js at four times the pace, candle.js as a lament).
//   bars 1-4    it is said; a fall answers; it is said again in the major; and the question is left hanging, with two knocks at the door
//   bars 5-8    it is said, reaches higher, and comes all the way home
//   bars 9-12   the other way up: a third down and a step back, long and smooth, until it hangs from the highest hook
//   bars 13-16  it is said, said again from higher still, and tumbles home. Two knocks. The bass walks back to the front.
// a and b are the tune on the harpsichord. a2 and b2 are the same tune with company: the ocarina has it, turned and curled, and they end together.
const HIT = "c2+e2:1/2! c2+e2:1/2";                               // the two knocks

const LOW_A = `
  d3:1! -:1 a2:1 -:1    | g2:1 -:1 a2:1 -:1     | f2:1! -:1 c3:1 -:1    | g2:1 e2:1? a2:1! -:1
  d3:1! -:1 f2:1 -:1    | bb2:1 a2:1? f2:1 -:1  | g2:1 -:1 a2:1 a2:1?   | d3:1! a2:1? d2:1! -:1`;
const CHORDS_A = `
  -:1 b3+d4+g#4:1? -:1 a3+d4+f4:1?  | -:1 bb3+d4+g4:1? -:1 a3+c#4+g4:1?
  -:1 b3+d4+g4:1? -:1 c4+e4+g4:1?   | -:1 bb3+c#4+e4:1? -:2
  -:1 b3+d4+g#4:1? -:1 a3+d4+f4:1?  | -:1 a3+c4+f4:1? -:1 a3+c4+f4:1?
  -:1 bb3+d4+g4:1? -:1 a3+c#4+g4:1? | -:1 a3+d4+f4:1? -:2`;
const LOW_B = `
  bb2:2 a2:2            | f2:2 g2:2             | e2:2 f2:2             | a2:1! -:3
  d3:1! -:1 a2:1 -:1    | g2:1! a2:1 bb2:1! -:1 | g2:1 -:1 a2:1 a2:1?   | d2:1! -:2 a2:1/2 c#3:1/2`;
const CHORDS_B = `
  -:1/2 f3:1/2? bb3:1/2? d4:1/2? -:1/2 f3:1/2? a3:1/2? c4:1/2?  | -:1/2 f3:1/2? a3:1/2? c4:1/2? -:1/2 g3:1/2? bb3:1/2? d4:1/2?
  -:1/2 g3:1/2? bb3:1/2? e4:1/2? -:1/2 a3:1/2? d4:1/2? f4:1/2?  | a3+c#4+g4:1! -:3
  -:1 b3+d4+g#4:1? -:1 a3+d4+f4:1?  | -:1 a3+c#4+g4:1? -:1 bb3+d4+f4:1?
  -:1 bb3+d4+g4:1? -:1 a3+c#4+g4:1? | a3+d4+f4:1! -:3`;
const DOOR_A = `-:12 | -:3 ${HIT} | -:12 | -:3 ${HIT}`, DOOR_B = `-:12 | -:2 ${HIT} -:1 | -:12 | -:2 ${HIT} -:1`;
const HOME = "c6:1/2! bb5:1/2? a5:1/2 g5:1/2? f5:1/2! e5:1/2? c#5:1/2 e5:1/2";

export default {
  name: "menu", bpm: 108, beats: 4, gain: 0.6,
  voices: {
    lead: { play: "harpsichord", gain: 1.9, x: 0.08, wet: 0.28 },
    pipe: { play: "ocarina", gain: 0.6, x: 0.22, wet: 0.4 },
    box: { play: "box", gain: 0.5, x: -0.35, wet: 0.5 },
    harp: { play: "harp", gain: 0.72, x: -0.22, wet: 0.3 },
    bass: { play: "bass", gain: 0.8, wet: 0.12 },
    ooh: { play: "choir", gain: 0.26, x: -0.05, wet: 0.5 },
    door: { play: "drums", gain: 1, x: 0.1, wet: 0.45 }
  },
  parts: {
    a: { bars: 8, bass: LOW_A, harp: CHORDS_A, door: DOOR_A,
      lead: `
        d5:3/4! f5:1/4 e5:3/4 g#5:1/4 a5:2!       | bb5:3/4! a5:1/4 g5:3/4 f5:1/4 e5:1 a4:1?
        f5:3/4! a5:1/4 g5:3/4 b5:1/4 c6:2!        | bb5:1/2! g5:1/2? e5:1/2 c#5:1/2? a4:1! -:1
        d5:3/4! f5:1/4 e5:3/4 g#5:1/4 a5:1 d6:1!  | bb5:3/4 d6:1/4 c6:3/4 bb5:1/4? a5:1 f5:1?
        g5:3/4! bb5:1/4 a5:1/2 g5:1/2? f5:1/2! e5:1/2? c#5:1/2 e5:1/2 | d5:2! -:2` },
    b: { bars: 8, bass: LOW_B, harp: CHORDS_B, door: DOOR_B,
      pipe: `
        d6:3/2! bb5:1/2? c6:2  | c6:3/2! a5:1/2? bb5:2  | bb5:3/2! g5:1/2? a5:3/2 f5:1/2?  | e5:1/2 g5:1/2 bb5:1/2 c#6:1/2! -:2
        -:16`,
      box: "-:3 f6:1/2? c6:1/2?? | -:3 g5:1/2? d6:1/2?? | -:4 | -:4 | -:4 | -:3 f6:1/2? d6:1/2?? | -:8",
      lead: `
        -:16
        d5:3/4! f5:1/4 e5:3/4 g#5:1/4 a5:2!       | g5:3/4! bb5:1/4 a5:3/4 c#6:1/4 d6:2!
        ${HOME}  | d4+a4+d5:1! -:3` },
    a2: { bars: 8, bass: LOW_A, harp: CHORDS_A, door: DOOR_A,
      pipe: `
        d5:3/4! f5:1/4 e5:3/4 g#5:1/4 a5:1/6! bb5:1/6 a5:1/6 g#5:1/2? a5:1  | bb5:3/4! a5:1/4 g5:3/4 f5:1/4 e5:1 a4:1?
        f5:3/4! a5:1/4 g5:3/4 b5:1/4 c6:1/6! d6:1/6 c6:1/6 b5:1/2? c6:1     | bb5:1/2! g5:1/2? e5:1/2 c#5:1/2? a4:1! -:1
        d5:3/4! f5:1/4 e5:3/4 g#5:1/4 a5:1/2 c#6:1/2? d6:1!                 | bb5:1/4 c6:1/4 d6:1/2 c6:1/4 d6:1/4 bb5:1/2? a5:1/4 bb5:1/4 g5:1/2? f5:1?
        g5:1/4! a5:1/4 bb5:1/2 a5:1/2 g5:1/2? f5:1/2! e5:1/2? c#5:1/2 e5:1/2 | d5:2! -:2`,
      lead: `
        -:2 f4+a4:1/2?? d5:1/2?? a4:1/2?? f4:1/2??   | -:2 g4+c#5:1/2?? e5:1/2?? c#5:1/2?? g4:1/2??
        -:2 g4+c5:1/2?? e5:1/2?? c5:1/2?? g4:1/2??   | -:4
        -:2 f4+a4:1/2?? a4:1/2?? d5:1/2?? a4:1/2??   | -:2 f4+c5:1/2?? a4:1/2?? f4:1/2?? a4:1/2??
        -:2 g4:1/2?? c#5:1/2?? a4:1/2?? g4:1/2??     | f4+a4:1 -:3`,
      ooh: "d4+f4:4? | d4+g4:2? c#4+e4:2? | f4:1? d4+g4:1? e4+g4:2? | c#4+e4:3? -:1 | d4+f4:4? | f4+bb4:1? f4+a4:3? | d4+g4:2? c#4+g4:2? | d4+f4:2? -:2" },
    b2: { bars: 8, bass: LOW_B, harp: CHORDS_B, door: DOOR_B,
      lead: `
        d6:3/2! bb5:1/2? c6:2  | c6:3/2! a5:1/2? bb5:2  | bb5:3/2! g5:1/2? a5:3/2 f5:1/2?  | e5:1/2 g5:1/2 bb5:1/2 c#6:1/2! -:2
        d5:3/4! f5:1/4 e5:3/4 g#5:1/4 a5:2!       | g5:3/4! bb5:1/4 a5:3/4 c#6:1/4 d6:2!
        ${HOME}  | d4+a4+d5:1! -:3`,
      pipe: `
        f5:2? f5:1? a5:1?      | a5:2? g5:1? d5:1?      | e5:2? f5:1? d5:1?    | -:4
        d5:3/4 f5:1/4 e5:3/4 g#5:1/4 a5:2         | g5:3/4 bb5:1/4 a5:3/4 c#6:1/4 d6:2
        ${HOME}  | d5:1 -:3`,
      box: "-:4 | -:4 | -:4 | -:4 | d6:3/4 f6:1/4 e6:3/4 g#6:1/4? a6:2? | -:2 d6:1/2? f6:1/2? a6:1? | -:8",
      ooh: "d4+f4:2? c4+f4:2? | c4+f4:2? d4+g4:2? | e4+g4:2? d4+a4:2? | c#4+g4:1 -:3 | d4+f4:4? | d4+g4:1? c#4+g4:1? d4+f4:2 | d4+g4:2? c#4+g4:2? | d4+f4:1 -:3" }
  },
  form: ["a", "b", "a2", "b2"]
};
