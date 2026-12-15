# Changelog

All notable changes to Fisca will be documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-15

### Added
- Authoritative ISO/IEC 14977 EBNF grammar (`spec/fisca.ebnf`) with 25 token-level LL(1) syntactic rules and 17 lexical rules (42 total), plus 26 active lowercase reserved keywords.
- Exact base-10 `Decimal` engine backed by `BigInt` (`src/decimal.ts`) with IEEE 754 `roundTiesToEven` rounding, negative-zero normalization, and single-step exact division.
- Lexer (`src/lexer.ts`), typed AST (`src/ast.ts`), LL(1) recursive-descent parser (`src/parser.ts`), dimensional static typechecker (`src/typechecker.ts`), and deterministic tree-walk interpreter (`src/interpreter.ts`).
- Public Node.js/TypeScript embedding API (`src/index.ts`) and CLI (`src/cli.ts`) supporting `run`, `check`, `ast`, `tokens`, and `eval`.
- Five runnable example folios under `examples/` with golden `.in`/`.out` snapshot tests and principal-conservation invariant checks.
- Independent ISO/IEC 14977 EBNF meta-parser and documentation verifier (`scripts/verify-ebnf.ts`).
- Language reference (`spec/language-reference.md`) and generated CS 26111 documentation (`docs/academic/CS26111_Fisca_Documentation.{md,docx,pdf}`).
