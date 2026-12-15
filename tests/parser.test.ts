import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { BinaryExprNode, ExpressionNode, UnaryExprNode } from "../src/ast.js";
import { ParseError } from "../src/errors.js";
import { parse, parseTokens } from "../src/parser.js";

function parseExpr(exprSrc: string): ExpressionNode {
  const ast = parse(`folio T { emit ${exprSrc}; }`);
  const stmt = ast.body.statements[0];
  assert.ok(stmt && stmt.kind === "OutputStmt");
  const expr = stmt.expressions[0];
  assert.ok(expr);
  return expr;
}

describe("Parser", () => {
  it("parses right-associative exponentiation and unary precedence", () => {
    const exp = parseExpr("2 ^ 3 ^ 4") as BinaryExprNode;
    assert.equal(exp.operator, "^");
    assert.equal(exp.left.kind, "IntLiteral");
    assert.equal((exp.right as BinaryExprNode).operator, "^");

    // -2 ^ 2 parses as -(2 ^ 2)
    const negPow = parseExpr("-2 ^ 2") as UnaryExprNode;
    assert.equal(negPow.operator, "-");
    assert.equal((negPow.operand as BinaryExprNode).operator, "^");
  });

  it("places 'not' below relational operators", () => {
    const expr = parseExpr("not a == b") as UnaryExprNode;
    assert.equal(expr.operator, "not");
    assert.equal((expr.operand as BinaryExprNode).operator, "==");
  });

  it("enforces operator precedence: * before +, and before or", () => {
    const arith = parseExpr("1 + 2 * 3") as BinaryExprNode;
    assert.equal(arith.operator, "+");
    assert.equal((arith.right as BinaryExprNode).operator, "*");

    const logic = parseExpr("a or b and c") as BinaryExprNode;
    assert.equal(logic.operator, "or");
    assert.equal((logic.right as BinaryExprNode).operator, "and");
  });

  it("rejects chained non-associative relational operators", () => {
    assert.throws(() => parseExpr("1 < 2 < 3"), ParseError);
    assert.throws(() => parseExpr("a == b == c"), ParseError);
  });

  it("parses when / else when / otherwise and both loops", () => {
    const ast = parse(`
      folio Demo {
        when a == 1 { emit "one"; }
        else when a == 2 { emit "two"; }
        otherwise { emit "other"; }
        cycle i from 1 to 10 by 2 { emit i; }
        until done cap 5 { emit "wait"; }
      }
    `);
    assert.equal(ast.body.statements.length, 3);
    assert.equal(ast.body.statements[0]?.kind, "ConditionalStmt");
    assert.equal(ast.body.statements[1]?.kind, "CycleStmt");
    assert.equal(ast.body.statements[2]?.kind, "UntilStmt");
  });

  it("rejects missing semicolons, missing braces, uninitialized decls, and missing cap", () => {
    assert.throws(() => parse("set x: int = 1;"), ParseError);
    assert.throws(() => parse("folio A { set x: int; }"), ParseError);
    assert.throws(() => parse("folio A { set x: int = 1 }"), ParseError);
    assert.throws(() => parse("folio A { when true emit 1; }"), ParseError);
    assert.throws(() => parse("folio A { when true {} else {} }"), ParseError);
    assert.throws(() => parse("folio A { until true {} }"), ParseError);
    assert.throws(() => parse('folio A { read "Prompt" x; }'), ParseError);
    assert.throws(() => parse("folio A { emit ; }"), ParseError);
    assert.throws(() => parse("folio A {} folio B {}"), ParseError);
    assert.throws(() => parseTokens([]), ParseError);
  });
});
