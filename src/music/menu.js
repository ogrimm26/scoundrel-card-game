// The theme of the castle, and of the whole game: one candle in a high window, and a slow waltz on a music box.
//
// The subject is five notes, D F E G# A: up a third and back a step, twice, and the second time it slides into its last note from just below.
// Every song of the game opens with it (lantern.js, ribs.js, scoundrel.js). Here it has all the time in the world: the slide has become a sigh,
// and every phrase leans on one, up into the A, down into the E, and at the end home.
//   bars 1-4    it is said and sighs upwards; the answer comes down and sighs lower
//   bars 5-6    it lingers: the same two bars a step lower, home to D minor, and the D comes to rest over B flat, so it is not over yet
//   bars 7-8    the bridge: it asks, D F G, and asks again higher, E G Bb, while the harmony goes G minor, C7. The next step up is F
//   bars 9-12   said in the major, a little hope; and it is left open
//   bars 13-16  three long falls, one below the other
//   bars 17-20  it is said, reaches for the high D, and lets go. Two knocks, far off.
// The second time the ocarina has it, and the box only answers.
const FAR = "c2:1? c2:1??";
const LOW_A = `
  d3:3! | f2:3  | g2:3 | a2:3
  d3:3! | bb2:3 | g2:3 | c3:2! e2:1?
  f2:3! | a2:3  | g2:3 | a2:2 a2:1?`;
const LOW_B = `
  bb2:3! | a2:3 | g2:3 | a2:2 c#3:1?
  d3:3!  | bb2:3 | g2:3/2 a2:3/2 | d2:3`;
const HARP_A = `
  -:1/2 a3:1/2? d4:1/2 f4:1/2? d4:1/2? a3:1/2??    | -:1/2 a3:1/2? d4:1/2 f4:1/2? d4:1/2? a3:1/2??
  -:1/2 bb3:1/2? d4:1/2 g4:1/2? d4:1/2? bb3:1/2??  | -:1/2 a3:1/2? c#4:1/2 g4:1/2? c#4:1/2? a3:1/2??
  -:1/2 a3:1/2? d4:1/2 f4:1/2? d4:1/2? a3:1/2??    | -:1/2 f3:1/2? bb3:1/2 d4:1/2? f4:1/2? d4:1/2??
  -:1/2 bb3:1/2? d4:1/2 g4:1/2? d4:1/2? bb3:1/2??  | -:1/2 g3:1/2? c4:1/2 e4:1/2? g4:1/2? e4:1/2??
  -:1/2 a3:1/2? c4:1/2 f4:1/2? c4:1/2? a3:1/2??    | -:1/2 c4:1/2? f4:1/2 a4:1/2? f4:1/2? c4:1/2??
  -:1/2 bb3:1/2? d4:1/2 g4:1/2? d4:1/2? bb3:1/2??  | -:1/2 a3:1/2? c#4:1/2 e4:1/2? g4:1?`;
const HARP_B = `
  -:1/2 f3:1/2? bb3:1/2 d4:1/2? f4:1/2? d4:1/2??   | -:1/2 f3:1/2? a3:1/2 c4:1/2? f4:1/2? c4:1/2??
  -:1/2 g3:1/2? bb3:1/2 d4:1/2? g4:1/2? d4:1/2??   | -:1/2 g3:1/2? a3:1/2 c#4:1/2? e4:1?
  -:1/2 a3:1/2? d4:1/2 f4:1/2? d4:1/2? a3:1/2??    | -:1/2 f3:1/2? bb3:1/2 d4:1/2? f4:1/2? d4:1/2??
  -:1/2 bb3:1/2? d4:1/2 c#4:1/2? e4:1/2? g4:1/2??  | -:1/2 a3:1/2? d4:1/2? f4:3/2??`;
const SIGHS = `
  d5:1! f5:1? e5:1    | g#5:1/2! a5:5/2     | bb5:1! a5:1? g5:1      | f5:1/2! e5:5/2?
  a5:1! g5:1? f5:1    | e5:1/2! d5:5/2?     | d5:1/2? f5:1/2 g5:3/2! f5:1/2?   | e5:1/2? g5:1/2 bb5:3/2! g5:1/2?
  f5:1! a5:1? g5:1    | b5:1/2! c6:5/2      | d6:1! c6:1/2? bb5:1/2 g5:1?   | bb5:1/2! a5:3/2 -:1`;
const FALLS = `
  d6:2! bb5:1?        | c6:2! a5:1?         | bb5:2! g5:1?           | a5:1! g5:1/2? e5:1/2 c#5:1?
  d5:1! f5:1? e5:1    | g#5:1/2! a5:1 d6:3/2!   | bb5:1! a5:1/2? g5:1/2 e5:1/2? c#5:1/2   | e5:1/2! d5:5/2`;

export default {
  name: "menu", bpm: 88, beats: 3, gain: 0.5,
  voices: {
    box: { play: "box", gain: 1, x: 0.08, wet: 0.45 },
    pipe: { play: "ocarina", gain: 0.62, x: 0.15, wet: 0.45 },
    harp: { play: "harp", gain: 0.78, x: -0.18, wet: 0.35 },
    bass: { play: "bass", gain: 0.7, wet: 0.2 },
    ooh: { play: "choir", gain: 0.28, wet: 0.7 },
    far: { play: "drums", gain: 0.9, x: 0.25, wet: 0.8 }
  },
  parts: {
    a: { bars: 12, loud: "p 2 mf 2 p 1 mp 1 p 2 mf 0 p 2 mf 1 f 1 mf", box: SIGHS, harp: HARP_A, bass: LOW_A },
    b: { bars: 8, loud: "f 4 p 2 f 2 p", box: FALLS, harp: HARP_B, bass: LOW_B, far: `-:21 | -:1 ${FAR}`,
      ooh: "d4+f4:3? | c4+f4:3? | d4+g4:3? | c#4+e4:2? -:1 | -:12" },
    a2: { bars: 12, loud: "mp 2 mf 2 mp 1 mf 1 mp 2 mf 0 mp 2 f 2 mf", pipe: SIGHS, harp: HARP_A, bass: LOW_A,
      box: "-:3 | -:1 d6:1/2? f6:1/2? e6:1?? | -:3 | -:1 a5:1/2? c#6:1/2? g5:1?? | -:3 | -:1 f5:1/2? bb5:1/2? f5:1?? | -:3 | -:2 e6:1/2? g6:1/2?? | -:3 | -:1 f6:1/2? a6:1/2? g6:1?? | -:3 | -:2 c#6:1/2? e6:1/2??",
      ooh: "d4+f4:6? | d4+g4:3? | c#4+e4:3? | d4+f4:6? | d4+g4:3? | c4+e4:3? | c4+f4:3? | c4+f4:3? | d4+g4:3? | c#4+e4:2? -:1" },
    b2: { bars: 8, loud: "f 4 mp 2 f 2 pp", pipe: FALLS, harp: HARP_B, bass: LOW_B, far: `-:21 | -:1 ${FAR}`,
      box: "f5:2? d5:1?? | f5:2? c5:1?? | d5:2? d5:1?? | c#5:1? -:2 | -:3 | -:2 f6:1/2? a6:1/2?? | -:3 | -:1 a5:1/2? d6:3/2??",
      ooh: "d4+f4:3? | c4+f4:3? | d4+g4:3? | c#4+e4:2? -:1 | d4+f4:3? | d4+f4:3? | d4+g4:3/2? c#4+g4:3/2? | d4+f4:2? -:1" }
  },
  form: ["a", "b", "a2", "b2"]
};
