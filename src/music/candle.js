// Candle: alone, deep down, by the light of one candle. The motif held as long as a breath lasts, on an ocarina, over a harp that rocks: four notes up and
// one back. Asked and answered, it sinks: every call starts lower than the last, F, E, D, B flat, and it stays open on C sharp.
//
// a: the tune. b: the flame stands up straight: the viols turn the motif over, and call by call it climbs instead. a2: the tune again, with somebody humming
// far away, and home. c: a bell, and the two notes that are left.
const CALL = "f5:3/2 d5:1/2? bb5:3/2! e5:1/2? | f5:3 -:1 | e5:3/2 c#5:1/2? a5:3/2! d5:1/2? | e5:3 -:1 | d5:3/2 bb4:1/2? g5:3/2! c5:1/2? | d5:3 -:1";
const rock = (list) => list.split(" ").map((c) => { const [a, b, d, e] = c.split("+"); return `${a}:1/2! ${b}:1/2? ${d}:1/2? ${e}:3/2 ${d}:1??`; }).join(" | ");
const CRADLE = "d3+a3+d4+f4 d3+a3+d4+f4 a2+e3+g3+c#4 c#3+g3+a3+e4 g2+d3+bb3+d4 bb2+f3+bb3+d4";

export default {
  name: "candle", bpm: 72, beats: 4, gain: 0.6,
  voices: {
    lead: { play: "ocarina", gain: 0.95, x: 0.1, wet: 0.5 },
    viol: { play: "viols", gain: 0.85, x: -0.15, wet: 0.45 },
    harp: { play: "harp", gain: 0.5, x: -0.2, wet: 0.35 },
    far: { play: "choir", gain: 0.18, x: 0.1, wet: 0.7 },
    drop: { play: "box", gain: 0.65, x: 0.4, wet: 0.7 },                 // drops of light
    bell: { play: "bell", gain: 0.4, x: 0.3, wet: 0.6 }
  },
  parts: {
    in: { bars: 1, harp: rock("d3+a3+d4+f4") },
    a: { bars: 8, lead: `${CALL} | bb4:3/2 g4:1/2? e5:3/2! d5:1/2? | c#5:3? -:1`, harp: rock(`${CRADLE} g2+e3+bb3+d4 a2+e3+g3+c#4`) },
    b: { bars: 8,
      viol: `
        f4:3/2 a4:1/2? c4:3/2! g4:1/2? | f4:3 -:1 | e4:3/2 g4:1/2? bb3:3/2! f4:1/2? | e4:3 -:1
        g4:3/2 bb4:1/2? d4:3/2! a4:1/2? | g4:3 -:1 | a4:3/2 c#5:1/2? e4:3/2! bb4:1/2? | a4:3 -:1`,
      harp: rock("f2+c3+f3+a3 a2+f3+a3+c4 c3+g3+bb3+e4 c3+g3+c4+e4 g2+d3+g3+bb3 bb2+g3+bb3+d4 c#3+g3+a3+e4 a2+e3+g3+c#4"),
      drop: "-:4 | -:2 a5:1/2? f5:3/2?? | -:4 | -:2 g5:1/2? e5:3/2?? | -:16" },
    a2: { bars: 8, lead: `${CALL} | e5:3/2 c#5:1/2? a5:3/2! c#5:1/2? | d5:4`, harp: rock(`${CRADLE} a2+e3+g3+c#4 d3+a3+d4+f4`),
      far: "f3+d4:4? | f3+d4:4? | e3+c#4:4? | g3+c#4:4? | g3+d4:4? | f3+d4:4? | e3+c#4:4? | f3+d4:4?" },
    c: { bars: 4, drop: "-:3/2 e5:1/2! f5:2 | -:4 | -:3/2 d5:1/2! e5:2 | -:3/2 d5:1/2 c#5:2?", harp: `${rock("d3+a3+d4+f4 d3+a3+d4+f4 a2+e3+a3+c#4")} | a2:1/2! e3:1/2? g3:1/2? c#4:3/2 e4:1?`, bell: "d3:4! | -:4 | -:8",
      far: "a3+d4:8? | a3+c#4:8?" }
  },
  form: ["in", "a", "b", "a2", "c"], from: 1
};
