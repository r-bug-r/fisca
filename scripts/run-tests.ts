import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { run } from "node:test";
import { spec } from "node:test/reporters";

const testsDir = resolve(import.meta.dirname, "..", "tests");
const files = readdirSync(testsDir)
  .filter((f) => f.endsWith(".test.ts"))
  .sort()
  .map((f) => resolve(testsDir, f));

const stream = run({ files });
stream.compose(spec).pipe(process.stdout);

let failed = false;
stream.on("test:fail", () => {
  failed = true;
});
stream.on("end", () => {
  if (failed) {
    process.exitCode = 1;
  }
});
