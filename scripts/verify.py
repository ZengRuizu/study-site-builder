#!/usr/bin/env python3
"""Quality gate for a built study page. Run it after every build; deliver only when it passes.

Usage:
    python3 scripts/verify.py <built.html> [--shots DIR] [--prev OLD.html] [--allow-template]

Needs Playwright (`pip install playwright`) and a Chromium browser: Playwright's own
(`python3 -m playwright install chromium`) or an installed Chrome / Edge, which is used automatically.

What it checks (exit code 1 if any FAIL):
  FAIL  course.id missing/placeholder ('course-id'/'site' unless --allow-template) or missing SITE.version
  FAIL  JavaScript errors or Widget errors on any page, in any configured language mode
  FAIL  external / non-inline runtime assets (<script src>, <link rel=stylesheet>, non-data <img>, etc.)
  FAIL  any network request while the page is used (fetch, XHR, fonts, images …) — the page must work offline
  FAIL  horizontal scrolling at phone width (375 px) on any page (collapsed or expanded <details.rv>)
  FAIL  question-bank problems: bad answer index, empty fill/rubric answer, duplicate ids,
        a random generator that throws or returns an invalid question
  FAIL  chapter-test ('final') repeating section/other-bank questions or self-duplicating
  FAIL  a question without the "Don't know" button (including inside mock exam)
  FAIL  interaction smoke tests (Don't know recording, answers kept after “Mark as done” and after coming back,
        mock exam submit, widget buttons, keepPos)
  FAIL  save code round-trip, conflict merge, SAVE_KEEP/tm:* protection, resolved-mistake non-resurrection,
        undo, newer/other/invalid-fmt rejection, and damaged/cut-off checksum refusal
  FAIL  question id stability regression when --prev OLD.html is passed
  FAIL  text that cannot be seen: its colour is (almost) the same as its background, in the light or the dark theme
  WARN  a built chapter with fewer than 8 chapter-test ('final') questions (unless --allow-template)
  WARN  a section with no widget AND no quiz (text only)
  WARN  a text-heavy section (> 450 words) with no widget
  WARN  generated random questions whose options repeat
  WARN  questions without an explanation (e)
  WARN  questions whose Chinese is missing or just a copy of the English, and sections that are still
        mostly English in 中文 mode (when the course offers 中文)
With --shots DIR it also saves a desktop and a phone screenshot of every page for visual review.
"""
import json
import os
import pathlib
import re
import sys

if hasattr(sys.stdout, 'reconfigure'):   # Windows consoles default to a legacy code page
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    sys.exit("Playwright missing. Install it once:\n"
             "    pip install playwright\n"
             "    python -m playwright install chromium   (skip this line if Chrome or Edge is installed)")

# browsers already on the machine, tried when Playwright's own Chromium is not downloaded
CHROME_CANDIDATES = [
    "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/microsoft-edge",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
]


def launch(p):
    """Playwright's Chromium → installed Chrome / Edge (channel) → known install paths."""
    tries = [{}, {"channel": "chrome"}, {"channel": "msedge"}]
    tries += [{"executable_path": c} for c in CHROME_CANDIDATES if os.path.exists(c)]
    last = None
    for t in tries:
        try:
            return p.chromium.launch(args=["--no-sandbox"], **t)
        except Exception as e:   # this browser is not available — try the next one
            last = e
    sys.exit(f"No browser found for the check. Install Chrome or Edge, or run: python -m playwright install chromium\n({last})")


def watch_network(page, log):
    """Record and block every request that would leave the computer (the page must be fully offline)."""
    page.on("request", lambda r: log.append(r.url) if not re.match(r"^(file|data|blob|about|chrome|devtools):", r.url) else None)
    page.route(re.compile(r"^(https?|wss?|ftp)://"), lambda route: route.abort())


# text whose colour is (almost) the background colour — e.g. a dark --code-bg chip with the normal ink colour
LOW_CONTRAST_JS = r"""() => {
  const rgba = s => { const m = s.match(/[\d.]+/g) || []; return m.length < 3 ? null : [+m[0], +m[1], +m[2], m.length > 3 ? +m[3] : 1]; };
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const bgOf = el => { for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.backgroundImage !== 'none') return null; const c = rgba(cs.backgroundColor); if (c && c[3] > 0.5) return c; } return [255, 255, 255, 1]; };
  const bad = [];
  document.querySelectorAll('#page *').forEach(el => {
    if (el.closest('svg') || !el.offsetWidth || !el.offsetHeight) return;
    const own = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim(); if (!own) return;
    const cs = getComputedStyle(el); if (cs.visibility !== 'visible' || +cs.opacity < 0.3) return;
    const fg = rgba(cs.color), bg = bgOf(el); if (!fg || !bg || fg[3] < 0.5) return;
    const a = lum(fg), b = lum(bg), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (ratio < 1.6) bad.push(own.slice(0, 30));
  });
  return bad;
}"""


def arg_value(args, flag):
    if flag not in args:
        return None
    k = args.index(flag) + 1
    if k >= len(args) or args[k].startswith("--"):
        sys.exit(f"{flag} needs a value")
    return args[k]


def main():
    args = sys.argv[1:]
    if not args:
        sys.exit(__doc__)
    path = os.path.abspath(args[0])
    shots = arg_value(args, "--shots")
    prev_path = arg_value(args, "--prev")
    prev_path = os.path.abspath(prev_path) if prev_path else None
    allow_template = "--allow-template" in args
    if shots:
        os.makedirs(shots, exist_ok=True)
    url = pathlib.Path(path).as_uri()
    fails, warns = [], []

    with sync_playwright() as p:
        b = launch(p)
        pg = b.new_page(viewport={"width": 1280, "height": 900})
        errs, net = [], []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        watch_network(pg, net)
        pg.goto(url)
        pg.wait_for_timeout(400)
        if errs:
            fails.append(f"JS error on load: {errs[:3]}")
        routes = pg.evaluate("SITE.chapters.flatMap(c => (c.sections||[]).map(s => c.id + '/' + s.id))")
        routes = [""] + routes + ["mistakes", "mock", "vocab", "ai", "save"]

        # ---- course metadata + question bank (static + generated) ----
        bank = pg.evaluate("""() => {
          const bad = [], gw = [];
          const cid = SITE.course && SITE.course.id;
          if (!cid || cid === 'site') bad.push('course.id missing or default "site"');
          if (!SITE.version) bad.push('SITE.version is missing');
          const langs = typeof allowedLangs === 'function' ? allowedLangs() : ['en', 'both', 'zh'], wantZh = langs.includes('zh') || langs.includes('both');
          const noE = new Set(), noZh = new Set();
          const strip = s => String(s == null ? '' : s).replace(/<[^>]+>/g, ' ').replace(/&[#a-z0-9]+;/gi, ' ');
          const engOnly = s => (strip(s).match(/[a-z]{2,}/gi) || []).length >= 3 && !/[\u4e00-\u9fff]/.test(strip(s));   // a phrase, not a name like Classname.cpp or Big-O
          const zhMissing = x => Array.isArray(x) ? x.length < 2 || !strip(x[1]).trim() || (x[1] === x[0] && engOnly(x[0])) : engOnly(x);
          const chk = (q, id) => {
            if (!q.q || q.q.length !== 2) bad.push(id + ': question text must be [en, zh]');
            const ex = Array.isArray(q.e) ? q.e[0] : q.e;
            if (q.t !== 'rubric' && !strip(ex).trim()) noE.add(id);
            if (wantZh && (zhMissing(q.q) || (q.e && zhMissing(q.e)) || (q.model && zhMissing(q.model)) || (q.o || []).some(o => Array.isArray(o) && zhMissing(o)))) noZh.add(id);
            if (q.t === 'mcq') { if (!(q.a >= 0 && q.a < q.o.length)) bad.push(id + ': answer index out of range'); }
            else if (q.t === 'multi') { if (!Array.isArray(q.a) || !q.a.every(i => i >= 0 && i < q.o.length)) bad.push(id + ': bad multi answer'); }
            else if (q.t === 'fill') { if (!q.a || !q.a.length || !String(q.a[0]).trim()) bad.push(id + ': empty fill answer'); }
            else if (q.t === 'rubric') { if (!q.model && !(q.rubric && q.rubric.length)) bad.push(id + ': rubric question needs model or rubric'); }
            else bad.push(id + ': unknown type ' + q.t);
          };
          let fixed = 0, gens = 0;
          SITE.allQs().forEach(q => {
            if (q.t === 'gen') { gens++; for (let k = 0; k < 200; k++) { let x; try { x = q.make(); } catch (e) { bad.push(q.id + ': generator throws ' + e.message); break; } chk(x, q.id);
                if (x.t === 'mcq' && new Set(x.o.map(o => JSON.stringify(o))).size !== x.o.length) gw.push(q.id); } }
            else { fixed++; chk(q, q.id); } });
          const ids = SITE.allQs().map(q => q.id);
          const norm = s => String(s || '').replace(/<[^>]+>/g, '').toLowerCase().replace(/\\s+/g, ' ').trim();
          const sig = q => norm(q.q && q.q[0]) + '||' + norm(q.q && q.q[1]) + '||' + (q.code || '');
          const dups = [], finals = {};
          const nonFinals = SITE.allQs().filter(q => q.g !== 'final' && q.t !== 'gen');
          Object.entries(SITE.banks).forEach(([ch, qs]) => {
            const fin = qs.filter(q => q.g === 'final');
            finals[ch] = fin.length;
            const seenFin = new Set();
            fin.forEach(f => {
              const s0 = norm(f.q[0]) + '||' + (f.code || '');
              const s1 = norm(f.q[1]) + '||' + (f.code || '');
              if (nonFinals.some(r => (norm(r.q[0]) + '||' + (r.code || '') === s0) || (norm(r.q[1]) + '||' + (r.code || '') === s1))) dups.push(f.id);
              const sf = sig(f);
              if (seenFin.has(sf)) dups.push(f.id + ' (self-dup)');
              seenFin.add(sf);
            });
          });
          const built = SITE.chapters.filter(c => !c.soon).map(c => c.id);
          const F = SITE.course.focus, fw = [];
          if (F && F.chapters) {
            const tot = Object.values(F.chapters).reduce((x, f) => x + (f.pct || 0), 0) + (F.extra || []).reduce((x, f) => x + (f.pct || 0), 0);
            if (Math.abs(tot - 100) > 1) fw.push('focus percentages add up to ' + tot + ', not 100');
            Object.entries(F.chapters).forEach(([id, f]) => { const ch = SITE.chapters.find(c => c.id === id);
              if (!ch) fw.push('focus for unknown chapter ' + id);
              else Object.keys(f.sec || {}).forEach(k => { if (!ch.sections.some(x => x.id === k)) fw.push(id + ': focus.sec names unknown section ' + k); }); });
          }
          const qSnap = SITE.allQs().map(q => ({ id: q.id, q0: norm(q.q && q.q[0]), auto: !!q._autoId }));
          return { cid, fixed, gens, bad: [...new Set(bad)], genWarn: [...new Set(gw)], dupIds: ids.length - new Set(ids).size, dups: [...new Set(dups)], finals, built, fw, qSnap, langs, noE: [...noE], noZh: [...noZh] };
        }""")
        if bank["cid"] == "course-id" and not allow_template:
            fails.append("bank: course.id is still template placeholder 'course-id'")
        fails += [f"bank: {x}" for x in bank["bad"][:20]]
        if bank["dupIds"]:
            fails.append(f"bank: {bank['dupIds']} duplicate question ids")
        if bank["dups"]:
            fails.append(f"chapter test repeats section/other-bank questions or self-duplicates: {bank['dups']}")
        if not allow_template:
            for ch in bank["built"]:
                if bank["finals"].get(ch, 0) < 8:
                    warns.append(f"{ch}: only {bank['finals'].get(ch, 0)} chapter-test ('final') questions (aim for 8+)")
        warns += [f"focus: {x}" for x in bank["fw"]]
        if bank["genWarn"]:
            warns.append(f"generators with repeated options: {bank['genWarn']}")
        if bank["noE"]:
            warns.append(f"{len(bank['noE'])} question(s) without an explanation (e) — say why the answer is right and the tempting option wrong: {bank['noE'][:8]}")
        if bank["noZh"]:
            warns.append(f"{len(bank['noZh'])} question(s) with English-only text where 中文 is expected (question, options, explanation or model answer): {bank['noZh'][:8]}")

        # ---- optional previous-build positional ID stability check ----
        if prev_path:
            prev_pg = b.new_page(viewport={"width": 1280, "height": 900})
            prev_pg.goto(pathlib.Path(prev_path).as_uri())
            prev_pg.wait_for_timeout(300)
            prev_snap = prev_pg.evaluate("SITE.allQs().map(q => ({ id: q.id, q0: String((q.q && q.q[0]) || '').replace(/<[^>]+>/g, '').toLowerCase().replace(/\\s+/g, ' ').trim() }))")
            cur_map = {q["id"]: q["q0"] for q in bank["qSnap"]}
            for pq in prev_snap:
                if pq["id"] not in cur_map:
                    fails.append(f"id-stability: question '{pq['id']}' existed in {os.path.basename(prev_path)} but was removed")
                elif cur_map[pq["id"]] != pq["q0"] and pq["q0"] != "":
                    fails.append(f"id-stability: question '{pq['id']}' changed text vs previous build (possible mid-bank insertion/reordering)")

        # ---- every page, desktop ----
        code_pages = 0
        for r in routes:
            errs.clear()
            pg.evaluate(f"location.hash = '#/{r}'")
            pg.wait_for_timeout(250)
            info = pg.evaluate("""() => {
              const page = document.getElementById('page');
              const werr = [...page.querySelectorAll('.warn')].filter(x => x.textContent.includes('Widget error')).map(x => x.textContent.slice(0, 120));
              const qs = page.querySelectorAll('.q').length, dk = page.querySelectorAll('.q .dk').length;
              const widgets = page.querySelectorAll('.wmount').length, quizzes = page.querySelectorAll('.quizmount').length;
              const badAssets = [...document.querySelectorAll('img[src],script[src],link[rel=stylesheet][href],audio[src],video[src],iframe[src]')].map(el => el.getAttribute('src') || el.getAttribute('href')).filter(u => u && !/^(data:|blob:|#)/.test(u));
              const clone = page.cloneNode(true);
              clone.querySelectorAll('.wmount,.quizmount,.rv,.done-row,.navbtns,.crumb').forEach(x => x.remove());
              if (clone.querySelector('.en')) clone.querySelectorAll('.zh').forEach(x => x.remove());
              const txt = clone.textContent.trim();
              const latin = txt.split(/\\s+/).filter(Boolean).length;
              const cjk = (txt.match(/[\\u4e00-\\u9fff]/g) || []).length;
              const words = Math.max(latin, Math.round(cjk / 2));
              const merr = page.querySelectorAll('merror').length, codes = page.querySelectorAll('pre.code').length;
              const imgs = [...page.querySelectorAll('img')], brokenImg = imgs.filter(i => i.complete && !i.naturalWidth).length, noAlt = imgs.filter(i => !(i.getAttribute('alt') || '').trim()).length;
              return { werr, qs, dk, widgets, quizzes, words, badAssets, merr, codes, brokenImg, noAlt };
            }""")
            name = r or "home"
            unseen = pg.evaluate(LOW_CONTRAST_JS)
            if unseen:
                fails.append(f"{name}: {len(unseen)} piece(s) of text are invisible in the light theme (text colour ≈ background, e.g. {unseen[:3]}) — when you use --code-bg also set color: var(--code-ink)")
            if errs:
                fails.append(f"{name}: JS error {errs[:2]}")
            if info["werr"]:
                fails.append(f"{name}: {info['werr']}")
            if info["merr"]:
                fails.append(f"{name}: {info['merr']} math formula(s) with an unknown TeX command (shown in red)")
            code_pages += 1 if info["codes"] else 0
            if info["brokenImg"]:
                fails.append(f"{name}: {info['brokenImg']} image(s) do not load")
            if info["noAlt"]:
                warns.append(f"{name}: {info['noAlt']} image(s) without alt text — say what the figure shows (helps search and the AI report)")
            if info["badAssets"]:
                fails.append(f"{name}: external/non-inline assets break offline single-file: {info['badAssets'][:3]}")
            if info["qs"] != info["dk"]:
                fails.append(f"{name}: {info['qs'] - info['dk']} question(s) without the Don't-know button")
            if "/" in r:
                if info["widgets"] == 0 and info["quizzes"] == 0:
                    warns.append(f"{name}: text only — add a widget or a quiz")
                elif info["widgets"] == 0 and info["words"] > 450:
                    warns.append(f"{name}: {info['words']} words and no widget — add a picture or interaction")
            if shots:
                pg.screenshot(path=os.path.join(shots, (name.replace('/', '_')) + "_desktop.png"), full_page=True)

        new_engine = pg.evaluate("[typeof saveWriteAll, typeof saveParse, typeof saveMerge, typeof savePrefix].every(t => t === 'function')")
        if not new_engine:
            warns.append("page was built with an older engine (no save codes): interaction and save-code checks skipped — rebuild it with the current engine")
        if code_pages and not pg.evaluate("!!(SITE.course && SITE.course.codeLang)"):
            warns.append(f"{code_pages} page(s) show code but SITE.course.codeLang is not set (highlighted as C++) — set it in course.js")
        # ---- interactive smoke tests: Don't know, Mock exam, and widget controls ----
        if new_engine:
            ix_errs = []
            pg.on("pageerror", lambda e: ix_errs.append(str(e)))
            ix_bad = pg.evaluate("""async () => {
              const bad = [];
              const firstStatic = SITE.allQs().find(q => q.t !== 'gen');
              if (firstStatic) {
                const sec = SITE.chapters.flatMap(c => (c.sections || []).map(s => ({ ch: c.id, s: s.id }))).find(x => x.ch === firstStatic.ch);
                if (sec) {
                  location.hash = '#/' + sec.ch + '/' + sec.s;
                  await new Promise(r => setTimeout(r, 150));
                  const dkBtn = document.querySelector('#page .q .dk');
                  if (dkBtn) {
                    dkBtn.click();
                    if (!document.querySelector('#page .q.wrong .fb.no')) bad.push('clicking Don\\'t know did not mark question wrong');
                    const db = document.getElementById('donebtn');
                    if (db && typeof qmem === 'function') {   // marking the section done must not wipe the answers on the page
                      db.click(); await new Promise(r => setTimeout(r, 80));
                      if (!document.querySelector('#page .q .fb')) bad.push('clicking “Mark this section as done” wiped the answers on the page');
                      db.click(); location.hash = '#/'; await new Promise(r => setTimeout(r, 80)); location.hash = '#/' + sec.ch + '/' + sec.s; await new Promise(r => setTimeout(r, 150));
                      if (!document.querySelector('#page .q .fb')) bad.push('answers in a section quiz are not shown again after leaving and coming back');
                      sessionStorage.clear();
                    }
                  }
                }
              }
              // 📅 Today: with an exam date 5 days away the home page lists tasks; the date input works
              if (typeof dayKey === 'function') { const keep = [LS.get('examdate', null), LS.get('today', null)], d = new Date(); d.setDate(d.getDate() + 5);
                LS.set('examdate', dayKey(d)); LS.set('today', null); location.hash = '#/mistakes'; await new Promise(r => setTimeout(r, 80)); location.hash = '#/'; await new Promise(r => setTimeout(r, 150));
                if (!document.querySelector('#page .today')) bad.push('home: no 📅 Today card');
                else if (!document.querySelector('#page #examdate')) bad.push('home: Today card has no exam-date input');
                else if (studyQueue(99).length && !document.querySelectorAll('#page .today li').length) bad.push('home: Today lists no task although sections are left');
                LS.set('examdate', keep[0]); LS.set('today', keep[1]); }
              // written answer: compare → tick marking points → record; a low score must land in the mistake bank
              const rq = SITE.allQs().find(q => q.t === 'rubric' && q.rubric && q.rubric.length && q.g !== 'final');
              if (rq) {
                const sec = SITE.chapters.find(c => c.id === rq.ch);
                for (const s of (sec ? sec.sections : [])) {
                  location.hash = '#/' + rq.ch + '/' + s.id; await new Promise(r => setTimeout(r, 120));
                  const el = [...document.querySelectorAll('#page .q')].find(e => e.querySelector('.ans-ta') && !e.dataset.done);
                  if (!el) continue;
                  el.querySelector('.ans-ta').value = 'test answer'; el.querySelector('.chk').click();
                  const rec = el.querySelector('.rb-rec'), ai = el.querySelector('.rb-ai');
                  if (!ai) bad.push('written answer: no "Copy for AI marking" button');
                  if (rec) { rec.click(); if (!el.dataset.done || !el.classList.contains('wrong')) bad.push('written answer: recording a score of 0 did not mark it wrong'); }
                  else if (el.querySelectorAll('.rb-pt').length) bad.push('written answer: marking points shown but no "Record my score" button');
                  break;
                }
              }
              // mock exam start + verify .dk on every generated/static question + submit
              location.hash = '#/mock';
              await new Promise(r => setTimeout(r, 150));
              const startBtn = document.querySelector('#page [data-p="quick"]');
              if (startBtn) {
                startBtn.click();
                await new Promise(r => setTimeout(r, 150));
                const mQs = document.querySelectorAll('#mockarea .q').length;
                const mDk = document.querySelectorAll('#mockarea .q .dk').length;
                if (mQs > 0 && mQs !== mDk) bad.push('mock exam has questions without Don\\'t know');
                // leave the page and come back: the unfinished paper must be offered and restored with its answers
                const qsNow = () => [...document.querySelectorAll('#mockarea .q')];
                const firstMcq = qsNow().findIndex(q => q.querySelector('.opt') && !q.querySelector('.chk'));
                if (firstMcq >= 0) qsNow()[firstMcq].querySelector('.opt').click();
                const texts = qsNow().map(q => q.querySelector('.qtext').textContent);
                location.hash = '#/'; await new Promise(r => setTimeout(r, 120)); location.hash = '#/mock'; await new Promise(r => setTimeout(r, 150));
                const res = document.querySelector('#mkres');
                if (mQs > 0 && !res && SAVE_KEEP.includes('mock')) bad.push('unfinished mock exam was not offered after leaving the page');
                if (res) {
                  res.click(); await new Promise(r => setTimeout(r, 150));
                  if (JSON.stringify(qsNow().map(q => q.querySelector('.qtext').textContent)) !== JSON.stringify(texts)) bad.push('resumed mock exam shows different questions');
                  if (firstMcq >= 0 && !qsNow()[firstMcq].dataset.done) bad.push('resumed mock exam lost a saved answer');
                  const fill = qsNow().find(q => q.querySelector('input.ans') && !q.dataset.done);
                  if (fill) fill.querySelector('input.ans').value = 'x';
                  const sub = document.querySelector('#mockarea > .row > .btn.pri');
                  if (sub) { sub.click(); sub.click(); }
                  if (fill && /Not answered/.test(fill.querySelector('.res').textContent)) bad.push('mock exam: a typed fill answer without Check counted as not answered');
                  if (!document.querySelector('#mockarea > .card')) bad.push('mock exam submit did not show result card');
                  if (LS.get('mock', null)) bad.push('mock exam still stored after hand-in');
                }
              }
              // click widget controls across sections
              for (const ch of SITE.chapters) {
                for (const s of (ch.sections || [])) {
                  location.hash = '#/' + ch.id + '/' + s.id;
                  await new Promise(r => setTimeout(r, 80));
                  for (const b of document.querySelectorAll('#page .w [data-a="next"], #page .w .fl, #page .w .ck, #page .w [data-v]')) {
                    try { b.click(); } catch (e) { bad.push(ch.id + '/' + s.id + ': widget click threw ' + e.message); }
                  }
                  const werr = [...document.querySelectorAll('#page .warn')].filter(x => x.textContent.includes('Widget error'));
                  if (werr.length) bad.push(ch.id + '/' + s.id + ': widget error after click');
                }
              }
              saveWriteAll({}); localStorage.removeItem(savePrefix() + '_undo'); localStorage.removeItem(savePrefix() + '_meta');
              return bad;
            }""")
            if ix_errs:
                fails.append(f"interaction smoke test JS error: {ix_errs[:2]}")
            fails += [f"interaction: {x}" for x in ix_bad]

        # ---- dark theme: the same invisible-text check ----
        pg.emulate_media(color_scheme="dark")
        for r in routes:
            pg.evaluate(f"location.hash = '#/{r}'")
            pg.wait_for_timeout(120)
            unseen = pg.evaluate(LOW_CONTRAST_JS)
            if unseen:
                fails.append(f"{r or 'home'}: {len(unseen)} piece(s) of text are invisible in the dark theme (text colour ≈ background, e.g. {unseen[:3]})")
        pg.emulate_media(color_scheme="light")

        # ---- all configured language modes across ALL routes ----
        for lang in bank["langs"]:
            errs.clear()
            pg.evaluate(f"setLang('{lang}')")
            for r in routes:
                pg.evaluate(f"location.hash = '#/{r}'")
                pg.wait_for_timeout(80)
                has_werr = pg.evaluate("[...document.querySelectorAll('#page .warn')].some(x => x.textContent.includes('Widget error'))")
                if has_werr:
                    fails.append(f"language mode {lang} on {r or 'home'}: Widget error")
                if lang == "zh" and "/" in r:   # 中文 mode: visible paragraphs, list items, question stems and headings that are still English only (options are checked per question; code is skipped)
                    zh = pg.evaluate("""() => [...document.querySelectorAll('#page p, #page li, #page .qtext, #page h2, #page h3')]
                      .filter(e => e.offsetParent !== null && !e.closest('pre, code, .mono, svg, .code, .wmount'))
                      .map(e => { const c = e.cloneNode(true); c.querySelectorAll('pre, code, .mono, .code, .en').forEach(x => x.remove()); return c.textContent; })
                      .filter(t => (t.match(/[A-Za-z]{2,}/g) || []).length >= 6 && (t.match(/[;=(){}<>]/g) || []).length < 3 && !/[一-鿿]/.test(t)).map(t => t.trim().slice(0, 50))""")
                    if zh:
                        warns.append(f"{r}: {len(zh)} paragraph(s)/question(s) still English-only in 中文 mode, e.g. {zh[0]!r} — fill in the zh half of the [en, zh] pair")
            if errs:
                fails.append(f"language mode {lang}: JS errors {errs[:2]}")

        # ---- phone width (collapsed and with details.rv expanded) ----
        m = b.new_page(viewport={"width": 375, "height": 800})
        watch_network(m, net)
        m.goto(url)
        m.wait_for_timeout(300)
        for r in routes:
            m.evaluate(f"location.hash = '#/{r}'")
            m.wait_for_timeout(120)
            sw = m.evaluate("document.documentElement.scrollWidth")
            if sw > 376:
                fails.append(f"{r or 'home'}: horizontal scroll on phone (width {sw}px > 375)")
            if shots:
                m.screenshot(path=os.path.join(shots, (r or "home").replace('/', '_') + "_phone.png"))
            sw_exp = m.evaluate("(() => { document.querySelectorAll('#page details.rv').forEach(d => d.open = true); return document.documentElement.scrollWidth; })()")
            if sw_exp > 376:
                fails.append(f"{r or 'home'}: horizontal scroll on phone with <details.rv> expanded (width {sw_exp}px > 375)")

        # ---- save code: round-trip, conflict merge, device-pref protection, error paths ----
        if new_engine:
            sp = b.new_page()
            sp.goto(url)
            sp.wait_for_timeout(300)
            rt = sp.evaluate("""async () => {
              const bad = [], canon = x => Array.isArray(x) ? x.map(canon) : x && typeof x === 'object' ? Object.keys(x).sort().reduce((o, k) => (o[k] = canon(x[k]), o), {}) : x;
              const same = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b)), strip = d => { const o = Object.assign({}, d); (typeof SAVE_KEEP !== 'undefined' ? SAVE_KEEP : ['lang']).forEach(k => delete o[k]); return o; };   // device keys (lang, today, budgetset …) are never imported by design
              const ids = SITE.allQs().filter(q => q.t !== 'gen').map(q => q.id).concat(['vq-a', 'vq-b', 'vq-c']).slice(0, 3), now = Date.now();
              LS.set('stats', Object.fromEntries(ids.map((id, i) => [id, { c: i, w: 1, h: '01', t: now - i, g: 'B. “quoted” 中文' }])));
              LS.set('wrong', ids.slice(0, 1)); LS.set('done', { 'x/s1': 1 }); LS.set('wtext', { t1: 'line 1\\nline 2 ✓ 中文' }); LS.set('wrec', { 'k:1': { n: 1, last: 2, of: 3, bp: 66, t: now } }); LS.set('lang', 'both');
              const before = saveRead(), e = await saveExport();
              if (!/^SSB-SAVE fmt\\d+ .* check [0-9a-f]{8}\\n[zj]/.test(e.code)) bad.push('save code: header line or payload missing');
              if (!/_save_.*\\d{4}-\\d\\d-\\d\\d_\\d{4}_.+\\.txt$/.test(e.file)) bad.push('save file name lacks date/time/browser: ' + e.file);
              saveWriteAll({ lang: 'en' });
              let P; try { P = await saveParse(e.code); } catch (x) { bad.push('own save code rejected: ' + x.message); return bad; }
              saveApply(P, 'replace');
              if (!same(strip(saveRead()), strip(before))) bad.push('replace import does not restore the exported data');
              if (LS.get('lang') !== 'en') bad.push('import overwrote a device preference (lang)');
              saveApply(P, 'merge');
              if (!same(strip(saveRead()), strip(before))) bad.push('merging a save into identical data changed it');
              saveUndo();
              if (!same(strip(saveRead()), strip(before))) bad.push('undo did not restore the data before the import');

              // conflict merge: device prefs (gloss, budget, tm:*) unset locally must not be imported; custom {t} newer wins; cleared wrong stays cleared
              const cur = {
                stats: { [ids[0]]: { c: 1, w: 1, h: '01', t: 200 }, [ids[1]]: { c: 0, w: 1, h: '0', t: 100 } },
                wrong: [],
                customObj: { item1: { val: 'old-local', t: 100 } }
              };
              const imp = {
                lang: 'zh', gloss: false, budget: 99, 'tm:s1': 500,
                stats: { [ids[0]]: { c: 0, w: 1, h: '0', t: 150 }, [ids[1]]: { c: 1, w: 1, h: '01', t: 250 } },
                wrong: [ids[0]],
                customObj: { item1: { val: 'new-remote', t: 300 } }
              };
              const merged = saveMerge(cur, imp);
              if ('gloss' in merged || 'budget' in merged || 'tm:s1' in merged) bad.push('saveMerge imported unset device preferences or timers');
              if (merged.customObj.item1.val !== 'new-remote') bad.push('saveMerge let older local {t} object overwrite newer imported record');
              if (merged.stats[ids[1]].t !== 250 || merged.stats[ids[0]].t !== 200) bad.push('saveMerge did not keep newest stats record');
              if (merged.wrong.includes(ids[0])) bad.push('saveMerge resurrected a resolved mistake from older save');

              // replace must also preserve local tm:* and exclude imported gloss/budget/tm:* when unset locally
              saveWriteAll({ lang: 'en', 'tm:local': 42 });
              saveApply({ fmt: SAVE_FMT, id: SITE.course.id, data: { gloss: false, budget: 99, 'tm:remote': 10, stats: cur.stats } }, 'replace');
              if (LS.get('gloss', 'unset') !== 'unset' || LS.get('tm:local') !== 42 || LS.get('tm:remote', null) !== null) bad.push('replace mode did not protect device preferences and timers');

              // error paths: damaged, cut-off, newer fmt, other site, invalid fmt=0
              const lines = e.code.split('\\n'), mid = lines[1].length >> 1;
              for (const [name, txt] of [['changed character', lines[0] + '\\n' + lines[1].slice(0, mid) + (lines[1][mid] === 'A' ? 'B' : 'A') + lines[1].slice(mid + 1)], ['cut off', lines[0] + '\\n' + lines[1].slice(0, mid)]]) {
                try { await saveParse(txt); bad.push('a ' + name + ' save code was accepted'); } catch (x) { if (x.message !== 'damaged') bad.push(name + ': wrong error ' + x.message); }
              }
              const mkCode = obj => { const l = 'j' + saveB64(new TextEncoder().encode(JSON.stringify(obj))); return 'SSB-SAVE fmt' + obj.fmt + ' · check ' + saveHash(l) + '\\n' + l; };
              for (const [name, obj, want] of [
                ['newer fmt', { fmt: SAVE_FMT + 1, id: SITE.course.id, data: {} }, 'newer'],
                ['other site', { fmt: SAVE_FMT, id: 'other-course-xyz', data: {} }, 'other'],
                ['invalid fmt 0', { fmt: 0, id: SITE.course.id, data: {} }, 'damaged'],
                ['invalid fmt str', { fmt: 'bad', id: SITE.course.id, data: {} }, 'damaged']
              ]) {
                try { await saveParse(mkCode(obj)); bad.push(name + ' was accepted'); } catch (x) { if (x.message !== want) bad.push(name + ': wrong error ' + x.message); }
              }
              try { await saveParse(e.code.replace(/\\n/, '\\n   ').replace(/(.{40})/, '$1')); } catch (x) { bad.push('save code with extra spaces/line breaks rejected'); }
              saveWriteAll({}); localStorage.removeItem(savePrefix() + '_undo'); localStorage.removeItem(savePrefix() + '_meta');
              return bad;
            }""")
            fails += [f"save: {x}" for x in rt]
        b.close()

    if net:
        fails.insert(0, f"network: the page tried to load {len(set(net))} address(es) from the internet (it must work offline): {sorted(set(net))[:3]}")
    print(json.dumps({"pages": len(routes), "fixed_questions": bank["fixed"], "generators": bank["gens"],
                      "chapter_test_questions": bank["finals"]}, ensure_ascii=False))
    for w in warns:
        print("WARN ", w)
    for f in fails:
        print("FAIL ", f)
    print("RESULT:", "PASS" if not fails else f"FAIL ({len(fails)})")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
