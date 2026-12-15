# Fisca

[![CI](https://github.com/r-bug-r/fisca/actions/workflows/ci.yml/badge.svg)](https://github.com/r-bug-r/fisca/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Node.js >= 20.11](https://img.shields.io/badge/node-%3E%3D20.11.0-brightgreen.svg)](https://nodejs.org/)
[![Zero Runtime Deps](https://img.shields.io/badge/dependencies-0-blue.svg)](./package.json)

**Fisca** (`.fsc`, from Latin *fiscus*, treasury) is a deterministic, statically typed, base-10 programming language for financial calculations and auditable business rules.

It ships with an ISO/IEC 14977 EBNF grammar, a zero-dependency TypeScript reference interpreter and CLI, and an automated spec verifier that checks every example and fenced Fisca snippet against the formal grammar.

## Why Fisca?

General-purpose languages make it surprisingly easy to ship subtle financial bugs:

- **Binary float drift:** `0.1 + 0.2 === 0.30000000000000004`. Fisca has **no binary floats**; `money` and `rate` are exact base-10 decimals backed by `BigInt` with IEEE 754 `roundTiesToEven` (banker's rounding) and single-step exact division.
- **Percentage-scale confusion:** `rate` uses native percentage literals (`5.25%` stores `0.0525`), so you never multiply currency by `5.25` instead of `0.0525`. Modulo uses the keyword `mod` to eliminate ambiguity with `%`.
- **Dimensionless math:** Static type checking rejects `money * money` (squared currency) and `text + money` before execution starts, while `money / money` produces a `rate`.
- **Accidental mutation:** Policy constants use `fix` (immutable) and running state uses `set` (mutable). Every variable requires explicit initialization, and variable shadowing is disallowed.
- **Runaway billing loops:** Condition-driven loops use `until <condition> cap <limit> { ... }`, making a termination bound mandatory so negative-amortization loans (where interest exceeds payment) halt cleanly instead of hanging forever.

## Quick Example

```fisca
folio LoanPreview {
    fix annual_rate: rate = 6%;
    fix monthly_rate: rate = annual_rate / 12;
    fix fee_rate: rate = 1.5%;

    set principal: money = 50000.00;
    set payment: money = 5000.00;
    set balance: money = principal;

    emit "Origination Fee: ", principal * fee_rate;

    cycle month from 1 to 3 {
        set interest: money = balance * monthly_rate;
        balance = balance + interest - payment;
        when month mod 3 == 0 {
            emit "Month ", month, " [Q1] | Balance: ", balance;
        } otherwise {
            emit "Month ", month, " | Balance: ", balance;
        }
    }
}
```

## Getting Started

Requires **Node.js 20.11+**.

```bash
git clone https://github.com/r-bug-r/fisca.git
cd fisca
npm install
npm run build
```

Run an example folio:

```bash
node dist/cli.js run examples/hello_fisca.fsc
node dist/cli.js run examples/loan_payoff.fsc --input tests/fixtures/loan_payoff_approved.in
```

### CLI Commands

```text
fisca run <file.fsc> [--input <file>] [--prompts]   Execute a Fisca folio
fisca check <file.fsc>                              Lex, parse, and typecheck without running
fisca ast <file.fsc>                                Print validated AST as JSON
fisca tokens <file.fsc>                             Print token stream as JSON
fisca eval <code> [--input <file>] [--prompts]      Execute inline Fisca source
fisca --version                                     Print version
fisca --help                                        Show this help message
```

### Embedding in TypeScript / Node.js

```ts
import { readFileSync } from "node:fs";
import { runWithInputs } from "./dist/index.js"; // or "fisca" once published

const source = readFileSync("examples/ph_income_tax.fsc", "utf8");
const result = await runWithInputs(source, ["650000.00"]);
console.log(result.stdout);
```

## Language At a Glance

- **Paradigm:** External DSL with a structured imperative core (25 token-level LL(1) syntactic rules and 17 lexical rules, 42 total; 26 active lowercase reserved keywords).
- **Primitive Types:** `money` (2-decimal exact), `rate` (up to 8-decimal exact ratio), `int` (arbitrary-precision signed integer), `bool` (`true` / `false`), `text` (Unicode string).
- **Conditionals:** `when <bool> { ... } else when <bool> { ... } otherwise { ... }` (mandatory braces eliminate dangling-else ambiguity).
- **Iteration:** `cycle i from 1 to 12 [by 3] { ... }` (definite, immutable counter) and `until <bool> cap <int> { ... }` (indefinite, bounded termination).
- **Full Spec:** See [`spec/fisca.ebnf`](./spec/fisca.ebnf) and [`spec/language-reference.md`](./spec/language-reference.md).

## Verification & Development

```bash
npm run typecheck    # Strict TypeScript check
npm run build        # Compile src/ -> dist/ (.js + .d.ts)
npm test             # Unit, integration, CLI, and golden snapshot tests
npm run verify:spec  # Independent ISO/IEC 14977 EBNF parser & doc sync check
npm run docs:build   # Regenerate CS 26111 Markdown & formatted DOCX docs
npm run check        # Run typecheck + build + test + verify:spec
```

## Repository Layout

```text
spec/            Authoritative ISO/IEC 14977 EBNF grammar & language reference
src/             Zero-dependency runtime (Decimal, lexer, parser, typechecker, interpreter, CLI)
examples/        Runnable sample folios (hello_fisca, loan_payoff, ph_income_tax, savings_goal, quarterly_payroll)
tests/           node:test suites and golden .in/.out fixtures
scripts/         Independent EBNF verifier, DOCX/Markdown builder, OOXML audit, PDF export
docs/academic/   UST CICS CS 26111 documentation (Markdown, DOCX, PDF)
```

## Origin & Roadmap

Fisca v0.1 originated as a final language-design project for **CS 26111 (Programming Languages)** at the University of Santo Tomas (CICS), designed from the ground up to grow into a lightweight, embeddable open-source financial rules engine. See [`ROADMAP.md`](./ROADMAP.md) for planned v0.2+ features (user-defined `rule` functions, ISO 4217 currency tags, `on cap` handlers, records, LSP/VS Code support, and a Rust/WASM core).

## Contributing & License

Contributions are welcome. Read [`CONTRIBUTING.md`](./CONTRIBUTING.md) and [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md) before opening a pull request. Released under the [MIT License](./LICENSE).
