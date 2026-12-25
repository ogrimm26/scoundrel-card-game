import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildOf, createMover } from "../src/update.js";

const page = (build) => `<!doctype html><html><head><link rel="modulepreload" href="./assets/other.js"><script type="module" crossorigin src="./assets/${build}.js"></script></head></html>`;
const MIN = 60_000;

// A tab that stays open. go() is the page loading again: it comes back as whatever the server then gives.
function setup({ live = "index-a", here = "index-a.js" } = {}) {
  const t = { live, here, now: 1e12, moved: 0, noted: 0, dealt: [], refuse: false, ask: async () => page(t.live), arrives: () => `${t.live}.js` };
  t.mover = () => createMover({ here: t.here, ask: () => t.ask(), now: () => t.now, go: () => { t.moved += 1; t.here = t.arrives(); },
    note: { read: () => t.noted, write: (at, deal) => { if (t.refuse) return false; t.noted = at; t.dealt.push(deal); return true; } } });
  t.look = async () => { const m = t.mover(); await m.look(); return m.move(); };
  return t;
}

test("a page knows its build by the name of its script, and other pages have none", () => {
  assert.equal(buildOf(page("index-Ab_1-2")), "index-Ab_1-2.js");
  assert.equal(buildOf('<script type="module" crossorigin="" src="./assets/index-x.js"></script>'), "index-x.js");
  assert.equal(buildOf(readFileSync(new URL("../index.html", import.meta.url), "utf8")), "main.js");
  for (const other of [undefined, "", "<html><body>Sign in to the hotel's network</body></html>", '<script src="./a.js"></script>']) assert.equal(buildOf(other), null);
});

test("a page moves to a newer build, once", async () => {
  const t = setup();
  await t.look();
  assert.equal(t.moved, 0);
  t.live = "index-b";
  await t.look(); await t.look();
  assert.equal(t.moved, 1);
  assert.equal(t.here, "index-b.js");
});

test("it stays put offline, on a stranger's page, or when it can't remember that it moved", async () => {
  const t = setup({ live: "index-b" });
  t.ask = async () => { throw new TypeError("offline"); };
  await t.look();
  t.ask = async () => "<html>Sign in</html>";
  await t.look();
  t.ask = async () => "";
  await t.look();
  t.ask = async () => page("index-b"); t.refuse = true;
  await t.look();
  const lost = setup({ live: "index-b" }); lost.here = null;
  await lost.look();
  assert.equal(t.moved + lost.moved, 0);
});

test("looking changes nothing by itself: the page says when to move, and a second tap meanwhile is not a new deal", async () => {
  const t = setup({ live: "index-b" }), m = t.mover();
  assert.equal(m.move(true), false, "nothing is known yet");
  await m.look();
  assert.deepEqual([t.moved, t.noted], [0, 0]);
  assert.equal(m.move(true), true);
  assert.equal(m.move(true), true);
  assert.deepEqual([t.moved, t.dealt], [1, [true]]);
});

test("no loop when the old page keeps coming back, and it is tried again later", async () => {
  const t = setup({ live: "index-b" });
  t.arrives = () => "index-a.js";
  for (let i = 0; i < 14; i++) { await t.look(); t.now += MIN; }
  assert.equal(t.moved, 1);
  t.now += 2 * MIN; t.arrives = () => "index-b.js";
  await t.look();
  assert.equal(t.moved, 2);
  assert.equal(t.here, "index-b.js");
});

test("only one question at a time", async () => {
  const t = setup({ live: "index-b" }), m = t.mover();
  let asked = 0, answer;
  t.ask = () => { asked += 1; return new Promise((ok) => { answer = ok; }); };
  const first = m.look(); m.look(); m.look();
  answer(page("index-b"));
  await first; await m.look();
  assert.equal(asked, 1);
  assert.equal(m.move(), true);
});
