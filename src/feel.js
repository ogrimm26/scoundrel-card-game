// How every moment feels in the hand. Pure data and arithmetic, so the tests can check it all; haptics.js runs the motor.
//
// A move is a list of beats, { at, p }: when it starts, in ms from the tap, and a pattern of ms on, off, on, ... The
// beats sit on the same frames as the picture (fight.js) and the sounds (fx.js), and say the same thing: a blade is a
// quick knock, a heavy blow a long one, bones a rattle, the tyrant's wind-up a rumble that grows. The next move's
// pattern replaces whatever is left, so none of it ever holds up a tap.

// Many Android phones have a small spinning motor that needs about 25 ms to be felt at all. A knock that stands alone is
// at least FELT; only a rattle or a rumble, which keeps the motor turning, may have shorter ones in it.
export const FELT = 30;
const LEAD_MS = 15;      // the motor starts this much before the picture, to be up to speed on the frame
const GAP_MS = 25;       // two beats closer than this are felt as one

export const PATTERNS = {
  press: [25],                                                        // a button goes down
  on: [30, 40, 45], off: [30],                                        // a switch
  contact: [30],                                                      // the finger lands on a fight
  gate: [20, 16, 20, 16, 22, 14, 22, 14, 24, 12, 24, 41, 85],         // the chain hauls it up, and it knocks home
  windup: [14, 28, 16, 26, 20, 22, 24, 18, 28],                       // the tyrant's sword goes up
  armed: [40, 14, 36, 16, 32, 18, 28, 22, 22, 26, 16],                // a skull wakes: a growl that dies away
  bones: [30, 22, 24, 26, 18],
  heap: [36, 20, 30, 22, 26, 26, 20],                                 // the bones of the big ones
  ring: [22, 20, 18, 24, 14],                                         // your weapon took the whole blow, and hums
  gulp: [22, 26, 26, 22, 30],
  fizzle: [30, 45, 20],
  drop: [45],                                                         // the old weapon hits the floor
  sheathe: [30, 40, 22], draw: [22, 30, 45],
  flee: [45, 42, 36, 48, 28],                                         // three steps, running off
  heartbeat: [30, 90, 42]                                             // after a blow that leaves you nearly dead
};
// Your own strikes, and a new weapon landing in your hand: by weapon.
export const STRIKES = { fist: [48], dagger: [30], sword: [30, 24, 38], spear: [42, 22, 28], greatsword: [85] };
export const EQUIPS = { dagger: [30], sword: [42], spear: [30, 28, 34], greatsword: [80] };
// The notes of the two songs that end a run, on their own times (SONG_BEATS in sounds/world.js).
const WIN = [[0, [30]], [286, [44]], [572, [48]], [858, [36, 40, 60]], [1430, [40]], [1716, [40]], [2002, [90, 14, 26, 16, 30, 14, 36, 14, 30, 18, 24, 22, 20, 28, 14]]];
const LOSE = [[0, [64]], [340, [56]], [740, [48]], [1220, [44]], [2100, [90, 16, 34, 18, 28, 22, 24, 26, 20, 32, 14]]];

// A blow against you is as long as the damage is high, and its weapon is in what follows: a dagger or a sword is one
// clean knock, a soldier's sword jars, a spear shudders, the tyrant's sword shakes the ground.
const AFTER = { soldier: [28, 20], spear: [22, 26, 24, 18], greatsword: [30, 34, 26, 26, 24, 18] };
export function blow(amount, kind) {
  const damage = Math.max(1, Math.min(10, Math.round(Number(amount) || 1)));
  return [kind === "greatsword" ? 150 : 30 + (damage - 1) * 8, ...(AFTER[kind] ?? [])];
}
const riffle = (n) => Array.from({ length: n * 2 - 1 }, (_, i) => (i % 2 ? 24 : i === n * 2 - 2 ? 26 : 20));   // cards dealt

export const lengthOf = (p) => p.reduce((a, b) => a + b, 0);
const endOf = (beats) => Math.max(0, ...beats.map((b) => b.at + lengthOf(b.p)));

// effects: what fx-plan.js says of the move. t: the times fx.js gives the picture, and the weapons:
//   impact, blow, land   when the skeleton's blow, yours, and its bones land
//   endAt                when a won or lost run's end screen comes
//   hearts, equipped     when the potion's hearts and the new weapon arrive
//   foe, mine, taken     whose blow it is, what you strike with, and the new weapon, each by kind
//   low                  whether the move leaves you nearly dead
export function moveBeats(effects, t) {
  const beats = [], put = (at, p) => { beats.push({ at: at > LEAD_MS ? at - LEAD_MS : 0, p: [...p] }); };
  const has = (type) => effects.find((e) => e.type === type);
  const hit = has("hit"), defeat = has("defeat"), deal = has("deal"), lost = has("lose");
  if (hit) {
    if (t.foe === "greatsword" && t.impact >= 200) put(0, PATTERNS.windup);
    else put(0, PATTERNS.contact);
    put(t.impact, blow(lost ? 10 : hit.amount, t.foe));
  }
  if (defeat) {
    put(t.blow, [...(STRIKES[t.mine] ?? STRIKES.fist), ...(has("block") ? [28, ...PATTERNS.ring] : [])]);
    put(t.land, defeat.rank >= 10 ? PATTERNS.heap : PATTERNS.bones);
  }
  const heal = has("heal"), equip = has("equip");
  if (heal) { put(0, PATTERNS.gulp); put(t.hearts + 40, [30, 80, 30 + 3 * Math.min(10, heal.amount)]); }
  if (has("fizzle")) put(0, PATTERNS.fizzle);
  if (equip) { put(0, equip.replaced ? PATTERNS.drop : PATTERNS.contact); put(t.equipped, EQUIPS[t.taken] ?? []); }
  if (has("flee")) put(0, PATTERNS.flee);
  // New cards are only felt when a whole room comes.
  if (deal && (deal.fresh || has("flee") || has("roomClear"))) put(beats.length ? endOf(beats) + 75 : 0, riffle(deal.ids.length));
  if (hit && t.low && !lost) put(endOf(beats) + 165, PATTERNS.heartbeat);
  if (has("win")) WIN.forEach(([at, p]) => put(t.endAt + at, p));
  if (lost) LOSE.forEach(([at, p]) => put(t.endAt + at, p));
  return beats;
}

// One pattern out of all the beats. Each lands on its time: whatever still runs then is cut short for it.
export function compose(beats) {
  const line = [];         // [start, end]
  for (const { at, p } of [...beats].sort((a, b) => a.at - b.at)) {
    while (line.length && line.at(-1)[0] >= at - GAP_MS) line.pop();
    if (line.length) line.at(-1)[1] = Math.min(line.at(-1)[1], at - GAP_MS);
    let from = at;
    p.forEach((ms, i) => { if (i % 2 === 0) line.push([from, from + ms]); from += ms; });
  }
  const pattern = [];
  let end = 0;
  for (const [from, to] of line.filter(([from, to]) => to - from >= 12)) {
    if (pattern.length || from > 0) { if (!pattern.length) pattern.push(0); pattern.push(from - end); }
    pattern.push(to - from);
    end = to;
  }
  return pattern;
}

// A tap brings what is still to come forward, as it does the sounds: what is being felt runs out, then the rest
// follows, close together. Null when nothing is left to bring.
export function hurried(beats, elapsed) {
  const later = beats.filter((b) => b.at > elapsed).sort((a, b) => a.at - b.at);
  if (!later.length) return null;
  const list = [];
  const current = beats.filter((b) => b.at <= elapsed).sort((a, b) => a.at - b.at).at(-1);
  let left = current ? current.at + current.p[0] - elapsed : 0;
  if (left >= 12) list.push({ at: 0, p: [Math.round(left)] }); else left = 0;
  let at = left ? Math.round(left) + 35 : 0;
  for (const { p } of later) { list.push({ at, p }); at += lengthOf(p) + 35; }
  return list;
}
