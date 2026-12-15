export interface Span {
  readonly line: number;
  readonly column: number;
  readonly length: number;
}

export type FiscaErrorKind = "LexError" | "ParseError" | "TypeError" | "RuntimeError";

export class FiscaError extends Error {
  readonly kind: FiscaErrorKind;
  readonly span: Span;
  readonly filename?: string;

  constructor(kind: FiscaErrorKind, message: string, span: Span, filename?: string) {
    super(message);
    this.name = kind;
    this.kind = kind;
    this.span = span;
    this.filename = filename;
  }

  format(source?: string, filename?: string): string {
    const file = filename ?? this.filename ?? "<input>";
    const header = `${this.kind} at ${file}:${this.span.line}:${this.span.column}: ${this.message}`;
    if (!source) {
      return header;
    }
    const lines = source.split(/\r\n|\r|\n/);
    const lineText = lines[this.span.line - 1];
    if (lineText === undefined) {
      return header;
    }
    const lineNum = String(this.span.line);
    const gutter = " ".repeat(lineNum.length);
    const caretOffset = Math.max(0, this.span.column - 1);
    const caretLen = Math.max(1, Math.min(this.span.length, Math.max(1, lineText.length - caretOffset)));
    return [
      header,
      `${gutter} |`,
      `${lineNum} | ${lineText}`,
      `${gutter} | ${" ".repeat(caretOffset)}${"^".repeat(caretLen)}`,
    ].join("\n");
  }
}

export class LexError extends FiscaError {
  constructor(message: string, span: Span, filename?: string) {
    super("LexError", message, span, filename);
  }
}

export class ParseError extends FiscaError {
  constructor(message: string, span: Span, filename?: string) {
    super("ParseError", message, span, filename);
  }
}

export class FiscaTypeError extends FiscaError {
  constructor(message: string, span: Span, filename?: string) {
    super("TypeError", message, span, filename);
  }
}

export class FiscaRuntimeError extends FiscaError {
  constructor(message: string, span: Span, filename?: string) {
    super("RuntimeError", message, span, filename);
  }
}
