DECK.bucket.calc = {
  t: ['Match each problem to the main differentiation rule', '把每个求导问题放进最核心的法则'],
  buckets: [['Power rule', '幂函数法则'], ['Product rule', '乘法法则'], ['Chain rule', '链式法则']],
  items: [
    ['x⁵ − 3x² + 7', 'x⁵ − 3x² + 7', 0],
    ['x² · sin(x)', 'x² · sin(x)', 1],
    ['(3x + 1)⁴', '(3x + 1)⁴', 2, ['Outer power 4, inner 3x + 1.', '外层四次方，内层 3x + 1。']],
    ['e^{x²}', 'e^{x²}', 2],
    ['x · ln(x)', 'x · ln(x)', 1]
  ]
};

DECK.flash.ch1 = {
  t: ['Derivative formulas — flashcards', '求导公式——记忆卡'],
  cards: [
    ['Power rule', '幂函数法则', M('\\frac{d}{dx}(x^n) = n x^{n-1}'), M('\\frac{d}{dx}(x^n) = n x^{n-1}')],
    ['Product rule', '乘法法则', M('(fg)\' = f\'g + fg\''), M('(fg)\' = f\'g + fg\'')],
    ['Quotient rule', '商法则', M('\\left(\\frac{f}{g}\\right)\' = \\frac{f\'g - fg\'}{g^2}'), M('\\left(\\frac{f}{g}\\right)\' = \\frac{f\'g - fg\'}{g^2}')],
    ['Chain rule', '链式法则', M('\\frac{d}{dx}f(g(x)) = f\'(g(x))\\cdot g\'(x)'), M('\\frac{d}{dx}f(g(x)) = f\'(g(x))\\cdot g\'(x)')]
  ]
};

DECK.textCloze.deriv = {
  t: ['Complete the definition & rules', '补全定义与核心法则'],
  text: [
    'The derivative at a point equals the slope of the ⟦tangent⟧ line, found as the limit of ⟦secant⟧ slopes as h approaches ⟦0¦zero⟧. For a composite function f(g(x)), the chain rule multiplies the ⟦outer⟧ derivative at g(x) by g\'(x).',
    '某一点处的导数等于该点处⟦切线⟧的斜率，由⟦割线⟧斜率在 h 趋近于 ⟦0¦零⟧ 时的极限得到。对于复合函数 f(g(x))，链式法则将外层导数在 g(x) 处的值乘以 ⟦内层导数¦g\'(x)⟧。'
  ],
  note: ['Focus on the geometric meaning before memorizing formulas.', '先记住几何含义，再记求导公式。']
};

DECK.judge.calc = {
  t: ['True or common calculus fallacy?', '结论正确还是常见误区？'],
  labels: [['✓ True', '✓ 正确'], ['✗ Fallacy', '✗ 误区']],
  items: [
    ['(f(x) · g(x))\' = f\'(x) · g\'(x)', 0, 'Product rule requires f\'g + fg\', not the product of derivatives.', '乘法法则是 f\'g + fg\'，不能直接把导数相乘。'],
    ['If f is differentiable at a, then f is continuous at a.', 1, 'Differentiability implies continuity (the converse is false, e.g. |x| at 0).', '可微必连续（反之不成立，例如 |x| 在 0 点）。'],
    ['d/dx [e^(2x)] = e^(2x)', 0, 'Missing the inner derivative 2 from the chain rule: result is 2e^(2x).', '漏了链式法则的内层导数 2：正确结果是 2e^(2x)。'],
    ['The derivative of any constant is 0.', 1, 'A constant function has zero change.', '常函数没有变化，导数为 0。']
  ]
};
