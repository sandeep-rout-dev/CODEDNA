"""Make the font of the headings from Hubot Sans, by GitHub (SIL Open Font License 1.1).

python web/scripts/build_font.py   (needs fonttools and brotli)

Hubot Sans writes every zero with a stroke through it, which is hard to read in a score. This cut has
a plain zero, and only the widths and weights that the site uses. The licence allows that under
another name: "Hubot" is reserved, so the family is called CodeDNA Display.
"""

import shutil
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

WEB = Path(__file__).resolve().parents[1]
SOURCE = WEB / "node_modules" / "@fontsource-variable" / "hubot-sans"
OUT = WEB / "src" / "fonts"
NAME = "CodeDNA Display"


def without_stroke(font, name):
    """Take the shape inside a zero out: its points, and how each of them moves with width and weight."""
    glyph = font["glyf"][name]
    ends = [-1, *glyph.endPtsOfContours]
    shapes = [range(a + 1, b + 1) for a, b in zip(ends, ends[1:], strict=False)]
    size = [  # the outside and the hole are the two largest
        (max(xs) - min(xs)) * (max(ys) - min(ys))
        for xs, ys in (zip(*(glyph.coordinates[i] for i in shape), strict=True) for shape in shapes)
    ]
    kept = sorted(sorted(range(len(shapes)), key=lambda i: -size[i])[:2])
    assert len(shapes) == 3, f"{name} has {len(shapes)} shapes"
    points = [i for k in kept for i in shapes[k]]
    total = len(glyph.coordinates)
    for change in font["gvar"].variations[name]:
        change.coordinates = [change.coordinates[i] for i in [*points, *range(total, total + 4)]]
    glyph.coordinates = type(glyph.coordinates)([glyph.coordinates[i] for i in points])
    glyph.flags = type(glyph.flags)(glyph.flags[i] for i in points)
    glyph.endPtsOfContours, end = [], -1
    for k in kept:
        end += len(shapes[k])
        glyph.endPtsOfContours.append(end)
    glyph.numberOfContours = 2
    if hasattr(glyph, "program"):
        glyph.program.fromBytecode(b"")


font = TTFont(SOURCE / "files" / "hubot-sans-latin-wdth-normal.woff2")
for zero in ("zero", "zero.tf"):
    without_stroke(font, zero)
font = instancer.instantiateVariableFont(font, {"wdth": (75, 100), "wght": (600, 900)})
for record in list(font["name"].names):
    if record.nameID in (1, 3, 4, 6, 16, 25):
        text = NAME.replace(" ", "") if record.nameID in (3, 6, 25) else NAME
        font["name"].setName(text, record.nameID, record.platformID, record.platEncID, record.langID)
    elif "Hubot" in record.toUnicode() and record.nameID not in (0, 7, 13):
        font["name"].removeNames(record.nameID, record.platformID, record.platEncID, record.langID)
font.flavor = "woff2"
OUT.mkdir(exist_ok=True)
font.save(OUT / "codedna-display.woff2")
shutil.copyfile(SOURCE / "LICENSE", OUT / "OFL.txt")
print((OUT / "codedna-display.woff2").stat().st_size, "bytes")
