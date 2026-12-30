#!/usr/bin/env python3
"""Photo crops for the Household and Health-Related Pests manual (manuals/household/images/).

usage: python3 tools/crop_household.py <folder with the uploaded page photos> [chapter ... or pestid]

The crops of a chapter are listed in manuals/household/crops/chNN.json, those made only for "Name the pest" (one
insect per picture, no caption in it) in pestid.json. Each entry: name of the crop, the photo
it comes from (the upload's file name), and the box as fractions of the photo's width and height (x0, y0, x1, y1). The photos are used as they are stored: no EXIF rotation.
Crops are kept small (640 px on the long side) because the page carries them inside itself.
A contact sheet of what was cut goes to the folder given by $SHEET, if set.
"""
import json, os, sys, pathlib
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "manuals" / "household" / "images"
CROPS_DIR = ROOT / "manuals" / "household" / "crops"      # chNN.json: [{"name", "photo", "box": [x0, y0, x1, y1]}, ...]
def table(ch):
    f = ch if ch == "pestid" else f"ch{ch:02d}"
    return [(c["name"], c["photo"], tuple(c["box"])) for c in json.loads((CROPS_DIR / f"{f}.json").read_text())]
def main():
    src = pathlib.Path(sys.argv[1]); want = [x if x == "pestid" else int(x) for x in sys.argv[2:]] or sorted(int(f.stem[2:]) for f in CROPS_DIR.glob("ch*.json")) + ["pestid"]
    OUT.mkdir(parents=True, exist_ok=True); made = []
    for ch in want:
        for name, photo, (x0, y0, x1, y1) in table(ch):
            im = Image.open(src / photo).convert("RGB"); w, h = im.size
            c = im.crop((int(x0 * w), int(y0 * h), int(x1 * w), int(y1 * h)))
            c.thumbnail((640, 640)); c.save(OUT / f"{name}.jpg", quality=72, optimize=True); made.append((name, c))
    print(len(made), "crops,", sum((OUT / f"{n}.jpg").stat().st_size for n, _ in made) // 1024, "KB")
    sheet = os.environ.get("SHEET")
    if sheet:
        cols, cell = 4, 330; rows = (len(made) + cols - 1) // cols
        S = Image.new("RGB", (cols * cell, rows * cell), "white")
        for i, (n, c) in enumerate(made):
            t = c.copy(); t.thumbnail((cell - 8, cell - 8)); S.paste(t, ((i % cols) * cell + 4, (i // cols) * cell + 4))
        S.save(pathlib.Path(sheet) / ("crops-" + "-".join(str(c) for c in want) + ".jpg"), quality=70)
if __name__ == "__main__":
    main()
