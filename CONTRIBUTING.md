# Contributing to Fisca

Thank you for helping improve Fisca. The repository uses `spec/fisca.ebnf` as the single source of truth for syntax, so keep grammar changes, the parser, tests, and documentation in sync.

## Local Setup

1. Install **Node.js 20.11+**.
2. Clone the repository and install dependencies:
   ```bash
   git clone https://github.com/r-bug-r/fisca.git
   cd fisca
   npm install
   ```
3. Run the full verification suite:
   ```bash
   npm run check
   ```

## Workflow

1. Create a feature branch from `main` (for example, `feat/numeric-separators` or `fix/rate-formatting`).
2. If changing syntax, update `spec/fisca.ebnf` first, then update `src/lexer.ts`, `src/parser.ts`, and `spec/language-reference.md`.
3. Write or update tests under `tests/` covering both valid cases and expected errors.
4. Keep `dependencies` in `package.json` empty (zero runtime dependencies).
5. Run `npm run check` and ensure all checks pass before opening a pull request.
6. If editing academic documentation sources under `scripts/doc-content-*.ts`, regenerate files via `npm run docs:build`, audit with `python3 scripts/audit-docx.py` (or `python` on Windows), and re-export the PDF via `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/export-pdf.ps1`.

## Design Principles

- Never introduce binary floating-point arithmetic into `money` or `rate` evaluation.
- Preserve strict LL(1) parsability and zero unused reserved keywords.
- Prefer deterministic runtime errors or static checks over silent coercion or undefined behavior.
