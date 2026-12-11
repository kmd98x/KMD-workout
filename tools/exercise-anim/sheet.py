"""Tile stills into labelled review sheets: python3 sheet.py PREFIX ids... (reads out/stills/<id>.jpg)"""
import sys, os, json
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.abspath(__file__))
name = sys.argv[1]
ids = sys.argv[2:]
if ids == ["all"]:
    ids = [e["id"] for e in json.load(open(os.path.join(ROOT, "out/list.json")))]
per_row = int(os.environ.get("PER_ROW", "2"))
rows_per_page = int(os.environ.get("ROWS", "7"))
font = ImageFont.load_default()
ims = []
for i in ids:
    p = os.path.join(ROOT, "out/stills", f"{i}.jpg")
    if os.path.exists(p):
        ims.append((i, Image.open(p)))
if not ims:
    sys.exit("no stills")
w, h = ims[0][1].size
page = 0
for start in range(0, len(ims), per_row * rows_per_page):
    chunk = ims[start : start + per_row * rows_per_page]
    rows = (len(chunk) + per_row - 1) // per_row
    W = Image.new("RGB", (w * per_row + 10 * (per_row - 1), rows * (h + 16)), (40, 40, 44))
    d = ImageDraw.Draw(W)
    for k, (i, im) in enumerate(chunk):
        r, c = divmod(k, per_row)
        x, y = c * (w + 10), r * (h + 16)
        W.paste(im, (x, y + 16))
        d.text((x + 4, y + 2), i, fill=(255, 255, 255), font=font)
    out = os.path.join(ROOT, "out", f"sheet-{name}-{page}.jpg")
    W.save(out, quality=82)
    print(out)
    page += 1
