import type { Span } from "./errors.js";

export type FiscaType = "money" | "rate" | "int" | "bool" | "text";
export type Mutability = "set" | "fix";

export interface ProgramNode {
  readonly kind: "Program";
  readonly name: string;
  readonly nameSpan: Span;
  readonly body: BlockNode;
  readonly span: Span;
}

export interface BlockNode {
  readonly kind: "Block";
  readonly statements: readonly StatementNode[];
  readonly span: Span;
}

export type StatementNode =
  | VarDeclNode
  | AssignStmtNode
  | InputStmtNode
  | OutputStmtNode
  | ConditionalStmtNode
  | CycleStmtNode
  | UntilStmtNode;

export interface VarDeclNode {
  readonly kind: "VarDecl";
  readonly mutability: Mutability;
  readonly name: string;
  readonly nameSpan: Span;
  readonly declaredType: FiscaType;
  readonly initializer: ExpressionNode;
  readonly span: Span;
}

export interface AssignStmtNode {
  readonly kind: "AssignStmt";
  readonly name: string;
  readonly nameSpan: Span;
  readonly value: ExpressionNode;
  readonly span: Span;
}

export interface InputStmtNode {
  readonly kind: "InputStmt";
  readonly prompt?: string;
  readonly target: string;
  readonly targetSpan: Span;
  readonly span: Span;
}

export interface OutputStmtNode {
  readonly kind: "OutputStmt";
  readonly expressions: readonly ExpressionNode[];
  readonly span: Span;
}

export interface ConditionalBranch {
  readonly condition: ExpressionNode;
  readonly body: BlockNode;
  readonly span: Span;
}

export interface ConditionalStmtNode {
  readonly kind: "ConditionalStmt";
  readonly branches: readonly ConditionalBranch[];
  readonly otherwise?: BlockNode;
  readonly span: Span;
}

export interface CycleStmtNode {
  readonly kind: "CycleStmt";
  readonly counter: string;
  readonly counterSpan: Span;
  readonly from: ExpressionNode;
  readonly to: ExpressionNode;
  readonly by?: ExpressionNode;
  readonly body: BlockNode;
  readonly span: Span;
}

export interface UntilStmtNode {
  readonly kind: "UntilStmt";
  readonly condition: ExpressionNode;
  readonly cap: ExpressionNode;
  readonly body: BlockNode;
  readonly span: Span;
}

export type BinaryOp =
  | "+"
  | "-"
  | "*"
  | "/"
  | "mod"
  | "^"
  | "=="
  | "!="
  | "<"
  | "<="
  | ">"
  | ">="
  | "and"
  | "or";

export type UnaryOp = "-" | "+" | "not";

export type ExpressionNode =
  | BinaryExprNode
  | UnaryExprNode
  | GroupingExprNode
  | LiteralExprNode
  | IdentifierExprNode;

export interface BinaryExprNode {
  readonly kind: "BinaryExpr";
  readonly operator: BinaryOp;
  readonly left: ExpressionNode;
  readonly right: ExpressionNode;
  readonly span: Span;
}

export interface UnaryExprNode {
  readonly kind: "UnaryExpr";
  readonly operator: UnaryOp;
  readonly operand: ExpressionNode;
  readonly span: Span;
}

export interface GroupingExprNode {
  readonly kind: "GroupingExpr";
  readonly expression: ExpressionNode;
  readonly span: Span;
}

export type LiteralExprNode =
  | { readonly kind: "MoneyLiteral"; readonly raw: string; readonly span: Span }
  | { readonly kind: "RateLiteral"; readonly raw: string; readonly span: Span }
  | { readonly kind: "IntLiteral"; readonly raw: string; readonly span: Span }
  | { readonly kind: "BoolLiteral"; readonly value: boolean; readonly span: Span }
  | { readonly kind: "StringLiteral"; readonly value: string; readonly raw: string; readonly span: Span };

export interface IdentifierExprNode {
  readonly kind: "IdentifierExpr";
  readonly name: string;
  readonly span: Span;
}
