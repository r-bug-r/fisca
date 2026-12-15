import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { Decimal, runWithInputs } from "../src/index.js";

const ROOT = resolve(import.meta.dirname, "..");

interface ExampleCase {
  readonly name: string;
  readonly program: string;
  readonly inputFixture?: string;
  readonly outputFixture: string;
}

const CASES: readonly ExampleCase[] = [
  { name: "hello_fisca", program: "examples/hello_fisca.fsc", outputFixture: "tests/fixtures/hello_fisca.out" },
  { name: "loan_payoff (approved)", program: "examples/loan_payoff.fsc", inputFixture: "tests/fixtures/loan_payoff_approved.in", outputFixture: "tests/fixtures/loan_payoff_approved.out" },
  { name: "loan_payoff (capped)", program: "examples/loan_payoff.fsc", inputFixture: "tests/fixtures/loan_payoff_capped.in", outputFixture: "tests/fixtures/loan_payoff_capped.out" },
  { name: "loan_payoff (declined)", program: "examples/loan_payoff.fsc", inputFixture: "tests/fixtures/loan_payoff_declined.in", outputFixture: "tests/fixtures/loan_payoff_declined.out" },
  { name: "ph_income_tax", program: "examples/ph_income_tax.fsc", inputFixture: "tests/fixtures/ph_income_tax.in", outputFixture: "tests/fixtures/ph_income_tax.out" },
  { name: "savings_goal", program: "examples/savings_goal.fsc", inputFixture: "tests/fixtures/savings_goal.in", outputFixture: "tests/fixtures/savings_goal.out" },
  { name: "quarterly_payroll", program: "examples/quarterly_payroll.fsc", inputFixture: "tests/fixtures/quarterly_payroll.in", outputFixture: "tests/fixtures/quarterly_payroll.out" },
];

describe("Example Golden Snapshots", () => {
  for (const tc of CASES) {
    it(`matches golden output for ${tc.name}`, async () => {
      const source = readFileSync(resolve(ROOT, tc.program), "utf8");
      const inputs = tc.inputFixture
        ? readFileSync(resolve(ROOT, tc.inputFixture), "utf8").replace(/\r\n/g, "\n").trimEnd().split("\n")
        : [];
      const expected = readFileSync(resolve(ROOT, tc.outputFixture), "utf8").replace(/\r\n/g, "\n");
      const result = await runWithInputs(source, inputs, tc.program);
      assert.equal(result.stdout, expected);
    });
  }

  it("preserves exact principal conservation invariant (principal + interest - paid == remaining)", async () => {
    const source = readFileSync(resolve(ROOT, "examples/loan_payoff.fsc"), "utf8");
    const runs = [
      ["50000.00", "780", "5000.00", "0"],
      ["200000.00", "700", "1000.00", "0"],
      ["12345.67", "760", "888.88", "0"],
      ["75000.00", "680", "3210.55", "0"],
    ];
    for (const inputs of runs) {
      const res = await runWithInputs(source, inputs);
      const interestMatch = res.stdout.match(/Total Interest Paid: (-?\d+\.\d+)/);
      const paidMatch = res.stdout.match(/Total Amount Paid: (-?\d+\.\d+)/);
      const remMatch = res.stdout.match(/Remaining Balance: (-?\d+\.\d+)/);
      assert.ok(interestMatch?.[1] && paidMatch?.[1]);
      const principal = Decimal.fromMoneyString(inputs[0]!);
      const interest = Decimal.fromMoneyString(interestMatch[1]);
      const paid = Decimal.fromMoneyString(paidMatch[1]);
      const remaining = remMatch?.[1] ? Decimal.fromMoneyString(remMatch[1]) : Decimal.fromMoneyString("0.00");
      assert.equal(principal.add(interest).sub(paid).formatMoney(), remaining.formatMoney());
    }
  });
});
