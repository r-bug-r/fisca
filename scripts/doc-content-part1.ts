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
      text: "Most software relies on general-purpose languages like Java, Python, and JavaScript. They handle general engineering well, yet their default behavior causes repeated bugs in financial code. The binary floating-point formats defined by the Institute of Electrical and Electronics Engineers (IEEE, 2019) cannot store common decimals such as 0.10 or 0.20 exactly, so `0.1 + 0.2` evaluates to `0.30000000000000004` (Cowlishaw, 2003). In billing, payroll, tax brackets, or loan schedules, even one cent of drift breaks an audit.",
    },
    {
      kind: "p",
      text: "Hidden logic is a second issue. Teams often bury loan rules, tax tiers, and repayment math inside heavy application code or copy them across fragile spreadsheets. Domain-specific languages (DSLs) fix this by offering tight notation that both programmers and domain reviewers can read directly (Fowler, 2011). **Fisca** (file extension `.fsc`) is built specifically for exact financial math and auditable business rules. It places base-10 numbers, percentage rates, explicit mutability, dimensional type safety, and capped loops straight into the language core. The design draws on Java's strict static typing and exact decimal discipline without renaming another language's keywords.",
    },

    { kind: "h2", text: "1.2 Language Name and Meaning" },
    {
      kind: "bullets",
      items: [
        "**Name of the language:** **Fisca** (source file extension: `.fsc`; command-line tool: `fisca`; version `0.1.0`).",
        "**Meaning or inspiration behind the name:** *Fisca* comes from the Latin word *fiscus*, the woven basket or public treasury used to hold state funds and the root of the English word *fiscal*.",
        "**Reason for choosing the name:** The name is short, clear, and easy to pronounce. It points straight to budgets, ledgers, and policy math, while staying distinct from existing language names so we can maintain the spec and runtime openly on GitHub.",
      ],
    },

    { kind: "h2", text: "1.3 Purpose and Objectives" },
    {
      kind: "p",
      text: "Fisca gives teams a small, deterministic, readable language where financial math stays exact by default, rejects unit and mutation mistakes, and always terminates.",
    },
    {
      kind: "bullets",
      items: [
        "**Problem addressed:** General-purpose languages expose financial rules to binary floating-point drift, accidental unit mixing (multiplying two money amounts, or passing `6` instead of `0.06` for a 6% rate), implicit type conversions, accidental edits to policy constants, and infinite `while` loops (such as negative amortization, where a monthly payment does not cover accrued interest).",
        "**Primary application:** Writing, checking, and running deterministic financial calculations and auditable business rules, including loan schedules, tiered tax brackets, payroll withholding, fee policies, and compound savings projections.",
        "**Intended users:** Backend and fintech engineers, financial analysts and auditors reviewing executable policy rules (Mernik et al., 2005), payroll and HR teams or small-business builders, and computer science students and educators studying language design.",
        "**Main objectives:** (1) Keep all monetary and rate math in exact base-10 with IEEE 754 round-half-to-even rounding; (2) separate fixed policy values (`fix`) from mutable state (`set`); (3) enforce dimensional type safety before code runs; (4) stop runaway loops with mandatory `cap` limits on `until`; and (5) keep a small, token-level LL(1) ISO/IEC 14977 EBNF grammar backed by a reference runtime with zero runtime dependencies.",
      ],
    },

    { kind: "h2", text: "1.4 Target Users and Applications" },
    {
      kind: "p",
      text: "Fisca parses, typechecks, and runs the same way on every machine, with no hidden platform dependencies. Teams can run `.fsc` files from the command line or embed the runtime inside JavaScript and TypeScript services. Table 1 maps the main user groups to concrete use cases.",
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
      text: "As a **domain-specific language**, Fisca gives up general-purpose reach to express one problem domain cleanly. It follows the external-DSL pattern, owning its own grammar, lexer, parser, and typechecker rather than borrowing host-language syntax (Fowler, 2011; Mernik et al., 2005). Domain ideas like `money`, `rate`, `folio`, `cycle`, and bounded `until ... cap ...` live directly in the grammar instead of add-on libraries.",
    },
    {
      kind: "p",
      text: "As a **structured imperative** language, Fisca runs step by step, updating named, typed variables in order (Scott & Aldrich, 2025; Sebesta, 2019). Following the structured programming theorem of Böhm and Jacopini (1966), all control flow stays within **sequence**, **selection** (`when`), and **iteration** (`cycle` and `until ... cap ...`). Fisca v0.1 omits `goto`, `break`, and `continue` so every block has one entry point and one exit point, keeping static checks and human audits simple (Aho et al., 2007). The Böhm and Jacopini theorem reaches Turing completeness through *unbounded* loops. Fisca v0.1 leaves out recursion and puts a mandatory `cap` on every `until` loop instead. That choice makes Fisca v0.1 a **total (always-terminating, non-Turing-complete)** DSL: in financial rule engines, guaranteed termination matters more than arbitrary general-purpose power.",
    },

    { kind: "h2", text: "2.3 Design Rationale" },
    {
      kind: "p",
      text: "Functional and logical languages fit declarative constraints well, yet financial routines like loan schedules and quarterly payroll are naturally traced one step at a time. You compute period interest, add it to the balance, subtract the payment, and record the new total. A structured imperative core mirrors how accountants already work on paper, while a focused DSL strips away the boilerplate of general-purpose OOP (Fowler, 2011; Mernik et al., 2005).",
    },
    {
      kind: "p",
      text: "Measured against Sebesta's (2019) four language criteria, Fisca puts **readability** and **reliability** ahead of terse syntax. For **readability**, it keeps just 26 lowercase keywords (all actively used), marks mutable and fixed bindings with `set` and `fix`, branches with plain `when`/`otherwise`, and writes rates directly as `5.25%`. For **writability**, compare exact interest in Java, which needs `BigDecimal` chains such as `balance.multiply(annualRate)` followed by `.setScale(2, RoundingMode.HALF_EVEN)` (Gosling et al., 2023; Oracle, 2023), with Fisca's `balance * annual_rate`. Fisca keeps the same exact base-10 math and static typing in a fraction of the noise.",
    },
    {
      kind: "p",
      text: "For **reliability**, static checks catch errors before a program ever runs: strict typing (Pierce, 2002), mandatory initialization, no variable shadowing, dimensional guards that reject `money * money`, and mandatory braces on every block. At runtime, strict typed input parsing stops bad values at the door, and mandatory `cap` limits prevent infinite loops. For **cost**, developers who know Java, TypeScript, or Python can learn Fisca's 42-rule grammar in minutes. The reference interpreter runs on TypeScript with zero runtime dependencies and verifies itself against `spec/fisca.ebnf`, keeping long-term maintenance cheap.",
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
      text: "Every Fisca file holds one named **`folio`** (like a single accounting ledger sheet) written `folio Name { ... }`. Simple statements end with `;`, compound blocks require `{ ... }`, line comments start with `//`, and non-nested block comments use `/* ... */`. In this section, informal **Syntax** boxes use `<placeholder>` for required parts, `[ ... ]` for optional clauses, `|` for choices, and `...` for repetition. **EBNF Grammar** boxes show exact ISO/IEC 14977 productions copied directly from `spec/fisca.ebnf`, and **Explanation** / **Execution Behavior** describe what happens at check time and runtime. Our automated verifier parses every fenced Fisca listing here straight against `spec/fisca.ebnf`.",
    },

    // 3.1 Variable Declaration
    { kind: "h2", text: "3.1 Variable Declaration" },
    {
      kind: "p",
      text: "Fisca requires **explicit, statically typed declarations** with **explicit mutability** and **mandatory initialization**. Implicit declarations, like assigning to a fresh name in Python, are disallowed because one typo can silently create a stray variable in a financial formula (Scott & Aldrich, 2025; Sebesta, 2019). Each declaration starts with **`set`** for mutable state (running balances, counters) or **`fix`** for an immutable constant (fee rates, tax thresholds). Once bound, a `fix` name cannot be reassigned or targeted by `read`. The only header-introduced binding is the immutable `int` counter declared by a `cycle` loop (Section 3.6A).",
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
      kind: "p",
      text: "Before any code runs, the typechecker evaluates the initializer in the *current scope prior to binding the new identifier* (so `set x: int = x;` fails, while `set a: int = 1; set b: int = a;` passes) and checks that its type matches `<type_name>` exactly. Fisca performs no implicit type conversions: `set x: money = 10;` fails, and the author must write `10.00` (Pierce, 2002). Standalone reassignment (`assign_stmt`, written `<identifier> = <expression>;`) requires a variable already declared in the current or an enclosing scope, declared mutable with `set` (not `fix` and not a `cycle` counter), with a matching right-hand type. At runtime, it updates the existing binding in place.",
    },
    {
      kind: "p",
      text: "Every `money` value uses exact base-10 arithmetic backed by arbitrary-precision integers, avoiding base-2 float errors altogether (Cowlishaw, 2003; Oracle, 2023). One-decimal literals are zero-padded (`12.5` becomes `12.50`), while leading- or trailing-dot forms (`.50`, `10.`) are lexical errors. Literals with more than two decimals, along with `money`-producing multiplications and divisions, round to two decimals using IEEE 754 `roundTiesToEven` (banker's rounding): exact halfway ties round to the nearest even digit (`0.005` becomes `0.00`; `0.015` becomes `0.02`), removing upward bias across large batches (IEEE, 2019). Negative zero (`-0.00`) normalizes to `0.00`. Writing `5.25%` produces a `rate` holding `0.0525`, preventing 100x scale mistakes; rate literals with more than 6 fractional percentage digits (over 8 decimal ratio digits) round to scale 8 via `roundTiesToEven`.",
    },
    {
      kind: "p",
      text: "Every `{ ... }` block opens a fresh lexical scope whose local variables disappear on block exit. Redeclaring a name in the same scope or shadowing a name from an outer scope is a static error, so inner blocks cannot quietly hide outer totals. (The top-level `folio` name lives in its own unit namespace, separate from local variables.) Requiring explicit `set`/`fix` declarations with mandatory initialization has a clear trade-off. On the positive side, typos fail before execution, every variable's type and mutability are readable inline, uninitialized or null values cannot exist, and dimensional type checking works without whole-program inference. The cost is extra keystrokes: authors must write `set principal: money = 0.00;` before `read`, write `10.00` instead of `10`, forego local type inference, and pick `set` or `fix` upfront. For financial rules, reliability and audit clarity outweigh shorter lines (Sebesta, 2019).",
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
      text: "**Rationale:** Every naming rule serves clarity, portability, or simple parsing (Sebesta, 2019). Starting with an **ASCII letter** keeps identifiers separate from numbers like `2026`. Sticking to **ASCII characters** blocks Unicode homoglyph spoofing (look-alike letters from different scripts) in audited rules and keeps files portable across systems. Allowing **internal underscores** (`_`) makes multi-word names easy to read without clashing with `-`, `$`, or `%`, while banning **leading underscores** keeps cryptic internal names like `__tmp` out of business code. **Case sensitivity** gives uniform, locale-free lookup matching Java (Gosling et al., 2023); its well-known risk (confusing `taxRate` and `taxrate`) is lowered by sticking to `snake_case`. Capping length at **64 characters** keeps error messages and reports tidy without silent truncation (Sebesta, 2019). Reserving all **26 keywords** strictly removes ambiguous code like `when when == true`, and banning **shadowing** stops inner blocks from hiding outer balances.",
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
      text: "The `read` statement reads one line from the input stream (standard input by default) and stores it in an existing **mutable** (`set`) variable. Targeting an undeclared name, a `fix` constant, or an immutable `cycle` counter fails at typecheck time. Any optional prompt must be a `string_literal` (not a `text` variable or expression) so the parser can tell `STRING_LITERAL` from `IDENT` in one token. In interactive mode, Fisca writes the prompt with no trailing newline before waiting for input; the CLI suppresses prompts in piped or `--input` batch runs unless `--prompts` is passed. Fisca trims outer whitespace and parses the line strictly against the variable's declared type:",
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
      text: "If input hits end-of-file (EOF) early or fails the type's pattern, Fisca stops with a `RuntimeError` showing the line and expected type instead of silently storing `0` or corrupting later balances.",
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
      text: "The `emit` statement takes one or more comma-separated expressions and evaluates them strictly from **left to right**. Each value converts to its standard text form (Table 3: `money` prints two fixed decimals like `750.00`; `rate` prints as a percentage without extra trailing zeros like `6%` or `5.25%`; `int` prints base-10 digits; `bool` prints `true` or `false`; `text` prints unquoted characters with escapes resolved). Fisca joins the parts directly with **no hidden separator spaces**, giving authors exact control over spacing and punctuation, and appends one newline (`\\n`). Allowing multiple arguments in `emit` keeps output statements short without needing implicit string-plus-number coercion.",
    },

    // 3.4 Operators
    { kind: "h2", text: "3.4 Arithmetic, Relational, and Logical Operators" },
    {
      kind: "p",
      text: "Fisca includes arithmetic, relational, and logical operators across its five primitive types. Because `text + money` is disallowed and `money * money` makes no dimensional sense, every operator has a strict static type signature (Pierce, 2002). Table 7 lists all 17 expression operators (19 rows showing overloaded `+` and `/` separately), Table 8 sets precedence and associativity, and Table 9 maps out allowed type pairs. **`=`** is **not** an expression operator in Fisca: it only appears at the statement level inside `var_decl` and `assign_stmt` (Section 3.1). Keeping `=` separate from `==` blocks chained assignments (`a = b = 0`) and classic C-style `when x = 5` typos (Sebesta, 2019).",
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
      text: "**Key Design Choices:** Several operator rules solve concrete ambiguities. Because `%` marks a `rate` literal (`12%`), modulo uses the keyword `mod` so lexing stays unambiguous. Following math and Python, `-2 ^ 2` evaluates to `-(2 ^ 2)` (`-4`), and because `power` recurses into `power` (which starts with `primary`, not `unary`), signed exponents need parentheses (`2 ^ (+2)` or `2 ^ (-1)`). Decimal division runs in a single scaled integer step with `roundTiesToEven`, avoiding double-rounding errors (IEEE, 2019).",
    },
    {
      kind: "p",
      text: "Comparison and boolean rules follow the same safety bias. Relational operators are non-associative, rejecting chains like `1 < 2 < 3` (which silently compare booleans to numbers in C) and requiring explicit `and` logic (Sebesta, 2019). Placing `not` below relational operators lets `not balance == 0.00` parse as `not (balance == 0.00)` rather than a type error `(not balance) == 0.00`. Both `and` and `or` short-circuit from left to right, so `d != 0 and 10 / d == 2` skips the division whenever `d` is zero (Nystrom, 2021).",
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
      text: "Every condition in a `when` or `else when` clause **must** have static type `bool`; Fisca never treats numbers or strings as truthy. When Fisca reaches a conditional:",
    },
    {
      kind: "numbered",
      items: [
        "Fisca evaluates the first `when` condition. If it is **`true`**, the `{ ... }` block runs in a new lexical scope and skips all remaining `else when` and `otherwise` branches.",
        "If it is **`false`**, Fisca checks each `else when` condition in order from top to bottom. The **first** branch whose condition is **`true`** runs, and the rest are skipped.",
        "If every `when` and `else when` condition is **`false`**, Fisca runs the optional `otherwise` block. If `otherwise` is absent, execution continues straight to the next statement.",
      ],
    },
    {
      kind: "p",
      text: "**Why no parentheses or braceless blocks?** Because `{` cannot appear in any Fisca expression, dropping parentheses around `<condition>` keeps `when` strictly LL(1) and easier to scan. At the same time, requiring `{ ... }` on every branch removes the classic **dangling-else ambiguity** found in C and Java (Aho et al., 2007; Sebesta, 2019). Using `otherwise` instead of bare `else {` separates the default branch cleanly from `else when`.",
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
      text: "Fisca includes **two distinct iteration constructs** built around the two common loops in finance: **fixed-period schedules** (`cycle`) and **condition-driven convergence** (`until ... cap ...`). Both are pre-test, single-entry/single-exit loops under `iteration_stmt` (Scott & Aldrich, 2025; Sebesta, 2019):",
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
        "**Initialization (Start):** Fisca checks that `from`, `to`, and optional `by` (default `1`) all have static type `int`, then evaluates them **once** before the loop starts. Changing a variable used in `to` inside the body never alters the loop's remaining count (Sebesta, 2019). If `step == 0`, Fisca stops with a `RuntimeError`.",
        "**Counter scoping:** The header introduces `<counter>` as an **immutable** `int` initialized to `<start_expr>` and scoped strictly to the `cycle` body. Reassigning `<counter>`, reading into it, or shadowing an outer variable fails at typecheck time.",
        "**Pre-test condition (Continuation):** Before each pass, Fisca checks `counter <= end` when `step > 0`, or `counter >= end` when `step < 0`. When `true`, the body runs in a fresh iteration scope; when `false`, the loop stops right away (so `cycle i from 5 to 1` with default step `1` runs zero times).",
        "**Update and termination:** After each pass, `counter` advances to `counter + step` and Fisca re-checks the condition. Once `counter` passes `end`, the loop ends cleanly and `<counter>` goes out of scope. Because `step != 0`, bounds stay fixed, and arbitrary-precision `int` cannot overflow on `counter + step`, every `cycle` loop terminates.",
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
        "**Initialization (Start):** `<stop_condition>` must have type `bool`, and `<max_iterations>` must have type `int`. Fisca evaluates `<max_iterations>` **once** before the loop starts. If `max_iterations < 0`, Fisca stops with a `RuntimeError`. A hidden counter `iterations` starts at `0`.",
        "**Pre-test check (Continuation):** Before each pass, Fisca checks `iterations < max_iterations` first. If `iterations == max_iterations`, the loop exits cleanly without running the body (so `cap 0` always runs zero times and never evaluates `<stop_condition>`). Next, Fisca evaluates `<stop_condition>`: if **`false`**, the body runs in a fresh lexical scope; if **`true`**, the loop stops immediately.",
        "**Update and termination:** After each pass, `iterations` increases by `1` and control returns to the pre-test check. Unlike a `while` loop, `until` stops the moment its condition becomes `true`. Stopping cleanly at the cap lets later `when` blocks check whether the goal succeeded or hit the safety limit, with no exception syntax needed in v0.1.",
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
