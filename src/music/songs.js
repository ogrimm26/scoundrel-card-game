// The soundtrack: the theme of the castle, for the opening screen and the end screens, and the dungeon's tracks (music.js draws them).
//
// All of it hangs on one motif: the scoundrel crouches (a third down), pounces (a sixth up, onto the beat, and stays there), and slinks off down the
// scale. It ends on E, which is a question; a step lower it ends on D, and that is the answer. Dm A7, A7 Dm: every theme starts with that pair, and
// goes on in a way of its own. In a mirror it rises a third, drops a sixth and climbs. Won and lost runs and cleared rooms quote it (sounds/world.js).
// The first voice written in a part has the tune.
import menu from "./menu.js";
import lantern from "./lantern.js";
import ribs from "./ribs.js";
import candle from "./candle.js";

export const MOTIF = "f5:1/2 d5:1/2 bb5:3/2! a5:1/2 f5:1 e5:2", ANSWER = "e5:1/2 c#5:1/2 a5:3/2! g5:1/2 e5:1 d5:2";
export const SONGS = { menu, lantern, ribs, candle };
