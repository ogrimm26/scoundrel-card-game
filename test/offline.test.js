import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const template = readFileSync(new URL("../tools/sw-template.js", import.meta.url), "utf8");
const SCOPE = "https://example.test/game/";

// Runs a build's worker against a stand-in for the browser. server: path -> body; an absent path is a 404.
function start(build, server, stores = new Map(), net = { up: true }) {
  const url = (r) => new URL(typeof r === "string" ? r : r.url, SCOPE).href;
  const answer = (body, ok = true) => ({ ok, body, clone() { return this; }, text: async () => body });
  const fetch = async (r) => { if (!net.up) throw new TypeError("offline"); const p = url(r).slice(SCOPE.length); return p in server ? answer(server[p]) : answer("", false); };
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const s = stores.get(name);
      return { match: async (r) => s.get(url(r)), put: async (r, a) => { s.set(url(r), a); },
        addAll: async (list) => { const all = await Promise.all(list.map(fetch)); if (all.some((a) => !a.ok)) throw new TypeError("missing"); list.forEach((r, i) => s.set(url(r), all[i])); } };
    },
    keys: async () => [...stores.keys()], delete: async (k) => stores.delete(k)
  };
  const on = {};
  const self = { registration: { scope: SCOPE }, addEventListener: (type, fn) => { on[type] = fn; } };
  const code = template.replace("__BUILD__", build.name).replace("__FILES__", JSON.stringify(build.files)).replace("__ENTRY__", build.files[0]);
  new Function("self", "caches", "fetch", "Request", "setTimeout", code)(self, caches, fetch, class { constructor(u) { this.url = url(u); } }, (fn) => { queueMicrotask(() => setImmediate(fn)); });
  const run = async (type) => { let job; on[type]({ waitUntil: (p) => { job = p; } }); await job; };
  const get = async (path, mode = "cors") => { let a; on.fetch({ request: { method: "GET", url: url(path), mode }, respondWith: (p) => { a = p; } }); return a && (await a).body; };
  return { run, get, stores, net };
}
const ONE = { name: "one", files: ["assets/a1.js", "assets/pic.png"] };
const TWO = { name: "two", files: ["assets/a2.js", "assets/pic.png"] };
const server = (b) => ({ "": `<script src="./${b.files[0]}">`, [b.files[0]]: b.name, "assets/pic.png": "pic" });

test("once opened, the game starts with no connection", async () => {
  const w = start(ONE, server(ONE));
  await w.run("install"); await w.run("activate");
  w.net.up = false;
  assert.match(await w.get("", "navigate"), /a1\.js/);
  assert.equal(await w.get("assets/a1.js"), "one");
});

test("with a connection the newest page always shows, and its files with it", async () => {
  const site = server(ONE), w = start(ONE, site);
  await w.run("install"); await w.run("activate");
  Object.assign(site, server(TWO)); delete site["assets/a1.js"];
  assert.match(await w.get("", "navigate"), /a2\.js/);
  assert.equal(await w.get("assets/a2.js"), "two");
  assert.equal(await w.get("assets/a1.js"), "one", "a game still open keeps its own files");
});

test("a build whose page or files are not all there yet is refused, and other games' stores are left alone", async () => {
  const stores = new Map([["purrventory-1", new Map()], ["scoundrel-old", new Map()]]);
  await assert.rejects(start(TWO, server(ONE), stores).run("install"));
  const half = server(TWO); delete half["assets/pic.png"];
  await assert.rejects(start(TWO, half, stores).run("install"));
  const w = start(TWO, server(TWO), stores);
  await w.run("install"); await w.run("activate");
  assert.deepEqual([...stores.keys()].sort(), ["purrventory-1", "scoundrel-two"]);
});
