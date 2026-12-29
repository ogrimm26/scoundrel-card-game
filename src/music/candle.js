// Candle: alone, deep down, by the light of one candle. The motif held as long as a breath lasts, on an ocarina, over a harp that rocks: four notes up, and
// wait. Asked and answered, it sinks: the same call a third lower each time, and it stays open on C sharp.
//
// a: the tune. b: the flame stands up straight: the viols turn the motif over, and in F it climbs instead. a2: the tune again, with somebody humming far
// away, and home. c: a bell, and the two notes that are left.
const CALL = "bb5:5/2! a5:1/2 f5:1 | e5:3 e5:1/2? c#5:1/2 | a5:5/2! g5:1/2 e5:1 | d5:3 d5:1/2? bb4:1/2 | g5:5/2! f5:1/2 d5:1";
const rock = (list) => list.split(" ").map((c) => { const [a, b, d, e] = c.split("+"); return `${a}:1/2! ${b}:1/2? ${d}:1/2? ${e}:5/2`; }).join(" | ");
const CRADLE = "d3+f3+d4+f4 a2+e3+g3+c#4 c#3+g3+a3+e4 d3+a3+d4+f4 bb2+f3+bb3+d4 a2+f3+a3+c4";

export default {
  name: "candle", bpm: 72, beats: 4, gain: 0.36,
  voices: {
    lead: { play: "ocarina", gain: 0.95, x: 0.1, wet: 0.5 },
    viol: { play: "viols", gain: 0.85, x: -0.15, wet: 0.45 },
    harp: { play: "harp", gain: 0.5, x: -0.2, wet: 0.35 },
    far: { play: "choir", gain: 0.18, x: 0.1, wet: 0.7 },
    drop: { play: "box", gain: 0.65, x: 0.4, wet: 0.7 },                 // drops of light
    bell: { play: "bell", gain: 0.4, x: 0.3, wet: 0.6 }
  },
  parts: {
    in: { bars: 2, lead: "-:7 f5:1/2? d5:1/2", harp: rock("d3+a3+d4+f4 d3+a3+d4+f4") },
    a: { bars: 8, lead: `${CALL} | c5:3 c5:1/2? a4:1/2 | f5:5/2! e5:1/2 d5:1 | c#5:3? -:1`, harp: rock(`${CRADLE} d3+a3+d4+f4 a2+e3+g3+c#4`), viol: "-:31 f4:1/2? a4:1/2" },
    b: { bars: 8,
      viol: "c4:5/2! d4:1/2 f4:1 | g4:3 e4:1/2? g4:1/2 | bb3:5/2! c4:1/2 e4:1 | f4:3 f4:1/2? a4:1/2 | c4:5/2! d4:1/2 f4:1 | g4:3 g4:1/2? bb4:1/2 | d4:5/2! e4:1/2 g4:1 | a4:3 -:1",
      harp: rock("f2+c3+f3+a3 e3+g3+c4+e4 c3+e3+g3+bb3 f2+c3+f3+a3 a2+c3+f3+a3 c3+g3+c4+e4 bb2+d3+g3+bb3 a2+e3+g3+c#4"),
      drop: "-:4 | -:2 e5:1/2? g5:3/2?? | -:4 | -:2 a5:1/2? f5:3/2?? | -:16",
      lead: "-:31 f5:1/2? d5:1/2" },
    a2: { bars: 8, lead: `${CALL} | c5:3 e5:1/2? c#5:1/2 | a5:5/2! g5:1/2 e5:1/2 c#5:1/2 | d5:4`, harp: rock(`${CRADLE} e3+g3+a3+c#4 d3+a3+d4+f4`),
      far: "f3+d4:4? | g3+c#4:4? | e3+c#4:4? | f3+d4:4? | f3+d4:4? | f3+c4:3? e3+c#4:1? | e3+c#4:4? | f3+d4:4?" },
    c: { bars: 4, drop: "-:2 f5:1/2! e5:3/2 | -:4 | -:2 e5:1/2! d5:3/2 | -:4", harp: rock("d3+a3+d4+a4 d3+a3+d4+a4 bb2+f3+bb3+d4 a2+e3+g3+c#4"), bell: "d3:4! | -:4 | -:8",
      far: "a3+d4:8? | f3+d4:4? | g3+c#4:3? -:1", lead: "-:15 f5:1/2? d5:1/2" }
  },
  form: ["in", "a", "b", "a2", "c"], from: 1
};
