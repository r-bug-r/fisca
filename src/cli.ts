#!/usr/bin/env node
import { readFileSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { stdin as processStdin, stdout as processStdout } from "node:process";
import { createInterface } from "node:readline/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { compile, FiscaError, interpret, tokenize, VERSION, type IOHandler } from "./index.js";

const HELP_TEXT = `Fisca v${VERSION} - Deterministic base-10 programming language for financial rules

Usage:
  fisca run <file.fsc> [--input <file>] [--prompts]   Execute a Fisca folio
  fisca check <file.fsc>                              Lex, parse, and typecheck without running
  fisca ast <file.fsc>                                Print validated AST as JSON
  fisca tokens <file.fsc>                             Print token stream as JSON
  fisca eval <code> [--input <file>] [--prompts]      Execute inline Fisca source
  fisca --version                                     Print version
  fisca --help                                        Show this help message
`;

interface CliStreams {
  readonly stdout: (text: string) => void;
  readonly stderr: (text: string) => void;
}

function readLinesFromText(raw: string): string[] {
  const normalized = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const parts = normalized.split("\n");
  if (parts.length > 0 && parts[parts.length - 1] === "") {
    parts.pop();
  }
  return parts;
}

function makeQueueIO(lines: readonly string[], stdout: (text: string) => void, showPrompts: boolean): IOHandler {
  let index = 0;
  return {
    readLine(prompt?: string): string | null {
      const next = index < lines.length ? (lines[index] ?? null) : null;
      if (index < lines.length) {
        index += 1;
      }
      if (showPrompts && prompt !== undefined) {
        stdout(`${prompt}${next ?? ""}\n`);
      }
      return next;
    },
    writeLine(line: string): void {
      stdout(`${line}\n`);
    },
  };
}

function makeLazyPipedIO(stdout: (text: string) => void, showPrompts: boolean): IOHandler {
  let lines: string[] | null = null;
  let index = 0;
  return {
    readLine(prompt?: string): string | null {
      if (lines === null) {
        try {
          lines = readLinesFromText(readFileSync(0, "utf8"));
        } catch (err) {
          const code = (err as NodeJS.ErrnoException | undefined)?.code;
          if (code === "EOF") {
            lines = [];
          } else {
            throw new Error(`Failed to read from standard input${code ? ` (${code})` : ""}`);
          }
        }
      }
      const next = index < lines.length ? (lines[index] ?? null) : null;
      if (index < lines.length) {
        index += 1;
      }
      if (showPrompts && prompt !== undefined) {
        stdout(`${prompt}${next ?? ""}\n`);
      }
      return next;
    },
    writeLine(line: string): void {
      stdout(`${line}\n`);
    },
  };
}

function makeInteractiveIO(stdout: (text: string) => void): { io: IOHandler; close: () => void } {
  const rl = createInterface({ input: processStdin, output: processStdout });
  return {
    io: {
      async readLine(prompt?: string): Promise<string | null> {
        try {
          return await rl.question(prompt ?? "");
        } catch {
          return null;
        }
      },
      writeLine(line: string): void {
        stdout(`${line}\n`);
      },
    },
    close: () => rl.close(),
  };
}

interface ParsedArgs {
  readonly help: boolean;
  readonly positionals: string[];
  readonly inputFile?: string;
  readonly showPrompts: boolean;
}

function parseCommandArgs(args: readonly string[], allowIOFlags: boolean, command: string): ParsedArgs | { error: string } {
  const positionals: string[] = [];
  let inputFile: string | undefined;
  let showPrompts = false;
  let afterDoubleDash = false;

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i]!;
    if (!afterDoubleDash && arg === "--") {
      afterDoubleDash = true;
      continue;
    }
    if (!afterDoubleDash && (arg === "--help" || arg === "-h")) {
      return { help: true, positionals, showPrompts };
    }
    if (!afterDoubleDash && arg.startsWith("-")) {
      if (!allowIOFlags) {
        return { error: `Unknown option '${arg}' for 'fisca ${command}'. Run 'fisca --help' for usage.` };
      }
      if (arg === "--input" || arg === "-i") {
        const next = args[i + 1];
        if (!next || next.startsWith("-")) {
          return { error: `'${arg}' requires a file path.` };
        }
        inputFile = next;
        i += 1;
        continue;
      }
      if (arg === "--prompts") {
        showPrompts = true;
        continue;
      }
      return { error: `Unknown option '${arg}' for 'fisca ${command}'. Run 'fisca --help' for usage.` };
    }
    positionals.push(arg);
  }

  return { help: false, positionals, ...(inputFile !== undefined ? { inputFile } : {}), showPrompts };
}

async function executeAst(
  source: string,
  filename: string,
  inputFile: string | undefined,
  showPrompts: boolean,
  stdout: (text: string) => void,
): Promise<void> {
  const ast = compile(source, filename);
  if (inputFile !== undefined) {
    const lines = readLinesFromText(readFileSync(inputFile, "utf8"));
    await interpret(ast, { filename, io: makeQueueIO(lines, stdout, showPrompts) });
    return;
  }
  if (!processStdin.isTTY) {
    await interpret(ast, { filename, io: makeLazyPipedIO(stdout, showPrompts) });
    return;
  }
  const interactive = makeInteractiveIO(stdout);
  try {
    await interpret(ast, { filename, io: interactive.io });
  } finally {
    interactive.close();
  }
}

export async function runCli(
  argv: readonly string[],
  streams: CliStreams = {
    stdout: (text) => processStdout.write(text),
    stderr: (text) => process.stderr.write(text),
  },
): Promise<number> {
  const [command, ...rest] = argv;

  if (!command || command === "--help" || command === "-h" || command === "help") {
    streams.stdout(HELP_TEXT);
    return 0;
  }

  if (command === "--version" || command === "-v" || command === "version") {
    streams.stdout(`fisca ${VERSION}\n`);
    return 0;
  }

  if (command !== "run" && command !== "check" && command !== "ast" && command !== "tokens" && command !== "eval") {
    streams.stderr(`Error: Unknown command '${command}'. Run 'fisca --help' for usage.\n`);
    return 1;
  }

  const allowIO = command === "run" || command === "eval";
  const parsed = parseCommandArgs(rest, allowIO, command);
  if ("error" in parsed) {
    streams.stderr(`Error: ${parsed.error}\n`);
    return 1;
  }
  if (parsed.help) {
    streams.stdout(HELP_TEXT);
    return 0;
  }

  let source = "";
  let filename = "<eval>";

  try {
    if (command === "eval") {
      if (parsed.positionals.length === 0) {
        streams.stderr("Error: 'fisca eval' requires inline Fisca code.\n");
        return 1;
      }
      source = parsed.positionals.join(" ");
      await executeAst(source, filename, parsed.inputFile, parsed.showPrompts, streams.stdout);
      return 0;
    }

    if (parsed.positionals.length === 0) {
      streams.stderr(`Error: 'fisca ${command}' requires a .fsc file path.\n`);
      return 1;
    }
    if (parsed.positionals.length > 1) {
      streams.stderr(`Error: Unexpected extra argument '${parsed.positionals[1]}'.\n`);
      return 1;
    }

    filename = parsed.positionals[0]!;
    source = readFileSync(filename, "utf8");

    if (command === "tokens") {
      const tokens = tokenize(source, filename);
      streams.stdout(`${JSON.stringify(tokens, null, 2)}\n`);
      return 0;
    }

    if (command === "run") {
      await executeAst(source, filename, parsed.inputFile, parsed.showPrompts, streams.stdout);
      return 0;
    }

    const ast = compile(source, filename);
    if (command === "check") {
      streams.stdout(`OK: ${filename} (folio ${ast.name})\n`);
      return 0;
    }
    streams.stdout(`${JSON.stringify(ast, null, 2)}\n`);
    return 0;
  } catch (err) {
    if (err instanceof FiscaError) {
      streams.stderr(`${err.format(source, filename)}\n`);
      return 1;
    }
    const message = err instanceof Error ? err.message : String(err);
    streams.stderr(`Error: ${message}\n`);
    return 1;
  }
}

function isDirectExecution(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    const resolvedEntry = pathToFileURL(realpathSync(resolve(entry))).href;
    const resolvedSelf = pathToFileURL(realpathSync(fileURLToPath(import.meta.url))).href;
    if (process.platform === "win32") {
      return resolvedEntry.toLowerCase() === resolvedSelf.toLowerCase();
    }
    return resolvedEntry === resolvedSelf;
  } catch {
    return false;
  }
}

if (isDirectExecution()) {
  runCli(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (err) => {
      process.stderr.write(`Fatal error: ${err instanceof Error ? err.message : String(err)}\n`);
      process.exitCode = 1;
    },
  );
}
