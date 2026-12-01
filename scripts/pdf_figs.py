#!/usr/bin/env python3
"""Cut figures out of a PDF (past papers, slides) as PNG files for the study page.

Needs PyMuPDF:  pip install pymupdf

    python3 scripts/pdf_figs.py find  PAPER.pdf --out figs/ [--pages 2-5] [--min 60]  (--min: smallest long side, in points)
        Saves every figure it can find as figs/<pdf>-p<page>-<k>.png and prints a table:
        embedded pictures, plus vector drawings (state diagrams, trees, circuits) with the
        text labels inside them. A scanned page is one big picture: use `page` + `crop`.

    python3 scripts/pdf_figs.py page  PAPER.pdf 3 --out figs/
        Renders page 3 with a labelled 10% grid (figs/<pdf>-p3-grid.png) — look at it to read
        off the coordinates of a figure.

    python3 scripts/pdf_figs.py crop  PAPER.pdf 3 0.10 0.25 0.90 0.60 --out figs/2023-q3.png
        Crops page 3 between (left, top) and (right, bottom), given as fractions of the page
        width/height (0–1), and saves it.

Pages are numbered from 1. Always look at every saved PNG before using it: automatic
detection can split one figure in two or include the question text.
"""
import os
import re
import sys

ZOOM = 2.5          # 180 dpi: sharp on screen, small enough to embed


def need_pymupdf():
    try:
        import pymupdf
        return pymupdf
    except ImportError:
        try:
            import fitz as pymupdf
            return pymupdf
        except ImportError:
            sys.exit("PyMuPDF is not installed — run:  pip install pymupdf")


def opt(args, name, default=None):
    if name in args:
        k = args.index(name)
        if k + 1 >= len(args):
            sys.exit(f"{name} needs a value")
        v = args[k + 1]
        del args[k:k + 2]
        return v
    return default


def page_range(spec, n):
    if not spec:
        return list(range(1, n + 1))
    out = []
    for part in spec.split(","):
        a, _, b = part.partition("-")
        out += list(range(int(a), int(b or a) + 1))
    return [p for p in out if 1 <= p <= n]


def save_clip(pm, page, rect, path):
    pix = page.get_pixmap(matrix=pm.Matrix(ZOOM, ZOOM), clip=rect, alpha=False)
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    pix.save(path)
    return pix.width, pix.height


def merge_rects(pm, rects, gap):
    """Union rectangles that overlap or lie within `gap` points of each other."""
    rects = [pm.Rect(r) for r in rects]
    changed = True
    while changed:
        changed = False
        out = []
        for r in rects:
            for i, o in enumerate(out):
                if pm.Rect(o.x0 - gap, o.y0 - gap, o.x1 + gap, o.y1 + gap).intersects(r):
                    out[i] = o | r
                    changed = True
                    break
            else:
                out.append(r)
        rects = out
    return rects


def find(pm, doc, args):
    out = opt(args, "--out", "figs")
    pages = page_range(opt(args, "--pages"), len(doc))
    min_side = float(opt(args, "--min", "60"))
    stem = re.sub(r"[^\w-]+", "_", os.path.splitext(os.path.basename(doc.name))[0])
    rows = []
    for pno in pages:
        page = doc[pno - 1]
        W, H = page.rect.width, page.rect.height
        boxes = []
        for info in page.get_image_info():
            r = pm.Rect(info["bbox"]) & page.rect
            if r.width >= min_side and r.height >= min_side:
                boxes.append(("picture", r))
        draws = [d["rect"] for d in page.get_drawings() if d["rect"].width < W * 0.95 or d["rect"].height < H * 0.95]
        draws = [r for r in draws if not (r.height < 3 and r.width > W * 0.5)]   # skip ruled lines across the page
        draws = [pm.Rect(r.x0 - 1, r.y0 - 1, r.x1 + 1, r.y1 + 1) for r in draws]   # straight lines have zero height/width
        for r in merge_rects(pm, draws, 12):
            if max(r.width, r.height) >= min_side and min(r.width, r.height) >= 20:   # a row of states can be short and wide
                # take in labels: words that touch the drawing (state names, edge labels, axis labels)
                for w in page.get_text("words"):
                    wr = pm.Rect(w[:4])
                    if pm.Rect(r.x0 - 14, r.y0 - 14, r.x1 + 14, r.y1 + 14).intersects(wr):
                        r |= wr
                boxes.append(("drawing", r))
        for k, (kind, r) in enumerate(boxes, 1):
            r = pm.Rect(r.x0 - 6, r.y0 - 6, r.x1 + 6, r.y1 + 6) & page.rect
            path = os.path.join(out, f"{stem}-p{pno}-{k}.png")
            w, h = save_clip(pm, page, r, path)
            scan = kind == "picture" and r.width > W * 0.8 and r.height > H * 0.7
            rows.append((pno, k, kind + (" (whole page: a scan — use page + crop)" if scan else ""),
                         f"{r.x0 / W:.2f} {r.y0 / H:.2f} {r.x1 / W:.2f} {r.y1 / H:.2f}", f"{w}x{h}", path))
    if not rows:
        print("no figures found — render a page with `page` and cut it with `crop`")
        return
    print("page  #  kind      left top right bottom   pixels     file")
    for r in rows:
        print(f"{r[0]:>4} {r[1]:>2}  {r[2]:<9} {r[3]:<22} {r[4]:<10} {r[5]}")
    print(f"\n{len(rows)} figure(s). Look at each PNG; rename the ones you use (e.g. figs/2023-q3.png).")


def page_grid(pm, doc, args):
    out = opt(args, "--out", "figs")
    pno = int(args[0])
    page = doc[pno - 1]
    W, H = page.rect.width, page.rect.height
    shape = page.new_shape()
    for i in range(1, 10):
        shape.draw_line((W * i / 10, 0), (W * i / 10, H))
        shape.draw_line((0, H * i / 10), (W, H * i / 10))
    shape.finish(color=(1, 0, 0), width=0.4, dashes="[2] 0", stroke_opacity=0.6)
    shape.commit()
    for i in range(1, 10):
        page.insert_text((W * i / 10 + 2, 9), f"{i / 10:.1f}", fontsize=7, color=(1, 0, 0))
        page.insert_text((2, H * i / 10 - 2), f"{i / 10:.1f}", fontsize=7, color=(1, 0, 0))
    stem = re.sub(r"[^\w-]+", "_", os.path.splitext(os.path.basename(doc.name))[0])
    path = os.path.join(out, f"{stem}-p{pno}-grid.png")
    save_clip(pm, page, page.rect, path)
    print(f"saved {path} — read off left/top/right/bottom (0–1) and run `crop`; this grid file is for looking only")


def crop(pm, doc, args):
    out = opt(args, "--out")
    if not out or len(args) != 5:
        sys.exit("usage: crop PAPER.pdf PAGE LEFT TOP RIGHT BOTTOM --out figs/name.png")
    pno, (l, t, r, b) = int(args[0]), map(float, args[1:])
    if not (0 <= l < r <= 1 and 0 <= t < b <= 1):
        sys.exit("LEFT < RIGHT and TOP < BOTTOM, all between 0 and 1")
    page = doc[pno - 1]
    W, H = page.rect.width, page.rect.height
    w, h = save_clip(pm, page, pm.Rect(l * W, t * H, r * W, b * H), out)
    print(f"saved {out} ({w}x{h})")


def main():
    args = sys.argv[1:]
    if len(args) < 2 or args[0] not in ("find", "page", "crop"):
        sys.exit(__doc__)
    cmd, pdf, rest = args[0], args[1], args[2:]
    pm = need_pymupdf()
    doc = pm.open(pdf)
    if cmd != "find" and (not rest or not rest[0].isdigit() or not 1 <= int(rest[0]) <= len(doc)):
        sys.exit(f"give a page number between 1 and {len(doc)}")
    {"find": find, "page": page_grid, "crop": crop}[cmd](pm, doc, rest)


if __name__ == "__main__":
    main()
