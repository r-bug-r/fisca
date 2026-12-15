import type { Span } from "./errors.js";

export type TokenType =
  // Literals & identifiers
  | "IDENT"
  | "INT_LITERAL"
  | "MONEY_LITERAL"
  | "RATE_LITERAL"
  | "STRING_LITERAL"
  // Keywords (26)
  | "AND"
  | "BOOL"
  | "BY"
  | "CAP"
  | "CYCLE"
  | "ELSE"
  | "EMIT"
  | "FALSE"
  | "FIX"
  | "FOLIO"
  | "FROM"
  | "INT"
  | "INTO"
  | "MOD"
  | "MONEY"
  | "NOT"
  | "OR"
  | "OTHERWISE"
  | "RATE"
  | "READ"
  | "SET"
  | "TEXT"
  | "TO"
  | "TRUE"
  | "UNTIL"
  | "WHEN"
  // Operators
  | "PLUS"
  | "MINUS"
  | "STAR"
  | "SLASH"
  | "CARET"
  | "EQ"
  | "EQEQ"
  | "BANG_EQ"
  | "LT"
  | "LT_EQ"
  | "GT"
  | "GT_EQ"
  // Delimiters
  | "LPAREN"
  | "RPAREN"
  | "LBRACE"
  | "RBRACE"
  | "COLON"
  | "COMMA"
  | "SEMI"
  | "EOF";

export const KEYWORDS: ReadonlyMap<string, TokenType> = new Map<string, TokenType>([
  ["and", "AND"],
  ["bool", "BOOL"],
  ["by", "BY"],
  ["cap", "CAP"],
  ["cycle", "CYCLE"],
  ["else", "ELSE"],
  ["emit", "EMIT"],
  ["false", "FALSE"],
  ["fix", "FIX"],
  ["folio", "FOLIO"],
  ["from", "FROM"],
  ["int", "INT"],
  ["into", "INTO"],
  ["mod", "MOD"],
  ["money", "MONEY"],
  ["not", "NOT"],
  ["or", "OR"],
  ["otherwise", "OTHERWISE"],
  ["rate", "RATE"],
  ["read", "READ"],
  ["set", "SET"],
  ["text", "TEXT"],
  ["to", "TO"],
  ["true", "TRUE"],
  ["until", "UNTIL"],
  ["when", "WHEN"],
]);

export const MAX_IDENTIFIER_LENGTH = 64;

export interface Token {
  readonly type: TokenType;
  readonly lexeme: string;
  readonly value?: string;
  readonly span: Span;
}
