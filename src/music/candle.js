// Candle: alone, deep down, by the light of one candle. A lullaby that is mostly air.
//
// The tune (a) is the game's leitmotif slowed to a cradle's pace: up a third, and a sigh back down to the note between (D F E, E G F, F A G).
// The first time the harp only walks round it, Dm Am C F, and it ends where it began. The second time the harp goes down the old lament,
// D C Bb A G, but the sigh becomes a climb to the high C, and there is F major: the flame stands up straight.
// b: a viol falls through the same thirds (A F, G E, F D: the song of a lost run), until a B natural lights the wall, and the small pipes answer
// it upwards; or (b2) the choir has a verse. c: hardly anything. A bell, far below.
export default {
  name: "candle", bpm: 63, beats: 4, gain: 0.57,
  voices: {
    oc: { play: "organ", gain: 0.72, x: 0.12, wet: 0.45 },
    vi: { play: "viols", gain: 0.65, x: -0.25, wet: 0.4 },
    harp: { play: "harp", gain: 1, x: -0.15, wet: 0.35 },
    hi: { play: "harp", gain: 0.7, x: 0.4, wet: 0.6 },                // drops of light
    ch: { play: "choir", gain: 0.24, wet: 0.7 },                       // from the far end
    sing: { play: "choir", gain: 0.58, x: 0.05, wet: 0.7 },             // the same, when it has the tune
    bell: { play: "bell", gain: 0.9, x: 0.3, wet: 0.6 }
  },
  parts: {
    in: { bars: 4,
      harp: "d3:1/2! a3:1/2? e4:1/2? f4:5/2 | -:4 | bb2:1/2! f3:1/2? c4:1/2? d4:5/2 | a2:1/2 e3:1/2? g3:1/2? d4:1 c#4:3/2?",
      hi: "-:4 | -:1 a4:1? e5:2? | -:4 | -:4",
      bell: "-:4 | d3:4? | -:8" },
    a: { bars: 8,
      oc: "d5:3/2 f5:1/2 e5:2 | e5:3/2 g5:1/2 f5:3/2 -:1/2 | f5:3/2 a5:1/2! g5:1 e5:1? | d5:3 -:1 | d5:3/2 f5:1/2 e5:2 | e5:3/2 g5:1/2 f5:3/2 -:1/2 | f5:1 a5:1 c6:3/2! bb5:1/2 | a5:3 -:1",
      harp: "d3:1/2! a3:1/2? f4:1 a2:1 c4:1? | c3:1/2! g3:1/2? e4:1 f3:1 c4:1? | bb2:1/2! f3:1/2? d4:1 a2:1 c#4:1? | d3:1/2! a3:1/2? e4:1/2? f4:5/2 | d3:1/2! a3:1/2? f4:1 c3:1/2 a3:1/2? e4:1? | bb2:1/2! g3:1/2? e4:1 a2:1/2 f3:1/2? c4:1? | g2:1/2! f3:1/2? bb3:1 c3:1/2 g3:1/2? e4:1 | f2:1/2! c3:1/2? a3:1/2? c4:1/2? g4:1/2? a4:3/2",
      hi: "-:12 | -:2 a4:1? d5:1?? | -:12 | -:3 f5:1??",
      ch: "-:16 | f4+a4:2? e4+a4:2? | e4+g4:2? c4+f4:2? | d4+f4:2? e4+g4:2? | f4+a4:7/2? -:1/2" },
    b: { bars: 8,
      vi: "a4:5/2 g4:1/2? f4:1 | g4:5/2 f4:1/2? e4:1 | f4:3/2 e4:1/2? d4:1 a4:1! | b4:3 -:1 | f4:4? | f4:2? e4:2? | d4:4? | d4:2? c#4:3/2? -:1/2",
      oc: "-:16 | -:1 d5:1 f5:3/2! d5:1/2? | c5:3 -:1 | -:1 bb4:1 d5:3/2! bb4:1/2? | a4:2 c#5:3/2 -:1/2",
      harp: "f3:1/2! a3:1/2? c4:3 | e3:1/2! g3:1/2? c4:3 | d3:1/2! a3:1/2? c4:3 | b2:1/2! g3:1/2? d4:1/2? g4:5/2 | bb2:1/2! f3:1/2? d4:3 | a2:1/2! f3:1/2? c4:3 | g2:1/2! f3:1/2? bb3:3 | a2:1/2! e3:1/2? a3:3",
      hi: "-:2 c5:1? a4:1?? | -:2 c5:1? g4:1?? | -:4 | -:2 d5:1? g5:1? | -:16",
      ch: "-:12 | d4+g4:4? | d4+bb4:4? | c4+a4:7/2? -:1/2 | bb3+g4:4? | a3+e4:7/2? -:1/2" },
    // Or the choir has a verse: the same small turn twice, in B flat and then, with its B natural, in G.
    b2: { bars: 8,
      sing: "d5:3! bb4:1 | c5:3 -:1 | d5:3! b4:1 | c5:3 -:1 | f5:3! d5:1 | d5:3/2 c5:1/2? bb4:2 | bb4:3/2 c5:1/2? bb4:2? | a4:3 -:1",
      ch: "f4+bb4:4? | f4+a4:4? | d4+g4:4? | e4+g4:4? | f4+a4:4? | f4+bb4:4? | d4+g4:4? | d4+e4:2? c#4+e4:3/2? -:1/2",
      harp: "bb2:1/2! f3:1/2? d4:3 | a2:1/2! f3:1/2? c4:1/2? f4:5/2? | b2:1/2! g3:1/2? d4:3 | c3:1/2! g3:1/2? c4:1/2? e4:5/2? | f2:1/2! c3:1/2? a3:3 | bb2:1/2! f3:1/2? d4:3 | g2:1/2! d3:1/2? bb3:3 | a2:1/2! e3:1/2? g3:1 c#4:2?",
      hi: "-:4 | -:3 a4:1? | -:4 | -:2 g4:1? c5:1?? | -:12 | -:4" },
    c: { bars: 4,
      harp: "d3:1/2! a3:1/2? e4:1/2? f4:5/2 | -:4 | g3:1/2? d4:1/2? a4:1/2? bb4:5/2? | -:2 a2:1/2? e3:1/2? c#4:1?",
      bell: "-:4 | d3:4? | -:8" },
    c2: { bars: 4,
      sing: "g4:3/2 bb4:1/2 a4:2 | a4:3/2 c5:1/2 bb4:2 | bb4:1 d5:1! c5:1 a4:1? | a4:3 -:1",
      ch: "d4:2? f4:2? | f4:2? f4:2? | g4:2? e4:2? | c#4+e4:3? -:1",
      harp: "g3:4? | -:4 | -:4 | -:2 a2:1/2? e3:1/2? c#4:1?",
      bell: "-:12 | a3:4?" },
    a2: { bars: 8,
      vi: "d4:3/2! f4:1/2 e4:2! | e4:3/2! g4:1/2 f4:2 | f4:3/2! a4:1/2 g4:1 e4:1? | d4:3 -:1 | a4:4? | bb4:2? a4:2? | f4:2? e4:2? | f4:3? -:1",
      oc: "-:2 a5:2? | g5:2? a5:3/2? -:1/2 | -:4 | -:2 a4:1? c5:1 | d5:3/2 f5:1/2 e5:3/2 d5:1/2? | e5:3/2 g5:1/2 f5:3/2 -:1/2 | f5:1 a5:1 d6:3/2! c6:1/2 | a5:3 -:1",
      harp: "d3:1/2! a3:1/2? f4:1 a2:1 c4:1? | c3:1/2! g3:1/2? e4:1 f3:1 c4:1? | bb2:1/2! f3:1/2? d4:1 a2:1 c#4:1? | d3:1/2! a3:1/2? e4:1/2? f4:5/2 | bb2:1/2! f3:1/2? d4:1 a2:1/2 e3:1/2? c4:1? | g2:1/2! bb3:1/2? e4:1 a2:1/2 f3:1/2? c4:1? | bb2:1/2! f3:1/2? d4:1 c3:1/2 g3:1/2? e4:1 | f2:1/2! c3:1/2? a3:1/2? c4:1/2? g4:1/2? a4:3/2",
      ch: "-:16 | d4+f4:2? c4+e4:2? | d4+g4:2? c4+f4:2? | d4+bb4:2? c4+g4:2? | c4+a4:7/2? -:1/2" },
    d: { bars: 4,
      harp: "bb2:1/2! f3:1/2? c4:1/2? d4:5/2 | c3:1/2 g3:1/2? d4:1/2? e4:5/2? | f2:1/2! c3:1/2? g3:1/2? a3:5/2 | -:2 a2:1/2? e3:1/2? c#4:1?",
      hi: "-:2 f4:1? a4:1?? | -:2 g4:1? c5:1?? | -:2 c5:1? f5:1?? | -:4",
      bell: "-:8 | f3:4? | -:4" },
    d2: { bars: 4,
      harp: "g3:1/2! d4:1/2? b4:3 | -:4 | f3:1/2! c4:1/2? a4:3 | -:2 a2:1/2? e3:1/2? c#4:1?",
      ch: "-:1 d4+b4:3? | d4+b4:5/2? -:3/2 | -:1 c4+a4:3? | -:4",
      oc: "-:4 | -:1 b4:1? d5:2? | -:4 | -:4" }
  },
  form: ["in", "a", ["b", "b2"], ["c", "c2"], "a2", ["d", "d2"]], from: 1
};
