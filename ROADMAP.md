# Fisca Roadmap

Fisca v0.1 keeps the grammar compact (42 rules, 26 keywords) so every syntactic and semantic guarantee is easy to audit and verify. Planned releases build on that foundation without breaking deterministic base-10 semantics.

## v0.2 - Expressiveness & Composability
- User-defined pure `rule` functions with explicit parameter and return types.
- Optional `on cap { ... }` handler blocks on `until ... cap ...` loops.
- Numeric grouping underscores (`1_000_000.00`) and explicit `round(value, scale, mode)` helpers.
- Compound assignment sugar (`+=`, `-=`) and deterministic string formatting.

## v0.3 - Multi-Currency & Structured Data
- Explicit ISO 4217 currency tags (`money<PHP>`, `money<USD>`) that reject adding mismatched currencies without an explicit FX `rate` conversion.
- Immutable `record` types and fixed-type `list<T>` collections for batch ledger reconciliation.
- Module `import` statements for sharing verified policy rules across folios.

## v0.4 - Tooling & Portable Runtimes
- Language Server Protocol (LSP) server and VS Code syntax highlighting (`fisca.tmLanguage.json`).
- Browser-based WebAssembly / TypeScript playground for sharing executable rules.
- Optional Rust bytecode VM core with WASM, JVM, and Python bindings for high-throughput backend embedding.
