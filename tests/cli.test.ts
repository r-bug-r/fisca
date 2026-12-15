import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { runCli } from "../src/cli.js";
import { VERSION } from "../src/index.js";

const ROOT = resolve(import.meta.dirname, "..");

function capture() {
  let out = "";
  let err = "";
  return {
    streams: {
      stdout: (s: string) => { out += s; },
      stderr: (s: string) => { err += s; },
    },
    get stdout() { return out; },
    get stderr() { return err; },
  };
}

describe("CLI", () => {
  it("prints version and help", async () => {
    const pkg = JSON.parse(readFileSync(resolve(ROOT, "package.json"), "utf8")) as { version: string };
    assert.equal(VERSION, pkg.version);

    const v = capture();
    assert.equal(await runCli(["--version"], v.streams), 0);
    assert.match(v.stdout, /^fisca 0\.1\.0\n$/);

    const h = capture();
    assert.equal(await runCli(["--help"], h.streams), 0);
    assert.match(h.stdout, /Usage:/);
  });

  it("checks, runs, evaluates, and emits AST/tokens", async () => {
    const hello = resolve(ROOT, "examples/hello_fisca.fsc");

    const chk = capture();
    assert.equal(await runCli(["check", hello], chk.streams), 0);
    assert.match(chk.stdout, /OK:.*folio HelloFisca/);

    const runRes = capture();
    assert.equal(await runCli(["run", hello], runRes.streams), 0);
    assert.match(runRes.stdout, /0\.10 \+ 0\.20 = 0\.30/);

    const ev = capture();
    assert.equal(await runCli(["eval", "folio X { emit 6% / 12; }"], ev.streams), 0);
    assert.equal(ev.stdout, "0.5%\n");

    const ast = capture();
    assert.equal(await runCli(["ast", hello], ast.streams), 0);
    assert.equal(JSON.parse(ast.stdout).kind, "Program");

    const toks = capture();
    assert.equal(await runCli(["tokens", hello], toks.streams), 0);
    assert.ok(Array.isArray(JSON.parse(toks.stdout)));
  });

  it("returns exit code 1 with formatted diagnostics on error", async () => {
    const bad = capture();
    assert.equal(await runCli(["eval", "folio Bad { set x: money = 5; }"], bad.streams), 1);
    assert.match(bad.stderr, /TypeError at <eval>:1:28/);
    assert.match(bad.stderr, /\^/);

    const unk = capture();
    assert.equal(await runCli(["nope"], unk.streams), 1);
    assert.match(unk.stderr, /Unknown command/);

    // I/O flags rejected on non-executing commands
    const badFlag = capture();
    assert.equal(await runCli(["check", resolve(ROOT, "examples/hello_fisca.fsc"), "--input", "nope.in"], badFlag.streams), 1);
    assert.match(badFlag.stderr, /Unknown option '--input'/);

    // Flags before file path and --input missing file path
    const reordered = capture();
    assert.equal(await runCli(["run", "--prompts", resolve(ROOT, "examples/hello_fisca.fsc")], reordered.streams), 0);

    const subHelp = capture();
    assert.equal(await runCli(["run", "--help"], subHelp.streams), 0);
    assert.match(subHelp.stdout, /Usage:/);

    const missingIn = capture();
    assert.equal(await runCli(["run", resolve(ROOT, "examples/hello_fisca.fsc"), "--input", "--prompts"], missingIn.streams), 1);
    assert.match(missingIn.stderr, /requires a file path/);

    // Batch --prompts outputs clean newline-separated prompt + input transcript
    const prompted = capture();
    assert.equal(
      await runCli(
        ["run", resolve(ROOT, "examples/loan_payoff.fsc"), "--input", resolve(ROOT, "tests/fixtures/loan_payoff_declined.in"), "--prompts"],
        prompted.streams,
      ),
      0,
    );
    assert.match(prompted.stdout, /Enter loan principal: 100000\.00\nEnter credit score: 580\n/);
  });
});
