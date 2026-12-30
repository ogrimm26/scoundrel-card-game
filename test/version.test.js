import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");

test("one version everywhere: the package, its lock file and the top of the changelog", () => {
  const { version } = JSON.parse(read("package.json")), lock = JSON.parse(read("package-lock.json"));
  assert.match(version, /^\d+\.\d+\.\d+$/);
  assert.deepEqual([lock.version, lock.packages[""].version], [version, version]);
  assert.equal(/^## (\S+)/m.exec(read("CHANGELOG.md"))[1], version);
});
