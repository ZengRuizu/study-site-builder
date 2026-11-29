/* Practice decks used by the built-in widgets. Reference them in a section with W('bucketGame', 'deckId') etc. */

// Bucket game: sort cards into boxes. items: [en, zh, correctBucketIndex, optional [en, zh] note shown when correct]
DECK.bucket.example = { t: ['Sort each item into its group', '把每一项放进它所属的类别'],
  buckets: [['Group A', 'A 组'], ['Group B', 'B 组']],
  items: [['Item that belongs to A', '属于 A 的项', 0], ['Item that belongs to B', '属于 B 的项', 1, ['why it is B', '为什么是 B']]] };

// Flashcards: [front en, front zh, back en, back zh]
DECK.flash.ch1 = { t: ['Chapter 1 flashcards', '第 1 章记忆卡'], cards: [
  ['Term', '术语', 'Definition in the lecturer’s words.', '讲师原话的定义。']] };

// Text cloze (works for any subject: prose, definitions, formulas, legal/medical rules): blanks are ⟦answer¦alt⟧
DECK.textCloze.example = { t: ['Complete the key statement', '补全核心陈述'],
  text: [
    'When every item increases at a constant rate, the graph is a ⟦straight line¦line⟧ and its slope stays ⟦constant¦unchanged⟧.',
    '当每一项以恒定速率增长时，图像是一条⟦直线⟧，其斜率保持⟦不变¦恒定⟧。'
  ],
  note: ['Optional hint shown under the blanks.', '可选：显示在填空下方的提示。'] };

// Judge drill: true or false / valid or invalid? items: [statement, 1 = true/valid / 0 = false/error, why en, why zh]
DECK.judge.example = { t: ['True or false?', '判断正误？'], labels: [['✓ True', '✓ 正确'], ['✗ False', '✗ 错误']], items: [
  ['A constant function has zero rate of change everywhere.', 1, 'Because its value never changes.', '因为它的取值始终不变。'],
  ['Correlation always implies causation.', 0, 'A third confounding variable may drive both.', '可能存在第三个混淆变量同时影响两者。']] };
