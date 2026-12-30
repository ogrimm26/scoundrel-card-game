// The theme of the castle: a waltz on a music box, somewhere behind a lit window. The motif at its plainest (songs.js): it goes in two while the waltz goes in
// three, so it seems to limp. Eight bars that anyone can hum: asked, answered, two jumps up the stairs, and down again. The first time they stop on
// the doorstep, on E, the second they go in.
//
// a, a2: the tune, alone with the harp and then in company. b: a fire is lit. The same pair in F, low and warm on the ocarina, and then for once no jumps,
// but a slow walk down and a creep back up. a3: the tune on the dulcimer. c: the mirror: the viols have it upside down, while the box answers with the two
// notes it lands on. b2, a4: once more with everybody, and the second jump goes all the way up to the high D. It ends where it began, so the box plays
// on without a stop.
import { octave } from "./notes.js";

const ASK = "f5:1 d5:1/2? bb5:1! e5:1/2? | f5:3 | e5:1 c#5:1/2? a5:1! d5:1/2? | e5:3 | f5:1 d5:1/2? bb5:3/2!";
const OPEN = `${ASK} | g5:1 e5:1/2? c6:3/2! | a5:1 f5:1/2? d5:3/2 | e5:3`;                 // onto the doorstep
const DOWN = "a5:1! g5:1/2? e5:1 c#5:1/2? | d5:3", HOME = `${ASK} | g5:1 e5:1/2? c6:3/2! | ${DOWN}`, TOP = `${ASK} | a5:1 f5:1/2? d6:3/2!! | ${DOWN}`;
const FIRE = "a4:1 f4:1/2? d5:1! g4:1/2? | a4:3 | g4:1 e4:1/2? c5:1! f4:1/2? | g4:3 | d5:2! c5:1? | bb4:2! a4:1? | g4:1 a4:1? bb4:1 | c#5:3!";

// The waltz: the harp has the second and third beat, and the first as well until the bass is there.
const pah = (list) => list.split(" ").map((c) => `${c}:1? ${c}:1??`);
const waltz = (low, high) => pah(high).map((two, i) => `${low ? `${low.split(" ")[i]}:1` : "-:1"} ${two}`).join(" | ");
const PAH = "d4+f4 d4+f4 c#4+g4 c#4+e4 d4+f4";
// The bass: a long note and a step on to the next, "d3/a2".
const walk = (list) => list.split(" ").map((bar) => { const [one, three] = bar.split("/"); return three ? `${one}:2! ${three}:1?` : `${one}:2! -:1`; }).join(" | ");
const UNDER = "d3 a2 a2 g2 bb2/d3", LAST = "c#3/a2 d3";
// By the fire it flows, a chord to each bar.
const flow = (list) => list.split(" ").map((c) => { const [a, b, d] = c.split("+"); return `${a}:1/2 ${b}:1/2? ${d}:1/2? ${b}:1/2?? ${d}:1/2? ${b}:1/2??`; }).join(" | ");
const EMBERS = flow("f3+a3+c4 f3+a3+c4 e3+g3+c4 e3+g3+c4 f3+bb3+d4 g3+bb3+d4 g3+bb3+d4 e3+a3+c#4");
const HEARTH = walk("f2/c3 a2/f2 c3/g2 e2/c3 bb2/f2 g2/d3 e2/g2 a2");
const held = (list) => list.split(" ").map((c) => `${c}:3?`).join(" | ");
const SAND = Array(7).fill("d2:1? a2:1?? a2:1??").join(" | ");

export default {
  name: "menu", bpm: 120, beats: 3, gain: 0.35,
  voices: {
    lead: { play: "box", gain: 1.1, x: 0.05, wet: 0.35 },
    dulcimer: { play: "dulcimer", gain: 1.05, x: 0.05, wet: 0.3 },
    song: { play: "ocarina", gain: 1.3, x: 0.1, wet: 0.4 },
    mirror: { play: "viols", gain: 1.1, x: -0.1, wet: 0.35 },
    glint: { play: "box", gain: 0.42, x: 0.4, wet: 0.6 },
    harp: { play: "harp", gain: 0.42, x: -0.3, wet: 0.3 },
    bass: { play: "bass", gain: 0.5, wet: 0.12 },
    pad: { play: "viols", gain: 0.2, x: -0.15, wet: 0.4 },
    ooh: { play: "choir", gain: 0.2, x: 0.2, wet: 0.5 },
    bell: { play: "bell", gain: 0.3, x: 0.35, wet: 0.6 },
    key: { play: "drums", gain: 0.55, x: 0.12, wet: 0.3 }
  },
  parts: {
    // The box is wound up, and off it goes.
    in: { bars: 2,
      harp: `-:3 | ${waltz("d3", "d4+f4")}`,
      key: "f2:1/4? f2:1/4?? f2:1/4? f2:1/4?? f2:1/4? f2:1/4?? -:3/2 | -:3" },
    a: { bars: 8, lead: OPEN, harp: waltz("d3 a2 a2 g2 bb2 e3 f2 a2", `${PAH} c4+e4 d4+f4 c#4+e4`) },
    a2: { bars: 8, lead: HOME, harp: waltz("", `${PAH} c4+e4 c#4+g4 d4+f4`), bass: walk(`${UNDER} e3/c3 ${LAST}`), pad: held("f3+d4 f3+d4 e3+c#4 g3+c#4 f3+bb3 g3+c4 e3+c#4 f3+d4") },
    b: { bars: 8, song: FIRE, harp: EMBERS, bass: HEARTH },
    a3: { bars: 8, dulcimer: HOME, harp: waltz("", `${PAH} c4+e4 c#4+g4 d4+f4`), bass: walk(`${UNDER} e3/c3 ${LAST}`), key: `${SAND} | d2:1? -:2` },
    c: { bars: 8,
      mirror: "d5:1 f5:1/2? a4:1! e5:1/2? | d5:3 | c#5:1 e5:1/2? g4:1! d5:1/2? | c#5:3 | d5:1 f5:1/2? bb4:3/2! | c5:1 e5:1/2? g4:3/2! | bb4:1 d5:1/2? g4:3/2 | c5:3",
      glint: "-:3 | -:1 e5:1/2? f5:3/2?? | -:3 | -:1 g5:1/2? e5:3/2?? | -:12",
      harp: waltz("", "d4+f4 a3+f4 c#4+e4 a3+e4 d4+f4 c4+e4 bb3+d4 bb3+e4"),
      bass: walk("d3 f2 a2 e2/g2 bb2 a2 g2 c3"),
      bell: "d3:3? | -:21" },
    b2: { bars: 8, song: FIRE, harp: EMBERS, bass: HEARTH, ooh: held("f3+a3 f3+c4 g3+c4 g3+c4 f3+bb3 g3+bb3 g3+bb3 e3+c#4"),
      glint: "-:3 | -:1 g5:1/2? a5:3/2?? | -:3 | -:1 f5:1/2? g5:3/2?? | -:12" },
    a4: { bars: 8, lead: TOP, song: octave(TOP, -1), harp: waltz("", `${PAH} c4+f4 c#4+g4 d4+f4`), bass: walk(`${UNDER} f2/a2 ${LAST}`), key: `${SAND} | d2:1? -:2` }
  },
  form: ["in", "a", "a2", "b", "a3", "c", "b2", "a4"], from: 1
};
