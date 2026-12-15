import type { DocBlock } from "./doc-blocks.js";
import type { EbnfSliceFn } from "./doc-content-part1.js";

export interface LiveSampleRuns {
  readonly loanSource: string;
  readonly approvedIn: string;
  readonly approvedOut: string;
  readonly cappedIn: string;
  readonly cappedOut: string;
  readonly declinedIn: string;
  readonly declinedOut: string;
}

export function buildPart2(sliceSection: EbnfSliceFn, runs: LiveSampleRuns): DocBlock[] {
  return [
    // =========================================================================
    // IV. CONSOLIDATED EBNF GRAMMAR
    // =========================================================================
    { kind: "h1", text: "IV. CONSOLIDATED EBNF GRAMMAR" },
    {
      kind: "p",
      text: "The complete formal syntax of Fisca v0.1 is specified using Extended Backus-Naur Form (EBNF) in accordance with **ISO/IEC 14977:1996** (International Organization for Standardization & International Electrotechnical Commission [ISO/IEC], 1996), unifying the concise repetition and optionality notation advocated by Wirth (1977). The canonical source file `spec/fisca.ebnf` contains **42 productions**, all of which are reachable from `{program, trivia}` with zero undefined nonterminals. Every fenced code listing in Sections III and V is mechanically parsed directly against `spec/fisca.ebnf` by the repository's automated verifier (`npm run verify:spec`).",
    },

    { kind: "h2", text: "4.1 EBNF Notation Key" },
    {
      kind: "table",
      caption: "Table 11. ISO/IEC 14977 EBNF Notation Key Used in This Document",
      headers: ["Symbol", "Meaning", "Example / Usage"],
      widths: [1600, 3860, 3900],
      fontSizePt: 9.5,
      rows: [
        ["`=`", "Is defined as (separates left-hand nonterminal from its rule body)", "`mutability = \"set\" | \"fix\" ;`"],
        ["`;`", "Ends a grammar rule", "Terminates every production"],
        ["`,`", "Concatenation (ordered sequence)", "`\"folio\" , identifier , block`"],
        ["`|`", "Alternative (logical choice)", "`\"true\" | \"false\"`"],
        ["`[ ... ]`", "Optional element (0 or 1 occurrence)", "`[ \"by\" , expression ]`"],
        ["`{ ... }`", "Repetition (0 or more occurrences)", "`{ statement }`"],
        ["`( ... )`", "Grouping", "`( \"+\" | \"-\" )`"],
        ["`\"...\"` / `'...'`", "Terminal string literal (single quotes used when enclosing `\"`)", "`\"when\"`, `'\"'`"],
        ["`-`", "Exception (set difference: matches left but not right)", "`raw_identifier - reserved_keyword`"],
        ["`? ... ?`", "Special sequence (informal prose specification of a character set)", "`? horizontal tab (U+0009) ?`"],
        ["`(* ... *)`", "Meta-comment (ignored by EBNF processors)", "`(* 1. Variable Declaration Grammar *)`"],
      ],
    },
    {
      kind: "callout",
      title: "Note on ISO/IEC 14977 Terminal Literals",
      text: "Under ISO/IEC 14977 (ISO/IEC, 1996), backslashes inside terminal quotes are **not** escape characters. Therefore, `\"\\\"` denotes a single literal backslash character, and `'\"'` denotes a single literal double-quote character. In `escape_seq`, `\"\\\" , \"n\"` matches the two-character sequence `\\n` inside a Fisca string literal.",
    },

    { kind: "h2", text: "4.2 Complete Grammar Rules" },
    {
      kind: "p",
      text: "The 42 rules below are grouped into the seven required categories and included verbatim from `spec/fisca.ebnf`. Lexical trivia (`trivia`, consisting of whitespace and comments) may appear freely between any two syntactic tokens, and maximal-munch tokenization resolves `rate_literal` (`12.5%`), `money_literal` (`12.50`), and `int_literal` (`12`), as well as two-character operators (`==`, `!=`, `<=`, `>=`).",
    },

    { kind: "h3", text: "1. Variable Declaration Grammar" },
    { kind: "code", lang: "ebnf", code: sliceSection(1) },

    { kind: "h3", text: "2. Identifier Grammar" },
    { kind: "code", lang: "ebnf", code: sliceSection(2) },

    { kind: "h3", text: "3. Input and Output Grammar" },
    { kind: "code", lang: "ebnf", code: sliceSection(3) },

    { kind: "h3", text: "4. Expression and Operator Grammar" },
    { kind: "code", lang: "ebnf", code: sliceSection(4) },

    { kind: "h3", text: "5. Conditional Statement Grammar" },
    { kind: "code", lang: "ebnf", code: sliceSection(5) },

    { kind: "h3", text: "6. Iteration Statement Grammar" },
    { kind: "code", lang: "ebnf", code: sliceSection(6) },

    { kind: "h3", text: "7. Other Necessary Grammar Rules" },
    { kind: "code", lang: "ebnf", code: sliceSection(7) },

    {
      kind: "p",
      text: "**Unambiguity and LL(1) Verification:** Because every alternative in `statement` begins with a pairwise-disjoint `FIRST` set (Table 12), `primary` distinguishes `(`, literals, and identifiers on one token, and the expression hierarchy encodes precedence with zero left recursion using iterative rules (`logic_or`, `logic_and`, `additive`, `multiplicative`) and right-recursive rules (`logic_not`, `unary`, `power`), Fisca v0.1 is **strictly LL(1) at the token level** and unambiguous (Aho et al., 2007; Nystrom, 2021). It can therefore be parsed deterministically with a single token of lookahead and no backtracking.",
    },
    {
      kind: "table",
      caption: "Table 12. Pairwise-Disjoint FIRST Sets for `statement` (LL(1) Proof Sketch)",
      headers: ["Statement Nonterminal", "FIRST Set (1-Token Lookahead)", "Overlap with Other Statements"],
      widths: [2700, 3760, 2900],
      fontSizePt: 9.5,
      rows: [
        ["`var_decl`", "`{ \"set\", \"fix\" }`", "None"],
        ["`assign_stmt`", "`{ identifier }` (excludes all keywords)", "None"],
        ["`input_stmt`", "`{ \"read\" }`", "None"],
        ["`output_stmt`", "`{ \"emit\" }`", "None"],
        ["`conditional_stmt`", "`{ \"when\" }`", "None"],
        ["`iteration_stmt`", "`{ \"cycle\", \"until\" }`", "None"],
      ],
    },

    // =========================================================================
    // V. INTEGRATED SAMPLE PROGRAM
    // =========================================================================
    { kind: "h1", text: "V. INTEGRATED SAMPLE PROGRAM", pageBreak: true },

    { kind: "h2", text: "5.1 Program Title" },
    { kind: "p", text: "**Tiered Micro-Loan Eligibility and Payoff Simulator** (`examples/loan_payoff.fsc`)" },

    { kind: "h2", text: "5.2 Program Code" },
    {
      kind: "p",
      text: "The complete listing below is loaded verbatim from `examples/loan_payoff.fsc` in the Fisca repository. It exercises all required language features, including **both** iteration constructs (`cycle` and `until ... cap ...`).",
    },
    {
      kind: "code",
      lang: "fisca",
      title: "examples/loan_payoff.fsc (Complete Integrated Sample Program)",
      code: runs.loanSource,
      allowSplit: true,
    },

    { kind: "h2", text: "5.3 Program Explanation" },
    {
      kind: "p",
      text: "The `LoanPayoff` folio evaluates a borrower's micro-loan request, displays a fixed-length amortization preview, and simulates full payoff under a deterministic 120-month safety cap. Execution proceeds in six sequential phases:",
    },
    {
      kind: "numbered",
      items: [
        "**Policy constants and input declarations:** Six `fix` constants lock the origination fee (`1.5%`), credit-score thresholds (`750` and `650`), maximum loan principals (`500000.00` and `300000.00`), and maximum simulation cap (`120` months). Four `set` variables (`principal`, `credit_score`, `monthly_payment`, `preview_months`) are explicitly initialized to zero before receiving input.",
        "**Prompted typed input:** Four `read \"...\" into <id>;` statements capture borrower values and enforce strict runtime parsing against each variable's declared static type (rejecting malformed currency or non-integer scores before calculations begin).",
        "**Input guard and tier classification:** An outer `when` statement uses `<=`, `<`, and `or` to reject non-positive principal/payment amounts or negative preview counts. Inside `otherwise`, a multi-branch `when / else when / otherwise` uses `>=`, `<=`, and `and` to assign `tier` (`text`), `annual_rate` (`rate`), and `approved` (`bool`).",
        "**Rejection check and derived metrics:** The guard `when not approved` demonstrates logical negation using the `not` keyword (its precedence below relational operators is illustrated by `not balance == 0.00` in Section 3.4). For approved loans, four `fix` derived constants compute `monthly_rate` (`annual_rate / 12`), `origination_fee` (`principal * fee_rate`), `net_disbursement` (`principal - origination_fee`), and a two-year compounded growth benchmark `(100% + annual_rate) ^ 2 - 100%`.",
        "**Fixed-period schedule preview (`cycle`):** A definite `cycle month from 1 to preview_months` loop computes monthly interest (rounded via `roundTiesToEven` to two decimals), clamps the payment to `due` on the final month so the balance never drops below `0.00`, and uses `month mod 3 == 0` with integer division `month / 3` to tag every third month as a quarterly checkpoint (`[Q1]`, `[Q2]`, etc.).",
        "**Bounded payoff simulation (`until ... cap ...`):** An indefinite `until balance <= 0.00 cap max_months` loop simulates monthly repayment until the balance reaches zero or `120` months elapse, accumulating `total_interest` and `total_paid`. A final `when balance == 0.00` branch reports either full payoff or clean cap termination (safely handling negative amortization without hanging).",
      ],
    },
    {
      kind: "table",
      caption: "Table 13. Feature Coverage Matrix for `examples/loan_payoff.fsc`",
      headers: ["Required Feature", "Where Demonstrated in `LoanPayoff`"],
      widths: [3100, 6260],
      fontSizePt: 9.5,
      rows: [
        ["1. Variable declaration", "`fix` constants (`fee_rate`, `max_months`, `monthly_rate`) and `set` variables across all 5 types (`money`, `rate`, `int`, `bool`, `text`)."],
        ["2. Input statement", "Four prompted `read \"...\" into <id>;` statements reading `money` and `int` values."],
        ["3. Output statement", "Multiple `emit` statements combining string literals, `money`, `rate`, `int`, and `bool` expressions."],
        ["4. Arithmetic operators", "`+`, `-`, `*`, `/` (both `rate / int` and `int / int`), `mod` (`month mod 3`), and `^` (`(100% + annual_rate) ^ 2`)."],
        ["5. Relational & logical operators", "`<=`, `<`, `>=`, `>`, `==`, plus `and`, `or`, and `not` (`not approved`)."],
        ["6. Conditional statement", "Single-branch `when`, two-way `when / otherwise`, multi-branch `when / else when / otherwise`, and nested `when`."],
        ["7. Iteration constructs (both)", "`cycle month from 1 to preview_months` (definite) AND `until balance <= 0.00 cap max_months` (bounded indefinite)."],
      ],
    },

    { kind: "h2", text: "5.4 Sample Input and Output" },
    {
      kind: "p",
      text: "The three test runs below were executed directly against the Fisca v0.1 reference interpreter and embedded verbatim. In batch input-file mode (`--input <file>`), prompts are suppressed by default for clean standard output (pass `--prompts` or run interactively in a terminal to view prompts).",
    },

    { kind: "h3", text: "Run 1: Prime Tier - Approved and Paid in Full" },
    { kind: "code", lang: "text", title: "Sample Input (Run 1: principal, credit score, monthly payment, preview months)", code: runs.approvedIn },
    { kind: "code", lang: "text", title: "Expected Output (verified live)", code: runs.approvedOut },
    {
      kind: "p",
      text: "*Audit check:* `principal + total_interest = 50000.00 + 1423.96 = 51423.96`, matching `Total Amount Paid` exactly to the cent. Notice Month 3 interest: `40476.25 * 0.005 = 202.38125`, deterministically rounded to `202.38` via `roundTiesToEven`.",
    },

    { kind: "h3", text: "Run 2: Standard Tier - Negative Amortization Caught by `cap 120`" },
    { kind: "code", lang: "text", title: "Sample Input (Run 2: principal, credit score, monthly payment, preview months)", code: runs.cappedIn },
    { kind: "code", lang: "text", title: "Expected Output (verified live)", code: runs.cappedOut },
    {
      kind: "p",
      text: "*Audit check:* Because Month 1 interest (`1750.00`) exceeds the `1000.00` payment, the balance grows every month. A naive `while (balance > 0)` loop in a general-purpose language would run forever; Fisca's `cap 120` halts cleanly while preserving exact conservation: `200000.00 + 278111.03 - 120000.00 = 358111.03`.",
    },

    { kind: "h3", text: "Run 3: Below Minimum Credit Score - Declined" },
    { kind: "code", lang: "text", title: "Sample Input (Run 3: principal, credit score, monthly payment, preview months)", code: runs.declinedIn },
    { kind: "code", lang: "text", title: "Expected Output (verified live)", code: runs.declinedOut },

    // =========================================================================
    // VI. CONCLUSION
    // =========================================================================
    { kind: "h1", text: "VI. CONCLUSION", pageBreak: true },
    {
      kind: "p",
      text: "**Fisca v0.1** demonstrates how principles from programming language theory combine into a cohesive, practical, and original domain-specific language. Its core features include five exact primitive types (`money`, `rate`, `int`, `bool`, `text`) with zero binary floating-point arithmetic, explicit static typing with `set`/`fix` mutability separation, dimensional operator safety (rejecting `money * money` statically), native percentage literals (`5.25%`) paired with an unambiguous `mod` keyword, strict typed `read` input and multi-expression `emit` output, brace-delimited `when / else when / otherwise` conditionals, and two complementary iteration constructs (`cycle` for definite schedules and `until ... cap ...` for guaranteed-terminating condition loops).",
    },
    {
      kind: "p",
      text: "**Advantages and Real-World Applications:** By elevating exact base-10 arithmetic, explicit immutability, and bounded loops from optional library conventions into language rules, Fisca reduces both rounding errors and control-flow defects while staying readable to non-programmer auditors. Beyond this academic specification, the project ships as a working, MIT-licensed open-source reference implementation in zero-dependency TypeScript (https://github.com/r-bug-r/fisca), featuring a `BigInt`-backed `Decimal` engine, lexer, recursive-descent parser, static typechecker, and tree-walk interpreter (Nystrom, 2021), plus a CLI (`run`, `check`, `ast`, `tokens`, `eval`), automated test suite, and an independent ISO/IEC 14977 EBNF verifier. Its public roadmap outlines v0.2+ extensions such as user-defined `rule` functions, explicit ISO 4217 currency tags (`PHP`, `USD`), `on cap` handlers, and structured records.",
    },
    {
      kind: "p",
      text: "**How Fisca Addresses Its Purpose:** Every feature in Fisca maps directly back to its motivating financial hazards: `money` and `roundTiesToEven` eliminate `0.1 + 0.2` drift; `rate` stops percentage-scale confusion; `fix` protects policy constants; `read` blocks silent bad input; and `cap` turns runaway negative-amortization loops into clean, inspectable outcomes.",
    },
    {
      kind: "p",
      text: "**What Our Group Learned:** Designing a programming language from first principles taught us that syntax choices carry immediate semantic and parsing consequences. Decisions as small as allowing `%` on rate literals forced careful operator design (`mod`), placing `not` below relational operators prevented counterintuitive boolean errors, and requiring mandatory braces removed dangling-else ambiguity at the grammar level. Most importantly, implementing a real interpreter and independent EBNF verifier alongside the paper proved that writing an accurate grammar is an engineering discipline where every rule, precedence tier, edge case, and sample program must agree with zero drift.",
    },

    // =========================================================================
    // VII. REFERENCES
    // =========================================================================
    { kind: "h1", text: "VII. REFERENCES" },
    {
      kind: "ref",
      text: "Aho, A. V., Lam, M. S., Sethi, R., & Ullman, J. D. (2007). *Compilers: Principles, techniques, and tools* (2nd ed.). Pearson.",
    },
    {
      kind: "ref",
      text: "B\u00f6hm, C., & Jacopini, G. (1966). Flow diagrams, Turing machines and languages with only two formation rules. *Communications of the ACM*, *9*(5), 366\u2013371. https://doi.org/10.1145/355592.365646",
    },
    {
      kind: "ref",
      text: "Cowlishaw, M. F. (2003). Decimal floating-point: Algorism for computers. In *Proceedings of the 16th IEEE Symposium on Computer Arithmetic (ARITH-16)* (pp. 104\u2013111). IEEE Computer Society. https://doi.org/10.1109/ARITH.2003.1207666",
    },
    {
      kind: "ref",
      text: "Fowler, M., & Parsons, R. (2010). *Domain-specific languages*. Addison-Wesley Professional.",
    },
    {
      kind: "ref",
      text: "Gosling, J., Joy, B., Steele, G., Bracha, G., Buckley, A., Smith, D., & Bierman, G. (2023). *The Java language specification, Java SE 21 edition*. Oracle America. https://docs.oracle.com/javase/specs/jls/se21/html/index.html",
    },
    {
      kind: "ref",
      text: "Institute of Electrical and Electronics Engineers. (2019). *IEEE standard for floating-point arithmetic* (IEEE Std 754-2019). https://doi.org/10.1109/IEEESTD.2019.8766229",
    },
    {
      kind: "ref",
      text: "International Organization for Standardization & International Electrotechnical Commission. (1996). *Information technology: Syntactic metalanguage: Extended BNF* (ISO/IEC Standard No. 14977:1996).",
    },
    {
      kind: "ref",
      text: "Mernik, M., Heering, J., & Sloane, A. M. (2005). When and how to develop domain-specific languages. *ACM Computing Surveys*, *37*(4), 316\u2013344. https://doi.org/10.1145/1118890.1118892",
    },
    {
      kind: "ref",
      text: "Nystrom, R. (2021). *Crafting interpreters*. Genever Benning.",
    },
    {
      kind: "ref",
      text: "Oracle. (2023). *BigDecimal (Java SE 21 & JDK 21)*. https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/math/BigDecimal.html",
    },
    {
      kind: "ref",
      text: "Pierce, B. C. (2002). *Types and programming languages*. MIT Press.",
    },
    {
      kind: "ref",
      text: "Scott, M. L., & Aldrich, J. (2025). *Programming language pragmatics* (5th ed.). Morgan Kaufmann.",
    },
    {
      kind: "ref",
      text: "Sebesta, R. W. (2019). *Concepts of programming languages* (12th ed.). Pearson.",
    },
    {
      kind: "ref",
      text: "Wirth, N. (1977). What can we do about the unnecessary diversity of notation for syntactic definitions? *Communications of the ACM*, *20*(11), 822\u2013823. https://doi.org/10.1145/359863.359883",
    },

    // =========================================================================
    // VIII. GROUP CONTRIBUTION
    // =========================================================================
    { kind: "h1", text: "VIII. GROUP CONTRIBUTION" },
    {
      kind: "p",
      text: "Table 14 outlines each group member's assigned role and contribution across language design, formal grammar verification, implementation, documentation, and presentation.",
    },
    {
      kind: "table",
      caption: "Table 14. Group Member Contributions",
      headers: ["Group Member", "Assigned Task / Contribution"],
      widths: [3100, 6260],
      fontSizePt: 10,
      rows: [
        ["1. [Complete Name]", "Language concept and naming (Fisca), paradigm rationale, variable declarations and type system design (Sections I, II, and 3.1), repository architecture, and reference runtime integration."],
        ["2. [Complete Name]", "Identifier naming rules, reserved keywords, input/output specifications, and operator precedence/dimensional matrix (Sections 3.2, 3.3, and 3.4); unit tests for lexer and typechecker."],
        ["3. [Complete Name]", "Conditional (`when`) and iteration (`cycle`, `until ... cap ...`) specifications (Sections 3.5 and 3.6), consolidated ISO/IEC 14977 EBNF grammar (Section IV), and LL(1) consistency verification."],
        ["4. [Complete Name]", "Integrated sample program (`LoanPayoff`) and walkthrough (Section V), live sample I/O audit checks, conclusion and APA 7th references (Sections VI and VII), document formatting, and final proofreading."],
      ],
    },
  ];
}
