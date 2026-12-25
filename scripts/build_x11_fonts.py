#!/usr/bin/env python3
"""Build pixel-faithful webfonts from the X11 misc-fixed bitmap fonts used by XSkat.

Source: xfonts-base (X.Org font-misc-misc), 9x15 / 9x15B / 10x20B.
The font-misc-misc fonts are public domain (see
/usr/share/doc/xfonts-base/copyright: "Public domain font. Share and enjoy."). This script converts each lit pixel
into a square TrueType contour so the glyphs keep their exact bitmap shapes
in browsers.
"""
from __future__ import annotations

import gzip
import subprocess
import sys
import tempfile
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools import subset

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "assets" / "fonts"
PCF_DIR = Path("/usr/share/fonts/X11/misc")
PX = 100  # font units per bitmap pixel

UNICODES = (
    list(range(0x20, 0x7F))
    + list(range(0xA0, 0x100))
    + [0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026,
       0x00D7, 0x00B7, 0x2212, 0x2265, 0x2264, 0x2190, 0x2191, 0x2192,
       0x2193, 0x2197, 0x2605, 0x2713, 0x2717, 0x25B6, 0x25C0, 0x25CF,
       0x25A0, 0x00A9, 0x2766, 0x2660, 0x2663, 0x2665, 0x2666]
)


def pcf_to_bdf(pcf_gz: Path, bdf: Path) -> None:
    data = gzip.decompress(pcf_gz.read_bytes())
    tmp = bdf.with_suffix(".pcf")
    tmp.write_bytes(data)
    with bdf.open("wb") as fh:
        subprocess.run(["pcf2bdf", str(tmp)], check=True, stdout=fh)
    tmp.unlink()


def parse_bdf(path: Path):
    glyphs: dict[int, tuple[int, int, int, int, list[str]]] = {}
    font_ascent = font_descent = None
    lines = path.read_text(encoding="latin-1").splitlines()
    i = 0
    while i < len(lines):
        line = lines[i]
        if line.startswith("FONT_ASCENT "):
            font_ascent = int(line.split()[1])
        elif line.startswith("FONT_DESCENT "):
            font_descent = int(line.split()[1])
        elif line.startswith("STARTCHAR"):
            enc = -1
            dwidth = 0
            bbx = (0, 0, 0, 0)
            bitmap: list[str] = []
            i += 1
            while i < len(lines) and not lines[i].startswith("ENDCHAR"):
                parts = lines[i].split()
                if lines[i].startswith("ENCODING "):
                    enc = int(parts[1])
                elif lines[i].startswith("DWIDTH "):
                    dwidth = int(parts[1])
                elif lines[i].startswith("BBX "):
                    # BDF BBX: width height x-offset y-offset
                    bbx = (int(parts[1]), int(parts[2]), int(parts[3]), int(parts[4]))
                elif lines[i].startswith("BITMAP"):
                    i += 1
                    while i < len(lines) and not lines[i].startswith("ENDCHAR"):
                        bitmap.append(lines[i].strip())
                        i += 1
                    continue
                i += 1
            if enc >= 0 and bitmap:
                glyphs[enc] = (dwidth, bbx[2], bbx[3], bbx[0], bitmap)
        i += 1
    return font_ascent, font_descent, glyphs


def glyph_from_bitmap(dwidth: int, xoff: int, yoff: int, width: int, bitmap: list[str]):
    pen = TTGlyphPen(None)
    height = len(bitmap)
    for row, hexrow in enumerate(bitmap):
        if not hexrow:
            continue
        bits = bin(int(hexrow, 16))[2:].zfill(len(hexrow) * 4)
        bits = bits[:width]
        col = 0
        while col < width:
            if bits[col] == "0":
                col += 1
                continue
            start = col
            while col < width and bits[col] == "1":
                col += 1
            x0 = (xoff + start) * PX
            x1 = (xoff + col) * PX
            y_top = (yoff + height - row) * PX
            y_bot = y_top - PX
            pen.moveTo((x0, y_bot))
            pen.lineTo((x0, y_top))
            pen.lineTo((x1, y_top))
            pen.lineTo((x1, y_bot))
            pen.closePath()
    glyph = pen.glyph()
    return glyph, (dwidth * PX, xoff * PX)


def build_font(name: str, pcf_gz: Path, target: Path) -> None:
    with tempfile.TemporaryDirectory() as td:
        bdf = Path(td) / (name + ".bdf")
        pcf_to_bdf(pcf_gz, bdf)
        ascent_px, descent_px, bitmaps = parse_bdf(bdf)
        if ascent_px is None:
            # BDF FONTBOUNDINGBOX fallback
            ascend = 12
            descend = 3
        else:
            ascend, descend = ascent_px, descent_px
        units = (ascend + descend) * PX
        glyph_order = [".notdef"]
        cmap: dict[int, str] = {}
        glyf: dict[str, object] = {}
        metrics: dict[str, tuple[int, int]] = {}
        pen = TTGlyphPen(None)
        pen.moveTo((100, 0)); pen.lineTo((100, 600)); pen.lineTo((500, 600)); pen.lineTo((500, 0)); pen.closePath()
        glyf[".notdef"] = pen.glyph()
        metrics[".notdef"] = (600, 100)
        for cp, (dwidth, xoff, yoff, width, bitmap) in sorted(bitmaps.items()):
            gname = f"uni{cp:04X}"
            glyph, metric = glyph_from_bitmap(dwidth, xoff, yoff, width, bitmap)
            glyf[gname] = glyph
            metrics[gname] = metric
            glyph_order.append(gname)
            cmap[cp] = gname
        fb = FontBuilder(units, isTTF=True)
        fb.setupGlyphOrder(glyph_order)
        fb.setupCharacterMap(cmap)
        fb.setupGlyf(glyf)
        fb.setupHorizontalMetrics(metrics)
        fb.setupHorizontalHeader(ascent=ascend * PX, descent=-descend * PX)
        fb.setupNameTable({
            "familyName": name,
            "styleName": "Regular",
            "uniqueFontIdentifier": f"XSkatPWA-{name}",
            "fullName": name,
            "psName": name.replace(" ", ""),
            "version": "Version 1.0",
            "copyright": "X11 misc-fixed font (X.Org font-misc-misc), public domain.",
        })
        fb.setupOS2(
            sTypoAscender=ascend * PX,
            sTypoDescender=-descend * PX,
            sTypoLineGap=0,
            usWinAscent=ascend * PX,
            usWinDescent=descend * PX,
            sxHeight=7 * PX,
            sCapHeight=10 * PX,
            fsType=0,
        )
        fb.setupPost(isFixedPitch=1, underlinePosition=-2 * PX, underlineThickness=PX)
        ttf_path = Path(td) / f"{name}.ttf"
        fb.save(ttf_path)

        woff2 = target
        unicodes_arg = ",".join(f"U+{u:04X}" for u in UNICODES)
        subset.main([
            str(ttf_path),
            f"--unicodes={unicodes_arg}",
            "--flavor=woff2",
            f"--output-file={woff2}",
            "--layout-features=",
            "--no-hinting",
            "--desubroutinize",
        ])
        font = TTFont(woff2)
        print(f"{name}: {len(font.getGlyphOrder())} glyphs, {woff2.stat().st_size} bytes -> {woff2.relative_to(ROOT)}")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    jobs = [
        ("XSkat X11 9x15", "9x15", "x11-9x15.woff2"),
        ("XSkat X11 9x15 Bold", "9x15B", "x11-9x15-bold.woff2"),
        ("XSkat X11 10x20", "10x20", "x11-10x20.woff2"),
    ]
    for name, stem, filename in jobs:
        src = PCF_DIR / f"{stem}.pcf.gz"
        if not src.exists():
            print(f"Missing source font {src}", file=sys.stderr)
            sys.exit(1)
        build_font(name, src, OUT / filename)


if __name__ == "__main__":
    main()
