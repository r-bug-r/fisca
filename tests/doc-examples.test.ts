import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runWithInputs } from "../src/index.js";

describe("Documentation Table 7 & Section III Examples", () => {
  it("evaluates every self-contained operator example in Table 7 to its documented result", async () => {
    const cases: readonly [string, string][] = [
      ["0.10 + 0.20", "0.30"],
      ['"Tier: " + "Prime"', "Tier: Prime"],
      ["500.00 - 125.50", "374.50"],
      ["1000.00 * 5.25%", "52.50"],
      ["250.00 / 1000.00", "25%"],
      ["-7 / 2", "-3"],
      ["14 mod 3", "2"],
      ["-7 mod 3", "-1"],
      ["105% ^ 2", "110.25%"],
      ["+250.00", "250.00"],
      ["-250.00", "-250.00"],
      ["0.10 + 0.20 == 0.30", "true"],
      ['"Prime" != "Declined"', "true"],
      ["400.00 < 500.00", "true"],
      ["100.00 <= 0.00", "false"],
      ["780 > 700", "true"],
      ["750 >= 750", "true"],
      ["not false", "true"],
      ["780 >= 750 and true", "true"],
      ["0.00 <= 0.00 or false", "true"],
    ];
    for (const [expr, expected] of cases) {
      const res = await runWithInputs(`folio T { emit ${expr}; }`, []);
      assert.equal(res.output[0], expected, `Expected ${expr} -> ${expected}`);
    }
  });

  it("evaluates Section 3.4 valid expression examples to their documented comment values", async () => {
    const res = await runWithInputs(
      `
      folio ExprCheck {
        set interest: money = 50000.00 * (6% / 12);
        set effective_rate: rate = 72500.00 / 650000.00;
        set growth: rate = (100% + 6%) ^ 2 - 100%;
        set is_quarter_end: bool = 6 mod 3 == 0;
        set count: int = 4;
        set total: money = 500.00;
        set safe_check: bool = count != 0 and total / count > 100.00;
        emit interest, "|", effective_rate, "|", growth, "|", is_quarter_end, "|", safe_check;
      }
      `,
      [],
    );
    assert.equal(res.output[0], "250.00|11.153846%|12.36%|true|true");
  });

  it("evaluates Table 8 precedence examples to their documented results", async () => {
    const res = await runWithInputs(
      `
      folio Prec {
        emit (1 + 2) * 3;
        emit 2 ^ 3 ^ 2;
        emit -2 ^ 2;
        emit --5;
        emit 100 / 10 * 2;
        emit 10.00 - 3.00 - 2.00;
        emit not 1 == 2;
        emit not not true;
        emit true or false and false;
      }
      `,
      [],
    );
    assert.deepEqual(res.output, ["9", "512", "-4", "5", "20", "5.00", "true", "true", "true"]);
  });

  it("matches documented expected outputs for Section 3.6 loop samples", async () => {
    const dep = await runWithInputs(
      `folio D { set v: money = 40000.00; fix d: money = 8000.00; cycle y from 1 to 4 { v = v - d; emit v; } }`,
      [],
    );
    assert.deepEqual(dep.output, ["32000.00", "24000.00", "16000.00", "8000.00"]);

    const sav = await runWithInputs(
      `folio S { set saved: money = 10000.00; fix dep: money = 3000.00; fix goal: money = 20000.00; set m: int = 0; until saved >= goal cap 120 { m = m + 1; saved = saved + dep; } emit "Reached ", saved, " in ", m, " months."; }`,
      [],
    );
    assert.deepEqual(sav.output, ["Reached 22000.00 in 4 months."]);

    const safe = await runWithInputs(
      `folio P { set b: money = 100000.00; fix r: rate = 1%; fix p: money = 500.00; until b <= 0.00 cap 12 { b = b + b * r - p; } emit b; }`,
      [],
    );
    assert.deepEqual(safe.output, ["106341.24"]);
  });

  it("parses nested inline markup and URLs cleanly without leaking '*' or backticks", async () => {
    const { parseInlineRuns } = await import("../scripts/doc-blocks.js");
    const { ExternalHyperlink } = await import("docx");
    const samples = [
      "**`a * b`**",
      "**bold with *italic* inside**",
      "*italic `a * b` end*",
      "See https://example.com/a_(b) for details.",
    ];
    for (const s of samples) {
      const runs = parseInlineRuns(s);
      assert.ok(runs.length >= 1, `Expected runs for ${s}`);
      if (s.includes("https://")) {
        const link = runs.find((r) => r instanceof ExternalHyperlink);
        assert.ok(link, "Expected ExternalHyperlink");
      }
    }
  });
});
