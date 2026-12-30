// Ribs: the skeletons' own dance, when nobody is watching. A gigue; the beat is a quaver, six to a bar.
//
// The tune (a) hops the game's leitmotif, pairs of rising thirds, with a hole after each pair where the partner's bones click, and ends the
// climb in a bow: a deep drop to a long C sharp. The bones rattle the answer down, somebody knocks twice, and the second time round the
// pairs trip over themselves (up, up, down) into a cadence with its chin in the air: three dotted steps across the two beats of the bar.
// b: the choir takes that joke for a chorale, the same thirds in long notes, over Bb, Am, a G major that lets the light in, and C. Then they
// fall. The second time (b2) the dancers have recovered, and dance on over it.
export default {
  name: "ribs", bpm: 234, beats: 6, gain: 0.6,
  voices: {
    hc: { play: "harpsichord", gain: 1.8, x: -0.25, wet: 0.2 },         // the first dancer
    bo: { play: "bones", gain: 0.8, x: 0.35, wet: 0.2 },              // the second
    lh: { play: "harpsichord", gain: 0.6, x: -0.4, wet: 0.2 },       // the first one's left hand
    org: { play: "organ", gain: 0.25, x: 0.15, wet: 0.3 },
    pipe: { play: "organ", gain: 0.5, x: 0.15, wet: 0.35 },           // the organ, when it has the tune
    ch: { play: "choir", gain: 0.39, x: 0.05, wet: 0.5 },
    low: { play: "choir", gain: 0.26, x: -0.1, wet: 0.5 },
    gurdy: { play: "viols", gain: 0.3, x: -0.1, wet: 0.25 },         // the drone
    b: { play: "bass", gain: 0.75, wet: 0.15 },
    d: { play: "drums", gain: 0.75, x: 0.2, wet: 0.2 }
  },
  parts: {
    // Somebody starts to tread; somebody knocks.
    in: { bars: 4,
      gurdy: "d3+a3:24?",
      b: "-:6 | d2:2! a2:1? d2:2 a2:1?? | d2:2! a2:1? d2:2 a2:1?? | d2:2! a2:1? d2:1 -:2",
      d: "d2:2! d2:1?? d2:2? a2:1?? | d2:2! d2:1?? d2:2? a2:1?? | d2:2! d2:1?? d2:1? f2:1?? d2:1?? | d2:2! d2:1?? -:1 e2:1! e2:1?",
      bo: "-:12 | -:2 a4:1? -:2 a4:1? | -:2 a4:1? -:3" },
    a: { bars: 8,
      hc: "d5:1! f5:1 -:1 e5:1! g5:1 -:1 | f5:1! a5:1 -:1 c#5:3! | -:6 | -:6 | f5:1! a5:1 -:1 g5:1! bb5:1 -:1 | a5:1! d5:1 -:1 f5:3! | g5:3/2! f5:1/2? e5:3/2! d5:1/2? c#5:2! | d5:3! -:3",
      bo: "-:2 a4:1? -:2 a4:1? | -:2 a4:1? -:3 | g5:1! f5:1? e5:1 f5:1! e5:1? d5:1 | c#5:1! a4:1 -:4 | -:2 c5:1? -:2 d5:1? | -:2 a4:1? -:3 | -:6 | -:3 d5:1? f5:1 -:1",
      org: "f4+a4:3 e4+g4:3 | d4+f4:3 e4+a4:3 | d4+bb4:3 d4+a4:3 | c#4+g4:4 -:2 | c4+a4:3 bb3+g4:3 | a3+f4:3 bb3+f4:3 | d4+g4:4 c#4+g4:2 | d4+f4:3 -:3",
      b: "d2:2! a2:1? d2:2 a2:1?? | d2:2! a2:1? d2:2 a2:1?? | d2:2! a2:1? d2:2 a2:1?? | a2:2! e2:1? a2:1 -:2 | f2:2! c3:1? bb2:2 d3:1? | a2:2! f2:1? d2:2 f2:1? | bb2:2! g2:2 a2:2 | d2:2! a2:1? d2:1 -:2",
      d: "d2:2! d2:1?? d2:2? a2:1?? | d2:2! d2:1?? d2:1? f2:1?? d2:1?? | d2:2! d2:1?? d2:2? a2:1?? | d2:2! d2:1?? -:1 e2:1! e2:1? | d2:2! d2:1?? d2:2? a2:1?? | d2:2! d2:1?? d2:1? f2:1?? d2:1?? | d2:2! d2:2? d2:1 d2:1?? | c2:2! d2:1?? d2:1? -:2" },
    // They change places: the bones have the tune, and can only hold a note by shaking it.
    a2: { bars: 8,
      bo: "d5:1! f5:1 -:1 e5:1! g5:1 -:1 | f5:1! a5:1 -:1 c#5:1/2! e5:1/2? c#5:1/2 e5:1/2?? c#5:1? | -:6 | -:6 | f5:1! a5:1 -:1 g5:1! bb5:1 -:1 | a5:1! d5:1 -:1 f5:1/2! a5:1/2? f5:1/2 a5:1/2?? f5:1? | g5:1! -:1 e5:1! -:1 c#5:1! e5:1? | d5:1! -:5",
      hc: "-:12 | g5:3/2! f5:1/2? e5:1 f5:3/2! e5:1/2? d5:1 | c#5:1! a4:1? c#5:1 e5:3! | -:12 | g5:3/2? f5:1/2? e5:3/2? d5:1/2? c#5:2? | d5:3 -:3",
      lh: "f4:1! d4:1? a4:1? e4:1 c4:1? g4:1? | d4:1! a3:1? f4:1? c#4:1 a3:1? e4:1? | bb3:1! d4:1? g4:1? a3:1 d4:1? f4:1? | g3:1! c#4:1? e4:1? a3:3 | a4:1! f4:1? c5:1? g4:1 d4:1? bb4:1? | f4:1! d4:1? a4:1? d4:1 bb3:1? f4:1? | d4:2 bb3:2 g4:2 | f4:3 -:3",
      b: "d2:2! a2:1? d2:2 a2:1?? | d2:2! d3:1? a2:2 e2:1? | bb2:2! g2:1? a2:2 f2:1? | e2:2! g2:1? a2:3 | f2:2! c3:1? e2:2 g2:1? | d2:2! f2:1? g2:2 a2:1? | bb2:2! g2:2 a2:2 | d2:3! -:3",
      d: "d2:2! d2:1?? d2:1? f2:1?? d2:1?? | d2:2! d2:1?? d2:2? a2:1?? | d2:2! d2:1?? d2:1? f2:1?? d2:1?? | d2:2! d2:1?? d2:1? e2:1? -:1 | d2:2! d2:1?? d2:1? f2:1?? d2:1?? | d2:2! d2:1?? d2:2? a2:1?? | d2:2! d2:2? d2:1 d2:1?? | c2:2! -:4" },
    // The choir. Nobody dares to move a foot, but one.
    b: { bars: 8,
      ch: "bb4:3 d5:3 | c5:3 e5:3 | d5:2 e5:1 f5:3! | e5:6 | f5:3! d5:3 | c5:3 a4:3 | bb4:2 a4:1 g4:3 | a4:5 -:1",
      low: "bb3+f4:6 | c4+g4:6 | d4+g4:6 | c4+g4:6 | d4+bb4:6 | c4+f4:6 | bb3+d4:6 | d4+e4:3 c#4+e4:2 -:1",
      gurdy: "bb2:6 | a2:3 c3:3 | b2:3 g2:3 | c3+g3:6 | bb2:6 | a2+f3:6 | g2+d3:3 d3:3? | a2+a3:5 -:1",
      b: "bb2:6! | a2:3 c3:3? | b2:3 g2:3? | c3:3 g2:3? | bb2:6! | a2:6 | g2:3 d3:3? | a2:3! a2:2? -:1",
      d: "c2:6! | c2:6? | c2:6 | c2:3? -:2 f2:1?? | c2:6! | c2:6? | c2:6 | c2:3? -:1 e2:1! e2:1?" },
    // When they start again, they dance on, and the choir climbs with them instead of falling.
    b2: { bars: 8,
      ch: "bb4:3 d5:3 | c5:3 e5:3 | d5:2 e5:1 f5:3! | e5:6 | f5:3! d5:3 | c5:3 f5:3 | d5:2 e5:1 f5:3! | e5:3 c#5:2 -:1",
      low: "bb3+f4:6 | c4+g4:6 | d4+g4:6 | c4+g4:6 | d4+bb4:6 | c4+f4:6 | bb3+d4:6 | d4+e4:3 c#4+e4:2 -:1",
      hc: "d5:1! f5:1? -:1 f5:1 bb5:1? -:1 | c5:1! e5:1? -:1 e5:1 a5:1? -:1 | b4:1! d5:1? -:1 d5:1 g5:1? -:1 | c5:1! e5:1? g5:1? a5:1 g5:1? e5:1? | d5:1! f5:1? -:1 f5:1 bb5:1? -:1 | c5:1! f5:1? -:1 a5:1 g5:1? f5:1? | g5:1! d5:1? -:1 bb5:1 a5:1? g5:1? | a5:3/2! g5:1/2? e5:1 c#5:3",
      bo: "-:2 bb4:1? -:2 d5:1? | -:2 a4:1? -:2 c5:1? | -:2 g4:1? -:2 b4:1? | -:6 | -:2 bb4:1? -:2 d5:1? | -:2 a4:1? -:3 | -:2 bb4:1? -:3 | -:3 a4:1 a4:1? -:1",
      b: "bb2:2! f2:1? bb2:2 d3:1? | a2:2! e2:1? c3:2 a2:1? | b2:2! g2:1? g2:2 b2:1? | c3:2! g2:1? c3:3 | bb2:2! f2:1? bb2:2 d3:1? | a2:2! f2:1? a2:2 c3:1? | g2:2! d2:1? g2:2 bb2:1? | a2:2! e2:1? a2:1 -:2",
      d: "c2:2! d2:1?? d2:2? a2:1?? | d2:2! d2:1?? d2:1? f2:1?? d2:1?? | c2:2! d2:1?? d2:2? a2:1?? | d2:2! d2:1?? d2:1? f2:1?? d2:1?? | c2:2! d2:1?? d2:2? a2:1?? | d2:2! d2:1?? d2:1? f2:1?? d2:1?? | c2:2! d2:1?? d2:2? a2:1?? | d2:2! d2:1?? d2:1? -:2" },
    // One of them tries a step of his own (three against two) and loses something.
    c: { bars: 8,
      gurdy: "d3+a3:42? | -:6",
      bo: "d5:2! a4:2? d5:2 | b4:1! d5:1? b4:1 g4:3 | d5:2! a4:2? f5:2 | e5:1! d5:1? b4:1 g4:1 -:2 | d5:2! f5:2? a5:2 | g5:1! f5:1? d5:1 b4:1 g4:1? d4:1? | e5:2! c#5:2? a4:2 | -:6",
      org: "f4+a4:6? | g4+b4:6? | f4+a4:6? | g4+b4:6? | f4+a4:6? | g4+b4:6? | e4+g4:4? -:2 | -:6",
      b: "d2:6! | d2:3! g2:3? | d2:6! | d2:3! g2:3? | d2:6! | d2:3! g2:3? | a2:4! -:2 | -:6",
      d: "d2:2 e2:2? d2:2? | d2:2 -:1 d2:1?? -:2 | d2:2 e2:2? d2:2? | d2:2 -:1 d2:1?? f2:1? e2:1?? | d2:2 e2:2? d2:2? | d2:2 -:1 d2:1?? -:2 | d2:2 -:2 f2:1! e2:1? | f2:1? -:2 g2:3?" },
    // Or the little organ thinks about the tune, upside down.
    c2: { bars: 8,
      gurdy: "d3+a3:42? | -:6",
      pipe: "a4:1! f4:1 -:1 bb4:1 g4:1 -:1 | c5:1! a4:1 -:1 d5:3 | c5:3/2 bb4:1/2 a4:1 bb4:3/2 a4:1/2 g4:1 | a4:3 f4:2 -:1 | a4:1! f4:1 -:1 bb4:1 g4:1 -:1 | c5:1! a4:1 -:1 f5:3 | e5:3/2 d5:1/2 c#5:1 e5:3/2 c#5:1/2 a4:1 | d5:4 -:2",
      bo: "-:2 d5:1?? -:2 d5:1?? | -:2 d5:1?? -:3 | -:6 | -:3 d5:1? d5:1?? -:1 | -:2 d5:1?? -:2 d5:1?? | -:2 d5:1?? -:3 | -:6 | -:3 a4:1? a4:1?? -:1",
      b: "d2:3 g2:3? | f2:3 bb2:3? | g2:3 e2:3? | f2:3 d2:2? -:1 | d2:3 g2:3? | f2:3 d2:3? | a2:3 a2:3? | d2:4 -:2",
      d: "d2:3 d2:3?? | d2:3 a2:3?? | d2:3 d2:3?? | d2:3 a2:3?? | d2:3 d2:3?? | d2:3 a2:3?? | d2:3 d2:3?? | d2:3 e2:1? e2:1?? -:1" },
    // Home again, with all the curls on.
    a3: { bars: 8,
      hc: "d5:1! f5:1 -:1 e5:1! g5:1 -:1 | f5:1! a5:1 -:1 d5:1/4! c#5:11/4 | -:6 | -:6 | f5:1! a5:1 -:1 g5:1! bb5:1 -:1 | a5:1/2! g5:1/2? f5:1/2 e5:1/2? d5:1 f5:3! | g5:3/2! f5:1/2? e5:3/2! d5:1/2? c#5:2! | d5:3! -:3",
      bo: "-:2 a4:1? -:2 a4:1? | -:2 a4:1? -:3 | g5:1! f5:1? e5:1 f5:1! e5:1? d5:1 | c#5:1/2! d5:1/2? e5:1/2 f5:1/2? g5:1 a5:1! -:2 | -:2 c5:1? -:2 d5:1? | -:2 a4:1? -:3 | bb4:2? g4:2? e5:2? | f5:1! d5:1? a4:1 d5:3",
      ch: "a4:6? | d5:3? c#5:3? | d5:6? | e5:6? | c5:3? d5:3? | d5:6? | d5:4? c#5:2? | d5:4? -:2",
      org: "f4+a4:3 e4+g4:3 | d4+f4:3 e4+a4:3 | d4+g4:3 d4+f4:3 | c#4+g4:6 | c4+a4:3 bb3+g4:3 | a3+f4:3 bb3+f4:3 | d4+g4:4 c#4+g4:2 | d4+f4:4 -:2",
      b: "d2:2! a2:1? d2:2 a2:1?? | d2:2! d3:1? a2:2 e2:1? | bb2:2! g2:1? a2:2 f2:1? | e2:2! g2:1? a2:2 c#3:1? | f2:2! c3:1? bb2:2 d3:1? | a2:2! f2:1? d2:2 f2:1? | bb2:2! g2:2 a2:2 | d2:2! a2:1? d2:1 -:2",
      d: "d2:2! d2:1?? d2:2? a2:1?? | d2:2! d2:1?? d2:1? f2:1?? d2:1?? | d2:2! d2:1?? d2:2? a2:1?? | d2:2! d2:1?? d2:1? d2:1? d2:1 | d2:2! d2:1?? d2:2? a2:1?? | d2:2! d2:1?? d2:1? f2:1?? d2:1?? | d2:2! d2:2? d2:1 d2:1?? | c2:2! d2:1?? d2:1? -:2" },
    // Out of breath; and again.
    d: { bars: 4,
      gurdy: "d3+a3:24?",
      b: "d2:2! a2:1? d2:2 a2:1?? | d2:2! a2:1? d2:2 a2:1?? | d2:2! a2:1? d2:2 a2:1?? | a2:3! -:3",
      bo: "-:3 d5:1? f5:1? -:1 | -:6 | -:3 e5:1? g5:1? -:1 | -:6",
      d: "d2:2! d2:1?? d2:2? a2:1?? | d2:2! d2:1?? d2:1? f2:1?? d2:1?? | d2:2! d2:1?? d2:2? a2:1?? | d2:2! d2:1?? -:1 e2:1! e2:1?" },
    d2: { bars: 4,
      gurdy: "d3+a3:21? -:3",
      hc: "d5:1? a4:1?? f4:1?? a4:1? f4:1?? d4:1?? | bb4:1? g4:1?? d4:1?? g4:3? | c#5:1? a4:1?? g4:1?? a4:1? g4:1?? e4:1?? | a4:3? -:3",
      b: "d2:3! d2:3? | d2:3! d2:3? | d2:3! d2:3? | a2:3! -:3",
      d: "d2:3 a2:3?? | d2:3 a2:3?? | d2:3 a2:3?? | d2:4 e2:1! e2:1?" }
  },
  form: ["in", "a", "a2", "b", ["c", "c2"], "a3", "b2", ["d", "d2"]], from: 1
};
