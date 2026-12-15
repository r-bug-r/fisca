import type {
  AssignStmtNode,
  BinaryOp,
  BlockNode,
  ConditionalBranch,
  ConditionalStmtNode,
  CycleStmtNode,
  ExpressionNode,
  FiscaType,
  InputStmtNode,
  Mutability,
  OutputStmtNode,
  ProgramNode,
  StatementNode,
  UntilStmtNode,
  VarDeclNode,
} from "./ast.js";
import { ParseError, type Span } from "./errors.js";
import { tokenize } from "./lexer.js";
import type { Token, TokenType } from "./token.js";

const TYPE_TOKENS: ReadonlyMap<TokenType, FiscaType> = new Map([
  ["MONEY", "money"],
  ["RATE", "rate"],
  ["INT", "int"],
  ["BOOL", "bool"],
  ["TEXT", "text"],
]);

const REL_OPS: ReadonlyMap<TokenType, BinaryOp> = new Map([
  ["EQEQ", "=="],
  ["BANG_EQ", "!="],
  ["LT", "<"],
  ["LT_EQ", "<="],
  ["GT", ">"],
  ["GT_EQ", ">="],
]);

const SYNTHETIC_EOF: Token = { type: "EOF", lexeme: "", span: { line: 1, column: 1, length: 1 } };

class Parser {
  private readonly tokens: readonly Token[];
  private readonly filename?: string;
  private current = 0;

  constructor(tokens: readonly Token[], filename?: string) {
    this.tokens = tokens;
    this.filename = filename;
  }

  private peek(offset = 0): Token {
    return this.tokens[this.current + offset] ?? this.tokens[this.tokens.length - 1] ?? SYNTHETIC_EOF;
  }

  private previous(): Token {
    return this.tokens[this.current - 1]!;
  }

  private isAtEnd(): boolean {
    return this.peek().type === "EOF";
  }

  private check(type: TokenType): boolean {
    return this.peek().type === type;
  }

  private advance(): Token {
    if (!this.isAtEnd()) {
      this.current += 1;
    }
    return this.previous();
  }

  private match(...types: TokenType[]): boolean {
    for (const type of types) {
      if (this.check(type)) {
        this.advance();
        return true;
      }
    }
    return false;
  }

  private expect(type: TokenType, message: string): Token {
    if (this.check(type)) {
      return this.advance();
    }
    const tok = this.peek();
    const found = tok.type === "EOF" ? "end of file" : `'${tok.lexeme}'`;
    throw new ParseError(`${message} (found ${found})`, tok.span, this.filename);
  }

  private mergeSpan(start: Span, end: Span): Span {
    if (start.line === end.line) {
      return { line: start.line, column: start.column, length: Math.max(1, end.column + end.length - start.column) };
    }
    return { line: start.line, column: start.column, length: start.length };
  }

  // program = "folio" , identifier , block ;
  parseProgram(): ProgramNode {
    const start = this.expect("FOLIO", "Expected 'folio' declaration at start of program");
    const nameTok = this.expect("IDENT", "Expected folio name identifier after 'folio'");
    const body = this.parseBlock();
    if (!this.isAtEnd()) {
      const extra = this.peek();
      throw new ParseError(`Unexpected token '${extra.lexeme}' after folio block`, extra.span, this.filename);
    }
    return {
      kind: "Program",
      name: nameTok.lexeme,
      nameSpan: nameTok.span,
      body,
      span: this.mergeSpan(start.span, body.span),
    };
  }

  // block = "{" , { statement } , "}" ;
  private parseBlock(): BlockNode {
    const open = this.expect("LBRACE", "Expected '{' to start block");
    const statements: StatementNode[] = [];
    while (!this.check("RBRACE") && !this.isAtEnd()) {
      statements.push(this.parseStatement());
    }
    const close = this.expect("RBRACE", "Expected '}' to close block");
    return {
      kind: "Block",
      statements,
      span: this.mergeSpan(open.span, close.span),
    };
  }

  // statement = var_decl | assign_stmt | input_stmt | output_stmt | conditional_stmt | iteration_stmt ;
  parseStatement(): StatementNode {
    const tok = this.peek();
    switch (tok.type) {
      case "SET":
      case "FIX":
        return this.parseVarDecl();
      case "IDENT":
        return this.parseAssignStmt();
      case "READ":
        return this.parseInputStmt();
      case "EMIT":
        return this.parseOutputStmt();
      case "WHEN":
        return this.parseConditionalStmt();
      case "CYCLE":
        return this.parseCycleStmt();
      case "UNTIL":
        return this.parseUntilStmt();
      default: {
        const found = tok.type === "EOF" ? "end of file" : `'${tok.lexeme}'`;
        throw new ParseError(`Expected statement (found ${found})`, tok.span, this.filename);
      }
    }
  }

  // var_decl = mutability , identifier , ":" , type_name , "=" , expression , ";" ;
  private parseVarDecl(): VarDeclNode {
    const mutTok = this.advance();
    const mutability: Mutability = mutTok.type === "SET" ? "set" : "fix";
    const nameTok = this.expect("IDENT", `Expected identifier after '${mutability}'`);
    this.expect("COLON", `Expected ':' after variable name '${nameTok.lexeme}'`);
    const typeTok = this.peek();
    const declaredType = TYPE_TOKENS.get(typeTok.type);
    if (!declaredType) {
      const found = typeTok.type === "EOF" ? "end of file" : `'${typeTok.lexeme}'`;
      throw new ParseError(`Expected type name (money, rate, int, bool, text) after ':' (found ${found})`, typeTok.span, this.filename);
    }
    this.advance();
    this.expect("EQ", `Expected '=' to initialize '${nameTok.lexeme}' (all declarations must be initialized)`);
    const initializer = this.parseExpression();
    const semi = this.expect("SEMI", "Expected ';' after variable declaration");
    return {
      kind: "VarDecl",
      mutability,
      name: nameTok.lexeme,
      nameSpan: nameTok.span,
      declaredType,
      initializer,
      span: this.mergeSpan(mutTok.span, semi.span),
    };
  }

  // assign_stmt = identifier , "=" , expression , ";" ;
  private parseAssignStmt(): AssignStmtNode {
    const nameTok = this.expect("IDENT", "Expected identifier");
    this.expect("EQ", `Expected '=' after identifier '${nameTok.lexeme}'`);
    const value = this.parseExpression();
    const semi = this.expect("SEMI", "Expected ';' after assignment statement");
    return {
      kind: "AssignStmt",
      name: nameTok.lexeme,
      nameSpan: nameTok.span,
      value,
      span: this.mergeSpan(nameTok.span, semi.span),
    };
  }

  // input_stmt = "read" , [ string_literal , "into" ] , identifier , ";" ;
  private parseInputStmt(): InputStmtNode {
    const start = this.expect("READ", "Expected 'read'");
    let prompt: string | undefined;
    if (this.check("STRING_LITERAL")) {
      const promptTok = this.advance();
      prompt = promptTok.value ?? "";
      this.expect("INTO", "Expected 'into' after input prompt string");
    }
    const targetTok = this.expect("IDENT", "Expected target variable identifier in 'read' statement");
    const semi = this.expect("SEMI", "Expected ';' after 'read' statement");
    return {
      kind: "InputStmt",
      ...(prompt !== undefined ? { prompt } : {}),
      target: targetTok.lexeme,
      targetSpan: targetTok.span,
      span: this.mergeSpan(start.span, semi.span),
    };
  }

  // output_stmt = "emit" , expression , { "," , expression } , ";" ;
  private parseOutputStmt(): OutputStmtNode {
    const start = this.expect("EMIT", "Expected 'emit'");
    const expressions: ExpressionNode[] = [this.parseExpression()];
    while (this.match("COMMA")) {
      expressions.push(this.parseExpression());
    }
    const semi = this.expect("SEMI", "Expected ';' after 'emit' statement");
    return {
      kind: "OutputStmt",
      expressions,
      span: this.mergeSpan(start.span, semi.span),
    };
  }

  // conditional_stmt = "when" , expression , block , { "else" , "when" , expression , block } , [ "otherwise" , block ] ;
  private parseConditionalStmt(): ConditionalStmtNode {
    const start = this.expect("WHEN", "Expected 'when'");
    const branches: ConditionalBranch[] = [];

    const firstCond = this.parseExpression();
    const firstBody = this.parseBlock();
    branches.push({
      condition: firstCond,
      body: firstBody,
      span: this.mergeSpan(start.span, firstBody.span),
    });

    let lastSpan = firstBody.span;
    while (this.match("ELSE")) {
      const elseTok = this.previous();
      this.expect("WHEN", "Expected 'when' after 'else' (use 'otherwise' for the default branch)");
      const cond = this.parseExpression();
      const body = this.parseBlock();
      branches.push({
        condition: cond,
        body,
        span: this.mergeSpan(elseTok.span, body.span),
      });
      lastSpan = body.span;
    }

    let otherwise: BlockNode | undefined;
    if (this.match("OTHERWISE")) {
      otherwise = this.parseBlock();
      lastSpan = otherwise.span;
    }

    return {
      kind: "ConditionalStmt",
      branches,
      ...(otherwise !== undefined ? { otherwise } : {}),
      span: this.mergeSpan(start.span, lastSpan),
    };
  }

  // cycle_stmt = "cycle" , identifier , "from" , expression , "to" , expression , [ "by" , expression ] , block ;
  private parseCycleStmt(): CycleStmtNode {
    const start = this.expect("CYCLE", "Expected 'cycle'");
    const counterTok = this.expect("IDENT", "Expected loop counter identifier after 'cycle'");
    this.expect("FROM", "Expected 'from' after cycle counter identifier");
    const from = this.parseExpression();
    this.expect("TO", "Expected 'to' after cycle start expression");
    const to = this.parseExpression();
    let by: ExpressionNode | undefined;
    if (this.match("BY")) {
      by = this.parseExpression();
    }
    const body = this.parseBlock();
    return {
      kind: "CycleStmt",
      counter: counterTok.lexeme,
      counterSpan: counterTok.span,
      from,
      to,
      ...(by !== undefined ? { by } : {}),
      body,
      span: this.mergeSpan(start.span, body.span),
    };
  }

  // until_stmt = "until" , expression , "cap" , expression , block ;
  private parseUntilStmt(): UntilStmtNode {
    const start = this.expect("UNTIL", "Expected 'until'");
    const condition = this.parseExpression();
    this.expect("CAP", "Expected 'cap' iteration limit after 'until' condition");
    const cap = this.parseExpression();
    const body = this.parseBlock();
    return {
      kind: "UntilStmt",
      condition,
      cap,
      body,
      span: this.mergeSpan(start.span, body.span),
    };
  }

  // expression = logic_or ;
  parseExpression(): ExpressionNode {
    return this.parseLogicOr();
  }

  // logic_or = logic_and , { "or" , logic_and } ;
  private parseLogicOr(): ExpressionNode {
    let expr = this.parseLogicAnd();
    while (this.match("OR")) {
      const right = this.parseLogicAnd();
      expr = { kind: "BinaryExpr", operator: "or", left: expr, right, span: this.mergeSpan(expr.span, right.span) };
    }
    return expr;
  }

  // logic_and = logic_not , { "and" , logic_not } ;
  private parseLogicAnd(): ExpressionNode {
    let expr = this.parseLogicNot();
    while (this.match("AND")) {
      const right = this.parseLogicNot();
      expr = { kind: "BinaryExpr", operator: "and", left: expr, right, span: this.mergeSpan(expr.span, right.span) };
    }
    return expr;
  }

  // logic_not = "not" , logic_not | comparison ;
  private parseLogicNot(): ExpressionNode {
    if (this.match("NOT")) {
      const opTok = this.previous();
      const operand = this.parseLogicNot();
      return { kind: "UnaryExpr", operator: "not", operand, span: this.mergeSpan(opTok.span, operand.span) };
    }
    return this.parseComparison();
  }

  // comparison = additive , [ rel_op , additive ] ;
  private parseComparison(): ExpressionNode {
    const left = this.parseAdditive();
    const op = REL_OPS.get(this.peek().type);
    if (!op) {
      return left;
    }
    this.advance();
    const right = this.parseAdditive();
    if (REL_OPS.has(this.peek().type)) {
      const chained = this.peek();
      throw new ParseError(
        `Relational operators are non-associative and cannot be chained near '${chained.lexeme}'. Combine comparisons with 'and' or 'or'.`,
        chained.span,
        this.filename,
      );
    }
    return { kind: "BinaryExpr", operator: op, left, right, span: this.mergeSpan(left.span, right.span) };
  }

  // additive = multiplicative , { ( "+" | "-" ) , multiplicative } ;
  private parseAdditive(): ExpressionNode {
    let expr = this.parseMultiplicative();
    while (this.match("PLUS", "MINUS")) {
      const op: BinaryOp = this.previous().type === "PLUS" ? "+" : "-";
      const right = this.parseMultiplicative();
      expr = { kind: "BinaryExpr", operator: op, left: expr, right, span: this.mergeSpan(expr.span, right.span) };
    }
    return expr;
  }

  // multiplicative = unary , { ( "*" | "/" | "mod" ) , unary } ;
  private parseMultiplicative(): ExpressionNode {
    let expr = this.parseUnary();
    while (this.match("STAR", "SLASH", "MOD")) {
      const tokType = this.previous().type;
      const op: BinaryOp = tokType === "STAR" ? "*" : tokType === "SLASH" ? "/" : "mod";
      const right = this.parseUnary();
      expr = { kind: "BinaryExpr", operator: op, left: expr, right, span: this.mergeSpan(expr.span, right.span) };
    }
    return expr;
  }

  // unary = ( "-" | "+" ) , unary | power ;
  private parseUnary(): ExpressionNode {
    if (this.match("MINUS", "PLUS")) {
      const opTok = this.previous();
      const operator = opTok.type === "MINUS" ? "-" : "+";
      const operand = this.parseUnary();
      return { kind: "UnaryExpr", operator, operand, span: this.mergeSpan(opTok.span, operand.span) };
    }
    return this.parsePower();
  }

  // power = primary , [ "^" , power ] ;
  private parsePower(): ExpressionNode {
    const left = this.parsePrimary();
    if (this.match("CARET")) {
      const right = this.parsePower();
      return { kind: "BinaryExpr", operator: "^", left, right, span: this.mergeSpan(left.span, right.span) };
    }
    return left;
  }

  // primary = "(" , expression , ")" | literal | identifier ;
  private parsePrimary(): ExpressionNode {
    const tok = this.peek();
    if (this.match("LPAREN")) {
      const expr = this.parseExpression();
      const close = this.expect("RPAREN", "Expected ')' after grouped expression");
      return { kind: "GroupingExpr", expression: expr, span: this.mergeSpan(tok.span, close.span) };
    }
    if (this.match("MONEY_LITERAL")) {
      return { kind: "MoneyLiteral", raw: tok.lexeme, span: tok.span };
    }
    if (this.match("RATE_LITERAL")) {
      return { kind: "RateLiteral", raw: tok.lexeme, span: tok.span };
    }
    if (this.match("INT_LITERAL")) {
      return { kind: "IntLiteral", raw: tok.lexeme, span: tok.span };
    }
    if (this.match("TRUE")) {
      return { kind: "BoolLiteral", value: true, span: tok.span };
    }
    if (this.match("FALSE")) {
      return { kind: "BoolLiteral", value: false, span: tok.span };
    }
    if (this.match("STRING_LITERAL")) {
      return { kind: "StringLiteral", value: tok.value ?? "", raw: tok.lexeme, span: tok.span };
    }
    if (this.match("IDENT")) {
      return { kind: "IdentifierExpr", name: tok.lexeme, span: tok.span };
    }
    const found = tok.type === "EOF" ? "end of file" : `'${tok.lexeme}'`;
    throw new ParseError(`Expected expression (found ${found})`, tok.span, this.filename);
  }
}

export function parse(source: string, filename?: string): ProgramNode {
  const tokens = tokenize(source, filename);
  return new Parser(tokens, filename).parseProgram();
}

export function parseTokens(tokens: readonly Token[], filename?: string): ProgramNode {
  return new Parser(tokens, filename).parseProgram();
}
