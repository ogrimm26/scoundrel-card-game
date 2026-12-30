// The soundtrack: the theme of the castle, for the opening screen and the end screens, and the dungeon's tracks (music.js draws them).
//
// All of it hangs on one motif, and it limps: long and short, long and short, and down. The scoundrel crouches (a third down), pounces (a sixth up, held
// and leaned on, and always half a beat before the bar expects it), drops a tritone and steps up to land on F. A step lower it lands on E, and that is a
// question; when it comes home it lands on D, by way of C sharp. Where the bar has three beats the motif goes in two against it, where it has four it goes
// three, three and two, and in a jig it is simply at home. In a mirror it rises a third, drops a sixth, and comes down to land. Won and lost runs and
// cleared rooms quote it (sounds/world.js). The first voice written in a part has the tune.
import menu from "./menu.js";
import lantern from "./lantern.js";
import ribs from "./ribs.js";
import candle from "./candle.js";

export const MOTIF = "f5:1 d5:1/2 bb5:1! e5:1/2 | f5:3", ANSWER = "e5:1 c#5:1/2 a5:1! d5:1/2 | e5:3";
export const SONGS = { menu, lantern, ribs, candle };
