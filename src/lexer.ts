import { LexError } from "./errors.js";
import { KEYWORDS, MAX_IDENTIFIER_LENGTH, type Token, type TokenType } from "./token.js";

function isAsciiLetter(ch: string): boolean {
  return (ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z");
}

function isDigit(ch: string): boolean {
  return ch >= "0" && ch <= "9";
}

function isIdentPart(ch: string): boolean {
  return isAsciiLetter(ch) || isDigit(ch) || ch === "_";
}

function isControlChar(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return code < 0x20 || (code >= 0x7f && code <= 0x9f) || code === 0x2028 || code === 0x2029;
}

function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff;
}

function isLowSurrogate(code: number): boolean {
  return code >= 0xdc00 && code <= 0xdfff;
}

export function tokenize(source: string, filename?: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  let line = 1;
  let column = 1;

  const isAtEnd = (): boolean => index >= source.length;
  const peek = (offset = 0): string => source[index + offset] ?? "\0";

  const advance = (): string => {
    const ch = source[index] ?? "\0";
    index += 1;
    if (ch === "\n") {
      line += 1;
      column = 1;
    } else if (ch === "\r") {
      // Bare CR starts a new line; CRLF increments once when '\n' is consumed.
      if (source[index] !== "\n") {
        line += 1;
        column = 1;
      }
    } else {
      column += 1;
    }
    return ch;
  };

  const pushToken = (type: TokenType, lexeme: string, startLine: number, startCol: number, value?: string): void => {
    tokens.push({
      type,
      lexeme,
      ...(value !== undefined ? { value } : {}),
      span: { line: startLine, column: startCol, length: lexeme.length },
    });
  };

  while (!isAtEnd()) {
    const ch = peek();

    // Whitespace
    if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
      advance();
      continue;
    }

    const startLine = line;
    const startCol = column;

    // Comments or slash
    if (ch === "/") {
      if (peek(1) === "/") {
        while (!isAtEnd() && peek() !== "\n" && peek() !== "\r") {
          advance();
        }
        continue;
      }
      if (peek(1) === "*") {
        advance();
        advance();
        let closed = false;
        while (!isAtEnd()) {
          if (peek() === "*" && peek(1) === "/") {
            advance();
            advance();
            closed = true;
            break;
          }
          advance();
        }
        if (!closed) {
          throw new LexError("Unterminated block comment", { line: startLine, column: startCol, length: 2 }, filename);
        }
        continue;
      }
      advance();
      pushToken("SLASH", "/", startLine, startCol);
      continue;
    }

    // Single-character delimiters & operators
    switch (ch) {
      case "(": advance(); pushToken("LPAREN", "(", startLine, startCol); continue;
      case ")": advance(); pushToken("RPAREN", ")", startLine, startCol); continue;
      case "{": advance(); pushToken("LBRACE", "{", startLine, startCol); continue;
      case "}": advance(); pushToken("RBRACE", "}", startLine, startCol); continue;
      case ":": advance(); pushToken("COLON", ":", startLine, startCol); continue;
      case ",": advance(); pushToken("COMMA", ",", startLine, startCol); continue;
      case ";": advance(); pushToken("SEMI", ";", startLine, startCol); continue;
      case "+": advance(); pushToken("PLUS", "+", startLine, startCol); continue;
      case "-": advance(); pushToken("MINUS", "-", startLine, startCol); continue;
      case "*": advance(); pushToken("STAR", "*", startLine, startCol); continue;
      case "^": advance(); pushToken("CARET", "^", startLine, startCol); continue;
      default: break;
    }

    // One- or two-character relational/assignment operators
    if (ch === "=") {
      advance();
      if (peek() === "=") {
        advance();
        pushToken("EQEQ", "==", startLine, startCol);
      } else {
        pushToken("EQ", "=", startLine, startCol);
      }
      continue;
    }
    if (ch === "!") {
      advance();
      if (peek() === "=") {
        advance();
        pushToken("BANG_EQ", "!=", startLine, startCol);
        continue;
      }
      throw new LexError("Unexpected character '!'. Use 'not' for logical negation or '!=' for inequality.", { line: startLine, column: startCol, length: 1 }, filename);
    }
    if (ch === "<") {
      advance();
      if (peek() === "=") {
        advance();
        pushToken("LT_EQ", "<=", startLine, startCol);
      } else {
        pushToken("LT", "<", startLine, startCol);
      }
      continue;
    }
    if (ch === ">") {
      advance();
      if (peek() === "=") {
        advance();
        pushToken("GT_EQ", ">=", startLine, startCol);
      } else {
        pushToken("GT", ">", startLine, startCol);
      }
      continue;
    }

    // String literals
    if (ch === '"') {
      const startIndex = index;
      advance(); // opening "
      let value = "";
      let closed = false;
      while (!isAtEnd()) {
        const cur = peek();
        if (cur === '"') {
          advance();
          closed = true;
          break;
        }
        if (cur === "\n" || cur === "\r") {
          throw new LexError("Unterminated string literal", { line: startLine, column: startCol, length: index - startIndex }, filename);
        }
        if (cur === "\\") {
          const escLine = line;
          const escCol = column;
          advance();
          if (isAtEnd()) {
            throw new LexError("Unterminated escape sequence in string literal", { line: escLine, column: escCol, length: 1 }, filename);
          }
          const esc = advance();
          if (esc === "\n" || esc === "\r") {
            throw new LexError("Unterminated string literal", { line: startLine, column: startCol, length: Math.max(1, index - startIndex - 1) }, filename);
          }
          switch (esc) {
            case '"': value += '"'; break;
            case "\\": value += "\\"; break;
            case "n": value += "\n"; break;
            case "t": value += "\t"; break;
            default: {
              let display = esc;
              let spanLen = 2;
              if (isHighSurrogate(esc.charCodeAt(0)) && !isAtEnd() && isLowSurrogate(peek().charCodeAt(0))) {
                display += advance();
                spanLen = 3;
              }
              throw new LexError(`Invalid escape sequence '\\${display}'. Supported escapes are \\\", \\\\, \\n, and \\t.`, { line: escLine, column: escCol, length: spanLen }, filename);
            }
          }
          continue;
        }
        if (isHighSurrogate(cur.charCodeAt(0))) {
          if (!isAtEnd() && isLowSurrogate(peek(1).charCodeAt(0))) {
            value += advance() + advance();
            continue;
          }
          throw new LexError("Unpaired Unicode surrogate in string literal", { line, column, length: 1 }, filename);
        }
        if (isLowSurrogate(cur.charCodeAt(0))) {
          throw new LexError("Unpaired Unicode surrogate in string literal", { line, column, length: 1 }, filename);
        }
        if (isControlChar(cur)) {
          throw new LexError("Unescaped control character in string literal", { line, column, length: 1 }, filename);
        }
        value += advance();
      }
      if (!closed) {
        throw new LexError("Unterminated string literal", { line: startLine, column: startCol, length: index - startIndex }, filename);
      }
      const lexeme = source.slice(startIndex, index);
      pushToken("STRING_LITERAL", lexeme, startLine, startCol, value);
      continue;
    }

    // Numeric literals: rate (12%, 5.25%), money (12.50), int (12)
    if (isDigit(ch)) {
      const startIndex = index;
      while (!isAtEnd() && isDigit(peek())) {
        advance();
      }
      let hasDot = false;
      if (peek() === ".") {
        if (!isDigit(peek(1))) {
          throw new LexError("Malformed decimal literal: expected at least one digit after '.'", { line: startLine, column: startCol, length: index - startIndex + 1 }, filename);
        }
        hasDot = true;
        advance(); // '.'
        while (!isAtEnd() && isDigit(peek())) {
          advance();
        }
        if (peek() === ".") {
          throw new LexError("Malformed decimal literal: unexpected second '.'", { line, column, length: 1 }, filename);
        }
      }
      let isRate = false;
      if (peek() === "%") {
        isRate = true;
        advance();
      }
      if (isAsciiLetter(peek()) || peek() === "_" || (isRate && isDigit(peek()))) {
        while (!isAtEnd() && isIdentPart(peek())) {
          advance();
        }
        const bad = source.slice(startIndex, index);
        const hint = isRate
          ? `Invalid rate literal '${bad}'.`
          : `Invalid numeric literal or identifier '${bad}'. Identifiers must start with a letter.`;
        throw new LexError(hint, { line: startLine, column: startCol, length: bad.length }, filename);
      }
      const lexeme = source.slice(startIndex, index);
      if (isRate) {
        pushToken("RATE_LITERAL", lexeme, startLine, startCol);
      } else if (hasDot) {
        pushToken("MONEY_LITERAL", lexeme, startLine, startCol);
      } else {
        pushToken("INT_LITERAL", lexeme, startLine, startCol);
      }
      continue;
    }

    // Identifiers and keywords
    if (isAsciiLetter(ch)) {
      const startIndex = index;
      while (!isAtEnd() && isIdentPart(peek())) {
        advance();
      }
      const lexeme = source.slice(startIndex, index);
      if (lexeme.length > MAX_IDENTIFIER_LENGTH) {
        throw new LexError(
          `Identifier '${lexeme.slice(0, 20)}...' exceeds maximum length of ${MAX_IDENTIFIER_LENGTH} characters (${lexeme.length})`,
          { line: startLine, column: startCol, length: lexeme.length },
          filename,
        );
      }
      const keywordType = KEYWORDS.get(lexeme);
      pushToken(keywordType ?? "IDENT", lexeme, startLine, startCol);
      continue;
    }

    // Disallowed leading underscore
    if (ch === "_") {
      const startIndex = index;
      while (!isAtEnd() && isIdentPart(peek())) {
        advance();
      }
      const bad = source.slice(startIndex, index);
      throw new LexError(`Invalid identifier '${bad}'. Identifiers must begin with an ASCII letter (a-z, A-Z).`, { line: startLine, column: startCol, length: bad.length }, filename);
    }

    if (ch === "%") {
      throw new LexError("Unexpected '%'. Use '%' as a suffix on rate literals (e.g., 5%) and 'mod' for modulo.", { line: startLine, column: startCol, length: 1 }, filename);
    }

    let badChar = ch;
    let badLen = 1;
    if (isHighSurrogate(ch.charCodeAt(0)) && isLowSurrogate(peek(1).charCodeAt(0))) {
      badChar = ch + peek(1);
      badLen = 2;
    }
    throw new LexError(`Unexpected character '${badChar}'`, { line: startLine, column: startCol, length: badLen }, filename);
  }

  tokens.push({ type: "EOF", lexeme: "", span: { line, column, length: 1 } });
  return tokens;
}
