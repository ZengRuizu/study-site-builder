# Changelog

All notable changes to the skill. Dates are YYYY-MM-DD.

## 2026-12-07
- Fix: **“Mark this section as done” wiped the quiz answers** on the page (the page was redrawn and jumped to the top). The button now updates in place; quizzes on section pages also remember this tab's answers for 12 hours, so leaving and coming back, switching language or reloading shows them again (**Reset** / **Shuffle** forget them).
- The quiz bar updates as you answer and says what you did before: “Done before: 12/15, right last time: 9”.
- `verify.py` checks that answers survive “Mark as done” and leaving and coming back.

## 2026-12-06
- **Copy for AI marking** and the progress report now include the question's figure as text: `fig: [en, zh]` on the question, else `<img alt>`, `<svg aria-label>` or `data-ai`; when a figure has no text, the copy tells the student (and the AI) to attach a screenshot. Automata (`FA.svg`) describe themselves — `FA.describe(M)` lists alphabet, states, start, accepting states and every transition.
- **`verify.py`** fails text that cannot be seen — its colour (almost) equal to its background — in the light and in the dark theme.
- Fix: in bilingual mode the grey Chinese line on filled buttons and outline-tree roots was unreadable in the dark theme; it now takes the button's text colour.

## 2026-12-03
- **SKILL.md**: the lecturer's exam briefing outranks past papers and your own judgement (ask for it; it decides `skip` / `must` and the mock format); findings are written to `<course folder>/notes/` so later sessions and helper agents continue from them; big courses are built in stages — blueprint, a pilot chapter the student tries, then the rest by marks; rules for splitting chapters between helper agents.
- **`verify.py`**: fails on any network request while the page is used (requests are blocked and listed); warns on questions without an explanation and on English-only text in 中文 mode (per question, and per visible paragraph/heading of each section).
- Demo course: the 14 questions without an explanation now have one.

## 2026-12-01
- **📅 Today** on the home page: with `SITE.course.examDate` (or a date the student sets), a daily list of the next sections to study — spread over the days left, skipping `skip` sections and keeping the last day for review — plus the mistake bank, weak chapters from the last mock, a mock exam near the end, and hours for today. With an exam date, “hours left” counts down by itself as the days pass (re-entering it restarts the count). `verify.py` checks it; it also no longer reports a missing mock-resume on pages built before that feature.
- **`addons/cs-theory/`** (new): finite automata — define a DFA / NFA / ε-NFA once with `FA.def`, the state diagram is drawn automatically (or laid out like the paper with `pos`); `faRun` steps through a word with the current states and edges highlighted and the exam-style trace; `faQuiz` accepted-or-rejected drill; `faSubset` NFA → DFA table to fill in; generators `FA.genAccept` / `genStep` / `genClosure` for the bank and mock exam. Pure core tested in Node.
- **`scripts/pdf_figs.py`** (new, needs PyMuPDF): `find` cuts every embedded picture and vector drawing (with its labels) out of a PDF as PNG; `page` renders a page with a coordinate grid; `crop` cuts a region — so figures from past papers no longer have to be screenshotted by hand. `.gitignore` ignores `figs/`.

## 2026-11-30
- **Mock exam**: an unfinished paper survives leaving the page (same questions, including generated ones, and the answers given so far — “Continue it” / “Discard it”); answers typed or selected but never checked are collected at hand-in instead of counting as unanswered; without `SITE.course.mock` the paper is split by past-paper marks (`focus` pct) when known; a notice when time is up.
- **Written answers (`rubric`)**: tick the marking points to get a score (pass mark `pass`, default 0.75; below it the question goes to the mistake bank); “📋 Copy for AI marking” builds a marking prompt; the AI report lists the latest written answers with their self-scores. Formulas from `addons/math-tex` keep their TeX source, so copied text shows `$…$` instead of run-together letters.
- **Past-paper figures**: `<img src="figs/q3.png">` with a path relative to the course folder is embedded by `build.py` as a `data:` URI (remote, missing or outside-folder images are refused; large ones warned); images fit the page and open full size on click; `class="paper"` frames a scan. `verify.py` fails on an image that does not load and warns on missing `alt`. SKILL.md: crop the original figure into the page, and check every element of a redrawn figure against it.
- `verify.py`: the save-code check no longer fails falsely on a course without questions.

## 2026-11-29
- **Save & storage hardening**: fixed `saveMerge` so unset `SAVE_KEEP` / `tm:*` preferences are never imported, timestamped `{ t }` objects in custom keys resolve newest-wins, and resolved mistakes do not resurrect from older saves; `replace` now preserves `tm:*` timers; `saveBoot` and `saveParse` validate `fmt` as integer `>= 1` and avoid stamping `_meta.fmt` on failed migration; `LS.set` surfaces an on-page warning when storage fails or is full.
- **Cross-discipline engine support**: configurable code highlighter (`SITE.course.codeLang`: `cpp` | `python` | `js` | `java` | `sql` | `plain`) and `aiReport()` fence language; `textCloze` widget for non-code blanks; `rubric` self-graded short-answer/proof question type (`model` + `rubric` checklist + "Don't know"); optional `langs` / `langLabels` for single-language courses; `TL(en, zh)` + `SITE.onLang` eliminating mixed-language `<select>` options; Chinese length check (`> 22` chars) in `T()`.
- **Offline math add-on & general demo**: added zero-dependency `addons/math-tex/` (`M(tex)` / `MD(tex)` TeX-to-MathML) and `examples/demo-general/` (Calculus & Quantitative Reasoning); decoupled `templates/course/` from C++.
- **Build, verify & CI**: `build.py` requires `version`, resolves `addons/` from the repo root, blocks placeholder `course.id` and external `<script>`/`<link>`/`<img>` tags; `verify.py` falls back to an installed Chrome or Edge, adds `--prev` ID-drift checks, `--allow-template`, all-route language checks, expanded `<details.rv>` 375px width checks, interactive smoke tests, and conflict-merge tests; added `tests/` (`test_engine.mjs`, `test_cli.py`), `.github/workflows/ci.yml`, `CONTRIBUTING.md`, and `docs/ARCHITECTURE.md`.
- **Fixes on top**: code without `codeLang` is highlighted as C++ again (older courses lost all highlighting), and `verify.py` warns when code is shown but `codeLang` is not set; `math-tex` knows `\mid`, `\vdash`, `\mathcal`, `\langle`… and shows an unknown command in red, which `verify.py` fails; `build.py` checks the syntax before writing the page and explains a missing `--out` value; `verify.py` reports pages built with an older engine instead of crashing.
- **Behaviour changes to know about**: `manifest.json` must have `version`; an import never brings device preferences (`lang`, `gloss`, `budget`, timers), even into an empty browser; in 双语 mode a short English label with a long Chinese text (over 22 characters) now puts the Chinese on its own line.

## 2026-11-25
- **Bilingual layout**: in 双语 mode the Chinese of any text over ~40 characters starts on its own line with a side bar, so it never runs on after the English. Headings and short labels stay inline.
- **💾 Save & load** (`#/save`): export progress as a save code (copy) or a `.txt` file and import it in another browser or device. Line 1 of the code shows the storage format, page version, export time, browser and OS, counts and a checksum; damaged or cut-off codes are refused. Import previews the save against the current data, merges (newest record wins) or replaces, writes all-or-nothing and can be undone.
- **Storage format version** (`SAVE_FMT`, `_meta`) with a migration hook, so later structure changes can upgrade old progress.
- **Page versions**: `manifest.json` `version` (major.minor) with `{version}` in title, brand and output name; `SITE.version` appears in save codes and the AI report.
- `verify.py` tests the save-code round trip, merge, undo and damaged codes on every build.
- New `references/design.md`: where progress lives, why question ids must only be appended, save-code format, version rules.

## 2026-11-24
- Initial public release.
