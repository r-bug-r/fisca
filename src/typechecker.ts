import type {
  BinaryExprNode,
  BlockNode,
  ExpressionNode,
  FiscaType,
  ProgramNode,
  StatementNode,
  UnaryExprNode,
} from "./ast.js";
import { FiscaTypeError, type Span } from "./errors.js";

interface SymbolEntry {
  readonly type: FiscaType;
  readonly mutable: boolean;
  readonly origin: "set" | "fix" | "cycle";
  readonly span: Span;
}

class Scope {
  private readonly symbols = new Map<string, SymbolEntry>();
  readonly parent?: Scope;

  constructor(parent?: Scope) {
    this.parent = parent;
  }

  lookup(name: string): SymbolEntry | undefined {
    const local = this.symbols.get(name);
    if (local) return local;
    return this.parent?.lookup(name);
  }

  define(name: string, entry: SymbolEntry): SymbolEntry | undefined {
    const existing = this.lookup(name);
    if (existing) {
      return existing;
    }
    this.symbols.set(name, entry);
    return undefined;
  }
}

function isOrderedNumeric(type: FiscaType): boolean {
  return type === "money" || type === "rate" || type === "int";
}

class TypeChecker {
  private readonly filename?: string;

  constructor(filename?: string) {
    this.filename = filename;
  }

  checkProgram(program: ProgramNode): void {
    const rootScope = new Scope();
    this.checkStatements(program.body.statements, rootScope);
  }

  private checkBlock(block: BlockNode, parentScope: Scope): void {
    const scope = new Scope(parentScope);
    this.checkStatements(block.statements, scope);
  }

  private checkStatements(statements: readonly StatementNode[], scope: Scope): void {
    for (const stmt of statements) {
      this.checkStatement(stmt, scope);
    }
  }

  private checkStatement(stmt: StatementNode, scope: Scope): void {
    switch (stmt.kind) {
      case "VarDecl": {
        const initType = this.checkExpression(stmt.initializer, scope);
        if (initType !== stmt.declaredType) {
          throw new FiscaTypeError(
            `Type mismatch in declaration of '${stmt.name}': declared as '${stmt.declaredType}', but initialized with '${initType}'`,
            stmt.initializer.span,
            this.filename,
          );
        }
        const existing = scope.define(stmt.name, {
          type: stmt.declaredType,
          mutable: stmt.mutability === "set",
          origin: stmt.mutability,
          span: stmt.nameSpan,
        });
        if (existing) {
          throw new FiscaTypeError(
            `Cannot redeclare or shadow identifier '${stmt.name}' (already declared at line ${existing.span.line})`,
            stmt.nameSpan,
            this.filename,
          );
        }
        return;
      }

      case "AssignStmt": {
        const entry = scope.lookup(stmt.name);
        if (!entry) {
          throw new FiscaTypeError(`Undeclared variable '${stmt.name}'`, stmt.nameSpan, this.filename);
        }
        if (!entry.mutable) {
          const reason = entry.origin === "cycle" ? "an immutable cycle loop counter" : "an immutable 'fix' constant";
          throw new FiscaTypeError(`Cannot reassign '${stmt.name}' because it is ${reason}`, stmt.nameSpan, this.filename);
        }
        const valType = this.checkExpression(stmt.value, scope);
        if (valType !== entry.type) {
          throw new FiscaTypeError(
            `Type mismatch in assignment to '${stmt.name}': expected '${entry.type}', got '${valType}'`,
            stmt.value.span,
            this.filename,
          );
        }
        return;
      }

      case "InputStmt": {
        const entry = scope.lookup(stmt.target);
        if (!entry) {
          throw new FiscaTypeError(`Cannot 'read' into undeclared variable '${stmt.target}'`, stmt.targetSpan, this.filename);
        }
        if (!entry.mutable) {
          const reason = entry.origin === "cycle" ? "an immutable cycle loop counter" : "an immutable 'fix' constant";
          throw new FiscaTypeError(`Cannot 'read' into '${stmt.target}' because it is ${reason}`, stmt.targetSpan, this.filename);
        }
        return;
      }

      case "OutputStmt": {
        for (const expr of stmt.expressions) {
          this.checkExpression(expr, scope);
        }
        return;
      }

      case "ConditionalStmt": {
        for (const branch of stmt.branches) {
          const condType = this.checkExpression(branch.condition, scope);
          if (condType !== "bool") {
            throw new FiscaTypeError(
              `Condition in 'when' statement must have type 'bool', got '${condType}'`,
              branch.condition.span,
              this.filename,
            );
          }
          this.checkBlock(branch.body, scope);
        }
        if (stmt.otherwise) {
          this.checkBlock(stmt.otherwise, scope);
        }
        return;
      }

      case "CycleStmt": {
        const fromType = this.checkExpression(stmt.from, scope);
        if (fromType !== "int") {
          throw new FiscaTypeError(`'cycle' start bound ('from') must have type 'int', got '${fromType}'`, stmt.from.span, this.filename);
        }
        const toType = this.checkExpression(stmt.to, scope);
        if (toType !== "int") {
          throw new FiscaTypeError(`'cycle' end bound ('to') must have type 'int', got '${toType}'`, stmt.to.span, this.filename);
        }
        if (stmt.by) {
          const byType = this.checkExpression(stmt.by, scope);
          if (byType !== "int") {
            throw new FiscaTypeError(`'cycle' step ('by') must have type 'int', got '${byType}'`, stmt.by.span, this.filename);
          }
        }
        const loopScope = new Scope(scope);
        const existing = loopScope.define(stmt.counter, {
          type: "int",
          mutable: false,
          origin: "cycle",
          span: stmt.counterSpan,
        });
        if (existing) {
          throw new FiscaTypeError(
            `Cycle counter '${stmt.counter}' cannot shadow existing identifier declared at line ${existing.span.line}`,
            stmt.counterSpan,
            this.filename,
          );
        }
        this.checkStatements(stmt.body.statements, loopScope);
        return;
      }

      case "UntilStmt": {
        const condType = this.checkExpression(stmt.condition, scope);
        if (condType !== "bool") {
          throw new FiscaTypeError(
            `Condition in 'until' statement must have type 'bool', got '${condType}'`,
            stmt.condition.span,
            this.filename,
          );
        }
        const capType = this.checkExpression(stmt.cap, scope);
        if (capType !== "int") {
          throw new FiscaTypeError(
            `'until' iteration limit ('cap') must have type 'int', got '${capType}'`,
            stmt.cap.span,
            this.filename,
          );
        }
        this.checkBlock(stmt.body, scope);
        return;
      }
    }
  }

  private checkExpression(expr: ExpressionNode, scope: Scope): FiscaType {
    switch (expr.kind) {
      case "MoneyLiteral": return "money";
      case "RateLiteral": return "rate";
      case "IntLiteral": return "int";
      case "BoolLiteral": return "bool";
      case "StringLiteral": return "text";
      case "GroupingExpr": return this.checkExpression(expr.expression, scope);
      case "IdentifierExpr": {
        const entry = scope.lookup(expr.name);
        if (!entry) {
          throw new FiscaTypeError(`Undeclared identifier '${expr.name}'`, expr.span, this.filename);
        }
        return entry.type;
      }
      case "UnaryExpr": return this.checkUnary(expr, scope);
      case "BinaryExpr": return this.checkBinary(expr, scope);
    }
  }

  private checkUnary(expr: UnaryExprNode, scope: Scope): FiscaType {
    const operandType = this.checkExpression(expr.operand, scope);
    if (expr.operator === "not") {
      if (operandType !== "bool") {
        throw new FiscaTypeError(`Operator 'not' requires operand of type 'bool', got '${operandType}'`, expr.span, this.filename);
      }
      return "bool";
    }
    if (!isOrderedNumeric(operandType)) {
      throw new FiscaTypeError(
        `Unary '${expr.operator}' requires operand of type 'money', 'rate', or 'int', got '${operandType}'`,
        expr.span,
        this.filename,
      );
    }
    return operandType;
  }

  private checkBinary(expr: BinaryExprNode, scope: Scope): FiscaType {
    const left = this.checkExpression(expr.left, scope);
    const right = this.checkExpression(expr.right, scope);
    const op = expr.operator;

    switch (op) {
      case "+":
        if (left === right && (left === "money" || left === "rate" || left === "int" || left === "text")) {
          return left;
        }
        throw new FiscaTypeError(`Operator '+' cannot be applied to '${left}' and '${right}'`, expr.span, this.filename);

      case "-":
        if (left === right && isOrderedNumeric(left)) {
          return left;
        }
        throw new FiscaTypeError(`Operator '-' cannot be applied to '${left}' and '${right}'`, expr.span, this.filename);

      case "*":
        if (left === "money" && right === "rate") return "money";
        if (left === "rate" && right === "money") return "money";
        if (left === "money" && right === "int") return "money";
        if (left === "int" && right === "money") return "money";
        if (left === "rate" && right === "int") return "rate";
        if (left === "int" && right === "rate") return "rate";
        if (left === "rate" && right === "rate") return "rate";
        if (left === "int" && right === "int") return "int";
        if (left === "money" && right === "money") {
          throw new FiscaTypeError(
            "Cannot multiply 'money' by 'money' (dimensionally invalid). Multiply 'money' by a 'rate' or 'int'.",
            expr.span,
            this.filename,
          );
        }
        throw new FiscaTypeError(`Operator '*' cannot be applied to '${left}' and '${right}'`, expr.span, this.filename);

      case "/":
        if (left === "money" && right === "int") return "money";
        if (left === "money" && right === "money") return "rate";
        if (left === "rate" && right === "int") return "rate";
        if (left === "int" && right === "int") return "int";
        throw new FiscaTypeError(`Operator '/' cannot be applied to '${left}' and '${right}'`, expr.span, this.filename);

      case "mod":
        if (left === "int" && right === "int") return "int";
        throw new FiscaTypeError(`Operator 'mod' requires 'int' operands, got '${left}' and '${right}'`, expr.span, this.filename);

      case "^":
        if (left === "int" && right === "int") return "int";
        if (left === "rate" && right === "int") return "rate";
        throw new FiscaTypeError(`Operator '^' requires ('int', 'int') or ('rate', 'int'), got '${left}' and '${right}'`, expr.span, this.filename);

      case "==":
      case "!=":
        if (left === right) return "bool";
        throw new FiscaTypeError(`Operator '${op}' requires operands of matching types, got '${left}' and '${right}'`, expr.span, this.filename);

      case "<":
      case "<=":
      case ">":
      case ">=":
        if (left === right && isOrderedNumeric(left)) return "bool";
        throw new FiscaTypeError(
          `Operator '${op}' requires matching ordered numeric operands ('money', 'rate', or 'int'), got '${left}' and '${right}'`,
          expr.span,
          this.filename,
        );

      case "and":
      case "or":
        if (left === "bool" && right === "bool") return "bool";
        throw new FiscaTypeError(`Operator '${op}' requires 'bool' operands, got '${left}' and '${right}'`, expr.span, this.filename);
    }
  }
}

export function typecheck(program: ProgramNode, filename?: string): void {
  new TypeChecker(filename).checkProgram(program);
}
