import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { runWithInputs } from "../src/index.js";
import { renderDocx, renderMarkdown } from "./doc-blocks.js";
import { buildPart1 } from "./doc-content-part1.js";
import { buildPart2 } from "./doc-content-part2.js";

const ROOT = resolve(import.meta.dirname, "..");

function makeEbnfSlicer(ebnfText: string): (sectionNum: number) => string {
  const normalized = ebnfText.replace(/\r\n/g, "\n");
  return (sectionNum: number): string => {
    const startMarker = `(* ${sectionNum}. `;
    const startIdx = normalized.indexOf(startMarker);
    if (startIdx < 0) {
      throw new Error(`Could not find EBNF section ${sectionNum}`);
    }
    const afterHeader = normalized.indexOf("\n", startIdx);
    const bodyStart = afterHeader < 0 ? startIdx : afterHeader + 1;
    const nextMarker = `(* ${sectionNum + 1}. `;
    const nextIdx = normalized.indexOf(nextMarker, bodyStart);
    const slice = nextIdx < 0 ? normalized.slice(bodyStart) : normalized.slice(bodyStart, nextIdx);
    return slice.trim();
  };
}

async function main(): Promise<void> {
  const ebnfText = readFileSync(resolve(ROOT, "spec/fisca.ebnf"), "utf8");
  const sliceSection = makeEbnfSlicer(ebnfText);
  const loanSource = readFileSync(resolve(ROOT, "examples/loan_payoff.fsc"), "utf8").replace(/\r\n/g, "\n").trimEnd();

  const loadRun = async (name: string): Promise<{ input: string; output: string }> => {
    const input = readFileSync(resolve(ROOT, `tests/fixtures/${name}.in`), "utf8").replace(/\r\n/g, "\n").trimEnd();
    const res = await runWithInputs(loanSource, input.split("\n"), "examples/loan_payoff.fsc");
    return { input, output: res.stdout.trimEnd() };
  };

  const approved = await loadRun("loan_payoff_approved");
  const capped = await loadRun("loan_payoff_capped");
  const declined = await loadRun("loan_payoff_declined");

  const blocks = [
    ...buildPart1(sliceSection),
    ...buildPart2(sliceSection, {
      loanSource,
      approvedIn: approved.input,
      approvedOut: approved.output,
      cappedIn: capped.input,
      cappedOut: capped.output,
      declinedIn: declined.input,
      declinedOut: declined.output,
    }),
  ];

  const outDir = resolve(ROOT, "docs/academic");
  mkdirSync(outDir, { recursive: true });

  const md = renderMarkdown(blocks);
  const mdPath = resolve(outDir, "CS26111_Fisca_Documentation.md");
  writeFileSync(mdPath, md, "utf8");
  console.log(`[ok] Wrote ${mdPath} (${md.length} chars)`);

  const docxBuf = await renderDocx(blocks);
  const docxPath = resolve(outDir, "CS26111_Fisca_Documentation.docx");
  writeFileSync(docxPath, docxBuf);
  console.log(`[ok] Wrote ${docxPath} (${docxBuf.byteLength} bytes)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
