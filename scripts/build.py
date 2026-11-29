#!/usr/bin/env python3
"""Build one self-contained study page from the engine + a course folder.

Usage:
    python3 scripts/build.py <course-folder> [--out OUTPUT.html] [--allow-template]

The course folder must contain manifest.json:
    {
      "title":   "Sorting Algorithms · demo course", # browser tab title (plain text)
      "brand":   "<b>Sorting</b> demo course",      # top-left label (HTML allowed)
      "lang":    "zh",                              # default language: en | zh | both
      "version": "1.0",                             # required major.minor; {version} in title/brand/output is replaced
      "output":  "index.html",                      # file name written to <course-folder>/dist/, e.g. "COURSE_Review_v{version}.html"
      "files":   ["course.js", "glossary.js", ...]  # course JS files, in load order (supports "addons/..." from repo root)
    }
Versioning rules (bump on every delivery, never reuse a number): references/design.md.

Only the Python standard library is needed. If `node` is installed, the combined
JavaScript is syntax-checked and the build fails on a syntax error.
"""
import html as html_lib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

if hasattr(sys.stdout, 'reconfigure'):   # Windows consoles default to a legacy code page
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENGINE = os.path.join(ROOT, "engine")


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def resolve_course_file(course, name):
    """Resolve a manifest file entry from the course directory or repo-root addons/."""
    direct = os.path.join(course, name)
    if os.path.exists(direct):
        return direct
    norm = name.replace("\\", "/").lstrip("./")
    if norm.startswith("addons/"):
        alt = os.path.join(ROOT, norm)
        if os.path.exists(alt):
            return alt
    return None


def main():
    args = sys.argv[1:]
    if not args:
        sys.exit(__doc__)
    course = os.path.abspath(args[0])
    out = None
    allow_template = "--allow-template" in args
    if "--out" in args:
        k = args.index("--out") + 1
        if k >= len(args) or args[k].startswith("--"):
            sys.exit("--out needs a file name, e.g. --out dist/index.html")
        out = os.path.abspath(args[k])

    man = json.loads(read(os.path.join(course, "manifest.json")))
    for key in ("title", "brand", "version", "output", "files"):
        if key not in man:
            sys.exit(f"manifest.json is missing '{key}'")

    ver = str(man["version"]).strip()
    if not re.fullmatch(r"\d+\.\d+", ver):
        sys.exit(f"manifest.json: version must look like 2.1 (major.minor), got {ver!r}")
    for key in ("title", "brand", "output"):
        man[key] = man[key].replace("{version}", ver)

    lang = str(man.get("lang", "zh"))
    if not re.fullmatch(r"[a-z]+", lang):
        sys.exit(f"manifest.json: invalid lang {lang!r}")

    head = read(os.path.join(ENGINE, "head.html"))
    head = (head.replace("{{TITLE}}", html_lib.escape(man["title"]))
                .replace("{{BRAND}}", man["brand"])
                .replace("{{LANG}}", lang))

    blocks = [("engine.js", read(os.path.join(ENGINE, "engine.js")))]
    blocks.append(("version", f"SITE.version = {json.dumps(ver)};"))
    course_codes = []
    for name in man["files"]:
        path = resolve_course_file(course, name)
        if not path:
            sys.exit(f"listed in manifest but missing: {name}")
        code = read(path)
        blocks.append((name, code))
        course_codes.append((name, code))
    blocks.append(("boot.js", read(os.path.join(ENGINE, "boot.js"))))

    for name, code in blocks:
        # a literal </script> inside a script block would end it early and break the page
        if re.search(r"</script", code, re.I):
            sys.exit(f"{name}: contains '</script' — split it, e.g. '<\\/script>'")

    for name, code in course_codes:
        if re.search(r"""<(script|link)\b[^>]*(src|href)\s*=""", code, re.I) or re.search(r"""<img\b[^>]*\bsrc\s*=\s*["'](?!data:)""", code, re.I):
            sys.exit(f"{name}: contains an external <script>/<link>/<img> tag — built page must be 100% self-contained offline")
        if os.path.basename(name) == "course.js" and not allow_template:
            if re.search(r"""\bid\s*:\s*['"]course-id['"]""", code) or re.search(r"""\bid\s*:\s*['"]site['"]""", code):
                sys.exit(f"{name}: course.id is still a placeholder ('course-id'/'site') — set a unique id (or pass --allow-template)")

    html = head + "".join(f"<script>\n/* ===== {name} ===== */\n{code}\n</script>\n" for name, code in blocks) + "</body>\n</html>\n"

    if out is None:
        os.makedirs(os.path.join(course, "dist"), exist_ok=True)
        out = os.path.join(course, "dist", man["output"])
    node = shutil.which("node")   # check the syntax BEFORE writing, so a failed build never leaves a broken page behind
    if node:
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as tmp:
            tmp.write("\n;\n".join(code for _, code in blocks))
        res = subprocess.run([node, "--check", tmp.name], capture_output=True, text=True)
        os.unlink(tmp.name)
        if res.returncode != 0:
            sys.exit("JavaScript syntax error:\n" + res.stderr)
        print("syntax: OK (node --check)")
    else:
        print("syntax: SKIPPED (node not installed) — open the page and check the browser console")
    os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
    with open(out, "w", encoding="utf-8") as f:
        f.write(html)
    print(f"built: {out} ({len(html.encode('utf-8')):,} bytes)")


if __name__ == "__main__":
    main()
