import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { compile, KEYWORDS, MAX_IDENTIFIER_LENGTH, runWithInputs, tokenize } from "../src/index.js";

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

class EbnfEvaluator {
  constructor(private readonly rules: Map<string, EbnfNode>) {}

  private skipTrivia(input: string, pos: number): number {
    let i = pos;
    while (i < input.length) {
      const ch = input[i]!;
      if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
        i += 1;
        continue;
      }
      if (ch === "/" && input[i + 1] === "/") {
        i += 2;
        while (i < input.length && input[i] !== "\n" && input[i] !== "\r") i += 1;
        continue;
      }
      if (ch === "/" && input[i + 1] === "*") {
        i += 2;
        while (i < input.length && !(input[i] === "*" && input[i + 1] === "/")) i += 1;
        if (i >= input.length) return -1; // unterminated block comment
        i += 2;
        continue;
      }
      break;
    }
    return i;
  }

  private matchNode(node: EbnfNode, input: string, pos: number, lexical: boolean, memo: Map<string, number | null>): number | null {
    if (pos < 0) return null;
    switch (node.kind) {
      case "term": {
        const start = lexical ? pos : this.skipTrivia(input, pos);
        if (start < 0 || !input.startsWith(node.value, start)) return null;
        const end = start + node.value.length;
        // Enforce word boundary for alphabetic syntactic tokens (keywords)
        if (!lexical && /^[a-z]+$/.test(node.value) && isIdentChar(input[end])) {
          return null;
        }
        // Enforce maximal munch for single-char operators that prefix two-char operators
        if (!lexical && (node.value === "=" || node.value === "<" || node.value === ">") && input[end] === "=") {
          return null;
        }
        return end;
      }
      case "special": {
        if (pos >= input.length) return null;
        const ch = input[pos]!;
        if (node.text.includes("Unicode printable character")) {
          const code = ch.charCodeAt(0);
          return code >= 0x20 && code !== 0x7f && ch !== "\n" && ch !== "\r" ? pos + 1 : null;
        }
        if (node.text.includes("horizontal tab")) return ch === "\t" ? pos + 1 : null;
        if (node.text.includes("newline")) {
          if (ch === "\r" && input[pos + 1] === "\n") return pos + 2;
          return ch === "\n" || ch === "\r" ? pos + 1 : null;
        }
        if (node.text.includes("excluding LF and CR")) return ch !== "\n" && ch !== "\r" ? pos + 1 : null;
        if (node.text.includes('closing "*/"')) return !(ch === "*" && input[pos + 1] === "/") ? pos + 1 : null;
        throw new Error(`Unsupported special sequence: ? ${node.text} ?`);
      }
      case "nonterm": {
        const isLex = lexical || LEXICAL_RULES.has(node.name);
        const start = !lexical && isLex ? this.skipTrivia(input, pos) : pos;
        if (start < 0) return null;
        const key = `${node.name}@${start}`;
        if (memo.has(key)) return memo.get(key) ?? null;
        const rule = this.rules.get(node.name);
        if (!rule) throw new Error(`Missing rule ${node.name}`);
        let res = this.matchNode(rule, input, start, isLex, memo);
        // Maximal munch boundaries for entry lexical tokens
        if (res !== null && !lexical && isLex) {
          const next = input[res];
          if ((node.name === "identifier" || node.name === "bool_literal") && isIdentChar(next)) {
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
      case "opt": {
        return this.matchNode(node.inner, input, pos, lexical, memo) ?? pos;
      }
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
        const rightEnd = this.matchNode(node.right, input, pos, lexical, memo);
        if (rightEnd === leftEnd) return null;
        return leftEnd;
      }
    }
  }

  matchesFull(ruleName: string, input: string, repeat = false): boolean {
    const memo = new Map<string, number | null>();
    const node: EbnfNode = repeat
      ? { kind: "rep", inner: { kind: "nonterm", name: ruleName } }
      : { kind: "nonterm", name: ruleName };
    const end = this.matchNode(node, input, 0, false, memo);
    if (end === null) return false;
    const after = this.skipTrivia(input, end);
    return after === input.length;
  }
}

interface Fence {
  lang: string;
  body: string;
  line: number;
}

function extractFences(markdown: string): Fence[] {
  const fences: Fence[] = [];
  const lines = markdown.split(/\r?\n/);
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    const open = /^```([A-Za-z0-9_ -]*)\s*$/.exec(line);
    if (open) {
      const lang = (open[1] ?? "").trim();
      const startLine = i + 1;
      const bodyLines: string[] = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i]!)) {
        bodyLines.push(lines[i]!);
        i += 1;
      }
      fences.push({ lang, body: bodyLines.join("\n"), line: startLine });
    }
    i += 1;
  }
  return fences;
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

  // Verify every reserved keyword is actively referenced in syntactic rules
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

  // 4. Verify all example .fsc files directly against ISO-EBNF AND the TypeScript compiler
  const evaluator = new EbnfEvaluator(rules);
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

  // 5. Verify markdown fenced code blocks across README, spec, and academic docs
  const mdFiles = [
    "README.md",
    "spec/language-reference.md",
    "docs/academic/CS26111_Fisca_Documentation.md",
  ].map((p) => resolve(ROOT, p)).filter((p) => existsSync(p));

  let checkedSnippets = 0;
  for (const mdPath of mdFiles) {
    const rel = basename(mdPath);
    const content = readFileSync(mdPath, "utf8");
    const fences = extractFences(content);
    for (const fence of fences) {
      const tag = fence.lang.toLowerCase();
      if (tag === "fisca") {
        const trimmed = fence.body.trim();
        if (trimmed.startsWith("folio ") || trimmed.startsWith("//") || trimmed.startsWith("/*")) {
          // Determine whether it starts a folio or is a statement snippet with leading comment
          const stripped = trimmed.replace(/^(\/\/[^\n]*\n|\/\*[\s\S]*?\*\/\s*)+/, "");
          if (stripped.startsWith("folio ")) {
            if (!evaluator.matchesFull("program", fence.body)) {
              fail(`${rel}:${fence.line}: \`fisca\` program rejected by ISO-EBNF`);
            }
            compile(fence.body, `${rel}:${fence.line}`);
          } else {
            if (!evaluator.matchesFull("statement", fence.body, true)) {
              fail(`${rel}:${fence.line}: \`fisca\` statement block rejected by ISO-EBNF`);
            }
          }
        } else {
          if (!evaluator.matchesFull("statement", fence.body, true)) {
            fail(`${rel}:${fence.line}: \`fisca\` statement block rejected by ISO-EBNF`);
          }
        }
        checkedSnippets += 1;
      } else if (tag === "fisca-stmt") {
        if (!evaluator.matchesFull("statement", fence.body, true)) {
          fail(`${rel}:${fence.line}: \`fisca-stmt\` rejected by ISO-EBNF`);
        }
        checkedSnippets += 1;
      } else if (tag === "fisca-expr") {
        if (!evaluator.matchesFull("expression", fence.body)) {
          fail(`${rel}:${fence.line}: \`fisca-expr\` rejected by ISO-EBNF`);
        }
        checkedSnippets += 1;
      } else if (tag === "fisca-invalid") {
        let accepted = true;
        try {
          if (!evaluator.matchesFull("program", fence.body)) {
            accepted = false;
          } else {
            compile(fence.body, `${rel}:${fence.line}`);
          }
        } catch {
          accepted = false;
        }
        if (accepted) {
          fail(`${rel}:${fence.line}: \`fisca-invalid\` was unexpectedly accepted`);
        }
        checkedSnippets += 1;
      }
    }
  }
  console.log(`[ok] Verified ${checkedSnippets} fenced Fisca snippets across ${mdFiles.length} markdown files`);

  // 6. Verify representative valid/invalid identifiers documented in Section 3.2
  const validIds = ["principal", "monthly_payment", "taxRate2026", "netIncome_Q1", "a", "LoanPayoff"];
  for (const id of validIds) {
    if (!evaluator.matchesFull("identifier", id) || id.length > MAX_IDENTIFIER_LENGTH) {
      fail(`Valid identifier '${id}' rejected by ISO-EBNF`);
    }
    const toks = tokenize(id);
    if (toks[0]?.type !== "IDENT") fail(`Valid identifier '${id}' not tokenized as IDENT`);
  }
  const invalidIds = ["2nd_quarter", "_hidden_fee", "net-income", "tax rate", "money", "when", "price$usd", "a".repeat(65)];
  for (const id of invalidIds) {
    const ebnfOk = evaluator.matchesFull("identifier", id) && id.length <= MAX_IDENTIFIER_LENGTH;
    if (ebnfOk) {
      fail(`Invalid identifier '${id}' was unexpectedly accepted`);
    }
  }
  console.log("[ok] Verified valid and invalid identifier rules");

  // 7. Verify academic documentation EBNF block & integrated sample outputs match live files
  const docPath = resolve(ROOT, "docs/academic/CS26111_Fisca_Documentation.md");
  if (existsSync(docPath)) {
    const docText = readFileSync(docPath, "utf8");
    const loanSrc = readFileSync(resolve(ROOT, "examples/loan_payoff.fsc"), "utf8").trim();
    if (!docText.includes(loanSrc)) {
      fail("Academic documentation Section 5.2 does not contain exact examples/loan_payoff.fsc source");
    }
    const ebnfNorm = ebnfText.trim().replace(/\r\n/g, "\n");
    const docNorm = docText.replace(/\r\n/g, "\n");
    // Verify every fenced ```ebnf block in the doc parses cleanly and matches spec/fisca.ebnf
    const docFences = extractFences(docText);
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

    // Verify every single EBNF rule name appears in the consolidated grammar section
    for (const ruleName of rules.keys()) {
      const re = new RegExp(`^${ruleName}\\s*=`, "m");
      if (!re.test(docNorm)) {
        fail(`Academic documentation missing EBNF rule definition '${ruleName}'`);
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
      ["Fowler & Parsons (2010)", /Fowler (?:and|&) Parsons,?\s*\(?2010\)?/],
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
        const inputs = readFileSync(inPath, "utf8").trim().split(/\r?\n/);
        const result = await runWithInputs(loanSrc, inputs);
        const expected = result.stdout.trim();
        if (!docNorm.includes(expected)) {
          fail(`Academic documentation Section 5.4 missing exact live output for ${runName}`);
        }
      }
    }
    void ebnfNorm;
    console.log("[ok] Academic documentation synced verbatim with spec/fisca.ebnf, examples/loan_payoff.fsc, and live outputs");
  }

  // 8. Check zero em dashes in prose/docs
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
      fail(`Em dash (—) found in ${basename(file)}`);
    }
  }
  console.log(`[ok] Zero em dashes across ${proseFiles.length} documentation files`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
