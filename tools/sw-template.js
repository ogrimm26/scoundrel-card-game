// Offline play. vite.config.js fills in the build's name and its files and writes this out as sw.js.
//
// The page itself always comes from the network when there is one, so an update shows the next time the game is opened.
// Everything it needs has a name that changes with its content, so the kept copy of a file can never be the wrong one.
// One store per build, filled whole or not at all; it takes over, and the old one goes, once no page uses the old build.
const PREFIX = "scoundrel-";          // other games share this address: leave their stores alone
const STORE = PREFIX + "__BUILD__";
const FILES = __FILES__;
const PAGE_WAIT_MS = 3000;            // a connection slower than this gets the kept page

self.addEventListener("install", (e) => e.waitUntil((async () => {
  const page = await fetch("./", { cache: "reload" });
  // Right after an update the old page can still be served for a while. It doesn't fit these files: try again next time.
  if (!page.ok || !(await page.clone().text()).includes("__ENTRY__")) throw new Error("page and files differ");
  const store = await caches.open(STORE);
  // Names in assets/ change with their content, so the browser's own copy will do. The rest keep their names.
  await store.addAll(FILES.map((f) => new Request(f, { cache: f.startsWith("assets/") ? "default" : "reload" })));
  await store.put("./", page);
})()));

self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith(PREFIX) && key !== STORE) await caches.delete(key);
})()));

const kept = async (request) => (await caches.open(STORE)).match(request);

async function page(request) {
  const live = fetch(request, { cache: "no-cache" });   // past the 10 minutes a page may be kept by the browser
  live.catch(() => {});
  try {
    const answer = await Promise.race([live, new Promise((_, no) => setTimeout(no, PAGE_WAIT_MS))]);
    if (answer.ok) return answer;
  } catch { /* offline, or too slow */ }
  return (await kept("./")) ?? live;
}

self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  e.respondWith(request.mode === "navigate" ? page(request) : kept(request).then((hit) => hit ?? fetch(request)));
});
