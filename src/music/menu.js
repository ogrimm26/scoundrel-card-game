// The theme of the castle: a church organ somewhere behind a lit window, played for nobody. The tune is the game's motif at its plainest, and both of
// its endings: three pairs of thirds climb, twice (the second time the F is sharp, as when a run is won), and from the top it all tumbles
// home the way it does when one is lost, in twos across the three of the waltz. While the tune climbs, the bass goes down, and the other way about.
//
// in: the bellows are pumped up. a: the tune. b: a window opens; the pairs are turned over into sixths, for the small pipes, the harp and those who sing.
// c: the owl answers it. a2, a3: the tune again, in company. wind: the bellows run down, somebody pumps, and it starts from the front.
const RATCHET = "f2:1/4? f2:1/4?? f2:1/4? f2:1/4??";

// The harp's waltz: two inner parts of their own under the tune, and at the end the same steps in twos.
const waltz = (b) => `
  -:1 f4+a4:1 d4:1?      | -:1 e4+c5:1 g4:1?     | -:1 d4+bb4:1 f4:1?    | -:1 c#4+a4:1 g4:1?
  -:1 d4+a4:1 f4:1?      | -:1 e4+c5:1 g4:1?     | -:1 f#4+c5:1 a4:1?    | -:1 g4+bb4:1 d4:1?
  -:1 f4+bb4:1! d4:1     | -:1 f4+c5:1 a4:1?     | -:1 g4+${b}4:1 d4:1?  | -:1 a4+c5:1 f4:1?
  -:1 f4+a4:1 -:1        | e4+c5:1 -:1 d4+bb4:1? | -:1 c#4+a4:1? g4:1??  | -:1/2 d4:1/2? f4:1/2? a4:3/2??`;
const LOW = `
  d3:2! -:1       | c3:2 -:1        | bb2:2 -:1      | a2:2 g2:1?
  f2:2 -:1        | e2:2 -:1        | d2:2 -:1       | g2:2 a2:1?
  bb2:2! -:1      | a2:2 -:1        | g2:2 -:1       | f2:2 a2:1?
  d3:3/2 -:1/2 c3:1 | -:1 bb2:3/2 -:1/2 | a2:2 -:1   | d2:3`;
// The same, flowing.
const STREAM = `
  d3:1/2 a3:1/2? f4:1/2? a4:1/2 f4:1/2? a3:1/2?? | c3:1/2 g3:1/2? e4:1/2? c5:1/2 g4:1/2? e4:1/2??  | bb2:1/2 f3:1/2? d4:1/2? bb4:1/2 f4:1/2? d4:1/2?? | a2:1/2 e3:1/2? c#4:1/2? a4:1/2 g4:1/2? e4:1/2??
  f3:1/2 a3:1/2? d4:1/2? a4:1/2 f4:1/2? d4:1/2?? | e3:1/2 g3:1/2? e4:1/2? c5:1/2 g4:1/2? e4:1/2??  | d3:1/2 a3:1/2? f#4:1/2? c5:1/2 a4:1/2? f#4:1/2?? | g3:1/2 d4:1/2? g4:1/2? bb4:1/2 g4:1/2? d4:1/2??
  bb2:1/2! f3:1/2 d4:1/2? bb4:1/2! f4:1/2? d4:1/2? | a2:1/2 f3:1/2? c4:1/2? a4:1/2 f4:1/2? c4:1/2?? | g2:1/2 d3:1/2? b3:1/2? g4:1/2 d4:1/2? b3:1/2??  | f3:1/2 c4:1/2? f4:1/2? c5:1/2 a4:1/2? f4:1/2??
  d3:1/2 a3:1/2? f4+a4:1/2 -:1/2 c3:1/2 g3:1/2?  | e4+c5:1/2 -:1/2 bb2:1/2 f3:1/2? d4+bb4:1/2 -:1/2 | a2:1/2 e3:1/2? c#4+a4:1? g4:1?? | d3:1/2? a3:1/2? d4:1/2? f4:1/2? a4:1??`;

// The window: sixths that climb by steps, and thirds that come down again; then a wedge, the tune up by half steps and the bass down the stairs.
const SONG = `
  c5:1? a5:2      | d5:1? bb5:2    | e5:1 c6:1 d6:1!  | c6:5/2 -:1/2
  bb5:1 d6:2!     | a5:1 c6:2      | g5:1 bb5:1 a5:1  | e5:5/2? -:1/2
  c5:1? a5:2      | d5:1? bb5:2    | d5:1 b5:2        | e5:1 c6:2
  f5:1 d6:2!      | c6:1 bb5:1 g5:1 | a5:3?           | -:3`;
const OPEN = `
  f3:1/2 c4:1/2? f4:1/2? a4:1/2 f4:1/2? c4:1/2?? | d3:1/2 bb3:1/2? d4:1/2? f4:1/2 bb4:1/2? f4:1/2?? | e3:1/2 c4:1/2? e4:1/2? g4:1/2 c5:1/2? g4:1/2??  | f3:1/2 c4:1/2? f4:1/2? a4:1/2 c5:1/2? a4:1/2??
  g3:1/2 d4:1/2? g4:1/2? bb4:1/2 g4:1/2? d4:1/2?? | a3:1/2 c4:1/2? f4:1/2? a4:1/2 f4:1/2? c4:1/2?? | bb3:1/2 d4:1/2? g4:1/2? bb4:1/2 g4:1/2? d4:1/2?? | a3:1/2 e4:1/2? g4:1/2? c#5:1/2? g4:1/2?? e4:1/2??
  f3:1/2 c4:1/2? f4:1/2? a4:1/2 f4:1/2? c4:1/2?? | e3:1/2 bb3:1/2? d4:1/2? g4:1/2 d4:1/2? bb3:1/2?? | d3:1/2 b3:1/2? d4:1/2? g4:1/2 b4:1/2? g4:1/2??  | c3:1/2 g3:1/2? e4:1/2? g4:1/2 c5:1/2? g4:1/2??
  bb2:1/2! f3:1/2 d4:1/2? f4:1/2 bb4:1/2 f4:1/2? | g3:1/2 d4:1/2? g4:1/2? bb4:1/2 g4:1/2? d4:1/2?? | a2:1/2 e3:1/2? a3:1/2? d4:1/2? e4:1/2? a4:1/2??   | a2:1/2? e3:1/2? a3:1/2? c#4:1/2? e4:1/2 g4:1/2`;
const DOWN = `
  f2:2 -:1  | d2:2 -:1  | e2:2 -:1 | f2:2 -:1
  g2:2 -:1  | a2:2 -:1  | bb2:2 -:1 | a2:2 e2:1?
  f2:2 -:1  | e2:2 -:1  | d2:2 -:1 | c2:2 -:1
  bb2:2! a2:1? | g2:2 -:1 | a2:3 | a2:2? -:1`;
const OOH = `
  c4+f4+a4:3? | d4+f4+bb4:3? | c4+e4+g4:3 | c4+f4+bb4:1 c4+f4+a4:2?
  d4+g4+bb4:3 | c4+f4+a4:3 | bb3+d4+g4:2 bb3+d4+f4:1? | a3+c#4+e4:3?
  c4+f4+a4:3? | bb3+d4+g4:3? | b3+d4+g4:3 | c4+e4+g4:3
  bb3+d4+f4:2 a3+d4+f4:1? | d4+g4+bb4:3 | a3+d4+a4:3? | a3+c#4+g4:2? -:1`;

export default {
  name: "menu", bpm: 88, beats: 3, gain: 0.52,
  voices: {
    lead: { play: "pipes", gain: 0.8, x: 0.08, wet: 0.5 },
    glint: { play: "box", gain: 0.42, x: -0.45, wet: 0.6 },
    song: { play: "organ", gain: 0.96, x: 0.25, wet: 0.5 },
    harp: { play: "harp", gain: 0.92, x: -0.22, wet: 0.3 },
    bass: { play: "bass", gain: 0.6, wet: 0.15 },
    ooh: { play: "choir", gain: 0.25, x: -0.05, wet: 0.5 },
    viol: { play: "viols", gain: 0.36, x: -0.3, wet: 0.35 },
    bell: { play: "bell", gain: 0.42, x: 0.35, wet: 0.6 },
    key: { play: "drums", gain: 0.75, x: 0.12, wet: 0.3 }
  },
  parts: {
    in: { bars: 2,
      key: `${RATCHET} -:1/2 ${RATCHET} -:1/2 | -:3`,
      harp: "-:3 | d3:1/2 a3:1/2? d4:1/2 f4:1/2? a4:1?",
      bass: "-:3 | d2:3?" },
    // Alone with the harp; they join in softly for the top of it, and leave it to tumble home by itself.
    a: { bars: 16,
      lead: `
        d5:2 f5:1  | e5:2 g5:1               | f5:2 a5:1!    | e5:3
        d5:2 f5:1  | e5:3/2 f5:1/2? g5:1     | f#5:2! a5:1   | bb5:3
        d6:2! bb5:1 | c6:3/2 bb5:1/2? a5:1   | g5:2 bb5:1    | a5:3
        a5:1 f5:1? g5:1 | e5:1? f5:1 d5:1?   | e5:2 c#5:1?   | d5:3`,
      glint: `
        -:3 | -:3 | -:3 | -:1 a5:1/2? c#6:1/2? e6:1??
        -:3 | -:3 | -:3 | -:1 g5:1/2? bb5:1/2? d6:1??
        -:3 | -:3 | -:3 | -:1 c6:1/2? a5:1/2? f5:1??
        -:3 | -:3 | -:3 | -:1 a5:1/2? d6:1/2? f6:1??`,
      harp: waltz("bb"), bass: LOW,
      ooh: `
        -:12 | -:12
        d4+f4+bb4:3? | c4+f4+a4:3? | d4+g4+bb4:3? | c4+f4+a4:5/2? -:1/2
        -:12` },
    b: { bars: 16, song: SONG, harp: OPEN, bass: DOWN, ooh: OOH,
      glint: `
        -:3 | -:3 | -:3 | -:1 f5:1/2? a5:1/2? c6:1??
        -:3 | -:3 | -:3 | -:1 c#6:1/2? a5:1/2? g5:1??
        -:1 f5:1/2 a5:1/2? c6:1? | -:1 g5:1/2 bb5:1/2? d6:1? | -:1 g5:1/2 b5:1/2? d6:1? | -:1 g5:1/2 c6:1/2? e6:1?
        -:1 bb5:1/2 d6:1/2? f6:1? | -:3 | -:1 d6:1/2? a5:1/2? e5:1?? | -:3` },
    // As b, but the great organ has the song and the small pipes lean against it from below.
    b2: { bars: 16, lead: SONG, harp: OPEN, bass: DOWN, ooh: OOH,
      song: `
        f4:3?        | f4:2? g4:1?      | g4:2 bb4:1     | bb4:1? a4:3/2? -:1/2
        d5:3?        | c5:3?            | bb4:2? d5:1?   | c#5:5/2? -:1/2
        f4:3?        | g4:3?            | g4:2 b4:1      | c5:2 g4:1?
        bb4:2 a4:1?  | g4:2 bb4:1?      | d5:3?          | c#5:2? -:1` },
    // One bar of the tune, one bar of owl. G major hangs over the wall like the moon.
    c: { bars: 8,
      lead: "d5:1? f5:2 | -:3 | e5:1? g5:2 | -:3 | f5:1? a5:2 | -:3 | g5:1? e5:2 | -:3",
      song: "-:3 | -:1 a4:1/2? a4:1? -:1/2 | -:3 | -:1 b4:1/2? b4:1? -:1/2 | -:3 | -:1 d5:1/2? bb4:1? -:1/2 | -:3 | -:1 a4:3/2?? -:1/2",
      harp: `
        d3:1/2 a3:1/2? c4:2? | -:3 | d3:1/2 b3:1/2? g4:2? | -:3
        bb2:1/2 f3:1/2? d4:2? | g3:1/2? d4:1/2? g4:2?? | a2:1/2 e3:1/2? d4:2? | -:1 c#4:1/2? e4:1/2? g4:1?`,
      bass: "d2:3? | -:3 | d2:3? | -:3 | bb2:3? | g2:3? | a2:3? | -:3",
      bell: "d3:3 | -:15 | a2:6?" },
    // In company: a viol comes down in thirds where the tune goes up, and in the third line the B is natural for once.
    a2: { bars: 16,
      lead: `
        d5:2 f5:1        | e5:2 g5:1               | f5:3/2 g5:1/2? a5:1! | f5:1/8? e5:23/8
        d5:2 f5:1        | e5:3/2 f5:1/2? g5:1     | f#5:3/2! g5:1/2? a5:1 | bb5:2 c6:1?
        d6:2! bb5:1      | c6:3/2 bb5:1/2? a5:1    | g5:2 b5:1!    | a5:3
        a5:1 f5:1? g5:1  | e5:1? f5:1 d5:1?        | e5:1 f5:1? c#5:1? | d5:3`,
      harp: STREAM,
      bass: `
        d3:2! -:1  | c3:2 -:1   | bb2:2 -:1  | a2:2 g2:1?
        f2:2 -:1   | e2:2 -:1   | d2:2 -:1   | g2:2 a2:1?
        bb2:2! -:1 | a2:2 -:1   | g2:2 -:1   | f2:2 a2:1?
        d3:3/2 -:1/2 c3:1 | -:1 bb2:3/2 -:1/2 | a2:2 -:1 | d2:3`,
      viol: `
        f4:3?  | g4:2? e4:1?    | d4:2? f4:1? | e4:2? c#4:1?
        a4:3?  | g4:2? c5:1?    | c5:2 a4:1?  | bb4:2 g4:1?
        f4:3   | f4:2 c4:1?     | d4:2 g4:1?  | a4:2? f4:1?
        -:12`,
      song: `
        -:9 | -:3/2 a4:1/2? c#5:1?
        -:9 | -:3
        -:9 | -:3/2 c5:1/2? f5:1?
        -:9 | -:3/2 a4:1/2? d5:1?`,
      ooh: `
        -:12 | -:12
        d4+f4+bb4:3? | c4+f4+a4:3? | b3+d4+g4:3? | c4+f4+a4:5/2? -:1/2
        -:12` },
    // The small pipes have it, and a music box runs rings round them until the top is in sight.
    a3: { bars: 16,
      song: `
        d5:2 f5:1  | e5:2 g5:1               | f5:2 a5:1!    | e5:5/2 -:1/2
        d5:2 f5:1  | e5:3/2 f5:1/2? g5:1     | f#5:2! a5:1   | bb5:5/2 -:1/2
        f5:3?      | f5:2? e5:1?             | d5:3?         | c5:3/2? c5:1/2? f5:1?
        -:9 | -:3/2 a4:1/2? d5:1?`,
      glint: `
        -:1/2 a5:1/2 d6:1/2 a5:1/2? f5:1/2 a5:1/2? | -:1/2 g5:1/2 c6:1/2 g5:1/2? e5:1/2 g5:1/2?   | -:1/2 bb5:1/2 d6:1/2 bb5:1/2? f5:1/2 bb5:1/2? | -:1/2 a5:1/2 c#6:1/2 a5:1/2? g5:1/2 a5:1/2?
        -:1/2 a5:1/2 d6:1/2 a5:1/2? f5:1/2 a5:1/2? | -:1/2 g5:1/2 c6:1/2 g5:1/2? e5:1/2 g5:1/2?   | -:1/2 a5:1/2 d6:1/2 a5:1/2? c6:1/2 a5:1/2?    | -:1/2 g5:1/2 d6:1/2 bb5:1/2? g5:1/2? d5:1/2??
        -:12 | -:12`,
      lead: `
        -:12 | -:9 | -:2 c6:1?
        d6:2! bb5:1      | c6:3/2 bb5:1/2? a5:1    | g5:2 b5:1!    | a5:3
        a5:1 f5:1? g5:1  | e5:1? f5:1 d5:1?        | e5:2 c#5:1?   | d5:3`,
      harp: waltz("b"), bass: LOW,
      ooh: `
        d4+f4:3? | c4+e4:3? | bb3+d4:3? | a3+c#4:5/2? -:1/2
        a3+d4:3? | g3+c4:3? | a3+c4:3? | bb3+d4:2? -:1
        d4+f4+bb4:3? | c4+f4+a4:3? | b3+d4+g4:3? | c4+f4+a4:5/2? -:1/2
        -:12` },
    // It runs down, each note later than the last, stops before the end, and is pumped up again.
    wind: { bars: 4,
      lead: "d5:1 f5:1 e5:9/8 g5:5/4? f5:3/2? a5:15/8? e5:17/4??",
      harp: "d3+a3:1? f4:1?? c3+g3:9/8? e4:5/4?? bb2+f3:3/2? d4:15/8?? a2+e3:17/4??",
      key: `-:3 | -:3 | -:3 | -:1/2 ${RATCHET} -:1/2 ${RATCHET}` }
  },
  form: ["in", "a", "b", "c", ["a2", "a3"], ["b", "b2"], "wind"], from: 1
};
