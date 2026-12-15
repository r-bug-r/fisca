import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { compile, FiscaTypeError, KEYWORDS, MAX_IDENTIFIER_LENGTH, parse, runWithInputs, tokenize } from "../src/index.js";

const ROOT = resolve(import.meta.dirname, "..");

type EbnfNode =
  | { kind: "alt"; items: EbnfNode[] }
  | { kind: "seq"; items: EbnfNode[] }
  | { kind: "except"; left: EbnfNode; right: EbnfNode }
  | { kind: "opt"; inner: EbnfNode }
  | { kind: "rep"; inner: EbnfNode }
  | { kind: "term"; value: string }
  | { kind: "nonterm"; name: string }
  | { kind: "special"; text: string };

const LEXICAL_RULES = new Set([
  "identifier",
  "raw_identifier",
  "reserved_keyword",
  "rate_literal",
  "money_literal",
  "int_literal",
  "bool_literal",
  "string_literal",
  "string_char",
  "escape_seq",
  "letter",
  "digit",
  "printable_char",
  "trivia",
  "whitespace",
  "line_comment",
  "block_comment",
]);

class EbnfMetaParser {
  private pos = 0;

  constructor(private readonly src: string) {}

  private skip(): void {
    while (this.pos < this.src.length) {
      const ch = this.src[this.pos]!;
      if (/\s/.test(ch)) {
        this.pos += 1;
        continue;
      }
      if (ch === "(" && this.src[this.pos + 1] === "*") {
        this.pos += 2;
        while (this.pos < this.src.length && !(this.src[this.pos] === "*" && this.src[this.pos + 1] === ")")) {
          this.pos += 1;
        }
        if (this.pos >= this.src.length) {
          throw new Error("Unterminated EBNF comment (* ... *)");
        }
        this.pos += 2;
        continue;
      }
      break;
    }
  }

  private peek(): string {
    this.skip();
    return this.src[this.pos] ?? "";
  }

  private consume(expected: string): void {
    this.skip();
    if (!this.src.startsWith(expected, this.pos)) {
      const snippet = this.src.slice(this.pos, this.pos + 25).replace(/\n/g, "\\n");
      throw new Error(`EBNF syntax error: expected '${expected}' at offset ${this.pos} near "${snippet}"`);
    }
    this.pos += expected.length;
  }

  private readIdent(): string {
    this.skip();
    const start = this.pos;
    while (this.pos < this.src.length && /[A-Za-z0-9_]/.test(this.src[this.pos]!)) {
      this.pos += 1;
    }
    if (this.pos === start) {
      throw new Error(`EBNF syntax error: expected identifier at offset ${this.pos}`);
    }
    return this.src.slice(start, this.pos);
  }

  parseGrammar(): Map<string, EbnfNode> {
    const rules = new Map<string, EbnfNode>();
    while (true) {
      this.skip();
      if (this.pos >= this.src.length) break;
      const name = this.readIdent();
      this.consume("=");
      const body = this.parseAlt();
      this.consume(";");
      if (rules.has(name)) {
        throw new Error(`Duplicate EBNF rule: '${name}'`);
      }
      rules.set(name, body);
    }
    return rules;
  }

  private parseAlt(): EbnfNode {
    const items: EbnfNode[] = [this.parseSeq()];
    while (this.peek() === "|") {
      this.consume("|");
      items.push(this.parseSeq());
    }
    return items.length === 1 ? items[0]! : { kind: "alt", items };
  }

  private parseSeq(): EbnfNode {
    const items: EbnfNode[] = [this.parseExcept()];
    while (this.peek() === ",") {
      this.consume(",");
      items.push(this.parseExcept());
    }
    return items.length === 1 ? items[0]! : { kind: "seq", items };
  }

  private parseExcept(): EbnfNode {
    let node = this.parsePrimary();
    if (this.peek() === "-") {
      this.consume("-");
      const right = this.parsePrimary();
      node = { kind: "except", left: node, right };
    }
    return node;
  }

  private parsePrimary(): EbnfNode {
    const ch = this.peek();
    if (ch === '"' || ch === "'") {
      // ISO/IEC 14977 terminal strings are literal (backslash is not an escape).
      const quote = ch;
      this.pos += 1;
      const start = this.pos;
      while (this.pos < this.src.length && this.src[this.pos] !== quote) {
        this.pos += 1;
      }
      if (this.pos >= this.src.length) {
        throw new Error(`Unterminated EBNF terminal string at offset ${start}`);
      }
      const value = this.src.slice(start, this.pos);
      this.pos += 1;
      return { kind: "term", value };
    }
    if (ch === "?") {
      this.pos += 1;
      const start = this.pos;
      while (this.pos < this.src.length && this.src[this.pos] !== "?") {
        this.pos += 1;
      }
      if (this.pos >= this.src.length) {
        throw new Error(`Unterminated EBNF special sequence ? ... ? at offset ${start}`);
      }
      const text = this.src.slice(start, this.pos).trim();
      this.pos += 1;
      return { kind: "special", text };
    }
    if (ch === "(") {
      this.consume("(");
      const inner = this.parseAlt();
      this.consume(")");
      return inner;
    }
    if (ch === "[") {
      this.consume("[");
      const inner = this.parseAlt();
      this.consume("]");
      return { kind: "opt", inner };
    }
    if (ch === "{") {
      this.consume("{");
      const inner = this.parseAlt();
      this.consume("}");
      return { kind: "rep", inner };
    }
    return { kind: "nonterm", name: this.readIdent() };
  }
}

function collectRefs(node: EbnfNode, out: Set<string>): void {
  switch (node.kind) {
    case "nonterm": out.add(node.name); break;
    case "alt":
    case "seq": node.items.forEach((i) => collectRefs(i, out)); break;
    case "except": collectRefs(node.left, out); collectRefs(node.right, out); break;
    case "opt":
    case "rep": collectRefs(node.inner, out); break;
    default: break;
  }
}

function collectTerminals(node: EbnfNode, out: Set<string>): void {
  switch (node.kind) {
    case "term": out.add(node.value); break;
    case "alt":
    case "seq": node.items.forEach((i) => collectTerminals(i, out)); break;
    case "except": collectTerminals(node.left, out); collectTerminals(node.right, out); break;
    case "opt":
    case "rep": collectTerminals(node.inner, out); break;
    default: break;
  }
}

function isIdentChar(ch: string | undefined): boolean {
  return ch !== undefined && /[A-Za-z0-9_]/.test(ch);
}

function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff;
}

function isLowSurrogate(code: number): boolean {
  return code >= 0xdc00 && code <= 0xdfff;
}

class EbnfEvaluator {
  constructor(private readonly rules: Map<string, EbnfNode>) {}

  /**
   * Evaluates the actual parsed `trivia` rule from spec/fisca.ebnf.
   * Rejects unterminated block comments (returns -1).
   */
  skipTrivia(input: string, pos: number, memo: Map<string, number | null>): number {
    const triviaRule = this.rules.get("trivia");
    if (!triviaRule) throw new Error("Missing 'trivia' rule in spec/fisca.ebnf");
    const end = this.matchNode(triviaRule, input, pos, true, memo);
    const cur = end ?? pos;
    if (input.startsWith("/*", cur)) {
      return -1; // Unterminated block comment
    }
    return cur;
  }

  /**
   * True set-difference helper: checks whether `node` can match the exact span `start..targetEnd`
   * across ALL alternatives (avoiding first-match prefix bugs such as "int" | "into").
   */
  private matchesExactSpan(node: EbnfNode, input: string, start: number, targetEnd: number): boolean {
    const slice = input.slice(start, targetEnd);
    const ends = this.matchAllLexical(node, slice, 0);
    return ends.has(slice.length);
  }

  private matchAllLexical(node: EbnfNode, input: string, pos: number): Set<number> {
    const out = new Set<number>();
    switch (node.kind) {
      case "term":
        if (input.startsWith(node.value, pos)) out.add(pos + node.value.length);
        return out;
      case "special": {
        const end = this.matchSpecial(node.text, input, pos);
        if (end !== null) out.add(end);
        return out;
      }
      case "nonterm": {
        const rule = this.rules.get(node.name);
        if (!rule) throw new Error(`Missing rule ${node.name}`);
        return this.matchAllLexical(rule, input, pos);
      }
      case "alt":
        for (const item of node.items) {
          for (const e of this.matchAllLexical(item, input, pos)) out.add(e);
        }
        return out;
      case "seq": {
        let frontier = new Set<number>([pos]);
        for (const item of node.items) {
          const next = new Set<number>();
          for (const p of frontier) {
            for (const e of this.matchAllLexical(item, input, p)) next.add(e);
          }
          frontier = next;
          if (frontier.size === 0) break;
        }
        return frontier;
      }
      case "opt":
        out.add(pos);
        for (const e of this.matchAllLexical(node.inner, input, pos)) out.add(e);
        return out;
      case "rep": {
        const visited = new Set<number>([pos]);
        const queue = [pos];
        while (queue.length > 0) {
          const cur = queue.shift()!;
          for (const e of this.matchAllLexical(node.inner, input, cur)) {
            if (!visited.has(e)) {
              visited.add(e);
              queue.push(e);
            }
          }
        }
        return visited;
      }
      case "except": {
        const left = this.matchAllLexical(node.left, input, pos);
        const right = this.matchAllLexical(node.right, input, pos);
        for (const e of left) {
          if (!right.has(e)) out.add(e);
        }
        return out;
      }
    }
  }

  private matchSpecial(text: string, input: string, pos: number): number | null {
    if (pos >= input.length) return null;
    const ch = input[pos]!;
    const code = ch.charCodeAt(0);
    if (text.includes("Unicode scalar")) {
      if (isHighSurrogate(code)) {
        return pos + 1 < input.length && isLowSurrogate(input.charCodeAt(pos + 1)) ? pos + 2 : null;
      }
      if (isLowSurrogate(code)) return null;
      if (code < 0x20 || (code >= 0x7f && code <= 0x9f) || code === 0x2028 || code === 0x2029) {
        return null;
      }
      return pos + 1;
    }
    if (text.includes("horizontal tab")) return ch === "\t" ? pos + 1 : null;
    if (text.includes("newline")) {
      if (ch === "\r" && input[pos + 1] === "\n") return pos + 2;
      return ch === "\n" || ch === "\r" ? pos + 1 : null;
    }
    if (text.includes("excluding LF and CR")) return ch !== "\n" && ch !== "\r" ? pos + 1 : null;
    if (text.includes('closing "*/"')) return !(ch === "*" && input[pos + 1] === "/") ? pos + 1 : null;
    throw new Error(`Unsupported special sequence: ? ${text} ?`);
  }

  private matchNode(node: EbnfNode, input: string, pos: number, lexical: boolean, memo: Map<string, number | null>): number | null {
    if (pos < 0) return null;
    switch (node.kind) {
      case "term": {
        const start = lexical ? pos : this.skipTrivia(input, pos, memo);
        if (start < 0 || !input.startsWith(node.value, start)) return null;
        const end = start + node.value.length;
        if (!lexical && /^[a-z]+$/.test(node.value) && isIdentChar(input[end])) {
          return null;
        }
        if (!lexical && (node.value === "=" || node.value === "<" || node.value === ">") && input[end] === "=") {
          return null;
        }
        return end;
      }
      case "special":
        return this.matchSpecial(node.text, input, pos);
      case "nonterm": {
        const isLex = lexical || LEXICAL_RULES.has(node.name);
        const start = !lexical && isLex ? this.skipTrivia(input, pos, memo) : pos;
        if (start < 0) return null;
        const key = `${node.name}@${start}:${isLex ? 1 : 0}`;
        if (memo.has(key)) return memo.get(key) ?? null;
        const rule = this.rules.get(node.name);
        if (!rule) throw new Error(`Missing rule ${node.name}`);
        let res = this.matchNode(rule, input, start, isLex, memo);
        if (res !== null && !lexical && isLex) {
          const next = input[res];
          if ((node.name === "identifier" || node.name === "bool_literal") && isIdentChar(next)) {
            res = null;
          }
          if (res !== null && node.name === "identifier" && res - start > MAX_IDENTIFIER_LENGTH) {
            res = null;
          }
          if (node.name === "int_literal" && (next === "." || next === "%" || isIdentChar(next))) {
            res = null;
          }
          if (node.name === "money_literal" && (next === "%" || next === "." || isIdentChar(next))) {
            res = null;
          }
          if (node.name === "rate_literal" && isIdentChar(next)) {
            res = null;
          }
        }
        memo.set(key, res);
        return res;
      }
      case "seq": {
        let cur = pos;
        for (const item of node.items) {
          const next = this.matchNode(item, input, cur, lexical, memo);
          if (next === null) return null;
          cur = next;
        }
        return cur;
      }
      case "alt": {
        for (const item of node.items) {
          const next = this.matchNode(item, input, pos, lexical, memo);
          if (next !== null) return next;
        }
        return null;
      }
      case "opt":
        return this.matchNode(node.inner, input, pos, lexical, memo) ?? pos;
      case "rep": {
        let cur = pos;
        while (true) {
          const next = this.matchNode(node.inner, input, cur, lexical, memo);
          if (next === null || next === cur) break;
          cur = next;
        }
        return cur;
      }
      case "except": {
        const leftEnd = this.matchNode(node.left, input, pos, lexical, memo);
        if (leftEnd === null) return null;
        if (this.matchesExactSpan(node.right, input, pos, leftEnd)) {
          return null;
        }
        return leftEnd;
      }
    }
  }

  matchesFull(ruleName: string, input: string, oneOrMore = false): boolean {
    const memo = new Map<string, number | null>();
    const node: EbnfNode = oneOrMore
      ? { kind: "seq", items: [{ kind: "nonterm", name: ruleName }, { kind: "rep", inner: { kind: "nonterm", name: ruleName } }] }
      : { kind: "nonterm", name: ruleName };
    const end = this.matchNode(node, input, 0, false, memo);
    if (end === null) return false;
    const after = this.skipTrivia(input, end, memo);
    return after === input.length;
  }
}

interface Fence {
  lang: string;
  body: string;
  line: number;
}

function extractFences(markdown: string, label: string): Fence[] {
  const fences: Fence[] = [];
  const lines = markdown.split(/\r\n|\r|\n/);
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    const open = /^\s*```([A-Za-z0-9_ -]*)\s*$/.exec(line);
    if (open) {
      const lang = (open[1] ?? "").trim();
      const startLine = i + 1;
      const bodyLines: string[] = [];
      let closed = false;
      i += 1;
      while (i < lines.length) {
        if (/^\s*```\s*$/.test(lines[i]!)) {
          closed = true;
          break;
        }
        bodyLines.push(lines[i]!);
        i += 1;
      }
      if (!closed) {
        fail(`${label}:${startLine}: Unclosed fenced code block`);
      }
      fences.push({ lang, body: bodyLines.join("\n"), line: startLine });
    }
    i += 1;
  }
  return fences;
}

function stripLeadingTrivia(src: string): string {
  return src.replace(/^(\s+|\/\/[^\r\n]*(\r\n|\r|\n|$)|\/\*[\s\S]*?\*\/)+/, "");
}

function fail(msg: string): never {
  console.error(`FAIL: ${msg}`);
  process.exit(1);
}

async function main(): Promise<void> {
  const ebnfPath = resolve(ROOT, "spec/fisca.ebnf");
  const ebnfText = readFileSync(ebnfPath, "utf8");
  const rules = new EbnfMetaParser(ebnfText).parseGrammar();
  console.log(`[ok] Parsed spec/fisca.ebnf (${rules.size} rules)`);

  // 1. Check undefined references
  for (const [name, node] of rules) {
    const refs = new Set<string>();
    collectRefs(node, refs);
    for (const ref of refs) {
      if (!rules.has(ref)) {
        fail(`Rule '${name}' references undefined nonterminal '${ref}'`);
      }
    }
  }
  console.log("[ok] Zero undefined nonterminals");

  // 2. Check reachability from program and trivia
  const reachable = new Set<string>(["program", "trivia"]);
  const queue = ["program", "trivia"];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const node = rules.get(cur);
    if (!node) fail(`Missing root rule '${cur}'`);
    const refs = new Set<string>();
    collectRefs(node, refs);
    for (const ref of refs) {
      if (!reachable.has(ref)) {
        reachable.add(ref);
        queue.push(ref);
      }
    }
  }
  const unreachable = [...rules.keys()].filter((k) => !reachable.has(k));
  if (unreachable.length > 0) {
    fail(`Unreachable EBNF rules: ${unreachable.join(", ")}`);
  }
  console.log("[ok] All rules reachable from {program, trivia}");

  // 3. Check keyword parity between spec/fisca.ebnf and src/token.ts
  const kwNode = rules.get("reserved_keyword");
  if (!kwNode) fail("Missing reserved_keyword rule");
  const ebnfKeywords = new Set<string>();
  collectTerminals(kwNode, ebnfKeywords);
  const lexerKeywords = new Set(KEYWORDS.keys());
  const missingInLexer = [...ebnfKeywords].filter((k) => !lexerKeywords.has(k));
  const missingInEbnf = [...lexerKeywords].filter((k) => !ebnfKeywords.has(k));
  if (missingInLexer.length > 0 || missingInEbnf.length > 0) {
    fail(`Keyword mismatch! Missing in lexer: [${missingInLexer.join(", ")}]; missing in EBNF: [${missingInEbnf.join(", ")}]`);
  }

  const usedTerminals = new Set<string>();
  for (const [name, node] of rules) {
    if (name === "reserved_keyword") continue;
    collectTerminals(node, usedTerminals);
  }
  const unusedKw = [...ebnfKeywords].filter((k) => !usedTerminals.has(k));
  if (unusedKw.length > 0) {
    fail(`Unused reserved keywords in EBNF: ${unusedKw.join(", ")}`);
  }
  console.log(`[ok] Exact keyword parity (${ebnfKeywords.size} keywords, all actively used)`);

  // 4. Verify evaluator trivia & C1 control & 64-char self-checks
  const evaluator = new EbnfEvaluator(rules);
  if (!evaluator.matchesFull("program", "/* a */ // b\rfolio X { emit 1; }")) {
    fail("EBNF trivia rule failed on comment/CR self-check");
  }
  if (evaluator.matchesFull("program", "/* unclosed folio X {}")) {
    fail("EBNF trivia rule accepted unterminated block comment");
  }
  if (evaluator.matchesFull("string_literal", '"bad\u0085ctrl"')) {
    fail("EBNF string_literal accepted C1 control U+0085");
  }
  if (evaluator.matchesFull("identifier", "a".repeat(MAX_IDENTIFIER_LENGTH + 1))) {
    fail("EBNF identifier accepted >64 characters");
  }
  if (evaluator.matchesFull("rate_literal", "12%5")) {
    fail("EBNF rate_literal accepted trailing digit");
  }

  // 5. Verify all example .fsc files directly against ISO-EBNF AND the TypeScript compiler
  const examplesDir = resolve(ROOT, "examples");
  const exampleFiles = readdirSync(examplesDir).filter((f) => f.endsWith(".fsc")).sort();
  for (const file of exampleFiles) {
    const full = resolve(examplesDir, file);
    const src = readFileSync(full, "utf8");
    if (!evaluator.matchesFull("program", src)) {
      fail(`Example examples/${file} rejected by independent ISO-EBNF parser`);
    }
    compile(src, file);
  }
  console.log(`[ok] All ${exampleFiles.length} example .fsc files accepted by ISO-EBNF and TS compiler`);

  // 6. Verify markdown fenced code blocks across README, spec, and academic docs
  const mdFiles = [
    "README.md",
    "spec/language-reference.md",
    "docs/academic/CS26111_Fisca_Documentation.md",
  ].map((p) => resolve(ROOT, p)).filter((p) => existsSync(p));

  let checkedSnippets = 0;
  for (const mdPath of mdFiles) {
    const rel = basename(mdPath);
    const content = readFileSync(mdPath, "utf8");
    const fences = extractFences(content, rel);
    for (const fence of fences) {
      const tag = fence.lang.toLowerCase();
      if (tag === "fisca") {
        const stripped = stripLeadingTrivia(fence.body);
        if (/^folio[\s{]/.test(stripped)) {
          if (!evaluator.matchesFull("program", fence.body)) {
            fail(`${rel}:${fence.line}: \`fisca\` program rejected by ISO-EBNF`);
          }
          compile(fence.body, `${rel}:${fence.line}`);
        } else {
          if (!evaluator.matchesFull("statement", fence.body, true)) {
            fail(`${rel}:${fence.line}: \`fisca\` statement block rejected by ISO-EBNF`);
          }
          // Also verify via real lexer & parser wrapped inside a dummy folio
          parse(`folio FiscaSnippet {\n${fence.body}\n}`, `${rel}:${fence.line}`);
        }
        checkedSnippets += 1;
      } else if (tag === "fisca-stmt") {
        if (!evaluator.matchesFull("statement", fence.body, true)) {
          fail(`${rel}:${fence.line}: \`fisca-stmt\` rejected by ISO-EBNF`);
        }
        parse(`folio FiscaSnippet {\n${fence.body}\n}`, `${rel}:${fence.line}`);
        checkedSnippets += 1;
      } else if (tag === "fisca-expr") {
        if (!evaluator.matchesFull("expression", fence.body)) {
          fail(`${rel}:${fence.line}: \`fisca-expr\` rejected by ISO-EBNF`);
        }
        parse(`folio FiscaSnippet { emit ${fence.body}; }`, `${rel}:${fence.line}`);
        checkedSnippets += 1;
      } else if (tag === "fisca-invalid") {
        let wholeAccepted = true;
        try {
          if (!evaluator.matchesFull("program", fence.body)) {
            wholeAccepted = false;
          } else {
            compile(fence.body, `${rel}:${fence.line}`);
          }
        } catch {
          wholeAccepted = false;
        }
        if (wholeAccepted) {
          fail(`${rel}:${fence.line}: \`fisca-invalid\` was unexpectedly accepted`);
        }
        // Also verify every individual statement line inside the invalid block fails typecheck independently
        const innerMatch = /folio\s+[A-Za-z_][A-Za-z0-9_]*\s*\{([\s\S]*)\}/.exec(fence.body);
        if (innerMatch?.[1]) {
          const stmtLines = innerMatch[1]
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter((l) => l.length > 0 && !l.startsWith("//"));
          for (const stmtLine of stmtLines) {
            let lineErr: unknown;
            try {
              compile(`folio FiscaInvalidLine {\n${stmtLine}\n}`, `${rel}:${fence.line}`);
            } catch (err) {
              lineErr = err;
            }
            if (!lineErr) {
              fail(`${rel}:${fence.line}: line inside \`fisca-invalid\` unexpectedly compiled: ${stmtLine}`);
            }
            if (stmtLine.includes("TypeError") && !(lineErr instanceof FiscaTypeError)) {
              fail(`${rel}:${fence.line}: expected FiscaTypeError for '${stmtLine}', got ${String(lineErr)}`);
            }
          }
        }
        checkedSnippets += 1;
      }
    }
  }
  console.log(`[ok] Verified ${checkedSnippets} fenced Fisca snippets across ${mdFiles.length} markdown files`);

  // 7. Verify ALL 26 reserved keywords + representative valid/invalid identifiers
  const validIds = ["principal", "monthly_payment", "taxRate2026", "netIncome_Q1", "a", "LoanPayoff", "a".repeat(64)];
  for (const id of validIds) {
    if (!evaluator.matchesFull("identifier", id)) {
      fail(`Valid identifier '${id}' rejected by ISO-EBNF`);
    }
    const toks = tokenize(id);
    if (toks[0]?.type !== "IDENT") fail(`Valid identifier '${id}' not tokenized as IDENT`);
  }
  const invalidIds = [
    ...ebnfKeywords, // includes 'int' AND 'into'
    "2nd_quarter",
    "_hidden_fee",
    "net-income",
    "tax rate",
    "price$usd",
    "a".repeat(65),
  ];
  for (const id of invalidIds) {
    if (evaluator.matchesFull("identifier", id)) {
      fail(`Invalid identifier '${id}' was unexpectedly accepted by ISO-EBNF`);
    }
    try {
      const toks = tokenize(id);
      if (toks.length === 2 && toks[0]?.type === "IDENT") {
        fail(`Invalid identifier '${id}' was unexpectedly tokenized as IDENT`);
      }
    } catch {
      // LexError is expected for illegal characters/length
    }
  }
  console.log(`[ok] Verified valid identifiers and rejected all ${ebnfKeywords.size} keywords + malformed identifiers`);

  // 8. Verify academic documentation EBNF block & integrated sample outputs match live files
  const docPath = resolve(ROOT, "docs/academic/CS26111_Fisca_Documentation.md");
  if (existsSync(docPath)) {
    const docNorm = readFileSync(docPath, "utf8").replace(/\r\n/g, "\n");
    const loanSrc = readFileSync(resolve(ROOT, "examples/loan_payoff.fsc"), "utf8").replace(/\r\n/g, "\n").trim();
    if (!docNorm.includes(loanSrc)) {
      fail("Academic documentation Section 5.2 does not contain exact examples/loan_payoff.fsc source");
    }

    const docFences = extractFences(docNorm, "CS26111_Fisca_Documentation.md");
    for (const fence of docFences) {
      if (fence.lang.toLowerCase() === "ebnf") {
        const subRules = new EbnfMetaParser(fence.body).parseGrammar();
        for (const [rName, rNode] of subRules) {
          const canonical = rules.get(rName);
          if (!canonical) fail(`Doc line ${fence.line}: unknown EBNF rule '${rName}'`);
          if (JSON.stringify(rNode) !== JSON.stringify(canonical)) {
            fail(`Doc line ${fence.line}: EBNF rule '${rName}' differs from spec/fisca.ebnf`);
          }
        }
      }
    }

    // Scope consolidated 42-rule check specifically to Section IV (4.2) before Section V
    const sec42Start = docNorm.indexOf("### 4.2 Complete Grammar Rules");
    const sec5Start = docNorm.indexOf("## V. INTEGRATED SAMPLE PROGRAM");
    if (sec42Start < 0 || sec5Start < 0 || sec5Start <= sec42Start) {
      fail("Academic documentation missing Section 4.2 or Section V boundaries");
    }
    const sec42Text = docNorm.slice(sec42Start, sec5Start);
    for (const ruleName of rules.keys()) {
      const re = new RegExp(`^${ruleName}\\s*=`, "m");
      if (!re.test(sec42Text)) {
        fail(`Academic documentation Section 4.2 missing EBNF rule definition '${ruleName}'`);
      }
    }

    // Verify all 14 APA references in Section VII are cited in-text before Section VII
    const refSplit = docNorm.indexOf("## VII. REFERENCES");
    if (refSplit < 0) fail("Academic documentation missing Section VII. REFERENCES");
    const bodyBeforeRefs = docNorm.slice(0, refSplit);
    const expectedCitations: readonly [string, RegExp][] = [
      ["Aho et al. (2007)", /Aho et al\.,?\s*\(?2007\)?/],
      ["B\u00f6hm & Jacopini (1966)", /B\u00f6hm (?:and|&) Jacopini,?\s*\(?1966\)?/],
      ["Cowlishaw (2003)", /Cowlishaw,?\s*\(?2003\)?/],
      ["Fowler (2011)", /Fowler,?\s*\(?2011\)?/],
      ["Gosling et al. (2023)", /Gosling et al\.,?\s*\(?2023\)?/],
      ["IEEE (2019)", /IEEE\]?,?\s*\(?2019\)?/],
      ["ISO/IEC (1996)", /ISO\/IEC\]?,?\s*\(?1996\)?/],
      ["Mernik et al. (2005)", /Mernik et al\.,?\s*\(?2005\)?/],
      ["Nystrom (2021)", /Nystrom,?\s*\(?2021\)?/],
      ["Oracle (2023)", /Oracle,?\s*\(?2023\)?/],
      ["Pierce (2002)", /Pierce,?\s*\(?2002\)?/],
      ["Scott & Aldrich (2025)", /Scott (?:and|&) Aldrich,?\s*\(?2025\)?/],
      ["Sebesta (2019)", /Sebesta(?:'s)?,?\s*\(?2019\)?/],
      ["Wirth (1977)", /Wirth,?\s*\(?1977\)?/],
    ];
    for (const [label, re] of expectedCitations) {
      if (!re.test(bodyBeforeRefs)) {
        fail(`Reference citation '${label}' not found in-text before Section VII`);
      }
    }

    // Check live loan_payoff golden outputs appear verbatim in Section 5.4
    for (const runName of ["loan_payoff_approved", "loan_payoff_capped", "loan_payoff_declined"]) {
      const inPath = resolve(ROOT, `tests/fixtures/${runName}.in`);
      if (existsSync(inPath)) {
        const rawIn = readFileSync(inPath, "utf8").replace(/\r\n/g, "\n").replace(/\n$/, "");
        const inputs = rawIn.length === 0 ? [] : rawIn.split("\n");
        const result = await runWithInputs(loanSrc, inputs);
        const expected = result.stdout.trimEnd();
        if (!docNorm.includes(expected)) {
          fail(`Academic documentation Section 5.4 missing exact live output for ${runName}`);
        }
      }
    }
    console.log("[ok] Academic documentation synced verbatim with spec/fisca.ebnf, examples/loan_payoff.fsc, and live outputs");
  }

  // 9. Check zero em dashes in prose/docs
  const proseFiles = [
    "README.md",
    "CONTRIBUTING.md",
    "CODE_OF_CONDUCT.md",
    "SECURITY.md",
    "CHANGELOG.md",
    "ROADMAP.md",
    "spec/language-reference.md",
    "docs/academic/CS26111_Fisca_Documentation.md",
  ].map((p) => resolve(ROOT, p)).filter((p) => existsSync(p));
  for (const file of proseFiles) {
    const text = readFileSync(file, "utf8");
    if (text.includes("\u2014")) {
      fail(`Em dash (U+2014) found in ${basename(file)}`);
    }
  }
  console.log(`[ok] Zero em dashes across ${proseFiles.length} documentation files`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
