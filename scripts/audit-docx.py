"""Verify comprehensive OOXML formatting compliance for CS26111_Fisca_Documentation.docx."""
from __future__ import annotations

import re
import sys
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
NS = {"w": W}
EXPECTED_WIDTH = "9360"
ALLOWED_FONTS = {"Century Gothic", "Consolas"}


def fail(msg: str) -> int:
    print(f"FAIL: {msg}")
    return 1


def main() -> int:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    strict_placeholders = "--strict-placeholders" in sys.argv[1:]
    docx_path = Path(args[0]) if args else Path("docs/academic/CS26111_Fisca_Documentation.docx")
    if not docx_path.exists():
        return fail(f"Missing {docx_path}")

    with zipfile.ZipFile(docx_path, "r") as zf:
        names = set(zf.namelist())
        for req in ("word/document.xml", "word/styles.xml", "word/settings.xml", "word/numbering.xml", "[Content_Types].xml"):
            if req not in names:
                return fail(f"Missing archive entry {req}")
        doc_root = ET.fromstring(zf.read("word/document.xml"))
        styles_root = ET.fromstring(zf.read("word/styles.xml"))
        settings_root = ET.fromstring(zf.read("word/settings.xml"))
        numbering_root = ET.fromstring(zf.read("word/numbering.xml"))
        hf_roots = {
            n: ET.fromstring(zf.read(n))
            for n in sorted(names)
            if re.match(r"^word/(header|footer)\d+\.xml$", n)
        }

    all_roots = {
        "word/document.xml": doc_root,
        "word/styles.xml": styles_root,
        "word/numbering.xml": numbering_root,
        **hf_roots,
    }

    # 1. No solid shading in any XML part (causes black backgrounds in Word)
    for part, root in all_roots.items():
        solid = sum(1 for el in root.findall(".//w:shd", NS) if el.attrib.get(f"{{{W}}}val") == "solid")
        if solid:
            return fail(f"Found {solid} w:shd elements with val='solid' in {part}")

    # 2. Page setup: US Letter portrait, 1-inch margins, titlePage enabled, updateFields enabled
    pg_sz = doc_root.find(".//w:pgSz", NS)
    if pg_sz is None or pg_sz.attrib.get(f"{{{W}}}w") != "12240" or pg_sz.attrib.get(f"{{{W}}}h") != "15840":
        return fail(f"Expected US Letter (12240x15840), got {pg_sz.attrib if pg_sz is not None else None}")
    if pg_sz.attrib.get(f"{{{W}}}orient", "portrait") != "portrait":
        return fail("Expected portrait page orientation")

    pg_mars = doc_root.findall(".//w:pgMar", NS)
    if not pg_mars:
        return fail("Missing w:pgMar")
    for mar in pg_mars:
        for side in ("top", "right", "bottom", "left"):
            if mar.attrib.get(f"{{{W}}}{side}") != "1440":
                return fail(f"Margin {side} is {mar.attrib.get(f'{{{W}}}{side}')}, expected 1440 (1 inch)")

    if doc_root.find(".//w:sectPr/w:titlePg", NS) is None:
        return fail("Missing w:titlePg (cover page header/footer suppression)")
    upd = settings_root.find("w:updateFields", NS)
    if upd is None or upd.attrib.get(f"{{{W}}}val") not in ("true", "1", None):
        return fail("Missing <w:updateFields w:val='true'/> in word/settings.xml")

    # 3. Default font Century Gothic 11pt (22 half-points) and 1.5x line spacing (360 auto)
    rpr_default = styles_root.find(".//w:docDefaults/w:rPrDefault/w:rPr", NS)
    if rpr_default is None:
        return fail("Missing docDefaults rPrDefault")
    rfonts = rpr_default.find("w:rFonts", NS)
    sz = rpr_default.find("w:sz", NS)
    if (rfonts.attrib.get(f"{{{W}}}ascii") if rfonts is not None else None) != "Century Gothic":
        return fail("Default font is not Century Gothic")
    if (sz.attrib.get(f"{{{W}}}val") if sz is not None else None) != "22":
        return fail("Default font size is not 22 (11 pt)")

    spacing = styles_root.find(".//w:docDefaults/w:pPrDefault/w:pPr/w:spacing", NS)
    if spacing is None or spacing.attrib.get(f"{{{W}}}line") != "360" or spacing.attrib.get(f"{{{W}}}lineRule", "auto") != "auto":
        return fail(f"Default line spacing must be 360/auto, got {spacing.attrib if spacing is not None else None}")

    # 4. All fonts across document, styles, numbering, headers, and footers (ascii, hAnsi, cs, eastAsia)
    found_fonts: set[str] = set()
    for part, root in all_roots.items():
        for rf in root.findall(".//w:rFonts", NS):
            for attr in ("ascii", "hAnsi", "cs", "eastAsia", "asciiTheme", "hAnsiTheme"):
                val = rf.attrib.get(f"{{{W}}}{attr}")
                if val:
                    found_fonts.add(val)
    unexpected = found_fonts - ALLOWED_FONTS
    if unexpected:
        return fail(f"Unexpected fonts found: {sorted(unexpected)}")

    # 5. All tables use fixed layout and exact 9360 DXA total width
    tables = doc_root.findall(".//w:tbl", NS)
    for idx, tbl in enumerate(tables):
        layout = tbl.find("w:tblPr/w:tblLayout", NS)
        if layout is None or layout.attrib.get(f"{{{W}}}type") != "fixed":
            return fail(f"Table T{idx:02d} missing w:tblLayout w:type='fixed'")
        tbl_w = tbl.find("w:tblPr/w:tblW", NS)
        if tbl_w is None or tbl_w.attrib.get(f"{{{W}}}w") != EXPECTED_WIDTH:
            return fail(f"Table T{idx:02d} width is {tbl_w.attrib if tbl_w is not None else None}, expected {EXPECTED_WIDTH}")
        grid_sum = sum(int(c.attrib.get(f"{{{W}}}w", "0")) for c in tbl.findall("w:tblGrid/w:gridCol", NS))
        if grid_sum != int(EXPECTED_WIDTH):
            return fail(f"Table T{idx:02d} tblGrid sum is {grid_sum}, expected {EXPECTED_WIDTH}")
        for r_idx, tr in enumerate(tbl.findall("w:tr", NS)):
            tc_sum = sum(int(c.attrib.get(f"{{{W}}}w", "0")) for c in tr.findall("w:tc/w:tcPr/w:tcW", NS))
            if tc_sum != int(EXPECTED_WIDTH):
                return fail(f"Table T{idx:02d} row {r_idx} tcW sum is {tc_sum}, expected {EXPECTED_WIDTH}")

    # 6. Check all 8 required Heading1 sections via style AND PAGE/NUMPAGES fields in footers
    h1_texts = []
    for p in doc_root.findall(".//w:p", NS):
        pstyle = p.find("w:pPr/w:pStyle", NS)
        if pstyle is not None and pstyle.attrib.get(f"{{{W}}}val") == "Heading1":
            h1_texts.append("".join(p.itertext()).strip())
    required_h1 = [
        "I. INTRODUCTION",
        "II. PROGRAMMING PARADIGM AND DESIGN RATIONALE",
        "III. LANGUAGE DESIGN AND SPECIFICATIONS",
        "IV. CONSOLIDATED EBNF GRAMMAR",
        "V. INTEGRATED SAMPLE PROGRAM",
        "VI. CONCLUSION",
        "VII. REFERENCES",
        "VIII. GROUP CONTRIBUTION",
    ]
    if h1_texts != required_h1:
        return fail(f"Heading1 mismatch: got {h1_texts}")

    footer_instr = " ".join("".join(el.itertext()) for r in hf_roots.values() for el in r.findall(".//w:instrText", NS))
    if "PAGE" not in footer_instr or "NUMPAGES" not in footer_instr:
        return fail("Missing PAGE or NUMPAGES field in headers/footers")

    # 7. Check raw whitespace (\n, \r, \t) inside w:t across document, headers, and footers
    for part, root in {"word/document.xml": doc_root, **hf_roots}.items():
        for t in root.findall(".//w:t", NS):
            if t.text and any(ch in t.text for ch in ("\n", "\r", "\t")):
                return fail(f"Raw whitespace (\\n/\\r/\\t) found inside w:t in {part}: {t.text!r}")

    # 8. Check zero em dashes, zero backticks, zero '**', and zero stray '*' in non-Consolas runs
    full_text = "".join(doc_root.itertext())
    if "\u2014" in full_text:
        return fail("Found em dash (U+2014) inside DOCX text")
    if "`" in full_text:
        return fail(f"Found {full_text.count('`')} literal backtick(s) inside DOCX text")
    if "**" in full_text:
        return fail(f"Found {full_text.count('**')} leaked '**' token(s) inside DOCX text")
    for r in doc_root.findall(".//w:r", NS):
        rf = r.find("w:rPr/w:rFonts", NS)
        is_code = rf is not None and rf.attrib.get(f"{{{W}}}ascii") == "Consolas"
        if not is_code:
            txt = "".join(t.text or "" for t in r.findall("w:t", NS))
            if "*" in txt:
                return fail(f"Stray '*' in non-code run: {txt!r}")

    # 9. Report unfilled template placeholders
    placeholders = re.findall(r"\[(?:Course/Section|Group Number|Complete Name|Instructor's Name)\]", full_text)
    if strict_placeholders and placeholders:
        return fail(f"Found {len(placeholders)} unfilled template placeholder(s): {sorted(set(placeholders))}")

    print(
        f"[ok] DOCX audit passed: US Letter portrait, Century Gothic 11pt, 1.5/auto spacing, 1-in margins, "
        f"{len(tables)} fixed tables (9360 DXA), fonts={sorted(found_fonts)}, 8/8 Heading1, "
        f"PAGE/NUMPAGES present, 0 solid shading, 0 raw \\n/\\r/\\t, 0 em dashes, 0 backticks, 0 stray '*'"
    )
    if placeholders:
        print(f"[info] {len(placeholders)} intentional template placeholder(s) remaining (fill before submission)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
