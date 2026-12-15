import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FiscaRuntimeError } from "../src/errors.js";
import { createBufferedIO, interpret, parse, run, runWithInputs } from "../src/index.js";

describe("Interpreter", () => {
  it("evaluates exact money/rate arithmetic and precedence correctly", async () => {
    const res = await runWithInputs(
      `
      folio Calc {
        emit 0.10 + 0.20;
        emit -2 ^ 2;
        emit 2 ^ 3 ^ 2;
        emit 7 / 2;
        emit -7 / 2;
        emit 14 mod 3;
        emit 250.00 / 1000.00;
        emit 1.00 * 0.5%;
        emit 1.00 * 1.5%;
      }
      `,
      [],
    );
    assert.deepEqual(res.output, ["0.30", "-4", "512", "3", "-3", "2", "25%", "0.00", "0.02"]);
  });

  it("short-circuits logical 'and' and 'or'", async () => {
    const res = await runWithInputs(
      `
      folio Short {
        set d: int = 0;
        emit d != 0 and 10 / d == 2;
        emit d == 0 or 10 / d == 2;
      }
      `,
      [],
    );
    assert.deepEqual(res.output, ["false", "true"]);
  });

  it("reads typed inputs with prompts and trims whitespace", async () => {
    const { io, prompts } = createBufferedIO(["  1250.5  ", " 12.25% ", "42", "true", "  Alice  "]);
    const res = await run(
      `
      folio IO {
        set m: money = 0.00;
        set r: rate = 0%;
        set n: int = 0;
        set b: bool = false;
        set t: text = "";
        read "M: " into m;
        read r;
        read n;
        read b;
        read t;
        emit m, "|", r, "|", n, "|", b, "|", t;
      }
      `,
      { io },
    );
    assert.deepEqual(prompts, ["M: "]);
    assert.deepEqual(res.output, ["1250.50|12.25%|42|true|Alice"]);
  });

  it("evaluates cycle bounds once and handles ascending, descending, and empty ranges", async () => {
    const res = await runWithInputs(
      `
      folio Cycles {
        set limit: int = 3;
        cycle i from 1 to limit {
          limit = 100;
          emit "up:", i;
        }
        cycle j from 5 to 1 by -2 {
          emit "dn:", j;
        }
        cycle k from 5 to 1 {
          emit "never:", k;
        }
      }
      `,
      [],
    );
    assert.deepEqual(res.output, ["up:1", "up:2", "up:3", "dn:5", "dn:3", "dn:1"]);
  });

  it("terminates until ... cap ... cleanly on condition or cap exhaustion", async () => {
    const res = await runWithInputs(
      `
      folio Until {
        set x: int = 0;
        until x == 3 cap 10 {
          x = x + 1;
        }
        emit "hit-cond:", x;

        set y: int = 0;
        until false cap 4 {
          y = y + 1;
        }
        emit "hit-cap:", y;

        set z: int = 0;
        until 1 / z == 1 cap 0 {
          z = z + 1;
        }
        emit "zero-cap:", z;
      }
      `,
      [],
    );
    assert.deepEqual(res.output, ["hit-cond:3", "hit-cap:4", "zero-cap:0"]);
  });

  it("raises clean runtime errors for zero division, zero step, negative cap, negative exponent, and bad input", async () => {
    await assert.rejects(() => runWithInputs("folio E { emit 10 / 0; }", []), FiscaRuntimeError);
    await assert.rejects(() => runWithInputs("folio E { emit 10.00 / 0.00; }", []), FiscaRuntimeError);
    await assert.rejects(() => runWithInputs("folio E { emit 10 mod 0; }", []), FiscaRuntimeError);
    await assert.rejects(() => runWithInputs("folio E { emit 2 ^ (-1); }", []), FiscaRuntimeError);
    await assert.rejects(() => runWithInputs("folio E { cycle i from 1 to 3 by 0 {} }", []), FiscaRuntimeError);
    await assert.rejects(() => runWithInputs("folio E { until true cap -1 {} }", []), FiscaRuntimeError);
    await assert.rejects(() => runWithInputs("folio E { set m: money = 0.00; read m; }", ["$100"]), FiscaRuntimeError);
    await assert.rejects(() => runWithInputs("folio E { set r: rate = 0%; read r; }", ["5"]), FiscaRuntimeError);
    await assert.rejects(() => runWithInputs("folio E { set b: bool = false; read b; }", ["yes"]), FiscaRuntimeError);
    await assert.rejects(() => runWithInputs("folio E { set n: int = 0; read n; }", []), FiscaRuntimeError);
    await assert.rejects(() => runWithInputs("folio E { set n: int = 0; read n; }", ["+5"]), FiscaRuntimeError);
    await assert.rejects(() => runWithInputs("folio E { set r: rate = 0%; read r; }", ["+5%"]), FiscaRuntimeError);
  });

  it("guards unbounded exponentiation quickly and handles 0^0 and bare CR error formatting", async () => {
    const res = await runWithInputs("folio Z { emit 0 ^ 0; emit 0% ^ 0; emit 2 ^ (+3); emit -7 mod 3; }", []);
    assert.deepEqual(res.output, ["1", "100%", "8", "-1"]);

    // 2 ^ 500001 has 500,002 bits (<= 1,000,000), must succeed; 2 ^ 1000000 has 1,000,001 bits, must fail
    const okPow = await runWithInputs("folio P { set x: int = 2 ^ 500001; emit x > 0; }", []);
    assert.deepEqual(okPow.output, ["true"]);
    await assert.rejects(() => runWithInputs("folio P { emit 2 ^ 1000000; }", []), FiscaRuntimeError);

    // rate ^ int with large base must fail immediately instead of stalling
    const t0 = Date.now();
    await assert.rejects(() => runWithInputs("folio R { emit 1000% ^ 1000000; }", []), FiscaRuntimeError);
    await assert.rejects(() => runWithInputs(`folio R { emit ${"9".repeat(30)}% ^ 1000000; }`, []), FiscaRuntimeError);
    assert.ok(Date.now() - t0 < 2000, "rate ^ int overflow guard must reject rapidly");

    // Unchecked direct interpret() rejects non-bool conditions and unary + on text
    const badUnary = parse('folio U { emit +"hi"; }');
    await assert.rejects(() => interpret(badUnary), FiscaRuntimeError);
    const badCond = parse("folio C { when 1 {} }");
    await assert.rejects(() => interpret(badCond), FiscaRuntimeError);

    // Bare CR formatting points at line 2 without embedding raw CR
    const crSrc = "folio A {\rset x: money = 1; }";
    try {
      await runWithInputs(crSrc, [], "cr.fsc");
      assert.fail("Expected TypeError");
    } catch (err) {
      const formatted = (err as { format: (s: string, f: string) => string }).format(crSrc, "cr.fsc");
      assert.match(formatted, /TypeError at cr\.fsc:2:16/);
      assert.equal(formatted.includes("\r"), false);
    }
  });
});
