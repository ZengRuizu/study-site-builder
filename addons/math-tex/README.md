# Add-on: offline TeX math (`math-tex`)

Zero-dependency TeX-to-MathML converter for math, physics, chemistry, and economics courses. Works completely offline inside a single HTML file.

Add it to `manifest.json` before chapter files:

```json
"files": ["addons/math-tex/tex.js", "course.js", "ch1.js"]
```

## Helpers
- `M(tex)` — inline math (`${M('f\'(x) = 2x')}`)
- `MD(tex)` — centered display math (`${MD('\\int_0^1 x^2\\,dx = \\frac{1}{3}')}`)
- Supports `\frac`, `\sqrt`, `^`/`_`, `\sum`/`\prod`/`\int`/`\lim`, Greek letters, `\left`/`\right`, `\text`/`\mathrm`/`\mathbf`/`\mathbb`, `\bar`/`\hat`/`\vec`, and `pmatrix`/`bmatrix`/`cases`.
