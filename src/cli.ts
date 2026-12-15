#!/usr/bin/env node
import { readFileSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin as processStdin, stdout as processStdout } from "node:process";
import { pathToFileURL } from "node:url";
import { compile, FiscaError, interpret, tokenize, VERSION, type IOHandler } from "./index.js";

const HELP_TEXT = `Fisca v${VERSION} - Deterministic base-10 programming language for financial rules

Usage:
  fisca run <file.fsc> [--input <file>] [--prompts]   Execute a Fisca folio
  fisca check <file.fsc>                              Lex, parse, and typecheck without running
  fisca ast <file.fsc>                                Print validated AST as JSON
  fisca tokens <file.fsc>                             Print token stream as JSON
  fisca eval <code>                                   Execute inline Fisca source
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
      if (showPrompts && prompt !== undefined) {
        stdout(prompt);
      }
      if (index >= lines.length) {
        return null;
      }
      const next = lines[index] ?? null;
      index += 1;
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
      if (showPrompts && prompt !== undefined) {
        stdout(prompt);
      }
      if (lines === null) {
        try {
          lines = readLinesFromText(readFileSync(0, "utf8"));
        } catch {
          lines = [];
        }
      }
      if (index >= lines.length) {
        return null;
      }
      const next = lines[index] ?? null;
      index += 1;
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

  let source = "";
  let filename = "<eval>";

  try {
    if (command === "eval") {
      if (rest.length === 0) {
        streams.stderr("Error: 'fisca eval' requires inline Fisca code.\n");
        return 1;
      }
      source = rest.join(" ");
      filename = "<eval>";
      const ast = compile(source, filename);
      const io = processStdin.isTTY ? makeQueueIO([], streams.stdout, false) : makeLazyPipedIO(streams.stdout, false);
      await interpret(ast, { filename, io });
      return 0;
    }

    if (command !== "run" && command !== "check" && command !== "ast" && command !== "tokens") {
      streams.stderr(`Error: Unknown command '${command}'. Run 'fisca --help' for usage.\n`);
      return 1;
    }

    const filePath = rest[0];
    if (!filePath) {
      streams.stderr(`Error: 'fisca ${command}' requires a .fsc file path.\n`);
      return 1;
    }

    let inputFile: string | undefined;
    let showPrompts = false;
    for (let i = 1; i < rest.length; i += 1) {
      const arg = rest[i];
      if (arg === "--input" || arg === "-i") {
        const next = rest[i + 1];
        if (!next) {
          streams.stderr(`Error: '${arg}' requires a file path.\n`);
          return 1;
        }
        inputFile = next;
        i += 1;
      } else if (arg === "--prompts") {
        showPrompts = true;
      } else {
        streams.stderr(`Error: Unknown option '${arg}'. Run 'fisca --help' for usage.\n`);
        return 1;
      }
    }

    filename = filePath;
    source = readFileSync(filePath, "utf8");

    if (command === "tokens") {
      const tokens = tokenize(source, filename);
      streams.stdout(`${JSON.stringify(tokens, null, 2)}\n`);
      return 0;
    }

    const ast = compile(source, filename);

    if (command === "check") {
      streams.stdout(`OK: ${filename} (folio ${ast.name})\n`);
      return 0;
    }

    if (command === "ast") {
      streams.stdout(`${JSON.stringify(ast, null, 2)}\n`);
      return 0;
    }

    // command === "run"
    if (inputFile !== undefined) {
      const lines = readLinesFromText(readFileSync(inputFile, "utf8"));
      await interpret(ast, { filename, io: makeQueueIO(lines, streams.stdout, showPrompts) });
      return 0;
    }

    if (!processStdin.isTTY) {
      await interpret(ast, { filename, io: makeLazyPipedIO(streams.stdout, showPrompts) });
      return 0;
    }

    const interactive = makeInteractiveIO(streams.stdout);
    try {
      await interpret(ast, { filename, io: interactive.io });
    } finally {
      interactive.close();
    }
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
    const resolved = pathToFileURL(realpathSync(resolve(entry))).href;
    if (process.platform === "win32") {
      return resolved.toLowerCase() === import.meta.url.toLowerCase();
    }
    return resolved === import.meta.url;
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
