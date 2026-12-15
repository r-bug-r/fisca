"""Verify OOXML formatting compliance for CS26111_Fisca_Documentation.docx."""
from __future__ import annotations

import sys
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

NS = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}


def main() -> int:
    docx_path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("docs/academic/CS26111_Fisca_Documentation.docx")
    if not docx_path.exists():
        print(f"FAIL: Missing {docx_path}")
        return 1

    with zipfile.ZipFile(docx_path, "r") as zf:
        names = set(zf.namelist())
        for req in ("word/document.xml", "word/styles.xml", "[Content_Types].xml"):
            if req not in names:
                print(f"FAIL: Missing archive entry {req}")
                return 1
        doc_xml = zf.read("word/document.xml")
        styles_xml = zf.read("word/styles.xml")

    doc_root = ET.fromstring(doc_xml)
    styles_root = ET.fromstring(styles_xml)

    # 1. Check no solid shading (causes black backgrounds in Word)
    solid_count = sum(1 for el in doc_root.findall(".//w:shd", NS) if el.attrib.get(f"{{{NS['w']}}}val") == "solid")
    if solid_count:
        print(f"FAIL: Found {solid_count} w:shd elements with val='solid'")
        return 1

    # 2. Check margins = 1440 twips (1 inch) on all sides
    pg_mars = doc_root.findall(".//w:pgMar", NS)
    if not pg_mars:
        print("FAIL: Missing w:pgMar")
        return 1
    for mar in pg_mars:
        for side in ("top", "right", "bottom", "left"):
            val = mar.attrib.get(f"{{{NS['w']}}}{side}")
            if val != "1440":
                print(f"FAIL: Margin {side} is {val}, expected 1440 (1 inch)")
                return 1

    # 3. Check default font is Century Gothic, size 22 (11pt)
    rpr_default = styles_root.find(".//w:docDefaults/w:rPrDefault/w:rPr", NS)
    if rpr_default is None:
        print("FAIL: Missing docDefaults rPrDefault")
        return 1
    rfonts = rpr_default.find("w:rFonts", NS)
    sz = rpr_default.find("w:sz", NS)
    ascii_font = rfonts.attrib.get(f"{{{NS['w']}}}ascii") if rfonts is not None else None
    sz_val = sz.attrib.get(f"{{{NS['w']}}}val") if sz is not None else None
    if ascii_font != "Century Gothic":
        print(f"FAIL: Default font is '{ascii_font}', expected 'Century Gothic'")
        return 1
    if sz_val != "22":
        print(f"FAIL: Default font size is '{sz_val}', expected '22' (11pt)")
        return 1

    # 4. Check all explicit fonts are only Century Gothic or Consolas
    allowed_fonts = {"Century Gothic", "Consolas"}
    found_fonts: set[str] = set()
    for root in (doc_root, styles_root):
        for rf in root.findall(".//w:rFonts", NS):
            for attr in ("ascii", "hAnsi"):
                f = rf.attrib.get(f"{{{NS['w']}}}{attr}")
                if f:
                    found_fonts.add(f)
    unexpected = found_fonts - allowed_fonts
    if unexpected:
        print(f"FAIL: Unexpected fonts found: {sorted(unexpected)}")
        return 1

    # 5. Check default line spacing = 360 (1.5x)
    ppr_default = styles_root.find(".//w:docDefaults/w:pPrDefault/w:pPr/w:spacing", NS)
    line_val = ppr_default.attrib.get(f"{{{NS['w']}}}line") if ppr_default is not None else None
    if line_val != "360":
        print(f"FAIL: Default line spacing is '{line_val}', expected '360' (1.5)")
        return 1

    # 6. Check all 8 required Roman-numeral headings exist
    full_text = "".join(doc_root.itertext())
    required_headings = [
        "I. INTRODUCTION",
        "II. PROGRAMMING PARADIGM AND DESIGN RATIONALE",
        "III. LANGUAGE DESIGN AND SPECIFICATIONS",
        "IV. CONSOLIDATED EBNF GRAMMAR",
        "V. INTEGRATED SAMPLE PROGRAM",
        "VI. CONCLUSION",
        "VII. REFERENCES",
        "VIII. GROUP CONTRIBUTION",
    ]
    for h in required_headings:
        if h not in full_text:
            print(f"FAIL: Missing heading '{h}'")
            return 1

    # 7. Check zero em dashes and zero leaked Markdown backticks
    if "\u2014" in full_text:
        print("FAIL: Found em dash (—) inside DOCX text")
        return 1
    if "`" in full_text:
        count = full_text.count("`")
        print(f"FAIL: Found {count} literal backtick character(s) inside DOCX text")
        return 1
    if "**" in full_text:
        print(f"FAIL: Found {full_text.count('**')} leaked '**' markdown token(s) inside DOCX text")
        return 1

    # 8. Check zero literal '\n' inside w:t elements
    bad_wt = sum(1 for t in doc_root.findall(".//w:t", NS) if t.text and "\n" in t.text)
    if bad_wt:
        print(f"FAIL: Found {bad_wt} w:t nodes containing raw newline characters")
        return 1

    print(
        f"[ok] DOCX audit passed: Century Gothic 11pt, 1.5 spacing, 1-inch margins, "
        f"fonts={sorted(found_fonts)}, {len(required_headings)}/8 headings, 0 solid shading, 0 em dashes"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
