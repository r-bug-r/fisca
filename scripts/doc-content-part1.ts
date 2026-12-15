import type { DocBlock } from "./doc-blocks.js";

export type EbnfSliceFn = (sectionNumber: number) => string;

export function buildPart1(sliceSection: EbnfSliceFn): DocBlock[] {
  return [
    // =========================================================================
    // I. INTRODUCTION
    // =========================================================================
    { kind: "h1", text: "I. INTRODUCTION", pageBreak: true },

    { kind: "h2", text: "1.1 Background of the Proposed Programming Language" },
    {
      kind: "p",
      text: "Modern software runs on general-purpose programming languages such as Java, Python, and JavaScript. While these languages excel at broad engineering tasks, their default design choices create recurring hazards in financial and business-rule software. Most notably, binary floating-point arithmetic defined by the base-2 formats of the Institute of Electrical and Electronics Engineers (IEEE, 2019) cannot represent common decimal fractions such as 0.10 or 0.20 exactly, producing well-known discrepancies where `0.1 + 0.2` evaluates to `0.30000000000000004` (Cowlishaw, 2003). In billing, payroll, tax assessment, and loan amortization, even a single-cent rounding drift erodes audit integrity.",
    },
    {
      kind: "p",
      text: "A second recurring problem is rule opacity. Business logic governing loan eligibility, tiered taxes, and repayment schedules is frequently buried inside verbose application boilerplate or duplicated across fragile spreadsheets. Domain-specific languages (DSLs) address this gap by providing compact, domain-aligned notation that both developers and domain reviewers can read directly (Fowler, 2011). **Fisca** (file extension `.fsc`) is a purpose-built language for exact financial computation and auditable business rules. It embeds base-10 arithmetic, percentage rates, explicit mutability, dimensional type safety, and bounded loop termination directly into its core syntax and semantics, drawing inspiration from Java's discipline of explicit static typing and exact decimal calculation without renaming an existing language's keywords.",
    },

    { kind: "h2", text: "1.2 Language Name and Meaning" },
    {
      kind: "bullets",
      items: [
        "**Name of the language:** **Fisca** (source file extension: `.fsc`; command-line tool: `fisca`; version `0.1.0`).",
        "**Meaning or inspiration behind the name:** *Fisca* is derived from the Latin word *fiscus*, historically referring to the woven basket or public treasury used to hold state funds and the etymological root of the modern English word *fiscal*.",
        "**Reason for choosing the name:** The name is short, phonetic, and globally recognizable, directly communicating the language's focus on public and private financial reckoning, ledger discipline, and auditable policy computation. It also remains distinct from existing language names so the specification and its reference runtime can be maintained independently as an open-source project on GitHub.",
      ],
    },

    { kind: "h2", text: "1.3 Purpose and Objectives" },
    {
      kind: "p",
      text: "The main purpose of Fisca is to provide a compact, deterministic, and human-auditable language in which financial policies and calculations remain exact by default, safe against unit and mutation errors, and guaranteed to terminate.",
    },
    {
      kind: "bullets",
      items: [
        "**Problem addressed:** General-purpose languages expose financial rules to binary floating-point rounding drift, accidental unit mixing (such as multiplying two currency amounts or passing a whole number `6` instead of `0.06` for a 6% rate), implicit type coercions, accidental mutation of policy constants, and unbounded `while` loops (for example, negative amortization where a monthly payment is smaller than accrued monthly interest).",
        "**Primary application:** Authoring, verifying, and executing deterministic financial calculations and auditable business rules, including loan amortization, tiered tax brackets, payroll withholding, pricing/fee policies, and compound savings projections.",
        "**Intended users:** Software engineers building fintech or enterprise backends, financial analysts and auditors reviewing executable policy code (Mernik et al., 2005), payroll and HR teams or small-business tool builders, and computer science students and educators studying deterministic language design.",
        "**Main objectives:** (1) Guarantee exact base-10 arithmetic with deterministic IEEE 754 round-half-to-even rounding; (2) separate immutable policy parameters (`fix`) from mutable calculation state (`set`); (3) enforce dimensional type safety statically before execution; (4) eliminate runaway iteration via mandatory bounded loop caps (`until ... cap ...`); and (5) maintain a concise, token-level LL(1) ISO/IEC 14977 EBNF grammar paired with a reference implementation having zero runtime dependencies.",
      ],
    },

    { kind: "h2", text: "1.4 Target Users and Applications" },
    {
      kind: "p",
      text: "Because Fisca is parsed, typechecked, and executed deterministically without hidden platform dependencies, it supports both standalone command-line execution and direct embedding inside JavaScript/TypeScript host services. Table 1 summarizes the primary user groups and application domains.",
    },
    {
      kind: "table",
      caption: "Table 1. Target Users, Industries, and Representative Fisca Applications",
      headers: ["Target Group", "Industry / Context", "Representative Use Cases"],
      widths: [2400, 2400, 4560],
      rows: [
        ["Backend & Fintech Engineers", "Banking, lending, payments, SaaS billing", "Isolating loan eligibility, interest accrual, fee rules, and invoice calculations from host application boilerplate."],
        ["Financial Analysts & Auditors", "Accounting, compliance, risk assurance", "Reading, verifying, and reproducing deterministic tax, withholding, and reconciliation outputs line by line."],
        ["Payroll, HR & SMB Builders", "Small businesses, enterprises, cooperatives", "Encoding progressive withholding brackets, quarterly contribution schedules, and small-business net-pay tools."],
        ["CS Students & Educators", "Higher education, programming languages (PL) courses", "Studying an accessible, complete, token-level LL(1) language backed by a formally checked EBNF grammar and readable interpreter."],
      ],
    },

    // =========================================================================
    // II. PROGRAMMING PARADIGM AND DESIGN RATIONALE
    // =========================================================================
    { kind: "h1", text: "II. PROGRAMMING PARADIGM AND DESIGN RATIONALE" },

    { kind: "h2", text: "2.1 Selected Programming Paradigm" },
    {
      kind: "p",
      text: "Fisca follows a **Domain-Specific Language (DSL) with a Structured Imperative Core** (formally classified as an *external, statically typed, deterministic, structured imperative DSL*).",
    },
    {
      kind: "bullets",
      items: [
        "Imperative (selected as execution core)",
        "Domain-Specific (selected as primary language category)",
        "Functional, Logical, and Object-Oriented (not selected as primary paradigms in v0.1; pure side-effect-free expressions and encapsulation cues inform readability without adding OOP boilerplate)",
      ],
    },

    { kind: "h2", text: "2.2 Description of the Selected Paradigm" },
    {
      kind: "p",
      text: "As a **domain-specific language**, Fisca trades universal applicability for high expressive precision inside a focused problem domain, following the external-DSL pattern in which the language owns an independent grammar, lexer, parser, and semantic analyzer rather than piggybacking on host-language syntax (Fowler, 2011; Mernik et al., 2005). In Fisca, domain concepts such as `money`, `rate`, `folio`, `cycle`, and bounded `until ... cap ...` are first-class syntactic constructs rather than add-on library calls.",
    },
    {
      kind: "p",
      text: "As a **structured imperative** language, Fisca models computation as an ordered sequence of explicit state transitions over named, typed memory locations (Scott & Aldrich, 2025; Sebesta, 2019). Consistent with the structured programming theorem established by Böhm and Jacopini (1966), all control flow in Fisca is restricted to **sequence**, **selection** (`when`), and **iteration** (`cycle` and `until ... cap ...`). Unstructured jumps such as `goto`, as well as abrupt exit statements (`break` and `continue`), are intentionally omitted in v0.1 so every block maintains single-entry, single-exit semantics that simplify both static analysis and human auditing (Aho et al., 2007). Notably, while the Böhm and Jacopini theorem attains Turing completeness through *unbounded* iteration, Fisca v0.1 deliberately omits recursion and bounds every `until` loop with a mandatory `cap`. This makes Fisca v0.1 a **total (always-terminating, non-Turing-complete)** domain-specific language: a defining design characteristic for financial rule engines where guaranteed termination outweighs arbitrary general-purpose computation.",
    },

    { kind: "h2", text: "2.3 Design Rationale" },
    {
      kind: "p",
      text: "A purely functional or logical paradigm works well for declarative constraints, yet financial workflows such as amortizing a loan or accumulating payroll across quarters are naturally described and audited step by step: compute period interest, add it to the running balance, subtract the payment, and record the resulting entry. A structured imperative core matches how accountants already trace ledgers on paper, while the DSL wrapper eliminates the ceremony of general-purpose object-oriented languages (Fowler, 2011; Mernik et al., 2005).",
    },
    {
      kind: "p",
      text: "Evaluated against Sebesta's (2019) four language evaluation criteria, Fisca prioritizes **reliability** and **readability** above syntactic brevity:",
    },
    {
      kind: "bullets",
      items: [
        "**Readability:** A compact set of 26 lowercase reserved keywords (every one actively used in the grammar), explicit `set`/`fix` mutability markers, natural `when`/`otherwise` branching, and native `5.25%` rate literals allow domain reviewers to read rules without decoding cryptic operator symbols.",
        "**Writability:** Expressing exact interest in Java requires importing and calling verbose `BigDecimal` methods such as `balance.multiply(annualRate).setScale(2, RoundingMode.HALF_EVEN)` (Gosling et al., 2023; Oracle, 2023). Fisca reduces this to `balance * annual_rate` while preserving the same exact base-10 semantics and strict static typing.",
        "**Reliability:** Static checks catch mismatches before execution begins: static type checking (Pierce, 2002), mandatory variable initialization, forbidden shadowing, strict dimensional rules (rejecting `money * money`), and mandatory braces around blocks. At runtime, strict typed input parsing and mandatory `cap` limits on `until` loops catch malformed input and prevent infinite iteration.",
        "**Cost (Learning and Maintenance):** Developers familiar with Java, TypeScript, or Python learn Fisca's 42-rule grammar in minutes. The reference interpreter is written in TypeScript with zero runtime dependencies and verified directly against `spec/fisca.ebnf`, lowering long-term maintenance cost.",
      ],
    },
    {
      kind: "table",
      caption: "Table 2. Comparison of Fisca v0.1 with Established Languages",
      headers: ["Design Dimension", "Fisca v0.1", "Java SE 21", "Python 3", "SQL"],
      widths: [2060, 2100, 1800, 1700, 1700],
      fontSizePt: 9.5,
      rows: [
        ["Category / Paradigm", "External DSL (Structured Imperative)", "General-purpose OOP / Imperative", "General-purpose Multi-paradigm", "Declarative Query DSL"],
        ["Default Decimal Precision", "Exact base-10 `money` & `rate`", "Binary `double`; `BigDecimal` opt-in", "Binary `float`; `Decimal` opt-in", "`DECIMAL`/`NUMERIC` (schema-level)"],
        ["Percentage Literals", "Native (`5.25%` -> `rate`)", "None", "None", "None"],
        ["Typing & Initialization", "Explicit static; init required", "Explicit static; locals checked", "Dynamic; implicit declaration", "Static per column; nullable"],
        ["Dimensional Safety", "`money * money` rejected statically", "Not enforced on `BigDecimal`", "Not enforced on `Decimal`", "Not enforced on `DECIMAL`"],
        ["Infinite-Loop Guard", "Mandatory `cap` on `until`", "None", "None", "Limited (recursive CTE depth)"],
      ],
    },

    // =========================================================================
    // III. LANGUAGE DESIGN AND SPECIFICATIONS
    // =========================================================================
    { kind: "h1", text: "III. LANGUAGE DESIGN AND SPECIFICATIONS" },
    {
      kind: "p",
      text: "Every executable Fisca file defines a single named **`folio`** (analogous to an accounting ledger sheet) using the form `folio Name { ... }`. Simple statements terminate with a semicolon (`;`), compound bodies require curly braces (`{ ... }`), single-line comments begin with `//`, and non-nested block comments are enclosed in `/* ... */`. Throughout this section, informal **Syntax** templates use `<placeholder>` for required elements, `[ ... ]` for optional clauses, `|` for alternatives, and `...` for repetition; **EBNF Grammar** boxes present exact formal ISO/IEC 14977 productions; and **Explanation** / **Execution Behavior** describe semantics (what happens at check time and runtime). Every EBNF block is extracted directly from `spec/fisca.ebnf`, and every fenced Fisca code listing in this document is mechanically parsed against that grammar.",
    },

    // 3.1 Variable Declaration
    { kind: "h2", text: "3.1 Variable Declaration" },
    {
      kind: "p",
      text: "Fisca uses **explicit, statically typed variable declarations** with **explicit mutability** and **mandatory initialization**. Implicit declarations (such as assigning to an unintroduced variable in Python) are forbidden because a single typo would silently introduce a new zeroed or misaligned variable in a financial calculation (Scott & Aldrich, 2025; Sebesta, 2019). Every variable must specify one of two mutability keywords: **`set`** for mutable state (such as a running balance or counter) or **`fix`** for an immutable binding (such as a policy fee rate or tax threshold). Once bound, a `fix` identifier cannot be reassigned or targeted by `read`. (The sole header-introduced binding is the immutable `int` counter introduced automatically by a `cycle` statement header, detailed in Section 3.6A.)",
    },
    {
      kind: "table",
      caption: "Table 3. Built-in Primitive Data Types in Fisca v0.1",
      headers: ["Type", "Internal Representation", "Literal Syntax", "Example Literals", "Formatted Output (`emit`)"],
      widths: [880, 2920, 2160, 1620, 1780],
      fontSizePt: 9.5,
      allowBreak: true,
      rows: [
        ["`money`", "Exact base-10 decimal, quantized to 2 decimals via `roundTiesToEven`", "Digits with mandatory `.` and fractional digits", "`0.00`, `1500.50`, `250000.00`", "Fixed 2 decimals (`1500.50`)"],
        ["`rate`", "Exact base-10 ratio, scale up to 8 decimals (10<sup>-8</sup>) via `roundTiesToEven`", "Digits, optional `.digits`, mandatory `%` suffix", "`6%`, `5.25%`, `0.5%`, `100%`", "Minimal percentage (`6%`, `5.25%`)"],
        ["`int`", "Exact signed arbitrary-precision whole integer (no overflow wraparound)", "One or more ASCII digits", "`0`, `12`, `360`", "Base-10 integer (`12`)"],
        ["`bool`", "Strict logical truth value (no truthy/falsy coercion)", "Keyword `true` or `false`", "`true`, `false`", "`true` or `false`"],
        ["`text`", "Immutable Unicode string (UTF-16 units in the JS/TS runtime)", "Double-quoted; escapes `\\\"`, `\\\\`, `\\n`, `\\t`", "`\"Prime\"`, `\"\"`", "Unquoted string content"],
      ],
    },
    { kind: "p", text: "**Syntax:**" },
    {
      kind: "code",
      lang: "text",
      title: "Variable Declaration and Reassignment Syntax",
      code: "(set | fix) <identifier> : <type_name> = <expression>;\n<identifier> = <expression>;   // Reassignment (mutable 'set' variables only)",
    },
    { kind: "p", text: "**EBNF Grammar:**" },
    {
      kind: "code",
      lang: "ebnf",
      code: sliceSection(1),
    },
    { kind: "p", text: "**Examples:**" },
    {
      kind: "code",
      lang: "fisca-stmt",
      title: "Valid Variable Declarations and Reassignment",
      code: `fix vat_rate: rate = 12.0%;
fix max_loan: money = 500000.00;
fix grace_days: int = 15;
set balance: money = 10000.00;
set is_approved: bool = false;
set status_label: text = "Pending Review";

// Reassigning a mutable 'set' variable
balance = balance - 2500.00;
is_approved = true;`,
    },
    { kind: "p", text: "**Explanation (Semantics):**" },
    {
      kind: "bullets",
      items: [
        "**Static type checking and binding:** Before execution starts, the typechecker evaluates the initializer expression in the *current scope prior to binding the new identifier* (so `set x: int = x;` is rejected, while `set a: int = 1; set b: int = a;` succeeds) and verifies that its static type matches `<type_name>` identically. No implicit widening or narrowing conversions occur (for example, `set x: money = 10;` is rejected; `10.00` must be written) (Pierce, 2002).",
        "**Exact base-10 rounding:** All `money` values use exact decimal arithmetic backed by arbitrary-precision integers, eliminating base-2 representation error (Cowlishaw, 2003; Oracle, 2023). Monetary literals with one fractional digit are zero-padded (`12.5` becomes `12.50`), whereas leading- or trailing-dot forms (`.50`, `10.`) are invalid lexically and must be written `0.50` and `10.00`. Literals with more than two fractional digits and `money`-producing multiplications or divisions are quantized to two decimal places using IEEE 754 `roundTiesToEven` (banker's rounding), which rounds exact halfway ties to the nearest even digit (for example, `0.005` becomes `0.00` and `0.015` becomes `0.02`) to eliminate upward bias over thousands of transactions (IEEE, 2019). Negative zero (`-0.00`) is normalized to `0.00`.",
        "**Rate scaling:** Writing `5.25%` creates a `rate` holding the exact numeric ratio `0.0525`, preventing the common defect of multiplying currency by `5.25` instead of `0.0525`. Rate literals with more than 6 fractional percentage digits (more than 8 decimal ratio digits) are rounded to scale 8 via `roundTiesToEven`.",
        "**Reassignment (`assign_stmt`):** An assignment `<identifier> = <expression>;` requires that `<identifier>` already be declared in the current or an enclosing scope, be mutable (`set`, not `fix` and not an immutable `cycle` loop counter), and receive an expression whose static type matches the binding's declared type identically. At runtime, the existing binding is updated in place without introducing a new variable.",
        "**Implications and trade-offs (explicit vs. implicit):** Requiring explicit static declarations with `set`/`fix` and mandatory initialization brings concrete benefits: typos are caught statically before execution, every variable's domain type and mutability are visible inline to auditors, uninitialized or null values cannot exist, and dimensional type checking works without whole-program inference. The intentional trade-off is slightly higher verbosity (lower writability): authors must initialize variables such as `set principal: money = 0.00;` before reading input, write `10.00` instead of `10`, forego local type inference, and decide `set` versus `fix` upfront. For financial rules, Fisca explicitly favors reliability and audit clarity over terse keystrokes (Sebesta, 2019).",
        "**Lexical scoping and no shadowing:** Every `{ ... }` block introduces a new lexical scope. Variables declared inside a block are destroyed when the block exits. Redeclaring an identifier in the same scope *or* shadowing an identifier from an enclosing scope is a static error, preventing accidental masking of outer financial totals. Note that a `folio` name resides in its own top-level unit namespace separate from local variables.",
      ],
    },

    // 3.2 Identifier Naming Rules
    { kind: "h2", text: "3.2 Identifier Naming Rules" },
    {
      kind: "bullets",
      items: [
        "**Allowed characters:** ASCII letters (`a`-`z`, `A`-`Z`), ASCII digits (`0`-`9`), and the underscore character (`_`).",
        "**First character requirement:** Must begin with an ASCII letter (`a`-`z`, `A`-`Z`). Leading digits and leading underscores are prohibited.",
        "**Case sensitivity:** Fisca is **case-sensitive** (following Java and modern statically typed languages; Gosling et al., 2023). Thus, `taxRate` and `taxrate` refer to distinct bindings, and `Set` is a valid identifier whereas lowercase `set` is a reserved keyword. By convention, `snake_case` is recommended for variables and constants, and `PascalCase` for `folio` names.",
        "**Reserved keywords:** Fisca defines exactly **26 lowercase reserved keywords** (Table 4). None may be used as an identifier. Every single reserved keyword appears actively in the grammar.",
        "**Additional naming restrictions:** (1) Maximum length of **64 characters**, enforced lexically to keep reports and diagnostics readable; (2) no whitespace, hyphens (`-`), currency symbols (`$`), dots (`.`), or percentage signs (`%`); (3) no shadowing of enclosing-scope identifiers.",
      ],
    },
    { kind: "p", text: "**EBNF Grammar:**" },
    {
      kind: "code",
      lang: "ebnf",
      code: sliceSection(2),
    },
    {
      kind: "table",
      caption: "Table 4. Complete List of 26 Reserved Keywords in Fisca v0.1",
      headers: ["Category", "Keywords", "Count"],
      widths: [2400, 5860, 1100],
      alignments: ["left", "left", "center"],
      rows: [
        ["Program Unit", "`folio`", "1"],
        ["Declarations", "`set`, `fix`", "2"],
        ["Primitive Types", "`money`, `rate`, `int`, `bool`, `text`", "5"],
        ["Boolean Literals", "`true`, `false`", "2"],
        ["Input / Output", "`read`, `into`, `emit`", "3"],
        ["Word Operators", "`mod`, `and`, `or`, `not`", "4"],
        ["Conditionals", "`when`, `else`, `otherwise`", "3"],
        ["Iteration", "`cycle`, `from`, `to`, `by`, `until`, `cap`", "6"],
        ["**Total**", "All 26 keywords actively used (zero unused reserved words)", "**26**"],
      ],
    },
    { kind: "p", text: "**Valid Identifiers:**" },
    {
      kind: "p",
      text: "The six examples `principal`, `monthly_payment`, `taxRate2026`, `netIncome_Q1`, `LoanPayoff`, and `a` satisfy every lexical rule.",
    },
    { kind: "p", text: "**Invalid Identifiers:**" },
    {
      kind: "p",
      text: "The examples `2nd_quarter`, `_hidden_fee`, `net-income`, `tax rate`, `money` / `when`, `price$usd`, and a 65-character name are all rejected (Table 5 details each valid and invalid case).",
    },
    {
      kind: "table",
      caption: "Table 5. Valid and Invalid Identifier Examples",
      headers: ["Identifier", "Status", "Explanation"],
      widths: [2300, 1200, 5860],
      fontSizePt: 10,
      rows: [
        ["`principal`", "Valid", "Begins with a lowercase ASCII letter and uses only letters."],
        ["`monthly_payment`", "Valid", "Uses recommended `snake_case` with internal underscore."],
        ["`taxRate2026`", "Valid", "Starts with a letter; mixes uppercase letters and digits."],
        ["`netIncome_Q1`", "Valid", "Combines letters, digits, and underscore cleanly."],
        ["`LoanPayoff`", "Valid", "Follows `PascalCase` convention for a `folio` name."],
        ["`a`", "Valid", "Single ASCII letter meets minimum length of 1 character."],
        ["`2nd_quarter`", "Invalid", "Begins with a digit; identifiers must start with an ASCII letter."],
        ["`_hidden_fee`", "Invalid", "Begins with an underscore; leading underscores are disallowed."],
        ["`net-income`", "Invalid", "Contains `-`, which is parsed as the subtraction operator."],
        ["`tax rate`", "Invalid", "Contains whitespace, splitting it into two tokens (`rate` is also a reserved keyword)."],
        ["`money` / `when`", "Invalid", "Matches a lowercase reserved keyword."],
        ["`price$usd`", "Invalid", "Contains currency symbol `$`, which is not a permitted character."],
        ["`aaa...a` (65 chars)", "Invalid", "Exceeds the 64-character lexical length limit."],
      ],
    },
    {
      kind: "p",
      text: "**Rationale:** Every naming constraint reinforces readability, portability, and parser simplicity (Sebesta, 2019). Requiring an **initial ASCII letter** separates numeric literals (such as `2026`) cleanly from identifiers. Restricting identifiers to **ASCII-only** characters prevents Unicode homoglyph spoofing (visually identical letters from different scripts) in audited financial code and guarantees cross-platform portability. Allowing **internal underscores** (`_`) supports readable multi-word names without conflicting with subtraction (`-`), currency symbols (`$`), or rate suffixes (`%`), while forbidding **leading underscores** avoids obscure internal-name conventions (like `__tmp`). **Case sensitivity** gives uniform, locale-independent lookup matching Java (Gosling et al., 2023); its classic readability caveat (confusing `taxRate` and `taxrate`) is mitigated by the `snake_case` convention. The **64-character maximum length** keeps diagnostics, tables, and audit logs readable while avoiding arbitrary truncation (Sebesta, 2019). Finally, **strictly reserving all 26 keywords** eliminates ambiguous statements such as `when when == true`, and **forbidding shadowing** prevents inner blocks from silently masking outer balances.",
    },

    // 3.3 Input and Output Statements
    { kind: "h2", text: "3.3 Input and Output Statements" },
    { kind: "h3", text: "A. Input Statement (`read`)" },
    { kind: "p", text: "**Syntax:**" },
    {
      kind: "code",
      lang: "text",
      code: 'read <identifier>;\nread "<prompt>" into <identifier>;',
    },
    { kind: "p", text: "**EBNF Grammar:**" },
    {
      kind: "code",
      lang: "ebnf",
      code: 'input_stmt       = "read" , [ string_literal , "into" ] , identifier , ";" ;',
    },
    { kind: "p", text: "**Examples:**" },
    {
      kind: "code",
      lang: "fisca-stmt",
      code: `set principal: money = 0.00;
set annual_rate: rate = 0%;
set term_months: int = 0;

read principal;
read "Enter annual interest rate (e.g., 6.5%): " into annual_rate;
read "Enter loan term in months: " into term_months;`,
    },
    { kind: "p", text: "**Explanation (Semantics):**" },
    {
      kind: "p",
      text: "The `read` statement accepts one line of text from the active input stream (standard input by default) and stores it into an already-declared **mutable** (`set`) variable. Reading into an undeclared identifier, a `fix` constant, or an immutable `cycle` loop counter is rejected statically before execution. If an optional prompt string is supplied, it must be a literal `string_literal` (not a `text` variable or expression) so the parser can dispatch `STRING_LITERAL` versus `IDENT` with one token of lookahead. During interactive execution, the runtime displays the prompt without a trailing newline before reading the line (the CLI suppresses prompts in piped or `--input` batch mode unless `--prompts` is passed). Leading and trailing whitespace are trimmed, and the text is parsed strictly against the target variable's declared static type:",
    },
    {
      kind: "table",
      caption: "Table 6. Strict Runtime Input Parsing Rules for `read`",
      headers: ["Target Type", "Accepted Input Pattern", "Valid Example", "Rejected Example"],
      widths: [1400, 3560, 2250, 2150],
      fontSizePt: 10,
      rows: [
        ["`money`", "Optional `-`, digits, optional `.digits` (whole numbers like `500` accepted for input convenience; leading `+` rejected); quantized to 2 decimals via `roundTiesToEven`", "`15000.50`, `500`, `-25.00`", "`$500`, `+500`, `1,000`, `abc`"],
        ["`rate`", "Optional `-`, digits, optional `.digits`, mandatory trailing `%` (leading `+` rejected); rounded to scale 8 via `roundTiesToEven` if >6 fractional `%` digits", "`6%`, `10.5%`, `0.25%`", "`6.5` (no `%`), `+6%`, `6 %`"],
        ["`int`", "Optional `-`, ASCII digits only (leading `+` rejected)", "`12`, `0`, `-3`", "`12.0`, `+12`, `twelve`"],
        ["`bool`", "Exact lowercase `true` or `false`", "`true`, `false`", "`TRUE`, `yes`, `1`"],
        ["`text`", "Trimmed line text (may be empty)", "`Prime Client`", "None (only EOF fails)"],
      ],
    },
    {
      kind: "p",
      text: "If the input stream reaches end-of-file (EOF) unexpectedly or the value violates the target type's pattern, Fisca halts deterministically with a `RuntimeError` reporting the exact line and expected type rather than storing a default `0` or corrupting subsequent balances.",
    },

    { kind: "h3", text: "B. Output Statement (`emit`)" },
    { kind: "p", text: "**Syntax:**" },
    {
      kind: "code",
      lang: "text",
      code: "emit <expression> [, <expression> ...];",
    },
    { kind: "p", text: "**EBNF Grammar:**" },
    {
      kind: "code",
      lang: "ebnf",
      code: 'output_stmt      = "emit" , expression , { "," , expression } , ";" ;',
    },
    { kind: "p", text: "**Examples:**" },
    {
      kind: "code",
      lang: "fisca-stmt",
      code: `// Assumes principal, annual_rate, and is_approved were declared above
emit "=== Loan Summary ===";
emit "Principal: ", principal, " | Rate: ", annual_rate;
emit "Approved: ", is_approved, " | Fee: ", principal * 1.5%;`,
    },
    { kind: "p", text: "**Explanation (Semantics):**" },
    {
      kind: "p",
      text: "The `emit` statement accepts one or more comma-separated expressions (at least one is required). Expressions are evaluated strictly from **left to right**, ensuring deterministic behavior even when formatting complex calculations. Each value is converted to its canonical textual form (Table 3: `money` always displays two fractional digits such as `750.00`; `rate` displays as a percentage with redundant trailing fractional zeros trimmed such as `6%` or `5.25%`; `int` renders base-10 digits; `bool` renders `true` or `false`; `text` renders unquoted characters with escapes resolved). Formatted pieces are concatenated directly with **no hidden separator spaces** (giving authors full control over punctuation and alignment) and terminated by a single newline (`\\n`). Supporting multiple arguments in `emit` removes the need for implicit string-plus-number coercion while keeping output statements concise.",
    },

    // 3.4 Operators
    { kind: "h2", text: "3.4 Arithmetic, Relational, and Logical Operators" },
    {
      kind: "p",
      text: "Fisca supports arithmetic, relational, and logical operators across its five primitive types. Because `text + money` is forbidden and `money * money` is dimensionally meaningless, every operator obeys a strict static type signature (Pierce, 2002). Table 7 catalogs all 17 expression operators supported by Fisca (19 rows showing overloaded `+` and `/` separately), Table 8 specifies precedence and associativity, and Table 9 defines the complete dimensional type matrix. Note that **`=`** is intentionally **not** an expression operator in Fisca: it is a statement-level initialization/assignment token restricted to `var_decl` and `assign_stmt` (Section 3.1). Separating `=` from the expression equality operator `==` forbids chained assignments (`a = b = 0`) and eliminates classic C-style bugs such as `when x = 5` (Sebesta, 2019).",
    },
    {
      kind: "table",
      caption: "Table 7. Arithmetic, Relational, and Logical Operators in Fisca v0.1",
      headers: ["Operator Category", "Symbol / Keyword", "Meaning", "Example", "Result"],
      widths: [1620, 1380, 2680, 2320, 1360],
      fontSizePt: 9.5,
      rows: [
        ["Arithmetic", "`+`", "Addition (or `text` concatenation)", "`0.10 + 0.20`", "`0.30`"],
        ["Arithmetic", "`+` (`text`)", "String concatenation (`text + text`)", "`\"Tier: \" + \"Prime\"`", "`\"Tier: Prime\"`"],
        ["Arithmetic", "`-`", "Subtraction", "`500.00 - 125.50`", "`374.50`"],
        ["Arithmetic", "`*`", "Multiplication (dimension-safe)", "`1000.00 * 5.25%`", "`52.50`"],
        ["Arithmetic", "`/`", "Division (`money / money` -> `rate`)", "`250.00 / 1000.00`", "`25%`"],
        ["Arithmetic", "`/` (`int`)", "Integer division (truncates toward zero)", "`-7 / 2`", "`-3`"],
        ["Arithmetic", "`mod`", "Integer remainder (dividend sign)", "`14 mod 3` / `-7 mod 3`", "`2` / `-1`"],
        ["Arithmetic", "`^`", "Exponentiation (non-negative `int` exp)", "`105% ^ 2`", "`110.25%`"],
        ["Arithmetic (Unary)", "`+`", "Unary numeric identity", "`+250.00`", "`250.00`"],
        ["Arithmetic (Unary)", "`-`", "Unary numeric negation", "`-250.00`", "`-250.00`"],
        ["Relational", "`==`", "Equal to (same type)", "`0.10 + 0.20 == 0.30`", "`true`"],
        ["Relational", "`!=`", "Not equal to (same type)", "`\"Prime\" != \"Declined\"`", "`true`"],
        ["Relational", "`<`", "Less than (ordered numeric)", "`400.00 < 500.00`", "`true`"],
        ["Relational", "`<=`", "Less than or equal to", "`100.00 <= 0.00`", "`false`"],
        ["Relational", "`>`", "Greater than (ordered numeric)", "`780 > 700`", "`true`"],
        ["Relational", "`>=`", "Greater than or equal to", "`750 >= 750`", "`true`"],
        ["Logical", "`not`", "Logical negation (`bool`)", "`not false`", "`true`"],
        ["Logical", "`and`", "Short-circuit logical conjunction", "`780 >= 750 and true`", "`true`"],
        ["Logical", "`or`", "Short-circuit logical disjunction", "`0.00 <= 0.00 or false`", "`true`"],
      ],
    },
    {
      kind: "p",
      text: "**Precedence and Associativity:** **Operator precedence** determines which operator is grouped first when two adjacent operators occupy *different* levels (a lower level number in Table 8 binds more tightly, so `1 + 2 * 3` groups as `1 + (2 * 3)`). **Associativity** determines grouping when adjacent operators occupy the *same* level: *left-to-right* evaluates `(a op b) op c`, *right-to-left* evaluates `a op (b op c)`, and *non-associative* rejects unparenthesized chaining altogether. Non-logical binary operators evaluate their operands deterministically from left to right.",
    },
    {
      kind: "table",
      caption: "Table 8. Operator Precedence and Associativity (1 = Highest, 9 = Lowest)",
      headers: ["Level", "Operators", "Associativity", "Grouping / Associativity Example"],
      widths: [780, 2400, 1680, 4500],
      fontSizePt: 10,
      alignments: ["center", "left", "left", "left"],
      rows: [
        ["1", "`( expr )`, literals, identifiers", "N/A", "`(1 + 2) * 3` (`9`)"],
        ["2", "`^` (exponentiation)", "Right-to-left", "`2 ^ 3 ^ 2` -> `2 ^ (3 ^ 2)` (`512`)"],
        ["3", "Unary `-`, `+`", "Right-to-left", "`--5` -> `-(-5)` (`5`); `-2 ^ 2` -> `-(2 ^ 2)` (`-4`)"],
        ["4", "`*`, `/`, `mod`", "Left-to-right", "`100 / 10 * 2` -> `(100 / 10) * 2` (`20`)"],
        ["5", "`+`, `-`", "Left-to-right", "`10.00 - 3.00 - 2.00` -> `(10.00 - 3.00) - 2.00` (`5.00`)"],
        ["6", "`==`, `!=`, `<`, `<=`, `>`, `>=`", "Non-associative", "`a < b < c` is rejected (use `a < b and b < c`)"],
        ["7", "`not`", "Right-to-left", "`not not true` -> `not (not true)`; `not a == b` -> `not (a == b)`"],
        ["8", "`and`", "Left-to-right", "`a and b and c` -> `(a and b) and c`"],
        ["9", "`or`", "Left-to-right", "`a or b or c` -> `(a or b) or c`"],
      ],
    },
    {
      kind: "table",
      caption: "Table 9. Static Type-Compatibility Matrix for Binary and Unary Operators",
      headers: ["Operator(s)", "Allowed Operand Type(s) -> Result Type", "Rounding / Runtime Rules"],
      widths: [1420, 3820, 4120],
      fontSizePt: 9.5,
      rows: [
        ["`+`", "`money + money -> money`; `rate + rate -> rate`; `int + int -> int`; `text + text -> text`", "Exact (scale-8 ceiling preserved for `rate`). No `text + money`."],
        ["`-`", "`money - money -> money`; `rate - rate -> rate`; `int - int -> int`", "Exact (scale-8 ceiling preserved for `rate`); `-0.00` normalized to `0.00`."],
        ["Unary `+`, `-`", "`money -> money`; `rate -> rate`; `int -> int`", "`+` is numeric identity; `-` negates sign (`-0.00` normalized to `0.00`)."],
        ["`*`", "`money * rate`, `rate * money`, `money * int`, `int * money -> money`; `rate * int`, `int * rate`, `rate * rate -> rate`; `int * int -> int`", "`money` rounded to 2 decimals; `rate` to 8 decimals (`roundTiesToEven`). `money * money` is statically rejected."],
        ["`/`", "`money / int -> money`; `money / money -> rate`; `rate / int -> rate`; `int / int -> int`", "Single-step exact division with `roundTiesToEven` (no double rounding). `int / int` truncates toward zero. Zero divisor raises `RuntimeError`."],
        ["`mod`", "`int mod int -> int`", "Remainder preserving dividend sign; zero divisor raises `RuntimeError`."],
        ["`^`", "`int ^ int -> int`; `rate ^ int -> rate`", "Exponent must be `>= 0` (else `RuntimeError`); by convention `0 ^ 0 == 1` and `0% ^ 0 == 100%`. During `rate ^ int`, any intermediate product exceeding 16 fractional decimal digits is rounded to 16 fractional decimal digits via `roundTiesToEven`, then the final result is rounded to 8 decimals. Unary signs on an exponent require parentheses (e.g., `2 ^ (+2)` succeeds; `2 ^ (-1)` parses and raises `RuntimeError`). Runtime guards cap `int ^ int` results at 1,000,000 bits and `rate ^ int` at exponent 1,000,000 and 1,000,000 integer-part bits."],
        ["`==`, `!=`", "`T op T -> bool` for any matching primitive `T`", "Numeric equality compares mathematical value (`6% == 6.00%` is `true`)."],
        ["`<`, `<=`, `>`, `>=`", "`T op T -> bool` where `T` in `{money, rate, int}`", "Ordered numeric types only; same type on both sides."],
        ["`not`, `and`, `or`", "`bool -> bool` / `bool op bool -> bool`", "`and`/`or` short-circuit left to right."],
      ],
    },
    { kind: "p", text: "**EBNF Grammar:**" },
    {
      kind: "code",
      lang: "ebnf",
      code: sliceSection(4),
    },
    {
      kind: "p",
      text: "**Key Design Choices:** (1) **Using `mod` instead of `%`:** Because `%` denotes a `rate` literal suffix (`12%`), assigning modulo to the keyword `mod` prevents lexical conflict and parser ambiguity. (2) **Non-associative relational operators:** Disallowing chained expressions like `1 < 2 < 3` avoids subtle bugs (such as comparing a boolean to an integer in C) and forces explicit `and` logic (Sebesta, 2019). (3) **Placing `not` below relational operators:** Writing `not balance == 0.00` parses as `not (balance == 0.00)` rather than a type error `(not balance) == 0.00`. (4) **Exponentiation tighter than unary sign:** Following standard mathematics and Python, `-2 ^ 2` evaluates to `-(2 ^ 2)` (`-4`), and because `power` recurses into `power` (which begins with `primary`, not `unary`), signed exponents require explicit parentheses (`2 ^ (+2)` or `2 ^ (-1)`). (5) **Short-circuit logical evaluation:** In `d != 0 and 10 / d == 2`, the right operand is skipped whenever `d != 0` is `false`, guarding safely against division by zero (Nystrom, 2021). (6) **Single-step exact division:** Fisca performs decimal division via scaled integer quotient and remainder in one step (`roundTiesToEven`), preventing double-rounding anomalies (IEEE, 2019).",
    },
    { kind: "p", text: "**Examples:**" },
    {
      kind: "code",
      lang: "fisca-stmt",
      title: "Valid Expression Examples",
      code: `// Assumes count: int and total: money are declared above
set interest: money = 50000.00 * (6% / 12);          // 250.00 (money)
set effective_rate: rate = 72500.00 / 650000.00;     // 11.153846% (rate)
set growth: rate = (100% + 6%) ^ 2 - 100%;           // 12.36% (rate)
set is_quarter_end: bool = 6 mod 3 == 0;             // true (bool)
set safe_check: bool = count != 0 and total / count > 100.00;`,
    },
    {
      kind: "code",
      lang: "fisca-invalid",
      title: "Invalid Expressions Rejected Statically",
      code: `folio InvalidOps {
    set bad_area: money = 100.00 * 50.00; // TypeError: cannot multiply money by money
    set bad_mix: money = 10.00 + 5%;      // TypeError: cannot add money and rate
}`,
    },

    // 3.5 Conditional Statements
    { kind: "h2", text: "3.5 Conditional Statements" },
    { kind: "p", text: "**Syntax:**" },
    {
      kind: "code",
      lang: "text",
      code: "when <condition> {\n    <statements>\n} [else when <condition> {\n    <statements>\n} ...] [otherwise {\n    <statements>\n}]",
    },
    { kind: "p", text: "**EBNF Grammar:**" },
    {
      kind: "code",
      lang: "ebnf",
      code: sliceSection(5),
    },
    { kind: "p", text: "**Execution Behavior:**" },
    {
      kind: "p",
      text: "Every condition expression in a `when` or `else when` clause **must** have static type `bool`; Fisca does not coerce numbers or strings into booleans. When execution reaches a conditional statement:",
    },
    {
      kind: "numbered",
      items: [
        "The initial `when` condition is evaluated. If it is **`true`**, its `{ ... }` block executes inside a new lexical scope, and all remaining `else when` and `otherwise` branches are skipped.",
        "If it is **`false`**, each optional `else when` condition is evaluated sequentially from top to bottom. The **first** branch whose condition evaluates to **`true`** executes, and all subsequent branches are skipped.",
        "If every `when` and `else when` condition evaluates to **`false`**, the optional `otherwise` block executes (if present). If `otherwise` is omitted, control proceeds directly to the statement following the conditional construct.",
      ],
    },
    {
      kind: "p",
      text: "**Why no parentheses or braceless blocks?** Because `{` cannot appear inside any Fisca expression, omitting parentheses around `<condition>` keeps `when` strictly LL(1) while improving visual clarity. Simultaneously, requiring `{ ... }` around every branch completely eliminates the classic **dangling-else ambiguity** present in C and Java (Aho et al., 2007; Sebesta, 2019). Using `otherwise` (rather than bare `else {`) cleanly distinguishes the default fallback from an `else when` continuation.",
    },
    { kind: "p", text: "**Sample Code:**" },
    {
      kind: "code",
      lang: "fisca",
      title: "Example 1: Single-Branch Guard (No `otherwise`)",
      code: `folio LateFeeGuard {
    fix days_overdue: int = 10; // sample input
    set fee: money = 0.00;

    when days_overdue > 5 {
        fee = 250.00;
    }
    emit "Late fee: ", fee;
}`,
    },
    {
      kind: "code",
      lang: "fisca",
      title: "Example 2: Two-Way Fee Waiver Check",
      code: `folio FeeCheck {
    fix transfer_amount: money = 12000.00; // sample input
    set fee: money = 50.00;

    when transfer_amount >= 10000.00 {
        fee = 0.00;
        emit "Transfer fee waived.";
    } otherwise {
        emit "Standard fee applies: ", fee;
    }
}`,
    },
    {
      kind: "code",
      lang: "fisca",
      title: "Example 3: Multi-Branch Tiered Discount Rule",
      code: `folio DiscountRule {
    fix subtotal: money = 3500.00; // sample input
    set discount_rate: rate = 0%;
    set tier: text = "Regular";

    when subtotal >= 10000.00 {
        tier = "Platinum";
        discount_rate = 15%;
    } else when subtotal >= 5000.00 {
        tier = "Gold";
        discount_rate = 10%;
    } else when subtotal >= 2000.00 {
        tier = "Silver";
        discount_rate = 5%;
    } otherwise {
        tier = "Regular";
        discount_rate = 0%;
    }

    emit "Tier: ", tier, " | Discount: ", subtotal * discount_rate;
}`,
    },
    {
      kind: "code",
      lang: "fisca",
      title: "Example 4: Nested Conditional with Compound Guard",
      code: `folio ApprovalGuard {
    fix age: int = 24;          // sample inputs
    fix has_income: bool = true;
    fix debt_ratio: rate = 28%;

    when age >= 21 and has_income {
        when debt_ratio <= 35% {
            emit "Pre-approved";
        } otherwise {
            emit "Manual underwriting required";
        }
    } otherwise {
        emit "Ineligible applicant";
    }
}`,
    },
    { kind: "p", text: "**Explanation:**" },
    {
      kind: "p",
      text: "In **Example 1**, `days_overdue > 5` is **TRUE** (`10 > 5`), so `fee` becomes `250.00`; if `days_overdue` were `3` (**FALSE**), the block would be skipped silently (since `otherwise` is omitted) and `fee` would remain `0.00`. In **Example 2**, `transfer_amount >= 10000.00` is **TRUE**, emitting `Transfer fee waived.`; for `5000.00` (**FALSE**), execution enters `otherwise` and emits `Standard fee applies: 50.00`. In **Example 3**, the first two checks (`>= 10000.00` and `>= 5000.00`) are **FALSE**, while the third (`3500.00 >= 2000.00`) is **TRUE**, emitting `Tier: Silver | Discount: 175.00` and skipping `otherwise`. In **Example 4**, the outer guard (`age >= 21 and has_income`) is **TRUE**, so the inner guard executes; `debt_ratio <= 35%` is **TRUE**, emitting `Pre-approved` (if **FALSE**, it emits `Manual underwriting required`; if the outer guard is **FALSE**, the inner conditional is never evaluated and it emits `Ineligible applicant`).",
    },

    // 3.6 Iterative Statements
    { kind: "h2", text: "3.6 Iterative Statements" },
    {
      kind: "p",
      text: "Fisca provides **two structurally distinct iteration constructs** tailored to the two fundamental patterns of financial repetition: **fixed-period schedules** (`cycle`) and **condition-driven convergence** (`until ... cap ...`). Both are pre-test, single-entry/single-exit loops grouped under `iteration_stmt` (Scott & Aldrich, 2025; Sebesta, 2019):",
    },
    {
      kind: "code",
      lang: "ebnf",
      code: "iteration_stmt   = cycle_stmt | until_stmt ;",
    },

    { kind: "h3", text: "A. First Iteration Construct: `cycle`" },
    {
      kind: "bullets",
      items: [
        "**Name of the construct:** `cycle` (Definite, Count-Controlled Schedule Loop).",
        "**Purpose:** Repeats a block across a known, inclusive sequence of integer periods, such as 12 monthly billing cycles, quarterly audits (`by 3`), or reverse countdowns (`by -1`).",
      ],
    },
    { kind: "p", text: "**Syntax:**" },
    {
      kind: "code",
      lang: "text",
      code: "cycle <counter> from <start_expr> to <end_expr> [by <step_expr>] {\n    <statements>\n}",
    },
    { kind: "p", text: "**EBNF Grammar:**" },
    {
      kind: "code",
      lang: "ebnf",
      code: 'cycle_stmt       = "cycle" , identifier , "from" , expression , "to" , expression ,\n                   [ "by" , expression ] , block ;',
    },
    { kind: "p", text: "**Sample Code:**" },
    {
      kind: "code",
      lang: "fisca",
      title: "Sample 1: Fixed-Period Depreciation (Default Step = 1)",
      code: `folio StraightLineDepreciation {
    set asset_value: money = 40000.00;
    fix annual_drop: money = 8000.00;

    cycle year from 1 to 4 {
        asset_value = asset_value - annual_drop;
        emit "End of Year ", year, " | Book Value: ", asset_value;
    }
}`,
    },
    {
      kind: "p",
      text: "*Expected output:* Four lines showing Book Value `32000.00`, `24000.00`, `16000.00`, and `8000.00`.",
    },
    {
      kind: "code",
      lang: "fisca",
      title: "Sample 2: Custom Positive and Negative Steps (`by`)",
      code: `folio StepSchedules {
    cycle quarter_month from 3 to 12 by 3 {
        emit "Quarterly closing at month ", quarter_month;
    }
    cycle countdown from 3 to 1 by -1 {
        emit "Days until maturity: ", countdown;
    }
}`,
    },
    {
      kind: "p",
      text: "*Expected output:* Months `3`, `6`, `9`, `12`, followed by countdown `3`, `2`, `1`.",
    },
    { kind: "p", text: "**Execution Behavior (Start, Continuation, and Termination):**" },
    {
      kind: "numbered",
      items: [
        "**Initialization (Start):** All bound expressions (`from`, `to`, and optional `by`, which defaults to `1`) must have static type `int` and are evaluated **exactly once** before iteration begins. Mutating a variable referenced in `to` inside the body does not alter the remaining iterations, preventing accidental loop corruption (Sebesta, 2019). If `step == 0`, execution halts immediately with a `RuntimeError`.",
        "**Counter scoping:** `<counter>` is automatically introduced as an **immutable** `int` scoped strictly to the `cycle` body, initialized to `<start_expr>`. Reassigning `<counter>`, reading into it, or shadowing an outer variable is rejected statically.",
        "**Pre-test condition (Continuation):** Before each iteration, Fisca evaluates `counter <= end` when `step > 0`, or `counter >= end` when `step < 0`. If `true`, the loop body executes in a fresh iteration scope; if `false`, the loop terminates immediately (thus `cycle i from 5 to 1` with default step `1` executes zero times).",
        "**Update and termination:** After each iteration completes, `counter` advances to `counter + step` and control returns to the pre-test check. Once `counter` passes `end`, the loop exits cleanly and `<counter>` goes out of scope. Because `step != 0`, bounds are fixed integers, and arbitrary-precision `int` cannot overflow or wrap around on `counter + step`, every `cycle` loop is guaranteed to terminate.",
      ],
    },

    { kind: "h3", text: "B. Second Iteration Construct: `until ... cap ...`" },
    {
      kind: "bullets",
      items: [
        "**Name of the construct:** `until ... cap ...` (Indefinite, Condition-Controlled Bounded Loop).",
        "**Purpose:** Repeats a block until a target financial state holds (for example, `balance <= 0.00` or `saved >= goal`), while enforcing a **mandatory `cap` iteration bound** so misconfigured rules or negative-amortization loans can never hang execution indefinitely.",
      ],
    },
    { kind: "p", text: "**Syntax:**" },
    {
      kind: "code",
      lang: "text",
      code: "until <stop_condition> cap <max_iterations> {\n    <statements>\n}",
    },
    { kind: "p", text: "**EBNF Grammar:**" },
    {
      kind: "code",
      lang: "ebnf",
      code: 'until_stmt       = "until" , expression , "cap" , expression , block ;',
    },
    { kind: "p", text: "**Sample Code:**" },
    {
      kind: "code",
      lang: "fisca",
      title: "Sample 1: Savings Target Convergence",
      code: `folio SavingsTracker {
    set saved: money = 10000.00;
    fix deposit: money = 3000.00;
    fix goal: money = 20000.00;
    set months: int = 0;

    until saved >= goal cap 120 {
        months = months + 1;
        saved = saved + deposit;
    }
    emit "Reached ", saved, " in ", months, " months.";
}`,
    },
    {
      kind: "p",
      text: "*Expected output:* `Reached 22000.00 in 4 months.`",
    },
    {
      kind: "code",
      lang: "fisca",
      title: "Sample 2: Detecting Cap Exhaustion on an Unpayable Loan",
      code: `folio SafePayoff {
    set balance: money = 100000.00;
    fix monthly_rate: rate = 1%;
    fix payment: money = 500.00; // Less than 1000.00 first-month interest!

    until balance <= 0.00 cap 12 {
        balance = balance + balance * monthly_rate - payment;
    }
    when balance > 0.00 {
        emit "Stopped safely at cap. Remaining balance: ", balance;
    }
}`,
    },
    {
      kind: "p",
      text: "*Expected output:* `Stopped safely at cap. Remaining balance: 106341.24`",
    },
    { kind: "p", text: "**Execution Behavior (Start, Continuation, and Termination):**" },
    {
      kind: "numbered",
      items: [
        "**Initialization (Start):** `<stop_condition>` must have static type `bool`, and the `cap` bound `<max_iterations>` must have static type `int`. The `<max_iterations>` expression is evaluated **exactly once** before iteration begins. If `max_iterations < 0`, Fisca raises a `RuntimeError`. An internal hidden counter `iterations` starts at `0`.",
        "**Pre-test check (Continuation):** Before each iteration, Fisca first checks `iterations < max_iterations`. If `iterations == max_iterations`, the loop terminates cleanly without executing the body (so `cap 0` always runs zero times and never evaluates `<stop_condition>`). Otherwise, Fisca evaluates `<stop_condition>`: if it is **`false`**, the loop body executes in a fresh lexical scope; if it is **`true`**, the loop terminates immediately.",
        "**Update and termination:** After each body execution, `iterations` increments by `1` and control returns to the pre-test check. Because `<stop_condition>` is negated compared to a `while` loop, the loop stops the moment the goal becomes `true`. Clean soft termination on cap exhaustion lets subsequent `when` statements inspect whether the goal succeeded or the safety bound was reached, without requiring exception-handling syntax in v0.1.",
      ],
    },
    {
      kind: "table",
      caption: "Table 10. Comparison of Fisca's Two Iteration Constructs",
      headers: ["Characteristic", "`cycle`", "`until ... cap ...`"],
      widths: [2360, 3500, 3500],
      fontSizePt: 10,
      rows: [
        ["Control Mechanism", "Definite, count-controlled (range)", "Indefinite, condition-controlled (bounded)"],
        ["Evaluation Timing", "Pre-test (bounds & step evaluated once)", "Pre-test (`cap` bound evaluated once; condition per step)"],
        ["Continuation Condition", "`counter <= end` (`step > 0`) or `counter >= end` (`step < 0`)", "`iterations < max_iterations` AND `stop_condition == false`"],
        ["Automatic Loop Variable", "Yes (immutable scoped `int` counter)", "None (user manages domain state explicitly)"],
        ["Termination Guarantee", "Always terminates (`step == 0` rejected)", "Always terminates (bounded by `max_iterations >= 0`)"],
        ["Primary Financial Use", "Fixed-term schedules, quarters, countdowns", "Payoff convergence, savings goals, threshold loops"],
      ],
    },
  ];
}
