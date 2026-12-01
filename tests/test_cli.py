import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BUILD = os.path.join(ROOT, "scripts", "build.py")
VERIFY = os.path.join(ROOT, "scripts", "verify.py")


class BuildAndVerifyCLITests(unittest.TestCase):
    def test_build_examples_and_template(self):
        with tempfile.TemporaryDirectory() as tmp:
            for course, extra in (
                ("examples/demo-sorting", []),
                ("examples/demo-general", []),
                ("templates/course", ["--allow-template"]),
            ):
                out = os.path.join(tmp, course.replace("/", "_") + ".html")
                res = subprocess.run(
                    [sys.executable, BUILD, os.path.join(ROOT, course), "--out", out, *extra],
                    capture_output=True, text=True
                )
                self.assertEqual(res.returncode, 0, res.stderr)
                self.assertTrue(os.path.exists(out))

    def test_build_rejects_placeholder_id_missing_version_and_external_tags(self):
        with tempfile.TemporaryDirectory() as tmp:
            # 1. Placeholder course-id rejected without --allow-template
            cdir = os.path.join(tmp, "bad_id")
            shutil.copytree(os.path.join(ROOT, "templates", "course"), cdir)
            res = subprocess.run([sys.executable, BUILD, cdir], capture_output=True, text=True)
            self.assertNotEqual(res.returncode, 0)
            self.assertIn("course-id", res.stderr)

            # 2. Missing version rejected
            with open(os.path.join(cdir, "course.js"), "w", encoding="utf-8") as f:
                f.write("SITE.course = { id: 'custom-1', chapters: [] };\n")
            man_p = os.path.join(cdir, "manifest.json")
            with open(man_p, encoding="utf-8") as f:
                man = json.load(f)
            del man["version"]
            with open(man_p, "w", encoding="utf-8") as f:
                json.dump(man, f)
            res2 = subprocess.run([sys.executable, BUILD, cdir], capture_output=True, text=True)
            self.assertNotEqual(res2.returncode, 0)
            self.assertIn("version", res2.stderr)

            # 3. External <script src> rejected
            man["version"] = "1.0"
            with open(man_p, "w", encoding="utf-8") as f:
                json.dump(man, f)
            with open(os.path.join(cdir, "ch1.js"), "a", encoding="utf-8") as f:
                f.write('\nconst BAD = "<script src=https://cdn.example.com/x.js><\\/script>";\n')
            res3 = subprocess.run([sys.executable, BUILD, cdir], capture_output=True, text=True)
            self.assertNotEqual(res3.returncode, 0)
            self.assertIn("external", res3.stderr)

    def test_build_resolves_addons_from_any_directory(self):
        with tempfile.TemporaryDirectory() as tmp:
            cdir = os.path.join(tmp, "external_course")
            os.makedirs(cdir)
            with open(os.path.join(cdir, "manifest.json"), "w", encoding="utf-8") as f:
                json.dump({
                    "title": "Math v{version}",
                    "brand": "Math",
                    "version": "1.0",
                    "output": "math_v{version}.html",
                    "files": ["addons/math-tex/tex.js", "course.js", "ch1.js"],
                }, f)
            with open(os.path.join(cdir, "course.js"), "w", encoding="utf-8") as f:
                f.write("SITE.course = { id: 'ext-math-1', chapters: [['ch1', 'Ch1', ['Algebra', '代数']]] };\n")
            with open(os.path.join(cdir, "ch1.js"), "w", encoding="utf-8") as f:
                f.write("SITE.chapter({ id:'ch1', num:'Ch1', t:['A','A'], sections:[{id:'s1', t:['S','S'], html:()=>M('x^2')}] });\n")
            res = subprocess.run([sys.executable, BUILD, cdir], capture_output=True, text=True)
            self.assertEqual(res.returncode, 0, res.stderr)
            self.assertTrue(os.path.exists(os.path.join(cdir, "dist", "math_v1.0.html")))

    def test_build_embeds_local_images_and_refuses_remote_or_missing(self):
        png = bytes.fromhex("89504e470d0a1a0a0000000d4948445200000001000000010806000000"
                            "1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082")
        with tempfile.TemporaryDirectory() as tmp:
            cdir = os.path.join(tmp, "img_course")
            os.makedirs(os.path.join(cdir, "figs"))
            with open(os.path.join(cdir, "figs", "q1.png"), "wb") as f:
                f.write(png)
            with open(os.path.join(cdir, "manifest.json"), "w", encoding="utf-8") as f:
                json.dump({"title": "Img", "brand": "Img", "version": "1.0", "output": "img.html",
                           "files": ["course.js", "ch1.js"]}, f)
            with open(os.path.join(cdir, "course.js"), "w", encoding="utf-8") as f:
                f.write("SITE.course = { id: 'img-1', chapters: [['ch1', 'Ch1', ['A', 'A']]] };\n")
            ch1 = os.path.join(cdir, "ch1.js")

            def build(src):
                with open(ch1, "w", encoding="utf-8") as f:
                    f.write("SITE.chapter({ id:'ch1', num:'Ch1', t:['A','A'], sections:[{id:'s1', t:['S','S'], "
                            f"html:()=>'<img class=\"paper\" src=\"{src}\" alt=\"fig\">'}}] }});\n")
                return subprocess.run([sys.executable, BUILD, cdir], capture_output=True, text=True)

            res = build("figs/q1.png")
            self.assertEqual(res.returncode, 0, res.stderr)
            with open(os.path.join(cdir, "dist", "img.html"), encoding="utf-8") as f:
                page = f.read()
            self.assertIn('src="data:image/png;base64,', page)
            self.assertNotIn("figs/q1.png", page)
            self.assertIn("1 embedded", res.stdout)
            self.assertIn("not found", build("figs/missing.png").stderr)
            self.assertIn("internet", build("https://example.com/q.png").stderr)
            self.assertIn("outside", build("../q.png").stderr)

    def test_pdf_figs_finds_vector_drawing_and_crops(self):
        try:
            import pymupdf as pm
        except ImportError:
            self.skipTest("PyMuPDF not installed")
        with tempfile.TemporaryDirectory() as tmp:
            pdf = os.path.join(tmp, "paper.pdf")
            doc = pm.open()
            p = doc.new_page()
            p.insert_text((50, 60), "Question 3. Consider the DFA below.", fontsize=11)
            for x in (120, 260):
                p.draw_circle((x, 160), 22)
            p.draw_line((142, 160), (238, 160))
            p.insert_text((112, 164), "q0", fontsize=10)
            p.insert_text((252, 164), "q1", fontsize=10)
            doc.save(pdf)
            script = os.path.join(ROOT, "scripts", "pdf_figs.py")
            res = subprocess.run([sys.executable, script, "find", pdf, "--out", os.path.join(tmp, "figs")], capture_output=True, text=True)
            self.assertEqual(res.returncode, 0, res.stderr)
            self.assertIn("drawing", res.stdout)
            self.assertTrue(os.path.exists(os.path.join(tmp, "figs", "paper-p1-1.png")))
            out = os.path.join(tmp, "figs", "q3.png")
            res = subprocess.run([sys.executable, script, "crop", pdf, "1", "0.1", "0.1", "0.6", "0.3", "--out", out], capture_output=True, text=True)
            self.assertEqual(res.returncode, 0, res.stderr)
            self.assertTrue(os.path.getsize(out) > 0)

    def test_verify_prev_catches_positional_id_drift(self):
        with tempfile.TemporaryDirectory() as tmp:
            cdir = os.path.join(tmp, "drift")
            shutil.copytree(os.path.join(ROOT, "templates", "course"), cdir)
            with open(os.path.join(cdir, "course.js"), "r+", encoding="utf-8") as f:
                txt = f.read().replace("'course-id'", "'drift-test-1'")
                f.seek(0); f.write(txt); f.truncate()
            old_html = os.path.join(tmp, "v1.html")
            new_html = os.path.join(tmp, "v2.html")
            subprocess.run([sys.executable, BUILD, cdir, "--out", old_html], check=True)
            with open(os.path.join(cdir, "ch1.js"), "r+", encoding="utf-8") as f:
                txt = f.read().replace("A multiple-choice question?", "Inserted question before ch1-1?")
                f.seek(0); f.write(txt); f.truncate()
            subprocess.run([sys.executable, BUILD, cdir, "--out", new_html], check=True)
            res = subprocess.run([sys.executable, VERIFY, new_html, "--prev", old_html], capture_output=True, text=True)
            self.assertNotEqual(res.returncode, 0)
            self.assertIn("id-stability", res.stdout)


if __name__ == "__main__":
    unittest.main()
