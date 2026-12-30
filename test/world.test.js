import test from "node:test";
import assert from "node:assert/strict";
import { SOUND_NAMES, cuesOf, renderSound, soundInfo } from "../src/sound-synth.js";
import { SONG_BEATS, motif } from "../src/sounds/world.js";
import { PLACES, DEPTHS, nextStir } from "../src/sounds/air.js";
import { SCENES } from "../src/scene.js";

const LOOPS = SOUND_NAMES.filter((name) => soundInfo(name).loop);
const rms = (a) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);

test("every scene and the opening screen has its own air, and the one below it is made ahead", () => {
  assert.deepEqual(Object.keys(PLACES), ["title", ...SCENES.map((s) => s.slug)]);
  assert.deepEqual(Object.values(PLACES).map((p) => p.loop).sort(), [...LOOPS].sort());
  SCENES.slice(1).forEach(({ slug }, i) => assert.equal(PLACES[SCENES[i].slug].next, slug));
  for (const [name, { stirs, every }] of Object.entries(PLACES)) {
    for (const [sound] of stirs) assert.ok(SOUND_NAMES.includes(sound), `${name}: ${sound}`);
    assert.ok(every[0] >= 6 && every[1] <= 20, name);
  }
  assert.equal(DEPTHS.length, SCENES.length - 1);
  assert.ok(DEPTHS.every((rate, i) => !i || rate < DEPTHS[i - 1]), "the bell is lower the deeper you are");
});

test("a background goes round without a seam, equally loud everywhere, and nothing in it stands out", () => {
  for (const name of LOOPS) {
    const a = renderSound(name, 24000), whole = rms(a), step = Math.max(...a.slice(1, 4000).map((v, i) => Math.abs(v - a[i])));
    assert.ok(Math.abs(a[0] - a.at(-1)) <= step * 1.5, `${name} jumps at the seam`);
    const parts = Array.from({ length: Math.floor(a.length / 6000) }, (_, i) => rms(a.subarray(i * 6000, i * 6000 + 6000)) / whole);   // a quarter of a second each
    assert.ok(Math.max(...parts) < 1.5 && Math.min(...parts) > 0.6, `${name}: ${parts.map((v) => v.toFixed(2))}`);
    assert.ok(a.every((v) => Math.abs(v) < whole * 3.2), `${name} has something in it that would be known when it comes round`);
    const speeds = soundInfo(name).layers.map((l) => l.rate ?? 1);
    assert.ok(speeds.length > 1 && speeds[0] !== speeds[1], name);
  }
});

test("nothing stirs twice in a row", () => {
  for (const place of Object.keys(PLACES)) {
    let was = null;
    for (let i = 0; i < 60; i++) { const now = nextStir(place, was); assert.notEqual(now, was); was = now; }
  }
});

test("each cleared room limps and pounces like the music, in D minor, and they climb", () => {
  const all = Array.from({ length: 14 }, (_, i) => motif(i + 1)), notes = all.map((m) => m.map(([n]) => n));
  const key = [0, 2, 4, 5, 7, 9, 10];
  notes.forEach((m, i) => {
    assert.ok(m.every((n) => key.includes((((n + 9) % 12) + 12) % 12)), `${i + 1}: ${m}`);
    assert.equal(m.length, i % 2 ? 5 : 3);
    assert.ok([3, 4].includes(m[0] - m[1]) && [8, 9].includes(m[2] - m[1]), `${i + 1} does not crouch and jump a sixth: ${m}`);
    if (m.length > 3) assert.ok(m[4] === m[0] && [1, 2].includes(m[4] - m[3]), `${i + 1} does not step up to land where it began: ${m}`);
    const gaps = all[i].slice(1).map(([, ms], k) => ms - all[i][k][1]);
    assert.ok(gaps.every((ms, k) => ms === gaps[0] / (k % 2 ? 2 : 1)), `${i + 1} does not limp: ${gaps}`);
    if (i) { assert.notDeepEqual(m, notes[i - 1]); assert.ok(m[1] >= notes[i - 1][1]); }
  });
  assert.ok(notes[13][1] >= notes[0][1] + 12);
  const cues = cuesOf([{ type: "roomClear" }], { blow: 100, game: { roomsCleared: 2 } });
  assert.deepEqual(cues.map((c) => c.name), Array(5).fill("room"));
  assert.ok(cues.every((c, i) => c.lead && c.gain <= 1 && (!i || c.at - cues[i - 1].at > 25)), "a tap drops what is left of it");
});

test("the songs have a stroke on every beat that is felt", () => {
  for (const [name, beats] of Object.entries(SONG_BEATS)) {
    const a = renderSound(name), at = (ms) => a.subarray(Math.max(0, ms * 32), Math.max(0, ms * 32) + 32 * 30);
    for (const ms of beats.slice(1)) assert.ok(rms(at(ms)) > rms(at(ms - 40)) * 1.03, `${name} at ${ms}: ${rms(at(ms - 40)).toFixed(3)} ${rms(at(ms)).toFixed(3)}`);
  }
});
