# Add-on: theory of computation (`cs-theory`)

Finite automata for theory-of-computation / formal-languages courses: draws the state diagram by itself, runs words step by step, drills "accepted or rejected?", ε-closures and the NFA → DFA subset construction. Every answer is computed from the machine, never typed by hand.

Add it to `manifest.json` before the course files:

```json
"files": ["addons/cs-theory/automata.js", "course.js", "ch1.js"]
```

## Define a machine once (in `course.js` or a chapter file)

```js
FA.def('M1', { start: 'q0', accept: ['q2'],
  edges: 'q0 a q1; q0 b q0; q1 a q1; q1 b q2; q2 a q1; q2 b q0' });     // "from symbols to"; "a,b" = two symbols
FA.def('N1', { start: 'q0', accept: ['q3'],
  edges: 'q0 ε q1; q0 ε q2; q1 a q1; q1 b q3; q2 b q2; q2 a q3' });     // ε (or eps) = empty move
```

Optional keys: `states` (fixes their order, adds isolated states), `alpha` (alphabet, when a symbol has no edge), `pos: { q0: [0, 0], q1: [1, 0], q2: [2, 1] }` (column, row — copy the layout of the paper's figure so the student recognises it). Without `pos`, states are placed in breadth-first columns from the start state. Kind (DFA / NFA / ε-NFA) is detected; a DFA with missing transitions rejects when it gets stuck. A typo in an accept state or a malformed edge throws, so the quality gate fails instead of the page showing a wrong machine.

Symbols are single characters (`abba`) unless some symbol is longer; then write words with spaces (`push pop pop`).

## Widgets

| Widget | What the student does |
|---|---|
| `W('faRun', { fa: 'M1', w: 'abab' })` | types a word (or 🎲), steps through it: current state(s) and the edge just taken are highlighted, each step says `δ(q1, b) = q2` (NFA: the set, then its ε-closure), the end says accepted / rejected and why; the written trace in exam notation `(q0, ab) ⊢ (q1, b) ⊢ (q2, ε)` is under a fold. |
| `W('faQuiz', { fa: 'M1', n: 6, len: [2, 7] })` | marks random words accept / reject (about half each); Check shows each trace; score remembered. `hideDiagram: true` to practise from a figure shown elsewhere (e.g. the paper's original). |
| `W('faSubset', { fa: 'N1' })` | fills the subset-construction table (rows are the reachable sets, in discovery order) and ticks the accepting rows; set order and braces do not matter; Show answer draws the resulting DFA. |

All take an optional `title: [en, zh]`.

## Generated questions (mistake bank, mock exam)

```js
SITE.bank('ch2', [
  { g: 'gen', t: 'gen', make: FA.genAccept('M1') },             // "Does M1 accept abba?"  — MCQ with the trace as explanation
  { g: 'gen', t: 'gen', make: FA.genStep('N1', { len: [2, 4] }) },  // "after reading w, which state(s)?" — fill, any order
  { g: 'gen', t: 'gen', make: FA.genClosure('N1') },            // "ε-closure(q0) = ?" — fill
]);
```

Each shows the diagram; pass `{ html: '<img class="paper" src="figs/2023-q2.png" alt="…">' }` to show the paper's own figure instead.

## Pure functions (no DOM — usable in Node to check an answer key)

`FA.make(spec)`, `FA.get(name)`, `FA.run(M, w)` → `{ steps, set, accepted }`, `FA.accepts`, `FA.close` (ε-closure), `FA.move`, `FA.step`, `FA.trace`, `FA.subset`, `FA.toDFA`, `FA.randWord(M, { len, accept })`, `FA.svg(M, { hl, hlEdges, max })`.

```bash
node -e "const FA = require('./addons/cs-theory/automata.js'); const M = FA.def('M', {start:'q0', accept:['q1'], edges:'q0 a q1'}); console.log(FA.trace(M, 'a'))"
```

When you redraw a machine from a past paper, check it element by element against the original (SKILL.md, figures), then confirm `FA.run` agrees with every answer the paper or the lecturer printed.

Not yet included: pushdown automata, context-free grammars, Turing machines, regular expressions, DFA minimisation — add them here when a course needs them, following the same pattern (pure core + widgets + generators).
