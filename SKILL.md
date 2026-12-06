---
name: study-site-builder
description: Turn a course's lecture slides into one interactive, bilingual (English/中文) single-file HTML study site with visual explanations, many exercise types, a mistake bank and a mock exam. Use when a student asks to make a review/study webpage from slides, notes or a syllabus for an exam.
---

# Study Site Builder

Build ONE self-contained HTML file (works offline, double-click to open, can be sent to classmates) that teaches a course from its slides and drills the student until the exam. The engine, build script, quality gate, a template course, an add-on for algorithm courses and a complete demo course live in this repository. You write **course content files**; the engine does navigation, language switching, quizzes, storage, glossary and the mock exam.

The demo course (`examples/demo-sorting/`, built page at `docs/index.html`) is the minimum quality bar. Before writing a new course, open its built page and read `paper.js` and one chapter file. A real course has more chapters and more custom visuals (see the widget ideas in `references/authoring.md`), but every chapter must be at least this good.

## 0. Get the engine

The skill needs the files next to this SKILL.md (`engine/`, `scripts/`, `templates/`, `examples/`). If you only have SKILL.md:
1. Look for a local folder named `study-site-builder`, or
2. Clone it: `git clone https://github.com/ZengRuizu/study-site-builder` (read only — never commit or push to it), or
3. Ask the student to attach the repository as a zip.
Do not rebuild the engine from scratch.

Tools needed: Python 3, Node (for `node --check`, optional), Playwright + Chromium for the quality gate (`pip install playwright && python3 -m playwright install chromium`). If Playwright cannot run, do the manual checklist in `references/quality.md`.

## 1. Ask before building (one round, short)

Ask only what changes the build. Typical set:
- Exam date/time (→ `SITE.course.examDate`, drives the 📅 Today list on the home page) and exact scope (which chapters/topics). Which question formats appear (MCQ, short answer, code tracing, writing code)? If unknown, cover all.
- Sources: slides only, or also past papers / lab sheets / tutorial answers? **Did the lecturer say anything about the exam** (revision lecture, announcement, what is in or out, format, allowed materials)? Ask for it word for word.
- Language mode default: English, 中文, or both (all three are always available via the toggle).
- Delivery: chapter by chapter (default) or all at once; where to save (a subfolder of the course folder).
- Anything they already find hard.
If the student is not there to answer, take sensible defaults, write them at the top of your reply, and continue.

## 2. Read the slides properly

- **The lecturer's own exam briefing outranks everything else** — past-paper patterns, the textbook and your own judgement. Topics they said are not examined become `skip` (still reachable, clearly labelled); topics they stressed become `must` even if past papers gave them few marks; a stated format (number of questions, sections, marks, open/closed book) is the format of the mock exam. When the briefing and the past papers disagree, follow the briefing and tell the student. A briefing that arrives after the site is built is a reason to update `focus` and deliver a new version.
- **Write your findings down** in `<course folder>/notes/` as you read: `sources.md` (every file, its pages, what it covers), `briefing.md` (the lecturer's words, with where and when they were said), `conventions.md` (lecturer conventions, slide errors, assumed knowledge), `blueprint.md` (past-paper analysis and marks per chapter). The next session — or a helper agent — continues from these notes instead of re-reading everything. They are course material: never copy them into this repository.
- Extract text AND look at every page as an image. Many slides are diagrams, code screenshots or tables with no text layer; text extraction alone misses them.
- Record **the lecturer's conventions** — they override textbooks: algorithm variants (e.g. selection sort moves the largest to the end), counting rules (e.g. "a loop from a to b runs b−a+1 times"), notation, naming, exact definitions and lists ("7 key issues"). Questions must follow them.
- Record **slide errors** (wrong output, code that would not compile, an algorithm that loops forever on duplicates). Teach the correct version and add a "⚠️ the slide says X; actually Y; in the exam, follow your lecturer" box.
- Record **assumed knowledge** — things the slides use without teaching (e.g. `typedef`, named constants, enum, echo input, coupling). Each becomes a collapsed refresher.
- Record **hard English words** (above IELTS ~6.0 academic words + course terms) for the glossary.
- Run every code example and every numeric answer (Node, Python, g++ — whatever is available). Never trust mental arithmetic for an answer key.
- **Past papers, if given, are the most valuable source.** Extract every question (pages with scrambled fonts or scans must be read as images), then build: (1) a **blueprint** — sections, marks, which topic sits in which slot each year, recurring MCQ themes; (2) the full papers as quizzes with **verified keys** (simulate the exact code printed in the paper; check your simulator against any partial answers the paper prints); (3) **answer-sheet drills** that copy the booklet’s layout (trace templates, pass tables, step tables, partition blocks) with random data; (4) a **mock in the real format**; (5) **marks per chapter** counted question by question → `SITE.course.focus` (effort %, hours, must/skip sections, past questions per chapter — see `references/authoring.md`). Flag broken questions and say how to answer them.
- **Figures in past papers** (state diagrams, circuits, graphs, trees, tables, plots): the question is unanswerable if the figure is wrong. Cut the original out of the PDF yourself — `python3 scripts/pdf_figs.py find PAPER.pdf --out <course folder>/figs/` saves every embedded picture and vector drawing it finds (with its labels); for a scanned page, `page` renders it with a coordinate grid and `crop` cuts the region you read off. Look at every PNG it saved before using it. Show the figure with `<img class="paper" src="figs/2023-q3.png" alt="what it shows">` — the build embeds it, and the student can click it to see it full size. If you also redraw it (to make it interactive, or because the scan is unreadable), **check every element against the original, one by one, and write the checklist down before building**: every node/state and its label, every edge/arrow with its direction and label, start and accept/final markers, every number, axis label and unit, every table cell. A single missing transition or swapped label silently changes the answer. Keys for figure questions are computed from your redrawn data (simulate it), and the redraw is accepted only when that key matches the paper's own answer where one exists. Scans of real papers stay in the student's own course folder; never add them to this repository or its examples. **Also say in words what every figure shows** — `fig: [en, zh]` on the question (every node, edge, label and number when the figure carries the answer), or at least a real `alt`: “Copy for AI marking” and the progress report are plain text, so an undescribed figure is invisible to the AI that marks the answer. Automata drawn with `FA.svg` describe themselves.

## 3. Plan, then build chapter by chapter

Per chapter: list sections (follow the slide order, merge tiny ones, split huge ones), for each section choose the visual/interactive treatment and the question groups. Share the plan in a few lines, then build. Deliver after each chapter so the student can start studying and redirect early.

**Big courses — work in stages and try one chapter first.** When a course has more than about 6 chapters, more than about 150 slides, or several past papers, never build everything in one go:
1. **Blueprint** — read all sources, write `notes/`, and show the student a short plan: chapters with their share of marks and hours (`focus`), sections per chapter, which add-ons and custom widgets, what will be skipped and why. Wait for an OK if the student is there.
2. **Pilot chapter** — build the chapter worth the most marks completely (every requirement below, `verify.py` PASS, screenshots looked at) and deliver it as the first version. Ask the student to study with it for 20 minutes and say what to change. Fix the pattern now, while it is cheap — not after ten chapters copy it.
3. **The rest** — the remaining chapters; when time is short, in order of marks rather than slide order, each delivery a new version with stable question ids.
4. **Past papers and mock** — the past-paper section, the mock-exam split, a last review of `focus` against the briefing.
With 3 days or less to the exam: build the high-mark chapters well and leave low-mark chapters out (say so) rather than building everything thin.

**Splitting the work between helper agents.** One coordinator owns `manifest.json`, `course.js`, `glossary.js`, `refreshers.js`, `decks.js` and `notes/`; each helper writes only its own chapter file(s) (`chN.js`, its widgets and its bank), reads `notes/` and the pilot chapter first so every chapter looks and teaches the same way, and runs the build and `verify.py` on the whole course before handing back. The coordinator re-runs the gate itself and checks at least 5 answers per chapter against the sources — a helper's “PASS” is not evidence.

Optional add-ons live in `addons/` (e.g. `addons/cs-algorithms/` for sorting visualizers/simulators/answer sheets, `addons/math-tex/` for offline `M(tex)`/`MD(tex)` math formulas, `addons/cs-theory/` for finite automata — auto-drawn state diagrams, step-by-step runs, accept/reject drills, ε-closure and subset construction). List them first in `manifest.json` `files` as `"addons/..."` (resolved from the repository root even when your course lives outside the repo).

Files (copy `templates/course/` to `<course folder>/<Site>_src/` or similar):
```
manifest.json   title, brand, default lang, version (major.minor, required), output name (use {version}), ordered file list
course.js       SITE.course: id (unique storage namespace — never leave 'course-id' or change later), savePrefix, codeLang, langs, chapters, plan, notes, credits, mock split
glossary.js     SITE.GLOSS: english → 中文
refreshers.js   SITE.RVX.*: collapsed background-knowledge boxes
decks.js        DECK.bucket / flash / cloze / textCloze / judge: data for built-in practice widgets
ch1.js …        one file per chapter: SITE.chapter({...}), its custom widgets, SITE.bank('ch1', [...])
```
Build: `python3 scripts/build.py <course folder>` → `<course folder>/dist/<output>.html`.
API, widget catalog and question schema: `references/authoring.md`. Teaching and question design rules: `references/pedagogy.md`. Storage, save codes and version rules: `references/design.md` — read it before changing anything stored, any question id, or delivering an update.

## 4. Non-negotiable requirements

1. **One HTML file**, inline CSS/JS, no CDN, no network. Opens from `file://` on phone and laptop. **The HTML alone is the whole site** — `src/` is only for editing; never make the page load anything from it. When delivering, say plainly: “share only the .html”. Previews that do not run JavaScript (chat apps, cloud-drive/file apps, e-mail) show the engine’s built-in `<noscript>` notice telling the reader to open it in Chrome/Safari.
2. **Bilingual everywhere**: every visible string is an [English, 中文] pair; the top-bar toggle switches EN / 中文 / 双语 instantly; each question also has its own translate button. Keep the lecturer's English terms visible in the Chinese text (e.g. "栈 (stack)"). In 双语 mode the two languages must never run together: the engine's `T()` puts the Chinese of any text longer than ~40 characters on its own line, marked by a side bar (short labels and headings stay inline). Use `T()`/`P()`/`L()` for every visible string and never glue English and Chinese into one string yourself.
3. **Chapter → Section navigation** with progress; a section can be marked done.
4. **Every concept section** = big idea → picture or hands-on widget → short notes in the lecturer's words → refresher if needed → a check-yourself quiz. Text-only sections are a defect. Abstract ideas (data-structure families, recursion, complexity, pointers, sorting) need a visual or an interaction, not more paragraphs.
5. **Varied interaction**: step players, simulators the student drives, predict-then-reveal, drag/sort into buckets, flashcards, code/text cloze (`codeCloze` / `textCloze`), valid-or-error / true-or-false drills, self-graded `rubric` reasoning questions, tracing tables, random generators. Mix them; do not use only MCQs.
6. **Know-how, not just know-what**: for every syntax or algorithm the student must write, go up the ladder: anatomy (labelled parts) → fill the blanks → judge valid vs error → write it in a realistic task. Understanding what a feature is for is not the same as being able to write it.
7. **Every question has a "🤷 Don't know" button**. It reveals the explanation and counts as wrong, so the question enters the mistake bank. Never guess-to-pass.
8. **Explanations for every answer**, including why the tempting wrong option is wrong.
9. **Chapter test (`final` group) uses new variants** — new scenario, new numbers, new code — never word-for-word copies of section questions. The quality gate fails on copies.
10. **Random generators** for anything computable (traces, outputs, step counts, sort passes, Big-O of generated loops) so practice is unlimited.
11. **Mistake bank, mock exam (quick and full, timed, answers shown at the end), stats** — provided by the engine; make sure every built chapter has questions in the bank.
12. **Glossary**: every hard English word is underlined; tap → Chinese meaning, saved to the vocabulary list ("生词本").
13. **Refreshers are low-key**: collapsed by default, short, never in the way of the main path.
14. **Follow the lecturer**, flag slide errors, verify every answer by running code.
15. **Phone-friendly**: no horizontal scrolling at 375 px (wide tables and code scroll inside their own box).
16. **Progress is local and namespaced** (`course.id`), so several study sites on one computer do not overwrite each other. It must survive updates: `course.id` never changes, new questions are only appended (ids are positional), and the engine's 💾 Save & load page (`#/save`) moves progress to another browser or device with a checksummed save code. Rules: `references/design.md`.
17. **Past papers → blueprint, verified keys, same-format answer-sheet drills, a real-format mock, and an effort banner before every chapter** (how many hours, what is examined, what to skip — from counted marks). Tell the student honestly when a topic they worked on earned 0 marks in the papers.
18. **Progress that survives**: every question shows its own history (last results as dots, right/wrong counts, when) and a state — new / to review / mastered (last two attempts right); each quiz header counts the three states and offers “only not mastered”; practice widgets remember last and best score. Built into the engine — custom widgets with a score use `wRec(key, got, n)` + `wRecHTML(key)`.
19. **No content from later sections**: a section’s flashcards, sort-it games and quizzes only use what has been taught up to that point. Put mixed review decks at the end of the later chapter.
20. **Step-through controls never move away from the mouse**: use the engine’s `stepPlayer` (or wrap your own Next handler in `keepPos(button, fn)`), so content growing above the buttons does not push them down.
21. **Right/wrong must be readable without colour vision**: right = blue, wrong = red-orange (never green vs red), and every wrong mark also differs in shape — dashed thicker border, ✗ / line-through — so it is visible in any colour mode. The engine’s `--ok` / `--bad` variables and option/blank styles do this; custom widgets must use those variables and the same border styles.
22. **Hand-over to an AI tutor**: the page has a 🤖 “Hand over to AI” page (`#/ai`, linked in the sidebar, home and mistake bank) that copies one Markdown report: instructions for the AI, exam focus, progress per chapter and per question group, answer-sheet scores, and every not-mastered question with the correct answer and **what the student answered**. Nothing is uploaded. Engine built-in; set `SITE.course.ai` to replace the default instructions. When a student pastes such a report to you, analyse misconceptions from their wrong answers, weight by exam marks, and give an ordered plan plus a few new questions.
23. **Editable later**: content lives in small source files; anyone can change a question and rebuild.
24. **Versioned files**: `manifest.json` `version` is `major.minor` and appears in the file name and the top-left brand. Bump it on every delivery — +0.1 for a fix or small feature, +1 for new chapters, past papers or a changed structure — and move older files to `old_versions/`.

## 5. Quality gate (every build)

```
python3 scripts/build.py <course folder>
python3 scripts/verify.py <course folder>/dist/<output>.html --shots /tmp/shots
# updating a course that was delivered before: also compare with the last delivered page, so no question id changed meaning
python3 scripts/verify.py <course folder>/dist/<new>.html --prev <last delivered>.html
```
`verify.py` must print `RESULT: PASS` — it also fails a page that tries to reach the internet. Treat its WARN lines about missing explanations (`e`) and English-only text in 中文 mode as defects: fix them before delivery. Then look at the screenshots of the sections you changed (desktop and phone) — a layout that passes the script can still be ugly or confusing. Fix WARN lines unless there is a reason. Also click through one quiz in each language mode. The manual checklist is in `references/quality.md`.

## 6. Deliver

- Put the built HTML where the student asked, plus the source folder next to it, with the new version number in its name (older versions into `old_versions/`). Say how to rebuild.
- Tell the student (and anyone they share it with): opening the new file **in the same Chromium browser** keeps progress automatically; in Firefox or for another browser/device use 💾 Save & load.
- Tell the student in one or two lines what is new, what to do first, and any slide errors you found.
- Do not copy slide PDFs into any repository (copyright and size). Paraphrase slides; short code examples are fine.
- If the student asked for version control: give them the git commands (explain each command and option) and let them commit and push themselves, with their own identity. Do not add AI co-author trailers unless they ask.
