/* Ch1 — Derivatives & Rates of Change (original interdisciplinary demo content) */
SITE.chapter({ id: 'ch1', num: 'Ch1', t: ['Derivatives & Rates of Change', '导数与变化率'], sections: [

{ id: 's1', t: ['From secant slope to derivative', '从割线斜率到导数'], html: () => `
<div class="big-idea"><span class="ico">📐</span><div>${T('Average rate uses two separated points (a secant); instantaneous rate takes their limit as the gap shrinks to zero (a tangent).', '平均变化率看两个分开的点（割线）；瞬时变化率取两点间距趋近于零的极限（切线）。')}</div></div>
${W('secantViz')}
${MD('f\'(a) = \\lim_{h \\to 0} \\frac{f(a+h) - f(a)}{h}')}
${P('Notice that you cannot plug ' + M('h = 0') + ' directly into the difference quotient because ' + M('0/0') + ' is undefined. Instead, algebraic simplification cancels ' + M('h') + ' before taking the limit.', '注意不能直接把 ' + M('h = 0') + ' 代入差商，因为 ' + M('0/0') + ' 无意义；必须先约去因子 ' + M('h') + ' 再求极限。')}
${SITE.RVX.slope()}
${QZ('ch1', 'limits', ['Check yourself: limits & slope', '自测：极限与斜率'])}
`},

{ id: 's2', t: ['Differentiation rules & structure', '求导法则与结构'], html: () => `
<div class="vcards">
  <div class="vcard"><h4>${T('Power Rule', '幂函数法则')}</h4><div class="cap">${MD('\\frac{d}{dx}x^n = n x^{n-1}')}${T('Bring the exponent down, subtract 1.', '指数落下来，幂次减 1。')}</div></div>
  <div class="vcard"><h4>${T('Product Rule', '乘法法则')}</h4><div class="cap">${MD('(fg)\' = f\'g + fg\'')}${T('Differentiate one factor at a time, then add.', '每次只求一个因子的导数，再相加。')}</div></div>
  <div class="vcard"><h4>${T('Chain Rule', '链式法则')}</h4><div class="cap">${MD('(f(g(x)))\' = f\'(g(x))\\cdot g\'(x)')}${T('Peel from outside in, multiplying by inner derivative.', '由外向内剥洋葱，逐层乘以内层导数。')}</div></div>
</div>
<div class="otree"><ul><li><span class="nd r">${T('Differentiation Rules', '求导法则')}</span><ul>
  <li><span class="nd g1">${T('Single term', '单项')}<small>${M('x^n, e^x, \\ln x')}</small></span></li>
  <li><span class="nd g2">${T('Combined', '四则组合')}<small>${T('Sum / Product / Quotient', '和 / 积 / 商')}</small></span></li>
  <li><span class="nd g3">${T('Nested', '嵌套复合')}<small>${T('Chain rule', '链式法则')}</small></span></li>
</ul></li></ul></div>
${W('textCloze', 'deriv')}
${W('judgeDrill', 'calc')}
${QZ('ch1', 'rules', ['Check yourself: applying rules', '自测：法则应用'])}
`},

{ id: 's3', t: ['Classification, flashcards & reasoning', '归类、记忆卡与推导自评'], html: () => `
${W('bucketGame', 'calc')}
${W('flashcards', 'ch1')}
${QZ('ch1', 'written', ['Written reasoning (rubric self-check)', '推导与简答（评分要点自评）'])}
${QZ('ch1', 'gen', ['🎲 Random power-rule drills', '🎲 随机求导练习'])}
`},

{ id: 'test', t: ['Chapter test', '章节测试'], html: () => `
${P('Fresh problems covering every idea in Chapter 1 — none repeat the section quizzes.', '覆盖第 1 章核心考点的全新题目——均不与前面小节重复。')}
${QZ('ch1', 'final', ['Chapter 1 test', '第 1 章测试'])}
`}
]});

/* Interactive secant-to-tangent SVG visualizer using svT/svDefs/svEdge/svNode/svBadge + stepPlayer */
SITE.widgets.secantViz = el => {
  const hs = [2, 1, 0.5, 0.1, 0.01];
  const steps = hs.map(h => ({ h, x1: 1, y1: 1, x2: 1 + h, y2: (1 + h) * (1 + h), slope: 2 + h }));
  const mapX = x => 40 + x * 80;
  const mapY = y => 200 - y * 18;
  el.innerHTML = `<div class="w"><div class="wt">📈 ${T('Secant approaching tangent on y = x² at x = 1', 'y = x² 在 x = 1 处割线逼近切线')}</div>
    <div class="svgbox"><svg viewBox="0 0 340 230" width="340" height="230" style="display:block;margin:0 auto"></svg></div>
    <div class="msg"></div><div class="ctl"></div></div>`;
  const svg = $('svg', el), msg = $('.msg', el);
  let curvePath = '';
  for (let x = 0; x <= 3.2; x += 0.1) curvePath += (x === 0 ? 'M' : 'L') + `${mapX(x).toFixed(1)},${mapY(x * x).toFixed(1)} `;
  const drawStep = s => {
    const id = 'ar' + (++SVGID);
    const p1 = [mapX(s.x1), mapY(s.y1)], p2 = [mapX(s.x2), mapY(s.y2)];
    svg.innerHTML = svDefs(id, 'var(--accent)')
      + `<line x1="30" y1="${mapY(0)}" x2="325" y2="${mapY(0)}" stroke="var(--line)" stroke-width="1.5"/>`
      + `<line x1="${mapX(0)}" y1="210" x2="${mapX(0)}" y2="12" stroke="var(--line)" stroke-width="1.5"/>`
      + `<path d="${curvePath}" fill="none" stroke="var(--blue)" stroke-width="2.5"/>`
      + `<line x1="${mapX(0)}" y1="${mapY(1 - 2)}" x2="${mapX(3)}" y2="${mapY(1 + 4)}" stroke="var(--ok)" stroke-width="1.5" stroke-dasharray="4 4"/>`
      + svEdge(p1, p2, 6, id, 'var(--accent)', 2.5)
      + svNode(p1, 'P', 'var(--ok-soft)', 'var(--ok)', 11)
      + svNode(p2, 'Q', 'var(--accent-soft)', 'var(--accent)', 11)
      + svBadge(220, 26, `Tangent slope = 2`, `切线斜率 = 2`, 'var(--ok)')
      + svT(170, 222, 'x-axis', 'x 轴', 'text-anchor="middle" font-size="11" fill="var(--muted)"');
    msg.innerHTML = `${T(`Step h = ${s.h}: Q = (${s.x2.toFixed(2)}, ${s.y2.toFixed(2)}), secant slope = <b>${s.slope.toFixed(2)}</b>`, `间距 h = ${s.h}：Q = (${s.x2.toFixed(2)}, ${s.y2.toFixed(2)})，割线斜率 = <b>${s.slope.toFixed(2)}</b>`)}`;
  };
  stepPlayer($('.ctl', el), steps, drawStep, { speed: 900 });
};

SITE.bank('ch1', [
  /* limits */
  { g: 'limits', t: 'mcq', q: ['For ' + M('f(x) = x^2') + ', what is the average rate of change from ' + M('x = 1') + ' to ' + M('x = 3') + '?', '对于 ' + M('f(x) = x^2') + '，从 ' + M('x = 1') + ' 到 ' + M('x = 3') + ' 的平均变化率是多少？'], o: ['2', '3', '4', '8'], a: 2, e: ['(9 − 1) / (3 − 1) = 8 / 2 = 4.', '(9 − 1) / (3 − 1) = 8 / 2 = 4。'] },
  { g: 'limits', t: 'fill', q: ['Evaluate ' + M('\\lim_{h \\to 0} \\frac{(2+h)^2 - 4}{h}') + '.', '计算极限 ' + M('\\lim_{h \\to 0} \\frac{(2+h)^2 - 4}{h}') + '。'], a: ['4'], e: ['Expand to (4 + 4h + h² − 4)/h = 4 + h → 4 as h → 0.', '展开化简得 (4h + h²)/h = 4 + h，令 h → 0 得 4。'] },
  { g: 'limits', t: 'rubric', q: ['Why can we not find instantaneous velocity at ' + M('t = 2') + ' simply by setting ' + M('h = 0') + ' in ' + M('\\frac{s(2+h)-s(2)}{h}') + '?', '为什么不能直接令 ' + M('h = 0') + ' 来计算 ' + M('\\frac{s(2+h)-s(2)}{h}') + ' 在 ' + M('t = 2') + ' 的瞬时速度？'],
    model: ['Setting h = 0 produces 0/0, which is indeterminate; we first simplify or factor out h and then take the limit h → 0.', '直接代入 h = 0 会得到 0/0（未定式）；必须先代数化简约去 h，再取 h → 0 的极限。'],
    rubric: [['Mentions division by zero / 0/0 indeterminate form', '指出分母为零 / 出现 0/0 未定式'], ['Explains algebraic simplification + limit as h → 0', '说明先约分/化简再取 h → 0 的极限']] },

  /* rules */
  { g: 'rules', t: 'mcq', q: ['Differentiate ' + M('f(x) = 3x^4 - 5x + 7') + '.', '求 ' + M('f(x) = 3x^4 - 5x + 7') + ' 的导数。'], o: [M('12x^3 - 5'), M('12x^3 - 5x + 7'), M('3x^3 - 5'), M('12x^4 - 5')], a: 0, e: ['Power rule term-by-term; derivative of constant 7 is 0.', '逐项应用幂函数法则；常数 7 的导数为 0。'] },
  { g: 'rules', t: 'multi', q: ['Which differentiation formulas are correct? (select all)', '以下哪些求导公式正确？（多选）'], o: [M('(fg)\' = f\'g + fg\''), M('(fg)\' = f\'g\''), M('(f(g(x)))\' = f\'(g(x))g\'(x)'), M('(cf)\' = c\'f\'')], a: [0, 2], e: ['Product rule and chain rule are exact; multiplying derivatives ignores cross terms.', '乘法法则与链式法则正确；直接把导数相乘忽略了交叉项。'] },
  { g: 'rules', t: 'fill', q: ['Evaluate ' + M('\\frac{d}{dx}(x^2 + 1)^3') + ' at ' + M('x = 1') + '.', '计算 ' + M('(x^2 + 1)^3') + ' 在 ' + M('x = 1') + ' 处的导数值。'], a: ['24'], e: ['Chain rule gives 3(x² + 1)² · 2x; at x = 1, 3 · 4 · 2 = 24.', '链式法则得 3(x² + 1)² · 2x；代入 x = 1 得 3 × 4 × 2 = 24。'] },

  /* written reasoning */
  { g: 'written', t: 'rubric', q: ['Differentiate ' + M('y = x^2 \\sin x') + ' and state which rules are used.', '求 ' + M('y = x^2 \\sin x') + ' 的导数，并说明用到的求导法则。'],
    model: [M('y\' = 2x\\sin x + x^2\\cos x') + ', using the product rule and the derivatives of ' + M('x^2') + ' and ' + M('\\sin x') + '.', M('y\' = 2x\\sin x + x^2\\cos x') + '，使用乘法法则及幂函数/正弦函数导数。'],
    rubric: [['Applies product rule (f\'g + fg\')', '正确使用乘法法则 (f\'g + fg\')'], ['Obtains 2x sin x + x² cos x', '得到正确结果 2x sin x + x² cos x']] },

  /* random generator */
  { g: 'gen', t: 'gen', make: () => {
    const c = rint(2, 6), n = rint(2, 4), x0 = rint(1, 3);
    const ans = c * n * Math.pow(x0, n - 1);
    return {
      t: 'fill',
      q: [`For ${M(`f(x) = ${c}x^${n}`)}, find ${M(`f'(${x0})`)}.`, `已知 ${M(`f(x) = ${c}x^${n}`)}，求 ${M(`f'(${x0})`)}。`],
      a: [String(ans)],
      e: [`${M(`f'(x) = ${c * n}x^${n - 1}`)}, so ${M(`f'(${x0}) = ${ans}`)}.`, `${M(`f'(x) = ${c * n}x^${n - 1}`)}，代入 ${x0} 得 ${ans}。`]
    };
  }},

  /* chapter test — 8 new variants */
  { g: 'final', t: 'mcq', q: ['What is the secant slope of ' + M('g(x) = x^3') + ' between ' + M('x = 1') + ' and ' + M('x = 2') + '?', '求 ' + M('g(x) = x^3') + ' 在 ' + M('x = 1') + ' 与 ' + M('x = 2') + ' 间的割线斜率。'], o: ['3', '6', '7', '12'], a: 2, e: ['(2³ − 1³) / (2 − 1) = (8 − 1) / 1 = 7.', '(2³ − 1³) / (2 − 1) = 7。'] },
  { g: 'final', t: 'fill', q: ['Find ' + M('f\'(3)') + ' if ' + M('f(t) = 5t^2 - 4t + 9') + '.', '已知 ' + M('f(t) = 5t^2 - 4t + 9') + '，求 ' + M('f\'(3)') + '。'], a: ['26'], e: ['f\'(t) = 10t − 4 → f\'(3) = 30 − 4 = 26.', 'f\'(t) = 10t − 4，代入 3 得 26。'] },
  { g: 'final', t: 'mcq', q: ['Evaluate ' + M('\\frac{d}{dx}\\sqrt{3x + 1}') + ' at ' + M('x = 5') + '.', '求 ' + M('\\sqrt{3x + 1}') + ' 在 ' + M('x = 5') + ' 处的导数。'], o: [M('\\frac{1}{8}'), M('\\frac{3}{8}'), M('\\frac{3}{4}'), M('\\frac{1}{4}')], a: 1, e: ['(3x+1)^(-1/2) · (1/2) · 3 = 3 / (2√16) = 3/8.', '链式法则得 3 / (2√(3x+1)) = 3 / 8。'] },
  { g: 'final', t: 'fill', q: ['For ' + M('h(x) = x e^x') + ', compute ' + M('h\'(0)') + '.', '对于 ' + M('h(x) = x e^x') + '，计算 ' + M('h\'(0)') + '。'], a: ['1'], e: ['h\'(x) = 1·eˣ + x·eˣ = (1 + x)eˣ → h\'(0) = 1.', 'h\'(x) = (1 + x)eˣ，代入 x = 0 得 1。'] },
  { g: 'final', t: 'multi', q: ['Which functions have derivative 0 at ' + M('x = 0') + '? (select all)', '哪些函数在 ' + M('x = 0') + ' 处导数为 0？（多选）'], o: [M('x^2'), M('\\sin x'), M('\\cos x'), M('5')], a: [0, 2, 3], e: ['2x=0, cos(0)=1, −sin(0)=0, (5)\'=0.', 'x²、cos x 和常数 5 在 0 处导数为 0；sin x 在 0 处导数为 1。'] },
  { g: 'final', t: 'mcq', q: ['Position is ' + M('s(t) = 4t^2 + 2t') + ' meters. What is the acceleration at ' + M('t = 5') + ' s?', '位移 ' + M('s(t) = 4t^2 + 2t') + ' 米，' + M('t = 5') + ' 秒时的加速度是多少？'], o: ['8 m/s²', '42 m/s²', '10 m/s²', '20 m/s²'], a: 0, e: ['Velocity s\'(t) = 8t + 2; acceleration s\'\'(t) = 8 m/s² (constant).', '速度 s\'(t) = 8t + 2；二阶导加速度恒为 8 m/s²。'] },
  { g: 'final', t: 'fill', q: ['Find the slope of the tangent line to ' + M('y = \\frac{1}{x}') + ' at ' + M('x = 2') + ' (fraction or decimal).', '求曲线 ' + M('y = \\frac{1}{x}') + ' 在 ' + M('x = 2') + ' 处的切线斜率（分数或小数）。'], a: ['-1/4', '-0.25'], e: ['(x⁻¹)\' = −x⁻² → at x = 2, −1/4 = −0.25.', '(x⁻¹)\' = −1/x²，代入 x = 2 得 −1/4。'] },
  { g: 'final', t: 'rubric', q: ['A student writes ' + M('(x^2\\cos x)\' = 2x(-\\sin x)') + '. Explain the error and give the right answer.', '某同学写出 ' + M('(x^2\\cos x)\' = 2x(-\\sin x)') + '。指出错误并给出正确答案。'],
    model: ['They multiplied the two derivatives instead of applying the product rule. Correct: ' + M('2x\\cos x - x^2\\sin x') + '.', '错误在于直接把两个导数相乘，漏用乘法法则。正确结果为 ' + M('2x\\cos x - x^2\\sin x') + '。'],
    rubric: [['Identifies missing product rule', '指出漏用乘法法则（误将导数直接相乘）'], ['Gives 2x cos x − x² sin x', '写出正确导数 2x cos x − x² sin x']] }
]);
