import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Decimal, MONEY_SCALE, RATE_SCALE } from "../src/decimal.js";

describe("Decimal", () => {
  it("avoids IEEE 754 binary floating-point drift", () => {
    const a = Decimal.fromMoneyString("0.10");
    const b = Decimal.fromMoneyString("0.20");
    const c = Decimal.fromMoneyString("0.30");
    assert.equal(a.add(b).formatMoney(), "0.30");
    assert.equal(a.add(b).equals(c), true);
  });

  it("normalizes negative zero to positive zero", () => {
    assert.equal(Decimal.fromString("-0.00").formatMoney(), "0.00");
    assert.equal(Decimal.fromString("-0.00").equals(Decimal.fromString("0.00")), true);
    assert.equal(Decimal.fromMoneyString("0.00").negate().formatMoney(), "0.00");
  });

  it("implements exact IEEE 754 roundTiesToEven (banker's rounding)", () => {
    assert.equal(Decimal.fromString("0.005").roundHalfEven(2).toFixed(2), "0.00");
    assert.equal(Decimal.fromString("0.015").roundHalfEven(2).toFixed(2), "0.02");
    assert.equal(Decimal.fromString("0.025").roundHalfEven(2).toFixed(2), "0.02");
    assert.equal(Decimal.fromString("0.035").roundHalfEven(2).toFixed(2), "0.04");
    assert.equal(Decimal.fromString("-0.015").roundHalfEven(2).toFixed(2), "-0.02");
    assert.equal(Decimal.fromString("-0.025").roundHalfEven(2).toFixed(2), "-0.02");
    assert.equal(Decimal.fromString("2.345").roundHalfEven(2).toFixed(2), "2.34");
    assert.equal(Decimal.fromString("2.3451").roundHalfEven(2).toFixed(2), "2.35");
  });

  it("performs single-step exact division without double rounding", () => {
    // 1 / 200 = 0.005 (exact tie -> 0.00); 3 / 200 = 0.015 -> 0.02
    assert.equal(Decimal.fromString("1").div(Decimal.fromString("200"), MONEY_SCALE).formatMoney(), "0.00");
    assert.equal(Decimal.fromString("3").div(Decimal.fromString("200"), MONEY_SCALE).formatMoney(), "0.02");
    assert.equal(Decimal.fromString("100.00").divBigInt(3n, MONEY_SCALE).formatMoney(), "33.33");
    assert.equal(Decimal.fromString("200.00").divBigInt(3n, MONEY_SCALE).formatMoney(), "66.67");
    // 7% / 12 = 0.0058333333... -> 0.00583333 -> 0.583333%
    assert.equal(Decimal.fromRateString("7%").divBigInt(12n, RATE_SCALE).formatRate(), "0.583333%");
  });

  it("parses and formats rate literals accurately", () => {
    assert.equal(Decimal.fromRateString("6%").toString(), "0.06");
    assert.equal(Decimal.fromRateString("6%").formatRate(), "6%");
    assert.equal(Decimal.fromRateString("6.00%").formatRate(), "6%");
    assert.equal(Decimal.fromRateString("5.25%").formatRate(), "5.25%");
    assert.equal(Decimal.fromRateString("0.5%").formatRate(), "0.5%");
    assert.equal(Decimal.fromRateString("100%").formatRate(), "100%");
    assert.equal(Decimal.fromMoneyString("1000.00").mul(Decimal.fromRateString("5.25%")).formatMoney(), "52.50");
  });

  it("handles rate exponentiation with working precision", () => {
    const factor = Decimal.fromRateString("105%");
    assert.equal(factor.pow(0n, RATE_SCALE).formatRate(), "100%");
    assert.equal(factor.pow(2n, RATE_SCALE).formatRate(), "110.25%");
    const monthly = Decimal.fromRateString("100.5%");
    assert.equal(monthly.pow(12n, RATE_SCALE).formatRate(), "106.167781%");
  });

  it("rejects division by zero and malformed literals", () => {
    assert.throws(() => Decimal.fromMoneyString("10.00").div(Decimal.ZERO, 2), /Division by zero/);
    assert.throws(() => Decimal.fromString("10."), /Invalid decimal/);
    assert.throws(() => Decimal.fromRateString("5.0"), /Invalid rate/);
  });
});
