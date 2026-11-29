SITE.RVX.slope = () => RV('how is average slope computed between two points?', '两点间的平均斜率怎么算？', `
  ${P('Given two points ' + M('(x_1, y_1)') + ' and ' + M('(x_2, y_2)') + ', the average rate of change is the rise over the run:', '已知两点 ' + M('(x_1, y_1)') + ' 与 ' + M('(x_2, y_2)') + '，平均变化率为纵坐标增量除以横坐标增量：')}
  ${MD('\\frac{\\Delta y}{\\Delta x} = \\frac{y_2 - y_1}{x_2 - x_1}')}`);
