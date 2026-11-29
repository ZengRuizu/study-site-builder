# Contributing to study-site-builder

Thanks for helping make `study-site-builder` useful across every discipline.

## Repository layout
- `engine/` — shared single-file runtime (`head.html`, `engine.js`, `boot.js`)
- `scripts/` — `build.py` (single-file builder) and `verify.py` (automated browser quality gate)
- `addons/` — optional discipline packs (`cs-algorithms/`, `math-tex/`, …)
- `templates/course/` — starter files for a new course
- `examples/` — reference demo courses (`demo-sorting/` for CS, `demo-general/` for STEM/general)
- `tests/` — engine unit tests (`test_engine.mjs`) and CLI tests (`test_cli.py`)
- `references/` — authoring, pedagogy, storage/version design, and quality docs

## Local verification
Run all checks before opening a PR:

```bash
node --test tests/test_engine.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py examples/demo-sorting --out /tmp/demo-sorting.html && python3 scripts/verify.py /tmp/demo-sorting.html
python3 scripts/build.py examples/demo-general --out /tmp/demo-general.html && python3 scripts/verify.py /tmp/demo-general.html
python3 scripts/build.py templates/course --allow-template --out /tmp/template.html && python3 scripts/verify.py /tmp/template.html --allow-template
```

## Add-on contract (`addons/<pack>/`)
1. Every add-on must work **100% offline** with zero external CDN requests or network calls.
2. Wrap all visible strings with `T(en, zh)` (or `TL(en, zh)` + `data-tl-en` / `data-tl-zh` inside `<select>` options and `title` attributes).
3. Persist scores only via `wRec(key, got, total, label)` / `wRecHTML(key)` and register prefixes in `SITE.wKinds`, or store custom data via `LS.get/set` (including a `t` timestamp for newest-wins merge).
4. Ensure responsive rendering at `375px` width with no horizontal page overflow.
5. Add unit tests for pure logic and verify a demo page in `scripts/verify.py`.

## Copyright rule
Never commit lecture slides, past exam PDFs, or copyrighted course materials to this repository. Keep demo content original.
