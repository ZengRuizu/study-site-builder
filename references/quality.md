# Quality checklist

Run `scripts/verify.py` first (`--prev OLD.html` when updating an existing course). It checks automatically (via Playwright; an installed Chrome or Edge is used when Playwright's Chromium is not downloaded):
- valid `course.id` (not `'course-id'`/`'site'`) and `SITE.version`
- no JavaScript error or `"Widget error"` on any page, in any configured language mode
- no external / non-inline runtime assets (`<script src>`, `<link rel=stylesheet>`, non-`data:` `<img>`)
- every image loads; images without `alt` text are a warning
- no text is invisible: text colour (almost) equal to its background fails, in the light and in the dark theme
- no network request at all while the page is used (verify blocks and reports any)
- every question has an explanation; in 中文 mode no question, option pair, explanation, paragraph or heading is English only (verify warns)
- no horizontal scrolling at 375 px (both collapsed and with `<details.rv>` expanded)
- every question (including inside Mock exam) has the "Don't know" button
- interactive smoke tests (Don't know recording, Mock exam submit, widget button clicks)
- question bank: valid answer indexes, non-empty fill/rubric answers, unique ids, generators run 200× without throwing
- chapter test has no duplicates of section/other-bank questions (EN/ZH/code) or self-duplicates; warns under 8 chapter-test questions
- save-code round-trip, conflict merge, `SAVE_KEEP`/`tm:*` protection, undo, and error-path rejection
- warns on text-only sections and long sections without a widget

Also run repository unit tests: `node --test tests/test_engine.mjs` and `python3 -m unittest discover -s tests`.

Then check by eye (screenshots from `--shots`, or open the page):
- [ ] Every section you changed: looks clean on desktop and phone; nothing overlaps; diagrams readable at phone width.
- [ ] Switch EN → 中文 → 双语 on a page with widgets and a quiz: all labels switch, no untranslated English in 中文 mode except technical terms.
- [ ] In 双语 mode no paragraph, note, card or widget message runs the Chinese on in the same line after the English: the Chinese of every long text starts on its own line (side bar).
- [ ] Answer one question right, one wrong, one "Don't know": feedback and explanation appear; the wrong ones appear in Mistakes.
- [ ] Each widget you added: press every button; reset works; edge input (empty, very large, duplicates) does not break it.
- [ ] Every numeric answer and code output was produced by running code, not by hand.
- [ ] Lecturer conventions followed; slide errors flagged with the correct version.
- [ ] Glossary underlines hard words; tapping one shows Chinese and adds it to 生词本.
- [ ] Mock exam (quick) starts, the timer runs, submit shows the score and answers.
- [ ] Home page plan and chapter list match the exam scope.
- [ ] Answer a question, leave the page, come back: its history dots and state are still there.
- [ ] Click Next on a step-through widget several times: the button stays at the same screen position.
- [ ] Each section’s decks and quizzes only cover what has been taught so far.
- [ ] Answer a few questions wrong, open 🤖 Hand over to AI and copy: the report lists them with the student’s answer and the correct one.
- [ ] Updating a site: `course.id` unchanged, new questions only appended, `version` bumped in the manifest. Open the previous file, answer a question, then open the new file in the same browser: the record is still there. On 💾 Save & load, export, open in a fresh browser profile, import: the counts match (`verify.py` also tests the round trip).
- [ ] Mark some answers wrong and look at the screenshot in greyscale: wrong cells must still stand out (dashed border / ✗ / line-through), not only by colour.

If Playwright is unavailable: run `node --check` on the built file's scripts (build.py does this), open the page in a browser yourself if you can, and ask the student to open it and report anything broken.
