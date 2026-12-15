import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runWithInputs } from "../src/index.js";

describe("Documentation Table 7 & Section III Examples", () => {
  it("evaluates every self-contained operator example in Table 7 to its documented result", async () => {
    const cases: readonly [string, string][] = [
      ["0.10 + 0.20", "0.30"],
      ["500.00 - 125.50", "374.50"],
      ["1000.00 * 5.25%", "52.50"],
      ["250.00 / 1000.00", "25%"],
      ["14 mod 3", "2"],
      ["105% ^ 2", "110.25%"],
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
        emit 2 ^ 3 ^ 2;
        emit -2 ^ 2;
        emit 100 / 10 * 2;
        emit 10.00 - 3.00 - 2.00;
        emit not 1 == 2;
        emit true or false and false;
      }
      `,
      [],
    );
    assert.deepEqual(res.output, ["512", "-4", "20", "5.00", "true", "true"]);
  });
});
