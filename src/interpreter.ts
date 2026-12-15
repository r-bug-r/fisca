import type {
  BinaryExprNode,
  BlockNode,
  ExpressionNode,
  FiscaType,
  ProgramNode,
  StatementNode,
  UnaryExprNode,
} from "./ast.js";
import { Decimal, MONEY_SCALE, RATE_SCALE } from "./decimal.js";
import { FiscaRuntimeError, type Span } from "./errors.js";

export type RuntimeValue =
  | { readonly type: "money"; readonly value: Decimal }
  | { readonly type: "rate"; readonly value: Decimal }
  | { readonly type: "int"; readonly value: bigint }
  | { readonly type: "bool"; readonly value: boolean }
  | { readonly type: "text"; readonly value: string };

export interface IOHandler {
  readLine(prompt?: string): Promise<string | null> | string | null;
  writeLine(line: string): void;
}

export interface RunOptions {
  readonly io?: IOHandler;
  readonly filename?: string;
}

export interface RunResult {
  readonly output: readonly string[];
  readonly stdout: string;
}

const MAX_INT_POW_BITS = 1_000_000n;
const MAX_RATE_POW_EXP = 1_000_000n;
const MAX_RATE_POW_BITS = 1_000_000n;
const INPUT_MONEY_RE = /^-?\d+(?:\.\d+)?$/;
const INPUT_RATE_RE = /^-?\d+(?:\.\d+)?%$/;
const INPUT_INT_RE = /^-?\d+$/;

function approxLog2(n: bigint): number {
  const abs = n < 0n ? -n : n;
  const bits = BigInt(abs.toString(2).length);
  const shift = bits > 53n ? bits - 53n : 0n;
  return Number(shift) + Math.log2(Number(abs >> shift));
}

function exceedsIntPowBits(base: bigint, exponent: bigint): boolean {
  const abs = base < 0n ? -base : base;
  if (abs <= 1n || exponent === 0n) return false;
  // Exact check for powers of two: bitLength((2^k)^e) = k*e + 1
  if ((abs & (abs - 1n)) === 0n) {
    const k = BigInt(abs.toString(2).length - 1);
    return k * exponent + 1n > MAX_INT_POW_BITS;
  }
  const log2Val = approxLog2(abs);
  // Conservative fast reject well above limit; exact check after computing otherwise.
  return log2Val * Number(exponent) > Number(MAX_INT_POW_BITS) + 1;
}

export function formatValue(val: RuntimeValue): string {
  switch (val.type) {
    case "money": return val.value.formatMoney();
    case "rate": return val.value.formatRate();
    case "int": return val.value.toString();
    case "bool": return val.value ? "true" : "false";
    case "text": return val.value;
  }
}

function parseInputValue(raw: string, expected: FiscaType, target: string, span: Span, filename?: string): RuntimeValue {
  const trimmed = raw.trim();
  switch (expected) {
    case "money":
      if (!INPUT_MONEY_RE.test(trimmed)) {
        throw new FiscaRuntimeError(
          `Invalid 'money' input '${trimmed}' for '${target}'. Expected a base-10 number such as 1500.00.`,
          span,
          filename,
        );
      }
      return { type: "money", value: Decimal.fromMoneyString(trimmed) };
    case "rate":
      if (!INPUT_RATE_RE.test(trimmed)) {
        throw new FiscaRuntimeError(
          `Invalid 'rate' input '${trimmed}' for '${target}'. Expected a percentage ending with '%' such as 6.5%.`,
          span,
          filename,
        );
      }
      return { type: "rate", value: Decimal.fromRateString(trimmed) };
    case "int":
      if (!INPUT_INT_RE.test(trimmed)) {
        throw new FiscaRuntimeError(
          `Invalid 'int' input '${trimmed}' for '${target}'. Expected a whole integer such as 12.`,
          span,
          filename,
        );
      }
      return { type: "int", value: BigInt(trimmed) };
    case "bool":
      if (trimmed === "true") return { type: "bool", value: true };
      if (trimmed === "false") return { type: "bool", value: false };
      throw new FiscaRuntimeError(
        `Invalid 'bool' input '${trimmed}' for '${target}'. Expected 'true' or 'false'.`,
        span,
        filename,
      );
    case "text":
      return { type: "text", value: trimmed };
  }
}

class Environment {
  private readonly values = new Map<string, RuntimeValue>();
  readonly parent?: Environment;

  constructor(parent?: Environment) {
    this.parent = parent;
  }

  define(name: string, value: RuntimeValue): void {
    this.values.set(name, value);
  }

  get(name: string, span: Span, filename?: string): RuntimeValue {
    const val = this.values.get(name);
    if (val !== undefined) return val;
    if (this.parent) return this.parent.get(name, span, filename);
    throw new FiscaRuntimeError(`Undeclared identifier '${name}'`, span, filename);
  }

  assign(name: string, value: RuntimeValue, span: Span, filename?: string): void {
    if (this.values.has(name)) {
      this.values.set(name, value);
      return;
    }
    if (this.parent) {
      this.parent.assign(name, value, span, filename);
      return;
    }
    throw new FiscaRuntimeError(`Undeclared variable '${name}'`, span, filename);
  }
}

function defaultIO(): IOHandler {
  return {
    readLine: () => null,
    writeLine: () => {},
  };
}

class Interpreter {
  private readonly io: IOHandler;
  private readonly filename?: string;

  constructor(options: RunOptions) {
    this.io = options.io ?? defaultIO();
    this.filename = options.filename;
  }

  async executeProgram(program: ProgramNode): Promise<void> {
    const env = new Environment();
    await this.executeStatements(program.body.statements, env);
  }

  private async executeBlock(block: BlockNode, parent: Environment): Promise<void> {
    const env = new Environment(parent);
    await this.executeStatements(block.statements, env);
  }

  private async executeStatements(statements: readonly StatementNode[], env: Environment): Promise<void> {
    for (const stmt of statements) {
      await this.executeStatement(stmt, env);
    }
  }

  private async executeStatement(stmt: StatementNode, env: Environment): Promise<void> {
    switch (stmt.kind) {
      case "VarDecl": {
        const value = this.evaluate(stmt.initializer, env);
        env.define(stmt.name, value);
        return;
      }

      case "AssignStmt": {
        const value = this.evaluate(stmt.value, env);
        env.assign(stmt.name, value, stmt.nameSpan, this.filename);
        return;
      }

      case "InputStmt": {
        const existing = env.get(stmt.target, stmt.targetSpan, this.filename);
        const line = await this.io.readLine(stmt.prompt);
        if (line === null || line === undefined) {
          throw new FiscaRuntimeError(
            `Unexpected end of input while reading '${stmt.target}' (expected '${existing.type}')`,
            stmt.span,
            this.filename,
          );
        }
        const parsed = parseInputValue(line, existing.type, stmt.target, stmt.span, this.filename);
        env.assign(stmt.target, parsed, stmt.targetSpan, this.filename);
        return;
      }

      case "OutputStmt": {
        let line = "";
        for (const expr of stmt.expressions) {
          line += formatValue(this.evaluate(expr, env));
        }
        this.io.writeLine(line);
        return;
      }

      case "ConditionalStmt": {
        for (const branch of stmt.branches) {
          const cond = this.expectBool(this.evaluate(branch.condition, env), branch.condition.span);
          if (cond) {
            await this.executeBlock(branch.body, env);
            return;
          }
        }
        if (stmt.otherwise) {
          await this.executeBlock(stmt.otherwise, env);
        }
        return;
      }

      case "CycleStmt": {
        const fromVal = this.expectInt(this.evaluate(stmt.from, env), stmt.from.span);
        const toVal = this.expectInt(this.evaluate(stmt.to, env), stmt.to.span);
        const stepVal = stmt.by ? this.expectInt(this.evaluate(stmt.by, env), stmt.by.span) : 1n;
        if (stepVal === 0n) {
          throw new FiscaRuntimeError("'cycle' step ('by') cannot be 0", stmt.by?.span ?? stmt.span, this.filename);
        }
        let counter = fromVal;
        while (stepVal > 0n ? counter <= toVal : counter >= toVal) {
          const loopEnv = new Environment(env);
          loopEnv.define(stmt.counter, { type: "int", value: counter });
          await this.executeStatements(stmt.body.statements, loopEnv);
          counter += stepVal;
        }
        return;
      }

      case "UntilStmt": {
        const capVal = this.expectInt(this.evaluate(stmt.cap, env), stmt.cap.span);
        if (capVal < 0n) {
          throw new FiscaRuntimeError(`'until' cap must be non-negative, got ${capVal}`, stmt.cap.span, this.filename);
        }
        let iterations = 0n;
        while (iterations < capVal) {
          const cond = this.expectBool(this.evaluate(stmt.condition, env), stmt.condition.span);
          if (cond) {
            break;
          }
          await this.executeBlock(stmt.body, env);
          iterations += 1n;
        }
        return;
      }
    }
  }

  private expectBool(val: RuntimeValue, span: Span): boolean {
    if (val.type !== "bool") {
      throw new FiscaRuntimeError(`Expected 'bool', got '${val.type}'`, span, this.filename);
    }
    return val.value;
  }

  private expectInt(val: RuntimeValue, span: Span): bigint {
    if (val.type !== "int") {
      throw new FiscaRuntimeError(`Expected 'int', got '${val.type}'`, span, this.filename);
    }
    return val.value;
  }

  private evaluate(expr: ExpressionNode, env: Environment): RuntimeValue {
    switch (expr.kind) {
      case "MoneyLiteral":
        return { type: "money", value: Decimal.fromMoneyString(expr.raw) };
      case "RateLiteral":
        return { type: "rate", value: Decimal.fromRateString(expr.raw) };
      case "IntLiteral":
        return { type: "int", value: BigInt(expr.raw) };
      case "BoolLiteral":
        return { type: "bool", value: expr.value };
      case "StringLiteral":
        return { type: "text", value: expr.value };
      case "GroupingExpr":
        return this.evaluate(expr.expression, env);
      case "IdentifierExpr":
        return env.get(expr.name, expr.span, this.filename);
      case "UnaryExpr":
        return this.evalUnary(expr, env);
      case "BinaryExpr":
        return this.evalBinary(expr, env);
    }
  }

  private evalUnary(expr: UnaryExprNode, env: Environment): RuntimeValue {
    const val = this.evaluate(expr.operand, env);
    if (expr.operator === "not") {
      if (val.type !== "bool") {
        throw new FiscaRuntimeError(`Expected 'bool' for 'not'`, expr.span, this.filename);
      }
      return { type: "bool", value: !val.value };
    }
    if (expr.operator === "+") {
      if (val.type === "money" || val.type === "rate" || val.type === "int") {
        return val;
      }
      throw new FiscaRuntimeError(`Unary '+' cannot be applied to '${val.type}'`, expr.span, this.filename);
    }
    if (val.type === "money") return { type: "money", value: val.value.negate() };
    if (val.type === "rate") return { type: "rate", value: val.value.negate() };
    if (val.type === "int") return { type: "int", value: -val.value };
    throw new FiscaRuntimeError(`Cannot negate '${val.type}'`, expr.span, this.filename);
  }

  private evalBinary(expr: BinaryExprNode, env: Environment): RuntimeValue {
    // Short-circuit logical operators
    if (expr.operator === "and") {
      const left = this.evaluate(expr.left, env);
      if (left.type !== "bool") throw new FiscaRuntimeError("Expected 'bool'", expr.left.span, this.filename);
      if (!left.value) return { type: "bool", value: false };
      const right = this.evaluate(expr.right, env);
      if (right.type !== "bool") throw new FiscaRuntimeError("Expected 'bool'", expr.right.span, this.filename);
      return right;
    }
    if (expr.operator === "or") {
      const left = this.evaluate(expr.left, env);
      if (left.type !== "bool") throw new FiscaRuntimeError("Expected 'bool'", expr.left.span, this.filename);
      if (left.value) return { type: "bool", value: true };
      const right = this.evaluate(expr.right, env);
      if (right.type !== "bool") throw new FiscaRuntimeError("Expected 'bool'", expr.right.span, this.filename);
      return right;
    }

    const left = this.evaluate(expr.left, env);
    const right = this.evaluate(expr.right, env);

    switch (expr.operator) {
      case "+":
        if (left.type === "money" && right.type === "money") {
          return { type: "money", value: left.value.add(right.value).roundHalfEven(MONEY_SCALE) };
        }
        if (left.type === "rate" && right.type === "rate") {
          const sum = left.value.add(right.value);
          return { type: "rate", value: sum.scale > RATE_SCALE ? sum.roundHalfEven(RATE_SCALE) : sum };
        }
        if (left.type === "int" && right.type === "int") {
          return { type: "int", value: left.value + right.value };
        }
        if (left.type === "text" && right.type === "text") {
          return { type: "text", value: left.value + right.value };
        }
        break;

      case "-":
        if (left.type === "money" && right.type === "money") {
          return { type: "money", value: left.value.sub(right.value).roundHalfEven(MONEY_SCALE) };
        }
        if (left.type === "rate" && right.type === "rate") {
          const diff = left.value.sub(right.value);
          return { type: "rate", value: diff.scale > RATE_SCALE ? diff.roundHalfEven(RATE_SCALE) : diff };
        }
        if (left.type === "int" && right.type === "int") {
          return { type: "int", value: left.value - right.value };
        }
        break;

      case "*":
        if (left.type === "money" && right.type === "rate") {
          return { type: "money", value: left.value.mul(right.value).roundHalfEven(MONEY_SCALE) };
        }
        if (left.type === "rate" && right.type === "money") {
          return { type: "money", value: left.value.mul(right.value).roundHalfEven(MONEY_SCALE) };
        }
        if (left.type === "money" && right.type === "int") {
          return { type: "money", value: left.value.mulBigInt(right.value).roundHalfEven(MONEY_SCALE) };
        }
        if (left.type === "int" && right.type === "money") {
          return { type: "money", value: right.value.mulBigInt(left.value).roundHalfEven(MONEY_SCALE) };
        }
        if (left.type === "rate" && right.type === "int") {
          const prod = left.value.mulBigInt(right.value);
          return { type: "rate", value: prod.scale > RATE_SCALE ? prod.roundHalfEven(RATE_SCALE) : prod };
        }
        if (left.type === "int" && right.type === "rate") {
          const prod = right.value.mulBigInt(left.value);
          return { type: "rate", value: prod.scale > RATE_SCALE ? prod.roundHalfEven(RATE_SCALE) : prod };
        }
        if (left.type === "rate" && right.type === "rate") {
          const prod = left.value.mul(right.value);
          return { type: "rate", value: prod.scale > RATE_SCALE ? prod.roundHalfEven(RATE_SCALE) : prod };
        }
        if (left.type === "int" && right.type === "int") {
          return { type: "int", value: left.value * right.value };
        }
        break;

      case "/":
        if (left.type === "money" && right.type === "int") {
          if (right.value === 0n) throw new FiscaRuntimeError("Division by zero", expr.right.span, this.filename);
          return { type: "money", value: left.value.divBigInt(right.value, MONEY_SCALE) };
        }
        if (left.type === "money" && right.type === "money") {
          if (right.value.isZero()) throw new FiscaRuntimeError("Division by zero", expr.right.span, this.filename);
          return { type: "rate", value: left.value.div(right.value, RATE_SCALE) };
        }
        if (left.type === "rate" && right.type === "int") {
          if (right.value === 0n) throw new FiscaRuntimeError("Division by zero", expr.right.span, this.filename);
          return { type: "rate", value: left.value.divBigInt(right.value, RATE_SCALE) };
        }
        if (left.type === "int" && right.type === "int") {
          if (right.value === 0n) throw new FiscaRuntimeError("Division by zero", expr.right.span, this.filename);
          return { type: "int", value: left.value / right.value };
        }
        break;

      case "mod":
        if (left.type === "int" && right.type === "int") {
          if (right.value === 0n) throw new FiscaRuntimeError("Modulo by zero", expr.right.span, this.filename);
          return { type: "int", value: left.value % right.value };
        }
        break;

      case "^":
        if (left.type === "int" && right.type === "int") {
          if (right.value < 0n) {
            throw new FiscaRuntimeError(`Exponent must be non-negative, got ${right.value}`, expr.right.span, this.filename);
          }
          if (exceedsIntPowBits(left.value, right.value)) {
            throw new FiscaRuntimeError("Integer exponentiation result exceeds maximum supported bit width", expr.span, this.filename);
          }
          const powVal = left.value ** right.value;
          const absPow = powVal < 0n ? -powVal : powVal;
          if (absPow > 0n && BigInt(absPow.toString(2).length) > MAX_INT_POW_BITS) {
            throw new FiscaRuntimeError("Integer exponentiation result exceeds maximum supported bit width", expr.span, this.filename);
          }
          return { type: "int", value: powVal };
        }
        if (left.type === "rate" && right.type === "int") {
          if (right.value < 0n) {
            throw new FiscaRuntimeError(`Exponent must be non-negative, got ${right.value}`, expr.right.span, this.filename);
          }
          if (right.value > MAX_RATE_POW_EXP) {
            throw new FiscaRuntimeError(`Rate exponent exceeds maximum supported limit (${MAX_RATE_POW_EXP})`, expr.right.span, this.filename);
          }
          try {
            return { type: "rate", value: left.value.pow(right.value, RATE_SCALE, MAX_RATE_POW_BITS) };
          } catch (err) {
            throw new FiscaRuntimeError(err instanceof Error ? err.message : String(err), expr.span, this.filename);
          }
        }
        break;

      case "==":
      case "!=": {
        const eq = this.valuesEqual(left, right);
        return { type: "bool", value: expr.operator === "==" ? eq : !eq };
      }

      case "<":
      case "<=":
      case ">":
      case ">=": {
        const cmp = this.compareOrdered(left, right, expr.span);
        if (expr.operator === "<") return { type: "bool", value: cmp < 0 };
        if (expr.operator === "<=") return { type: "bool", value: cmp <= 0 };
        if (expr.operator === ">") return { type: "bool", value: cmp > 0 };
        return { type: "bool", value: cmp >= 0 };
      }
    }

    throw new FiscaRuntimeError(`Unsupported runtime operation '${left.type} ${expr.operator} ${right.type}'`, expr.span, this.filename);
  }

  private valuesEqual(left: RuntimeValue, right: RuntimeValue): boolean {
    if (left.type !== right.type) return false;
    if (left.type === "money" && right.type === "money") return left.value.equals(right.value);
    if (left.type === "rate" && right.type === "rate") return left.value.equals(right.value);
    return left.value === right.value;
  }

  private compareOrdered(left: RuntimeValue, right: RuntimeValue, span: Span): -1 | 0 | 1 {
    if (left.type === "money" && right.type === "money") return left.value.cmp(right.value);
    if (left.type === "rate" && right.type === "rate") return left.value.cmp(right.value);
    if (left.type === "int" && right.type === "int") {
      return left.value < right.value ? -1 : left.value > right.value ? 1 : 0;
    }
    throw new FiscaRuntimeError(`Cannot compare '${left.type}' and '${right.type}'`, span, this.filename);
  }
}

export async function interpret(program: ProgramNode, options: RunOptions = {}): Promise<RunResult> {
  const output: string[] = [];
  const innerIO = options.io ?? defaultIO();
  const wrappedIO: IOHandler = {
    readLine: (prompt) => innerIO.readLine(prompt),
    writeLine: (line) => {
      output.push(line);
      innerIO.writeLine(line);
    },
  };
  await new Interpreter({ ...options, io: wrappedIO }).executeProgram(program);
  return {
    output,
    stdout: output.length > 0 ? `${output.join("\n")}\n` : "",
  };
}
