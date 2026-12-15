# FISCA - Final Project Documentation

**University of Santo Tomas | College of Information and Computing Sciences**  
**CS 26111 – Programming Languages | Final Project Documentation**

### COVER PAGE

| Field | Details |
| :--- | :--- |
| Proposed Programming Language | **Fisca** (`.fsc`, v0.1.0) |
| Course/Subject | CS 26111 – Programming Languages |
| Course and Section | [Course/Section] |
| Group Number | [Group Number] |
| Group Members | 1. [Complete Name] / 2. [Complete Name] / 3. [Complete Name] / 4. [Complete Name] |
| Instructor | [Instructor's Name] |
| Submission Date | December 16, 2026 |
| Open-Source Repository | https://github.com/r-bug-r/fisca (MIT License) |

---

## I. INTRODUCTION

### 1.1 Background of the Proposed Programming Language

Modern software runs on general-purpose programming languages such as Java, Python, and JavaScript. While these languages excel at broad engineering tasks, their default design choices create recurring hazards in financial and business-rule software. Most notably, binary floating-point arithmetic defined by the base-2 formats of the Institute of Electrical and Electronics Engineers (IEEE, 2019) cannot represent common decimal fractions such as 0.10 or 0.20 exactly, producing well-known discrepancies where `0.1 + 0.2` evaluates to `0.30000000000000004` (Cowlishaw, 2003). In billing, payroll, tax assessment, and loan amortization, even a single-cent rounding drift erodes audit integrity.

A second recurring problem is rule opacity. Business logic governing loan eligibility, tiered taxes, and repayment schedules is frequently buried inside verbose application boilerplate or duplicated across fragile spreadsheets. Domain-specific languages (DSLs) address this gap by providing compact, domain-aligned notation that both developers and domain reviewers can read directly (Fowler, 2011). **Fisca** (file extension `.fsc`) is a purpose-built language for exact financial computation and auditable business rules. It embeds base-10 arithmetic, percentage rates, explicit mutability, dimensional type safety, and bounded loop termination directly into its core syntax and semantics, drawing inspiration from Java's discipline of explicit static typing and exact decimal calculation without renaming an existing language's keywords.

### 1.2 Language Name and Meaning

- **Name of the language:** **Fisca** (source file extension: `.fsc`; command-line tool: `fisca`; version `0.1.0`).
- **Meaning or inspiration behind the name:** *Fisca* is derived from the Latin word *fiscus*, historically referring to the woven basket or public treasury used to hold state funds and the etymological root of the modern English word *fiscal*.
- **Reason for choosing the name:** The name is short, phonetic, and globally recognizable, directly communicating the language's focus on public and private financial reckoning, ledger discipline, and auditable policy computation. It also remains distinct from existing language names so the specification and its reference runtime can be maintained independently as an open-source project on GitHub.

### 1.3 Purpose and Objectives

The main purpose of Fisca is to provide a compact, deterministic, and human-auditable language in which financial policies and calculations remain exact by default, safe against unit and mutation errors, and guaranteed to terminate.

- **Problem addressed:** General-purpose languages expose financial rules to binary floating-point rounding drift, accidental unit mixing (such as multiplying two currency amounts or passing a whole number `6` instead of `0.06` for a 6% rate), implicit type coercions, accidental mutation of policy constants, and unbounded `while` loops (for example, negative amortization where a monthly payment is smaller than accrued monthly interest).
- **Primary application:** Authoring, verifying, and executing deterministic financial calculations and auditable business rules, including loan amortization, tiered tax brackets, payroll withholding, pricing/fee policies, and compound savings projections.
- **Intended users:** Software engineers building fintech or enterprise backends, financial analysts and auditors reviewing executable policy code (Mernik et al., 2005), payroll and HR teams or small-business tool builders, and computer science students and educators studying deterministic language design.
- **Main objectives:** (1) Guarantee exact base-10 arithmetic with deterministic IEEE 754 round-half-to-even rounding; (2) separate immutable policy parameters (`fix`) from mutable calculation state (`set`); (3) enforce dimensional type safety statically before execution; (4) eliminate runaway iteration via mandatory bounded loop caps (`until ... cap ...`); and (5) maintain a concise, token-level LL(1) ISO/IEC 14977 EBNF grammar paired with a reference implementation having zero runtime dependencies.

### 1.4 Target Users and Applications

Because Fisca is parsed, typechecked, and executed deterministically without hidden platform dependencies, it supports both standalone command-line execution and direct embedding inside JavaScript/TypeScript host services. Table 1 summarizes the primary user groups and application domains.

*Table 1. Target Users, Industries, and Representative Fisca Applications*

| Target Group | Industry / Context | Representative Use Cases |
| :--- | :--- | :--- |
| Backend & Fintech Engineers | Banking, lending, payments, SaaS billing | Isolating loan eligibility, interest accrual, fee rules, and invoice calculations from host application boilerplate. |
| Financial Analysts & Auditors | Accounting, compliance, risk assurance | Reading, verifying, and reproducing deterministic tax, withholding, and reconciliation outputs line by line. |
| Payroll, HR & SMB Builders | Small businesses, enterprises, cooperatives | Encoding progressive withholding brackets, quarterly contribution schedules, and small-business net-pay tools. |
| CS Students & Educators | Higher education, programming languages (PL) courses | Studying an accessible, complete, token-level LL(1) language backed by a formally checked EBNF grammar and readable interpreter. |

## II. PROGRAMMING PARADIGM AND DESIGN RATIONALE

### 2.1 Selected Programming Paradigm

Fisca follows a **Domain-Specific Language (DSL) with a Structured Imperative Core** (formally classified as an *external, statically typed, deterministic, structured imperative DSL*).

- Imperative (selected as execution core)
- Domain-Specific (selected as primary language category)
- Functional, Logical, and Object-Oriented (not selected as primary paradigms in v0.1; pure side-effect-free expressions and encapsulation cues inform readability without adding OOP boilerplate)

### 2.2 Description of the Selected Paradigm

As a **domain-specific language**, Fisca trades universal applicability for high expressive precision inside a focused problem domain, following the external-DSL pattern in which the language owns an independent grammar, lexer, parser, and semantic analyzer rather than piggybacking on host-language syntax (Fowler, 2011; Mernik et al., 2005). In Fisca, domain concepts such as `money`, `rate`, `folio`, `cycle`, and bounded `until ... cap ...` are first-class syntactic constructs rather than add-on library calls.

As a **structured imperative** language, Fisca models computation as an ordered sequence of explicit state transitions over named, typed memory locations (Scott & Aldrich, 2025; Sebesta, 2019). Consistent with the structured programming theorem established by Böhm and Jacopini (1966), all control flow in Fisca is restricted to **sequence**, **selection** (`when`), and **iteration** (`cycle` and `until ... cap ...`). Unstructured jumps such as `goto`, as well as abrupt exit statements (`break` and `continue`), are intentionally omitted in v0.1 so every block maintains single-entry, single-exit semantics that simplify both static analysis and human auditing (Aho et al., 2007). Notably, while the Böhm and Jacopini theorem attains Turing completeness through *unbounded* iteration, Fisca v0.1 deliberately omits recursion and bounds every `until` loop with a mandatory `cap`. This makes Fisca v0.1 a **total (always-terminating, non-Turing-complete)** domain-specific language: a defining design characteristic for financial rule engines where guaranteed termination outweighs arbitrary general-purpose computation.

### 2.3 Design Rationale

A purely functional or logical paradigm works well for declarative constraints, yet financial workflows such as amortizing a loan or accumulating payroll across quarters are naturally described and audited step by step: compute period interest, add it to the running balance, subtract the payment, and record the resulting entry. A structured imperative core matches how accountants already trace ledgers on paper, while the DSL wrapper eliminates the ceremony of general-purpose object-oriented languages (Fowler, 2011; Mernik et al., 2005).

Evaluated against Sebesta's (2019) four language evaluation criteria, Fisca prioritizes **reliability** and **readability** above syntactic brevity:

- **Readability:** A compact set of 26 lowercase reserved keywords (every one actively used in the grammar), explicit `set`/`fix` mutability markers, natural `when`/`otherwise` branching, and native `5.25%` rate literals allow domain reviewers to read rules without decoding cryptic operator symbols.
- **Writability:** Expressing exact interest in Java requires importing and calling verbose `BigDecimal` methods such as `balance.multiply(annualRate).setScale(2, RoundingMode.HALF_EVEN)` (Gosling et al., 2023; Oracle, 2023). Fisca reduces this to `balance * annual_rate` while preserving the same exact base-10 semantics and strict static typing.
- **Reliability:** Static checks catch mismatches before execution begins: static type checking (Pierce, 2002), mandatory variable initialization, forbidden shadowing, strict dimensional rules (rejecting `money * money`), and mandatory braces around blocks. At runtime, strict typed input parsing and mandatory `cap` limits on `until` loops catch malformed input and prevent infinite iteration.
- **Cost (Learning and Maintenance):** Developers familiar with Java, TypeScript, or Python learn Fisca's 42-rule grammar in minutes. The reference interpreter is written in TypeScript with zero runtime dependencies and verified directly against `spec/fisca.ebnf`, lowering long-term maintenance cost.

*Table 2. Comparison of Fisca v0.1 with Established Languages*

| Design Dimension | Fisca v0.1 | Java SE 21 | Python 3 | SQL |
| :--- | :--- | :--- | :--- | :--- |
| Category / Paradigm | External DSL (Structured Imperative) | General-purpose OOP / Imperative | General-purpose Multi-paradigm | Declarative Query DSL |
| Default Decimal Precision | Exact base-10 `money` & `rate` | Binary `double`; `BigDecimal` opt-in | Binary `float`; `Decimal` opt-in | `DECIMAL`/`NUMERIC` (schema-level) |
| Percentage Literals | Native (`5.25%` -> `rate`) | None | None | None |
| Typing & Initialization | Explicit static; init required | Explicit static; locals checked | Dynamic; implicit declaration | Static per column; nullable |
| Dimensional Safety | `money * money` rejected statically | Not enforced on `BigDecimal` | Not enforced on `Decimal` | Not enforced on `DECIMAL` |
| Infinite-Loop Guard | Mandatory `cap` on `until` | None | None | Limited (recursive CTE depth) |

## III. LANGUAGE DESIGN AND SPECIFICATIONS

Every executable Fisca file defines a single named **`folio`** (analogous to an accounting ledger sheet) using the form `folio Name { ... }`. Simple statements terminate with a semicolon (`;`), compound bodies require curly braces (`{ ... }`), single-line comments begin with `//`, and non-nested block comments are enclosed in `/* ... */`. Throughout this section, informal **Syntax** templates use `<placeholder>` for required elements, `[ ... ]` for optional clauses, `|` for alternatives, and `...` for repetition; **EBNF Grammar** boxes present exact formal ISO/IEC 14977 productions; and **Explanation** / **Execution Behavior** describe semantics (what happens at check time and runtime). Every EBNF block is extracted directly from `spec/fisca.ebnf`, and every fenced Fisca code listing in this document is mechanically parsed against that grammar.

### 3.1 Variable Declaration

Fisca uses **explicit, statically typed variable declarations** with **explicit mutability** and **mandatory initialization**. Implicit declarations (such as assigning to an unintroduced variable in Python) are forbidden because a single typo would silently introduce a new zeroed or misaligned variable in a financial calculation (Scott & Aldrich, 2025; Sebesta, 2019). Every variable must specify one of two mutability keywords: **`set`** for mutable state (such as a running balance or counter) or **`fix`** for an immutable binding (such as a policy fee rate or tax threshold). Once bound, a `fix` identifier cannot be reassigned or targeted by `read`. (The sole header-introduced binding is the immutable `int` counter introduced automatically by a `cycle` statement header, detailed in Section 3.6A.)

*Table 3. Built-in Primitive Data Types in Fisca v0.1*

| Type | Internal Representation | Literal Syntax | Example Literals | Formatted Output (`emit`) |
| :--- | :--- | :--- | :--- | :--- |
| `money` | Exact base-10 decimal, quantized to 2 decimals via `roundTiesToEven` | Digits with mandatory `.` and fractional digits | `0.00`, `1500.50`, `250000.00` | Fixed 2 decimals (`1500.50`) |
| `rate` | Exact base-10 ratio, scale up to 8 decimals (10<sup>-8</sup>) via `roundTiesToEven` | Digits, optional `.digits`, mandatory `%` suffix | `6%`, `5.25%`, `0.5%`, `100%` | Minimal percentage (`6%`, `5.25%`) |
| `int` | Exact signed arbitrary-precision whole integer (no overflow wraparound) | One or more ASCII digits | `0`, `12`, `360` | Base-10 integer (`12`) |
| `bool` | Strict logical truth value (no truthy/falsy coercion) | Keyword `true` or `false` | `true`, `false` | `true` or `false` |
| `text` | Immutable Unicode string (UTF-16 units in the JS/TS runtime) | Double-quoted; escapes `\"`, `\\`, `\n`, `\t` | `"Prime"`, `""` | Unquoted string content |

**Syntax:**

*Variable Declaration and Reassignment Syntax*

```text
(set | fix) <identifier> : <type_name> = <expression>;
<identifier> = <expression>;   // Reassignment (mutable 'set' variables only)
```

**EBNF Grammar:**

```ebnf
var_decl         = mutability , identifier , ":" , type_name , "=" , expression , ";" ;
mutability       = "set" | "fix" ;
type_name        = "money" | "rate" | "int" | "bool" | "text" ;
assign_stmt      = identifier , "=" , expression , ";" ;
```

**Examples:**

*Valid Variable Declarations and Reassignment*

```fisca-stmt
fix vat_rate: rate = 12.0%;
fix max_loan: money = 500000.00;
fix grace_days: int = 15;
set balance: money = 10000.00;
set is_approved: bool = false;
set status_label: text = "Pending Review";

// Reassigning a mutable 'set' variable
balance = balance - 2500.00;
is_approved = true;
```

**Explanation (Semantics):**

- **Static type checking and binding:** Before execution starts, the typechecker evaluates the initializer expression in the *current scope prior to binding the new identifier* (so `set x: int = x;` is rejected, while `set a: int = 1; set b: int = a;` succeeds) and verifies that its static type matches `<type_name>` identically. No implicit widening or narrowing conversions occur (for example, `set x: money = 10;` is rejected; `10.00` must be written) (Pierce, 2002).
- **Exact base-10 rounding:** All `money` values use exact decimal arithmetic backed by arbitrary-precision integers, eliminating base-2 representation error (Cowlishaw, 2003; Oracle, 2023). Monetary literals with one fractional digit are zero-padded (`12.5` becomes `12.50`), whereas leading- or trailing-dot forms (`.50`, `10.`) are invalid lexically and must be written `0.50` and `10.00`. Literals with more than two fractional digits and `money`-producing multiplications or divisions are quantized to two decimal places using IEEE 754 `roundTiesToEven` (banker's rounding), which rounds exact halfway ties to the nearest even digit (for example, `0.005` becomes `0.00` and `0.015` becomes `0.02`) to eliminate upward bias over thousands of transactions (IEEE, 2019). Negative zero (`-0.00`) is normalized to `0.00`.
- **Rate scaling:** Writing `5.25%` creates a `rate` holding the exact numeric ratio `0.0525`, preventing the common defect of multiplying currency by `5.25` instead of `0.0525`. Rate literals with more than 6 fractional percentage digits (more than 8 decimal ratio digits) are rounded to scale 8 via `roundTiesToEven`.
- **Reassignment (`assign_stmt`):** An assignment `<identifier> = <expression>;` requires that `<identifier>` already be declared in the current or an enclosing scope, be mutable (`set`, not `fix` and not an immutable `cycle` loop counter), and receive an expression whose static type matches the binding's declared type identically. At runtime, the existing binding is updated in place without introducing a new variable.
- **Implications and trade-offs (explicit vs. implicit):** Requiring explicit static declarations with `set`/`fix` and mandatory initialization brings concrete benefits: typos are caught statically before execution, every variable's domain type and mutability are visible inline to auditors, uninitialized or null values cannot exist, and dimensional type checking works without whole-program inference. The intentional trade-off is slightly higher verbosity (lower writability): authors must initialize variables such as `set principal: money = 0.00;` before reading input, write `10.00` instead of `10`, forego local type inference, and decide `set` versus `fix` upfront. For financial rules, Fisca explicitly favors reliability and audit clarity over terse keystrokes (Sebesta, 2019).
- **Lexical scoping and no shadowing:** Every `{ ... }` block introduces a new lexical scope. Variables declared inside a block are destroyed when the block exits. Redeclaring an identifier in the same scope *or* shadowing an identifier from an enclosing scope is a static error, preventing accidental masking of outer financial totals. Note that a `folio` name resides in its own top-level unit namespace separate from local variables.

### 3.2 Identifier Naming Rules

- **Allowed characters:** ASCII letters (`a`-`z`, `A`-`Z`), ASCII digits (`0`-`9`), and the underscore character (`_`).
- **First character requirement:** Must begin with an ASCII letter (`a`-`z`, `A`-`Z`). Leading digits and leading underscores are prohibited.
- **Case sensitivity:** Fisca is **case-sensitive** (following Java and modern statically typed languages; Gosling et al., 2023). Thus, `taxRate` and `taxrate` refer to distinct bindings, and `Set` is a valid identifier whereas lowercase `set` is a reserved keyword. By convention, `snake_case` is recommended for variables and constants, and `PascalCase` for `folio` names.
- **Reserved keywords:** Fisca defines exactly **26 lowercase reserved keywords** (Table 4). None may be used as an identifier. Every single reserved keyword appears actively in the grammar.
- **Additional naming restrictions:** (1) Maximum length of **64 characters**, enforced lexically to keep reports and diagnostics readable; (2) no whitespace, hyphens (`-`), currency symbols (`$`), dots (`.`), or percentage signs (`%`); (3) no shadowing of enclosing-scope identifiers.

**EBNF Grammar:**

```ebnf
identifier       = raw_identifier - reserved_keyword ;
raw_identifier   = letter , { letter | digit | "_" } ; (* max 64 chars, enforced lexically *)
reserved_keyword = "and" | "bool" | "by" | "cap" | "cycle" | "else"
                 | "emit" | "false" | "fix" | "folio" | "from" | "int"
                 | "into" | "mod" | "money" | "not" | "or" | "otherwise"
                 | "rate" | "read" | "set" | "text" | "to" | "true"
                 | "until" | "when" ;
```

*Table 4. Complete List of 26 Reserved Keywords in Fisca v0.1*

| Category | Keywords | Count |
| :--- | :--- | :--- |
| Program Unit | `folio` | 1 |
| Declarations | `set`, `fix` | 2 |
| Primitive Types | `money`, `rate`, `int`, `bool`, `text` | 5 |
| Boolean Literals | `true`, `false` | 2 |
| Input / Output | `read`, `into`, `emit` | 3 |
| Word Operators | `mod`, `and`, `or`, `not` | 4 |
| Conditionals | `when`, `else`, `otherwise` | 3 |
| Iteration | `cycle`, `from`, `to`, `by`, `until`, `cap` | 6 |
| **Total** | All 26 keywords actively used (zero unused reserved words) | **26** |

**Valid Identifiers:**

The six examples `principal`, `monthly_payment`, `taxRate2026`, `netIncome_Q1`, `LoanPayoff`, and `a` satisfy every lexical rule.

**Invalid Identifiers:**

The examples `2nd_quarter`, `_hidden_fee`, `net-income`, `tax rate`, `money` / `when`, `price$usd`, and a 65-character name are all rejected (Table 5 details each valid and invalid case).

*Table 5. Valid and Invalid Identifier Examples*

| Identifier | Status | Explanation |
| :--- | :--- | :--- |
| `principal` | Valid | Begins with a lowercase ASCII letter and uses only letters. |
| `monthly_payment` | Valid | Uses recommended `snake_case` with internal underscore. |
| `taxRate2026` | Valid | Starts with a letter; mixes uppercase letters and digits. |
| `netIncome_Q1` | Valid | Combines letters, digits, and underscore cleanly. |
| `LoanPayoff` | Valid | Follows `PascalCase` convention for a `folio` name. |
| `a` | Valid | Single ASCII letter meets minimum length of 1 character. |
| `2nd_quarter` | Invalid | Begins with a digit; identifiers must start with an ASCII letter. |
| `_hidden_fee` | Invalid | Begins with an underscore; leading underscores are disallowed. |
| `net-income` | Invalid | Contains `-`, which is parsed as the subtraction operator. |
| `tax rate` | Invalid | Contains whitespace, splitting it into two tokens (`rate` is also a reserved keyword). |
| `money` / `when` | Invalid | Matches a lowercase reserved keyword. |
| `price$usd` | Invalid | Contains currency symbol `$`, which is not a permitted character. |
| `aaa...a` (65 chars) | Invalid | Exceeds the 64-character lexical length limit. |

**Rationale:** Every naming constraint reinforces readability, portability, and parser simplicity (Sebesta, 2019). Requiring an **initial ASCII letter** separates numeric literals (such as `2026`) cleanly from identifiers. Restricting identifiers to **ASCII-only** characters prevents Unicode homoglyph spoofing (visually identical letters from different scripts) in audited financial code and guarantees cross-platform portability. Allowing **internal underscores** (`_`) supports readable multi-word names without conflicting with subtraction (`-`), currency symbols (`$`), or rate suffixes (`%`), while forbidding **leading underscores** avoids obscure internal-name conventions (like `__tmp`). **Case sensitivity** gives uniform, locale-independent lookup matching Java (Gosling et al., 2023); its classic readability caveat (confusing `taxRate` and `taxrate`) is mitigated by the `snake_case` convention. The **64-character maximum length** keeps diagnostics, tables, and audit logs readable while avoiding arbitrary truncation (Sebesta, 2019). Finally, **strictly reserving all 26 keywords** eliminates ambiguous statements such as `when when == true`, and **forbidding shadowing** prevents inner blocks from silently masking outer balances.

### 3.3 Input and Output Statements

#### A. Input Statement (`read`)

**Syntax:**

```text
read <identifier>;
read "<prompt>" into <identifier>;
```

**EBNF Grammar:**

```ebnf
input_stmt       = "read" , [ string_literal , "into" ] , identifier , ";" ;
```

**Examples:**

```fisca-stmt
set principal: money = 0.00;
set annual_rate: rate = 0%;
set term_months: int = 0;

read principal;
read "Enter annual interest rate (e.g., 6.5%): " into annual_rate;
read "Enter loan term in months: " into term_months;
```

**Explanation (Semantics):**

The `read` statement accepts one line of text from the active input stream (standard input by default) and stores it into an already-declared **mutable** (`set`) variable. Reading into an undeclared identifier, a `fix` constant, or an immutable `cycle` loop counter is rejected statically before execution. If an optional prompt string is supplied, it must be a literal `string_literal` (not a `text` variable or expression) so the parser can dispatch `STRING_LITERAL` versus `IDENT` with one token of lookahead. During interactive execution, the runtime displays the prompt without a trailing newline before reading the line (the CLI suppresses prompts in piped or `--input` batch mode unless `--prompts` is passed). Leading and trailing whitespace are trimmed, and the text is parsed strictly against the target variable's declared static type:

*Table 6. Strict Runtime Input Parsing Rules for `read`*

| Target Type | Accepted Input Pattern | Valid Example | Rejected Example |
| :--- | :--- | :--- | :--- |
| `money` | Optional `-`, digits, optional `.digits` (whole numbers like `500` accepted for input convenience; leading `+` rejected); quantized to 2 decimals via `roundTiesToEven` | `15000.50`, `500`, `-25.00` | `$500`, `+500`, `1,000`, `abc` |
| `rate` | Optional `-`, digits, optional `.digits`, mandatory trailing `%` (leading `+` rejected); rounded to scale 8 via `roundTiesToEven` if >6 fractional `%` digits | `6%`, `10.5%`, `0.25%` | `6.5` (no `%`), `+6%`, `6 %` |
| `int` | Optional `-`, ASCII digits only (leading `+` rejected) | `12`, `0`, `-3` | `12.0`, `+12`, `twelve` |
| `bool` | Exact lowercase `true` or `false` | `true`, `false` | `TRUE`, `yes`, `1` |
| `text` | Trimmed line text (may be empty) | `Prime Client` | None (only EOF fails) |

If the input stream reaches end-of-file (EOF) unexpectedly or the value violates the target type's pattern, Fisca halts deterministically with a `RuntimeError` reporting the exact line and expected type rather than storing a default `0` or corrupting subsequent balances.

#### B. Output Statement (`emit`)

**Syntax:**

```text
emit <expression> [, <expression> ...];
```

**EBNF Grammar:**

```ebnf
output_stmt      = "emit" , expression , { "," , expression } , ";" ;
```

**Examples:**

```fisca-stmt
// Assumes principal, annual_rate, and is_approved were declared above
emit "=== Loan Summary ===";
emit "Principal: ", principal, " | Rate: ", annual_rate;
emit "Approved: ", is_approved, " | Fee: ", principal * 1.5%;
```

**Explanation (Semantics):**

The `emit` statement accepts one or more comma-separated expressions (at least one is required). Expressions are evaluated strictly from **left to right**, ensuring deterministic behavior even when formatting complex calculations. Each value is converted to its canonical textual form (Table 3: `money` always displays two fractional digits such as `750.00`; `rate` displays as a percentage with redundant trailing fractional zeros trimmed such as `6%` or `5.25%`; `int` renders base-10 digits; `bool` renders `true` or `false`; `text` renders unquoted characters with escapes resolved). Formatted pieces are concatenated directly with **no hidden separator spaces** (giving authors full control over punctuation and alignment) and terminated by a single newline (`\n`). Supporting multiple arguments in `emit` removes the need for implicit string-plus-number coercion while keeping output statements concise.

### 3.4 Arithmetic, Relational, and Logical Operators

Fisca supports arithmetic, relational, and logical operators across its five primitive types. Because `text + money` is forbidden and `money * money` is dimensionally meaningless, every operator obeys a strict static type signature (Pierce, 2002). Table 7 catalogs all 17 expression operators supported by Fisca (19 rows showing overloaded `+` and `/` separately), Table 8 specifies precedence and associativity, and Table 9 defines the complete dimensional type matrix. Note that **`=`** is intentionally **not** an expression operator in Fisca: it is a statement-level initialization/assignment token restricted to `var_decl` and `assign_stmt` (Section 3.1). Separating `=` from the expression equality operator `==` forbids chained assignments (`a = b = 0`) and eliminates classic C-style bugs such as `when x = 5` (Sebesta, 2019).

*Table 7. Arithmetic, Relational, and Logical Operators in Fisca v0.1*

| Operator Category | Symbol / Keyword | Meaning | Example | Result |
| :--- | :--- | :--- | :--- | :--- |
| Arithmetic | `+` | Addition (or `text` concatenation) | `0.10 + 0.20` | `0.30` |
| Arithmetic | `+` (`text`) | String concatenation (`text + text`) | `"Tier: " + "Prime"` | `"Tier: Prime"` |
| Arithmetic | `-` | Subtraction | `500.00 - 125.50` | `374.50` |
| Arithmetic | `*` | Multiplication (dimension-safe) | `1000.00 * 5.25%` | `52.50` |
| Arithmetic | `/` | Division (`money / money` -> `rate`) | `250.00 / 1000.00` | `25%` |
| Arithmetic | `/` (`int`) | Integer division (truncates toward zero) | `-7 / 2` | `-3` |
| Arithmetic | `mod` | Integer remainder (dividend sign) | `14 mod 3` / `-7 mod 3` | `2` / `-1` |
| Arithmetic | `^` | Exponentiation (non-negative `int` exp) | `105% ^ 2` | `110.25%` |
| Arithmetic (Unary) | `+` | Unary numeric identity | `+250.00` | `250.00` |
| Arithmetic (Unary) | `-` | Unary numeric negation | `-250.00` | `-250.00` |
| Relational | `==` | Equal to (same type) | `0.10 + 0.20 == 0.30` | `true` |
| Relational | `!=` | Not equal to (same type) | `"Prime" != "Declined"` | `true` |
| Relational | `<` | Less than (ordered numeric) | `400.00 < 500.00` | `true` |
| Relational | `<=` | Less than or equal to | `100.00 <= 0.00` | `false` |
| Relational | `>` | Greater than (ordered numeric) | `780 > 700` | `true` |
| Relational | `>=` | Greater than or equal to | `750 >= 750` | `true` |
| Logical | `not` | Logical negation (`bool`) | `not false` | `true` |
| Logical | `and` | Short-circuit logical conjunction | `780 >= 750 and true` | `true` |
| Logical | `or` | Short-circuit logical disjunction | `0.00 <= 0.00 or false` | `true` |

**Precedence and Associativity:** **Operator precedence** determines which operator is grouped first when two adjacent operators occupy *different* levels (a lower level number in Table 8 binds more tightly, so `1 + 2 * 3` groups as `1 + (2 * 3)`). **Associativity** determines grouping when adjacent operators occupy the *same* level: *left-to-right* evaluates `(a op b) op c`, *right-to-left* evaluates `a op (b op c)`, and *non-associative* rejects unparenthesized chaining altogether. Non-logical binary operators evaluate their operands deterministically from left to right.

*Table 8. Operator Precedence and Associativity (1 = Highest, 9 = Lowest)*

| Level | Operators | Associativity | Grouping / Associativity Example |
| :--- | :--- | :--- | :--- |
| 1 | `( expr )`, literals, identifiers | N/A | `(1 + 2) * 3` (`9`) |
| 2 | `^` (exponentiation) | Right-to-left | `2 ^ 3 ^ 2` -> `2 ^ (3 ^ 2)` (`512`) |
| 3 | Unary `-`, `+` | Right-to-left | `--5` -> `-(-5)` (`5`); `-2 ^ 2` -> `-(2 ^ 2)` (`-4`) |
| 4 | `*`, `/`, `mod` | Left-to-right | `100 / 10 * 2` -> `(100 / 10) * 2` (`20`) |
| 5 | `+`, `-` | Left-to-right | `10.00 - 3.00 - 2.00` -> `(10.00 - 3.00) - 2.00` (`5.00`) |
| 6 | `==`, `!=`, `<`, `<=`, `>`, `>=` | Non-associative | `a < b < c` is rejected (use `a < b and b < c`) |
| 7 | `not` | Right-to-left | `not not true` -> `not (not true)`; `not a == b` -> `not (a == b)` |
| 8 | `and` | Left-to-right | `a and b and c` -> `(a and b) and c` |
| 9 | `or` | Left-to-right | `a or b or c` -> `(a or b) or c` |

*Table 9. Static Type-Compatibility Matrix for Binary and Unary Operators*

| Operator(s) | Allowed Operand Type(s) -> Result Type | Rounding / Runtime Rules |
| :--- | :--- | :--- |
| `+` | `money + money -> money`; `rate + rate -> rate`; `int + int -> int`; `text + text -> text` | Exact (scale-8 ceiling preserved for `rate`). No `text + money`. |
| `-` | `money - money -> money`; `rate - rate -> rate`; `int - int -> int` | Exact (scale-8 ceiling preserved for `rate`); `-0.00` normalized to `0.00`. |
| Unary `+`, `-` | `money -> money`; `rate -> rate`; `int -> int` | `+` is numeric identity; `-` negates sign (`-0.00` normalized to `0.00`). |
| `*` | `money * rate`, `rate * money`, `money * int`, `int * money -> money`; `rate * int`, `int * rate`, `rate * rate -> rate`; `int * int -> int` | `money` rounded to 2 decimals; `rate` to 8 decimals (`roundTiesToEven`). `money * money` is statically rejected. |
| `/` | `money / int -> money`; `money / money -> rate`; `rate / int -> rate`; `int / int -> int` | Single-step exact division with `roundTiesToEven` (no double rounding). `int / int` truncates toward zero. Zero divisor raises `RuntimeError`. |
| `mod` | `int mod int -> int` | Remainder preserving dividend sign; zero divisor raises `RuntimeError`. |
| `^` | `int ^ int -> int`; `rate ^ int -> rate` | Exponent must be `>= 0` (else `RuntimeError`); by convention `0 ^ 0 == 1` and `0% ^ 0 == 100%`. During `rate ^ int`, any intermediate product exceeding 16 fractional decimal digits is rounded to 16 fractional decimal digits via `roundTiesToEven`, then the final result is rounded to 8 decimals. Unary signs on an exponent require parentheses (e.g., `2 ^ (+2)` succeeds; `2 ^ (-1)` parses and raises `RuntimeError`). Runtime guards cap `int ^ int` results at 1,000,000 bits and `rate ^ int` at exponent 1,000,000 and 1,000,000 integer-part bits. |
| `==`, `!=` | `T op T -> bool` for any matching primitive `T` | Numeric equality compares mathematical value (`6% == 6.00%` is `true`). |
| `<`, `<=`, `>`, `>=` | `T op T -> bool` where `T` in `{money, rate, int}` | Ordered numeric types only; same type on both sides. |
| `not`, `and`, `or` | `bool -> bool` / `bool op bool -> bool` | `and`/`or` short-circuit left to right. |

**EBNF Grammar:**

```ebnf
expression       = logic_or ;
logic_or         = logic_and , { "or" , logic_and } ;
logic_and        = logic_not , { "and" , logic_not } ;
logic_not        = "not" , logic_not
                 | comparison ;
comparison       = additive , [ rel_op , additive ] ;
rel_op           = "==" | "!=" | "<=" | ">=" | "<" | ">" ;
additive         = multiplicative , { ( "+" | "-" ) , multiplicative } ;
multiplicative   = unary , { ( "*" | "/" | "mod" ) , unary } ;
unary            = ( "-" | "+" ) , unary
                 | power ;
power            = primary , [ "^" , power ] ;
primary          = "(" , expression , ")"
                 | literal
                 | identifier ;
```

**Key Design Choices:** (1) **Using `mod` instead of `%`:** Because `%` denotes a `rate` literal suffix (`12%`), assigning modulo to the keyword `mod` prevents lexical conflict and parser ambiguity. (2) **Non-associative relational operators:** Disallowing chained expressions like `1 < 2 < 3` avoids subtle bugs (such as comparing a boolean to an integer in C) and forces explicit `and` logic (Sebesta, 2019). (3) **Placing `not` below relational operators:** Writing `not balance == 0.00` parses as `not (balance == 0.00)` rather than a type error `(not balance) == 0.00`. (4) **Exponentiation tighter than unary sign:** Following standard mathematics and Python, `-2 ^ 2` evaluates to `-(2 ^ 2)` (`-4`), and because `power` recurses into `power` (which begins with `primary`, not `unary`), signed exponents require explicit parentheses (`2 ^ (+2)` or `2 ^ (-1)`). (5) **Short-circuit logical evaluation:** In `d != 0 and 10 / d == 2`, the right operand is skipped whenever `d != 0` is `false`, guarding safely against division by zero (Nystrom, 2021). (6) **Single-step exact division:** Fisca performs decimal division via scaled integer quotient and remainder in one step (`roundTiesToEven`), preventing double-rounding anomalies (IEEE, 2019).

**Examples:**

*Valid Expression Examples*

```fisca-stmt
// Assumes count: int and total: money are declared above
set interest: money = 50000.00 * (6% / 12);          // 250.00 (money)
set effective_rate: rate = 72500.00 / 650000.00;     // 11.153846% (rate)
set growth: rate = (100% + 6%) ^ 2 - 100%;           // 12.36% (rate)
set is_quarter_end: bool = 6 mod 3 == 0;             // true (bool)
set safe_check: bool = count != 0 and total / count > 100.00;
```

*Invalid Expressions Rejected Statically*

```fisca-invalid
folio InvalidOps {
    set bad_area: money = 100.00 * 50.00; // TypeError: cannot multiply money by money
    set bad_mix: money = 10.00 + 5%;      // TypeError: cannot add money and rate
}
```

### 3.5 Conditional Statements

**Syntax:**

```text
when <condition> {
    <statements>
} [else when <condition> {
    <statements>
} ...] [otherwise {
    <statements>
}]
```

**EBNF Grammar:**

```ebnf
conditional_stmt = "when" , expression , block ,
                   { "else" , "when" , expression , block } ,
                   [ "otherwise" , block ] ;
```

**Execution Behavior:**

Every condition expression in a `when` or `else when` clause **must** have static type `bool`; Fisca does not coerce numbers or strings into booleans. When execution reaches a conditional statement:

1. The initial `when` condition is evaluated. If it is **`true`**, its `{ ... }` block executes inside a new lexical scope, and all remaining `else when` and `otherwise` branches are skipped.
2. If it is **`false`**, each optional `else when` condition is evaluated sequentially from top to bottom. The **first** branch whose condition evaluates to **`true`** executes, and all subsequent branches are skipped.
3. If every `when` and `else when` condition evaluates to **`false`**, the optional `otherwise` block executes (if present). If `otherwise` is omitted, control proceeds directly to the statement following the conditional construct.

**Why no parentheses or braceless blocks?** Because `{` cannot appear inside any Fisca expression, omitting parentheses around `<condition>` keeps `when` strictly LL(1) while improving visual clarity. Simultaneously, requiring `{ ... }` around every branch completely eliminates the classic **dangling-else ambiguity** present in C and Java (Aho et al., 2007; Sebesta, 2019). Using `otherwise` (rather than bare `else {`) cleanly distinguishes the default fallback from an `else when` continuation.

**Sample Code:**

*Example 1: Single-Branch Guard (No `otherwise`)*

```fisca
folio LateFeeGuard {
    fix days_overdue: int = 10; // sample input
    set fee: money = 0.00;

    when days_overdue > 5 {
        fee = 250.00;
    }
    emit "Late fee: ", fee;
}
```

*Example 2: Two-Way Fee Waiver Check*

```fisca
folio FeeCheck {
    fix transfer_amount: money = 12000.00; // sample input
    set fee: money = 50.00;

    when transfer_amount >= 10000.00 {
        fee = 0.00;
        emit "Transfer fee waived.";
    } otherwise {
        emit "Standard fee applies: ", fee;
    }
}
```

*Example 3: Multi-Branch Tiered Discount Rule*

```fisca
folio DiscountRule {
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
}
```

*Example 4: Nested Conditional with Compound Guard*

```fisca
folio ApprovalGuard {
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
}
```

**Explanation:**

In **Example 1**, `days_overdue > 5` is **TRUE** (`10 > 5`), so `fee` becomes `250.00`; if `days_overdue` were `3` (**FALSE**), the block would be skipped silently (since `otherwise` is omitted) and `fee` would remain `0.00`. In **Example 2**, `transfer_amount >= 10000.00` is **TRUE**, emitting `Transfer fee waived.`; for `5000.00` (**FALSE**), execution enters `otherwise` and emits `Standard fee applies: 50.00`. In **Example 3**, the first two checks (`>= 10000.00` and `>= 5000.00`) are **FALSE**, while the third (`3500.00 >= 2000.00`) is **TRUE**, emitting `Tier: Silver | Discount: 175.00` and skipping `otherwise`. In **Example 4**, the outer guard (`age >= 21 and has_income`) is **TRUE**, so the inner guard executes; `debt_ratio <= 35%` is **TRUE**, emitting `Pre-approved` (if **FALSE**, it emits `Manual underwriting required`; if the outer guard is **FALSE**, the inner conditional is never evaluated and it emits `Ineligible applicant`).

### 3.6 Iterative Statements

Fisca provides **two structurally distinct iteration constructs** tailored to the two fundamental patterns of financial repetition: **fixed-period schedules** (`cycle`) and **condition-driven convergence** (`until ... cap ...`). Both are pre-test, single-entry/single-exit loops grouped under `iteration_stmt` (Scott & Aldrich, 2025; Sebesta, 2019):

```ebnf
iteration_stmt   = cycle_stmt | until_stmt ;
```

#### A. First Iteration Construct: `cycle`

- **Name of the construct:** `cycle` (Definite, Count-Controlled Schedule Loop).
- **Purpose:** Repeats a block across a known, inclusive sequence of integer periods, such as 12 monthly billing cycles, quarterly audits (`by 3`), or reverse countdowns (`by -1`).

**Syntax:**

```text
cycle <counter> from <start_expr> to <end_expr> [by <step_expr>] {
    <statements>
}
```

**EBNF Grammar:**

```ebnf
cycle_stmt       = "cycle" , identifier , "from" , expression , "to" , expression ,
                   [ "by" , expression ] , block ;
```

**Sample Code:**

*Sample 1: Fixed-Period Depreciation (Default Step = 1)*

```fisca
folio StraightLineDepreciation {
    set asset_value: money = 40000.00;
    fix annual_drop: money = 8000.00;

    cycle year from 1 to 4 {
        asset_value = asset_value - annual_drop;
        emit "End of Year ", year, " | Book Value: ", asset_value;
    }
}
```

*Expected output:* Four lines showing Book Value `32000.00`, `24000.00`, `16000.00`, and `8000.00`.

*Sample 2: Custom Positive and Negative Steps (`by`)*

```fisca
folio StepSchedules {
    cycle quarter_month from 3 to 12 by 3 {
        emit "Quarterly closing at month ", quarter_month;
    }
    cycle countdown from 3 to 1 by -1 {
        emit "Days until maturity: ", countdown;
    }
}
```

*Expected output:* Months `3`, `6`, `9`, `12`, followed by countdown `3`, `2`, `1`.

**Execution Behavior (Start, Continuation, and Termination):**

1. **Initialization (Start):** All bound expressions (`from`, `to`, and optional `by`, which defaults to `1`) must have static type `int` and are evaluated **exactly once** before iteration begins. Mutating a variable referenced in `to` inside the body does not alter the remaining iterations, preventing accidental loop corruption (Sebesta, 2019). If `step == 0`, execution halts immediately with a `RuntimeError`.
2. **Counter scoping:** `<counter>` is automatically introduced as an **immutable** `int` scoped strictly to the `cycle` body, initialized to `<start_expr>`. Reassigning `<counter>`, reading into it, or shadowing an outer variable is rejected statically.
3. **Pre-test condition (Continuation):** Before each iteration, Fisca evaluates `counter <= end` when `step > 0`, or `counter >= end` when `step < 0`. If `true`, the loop body executes in a fresh iteration scope; if `false`, the loop terminates immediately (thus `cycle i from 5 to 1` with default step `1` executes zero times).
4. **Update and termination:** After each iteration completes, `counter` advances to `counter + step` and control returns to the pre-test check. Once `counter` passes `end`, the loop exits cleanly and `<counter>` goes out of scope. Because `step != 0`, bounds are fixed integers, and arbitrary-precision `int` cannot overflow or wrap around on `counter + step`, every `cycle` loop is guaranteed to terminate.

#### B. Second Iteration Construct: `until ... cap ...`

- **Name of the construct:** `until ... cap ...` (Indefinite, Condition-Controlled Bounded Loop).
- **Purpose:** Repeats a block until a target financial state holds (for example, `balance <= 0.00` or `saved >= goal`), while enforcing a **mandatory `cap` iteration bound** so misconfigured rules or negative-amortization loans can never hang execution indefinitely.

**Syntax:**

```text
until <stop_condition> cap <max_iterations> {
    <statements>
}
```

**EBNF Grammar:**

```ebnf
until_stmt       = "until" , expression , "cap" , expression , block ;
```

**Sample Code:**

*Sample 1: Savings Target Convergence*

```fisca
folio SavingsTracker {
    set saved: money = 10000.00;
    fix deposit: money = 3000.00;
    fix goal: money = 20000.00;
    set months: int = 0;

    until saved >= goal cap 120 {
        months = months + 1;
        saved = saved + deposit;
    }
    emit "Reached ", saved, " in ", months, " months.";
}
```

*Expected output:* `Reached 22000.00 in 4 months.`

*Sample 2: Detecting Cap Exhaustion on an Unpayable Loan*

```fisca
folio SafePayoff {
    set balance: money = 100000.00;
    fix monthly_rate: rate = 1%;
    fix payment: money = 500.00; // Less than 1000.00 first-month interest!

    until balance <= 0.00 cap 12 {
        balance = balance + balance * monthly_rate - payment;
    }
    when balance > 0.00 {
        emit "Stopped safely at cap. Remaining balance: ", balance;
    }
}
```

*Expected output:* `Stopped safely at cap. Remaining balance: 106341.24`

**Execution Behavior (Start, Continuation, and Termination):**

1. **Initialization (Start):** `<stop_condition>` must have static type `bool`, and the `cap` bound `<max_iterations>` must have static type `int`. The `<max_iterations>` expression is evaluated **exactly once** before iteration begins. If `max_iterations < 0`, Fisca raises a `RuntimeError`. An internal hidden counter `iterations` starts at `0`.
2. **Pre-test check (Continuation):** Before each iteration, Fisca first checks `iterations < max_iterations`. If `iterations == max_iterations`, the loop terminates cleanly without executing the body (so `cap 0` always runs zero times and never evaluates `<stop_condition>`). Otherwise, Fisca evaluates `<stop_condition>`: if it is **`false`**, the loop body executes in a fresh lexical scope; if it is **`true`**, the loop terminates immediately.
3. **Update and termination:** After each body execution, `iterations` increments by `1` and control returns to the pre-test check. Because `<stop_condition>` is negated compared to a `while` loop, the loop stops the moment the goal becomes `true`. Clean soft termination on cap exhaustion lets subsequent `when` statements inspect whether the goal succeeded or the safety bound was reached, without requiring exception-handling syntax in v0.1.

*Table 10. Comparison of Fisca's Two Iteration Constructs*

| Characteristic | `cycle` | `until ... cap ...` |
| :--- | :--- | :--- |
| Control Mechanism | Definite, count-controlled (range) | Indefinite, condition-controlled (bounded) |
| Evaluation Timing | Pre-test (bounds & step evaluated once) | Pre-test (`cap` bound evaluated once; condition per step) |
| Continuation Condition | `counter <= end` (`step > 0`) or `counter >= end` (`step < 0`) | `iterations < max_iterations` AND `stop_condition == false` |
| Automatic Loop Variable | Yes (immutable scoped `int` counter) | None (user manages domain state explicitly) |
| Termination Guarantee | Always terminates (`step == 0` rejected) | Always terminates (bounded by `max_iterations >= 0`) |
| Primary Financial Use | Fixed-term schedules, quarters, countdowns | Payoff convergence, savings goals, threshold loops |

## IV. CONSOLIDATED EBNF GRAMMAR

The complete formal syntax of Fisca v0.1 is specified using Extended Backus-Naur Form (EBNF) in accordance with **ISO/IEC 14977:1996** (International Organization for Standardization & International Electrotechnical Commission [ISO/IEC], 1996), unifying the concise repetition and optionality notation advocated by Wirth (1977). The canonical source file `spec/fisca.ebnf` contains **42 productions** (25 syntactic rules and 17 lexical rules), all of which are reachable from `{program, trivia}` with zero undefined nonterminals. Every fenced Fisca code listing in Sections III and V is mechanically parsed directly against `spec/fisca.ebnf` (and through the TypeScript lexer and parser) by the repository's automated verifier (`npm run verify:spec`).

### 4.1 EBNF Notation Key

*Table 11. ISO/IEC 14977 EBNF Notation Key Used in This Document*

| Symbol | Meaning | Example / Usage |
| :--- | :--- | :--- |
| `name_here` | Nonterminal symbol (`lowercase_underscore`; a common extension to ISO/IEC 14977 space-separated meta-identifiers) | `var_decl`, `logic_and` |
| `=` | Is defined as (separates left-hand nonterminal from its rule body) | `mutability = "set" \| "fix" ;` |
| `;` | Ends a grammar rule | Terminates every production |
| `,` | Concatenation (ordered sequence) | `"folio" , identifier , block` |
| `\|` | Alternative (logical choice) | `"true" \| "false"` |
| `[ ... ]` | Optional element (0 or 1 occurrence) | `[ "by" , expression ]` |
| `{ ... }` | Repetition (0 or more occurrences) | `{ statement }` |
| `( ... )` | Grouping | `( "+" \| "-" )` |
| `"..."` / `'...'` | Terminal string literal (single quotes used when enclosing `"`) | `"when"`, `'"'` |
| `-` | Exception (set difference: matches left but not right) | `raw_identifier - reserved_keyword` |
| `? ... ?` | Special sequence (informal prose specification of a character set) | `? horizontal tab (U+0009) ?` |
| `(* ... *)` | Meta-comment (ignored by EBNF processors) | `(* 1. Variable Declaration Grammar *)` |

> **Note on ISO/IEC 14977 Terminal Literals:** Under ISO/IEC 14977 (ISO/IEC, 1996), backslashes inside terminal quotes are **not** escape characters. Therefore, `"\"` denotes a single literal backslash character, and `'"'` denotes a single literal double-quote character. In `escape_seq`, `"\" , "n"` matches the two-character sequence `\n` inside a Fisca string literal.

### 4.2 Complete Grammar Rules

The 42 rules below are grouped into the seven required categories and included verbatim from `spec/fisca.ebnf`, paired with concise explanations of each category's role. Lexical trivia (`trivia`, consisting of whitespace and comments) may appear freely between any two syntactic tokens, and maximal-munch tokenization resolves `rate_literal` (`12.5%`), `money_literal` (`12.50`), and `int_literal` (`12`), as well as two-character operators (`==`, `!=`, `<=`, `>=`). The 64-character identifier cap is an extra-grammatical lexical constraint enforced by the lexer.

#### 1. Variable Declaration Grammar

```ebnf
var_decl         = mutability , identifier , ":" , type_name , "=" , expression , ";" ;
mutability       = "set" | "fix" ;
type_name        = "money" | "rate" | "int" | "bool" | "text" ;
assign_stmt      = identifier , "=" , expression , ";" ;
```

*Explanation:* `var_decl` requires an explicit mutability keyword (`set` or `fix`), an identifier, a colon-prefixed primitive `type_name`, and a mandatory `=` initializer terminated by `;`. `assign_stmt` provides standalone reassignment to an existing mutable binding; keeping `=` solely inside these statement rules excludes assignment from expressions.

#### 2. Identifier Grammar

```ebnf
identifier       = raw_identifier - reserved_keyword ;
raw_identifier   = letter , { letter | digit | "_" } ; (* max 64 chars, enforced lexically *)
reserved_keyword = "and" | "bool" | "by" | "cap" | "cycle" | "else"
                 | "emit" | "false" | "fix" | "folio" | "from" | "int"
                 | "into" | "mod" | "money" | "not" | "or" | "otherwise"
                 | "rate" | "read" | "set" | "text" | "to" | "true"
                 | "until" | "when" ;
```

*Explanation:* `raw_identifier` matches any ASCII letter followed by zero or more ASCII letters, digits, or underscores (bounded to 64 characters by the lexer). `identifier` applies the ISO/IEC 14977 set-difference operator (`-`) to exclude all 26 lowercase entries of `reserved_keyword`, ensuring keywords can never collide with user-defined names.

#### 3. Input and Output Grammar

```ebnf
input_stmt       = "read" , [ string_literal , "into" ] , identifier , ";" ;
output_stmt      = "emit" , expression , { "," , expression } , ";" ;
```

*Explanation:* `input_stmt` accepts either `read <id>;` or `read "<prompt>" into <id>;`. Requiring a literal string (rather than an arbitrary expression) preserves single-token LL(1) dispatch after `read`. `output_stmt` requires at least one `expression` after `emit`, followed by zero or more comma-separated expressions.

#### 4. Expression and Operator Grammar

```ebnf
expression       = logic_or ;
logic_or         = logic_and , { "or" , logic_and } ;
logic_and        = logic_not , { "and" , logic_not } ;
logic_not        = "not" , logic_not
                 | comparison ;
comparison       = additive , [ rel_op , additive ] ;
rel_op           = "==" | "!=" | "<=" | ">=" | "<" | ">" ;
additive         = multiplicative , { ( "+" | "-" ) , multiplicative } ;
multiplicative   = unary , { ( "*" | "/" | "mod" ) , unary } ;
unary            = ( "-" | "+" ) , unary
                 | power ;
power            = primary , [ "^" , power ] ;
primary          = "(" , expression , ")"
                 | literal
                 | identifier ;
```

*Explanation:* Precedence levels 1 through 9 are stratified directly into the grammar from lowest (`logic_or`) to highest (`primary`), with zero left recursion. Repetition braces (`{ ... }`) encode left-associative operators, right-recursion (`logic_not`, `unary`, `power`) encodes right-associative operators, and the optional bracket (`[ rel_op , additive ]`) inside `comparison` enforces non-associative relational operators.

#### 5. Conditional Statement Grammar

```ebnf
conditional_stmt = "when" , expression , block ,
                   { "else" , "when" , expression , block } ,
                   [ "otherwise" , block ] ;
```

*Explanation:* `conditional_stmt` requires an initial `when` guard and `block`, allows zero or more `else when` continuations, and permits one optional trailing `otherwise` fallback. Because `block` always mandates `{ ... }` and `{` cannot occur in expressions, no parentheses are needed and dangling-else ambiguity cannot arise.

#### 6. Iteration Statement Grammar

```ebnf
iteration_stmt   = cycle_stmt | until_stmt ;
cycle_stmt       = "cycle" , identifier , "from" , expression , "to" , expression ,
                   [ "by" , expression ] , block ;
until_stmt       = "until" , expression , "cap" , expression , block ;
```

*Explanation:* `iteration_stmt` unifies Fisca's two distinct loop forms: `cycle_stmt` (definite range loop with mandatory `from`/`to` bounds and optional `by` step) and `until_stmt` (indefinite condition loop with a mandatory `cap` iteration bound). Because `from`, `to`, `by`, `cap`, and `{` are reserved delimiters outside expressions, both headers parse cleanly without backtracking.

#### 7. Other Necessary Grammar Rules

```ebnf
program          = "folio" , identifier , block ;
block            = "{" , { statement } , "}" ;
statement        = var_decl
                 | assign_stmt
                 | input_stmt
                 | output_stmt
                 | conditional_stmt
                 | iteration_stmt ;

literal          = rate_literal
                 | money_literal
                 | int_literal
                 | bool_literal
                 | string_literal ;

rate_literal     = digit , { digit } , [ "." , digit , { digit } ] , "%" ;
money_literal    = digit , { digit } , "." , digit , { digit } ;
int_literal      = digit , { digit } ;
bool_literal     = "true" | "false" ;
string_literal   = '"' , { string_char } , '"' ;
string_char      = ( printable_char - ( '"' | "\" ) ) | escape_seq ;
escape_seq       = "\" , ( '"' | "\" | "n" | "t" ) ;

letter           = "a" | "b" | "c" | "d" | "e" | "f" | "g" | "h" | "i" | "j"
                 | "k" | "l" | "m" | "n" | "o" | "p" | "q" | "r" | "s" | "t"
                 | "u" | "v" | "w" | "x" | "y" | "z"
                 | "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I" | "J"
                 | "K" | "L" | "M" | "N" | "O" | "P" | "Q" | "R" | "S" | "T"
                 | "U" | "V" | "W" | "X" | "Y" | "Z" ;
digit            = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" ;
printable_char   = ? Unicode scalar except C0/C1 controls, LF, CR, U+2028, U+2029 ? ;

(* Lexical trivia: permitted between any two syntactic tokens *)

trivia           = { whitespace | line_comment | block_comment } ;
whitespace       = " " | ? horizontal tab (U+0009) ? | ? newline (LF, CR, or CRLF) ? ;
line_comment     = "//" , { ? any character excluding LF and CR ? } ;
block_comment    = "/*" , { ? any character not starting closing "*/" ? } , "*/" ;
```

*Explanation:* `program` is the top-level start symbol wrapping one named `folio` and its `{ ... }` `block` of zero or more `statement` elements. `literal` lists the five literal token forms (`rate_literal` with `%`, `money_literal` with a required `.`, `int_literal`, `bool_literal`, and `string_literal`), where `string_char` admits any scalar Unicode character except quotes, backslashes, controls, and line breaks alongside `escape_seq` (`\"`, `\\`, `\n`, `\t`). Finally, `letter`, `digit`, and `printable_char` specify character primitives, while `trivia` defines skipped whitespace and non-nested `//` and `/* ... */` comments between syntactic tokens.

**Unambiguity and LL(1) Verification:** Among the 42 rules, the **17 lexical rules** are resolved by maximal-munch tokenization, while the **25 syntactic rules** are **strictly LL(1) at the token level** and unambiguous (Aho et al., 2007; Nystrom, 2021). Every alternative in `statement` starts with a pairwise-disjoint `FIRST` set (Table 12), `primary` separates `(`, literals, and identifiers on one token, and every optional or repetitive clause has disjoint `FIRST` and `FOLLOW` sets (for example, `}` vs. `FIRST(statement)` in `block`, `"else"` vs. `"otherwise"` vs. `FOLLOW(conditional_stmt)`, `"by"` vs. `"{"` in `cycle_stmt`, and `string_literal` vs. `identifier` in `input_stmt`). Consequently, Fisca is parsed deterministically with one token of lookahead and zero backtracking.

*Table 12. Pairwise-Disjoint FIRST Sets for `statement` (LL(1) Proof Sketch)*

| Statement Nonterminal | FIRST Set (1-Token Lookahead) | Overlap with Other Statements |
| :--- | :--- | :--- |
| `var_decl` | `{ "set", "fix" }` | None |
| `assign_stmt` | `{ identifier }` (excludes all keywords) | None |
| `input_stmt` | `{ "read" }` | None |
| `output_stmt` | `{ "emit" }` | None |
| `conditional_stmt` | `{ "when" }` | None |
| `iteration_stmt` | `{ "cycle", "until" }` | None |

## V. INTEGRATED SAMPLE PROGRAM

### 5.1 Program Title

**Tiered Micro-Loan Eligibility and Payoff Simulator** (`examples/loan_payoff.fsc`)

### 5.2 Program Code

The complete listing below is loaded verbatim from `examples/loan_payoff.fsc` in the Fisca repository. It exercises all required language features, including **both** iteration constructs (`cycle` and `until ... cap ...`).

*`examples/loan_payoff.fsc` (Complete Integrated Sample Program, 124 lines)*

```fisca
/*
 * Tiered Micro-Loan Eligibility and Payoff Simulator
 * Integrated sample program demonstrating Fisca v0.1 core features:
 *   - Explicit declarations (fix and set) across all 5 primitive types
 *   - Prompted typed input (read ... into ...) and formatted output (emit)
 *   - Arithmetic (+, -, *, /, mod, ^), relational, and logical operators
 *   - Multi-branch conditional (when / else when / otherwise)
 *   - Both iteration constructs (cycle and until ... cap ...)
 */
folio LoanPayoff {
    // Fixed policy constants (immutable)
    fix fee_rate: rate = 1.5%;
    fix prime_min_score: int = 750;
    fix standard_min_score: int = 650;
    fix prime_max_loan: money = 500000.00;
    fix standard_max_loan: money = 300000.00;
    fix max_months: int = 120;

    // Mutable input variables
    set principal: money = 0.00;
    set credit_score: int = 0;
    set monthly_payment: money = 0.00;
    set preview_months: int = 0;

    read "Enter loan principal: " into principal;
    read "Enter credit score: " into credit_score;
    read "Enter monthly payment: " into monthly_payment;
    read "Enter preview months: " into preview_months;

    // Validate positive amounts before evaluating eligibility
    when principal <= 0.00 or monthly_payment <= 0.00 or preview_months < 0 {
        emit "Error: Principal and payment must be positive; " +
            "preview months cannot be negative.";
    } otherwise {
        set tier: text = "Declined";
        set annual_rate: rate = 0%;
        set approved: bool = false;

        when credit_score >= prime_min_score and principal <= prime_max_loan {
            tier = "Prime";
            annual_rate = 6%;
            approved = true;
        } else when credit_score >= standard_min_score and principal <= standard_max_loan {
            tier = "Standard";
            annual_rate = 10.5%;
            approved = true;
        } otherwise {
            tier = "Declined";
            approved = false;
        }

        emit "=== Loan Evaluation ===";
        emit "Tier: ", tier;
        emit "Approved: ", approved;

        when not approved {
            emit "Application does not meet minimum score or principal limits.";
        } otherwise {
            fix monthly_rate: rate = annual_rate / 12;
            fix origination_fee: money = principal * fee_rate;
            fix net_disbursement: money = principal - origination_fee;
            fix two_year_growth: rate = (100% + annual_rate) ^ 2 - 100%;

            emit "Annual Rate: ", annual_rate;
            emit "Monthly Rate: ", monthly_rate;
            emit "Origination Fee: ", origination_fee;
            emit "Net Disbursement: ", net_disbursement;
            emit "2-Year Compound Growth: ", two_year_growth;
            emit "--- Schedule Preview ---";

            // Definite loop: fixed-period preview schedule
            set preview_balance: money = principal;
            cycle month from 1 to preview_months {
                when preview_balance > 0.00 {
                    set interest: money = preview_balance * monthly_rate;
                    set due: money = preview_balance + interest;
                    set paid: money = monthly_payment;
                    when paid > due {
                        paid = due;
                    }
                    preview_balance = due - paid;

                    when month mod 3 == 0 {
                        emit "Month ", month, " [Q", month / 3, "] | Paid: ", paid,
                            " | Interest: ", interest, " | Balance: ", preview_balance;
                    } otherwise {
                        emit "Month ", month, " | Paid: ", paid,
                            " | Interest: ", interest, " | Balance: ", preview_balance;
                    }
                }
            }

            // Bounded indefinite loop: simulate payoff up to max_months
            set balance: money = principal;
            set months_elapsed: int = 0;
            set total_interest: money = 0.00;
            set total_paid: money = 0.00;

            until balance <= 0.00 cap max_months {
                months_elapsed = months_elapsed + 1;
                set m_interest: money = balance * monthly_rate;
                set m_due: money = balance + m_interest;
                set m_paid: money = monthly_payment;
                when m_paid > m_due {
                    m_paid = m_due;
                }
                balance = m_due - m_paid;
                total_interest = total_interest + m_interest;
                total_paid = total_paid + m_paid;
            }

            emit "--- Payoff Summary ---";
            when balance == 0.00 {
                emit "Status: Paid in full";
                emit "Months to Payoff: ", months_elapsed;
            } otherwise {
                emit "Status: Cap reached (not fully paid within ", max_months, " months)";
                emit "Remaining Balance: ", balance;
            }
            emit "Total Interest Paid: ", total_interest;
            emit "Total Amount Paid: ", total_paid;
        }
    }
}
```

### 5.3 Program Explanation

The `LoanPayoff` folio evaluates a borrower's micro-loan request, displays a fixed-length amortization preview, and simulates full payoff under a deterministic 120-month safety cap. Execution proceeds in six sequential phases:

1. **Policy constants and input declarations (L11–23):** Six `fix` constants lock the origination fee (`1.5%`), credit-score thresholds (`750` and `650`), maximum loan principals (`500000.00` and `300000.00`), and maximum simulation cap (`120` months). Four `set` variables (`principal`, `credit_score`, `monthly_payment`, `preview_months`) are explicitly initialized to zero before receiving input.
2. **Prompted typed input (L25–28):** Four `read "..." into <id>;` statements capture borrower values and enforce strict runtime parsing against each variable's declared static type (rejecting malformed currency or non-integer scores before calculations begin).
3. **Input guard and tier classification (L30–54):** An outer `when` statement uses `<=`, `<`, and `or` to reject non-positive principal/payment amounts or negative preview counts (concatenating the error message with `+` on L32–33). Inside `otherwise`, a multi-branch `when / else when / otherwise` uses `>=`, `<=`, and `and` together with `assign_stmt` reassignments (L40–49) to update `tier` (`text`), `annual_rate` (`rate`), and `approved` (`bool`), then emits the evaluation header.
4. **Rejection check and derived metrics (L56–69):** The guard `when not approved` demonstrates logical negation using the `not` keyword (its precedence below relational operators is illustrated by `not balance == 0.00` in Section 3.4). For approved loans, four `fix` derived constants compute `monthly_rate` (`annual_rate / 12`), `origination_fee` (`principal * fee_rate`), `net_disbursement` (`principal - origination_fee`), and a two-year compounded growth benchmark `(100% + annual_rate) ^ 2 - 100%`.
5. **Fixed-period schedule preview (`cycle`, L71–91):** A definite `cycle month from 1 to preview_months` loop computes monthly interest (rounded via `roundTiesToEven` to two decimals), clamps the payment to `due` on the final month using a single-branch `when` (L78–80) so the balance never drops below `0.00`, and uses `month mod 3 == 0` with integer division `month / 3` to tag every third month as a quarterly checkpoint (`[Q1]`, `[Q2]`, etc.).
6. **Bounded payoff simulation (`until ... cap ...`, L93–121):** An indefinite `until balance <= 0.00 cap max_months` loop simulates monthly repayment until the balance reaches zero or `120` months elapse, accumulating `total_interest` and `total_paid`. A final `when balance == 0.00` branch (L113–119) reports either full payoff or clean cap termination (safely handling negative amortization without hanging).

*Table 13. Feature Coverage Matrix for `examples/loan_payoff.fsc`*

| Required Feature | Where Demonstrated in `LoanPayoff` |
| :--- | :--- |
| 1. Variable declaration & assignment | `fix` constants (`fee_rate`, `max_months`, `monthly_rate`), `set` variables across all 5 types (`money`, `rate`, `int`, `bool`, `text`), and `assign_stmt` reassignments (e.g., `tier = "Prime";`, `balance = m_due - m_paid;`). |
| 2. Input statement | Four prompted `read "..." into <id>;` statements (L25–28) reading `money` and `int` values. |
| 3. Output statement | Multiple `emit` statements combining string literals and variables/expressions of all 5 types (`text` `tier`, `money`, `rate`, `int`, and `bool`). |
| 4. Arithmetic operators | `+` (numeric addition and `text` concatenation on L32), `-`, `*`, `/` (`rate / int` and `int / int`), `mod` (`month mod 3`), and `^` (`(100% + annual_rate) ^ 2`). |
| 5. Relational & logical operators | `<=`, `<`, `>=`, `>`, `==`, plus `and`, `or`, and `not` (`not approved`). |
| 6. Conditional statement | Single-branch `when`, two-way `when / otherwise`, multi-branch `when / else when / otherwise`, and nested `when`. |
| 7. Iteration constructs (both) | `cycle month from 1 to preview_months` (definite) AND `until balance <= 0.00 cap max_months` (bounded indefinite). |

### 5.4 Sample Input and Output

The three test runs below were executed directly against the Fisca v0.1 reference interpreter and embedded verbatim. In batch input-file mode (`--input <file>`), prompts are suppressed by default for clean standard output (pass `--prompts` or run interactively in a terminal to view prompts).

#### Run 1: Prime Tier – Approved and Paid in Full

**Sample Input:**

*Interactive Prompt Transcript (Run 1: principal, credit score, monthly payment, preview months)*

```text
Enter loan principal: 50000.00
Enter credit score: 780
Enter monthly payment: 5000.00
Enter preview months: 3
```

**Expected Output:**

*Verified Interpreter Output (Run 1)*

```text
=== Loan Evaluation ===
Tier: Prime
Approved: true
Annual Rate: 6%
Monthly Rate: 0.5%
Origination Fee: 750.00
Net Disbursement: 49250.00
2-Year Compound Growth: 12.36%
--- Schedule Preview ---
Month 1 | Paid: 5000.00 | Interest: 250.00 | Balance: 45250.00
Month 2 | Paid: 5000.00 | Interest: 226.25 | Balance: 40476.25
Month 3 [Q1] | Paid: 5000.00 | Interest: 202.38 | Balance: 35678.63
--- Payoff Summary ---
Status: Paid in full
Months to Payoff: 11
Total Interest Paid: 1423.96
Total Amount Paid: 51423.96
```

*Audit check:* In plain arithmetic, principal plus total interest is 50000.00 + 1423.96 = 51423.96, matching Total Amount Paid exactly to the cent. For Month 3 interest, `40476.25 * 0.5%` equals 202.38125 before rounding, which deterministically rounds to 202.38 via `roundTiesToEven`.

#### Run 2: Standard Tier – Negative Amortization Caught by `cap 120`

**Sample Input:**

*Raw Input Lines (Run 2: principal, credit score, monthly payment, preview months)*

```text
200000.00
700
1000.00
2
```

**Expected Output:**

*Verified Interpreter Output (Run 2)*

```text
=== Loan Evaluation ===
Tier: Standard
Approved: true
Annual Rate: 10.5%
Monthly Rate: 0.875%
Origination Fee: 3000.00
Net Disbursement: 197000.00
2-Year Compound Growth: 22.1025%
--- Schedule Preview ---
Month 1 | Paid: 1000.00 | Interest: 1750.00 | Balance: 200750.00
Month 2 | Paid: 1000.00 | Interest: 1756.56 | Balance: 201506.56
--- Payoff Summary ---
Status: Cap reached (not fully paid within 120 months)
Remaining Balance: 358111.03
Total Interest Paid: 278111.03
Total Amount Paid: 120000.00
```

*Audit check:* Because Month 1 interest (1750.00) exceeds the 1000.00 payment, the balance grows every month. A naive `while (balance > 0)` loop in a general-purpose language would run forever; Fisca's `cap 120` halts cleanly while preserving exact conservation: 200000.00 + 278111.03 - 120000.00 = 358111.03.

#### Run 3: Below Minimum Credit Score – Declined

**Sample Input:**

*Raw Input Lines (Run 3: principal, credit score, monthly payment, preview months)*

```text
100000.00
580
4000.00
3
```

**Expected Output:**

*Verified Interpreter Output (Run 3)*

```text
=== Loan Evaluation ===
Tier: Declined
Approved: false
Application does not meet minimum score or principal limits.
```

## VI. CONCLUSION

**Fisca v0.1** demonstrates how principles from programming language theory combine into a cohesive, practical, and original domain-specific language. Its core features include five exact primitive types (`money`, `rate`, `int`, `bool`, `text`) with zero binary floating-point arithmetic, explicit static typing with `set`/`fix` mutability separation, dimensional operator safety (rejecting `money * money` statically), native percentage literals (`5.25%`) paired with an unambiguous `mod` keyword, strict typed `read` input and multi-expression `emit` output, brace-delimited `when / else when / otherwise` conditionals, and two complementary iteration constructs (`cycle` for definite schedules and `until ... cap ...` for guaranteed-terminating condition loops).

**Advantages and Real-World Applications:** By elevating exact base-10 arithmetic, explicit immutability, and bounded loops from optional library conventions into language rules, Fisca reduces both rounding errors and control-flow defects while staying readable to non-programmer auditors. Beyond this academic specification, the project ships as a working, MIT-licensed open-source reference implementation in TypeScript with zero runtime dependencies (https://github.com/r-bug-r/fisca), featuring a `BigInt`-backed `Decimal` engine, lexer, recursive-descent parser, static typechecker, and tree-walk interpreter (Nystrom, 2021), plus a CLI (`run`, `check`, `ast`, `tokens`, `eval`), automated test suite, and an independent ISO/IEC 14977 EBNF verifier. Its public roadmap outlines v0.2+ extensions such as user-defined `rule` functions, explicit ISO 4217 currency tags (`PHP`, `USD`), `on cap` handlers, and structured records.

**How Fisca Addresses Its Purpose:** Every feature in Fisca maps directly back to its motivating financial hazards: `money` and `roundTiesToEven` eliminate `0.1 + 0.2` drift; `rate` stops percentage-scale confusion; `fix` protects policy constants; `read` blocks silent bad input; and `cap` turns runaway negative-amortization loops into clean, inspectable outcomes.

**What Our Group Learned:** Designing a programming language from first principles taught us that syntax choices carry immediate semantic and parsing consequences. Decisions as small as allowing `%` on rate literals forced careful operator design (`mod`), placing `not` below relational operators prevented counterintuitive boolean errors, and requiring mandatory braces removed dangling-else ambiguity at the grammar level. Most importantly, implementing a real interpreter and independent EBNF verifier alongside the paper proved that writing an accurate grammar is an engineering discipline where every rule, precedence tier, edge case, and sample program must agree with zero drift.

## VII. REFERENCES

Aho, A. V., Lam, M. S., Sethi, R., & Ullman, J. D. (2007). *Compilers: Principles, techniques, and tools* (2nd ed.). Pearson.

Böhm, C., & Jacopini, G. (1966). Flow diagrams, Turing machines and languages with only two formation rules. *Communications of the ACM*, *9*(5), 366–371. https://doi.org/10.1145/355592.365646

Cowlishaw, M. F. (2003). Decimal floating-point: Algorism for computers. In *Proceedings of the 16th IEEE Symposium on Computer Arithmetic (ARITH-16)* (pp. 104–111). IEEE Computer Society. https://doi.org/10.1109/ARITH.2003.1207666

Fowler, M. (with Parsons, R.). (2011). *Domain-specific languages*. Addison-Wesley Professional.

Gosling, J., Joy, B., Steele, G., Bracha, G., Buckley, A., Smith, D., & Bierman, G. (2023). *The Java language specification, Java SE 21 edition*. Oracle America. https://docs.oracle.com/javase/specs/jls/se21/html/index.html

Institute of Electrical and Electronics Engineers. (2019). *IEEE standard for floating-point arithmetic* (IEEE Std 754-2019). https://doi.org/10.1109/IEEESTD.2019.8766229

International Organization for Standardization & International Electrotechnical Commission. (1996). *Information technology: Syntactic metalanguage: Extended BNF* (ISO/IEC Standard No. 14977:1996).

Mernik, M., Heering, J., & Sloane, A. M. (2005). When and how to develop domain-specific languages. *ACM Computing Surveys*, *37*(4), 316–344. https://doi.org/10.1145/1118890.1118892

Nystrom, R. (2021). *Crafting interpreters*. Genever Benning.

Oracle. (2023). *BigDecimal (Java SE 21 & JDK 21)*. https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/math/BigDecimal.html

Pierce, B. C. (2002). *Types and programming languages*. MIT Press.

Scott, M. L., & Aldrich, J. (2025). *Programming language pragmatics* (5th ed.). Morgan Kaufmann.

Sebesta, R. W. (2019). *Concepts of programming languages* (12th ed.). Pearson.

Wirth, N. (1977). What can we do about the unnecessary diversity of notation for syntactic definitions? *Communications of the ACM*, *20*(11), 822–823. https://doi.org/10.1145/359863.359883

## VIII. GROUP CONTRIBUTION

Table 14 outlines each group member's assigned role and contribution across language design, formal grammar verification, implementation, documentation, and presentation.

*Table 14. Group Member Contributions*

| Group Member | Assigned Task / Contribution |
| :--- | :--- |
| 1. [Complete Name] | Language concept and naming (Fisca), paradigm rationale, variable declarations and type system design (Sections I, II, and 3.1), repository architecture, reference runtime integration, and presentation (introduction, paradigm, and live demo). |
| 2. [Complete Name] | Identifier naming rules, reserved keywords, input/output specifications, and operator precedence/dimensional matrix (Sections 3.2, 3.3, and 3.4); unit tests for lexer and typechecker; and presentation (lexical rules, I/O, and operators). |
| 3. [Complete Name] | Conditional (`when`) and iteration (`cycle`, `until ... cap ...`) specifications (Sections 3.5 and 3.6), consolidated ISO/IEC 14977 EBNF grammar (Section IV), LL(1) consistency verification, and presentation (control structures and EBNF). |
| 4. [Complete Name] | Integrated sample program (`LoanPayoff`) and walkthrough (Section V), live sample I/O audit checks, conclusion and APA 7th references (Sections VI and VII), document formatting, proofreading, and presentation (sample program walkthrough and conclusion). |
