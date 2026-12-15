import type { ProgramNode } from "./ast.js";
import { interpret, type IOHandler, type RunOptions, type RunResult } from "./interpreter.js";
import { parse } from "./parser.js";
import { typecheck } from "./typechecker.js";

export const VERSION = "0.1.0";

export * from "./ast.js";
export * from "./decimal.js";
export * from "./errors.js";
export { formatValue, interpret, type IOHandler, type RunOptions, type RunResult, type RuntimeValue } from "./interpreter.js";
export { tokenize } from "./lexer.js";
export { parse, parseTokens } from "./parser.js";
export { KEYWORDS, MAX_IDENTIFIER_LENGTH, type Token, type TokenType } from "./token.js";
export { typecheck } from "./typechecker.js";

export function compile(source: string, filename?: string): ProgramNode {
  const ast = parse(source, filename);
  typecheck(ast, filename);
  return ast;
}

export async function run(source: string, options: RunOptions = {}): Promise<RunResult> {
  const ast = compile(source, options.filename);
  return interpret(ast, options);
}

export function createBufferedIO(
  inputs: readonly string[],
  options: { readonly includePrompts?: boolean } = {},
): { io: IOHandler; prompts: string[]; lines: string[] } {
  let cursor = 0;
  const prompts: string[] = [];
  const lines: string[] = [];
  const io: IOHandler = {
    readLine(prompt?: string): string | null {
      if (prompt !== undefined) {
        prompts.push(prompt);
        if (options.includePrompts) {
          lines.push(prompt);
        }
      }
      if (cursor >= inputs.length) {
        return null;
      }
      const next = inputs[cursor] ?? null;
      cursor += 1;
      return next;
    },
    writeLine(line: string): void {
      lines.push(line);
    },
  };
  return { io, prompts, lines };
}

export async function runWithInputs(
  source: string,
  inputs: readonly string[],
  filename?: string,
): Promise<RunResult> {
  const { io } = createBufferedIO(inputs);
  return run(source, { io, filename });
}
