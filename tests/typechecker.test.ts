import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FiscaTypeError } from "../src/errors.js";
import { compile } from "../src/index.js";

function expectValid(body: string): void {
  compile(`folio T {\n${body}\n}`);
}

function expectTypeError(body: string, pattern?: RegExp): void {
  assert.throws(
    () => compile(`folio T {\n${body}\n}`),
    (err: unknown) => {
      assert.ok(err instanceof FiscaTypeError, `Expected FiscaTypeError, got ${String(err)}`);
      if (pattern) {
        assert.match(err.message, pattern);
      }
      return true;
    },
  );
}

describe("TypeChecker", () => {
  it("accepts valid dimensional financial arithmetic", () => {
    expectValid(`
      fix p: money = 1000.00;
      fix r: rate = 5%;
      fix n: int = 12;
      set a: money = p * r;
      set b: money = r * p;
      set c: money = p * n;
      set d: money = p / n;
      set ratio: rate = a / p;
      set mr: rate = r / n;
      set grown: rate = (100% + r) ^ 2;
      set msg: text = "A" + "B";
      set ok: bool = a < p and mr > 0% and not (msg == "C");
      emit a, b, c, d, ratio, mr, grown, msg, ok;
    `);
  });

  it("rejects dimensionally invalid operations and implicit coercion", () => {
    expectTypeError("set x: money = 10.00 * 2.00;", /money.*money/);
    expectTypeError("set x: money = 10.00 + 5%;");
    expectTypeError("set x: money = 10;");
    expectTypeError("set x: rate = 5;");
    expectTypeError('set x: text = "Total: " + 10.00;');
    expectTypeError("set x: bool = 10.00 == 10;");
    expectTypeError('set x: bool = "a" < "b";');
    expectTypeError("set x: int = 10.00 mod 2;");
    expectTypeError("set x: money = 10.00 ^ 2;");
  });

  it("enforces fix immutability and cycle counter immutability", () => {
    expectTypeError("fix r: rate = 5%; r = 6%;", /immutable 'fix'/);
    expectTypeError("fix r: rate = 5%; read r;", /immutable 'fix'/);
    expectTypeError("cycle i from 1 to 3 { i = 2; }", /immutable cycle/);
    expectTypeError("cycle i from 1 to 3 { read i; }", /immutable cycle/);
  });

  it("enforces lexical scoping and forbids redeclaration or shadowing", () => {
    expectTypeError("set x: int = 1; set x: int = 2;", /redeclare or shadow/);
    expectTypeError("set x: int = 1; when true { set x: int = 2; }", /redeclare or shadow/);
    expectTypeError("set i: int = 0; cycle i from 1 to 3 {}", /shadow/);
    expectTypeError("set x: int = x;", /Undeclared/);
    expectTypeError("when true { set inner: int = 1; } emit inner;", /Undeclared/);
    expectTypeError("cycle i from 1 to 3 {} emit i;", /Undeclared/);
  });

  it("requires bool conditions and int loop bounds/caps", () => {
    expectTypeError("when 1 {}", /must have type 'bool'/);
    expectTypeError("until 0.00 cap 5 {}", /must have type 'bool'/);
    expectTypeError("until true cap 5.00 {}", /must have type 'int'/);
    expectTypeError("cycle i from 1.00 to 5 {}", /must have type 'int'/);
    expectTypeError("cycle i from 1 to 5 by 1% {}", /must have type 'int'/);
  });
});
