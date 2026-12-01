# 设计决策与实现核对（Design Decisions & Implementation Audit）

本文档记录 `study-site-builder` 的核心架构决策、既定设计要求、当前代码实现现状以及已知边界与未验证项，供后续维护者与自动化开发工具查阅。

- 面向对象与用途：面向工程维护者（引擎、构建脚本、质检门禁与扩展组件维护）及自动化工具的架构核对基线。
- 关联规范：课程内容编写 API 与教学规范见 [references/authoring.md](../references/authoring.md)、[references/pedagogy.md](../references/pedagogy.md)；面向课程作者的存储、存档码与版本规则见 [references/design.md](../references/design.md)；质检流程见 [references/quality.md](../references/quality.md)；贡献契约见 [CONTRIBUTING.md](../CONTRIBUTING.md)。

---

## 0. 架构与存储速览

- **单文件运行时链路**：[scripts/build.py](../scripts/build.py) 读取课程 `manifest.json`，将 [engine/head.html](../engine/head.html)（HTML 骨架与内联 CSS）、[engine/engine.js](../engine/engine.js)（核心引擎）、`SITE.version` 注入语句、`manifest.json` 所列 `files`（支持从仓库根目录解析 `addons/...`）及 [engine/boot.js](../engine/boot.js) 顺序内联为一个独立的 `.html` 文件。
- **质量门禁与自动化测试**：[scripts/verify.py](../scripts/verify.py) 通过 Playwright 加载构建产物（依次尝试 Playwright 自带的 Chromium、本机 Chrome、本机 Edge），检查全路由 JS 报错、外部离线失效资源、题库/生成器、`Don't know` 按钮、交互烟雾测试、章节测验去重、375px 折叠与展开态横向滚动以及存档往返/冲突合并；另配有 [tests/test_engine.mjs](../tests/test_engine.mjs)、[tests/test_cli.py](../tests/test_cli.py) 与 [.github/workflows/ci.yml](../.github/workflows/ci.yml)。
- **本地存储命名空间**：所有进度保存在浏览器 `localStorage`，键前缀为 `(SITE.course.id || 'site') + ':'`（[engine/engine.js](../engine/engine.js)），核心键包括 `stats`、`wrong`、`done`、`wrec`、`vocab`、`gloss`、`mockbest`、`budget`、`lang`、`wtext` 及内部键 `_meta`、`_undo`（[references/design.md](../references/design.md)）。

---

## 1. 视觉化、交互式讲解，而不是大段文字

### 要求
每个知识点小节应通过图示、步进可视化或可动手操作组件讲解概念，再配以简短要点与自测题，避免大段纯文字堆砌；步进交互控件在内容高度变化时应保持按钮在屏幕上的位置稳定。

### 现状
- **编写规范**：[SKILL.md](../SKILL.md) 与 [references/pedagogy.md](../references/pedagogy.md) 规定每个概念小节必须包含图示或交互组件，将纯文本小节定义为缺陷。
- **引擎视觉与交互原语**：
  - `keepPos(anchor, fn)` 与 `stepPlayer(el, steps, drawStep, opts)`（[engine/engine.js](../engine/engine.js)）提供步进播放与按钮位置锁定；
  - `svT`、`svDefs`、`svEdge`、`svNode`、`svBadge` 提供双语 SVG 绘图工具；
  - 内置 5 类交互练习组件：`bucketGame`、`flashcards`、`codeCloze`、`textCloze`（通用文本/公式完形）与 `judgeDrill`，并内建 `.boxes`/`.box`、`.svgbox`、`.big-idea`、`.vcards`、`.otree`、`.chain`、`.flow` 视觉样式（[engine/head.html](../engine/head.html)）。
- **跨学科扩展与示例覆盖**：
  - [addons/cs-algorithms/sortviz.js](../addons/cs-algorithms/sortviz.js) 与 [addons/cs-algorithms/sheets.js](../addons/cs-algorithms/sheets.js) 提供排序可视化与 7 种答题纸；
  - [addons/math-tex/tex.js](../addons/math-tex/tex.js) 提供离线 TeX-to-MathML 公式渲染（`M()`/`MD()`）；
  - [addons/cs-theory/automata.js](../addons/cs-theory/automata.js) 提供有限自动机（DFA/NFA/ε-NFA）纯函数核心、自动布局 SVG 状态图、`faRun`/`faQuiz`/`faSubset` 组件与出题生成器；
  - [examples/demo-sorting/](../examples/demo-sorting) 与 [examples/demo-general/](../examples/demo-general) 分别覆盖编程算法与微积分/通用推理场景（包含 `secantViz` 互动 SVG 演示、`.otree`、`.vcards`、`textCloze` 与 `rubric` 自评）；
  - [scripts/verify.py](../scripts/verify.py) 统计页面词数（同时识别英文词与中文汉字数）并对纯文字或超长无组件小节输出 `WARN`，对 `"Widget error"` 及交互点击报错输出 `FAIL`。

### 差距
1. **纯文本与超长文本小节在 `verify.py` 中仍保留为 `WARN`**：为兼容真题导览页（如 `paper/s1` 这类包含蓝图表格与时间分配表但无 `.wmount` 的页面），无组件且有测验/表格的小节不直接置 `FAIL`，依赖人工复核截屏。
2. **肉眼可理解性无法完全自动化**：组件是否“真正讲清楚概念”仍需按 [references/quality.md](../references/quality.md) 人工目视检查；`keepPos` 的像素级零位移在非静态/无头交互环境以外的复杂缩放设备上仍依赖人工确认（**未验证**）。

---

## 2. EN/中文 一键切换

### 要求
所有用户可见文本以 `[English, 中文]` 成对维护；支持顶部栏一键瞬时切换 `EN` / `中文` / `双语` 三种模式并持久化偏好；双语模式下长文本的中文部分应独立换行并用侧边竖线分隔；单道题目支持独立切换译文；支持单语课程隐藏语言切换栏。

### 现状
- **顶栏控件与语言配置**：[engine/head.html](../engine/head.html) 提供 `#langseg` 分段按钮；[engine/engine.js](../engine/engine.js) 的 `setLang(l)`、`curLang()`、`allowedLangs()` 与 [engine/boot.js](../engine/boot.js) 支持 `SITE.course.langs` 限制单语/多语与 `SITE.course.langLabels` 自定义标签。
- **双语分段与纯文本属性同步**：`T(en, zh)` 同时按英文可见字符 `> 40` 或中文可见字符 `> 22` 触发 `.blk` 换行竖线规则；`TL(en, zh)` 与 `data-tl-en`/`data-tl-zh`、`data-title-en`/`data-title-zh`、`SITE.onLang(fn)` 同步更新 `<select>` 下拉选项（包括 [addons/cs-algorithms/sortviz.js](../addons/cs-algorithms/sortviz.js) 与 [addons/cs-algorithms/sheets.js](../addons/cs-algorithms/sheets.js)）、按钮 `title` 与词汇提示框（不再强拼中英）。
- **全路由验证**：[scripts/verify.py](../scripts/verify.py) 在全部配置语言模式下遍历所有路由检查 JS 与组件错误。

### 差距
1. **多语种语义覆盖仍以 EN/中文 键名模型为基础**：虽然可通过 `langs` 与 `langLabels` 适配单语或借用两套位置展示其他语言对，但引擎默认静态文案内置的是英文与中文两套文本，若要原生支持第三语种内置 UI 文案仍需扩展文案表。
2. **漏翻文本与双语排版美观度**：`verify.py` 能检查全部路由切语无报错，但无法用程序判断课程作者在 `中文` 字段内是否误填了未翻译英文，视觉排版仍需按 [references/quality.md](../references/quality.md) 目检。

---

## 3. 低调、可折叠的“背景知识回顾”

### 要求
对课件默认学生已掌握的前置背景知识，以低调、默认折叠的形式提供“背景知识回顾（Refresher）”，避免干扰主学习路径。

### 现状
- [engine/engine.js](../engine/engine.js) 的 `RV(en, zh, body)` 生成默认无 `open` 属性的 `<details class="rv">`，搭配 [engine/head.html](../engine/head.html) 的虚线灰字弱化样式。
- [scripts/verify.py](../scripts/verify.py) 在统计主线词数时跳过 `.rv`，并在 375px 宽屏测试中强制展开 `#page details.rv` 检验展开后无横向滚动溢出。

### 差距
1. **`.rv` 样式仍兼用于页面辅助折叠块**：`#/save` 预览、`#/ai` 预览、`#/vocab` 全表与真题折叠列表共用了 `details.rv` 类，门禁未单独区分“课程内容 Refresher 是否误设默认 `open`”。
2. **真机折叠动画与触控交互**：在无头 Chromium 已覆盖 375px 展开态宽度检查，但 iOS/Android 真机触控展开观感**未验证**。

---

## 4. 每道题都有“不会”选项

### 要求
每道题必须提供“不会（Don't know）”按钮；点击后立即展示答案与解析并按错题记入错题本，避免学生靠猜测通过题目。

### 现状
- `renderQuestion()`（[engine/engine.js](../engine/engine.js)）在全部 4 种题型（`mcq`、`multi`、`fill` 与新增的 `rubric` 自评简答/推导题）中均渲染 `.dk`（`🤷 Don't know / 不会`）按钮；点击后记错、更新题史，并将非随机题写入 `wrong` 错题本（模拟考 `opts.deferred` 下延后到交卷统一揭晓）。
- [scripts/verify.py](../scripts/verify.py) 不仅校验所有路由 `.q` 与 `.dk` 数量相等，还执行交互烟雾测试：实际点击 `.dk` 验证标错反馈，并启动模拟考验证动态生成试卷内的题目全部带 `.dk` 且可交卷出分。

### 差距
1. **互动练习组件仍采用“看答案”而非错题本入库**：`codeCloze`、`textCloze`、`judgeDrill` 与 `addons/cs-algorithms/sheets.js` 通过 `wRec` 记录得分，其 `Show answers` 不向 `wrong` 错题本写入单空错误（因它们归属于练习组件而非 `SITE.bank` 题库）。

---

## 5. 章节测验：题目相似但不重复

### 要求
每章末的章节测验（`g: 'final'`）应考查与本章节相同的技能，但必须是新场景、新数值或新代码变体，不得逐字重复小节练习题。

### 现状
- [examples/demo-sorting/](../examples/demo-sorting) 两章各有 9 道 `final` 题，[examples/demo-general/](../examples/demo-general) 有 8 道 `final` 题，均不与小节练习重复。
- [scripts/verify.py](../scripts/verify.py) 对同章与跨章全部非 `final` 题比对 `final` 题的英文题干、中文题干及代码片段，同时检测 `final` 组内部自重复，命中即 `FAIL`；不足 8 题发 `WARN`。

### 差距
1. **同义微调与知识点覆盖度无法纯靠静态字符串判定**：出于允许合理“同题型换数字变体”的考虑，`verify.py` 不做模糊编辑距离拦截，因此极微小的措辞改动或“题干是否真正覆盖本章重点”仍依赖作者与人工审核；`final < 8` 对已构建章节仍为 `WARN`（需配合实际课程质量检查）。

---

## 6. 输出为单个 HTML 文件，可在手机上打开

### 要求
构建产物必须为完全离线自包含的单个 `.html` 文件（不依赖 CDN 或外部目录文件），支持 `file://` 双击或分享后直接在手机浏览器打开，且在 375px 手机宽度下无页面级横向滚动。

### 现状
- [scripts/build.py](../scripts/build.py) 内联所有 CSS/JS（含新增的离线 MathML 渲染器 [addons/math-tex/tex.js](../addons/math-tex/tex.js)），把课程文件夹内的本地 `<img src="相对路径">` 内嵌为 `data:` URI，拒绝 `</script`、外部 `<script>`/`<link>` 与远程图片，并用 `node --check` 校验语法。
- [scripts/verify.py](../scripts/verify.py) 在运行时检查所有页面不存在非 `data:`/`blob:` 的外部资源加载，并在 `375x800` 视口检查折叠与展开 `<details.rv>` 后的 `scrollWidth <= 376`。

### 差距
1. **手机真机物理环境差异**：`bucketGame` 的 HTML5 Drag & Drop 在移动端仍由点击交互兜底；iOS Safari / Android Chrome / 微信/网盘内置浏览器的真实真机打开、软键盘弹出、本地 `<input type="file">` 选择及剪贴板写入行为无法在桌面无头环境中覆盖（**未验证**）。

---

## 7. 学习进度可在不同版本/浏览器/设备间迁移

### 要求
学习进度在本地持久化，同浏览器打开新版文件应保留；跨版本、跨浏览器或跨设备迁移时通过可校验的存档码或存档文件完成；**存档头部和下载文件名均需包含导出时间与来源浏览器，并带有版本号**。

### 现状
- **格式、头部与文件名**：见 [engine/engine.js](../engine/engine.js) 与 [references/design.md](../references/design.md)。头部固定格式 `SSB-SAVE fmt<SAVE_FMT> · ... v<site> ... · <YYYY-MM-DD> <HH:MM> <UTC±offset> · <br.b> <br.v> / <br.os> · ... check <hex>`；文件名 `<savePrefix || id>_save_v<site>_<YYYY-MM-DD>_<HHMM>_<Browser>-<OS>.txt`；Payload 包含 `fmt`、`site`、`at`、`tz`、`browser`、`data`。
- **已修复的数据安全与构建防护**：
  - `saveMerge` 优先过滤 `SAVE_KEEP` 与 `tm:*`（未初始化也不污染）、对包含 `.t` 的自定义对象按最新时间戳合并、避免已掌握/更近解决的错题被旧存档复活、并支持基本类型合并；`replace` 保留 `SAVE_KEEP` 与 `tm:*`。
  - `saveBoot` 与 `saveParse` 严格校验 `fmt` 为 `>= 1` 的整数及迁移函数合法性，迁移写回失败时不推进 `_meta.fmt`；`LS.set` 写入失败时弹出醒目的本地备份提醒。
  - [scripts/build.py](../scripts/build.py) 强制要求 `version` 并拒绝未改名的 `'course-id'`/`'site'`（模板需显式 `--allow-template`）；[scripts/verify.py](../scripts/verify.py) 新增 `--prev` 参数检测跨版本题目位置 ID 漂移，并在自动化测试与 Node 单元测试中覆盖往返、冲突合并、`j` 无压缩回退与异常拒绝路径。
  - `#/save` 与首页文案已区分 Chromium 自动继承与 Firefox 按文件隔离行为。

### 差距
1. **UA 识别固有限制与文件名不含浏览器小版本**：`saveBrowser()` 依赖 `navigator.userAgent` 近似识别（例如 Brave 等伪装 UA 或精简 UA 下仍归为 Chrome），下载文件名只保留 `<Browser>-<OS>`（头部保留 `<Browser> <MajorVersion> / <OS>`）。
2. **实机跨浏览器流转**：Node 单元测试与无头 Chromium 验证已覆盖迁移、冲突合并与错误路径，但 Firefox / Safari 真实 `file://` 跨版本打开与手机真机文件导入导出流转仍属**未验证**。

---

## 8. 剩余关注点与未验证清单

### 当前仍需注意的边界（按重要性排序）
1. **【中 / 门禁策略】主观与视觉质量无法全自动判定**：纯文字或 `final < 8` 仍保持 `WARN`（以兼容真题导览或特定章节），同义变体相似度与译文质量仍须配合 [references/quality.md](../references/quality.md) 人工审查。
2. **【中 / 学科泛化深度】高阶非编程交互与任意语种表**：目前通用学科已具备公式（`math-tex`）、文本完形（`textCloze`）、评分自评（`rubric`）、SVG 绘图与树/卡片组件，但特定学科专属组件（如化学结构式、音频/口语评测、多语种 UI 文案字典）需后续按 `addons/` 契约逐步扩充。
3. **【低 / 浏览器 UA 与旧接口】**：`saveBrowser()` 在伪装 UA 浏览器下为近似值；非题库练习组件的“看答案”不接入错题本。

### 无法验证（未实测）的部分
- iOS Safari、Android Chrome、Firefox 桌面/移动端与常见手机文件管理器/聊天预览器在真实设备 `file://` 协议下的本地存储隔离表现、软键盘弹出、`input[type=file]` 文件选取、`.txt` 下载与剪贴板拦截回退交互（**未验证**）。
- 实际包含 `SAVE_FMT > 1` 生产数据结构升级后的真实跨版本数据（仓库目前 `SAVE_FMT = 1`、`SAVE_MIGRATE = {}`，仅通过单元测试逻辑验证迁移机制）（**未验证**）。
