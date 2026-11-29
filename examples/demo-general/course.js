/* General-subject demo course (Calculus & Quantitative Reasoning) — zero CS/coding assumptions. */
SITE.course = {
  id: 'ssb-demo-quant',
  savePrefix: 'QUANT',
  lang: 'both',
  codeLang: 'plain',
  title: ['Quantitative Reasoning & Calculus — demo course', '定量推理与微积分——示例课程'],
  chapters: [
    ['ch1', 'Ch1', ['Derivatives & Rates of Change', '导数与变化率']]
  ],
  plan: {
    title: ['2-Day Review Plan', '两天复习计划'],
    rows: [
      [['Day 1', '第 1 天'], ['Limits & Tangent Slope', '极限与切线斜率'], ['Use the secant-to-tangent slider until the limit intuition is clear.', '拖动割线逼近切线滑块，理解瞬时变化率。']],
      [['Day 2', '第 2 天'], ['Rules, Cloze & Chapter Test', '求导法则、填空与章节测试'], ['Drill product/chain rules and check your written derivations against rubrics.', '练习乘法/链式法则，用评分要点核对书写推导。']]
    ]
  },
  homeNotes: [['note', 'This demo shows how non-CS courses use <b>offline TeX math</b>, <b>text cloze</b>, <b>self-graded rubric questions</b>, and <b>SVG diagrams</b> without a single line of C++.', '本示例演示非编程学科如何零依赖使用<b>离线公式排版</b>、<b>通用文本填空</b>、<b>评分要点自评题</b>与 <b>SVG 示意图</b>。']],
  credits: ['Original demo content for study-site-builder (MIT).', 'study-site-builder 原创通用学科示例（MIT 许可）。']
};
