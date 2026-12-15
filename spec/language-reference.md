# Fisca v0.1 Language Reference

Fisca (`.fsc`) is a deterministic, statically typed, base-10 programming language designed for financial calculations and auditable business rules. Its formal syntax is defined in ISO/IEC 14977 EBNF inside [`fisca.ebnf`](./fisca.ebnf).

## 1. Program Structure

Every Fisca source file contains a single named `folio`:

```fisca
folio Greeting {
    emit "Hello from Fisca!";
}
```

Comments use `// ...` for single lines and `/* ... */` (non-nested) for blocks. All statements end with `;` and all compound blocks require `{ ... }`.

## 2. Types and Precision

Fisca has five built-in primitive types and **no** binary floating-point numbers:

| Type | Representation | Literal Examples | Formatting (`emit`) |
| :--- | :--- | :--- | :--- |
| `money` | Exact base-10 decimal quantized to 2 decimal places (`roundTiesToEven`) | `0.00`, `1500.50`, `250000.00` | Fixed 2 decimals (`1500.50`) |
| `rate` | Exact base-10 ratio quantized to 8 decimal places (`roundTiesToEven`) | `6%`, `5.25%`, `0.5%`, `100%` | Minimal percentage (`5.25%`, `6%`) |
| `int` | Exact signed arbitrary-precision integer | `0`, `12`, `360` | Base-10 integer (`12`) |
| `bool` | Logical truth value (no implicit truthiness) | `true`, `false` | `true` or `false` |
| `text` | UTF-8 string supporting `\"`, `\\`, `\n`, `\t` | `"Prime"`, `"Line 1\nLine 2"` | Unquoted string |

## 3. Variables, Mutability, and Scope

Declarations are explicit, statically typed, and always initialized:

```fisca
fix vat_rate: rate = 12.0%;   // immutable constant
set balance: money = 5000.00; // mutable variable
balance = balance - 250.00;   // valid reassignment
```

- Reassigning or calling `read` into a `fix` binding is a static error.
- Each `{ ... }` block creates a lexical scope.
- Redeclaring or shadowing a variable from an enclosing scope is a static error.
- Identifiers must start with an ASCII letter (`a-z`, `A-Z`), contain only ASCII letters, digits, or `_`, be at most 64 characters long, and not match any of the 26 lowercase reserved keywords.

## 4. Input and Output

```fisca
set amount: money = 0.00;
read amount;
read "Enter payment: " into amount;
emit "Recorded: ", amount;
```

- `read` prints the optional prompt without a trailing newline, reads one line from standard input, trims outer whitespace, and parses strictly according to the variable's declared type (`money`: optional `-`, digits, optional `.digits`; `rate`: same followed by `%`; `int`: optional `-`, digits; `bool`: `true` or `false`; `text`: trimmed text).
- `emit` evaluates comma-separated expressions left-to-right, concatenates their formatted values directly (no implicit separator spaces), and terminates with `\n`.

## 5. Operators, Precedence, and Dimensional Safety

Ordered from highest (1) to lowest (9) precedence:

| Level | Operators | Associativity | Notes |
| :---: | :--- | :--- | :--- |
| 1 | `( expr )`, literals, identifiers | N/A | Grouping |
| 2 | `^` | Right | Non-negative `int` exponent required |
| 3 | Unary `-`, `+` | Right | Prefix sign |
| 4 | `*`, `/`, `mod` | Left | `mod` avoids conflict with `%` rate suffix |
| 5 | `+`, `-` | Left | `text + text` concatenates |
| 6 | `==`, `!=`, `<`, `<=`, `>`, `>=` | Non-associative | Prevents chained comparisons like `a < b < c` |
| 7 | `not` | Right | Below relational (`not a == b` means `not (a == b)`) |
| 8 | `and` | Left | Short-circuiting |
| 9 | `or` | Left | Short-circuiting |

Dimensional arithmetic rules enforced statically:

- `money * money` is rejected (no squared currency).
- `money * rate -> money` and `rate * money -> money` (rounded half-to-even to 2 decimals).
- `money / money -> rate` (rounded half-to-even to 8 decimals).
- `money / int -> money` (rounded half-to-even to 2 decimals).
- `int / int -> int` (truncates toward zero); `int mod int -> int`.
- `rate ^ int -> rate` (intermediate results exceeding 16 decimal places are rounded to 16 digits via `roundTiesToEven` during exponentiation, then the final result is rounded to 8 decimals); `int ^ int -> int`.
- Division/modulo by zero and negative exponents raise runtime errors.

## 6. Conditionals

```fisca
when score >= 750 {
    emit "Prime";
} else when score >= 650 {
    emit "Standard";
} otherwise {
    emit "Declined";
}
```

Conditions must have type `bool`. Mandatory braces prevent the dangling-else ambiguity.

## 7. Iteration Constructs

### Definite Schedule Loop (`cycle`)

```fisca
cycle month from 1 to 12 {
    emit "Month ", month;
}

cycle quarter from 3 to 12 by 3 {
    emit "Quarter ending month ", quarter;
}
```

Bounds and optional step (default `1`) are evaluated once as `int`. A step of `0` raises a runtime error. The counter is an immutable `int` scoped to the loop.

### Bounded Condition Loop (`until ... cap ...`)

```fisca
until balance <= 0.00 cap 120 {
    balance = balance - payment;
}
```

`cap` is evaluated once as `int` (`< 0` raises a runtime error). Before each iteration, the runtime first checks `iterations < cap` and then evaluates the `bool` condition; if `iterations` has reached `cap` or the condition evaluates to `true`, the loop terminates cleanly, guaranteeing deterministic termination.
