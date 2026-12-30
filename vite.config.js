import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { defineConfig } from "vite";

// Writes sw.js, which lets the game start with no connection: the list of this build's files, and a name for the build.
const offline = {
  name: "offline",
  apply: "build",
  enforce: "post",
  generateBundle(_, bundle) {
    const page = bundle["index.html"].source;
    const entry = Object.values(bundle).find((f) => f.isEntry).fileName;
    const files = [...Object.keys(bundle).filter((f) => f !== "index.html").sort(), "manifest.webmanifest", ...readdirSync("public/icons").sort().map((f) => `icons/${f}`)];
    const hash = createHash("sha256").update(files.join() + page);
    for (const f of files.slice(-readdirSync("public/icons").length - 1)) hash.update(readFileSync(`public/${f}`));   // these keep their names
    const source = readFileSync("tools/sw-template.js", "utf8")
      .replace("__BUILD__", hash.digest("hex").slice(0, 10)).replace("__FILES__", JSON.stringify(files)).replace("__ENTRY__", entry);
    this.emitFile({ type: "asset", fileName: "sw.js", source });
  }
};

export default defineConfig({
  base: "./",
  define: { __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync("package.json", "utf8")).version) },
  plugins: [offline]
});
