import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  Header,
  HeadingLevel,
  LevelFormat,
  LineRuleType,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Tab,
  TabStopType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
  type FileChild,
  type ILevelsOptions,
} from "docx";

export const COLORS = {
  ink: "111827",
  muted: "4B5563",
  headerBg: "1F2937",
  gold: "A16207",
  codeBg: "F6F7F9",
  zebra: "F9FAFB",
  border: "D1D5DB",
  white: "FFFFFF",
  calloutBg: "FFFBEB",
} as const;

export const USABLE_WIDTH = 9360; // US Letter (8.5 in) minus 1 in left & right margins

const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: COLORS.white } as const;
const NO_TABLE_BORDERS = {
  top: NO_BORDER,
  bottom: NO_BORDER,
  left: NO_BORDER,
  right: NO_BORDER,
  insideHorizontal: NO_BORDER,
  insideVertical: NO_BORDER,
} as const;

export type DocBlock =
  | { kind: "h1"; text: string; pageBreak?: boolean }
  | { kind: "h2"; text: string }
  | { kind: "h3"; text: string }
  | { kind: "p"; text: string; align?: "left" | "justify" | "center"; keepNext?: boolean; spaceAfter?: number }
  | { kind: "bullets"; items: readonly string[] }
  | { kind: "numbered"; items: readonly string[] }
  | { kind: "code"; lang: string; title?: string; code: string; allowSplit?: boolean }
  | {
      kind: "table";
      headers: readonly string[];
      rows: readonly (readonly string[])[];
      widths?: readonly number[];
      caption?: string;
      fontSizePt?: number;
      alignments?: readonly ("left" | "center" | "right")[];
      allowBreak?: boolean;
    }
  | { kind: "callout"; title: string; text: string }
  | { kind: "ref"; text: string }
  | { kind: "pageBreak" };

export interface InlineRunOptions {
  size?: number;
  color?: string;
  font?: string;
  bold?: boolean;
  italics?: boolean;
  codeColor?: string;
  codeBg?: string | null;
}

function findClosingDelimiter(text: string, from: number, delim: "**" | "*"): number {
  let i = from;
  while (i < text.length) {
    if (text[i] === "`") {
      const endTick = text.indexOf("`", i + 1);
      if (endTick === -1) return -1;
      i = endTick + 1;
      continue;
    }
    if (delim === "**") {
      if (text.startsWith("**", i) && i > from) return i;
    } else if (text[i] === "*" && !text.startsWith("**", i) && text[i - 1] !== "*" && i > from) {
      return i;
    }
    i += 1;
  }
  return -1;
}

function scanUrl(text: string, start: number): number {
  let end = start;
  let openParens = 0;
  while (end < text.length && !/\s/.test(text[end]!)) {
    const ch = text[end]!;
    if (ch === "(") openParens += 1;
    else if (ch === ")") {
      if (openParens === 0) break;
      openParens -= 1;
    }
    end += 1;
  }
  while (end > start && ".,;:]".includes(text[end - 1]!)) {
    end -= 1;
  }
  return end;
}

/**
 * Recursive inline markup parser supporting `code`, **bold**, *italic*, and URLs.
 * Skips over backtick spans when matching emphasis delimiters, so **`a * b`** and
 * **bold with *italic* inside** render cleanly without stray asterisks or backticks.
 */
export function parseInlineRuns(text: string, baseOpts: InlineRunOptions = {}): (TextRun | ExternalHyperlink)[] {
  const font = baseOpts.font ?? "Century Gothic";
  const size = baseOpts.size ?? 22;
  const color = baseOpts.color ?? COLORS.ink;
  const codeColor = baseOpts.codeColor ?? "0F172A";
  const codeBg = baseOpts.codeBg === undefined ? "EEF2F6" : baseOpts.codeBg;
  const runs: (TextRun | ExternalHyperlink)[] = [];
  let buf = "";

  const flush = (): void => {
    if (buf.length > 0) {
      runs.push(new TextRun({ text: buf, font, size, color, bold: baseOpts.bold, italics: baseOpts.italics }));
      buf = "";
    }
  };

  let i = 0;
  while (i < text.length) {
    // 1. Inline code span
    if (text[i] === "`") {
      const end = text.indexOf("`", i + 1);
      if (end > i + 1) {
        flush();
        runs.push(
          new TextRun({
            text: text.slice(i + 1, end),
            font: "Consolas",
            size: Math.max(16, size - 2),
            color: codeColor,
            bold: baseOpts.bold,
            italics: baseOpts.italics,
            ...(codeBg ? { shading: { fill: codeBg, type: ShadingType.CLEAR } } : {}),
          }),
        );
        i = end + 1;
        continue;
      }
    }

    // 2. Bold span (**...**)
    if (text.startsWith("**", i)) {
      const end = findClosingDelimiter(text, i + 2, "**");
      if (end !== -1) {
        flush();
        runs.push(...parseInlineRuns(text.slice(i + 2, end), { ...baseOpts, bold: true }));
        i = end + 2;
        continue;
      }
    }

    // 3. Italic span (*...*)
    if (text[i] === "*" && !text.startsWith("**", i)) {
      const end = findClosingDelimiter(text, i + 1, "*");
      if (end !== -1) {
        flush();
        runs.push(...parseInlineRuns(text.slice(i + 1, end), { ...baseOpts, italics: true }));
        i = end + 1;
        continue;
      }
    }

    // 3b. Inline superscript (<sup>...</sup>) using native Century Gothic superscript
    if (text.startsWith("<sup>", i)) {
      const end = text.indexOf("</sup>", i + 5);
      if (end > i + 5) {
        flush();
        runs.push(
          new TextRun({
            text: text.slice(i + 5, end),
            font,
            size,
            color,
            bold: baseOpts.bold,
            italics: baseOpts.italics,
            superScript: true,
          }),
        );
        i = end + 6;
        continue;
      }
    }

    // 4. Bare http(s) URL (insert ZWSP after '/' in display text for clean APA 7th line breaks)
    if (text.startsWith("https://", i) || text.startsWith("http://", i)) {
      const end = scanUrl(text, i);
      if (end > i + 8) {
        flush();
        const url = text.slice(i, end);
        const display = url.replace("://", "::__").replace(/\//g, "/\u200B").replace("::__", "://");
        runs.push(
          new ExternalHyperlink({
            link: url,
            children: [
              new TextRun({
                text: display,
                font,
                size,
                color: "1D4ED8",
                bold: baseOpts.bold,
                italics: baseOpts.italics,
                underline: {},
              }),
            ],
          }),
        );
        i = end;
        continue;
      }
    }

    buf += text[i]!;
    i += 1;
  }

  flush();
  return runs.length > 0 ? runs : [new TextRun({ text: "", font, size, color })];
}

function spacer(twips = 80): Paragraph {
  return new Paragraph({
    spacing: { before: 0, after: 0, line: twips, lineRule: LineRuleType.EXACT },
    children: [new TextRun({ text: "", font: "Century Gothic", size: 2 })],
  });
}

function makeCodeBox(code: string, title?: string, allowSplit = false): FileChild[] {
  const out: FileChild[] = [];
  if (title) {
    out.push(
      new Paragraph({
        keepNext: true,
        spacing: { before: 110, after: 40, line: 276, lineRule: LineRuleType.AUTO },
        children: parseInlineRuns(title, { font: "Century Gothic", size: 19, bold: true, color: COLORS.muted, codeColor: COLORS.headerBg }),
      }),
    );
  }
  const lines = code.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n");
  const borderThin = { style: BorderStyle.SINGLE, size: 4, color: COLORS.border };
  const borderAccent = { style: BorderStyle.SINGLE, size: 18, color: COLORS.gold };
  const bodyParagraphs = lines.map(
    (line) =>
      new Paragraph({
        spacing: { before: 0, after: 0, line: 260, lineRule: LineRuleType.AUTO },
        children: [
          new TextRun({
            text: line.length === 0 ? " " : line,
            font: "Consolas",
            size: 17, // 8.5 pt fits ~96 chars cleanly within 9060 DXA
            color: "0F172A",
          }),
        ],
      }),
  );

  out.push(
    new Table({
      layout: TableLayoutType.FIXED,
      borders: NO_TABLE_BORDERS,
      columnWidths: [USABLE_WIDTH],
      width: { size: USABLE_WIDTH, type: WidthType.DXA },
      margins: { top: 85, bottom: 85, left: 160, right: 140 },
      rows: [
        new TableRow({
          cantSplit: !allowSplit && lines.length <= 28,
          children: [
            new TableCell({
              width: { size: USABLE_WIDTH, type: WidthType.DXA },
              borders: { top: borderThin, bottom: borderThin, right: borderThin, left: borderAccent },
              shading: { fill: COLORS.codeBg, type: ShadingType.CLEAR },
              children: bodyParagraphs,
            }),
          ],
        }),
      ],
    }),
  );
  out.push(spacer(85));
  return out;
}

function makeCallout(title: string, text: string): FileChild[] {
  const borderThin = { style: BorderStyle.SINGLE, size: 4, color: "FDE68A" };
  const borderAccent = { style: BorderStyle.SINGLE, size: 18, color: COLORS.gold };
  return [
    new Table({
      layout: TableLayoutType.FIXED,
      borders: NO_TABLE_BORDERS,
      columnWidths: [USABLE_WIDTH],
      width: { size: USABLE_WIDTH, type: WidthType.DXA },
      margins: { top: 100, bottom: 100, left: 180, right: 160 },
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: USABLE_WIDTH, type: WidthType.DXA },
              borders: { top: borderThin, bottom: borderThin, right: borderThin, left: borderAccent },
              shading: { fill: COLORS.calloutBg, type: ShadingType.CLEAR },
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 40, line: 320, lineRule: LineRuleType.AUTO },
                  children: parseInlineRuns(title, { font: "Century Gothic", size: 22, bold: true, color: COLORS.gold, codeColor: COLORS.headerBg }),
                }),
                new Paragraph({
                  spacing: { before: 0, after: 0, line: 360, lineRule: LineRuleType.AUTO },
                  children: parseInlineRuns(text, { size: 22, color: COLORS.ink }),
                }),
              ],
            }),
          ],
        }),
      ],
    }),
    spacer(85),
  ];
}

function toAlignment(a?: "left" | "center" | "right"): (typeof AlignmentType)[keyof typeof AlignmentType] {
  if (a === "center") return AlignmentType.CENTER;
  if (a === "right") return AlignmentType.RIGHT;
  return AlignmentType.LEFT;
}

function makeTable(
  headers: readonly string[],
  rows: readonly (readonly string[])[],
  widths?: readonly number[],
  caption?: string,
  fontSizePt = 10,
  alignments?: readonly ("left" | "center" | "right")[],
  allowBreak = false,
): FileChild[] {
  const out: FileChild[] = [];
  if (caption) {
    out.push(
      new Paragraph({
        keepNext: true,
        spacing: { before: 110, after: 45, line: 280, lineRule: LineRuleType.AUTO },
        children: parseInlineRuns(caption, { font: "Century Gothic", size: 19, bold: true, italics: true, color: COLORS.muted, codeColor: COLORS.headerBg }),
      }),
    );
  }
  const colCount = headers.length;
  const colWidths =
    widths && widths.length === colCount
      ? [...widths]
      : Array.from({ length: colCount }, (_, i) =>
          i === colCount - 1 ? USABLE_WIDTH - Math.floor(USABLE_WIDTH / colCount) * (colCount - 1) : Math.floor(USABLE_WIDTH / colCount),
        );
  const border = { style: BorderStyle.SINGLE, size: 4, color: COLORS.border };
  const headerBorder = { style: BorderStyle.SINGLE, size: 6, color: COLORS.headerBg };
  const cellSize = Math.round(fontSizePt * 2);

  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: headers.map(
      (h, idx) =>
        new TableCell({
          width: { size: colWidths[idx]!, type: WidthType.DXA },
          borders: { top: headerBorder, bottom: { style: BorderStyle.SINGLE, size: 12, color: COLORS.gold }, left: headerBorder, right: headerBorder },
          shading: { fill: COLORS.headerBg, type: ShadingType.CLEAR },
          verticalAlign: VerticalAlign.CENTER,
          children: [
            new Paragraph({
              alignment: toAlignment(alignments?.[idx]),
              keepNext: true,
              spacing: { before: 0, after: 0, line: 260, lineRule: LineRuleType.AUTO },
              children: parseInlineRuns(h, { font: "Century Gothic", size: cellSize, bold: true, color: COLORS.white, codeColor: COLORS.white, codeBg: "374151" }),
            }),
          ],
        }),
    ),
  });

  const keepWhole = !allowBreak && rows.length <= 9;
  const bodyRows = rows.map((row, rIdx) => {
    const shouldKeepNext = keepWhole ? rIdx < rows.length - 1 : rIdx === 0 || rIdx === rows.length - 2;
    return new TableRow({
      cantSplit: true,
      children: row.map(
        (cell, cIdx) =>
          new TableCell({
            width: { size: colWidths[cIdx]!, type: WidthType.DXA },
            borders: { top: border, bottom: border, left: border, right: border },
            shading: rIdx % 2 === 1 ? { fill: COLORS.zebra, type: ShadingType.CLEAR } : undefined,
            verticalAlign: VerticalAlign.TOP,
            children: [
              new Paragraph({
                alignment: toAlignment(alignments?.[cIdx]),
                keepNext: shouldKeepNext,
                spacing: { before: 0, after: 0, line: 280, lineRule: LineRuleType.AUTO },
                children: parseInlineRuns(cell, { size: cellSize }),
              }),
            ],
          }),
      ),
    });
  });

  out.push(
    new Table({
      layout: TableLayoutType.FIXED,
      borders: NO_TABLE_BORDERS,
      columnWidths: colWidths,
      width: { size: USABLE_WIDTH, type: WidthType.DXA },
      margins: { top: 65, bottom: 65, left: 100, right: 100 },
      rows: [headerRow, ...bodyRows],
    }),
  );
  out.push(spacer(85));
  return out;
}

function makeCoverPage(): FileChild[] {
  const goldRule = { style: BorderStyle.SINGLE, size: 18, color: COLORS.gold };
  const thinRule = { style: BorderStyle.SINGLE, size: 6, color: COLORS.border };
  const sideRule = { style: BorderStyle.SINGLE, size: 6, color: COLORS.gold };
  const LABEL_W = 4000;

  const metaRow = (label: string, value: string, highlight = false): TableRow =>
    new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          width: { size: LABEL_W, type: WidthType.DXA },
          borders: { top: thinRule, bottom: thinRule, left: NO_BORDER, right: NO_BORDER },
          shading: { fill: COLORS.zebra, type: ShadingType.CLEAR },
          children: [
            new Paragraph({
              spacing: { before: 0, after: 0, line: 320, lineRule: LineRuleType.AUTO },
              children: [new TextRun({ text: label, font: "Century Gothic", size: 22, bold: true, color: COLORS.headerBg })],
            }),
          ],
        }),
        new TableCell({
          width: { size: USABLE_WIDTH - LABEL_W, type: WidthType.DXA },
          borders: { top: thinRule, bottom: thinRule, left: NO_BORDER, right: NO_BORDER },
          children: [
            new Paragraph({
              spacing: { before: 0, after: 0, line: 320, lineRule: LineRuleType.AUTO },
              children: parseInlineRuns(value, { size: 22, bold: highlight, color: highlight ? COLORS.gold : COLORS.ink }),
            }),
          ],
        }),
      ],
    });

  return [
    // Institutional Banner (4-sided gold border; add official UST/CICS logos locally if desired)
    new Table({
      layout: TableLayoutType.FIXED,
      borders: NO_TABLE_BORDERS,
      columnWidths: [USABLE_WIDTH],
      width: { size: USABLE_WIDTH, type: WidthType.DXA },
      margins: { top: 140, bottom: 140, left: 180, right: 180 },
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: USABLE_WIDTH, type: WidthType.DXA },
              borders: { top: goldRule, bottom: goldRule, left: sideRule, right: sideRule },
              shading: { fill: COLORS.zebra, type: ShadingType.CLEAR },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 20, after: 30, line: 260, lineRule: LineRuleType.AUTO },
                  children: [new TextRun({ text: "UNIVERSITY OF SANTO TOMAS", font: "Century Gothic", size: 28, bold: true, color: COLORS.headerBg })],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 20, line: 260, lineRule: LineRuleType.AUTO },
                  children: [new TextRun({ text: "COLLEGE OF INFORMATION AND COMPUTING SCIENCES", font: "Century Gothic", size: 22, bold: true, color: COLORS.gold })],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 0, after: 20, line: 260, lineRule: LineRuleType.AUTO },
                  children: [new TextRun({ text: "PROGRAMMING LANGUAGES", font: "Century Gothic", size: 20, bold: true, color: COLORS.muted })],
                }),
              ],
            }),
          ],
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 560, after: 70, line: 280, lineRule: LineRuleType.AUTO },
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: "CS 26111 \u2013 PROGRAMMING LANGUAGES", font: "Century Gothic", size: 24, bold: true, color: COLORS.headerBg })],
    }),
    new Paragraph({
      spacing: { before: 0, after: 40, line: 280, lineRule: LineRuleType.AUTO },
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: "FINAL PROJECT DOCUMENTATION", font: "Century Gothic", size: 21, bold: true, color: COLORS.muted })],
    }),
    new Paragraph({
      spacing: { before: 0, after: 420, line: 280, lineRule: LineRuleType.AUTO },
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: "DESIGN YOUR OWN PROGRAMMING LANGUAGE", font: "Century Gothic", size: 20, color: COLORS.muted })],
    }),

    // Language Title Block
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 80, after: 80, line: 240, lineRule: LineRuleType.AUTO },
      children: [new TextRun({ text: "FISCA", font: "Century Gothic", size: 72, bold: true, color: COLORS.headerBg })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 60, line: 300, lineRule: LineRuleType.AUTO },
      children: [
        new TextRun({
          text: "A Deterministic, Statically Typed, Base-10 Programming Language for Financial Calculations and Auditable Business Rules",
          font: "Century Gothic",
          size: 22,
          italics: true,
          color: COLORS.gold,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 40, after: 420, line: 260, lineRule: LineRuleType.AUTO },
      children: [new TextRun({ text: "Language Specification and Documentation  |  Version 0.1.0  |  Extension: .fsc", font: "Century Gothic", size: 19, color: COLORS.muted })],
    }),

    // Template COVER PAGE label
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 0, after: 140, line: 260, lineRule: LineRuleType.AUTO },
      children: [new TextRun({ text: "COVER PAGE", font: "Century Gothic", size: 22, bold: true, color: COLORS.headerBg })],
    }),

    // Template Metadata Table
    new Table({
      layout: TableLayoutType.FIXED,
      borders: NO_TABLE_BORDERS,
      columnWidths: [LABEL_W, USABLE_WIDTH - LABEL_W],
      width: { size: USABLE_WIDTH, type: WidthType.DXA },
      margins: { top: 85, bottom: 85, left: 130, right: 130 },
      rows: [
        metaRow("Proposed Programming Language:", "Fisca (.fsc, v0.1.0)", true),
        metaRow("Course/Subject:", "CS 26111 \u2013 Programming Languages"),
        metaRow("Course and Section:", "[Course/Section]"),
        metaRow("Group Number:", "[Group Number]"),
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: LABEL_W, type: WidthType.DXA },
              borders: { top: thinRule, bottom: thinRule, left: NO_BORDER, right: NO_BORDER },
              shading: { fill: COLORS.zebra, type: ShadingType.CLEAR },
              verticalAlign: VerticalAlign.TOP,
              children: [
                new Paragraph({
                  spacing: { before: 0, after: 0, line: 320, lineRule: LineRuleType.AUTO },
                  children: [new TextRun({ text: "Group Members:", font: "Century Gothic", size: 22, bold: true, color: COLORS.headerBg })],
                }),
              ],
            }),
            new TableCell({
              width: { size: USABLE_WIDTH - LABEL_W, type: WidthType.DXA },
              borders: { top: thinRule, bottom: thinRule, left: NO_BORDER, right: NO_BORDER },
              children: [1, 2, 3, 4].map(
                (n) =>
                  new Paragraph({
                    spacing: { before: 0, after: n === 4 ? 0 : 40, line: 320, lineRule: LineRuleType.AUTO },
                    children: [new TextRun({ text: `${n}. [Complete Name]`, font: "Century Gothic", size: 22, color: COLORS.ink })],
                  }),
              ),
            }),
          ],
        }),
        metaRow("Instructor:", "[Instructor's Name]"),
        metaRow("Submission Date:", "December 16, 2026"),
        metaRow("Open-Source Repository:", "https://github.com/r-bug-r/fisca (MIT License)"),
      ],
    }),
  ];
}

export async function renderDocx(blocks: readonly DocBlock[]): Promise<Buffer> {
  const numberingConfigs: { reference: string; levels: ILevelsOptions[] }[] = [
    {
      reference: "bullet-list",
      levels: [
        {
          level: 0,
          format: LevelFormat.BULLET,
          text: "\u2022",
          alignment: AlignmentType.LEFT,
          style: {
            run: { font: "Century Gothic", size: 22 },
            paragraph: { indent: { left: 540, hanging: 270 } },
          },
        },
      ],
    },
  ];

  let numberedIdx = 0;
  const children: FileChild[] = [...makeCoverPage()];

  for (const block of blocks) {
    switch (block.kind) {
      case "pageBreak":
        children.push(new Paragraph({ children: [new PageBreak()] }));
        break;
      case "h1":
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            pageBreakBefore: block.pageBreak,
            keepNext: true,
            border: { bottom: { style: BorderStyle.SINGLE, size: 10, color: COLORS.gold, space: 4 } },
            spacing: { before: block.pageBreak ? 0 : 280, after: 120, line: 300, lineRule: LineRuleType.AUTO },
            children: parseInlineRuns(block.text, { font: "Century Gothic", size: 26, bold: true, color: COLORS.headerBg, codeColor: COLORS.headerBg }),
          }),
        );
        break;
      case "h2":
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            keepNext: true,
            spacing: { before: 200, after: 80, line: 300, lineRule: LineRuleType.AUTO },
            children: parseInlineRuns(block.text, { font: "Century Gothic", size: 23, bold: true, color: COLORS.gold, codeColor: COLORS.headerBg }),
          }),
        );
        break;
      case "h3":
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_3,
            keepNext: true,
            spacing: { before: 150, after: 55, line: 300, lineRule: LineRuleType.AUTO },
            children: parseInlineRuns(block.text, { font: "Century Gothic", size: 22, bold: true, color: COLORS.headerBg, codeColor: COLORS.headerBg }),
          }),
        );
        break;
      case "p": {
        const trimmed = block.text.trim();
        const isShortLabel = trimmed.length <= 75 && /:\*{0,2}$/.test(trimmed) && trimmed.startsWith("**");
        children.push(
          new Paragraph({
            alignment:
              block.align === "center"
                ? AlignmentType.CENTER
                : block.align === "left"
                  ? AlignmentType.LEFT
                  : AlignmentType.JUSTIFIED,
            keepNext: block.keepNext || isShortLabel,
            spacing: { before: isShortLabel ? 60 : 0, after: isShortLabel ? 40 : (block.spaceAfter ?? 100), line: 360, lineRule: LineRuleType.AUTO },
            children: parseInlineRuns(block.text, { size: 22 }),
          }),
        );
        break;
      }
      case "bullets":
        for (let i = 0; i < block.items.length; i += 1) {
          children.push(
            new Paragraph({
              numbering: { reference: "bullet-list", level: 0 },
              alignment: AlignmentType.LEFT,
              spacing: { before: 0, after: i === block.items.length - 1 ? 100 : 45, line: 360, lineRule: LineRuleType.AUTO },
              children: parseInlineRuns(block.items[i]!, { size: 22 }),
            }),
          );
        }
        break;
      case "numbered": {
        numberedIdx += 1;
        const ref = `num-list-${numberedIdx}`;
        numberingConfigs.push({
          reference: ref,
          levels: [
            {
              level: 0,
              format: LevelFormat.DECIMAL,
              text: "%1.",
              alignment: AlignmentType.LEFT,
              style: {
                run: { font: "Century Gothic", size: 22 },
                paragraph: { indent: { left: 540, hanging: 270 } },
              },
            },
          ],
        });
        for (let i = 0; i < block.items.length; i += 1) {
          children.push(
            new Paragraph({
              numbering: { reference: ref, level: 0 },
              alignment: AlignmentType.LEFT,
              spacing: { before: 0, after: i === block.items.length - 1 ? 100 : 45, line: 360, lineRule: LineRuleType.AUTO },
              children: parseInlineRuns(block.items[i]!, { size: 22 }),
            }),
          );
        }
        break;
      }
      case "code":
        children.push(...makeCodeBox(block.code, block.title, block.allowSplit));
        break;
      case "table":
        children.push(...makeTable(block.headers, block.rows, block.widths, block.caption, block.fontSizePt, block.alignments, block.allowBreak));
        break;
      case "callout":
        children.push(...makeCallout(block.title, block.text));
        break;
      case "ref":
        children.push(
          new Paragraph({
            alignment: AlignmentType.LEFT,
            indent: { left: 720, hanging: 720 }, // 0.5 in APA 7th hanging indent
            spacing: { before: 0, after: 100, line: 360, lineRule: LineRuleType.AUTO },
            children: parseInlineRuns(block.text, { size: 22 }),
          }),
        );
        break;
    }
  }

  const doc = new Document({
    creator: "Fisca Project Team",
    lastModifiedBy: "Fisca Project Team",
    title: "Fisca (v0.1.0) - CS 26111 Final Project Documentation",
    description: "Design Your Own Programming Language: Fisca Language Specification",
    features: { updateFields: true },
    numbering: { config: numberingConfigs },
    styles: {
      default: {
        document: {
          run: { font: "Century Gothic", size: 22, color: COLORS.ink },
          paragraph: { spacing: { line: 360, lineRule: LineRuleType.AUTO } },
        },
      },
      paragraphStyles: [
        {
          id: "Heading1",
          name: "Heading 1",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { font: "Century Gothic", size: 26, bold: true, color: COLORS.headerBg },
          paragraph: { outlineLevel: 0, keepNext: true, spacing: { before: 280, after: 120, line: 300, lineRule: LineRuleType.AUTO } },
        },
        {
          id: "Heading2",
          name: "Heading 2",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { font: "Century Gothic", size: 23, bold: true, color: COLORS.gold },
          paragraph: { outlineLevel: 1, keepNext: true, spacing: { before: 200, after: 80, line: 300, lineRule: LineRuleType.AUTO } },
        },
        {
          id: "Heading3",
          name: "Heading 3",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { font: "Century Gothic", size: 22, bold: true, color: COLORS.headerBg },
          paragraph: { outlineLevel: 2, keepNext: true, spacing: { before: 150, after: 55, line: 300, lineRule: LineRuleType.AUTO } },
        },
      ],
    },
    sections: [
      {
        properties: {
          titlePage: true,
          page: {
            size: { width: 12240, height: 15840 }, // US Letter
            margin: { top: 1440, right: 1440, bottom: 1440, left: 1440, header: 720, footer: 720 },
          },
        },
        headers: {
          first: new Header({ children: [new Paragraph({ children: [] })] }),
          default: new Header({
            children: [
              new Paragraph({
                border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: COLORS.border, space: 4 } },
                tabStops: [{ type: TabStopType.RIGHT, position: USABLE_WIDTH }],
                spacing: { before: 0, after: 60, line: 240, lineRule: LineRuleType.AUTO },
                children: [
                  new TextRun({ text: "CS 26111 \u2013 Programming Languages", font: "Century Gothic", size: 17, color: COLORS.muted }),
                  new TextRun({ children: [new Tab(), "Fisca Language Specification (v0.1.0)"], font: "Century Gothic", size: 17, italics: true, color: COLORS.muted }),
                ],
              }),
            ],
          }),
        },
        footers: {
          first: new Footer({ children: [new Paragraph({ children: [] })] }),
          default: new Footer({
            children: [
              new Paragraph({
                border: { top: { style: BorderStyle.SINGLE, size: 4, color: COLORS.border, space: 4 } },
                tabStops: [{ type: TabStopType.RIGHT, position: USABLE_WIDTH }],
                spacing: { before: 60, after: 0, line: 240, lineRule: LineRuleType.AUTO },
                children: [
                  new TextRun({ text: "University of Santo Tomas  |  CICS", font: "Century Gothic", size: 17, color: COLORS.muted }),
                  new TextRun({ children: [new Tab(), "Page "], font: "Century Gothic", size: 17, color: COLORS.muted }),
                  new TextRun({ children: [PageNumber.CURRENT], font: "Century Gothic", size: 17, color: COLORS.muted }),
                  new TextRun({ text: " of ", font: "Century Gothic", size: 17, color: COLORS.muted }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], font: "Century Gothic", size: 17, color: COLORS.muted }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}

function escapeMdCell(cell: string): string {
  return cell.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

export function renderMarkdown(blocks: readonly DocBlock[]): string {
  const lines: string[] = [
    "# FISCA - Final Project Documentation",
    "",
    "**University of Santo Tomas | College of Information and Computing Sciences**  ",
    "**CS 26111 \u2013 Programming Languages | Final Project Documentation**",
    "",
    "### COVER PAGE",
    "",
    "| Field | Details |",
    "| :--- | :--- |",
    "| Proposed Programming Language | **Fisca** (`.fsc`, v0.1.0) |",
    "| Course/Subject | CS 26111 \u2013 Programming Languages |",
    "| Course and Section | [Course/Section] |",
    "| Group Number | [Group Number] |",
    "| Group Members | 1. [Complete Name] / 2. [Complete Name] / 3. [Complete Name] / 4. [Complete Name] |",
    "| Instructor | [Instructor's Name] |",
    "| Submission Date | December 16, 2026 |",
    "| Open-Source Repository | https://github.com/r-bug-r/fisca (MIT License) |",
    "",
    "---",
    "",
  ];

  for (const block of blocks) {
    switch (block.kind) {
      case "pageBreak":
        lines.push("---", "");
        break;
      case "h1":
        lines.push(`## ${block.text}`, "");
        break;
      case "h2":
        lines.push(`### ${block.text}`, "");
        break;
      case "h3":
        lines.push(`#### ${block.text}`, "");
        break;
      case "p":
        lines.push(block.text, "");
        break;
      case "bullets":
        for (const item of block.items) lines.push(`- ${item}`);
        lines.push("");
        break;
      case "numbered":
        block.items.forEach((item, idx) => lines.push(`${idx + 1}. ${item}`));
        lines.push("");
        break;
      case "code":
        if (block.title) lines.push(`*${block.title}*`, "");
        lines.push(`\`\`\`${block.lang}`, block.code.replace(/\n$/, ""), "```", "");
        break;
      case "table":
        if (block.caption) lines.push(`*${block.caption}*`, "");
        lines.push(`| ${block.headers.map(escapeMdCell).join(" | ")} |`);
        lines.push(`| ${block.headers.map(() => ":---").join(" | ")} |`);
        for (const row of block.rows) {
          lines.push(`| ${row.map(escapeMdCell).join(" | ")} |`);
        }
        lines.push("");
        break;
      case "callout":
        lines.push(`> **${block.title}:** ${block.text}`, "");
        break;
      case "ref":
        lines.push(`${block.text}`, "");
        break;
    }
  }
  return lines.join("\n");
}
