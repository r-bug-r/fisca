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

Most software relies on general-purpose languages like Java, Python, and JavaScript. They handle general engineering well, yet their default behavior causes repeated bugs in financial code. The binary floating-point formats defined by the Institute of Electrical and Electronics Engineers (IEEE, 2019) cannot store common decimals such as 0.10 or 0.20 exactly, so `0.1 + 0.2` evaluates to `0.30000000000000004` (Cowlishaw, 2003). In billing, payroll, tax brackets, or loan schedules, even one cent of drift breaks an audit.

Hidden logic is a second issue. Teams often bury loan rules, tax tiers, and repayment math inside heavy application code or copy them across fragile spreadsheets. Domain-specific languages (DSLs) fix this by offering tight notation that both programmers and domain reviewers can read directly (Fowler, 2011). **Fisca** (file extension `.fsc`) is built specifically for exact financial math and auditable business rules. It places base-10 numbers, percentage rates, explicit mutability, dimensional type safety, and capped loops straight into the language core. The design draws on Java's strict static typing and exact decimal discipline without renaming another language's keywords.

### 1.2 Language Name and Meaning

- **Name of the language:** **Fisca** (source file extension: `.fsc`; command-line tool: `fisca`; version `0.1.0`).
- **Meaning or inspiration behind the name:** *Fisca* comes from the Latin word *fiscus*, the woven basket or public treasury used to hold state funds and the root of the English word *fiscal*.
- **Reason for choosing the name:** The name is short, clear, and easy to pronounce. It points straight to budgets, ledgers, and policy math, while staying distinct from existing language names so we can maintain the spec and runtime openly on GitHub.

### 1.3 Purpose and Objectives

Fisca gives teams a small, deterministic, readable language where financial math stays exact by default, rejects unit and mutation mistakes, and always terminates.

- **Problem addressed:** General-purpose languages expose financial rules to binary floating-point drift, accidental unit mixing (multiplying two money amounts, or passing `6` instead of `0.06` for a 6% rate), implicit type conversions, accidental edits to policy constants, and infinite `while` loops (such as negative amortization, where a monthly payment does not cover accrued interest).
- **Primary application:** Writing, checking, and running deterministic financial calculations and auditable business rules, including loan schedules, tiered tax brackets, payroll withholding, fee policies, and compound savings projections.
- **Intended users:** Backend and fintech engineers, financial analysts and auditors reviewing executable policy rules (Mernik et al., 2005), payroll and HR teams or small-business builders, and computer science students and educators studying language design.
- **Main objectives:** (1) Keep all monetary and rate math in exact base-10 with IEEE 754 round-half-to-even rounding; (2) separate fixed policy values (`fix`) from mutable state (`set`); (3) enforce dimensional type safety before code runs; (4) stop runaway loops with mandatory `cap` limits on `until`; and (5) keep a small, token-level LL(1) ISO/IEC 14977 EBNF grammar backed by a reference runtime with zero runtime dependencies.

### 1.4 Target Users and Applications

Fisca parses, typechecks, and runs the same way on every machine, with no hidden platform dependencies. Teams can run `.fsc` files from the command line or embed the runtime inside JavaScript and TypeScript services. Table 1 maps the main user groups to concrete use cases.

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

As a **domain-specific language**, Fisca gives up general-purpose reach to express one problem domain cleanly. It follows the external-DSL pattern, owning its own grammar, lexer, parser, and typechecker rather than borrowing host-language syntax (Fowler, 2011; Mernik et al., 2005). Domain ideas like `money`, `rate`, `folio`, `cycle`, and bounded `until ... cap ...` live directly in the grammar instead of add-on libraries.

As a **structured imperative** language, Fisca runs step by step, updating named, typed variables in order (Scott & Aldrich, 2025; Sebesta, 2019). Following the structured programming theorem of Böhm and Jacopini (1966), all control flow stays within **sequence**, **selection** (`when`), and **iteration** (`cycle` and `until ... cap ...`). Fisca v0.1 omits `goto`, `break`, and `continue` so every block has one entry point and one exit point, keeping static checks and human audits simple (Aho et al., 2007). The Böhm and Jacopini theorem reaches Turing completeness through *unbounded* loops. Fisca v0.1 leaves out recursion and puts a mandatory `cap` on every `until` loop instead. That choice makes Fisca v0.1 a **total (always-terminating, non-Turing-complete)** DSL: in financial rule engines, guaranteed termination matters more than arbitrary general-purpose power.

### 2.3 Design Rationale

Functional and logical languages fit declarative constraints well, yet financial routines like loan schedules and quarterly payroll are naturally traced one step at a time. You compute period interest, add it to the balance, subtract the payment, and record the new total. A structured imperative core mirrors how accountants already work on paper, while a focused DSL strips away the boilerplate of general-purpose OOP (Fowler, 2011; Mernik et al., 2005).

Measured against Sebesta's (2019) four language criteria, Fisca puts **readability** and **reliability** ahead of terse syntax. For **readability**, it keeps just 26 lowercase keywords (all actively used), marks mutable and fixed bindings with `set` and `fix`, branches with plain `when`/`otherwise`, and writes rates directly as `5.25%`. For **writability**, compare exact interest in Java, which needs `BigDecimal` chains such as `balance.multiply(annualRate)` followed by `.setScale(2, RoundingMode.HALF_EVEN)` (Gosling et al., 2023; Oracle, 2023), with Fisca's `balance * annual_rate`. Fisca keeps the same exact base-10 math and static typing in a fraction of the noise.

For **reliability**, static checks catch errors before a program ever runs: strict typing (Pierce, 2002), mandatory initialization, no variable shadowing, dimensional guards that reject `money * money`, and mandatory braces on every block. At runtime, strict typed input parsing stops bad values at the door, and mandatory `cap` limits prevent infinite loops. For **cost**, developers who know Java, TypeScript, or Python can learn Fisca's 42-rule grammar in minutes. The reference interpreter runs on TypeScript with zero runtime dependencies and verifies itself against `spec/fisca.ebnf`, keeping long-term maintenance cheap.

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

Every Fisca file holds one named **`folio`** (like a single accounting ledger sheet) written `folio Name { ... }`. Simple statements end with `;`, compound blocks require `{ ... }`, line comments start with `//`, and non-nested block comments use `/* ... */`. In this section, informal **Syntax** boxes use `<placeholder>` for required parts, `[ ... ]` for optional clauses, `|` for choices, and `...` for repetition. **EBNF Grammar** boxes show exact ISO/IEC 14977 productions copied directly from `spec/fisca.ebnf`, and **Explanation** / **Execution Behavior** describe what happens at check time and runtime. Our automated verifier parses every fenced Fisca listing here straight against `spec/fisca.ebnf`.

### 3.1 Variable Declaration

Fisca requires **explicit, statically typed declarations** with **explicit mutability** and **mandatory initialization**. Implicit declarations, like assigning to a fresh name in Python, are disallowed because one typo can silently create a stray variable in a financial formula (Scott & Aldrich, 2025; Sebesta, 2019). Each declaration starts with **`set`** for mutable state (running balances, counters) or **`fix`** for an immutable constant (fee rates, tax thresholds). Once bound, a `fix` name cannot be reassigned or targeted by `read`. The only header-introduced binding is the immutable `int` counter declared by a `cycle` loop (Section 3.6A).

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

Before any code runs, the typechecker evaluates the initializer in the *current scope prior to binding the new identifier* (so `set x: int = x;` fails, while `set a: int = 1; set b: int = a;` passes) and checks that its type matches `<type_name>` exactly. Fisca performs no implicit type conversions: `set x: money = 10;` fails, and the author must write `10.00` (Pierce, 2002). Standalone reassignment (`assign_stmt`, written `<identifier> = <expression>;`) requires a variable already declared in the current or an enclosing scope, declared mutable with `set` (not `fix` and not a `cycle` counter), with a matching right-hand type. At runtime, it updates the existing binding in place.

Every `money` value uses exact base-10 arithmetic backed by arbitrary-precision integers, avoiding base-2 float errors altogether (Cowlishaw, 2003; Oracle, 2023). One-decimal literals are zero-padded (`12.5` becomes `12.50`), while leading- or trailing-dot forms (`.50`, `10.`) are lexical errors. Literals with more than two decimals, along with `money`-producing multiplications and divisions, round to two decimals using IEEE 754 `roundTiesToEven` (banker's rounding): exact halfway ties round to the nearest even digit (`0.005` becomes `0.00`; `0.015` becomes `0.02`), removing upward bias across large batches (IEEE, 2019). Negative zero (`-0.00`) normalizes to `0.00`. Writing `5.25%` produces a `rate` holding `0.0525`, preventing 100x scale mistakes; rate literals with more than 6 fractional percentage digits (over 8 decimal ratio digits) round to scale 8 via `roundTiesToEven`.

Every `{ ... }` block opens a fresh lexical scope whose local variables disappear on block exit. Redeclaring a name in the same scope or shadowing a name from an outer scope is a static error, so inner blocks cannot quietly hide outer totals. (The top-level `folio` name lives in its own unit namespace, separate from local variables.) Requiring explicit `set`/`fix` declarations with mandatory initialization has a clear trade-off. On the positive side, typos fail before execution, every variable's type and mutability are readable inline, uninitialized or null values cannot exist, and dimensional type checking works without whole-program inference. The cost is extra keystrokes: authors must write `set principal: money = 0.00;` before `read`, write `10.00` instead of `10`, forego local type inference, and pick `set` or `fix` upfront. For financial rules, reliability and audit clarity outweigh shorter lines (Sebesta, 2019).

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

**Rationale:** Every naming rule serves clarity, portability, or simple parsing (Sebesta, 2019). Starting with an **ASCII letter** keeps identifiers separate from numbers like `2026`. Sticking to **ASCII characters** blocks Unicode homoglyph spoofing (look-alike letters from different scripts) in audited rules and keeps files portable across systems. Allowing **internal underscores** (`_`) makes multi-word names easy to read without clashing with `-`, `$`, or `%`, while banning **leading underscores** keeps cryptic internal names like `__tmp` out of business code. **Case sensitivity** gives uniform, locale-free lookup matching Java (Gosling et al., 2023); its well-known risk (confusing `taxRate` and `taxrate`) is lowered by sticking to `snake_case`. Capping length at **64 characters** keeps error messages and reports tidy without silent truncation (Sebesta, 2019). Reserving all **26 keywords** strictly removes ambiguous code like `when when == true`, and banning **shadowing** stops inner blocks from hiding outer balances.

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

The `read` statement reads one line from the input stream (standard input by default) and stores it in an existing **mutable** (`set`) variable. Targeting an undeclared name, a `fix` constant, or an immutable `cycle` counter fails at typecheck time. Any optional prompt must be a `string_literal` (not a `text` variable or expression) so the parser can tell `STRING_LITERAL` from `IDENT` in one token. In interactive mode, Fisca writes the prompt with no trailing newline before waiting for input; the CLI suppresses prompts in piped or `--input` batch runs unless `--prompts` is passed. Fisca trims outer whitespace and parses the line strictly against the variable's declared type:

*Table 6. Strict Runtime Input Parsing Rules for `read`*

| Target Type | Accepted Input Pattern | Valid Example | Rejected Example |
| :--- | :--- | :--- | :--- |
| `money` | Optional `-`, digits, optional `.digits` (whole numbers like `500` accepted for input convenience; leading `+` rejected); quantized to 2 decimals via `roundTiesToEven` | `15000.50`, `500`, `-25.00` | `$500`, `+500`, `1,000`, `abc` |
| `rate` | Optional `-`, digits, optional `.digits`, mandatory trailing `%` (leading `+` rejected); rounded to scale 8 via `roundTiesToEven` if >6 fractional `%` digits | `6%`, `10.5%`, `0.25%` | `6.5` (no `%`), `+6%`, `6 %` |
| `int` | Optional `-`, ASCII digits only (leading `+` rejected) | `12`, `0`, `-3` | `12.0`, `+12`, `twelve` |
| `bool` | Exact lowercase `true` or `false` | `true`, `false` | `TRUE`, `yes`, `1` |
| `text` | Trimmed line text (may be empty) | `Prime Client` | None (only EOF fails) |

If input hits end-of-file (EOF) early or fails the type's pattern, Fisca stops with a `RuntimeError` showing the line and expected type instead of silently storing `0` or corrupting later balances.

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

The `emit` statement takes one or more comma-separated expressions and evaluates them strictly from **left to right**. Each value converts to its standard text form (Table 3: `money` prints two fixed decimals like `750.00`; `rate` prints as a percentage without extra trailing zeros like `6%` or `5.25%`; `int` prints base-10 digits; `bool` prints `true` or `false`; `text` prints unquoted characters with escapes resolved). Fisca joins the parts directly with **no hidden separator spaces**, giving authors exact control over spacing and punctuation, and appends one newline (`\n`). Allowing multiple arguments in `emit` keeps output statements short without needing implicit string-plus-number coercion.

### 3.4 Arithmetic, Relational, and Logical Operators

Fisca includes arithmetic, relational, and logical operators across its five primitive types. Because `text + money` is disallowed and `money * money` makes no dimensional sense, every operator has a strict static type signature (Pierce, 2002). Table 7 lists all 17 expression operators (19 rows showing overloaded `+` and `/` separately), Table 8 sets precedence and associativity, and Table 9 maps out allowed type pairs. **`=`** is **not** an expression operator in Fisca: it only appears at the statement level inside `var_decl` and `assign_stmt` (Section 3.1). Keeping `=` separate from `==` blocks chained assignments (`a = b = 0`) and classic C-style `when x = 5` typos (Sebesta, 2019).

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

**Key Design Choices:** Several operator rules solve concrete ambiguities. Because `%` marks a `rate` literal (`12%`), modulo uses the keyword `mod` so lexing stays unambiguous. Following math and Python, `-2 ^ 2` evaluates to `-(2 ^ 2)` (`-4`), and because `power` recurses into `power` (which starts with `primary`, not `unary`), signed exponents need parentheses (`2 ^ (+2)` or `2 ^ (-1)`). Decimal division runs in a single scaled integer step with `roundTiesToEven`, avoiding double-rounding errors (IEEE, 2019).

Comparison and boolean rules follow the same safety bias. Relational operators are non-associative, rejecting chains like `1 < 2 < 3` (which silently compare booleans to numbers in C) and requiring explicit `and` logic (Sebesta, 2019). Placing `not` below relational operators lets `not balance == 0.00` parse as `not (balance == 0.00)` rather than a type error `(not balance) == 0.00`. Both `and` and `or` short-circuit from left to right, so `d != 0 and 10 / d == 2` skips the division whenever `d` is zero (Nystrom, 2021).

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

Every condition in a `when` or `else when` clause **must** have static type `bool`; Fisca never treats numbers or strings as truthy. When Fisca reaches a conditional:

1. Fisca evaluates the first `when` condition. If it is **`true`**, the `{ ... }` block runs in a new lexical scope and skips all remaining `else when` and `otherwise` branches.
2. If it is **`false`**, Fisca checks each `else when` condition in order from top to bottom. The **first** branch whose condition is **`true`** runs, and the rest are skipped.
3. If every `when` and `else when` condition is **`false`**, Fisca runs the optional `otherwise` block. If `otherwise` is absent, execution continues straight to the next statement.

**Why no parentheses or braceless blocks?** Because `{` cannot appear in any Fisca expression, dropping parentheses around `<condition>` keeps `when` strictly LL(1) and easier to scan. At the same time, requiring `{ ... }` on every branch removes the classic **dangling-else ambiguity** found in C and Java (Aho et al., 2007; Sebesta, 2019). Using `otherwise` instead of bare `else {` separates the default branch cleanly from `else when`.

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

Fisca includes **two distinct iteration constructs** built around the two common loops in finance: **fixed-period schedules** (`cycle`) and **condition-driven convergence** (`until ... cap ...`). Both are pre-test, single-entry/single-exit loops under `iteration_stmt` (Scott & Aldrich, 2025; Sebesta, 2019):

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

1. **Initialization (Start):** Fisca checks that `from`, `to`, and optional `by` (default `1`) all have static type `int`, then evaluates them **once** before the loop starts. Changing a variable used in `to` inside the body never alters the loop's remaining count (Sebesta, 2019). If `step == 0`, Fisca stops with a `RuntimeError`.
2. **Counter scoping:** The header introduces `<counter>` as an **immutable** `int` initialized to `<start_expr>` and scoped strictly to the `cycle` body. Reassigning `<counter>`, reading into it, or shadowing an outer variable fails at typecheck time.
3. **Pre-test condition (Continuation):** Before each pass, Fisca checks `counter <= end` when `step > 0`, or `counter >= end` when `step < 0`. When `true`, the body runs in a fresh iteration scope; when `false`, the loop stops right away (so `cycle i from 5 to 1` with default step `1` runs zero times).
4. **Update and termination:** After each pass, `counter` advances to `counter + step` and Fisca re-checks the condition. Once `counter` passes `end`, the loop ends cleanly and `<counter>` goes out of scope. Because `step != 0`, bounds stay fixed, and arbitrary-precision `int` cannot overflow on `counter + step`, every `cycle` loop terminates.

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

1. **Initialization (Start):** `<stop_condition>` must have type `bool`, and `<max_iterations>` must have type `int`. Fisca evaluates `<max_iterations>` **once** before the loop starts. If `max_iterations < 0`, Fisca stops with a `RuntimeError`. A hidden counter `iterations` starts at `0`.
2. **Pre-test check (Continuation):** Before each pass, Fisca checks `iterations < max_iterations` first. If `iterations == max_iterations`, the loop exits cleanly without running the body (so `cap 0` always runs zero times and never evaluates `<stop_condition>`). Next, Fisca evaluates `<stop_condition>`: if **`false`**, the body runs in a fresh lexical scope; if **`true`**, the loop stops immediately.
3. **Update and termination:** After each pass, `iterations` increases by `1` and control returns to the pre-test check. Unlike a `while` loop, `until` stops the moment its condition becomes `true`. Stopping cleanly at the cap lets later `when` blocks check whether the goal succeeded or hit the safety limit, with no exception syntax needed in v0.1.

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

We define Fisca v0.1's formal syntax in Extended Backus-Naur Form (EBNF) following **ISO/IEC 14977:1996** (International Organization for Standardization & International Electrotechnical Commission [ISO/IEC], 1996), using the compact bracket notation proposed by Wirth (1977). The canonical file `spec/fisca.ebnf` holds **42 productions** (25 syntactic rules and 17 lexical rules). Every rule is reachable from `{program, trivia}`, with zero undefined nonterminals. Our automated verifier (`npm run verify:spec`) parses every fenced Fisca listing in Sections III and V directly against `spec/fisca.ebnf` and through the TypeScript lexer and parser.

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

> **Note on ISO/IEC 14977 Terminal Literals:** Under ISO/IEC 14977 (ISO/IEC, 1996), backslashes inside terminal quotes are **not** escape characters. So `"\"` means a single literal backslash, and `'"'` means a single literal double quote. In `escape_seq`, `"\" , "n"` matches the two-character sequence `\n` inside a Fisca string.

### 4.2 Complete Grammar Rules

Below are all 42 rules copied verbatim from `spec/fisca.ebnf`, sorted into the seven required groups with a short note under each. Lexical trivia (`trivia`, whitespace and comments) can appear between any two syntactic tokens. Maximal-munch lexing separates `rate_literal` (`12.5%`), `money_literal` (`12.50`), and `int_literal` (`12`), along with two-character operators (`==`, `!=`, `<=`, `>=`). The lexer enforces the 64-character identifier cap outside the grammar.

#### 1. Variable Declaration Grammar

```ebnf
var_decl         = mutability , identifier , ":" , type_name , "=" , expression , ";" ;
mutability       = "set" | "fix" ;
type_name        = "money" | "rate" | "int" | "bool" | "text" ;
assign_stmt      = identifier , "=" , expression , ";" ;
```

*Explanation:* `var_decl` requires `set` or `fix`, an identifier, a colon-prefixed `type_name`, an `=` initializer, and a trailing `;`. `assign_stmt` handles reassignment on existing mutable variables. Keeping `=` only inside these two rules shuts assignment out of expressions.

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

*Explanation:* `raw_identifier` matches an ASCII letter followed by letters, digits, or underscores (capped at 64 characters by the lexer). `identifier` uses the ISO/IEC 14977 set-difference operator (`-`) to subtract all 26 entries in `reserved_keyword`, so keywords can never double as variable names.

#### 3. Input and Output Grammar

```ebnf
input_stmt       = "read" , [ string_literal , "into" ] , identifier , ";" ;
output_stmt      = "emit" , expression , { "," , expression } , ";" ;
```

*Explanation:* `input_stmt` accepts `read <id>;` or `read "<prompt>" into <id>;`. Limiting prompts to literal strings keeps one-token LL(1) dispatch after `read`. `output_stmt` requires at least one `expression` after `emit`, followed by any number of comma-separated expressions.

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

*Explanation:* The grammar encodes all nine precedence levels from lowest (`logic_or`) to highest (`primary`) without left recursion. Braces (`{ ... }`) handle left-associative operators, right-recursive rules (`logic_not`, `unary`, `power`) handle right-associative ones, and the optional bracket (`[ rel_op , additive ]`) in `comparison` blocks chained relational operators.

#### 5. Conditional Statement Grammar

```ebnf
conditional_stmt = "when" , expression , block ,
                   { "else" , "when" , expression , block } ,
                   [ "otherwise" , block ] ;
```

*Explanation:* `conditional_stmt` starts with `when`, accepts zero or more `else when` branches, and ends with an optional `otherwise` block. Because `block` always requires `{ ... }` and `{` cannot appear inside expressions, parentheses are unnecessary and dangling-else ambiguity cannot happen.

#### 6. Iteration Statement Grammar

```ebnf
iteration_stmt   = cycle_stmt | until_stmt ;
cycle_stmt       = "cycle" , identifier , "from" , expression , "to" , expression ,
                   [ "by" , expression ] , block ;
until_stmt       = "until" , expression , "cap" , expression , block ;
```

*Explanation:* `iteration_stmt` joins Fisca's two loop forms: `cycle_stmt` (fixed range with `from`/`to` and optional `by`) and `until_stmt` (condition loop with a required `cap` bound). Because `from`, `to`, `by`, `cap`, and `{` cannot appear in expressions, both headers parse cleanly without backtracking.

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

*Explanation:* `program` is the start symbol wrapping one named `folio` and its `{ ... }` `block` of statements. `literal` covers all five literal forms (`rate_literal`, `money_literal`, `int_literal`, `bool_literal`, and `string_literal`), where `string_char` accepts scalar Unicode characters (excluding quotes, backslashes, controls, and line breaks) plus `escape_seq` (`\"`, `\\`, `\n`, `\t`). `letter`, `digit`, and `printable_char` define character primitives, while `trivia` defines skipped whitespace and non-nested `//` and `/* ... */` comments between tokens.

**Unambiguity and LL(1) Verification:** Of the 42 rules, the **17 lexical rules** resolve via maximal-munch lexing, while the **25 syntactic rules** are **strictly LL(1) at the token level** and unambiguous (Aho et al., 2007; Nystrom, 2021). Every branch in `statement` starts with a disjoint `FIRST` set (Table 12), `primary` separates `(`, literals, and identifiers in one token, and every optional or repeated clause has disjoint `FIRST` and `FOLLOW` sets (such as `}` vs. `FIRST(statement)` in `block`, `"else"` vs. `"otherwise"` vs. `FOLLOW(conditional_stmt)`, `"by"` vs. `"{"` in `cycle_stmt`, and `string_literal` vs. `identifier` in `input_stmt`). Fisca parses deterministically with one token of lookahead and zero backtracking.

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

The listing below comes verbatim from `examples/loan_payoff.fsc`. It uses every required language feature, including **both** iteration constructs (`cycle` and `until ... cap ...`).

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

The `LoanPayoff` folio checks a borrower's micro-loan request, prints a short amortization preview, and simulates full payoff under a 120-month safety cap. Execution runs through six stages:

1. **Policy constants and input declarations (L11–23):** Six `fix` constants lock the origination fee (`1.5%`), credit-score floors (`750` and `650`), principal caps (`500000.00` and `300000.00`), and maximum simulation length (`120` months). Four `set` variables (`principal`, `credit_score`, `monthly_payment`, `preview_months`) start at zero before input arrives.
2. **Prompted typed input (L25–28):** Four `read "..." into <id>;` statements collect borrower inputs and parse each line strictly against the variable's declared static type, catching malformed numbers before any math runs.
3. **Input guard and tier classification (L30–54):** An outer `when` uses `<=`, `<`, and `or` to reject non-positive loan or payment amounts and negative preview counts (joining the error text with `+` on L32–33). Inside `otherwise`, a multi-branch `when / else when / otherwise` combines `>=`, `<=`, `and`, and `assign_stmt` updates (L40–49) to set `tier` (`text`), `annual_rate` (`rate`), and `approved` (`bool`), then prints the header.
4. **Rejection check and derived metrics (L56–69):** The guard `when not approved` uses `not` for logical negation (its precedence below relational operators is shown by `not balance == 0.00` in Section 3.4). For approved loans, four `fix` constants calculate `monthly_rate` (`annual_rate / 12`), `origination_fee` (`principal * fee_rate`), `net_disbursement` (`principal - origination_fee`), and two-year compounded growth `(100% + annual_rate) ^ 2 - 100%`.
5. **Fixed-period schedule preview (`cycle`, L71–91):** A definite `cycle month from 1 to preview_months` loop computes monthly interest (rounded to two decimals via `roundTiesToEven`), clamps the final payment to `due` with a single-branch `when` (L78–80) so the balance never goes negative, and checks `month mod 3 == 0` with `month / 3` to mark quarterly checkpoints (`[Q1]`, `[Q2]`).
6. **Bounded payoff simulation (`until ... cap ...`, L93–121):** An indefinite `until balance <= 0.00 cap max_months` loop simulates monthly repayment until the balance hits zero or `120` months pass, totaling `total_interest` and `total_paid`. A final `when balance == 0.00` check (L113–119) reports full payoff or clean cap termination without hanging on negative amortization.

*Table 13. Feature Coverage Matrix for `examples/loan_payoff.fsc`*

| Required Feature | Where Used in `LoanPayoff` |
| :--- | :--- |
| 1. Variable declaration & assignment | `fix` constants (`fee_rate`, `max_months`, `monthly_rate`), `set` variables across all 5 types (`money`, `rate`, `int`, `bool`, `text`), and `assign_stmt` reassignments (e.g., `tier = "Prime";`, `balance = m_due - m_paid;`). |
| 2. Input statement | Four prompted `read "..." into <id>;` statements (L25–28) reading `money` and `int` values. |
| 3. Output statement | Multiple `emit` statements combining string literals and variables/expressions of all 5 types (`text` `tier`, `money`, `rate`, `int`, and `bool`). |
| 4. Arithmetic operators | `+` (numeric addition and `text` concatenation on L32), `-`, `*`, `/` (`rate / int` and `int / int`), `mod` (`month mod 3`), and `^` (`(100% + annual_rate) ^ 2`). |
| 5. Relational & logical operators | `<=`, `<`, `>=`, `>`, `==`, plus `and`, `or`, and `not` (`not approved`). |
| 6. Conditional statement | Single-branch `when`, two-way `when / otherwise`, multi-branch `when / else when / otherwise`, and nested `when`. |
| 7. Iteration constructs (both) | `cycle month from 1 to preview_months` (definite) AND `until balance <= 0.00 cap max_months` (bounded indefinite). |

### 5.4 Sample Input and Output

We ran all three test cases below directly on the Fisca v0.1 interpreter and included the outputs verbatim. In batch input-file mode (`--input <file>`), the CLI hides prompts by default so standard output stays clean; pass `--prompts` or run interactively in a terminal to see prompts.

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

**Fisca v0.1** brings programming language design principles together in a small, original language built for financial rules. Its core design pairs five exact primitive types (`money`, `rate`, `int`, `bool`, `text`) with zero binary floats, explicit static typing with `set`/`fix` mutability, dimensional operator safety (rejecting `money * money` before code runs), native percentage literals (`5.25%`) paired with `mod`, strict typed `read` input and multi-value `emit` output, brace-delimited `when / else when / otherwise` conditionals, and two distinct loops (`cycle` for fixed schedules and `until ... cap ...` for bounded convergence).

Making base-10 math, fixed constants, and capped loops part of the language itself cuts rounding drift and loop bugs while keeping code readable for auditors who are not career programmers. Beyond this paper, Fisca runs today as an open-source, MIT-licensed reference implementation in TypeScript with zero runtime dependencies (https://github.com/r-bug-r/fisca). The codebase includes a `BigInt`-backed `Decimal` engine, lexer, recursive-descent parser, static typechecker, and tree-walk interpreter (Nystrom, 2021), plus a CLI (`run`, `check`, `ast`, `tokens`, `eval`), 48 automated tests, and an independent ISO/IEC 14977 EBNF verifier. Future releases on the public roadmap add user-defined `rule` functions, ISO 4217 currency tags (`PHP`, `USD`), `on cap` handlers, and structured records.

Every piece of Fisca answers one of the real financial hazards that started the design. Native `money` and `roundTiesToEven` remove `0.1 + 0.2` float drift. Native `rate` stops percentage-scale mix-ups. Immutable `fix` bindings protect policy thresholds, `read` blocks malformed input before math runs, and `cap` turns runaway negative-amortization loops into safe, inspectable results.

Building the interpreter alongside the paper changed how our group thought about language design. Small syntax choices ripple straight into lexing and parsing: adding `%` to rate literals led directly to the `mod` keyword, putting `not` below relational operators prevented awkward boolean errors, and requiring braces erased dangling-else ambiguity at the grammar level. Testing every example against an independent EBNF verifier proved that a grammar is not just documentation. Every rule, precedence level, edge case, and sample program has to agree without drift.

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
