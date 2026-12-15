# Fisca v0.1 End-to-End Implementation Plan

**Goal:** Design, implement, mechanically verify, document, and publish **Fisca v0.1** (`.fsc`), an original, deterministic, statically typed, base-10 Domain-Specific Structured Imperative programming language for financial calculations and auditable business rules, satisfying 100% of the UST CICS **CS 26111 - Programming Languages** final project rubric while shipping as a real, usable open-source GitHub repository (`r-bug-r/fisca`).

**Architecture:** `spec/fisca.ebnf` (ISO/IEC 14977) is the single source of truth for Fisca's syntax. A zero-runtime-dependency TypeScript reference compiler/interpreter (`Decimal` backed by `BigInt` -> `Lexer` -> `LL(1) Parser` -> `Static Typechecker` -> `Tree-Walk Interpreter` -> `CLI`) implements the exact specification. An automated verification script (`scripts/verify-ebnf.ts`) parses `spec/fisca.ebnf` directly to validate reachability, keyword parity, and every `.fsc` file and documentation snippet, while `scripts/build-docs.ts` pulls `spec/fisca.ebnf`, `examples/loan_payoff.fsc`, and live interpreter outputs directly from disk to produce the formatted Markdown and Century Gothic `.docx` (exported to `.pdf` via Microsoft Word COM and audited visually).

**Tech Stack:**
- **Language / Runtime:** TypeScript 5.x (strict mode) targeting Node.js 22+ ESM, **zero runtime dependencies** (`BigInt` for exact base-10 arithmetic).
- **Testing:** Node.js built-in `node:test` and `node:assert/strict` (plus `tsx` for running TypeScript tests/scripts or compiled `dist/`).
- **Documentation Generation:** `docx` (devDependency) for programmatic OOXML generation + Microsoft Word COM (`WINWORD.EXE`) for exact Century Gothic PDF export + PyMuPDF/Word rendering check for visual audit.
- **Repository & CI:** Git + GitHub (`gh` CLI), MIT License, GitHub Actions CI (Node 20 & 22), feature-branch PR workflow (`quality-pr`).

---

## 1. Locked Language Specification Summary (Fisca v0.1)

- **Name & Extension:** `Fisca` (`.fsc`), from Latin *fiscus* (treasury, root of *fiscal*).
- **Paradigm:** External Domain-Specific Language (DSL) with a **Structured Imperative** core (single-entry/single-exit blocks, no `goto`, no `break`/`continue`).
- **Program Structure:** `folio Identifier { statement* }` (supports `//` line comments and `/* ... */` non-nested block comments).
- **Built-in Types (5 exact primitives, zero binary float):**
  - `money`: exact base-10 decimal, quantized to 2 fractional digits via IEEE 754 `roundTiesToEven` (banker's rounding) on literals, assignments, and `money`-producing `*`/`/`. Literals require a decimal point (e.g., `1250.00`).
  - `rate`: exact base-10 ratio/percentage, quantized to 8 fractional digits (`10^-8`) via `roundTiesToEven` when scale exceeds 8. Literals end with `%` (e.g., `6%`, `5.25%`, `0.5%`).
  - `int`: exact signed whole integer (arbitrary precision via `BigInt`, no silent overflow).
  - `bool`: `true` or `false` (no truthy/falsy coercion).
  - `text`: UTF-8 string literal supporting `\"`, `\\`, `\n`, `\t`.
- **Variable Declarations (Section 3.1):** Explicit static typing, mandatory initialization, explicit mutability:
  - Mutable: `set balance: money = 10000.00;`
  - Immutable: `fix vat_rate: rate = 12.0%;`
  - Reassignment (mutable only): `balance = balance - payment;`
  - Lexical block scoping; redeclaration and variable shadowing in inner scopes are static errors.
- **Identifiers & Keywords (Section 3.2):**
  - Starts with ASCII letter (`a-z`, `A-Z`); continues with ASCII letter, digit (`0-9`), or `_`.
  - Case-sensitive; max length 64 characters (enforced by lexer); cannot match any reserved keyword.
  - **26 reserved keywords (all lowercase, zero unused):** `and`, `bool`, `by`, `cap`, `cycle`, `else`, `emit`, `false`, `fix`, `folio`, `from`, `int`, `into`, `mod`, `money`, `not`, `or`, `otherwise`, `rate`, `read`, `set`, `text`, `to`, `true`, `until`, `when`.
- **Input & Output (Section 3.3):**
  - Input: `read identifier;` or `read "Prompt: " into identifier;` (writes prompt without newline, parses trimmed line strictly against declared static type, rejects `fix` targets statically).
  - Output: `emit expr, expr, ...;` (evaluates left-to-right, formats deterministically without implicit separator spaces, appends `\n`).
- **Operators, Dimensional Safety & Precedence (Section 3.4):**
  1. Primary / Grouping: `( expr )`, literals, identifiers
  2. Exponentiation: `^` (right-associative; `int ^ int -> int`, `rate ^ int -> rate`, exponent `>= 0`)
  3. Unary arithmetic: `-`, `+` (right-associative prefix; `money`, `rate`, `int`)
  4. Multiplicative: `*`, `/`, `mod` (left-associative; `mod` avoids conflict with `%` rate suffix; `money * money` rejected statically; `money / money -> rate`; `int / int` truncates toward zero)
  5. Additive: `+`, `-` (left-associative; `text + text` concatenates; no mixed numeric/text coercion)
  6. Relational: `==`, `!=`, `<`, `<=`, `>`, `>=` (non-associative; ordering operators apply to `money`, `rate`, `int` only)
  7. Logical NOT: `not` (right-associative prefix; sits below relational so `not a == b` means `not (a == b)`)
  8. Logical AND: `and` (left-associative, short-circuiting)
  9. Logical OR: `or` (left-associative, short-circuiting)
- **Conditional Statements (Section 3.5):**
  - `when expr { ... } else when expr { ... } otherwise { ... }` (conditions must be `bool`; mandatory braces eliminate dangling-else ambiguity; no parens required around condition; strictly LL(1)).
- **Two Distinct Iteration Constructs (Section 3.6):**
  - **Construct A - `cycle` (Definite, Count-Controlled):** `cycle id from expr to expr [ by expr ] { ... }`. Bounds and optional step (default `1`) are evaluated once (`int`); `step == 0` is a runtime error; `id` is an immutable loop-scoped `int`; inclusive pre-test (`<=` if `step > 0`, `>=` if `step < 0`).
  - **Construct B - `until ... cap ...` (Indefinite, Condition-Controlled Bounded):** `until expr cap expr { ... }`. `cap` evaluates once (`int`, `< 0` is a runtime error). Pre-test stops cleanly when `expr` is `true` OR when iteration count reaches `cap` (deterministic total termination, preventing infinite unpayable-loan loops).
- **Integrated Sample Program (Section V):** `examples/loan_payoff.fsc` (*Tiered Micro-Loan Eligibility and Payoff Simulator*), exercising `fix`/`set`, all 5 types, `read ... into ...`, `emit`, `+`, `-`, `*`, `/`, `mod`, `^`, relational & logical operators, `when / else when / otherwise`, AND **both** `cycle` and `until ... cap ...`.

---

## 2. File Layout (`fisca/`)

```text
fisca/
  .editorconfig
  .gitignore
  .github/
    workflows/ci.yml
    ISSUE_TEMPLATE/bug_report.md
    ISSUE_TEMPLATE/feature_request.md
    pull_request_template.md
  CHANGELOG.md
  CODE_OF_CONDUCT.md
  CONTRIBUTING.md
  LICENSE
  README.md
  ROADMAP.md
  SECURITY.md
  package.json
  tsconfig.json
  tsconfig.build.json
  spec/
    fisca.ebnf
    language-reference.md
  src/
    ast.ts
    cli.ts
    decimal.ts
    errors.ts
    index.ts
    interpreter.ts
    lexer.ts
    parser.ts
    token.ts
    typechecker.ts
  examples/
    hello_fisca.fsc
    loan_payoff.fsc
    ph_income_tax.fsc
    quarterly_payroll.fsc
    savings_goal.fsc
  tests/
    decimal.test.ts
    lexer.test.ts
    parser.test.ts
    typechecker.test.ts
    interpreter.test.ts
    examples.test.ts
    cli.test.ts
    fixtures/
      loan_payoff_approved.in / .out
      loan_payoff_capped.in / .out
      loan_payoff_declined.in / .out
      ph_income_tax.in / .out
      savings_goal.in / .out
      quarterly_payroll.in / .out
      hello_fisca.out
  scripts/
    verify-ebnf.ts
    build-docs.ts
    export-pdf.ps1
  docs/
    plans/2026-12-15-fisca-end-to-end.md
    academic/
      CS26111_Fisca_Documentation.md
      CS26111_Fisca_Documentation.docx
      CS26111_Fisca_Documentation.pdf
```

---

## 3. Execution Tasks & Verification Gates

### Task 1: Workspace & Repository Bootstrap
- Create the `fisca/` repository root, initialize git on `main` with minimal bootstrap commit (`LICENSE`, `.gitignore`, `.editorconfig`, stub `README.md`).
- Create and switch to feature branch `feat/fisca-v0.1` (per `quality-pr`).
- Save this plan to `docs/plans/2026-12-15-fisca-end-to-end.md`.
- Write `package.json`, `tsconfig.json`, `tsconfig.build.json`, install devDependencies (`typescript`, `@types/node`, `tsx`, `docx`).
- **Gate:** `npm install` succeeds cleanly; `node_modules` ignored by git; zero runtime dependencies in `package.json`.

### Task 2: Authoritative ISO/IEC 14977 EBNF Grammar (`spec/fisca.ebnf`)
- Write `spec/fisca.ebnf` organized into the exact 7 subsections required by Section IV of the documentation template.
- Keep strictly LL(1) with explicit operator precedence layers (levels 1-9), lexical rules, and zero undefined or unreachable nonterminals.
- Write `spec/language-reference.md` summarizing developer-facing syntax and semantics.
- **Gate:** Manual LL(1) check + verified mechanically in Task 6.

### Task 3: Core Arithmetic, Errors, Tokens, Lexer & AST (TDD)
- Implement `src/errors.ts` (line/column span + source-snippet caret formatting).
- Implement `src/decimal.ts` (`BigInt`-backed exact base-10 `Decimal`, `roundHalfEven`, `fromString`, `fromRateString`, arithmetic, `pow`, `cmp`, `formatMoney`, `formatRate`).
- Implement `src/token.ts` (exact 26 `KEYWORDS` map) and `src/lexer.ts` (comments, escapes, 64-char identifier limit, `money`/`rate`/`int` literals, strict error recovery messages).
- Implement `src/ast.ts` (typed AST nodes with `Span`).
- Write `tests/decimal.test.ts` (including `0.10 + 0.20 == 0.30`, banker's rounding ties `.005`, `.015`, `.025`, `.035`, negatives, division-by-zero, `rate` scale-8 rounding) and `tests/lexer.test.ts`.
- **Gate:** `npm test` fails before implementation (TDD check) and passes 100% after.

### Task 4: Recursive-Descent Parser (`src/parser.ts`) (TDD)
- Implement `src/parser.ts` mapping 1-to-1 to every nonterminal in `spec/fisca.ebnf`.
- Enforce non-associative relational operators, right-associative `^`, `not` below relational, `else when` chaining, `otherwise` ordering, `read` optional prompt + `into`, `cycle` optional `by`, and mandatory `cap` on `until`.
- Write `tests/parser.test.ts` covering valid constructs, precedence trees, associativity, and invalid syntax rejection.
- **Gate:** Parser tests pass 100%.

### Task 5: Static Typechecker, Interpreter, Public API & CLI (TDD)
- Implement `src/typechecker.ts` (scoped symbol tables, no shadowing/redeclaration, `fix` immutability, dimensional operator matrix, `read` target check, `when`/`until` boolean checks, `cycle` immutable `int` counter + `int` bounds, `cap` `int` check).
- Implement `src/interpreter.ts` (pluggable async/sync I/O, deterministic left-to-right evaluation, short-circuit `and`/`or`, single evaluation of `cycle` bounds & `cap`, zero-step / negative-cap / negative-exponent / div-by-zero errors, soft-bounded `until ... cap ...`, strict typed `read` parsing).
- Implement `src/index.ts` and `src/cli.ts` (`run`, `check`, `ast`, `tokens`, `eval`, `--version`, `--help`, non-zero exit codes with formatted diagnostics).
- Write `tests/typechecker.test.ts`, `tests/interpreter.test.ts`, and `tests/cli.test.ts`.
- **Gate:** Full `typecheck`, `build`, and `test` pass 100%.

### Task 6: Examples, Golden Fixtures & Independent EBNF/Doc Verifier
- Author `examples/hello_fisca.fsc`, `examples/loan_payoff.fsc`, `examples/ph_income_tax.fsc`, `examples/quarterly_payroll.fsc`, and `examples/savings_goal.fsc`.
- Create deterministic golden `.in` / `.out` test fixtures (including 3 runs for `loan_payoff.fsc`: approved, capped, declined) and `tests/examples.test.ts`.
- Build `scripts/verify-ebnf.ts`:
  - Independently parses `spec/fisca.ebnf` (ISO/IEC 14977).
  - Checks: zero undefined nonterminals, zero unreachable nonterminals, exact 1-to-1 keyword sync with `src/token.ts`.
  - Runs an independent backtracking/memoized ISO-EBNF parser over every `.fsc` file in `examples/` AND every fenced `fisca` block in `docs/academic/CS26111_Fisca_Documentation.md` (plus checks `fisca-stmt` / `fisca-expr` blocks against their target rule).
  - Confirms every documented `fisca-invalid` / `fisca-invalid-id` example is rejected.
  - Executes `examples/loan_payoff.fsc` with the 3 documented input runs and verifies Section 5.4 expected outputs match byte-for-byte.
  - Verifies zero em dashes (`—`) in prose/docs and zero unexpected broken formatting.
- **Gate:** `npm run verify:spec` and `npm test` pass with 0 warnings/failures.

### Task 7: CS 26111 Academic Documentation (Markdown, DOCX & PDF)
- Write `scripts/build-docs.ts` generating both:
  - `docs/academic/CS26111_Fisca_Documentation.md`
  - `docs/academic/CS26111_Fisca_Documentation.docx`
- Strictly enforce `Final Project.pdf` & `Final Project Documentation.pdf`:
  - **Century Gothic**, **11 pt** body text, **1.5 line spacing**, **1-inch margins** on all sides (US Letter), Consolas 9.5 pt for shaded EBNF/code blocks, running header & `Page X of Y` footer (suppressed on Cover Page via `differentFirstPageHeaderFooter`).
  - Exact 8 sections + Cover Page (with clean template placeholders `[Complete Name]`, `[Course/Section]`, `[Group Number]`, `[Instructor's Name]`).
  - Pull `spec/fisca.ebnf`, `examples/loan_payoff.fsc`, and live interpreter outputs directly from disk.
  - Use all 14 verified APA 7th Edition references (Aho et al., 2007; Böhm & Jacopini, 1966; Cowlishaw, 2003; Fowler & Parsons, 2010; Gosling et al., 2023; IEEE, 2019; ISO/IEC, 1996; Mernik et al., 2005; Nystrom, 2021; Oracle, 2023; Pierce, 2002; Scott & Aldrich, 2025; Sebesta, 2019; Wirth, 1977), every single one cited in-text.
  - Natural, concise academic prose with zero em dashes.
- Write `scripts/export-pdf.ps1` using Microsoft Word COM (`WINWORD.EXE`) to export `CS26111_Fisca_Documentation.pdf`, then write an OOXML property audit script confirming `Century Gothic`, `11pt`, `1.5` line spacing, `1440` twip margins, zero broken XML, and zero `ShadingType.SOLID`.
- **Gate:** DOCX builds, OOXML audit passes, Word exports PDF cleanly, and `npm run verify:spec` passes against the generated docs.

### Task 8: Open-Source Community Files & Adversarial Audit
- Write full `README.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `CHANGELOG.md`, `ROADMAP.md`, `.github/workflows/ci.yml`, and GitHub issue/PR templates.
- Run a thorough automated + subagent audit:
  1. Render PDF pages to PNGs (via Word/Edge headless or Python Pillow/PowerShell) and inspect layout for orphan headings, clipped tables, overflow, and cover-page polish (delegating bulk image inspection to a subagent so the main context stays fast).
  2. Rubric-by-rubric checklist audit (100/100 points across all 7 criteria).
  3. Adversarial check for grammar/doc drift, edge cases, secrets, em dashes, and citation completeness (every in-text citation in Section VII and vice versa).
- Fix any findings and re-run `npm run check` (`typecheck` + `build` + `test` + `verify:spec`).

### Task 9: GitHub Open-Source Repository & Pull Request
- Verify `r-bug-r/fisca` availability (fall back to `r-bug-r/fisca-lang` if taken).
- Run `git status`, `git diff --stat`, and clean commit(s) on `feat/fisca-v0.1`.
- Create **public** GitHub repository via `gh repo create` (user explicitly requested open-source) with description and topics (`programming-language`, `dsl`, `fintech`, `decimal-arithmetic`, `ebnf`, `interpreter`, `typescript`).
- Push `main` (bootstrap) and `feat/fisca-v0.1`, open a detailed PR via `gh pr create` using the `quality-pr` template with exact command evidence, and wait for GitHub Actions CI to finish green.
- Stop at the merge gate (do not auto-merge) and deliver a crisp, thorough summary with clickable links, verification results, PR link, and the exact cover-page / group-member placeholders to fill in before uploading to Google Drive.

---

## 4. Known Scope Boundaries (v0.1 vs Future Roadmap)
- Intentionally deferred to `ROADMAP.md` (v0.2+) to keep v0.1's EBNF tight, provably consistent, and easy to grade: user-defined functions/rules, records/lists, explicit ISO-4217 currency tags (`PHP`, `USD`), `on cap` handlers, `import` modules, numeric `_` separators, LSP/VS Code extension, and Rust/WASM native core.
- Placeholder fields (`[Complete Name]`, `[Course/Section]`, `[Group Number]`, `[Instructor's Name]`) are left clearly marked so no guessed personal data is fabricated or pushed to a public repo.
