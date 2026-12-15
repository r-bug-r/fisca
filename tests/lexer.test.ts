import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LexError } from "../src/errors.js";
import { tokenize } from "../src/lexer.js";
import { KEYWORDS, MAX_IDENTIFIER_LENGTH } from "../src/token.js";

describe("Lexer", () => {
  it("recognizes exactly 26 reserved keywords and is case-sensitive", () => {
    assert.equal(KEYWORDS.size, 26);
    const tokens = tokenize("set Set SET fix folio until cap mod");
    assert.deepEqual(
      tokens.map((t) => t.type),
      ["SET", "IDENT", "IDENT", "FIX", "FOLIO", "UNTIL", "CAP", "MOD", "EOF"],
    );
  });

  it("distinguishes int, money, and rate literals cleanly", () => {
    const tokens = tokenize("12 12.50 12% 12.5% 0.005%");
    assert.deepEqual(
      tokens.map((t) => [t.type, t.lexeme]),
      [
        ["INT_LITERAL", "12"],
        ["MONEY_LITERAL", "12.50"],
        ["RATE_LITERAL", "12%"],
        ["RATE_LITERAL", "12.5%"],
        ["RATE_LITERAL", "0.005%"],
        ["EOF", ""],
      ],
    );
  });

  it("skips line and block comments while preserving line/column spans", () => {
    const src = "// header\nfolio /* inline\ncomment */ A {\n  emit 1;\n}";
    const tokens = tokenize(src);
    const emitTok = tokens.find((t) => t.type === "EMIT");
    assert.ok(emitTok);
    assert.equal(emitTok.span.line, 4);
    assert.equal(emitTok.span.column, 3);
  });

  it("unescapes supported string escapes", () => {
    const tokens = tokenize('"a\\nb\\tc\\"d\\\\e"');
    assert.equal(tokens[0]?.type, "STRING_LITERAL");
    assert.equal(tokens[0]?.value, 'a\nb\tc"d\\e');
  });

  it("rejects invalid identifiers and literals", () => {
    assert.throws(() => tokenize("_private"), LexError);
    assert.throws(() => tokenize("1amount"), LexError);
    assert.throws(() => tokenize("a".repeat(MAX_IDENTIFIER_LENGTH + 1)), LexError);
    assert.throws(() => tokenize("10."), LexError);
    assert.throws(() => tokenize("10.5.2"), LexError);
    assert.throws(() => tokenize("$100"), LexError);
    assert.throws(() => tokenize("!flag"), LexError);
    assert.throws(() => tokenize("10 % 3"), LexError);
    assert.throws(() => tokenize('"unterminated'), LexError);
    assert.throws(() => tokenize('"bad\\x"'), LexError);
    assert.throws(() => tokenize("/* unclosed"), LexError);
    assert.throws(() => tokenize('"ctrl\u0085char"'), LexError);
    assert.throws(() => tokenize('"ls\u2028char"'), LexError);
    assert.throws(() => tokenize('"lone\ud800surr"'), LexError);
    assert.throws(() => tokenize("12%5"), LexError);
    assert.throws(() => tokenize('"a\\\nb"'), /Unterminated string literal/);
  });

  it("terminates single-line comments on CR and tracks bare CR line/column spans", () => {
    const tokens = tokenize("// comment\remit 1;");
    assert.deepEqual(
      tokens.map((t) => t.type),
      ["EMIT", "INT_LITERAL", "SEMI", "EOF"],
    );
    assert.equal(tokens[0]?.span.line, 2);
    assert.equal(tokens[0]?.span.column, 1);

    const crlf = tokenize("folio A {\r\n  emit 1;\r\n}");
    const emitTok = crlf.find((t) => t.type === "EMIT");
    assert.equal(emitTok?.span.line, 2);
    assert.equal(emitTok?.span.column, 3);
  });

  it("accepts identifier of exact maximum length 64", () => {
    const id = `a${"b".repeat(MAX_IDENTIFIER_LENGTH - 1)}`;
    const tokens = tokenize(id);
    assert.equal(tokens[0]?.type, "IDENT");
    assert.equal(tokens[0]?.lexeme.length, 64);
  });
});
