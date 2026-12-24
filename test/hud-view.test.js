import test from "node:test";
import assert from "node:assert/strict";
import { dockMarks, countSteps } from "../src/hud-view.js";

const dock = { health: 14, reach: "<b>Any monster</b>", kill: "", line: "You hold the 7♦.", flee: false };

test("only what a move changed in the dock is marked", () => {
  assert.deepEqual(dockMarks(null, dock), {}, "nothing moves on the first render");
  assert.deepEqual(dockMarks(dock, { ...dock }), {});
  assert.deepEqual(dockMarks(dock, { ...dock, health: 9 }), { health: "down" });
  assert.deepEqual(dockMarks(dock, { ...dock, health: 20, line: "You drink." }), { health: "up", line: "said" });
  assert.deepEqual(dockMarks(dock, { ...dock, kill: "5♠", reach: "4" }), { reach: "changed", kill: "landed" });
  assert.deepEqual(dockMarks({ ...dock, kill: "5♠", flee: true }, dock), {}, "a kill that goes, or a door that shuts, is no event");
  assert.deepEqual(dockMarks(dock, { ...dock, flee: true }), { flee: "woke" });
});

test("a count ends on the exact figure, never passes it and never stands still", () => {
  for (const n of [0, 1, 2, 7, 20, 30, 44, 113, -1, -3, -94, -199]) {
    const steps = countSteps(n);
    assert.equal(steps.at(-1), n);
    assert.equal(new Set(steps).size, steps.length, String(n));
    assert.ok(steps.length <= 10 && steps.every((v) => Math.abs(v) <= Math.abs(n) && (v === 0 || Math.sign(v) === Math.sign(n))), String(n));
    assert.ok(!Object.is(steps[0], -0));
  }
});
