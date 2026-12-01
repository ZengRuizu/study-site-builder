import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function makeStorage(quotaLimit = Infinity) {
  const map = new Map();
  return {
    get length() { return map.size; },
    key(i) { return [...map.keys()][i] ?? null; },
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) {
      if (map.size >= quotaLimit && !map.has(k)) throw new Error('QuotaExceededError');
      map.set(k, String(v));
    },
    removeItem(k) { map.delete(k); },
    clear() { map.clear(); }
  };
}

function loadEngine(storage = makeStorage()) {
  const listeners = new Map();
  const bodyChildren = [];
  const doc = {
    documentElement: { classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(...cs) { cs.forEach(c => this._s.delete(c)); }, contains(c) { return this._s.has(c); }, toggle(c, on) { on ? this._s.add(c) : this._s.delete(c); } } },
    body: { appendChild(el) { bodyChildren.push(el); } },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    createElement(tag) {
      return { tag, className: '', style: { cssText: '' }, innerHTML: '', id: '', querySelector() { return { onclick: null }; }, remove() {} };
    },
    addEventListener(ev, fn) { listeners.set(ev, fn); }
  };
  const ctx = {
    console,
    Date,
    Math,
    JSON,
    Set,
    Map,
    Array,
    Object,
    String,
    Number,
    RegExp,
    Error,
    Uint8Array,
    TextEncoder,
    TextDecoder,
    Blob: globalThis.Blob,
    Response: globalThis.Response,
    CompressionStream: globalThis.CompressionStream,
    DecompressionStream: globalThis.DecompressionStream,
    btoa: globalThis.btoa,
    atob: globalThis.atob,
    navigator: { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0' },
    localStorage: storage,
    document: doc,
    window: { addEventListener() {}, scrollBy() {}, scrollTo() {}, innerWidth: 1280 },
    MutationObserver: class { observe() {} },
    NodeFilter: { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2 },
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    _bodyChildren: bodyChildren
  };
  ctx.document.getElementById = () => ({});
  vm.createContext(ctx);
  const code = fs.readFileSync(path.join(ROOT, 'engine/engine.js'), 'utf8');
  // Expose lexical top-level const/let helpers on ctx for unit testing
  const expose = '\nglobalThis.__EXPORTS__ = { SITE, LS, T, TL, curLang, allowedLangs, setLang, hlLine, codeHTML, normAns, recordAnswer, qMastered, saveBoot, saveRead, saveWriteAll, saveExport, saveParse, saveMerge, saveApply, saveUndo, saveHash, saveB64, SAVE_FMT, SAVE_MIGRATE, SAVE_KEEP, mockSplit };';
  ctx.globalThis = ctx;
  vm.runInContext(code + expose, ctx);
  ctx.__EXPORTS__.SITE.course = { id: 'unit-course', savePrefix: 'UNIT', title: ['Unit Course', '单元测试课'], lang: 'both' };
  ctx.__EXPORTS__.SITE.version = '2.3';
  return ctx.__EXPORTS__;
}

test('T() marks blk for long English OR long Chinese (>22 chars)', () => {
  const E = loadEngine();
  assert.match(E.T('Short', '短句'), /^<span class="en">Short<\/span><span class="zh">短句<\/span>$/);
  assert.match(E.T('Short', '这是一段超过二十二个汉字的较长中文说明文本用来触发换行'), /class="en blk"/);
  assert.match(E.T('This English sentence is definitely longer than forty chars.', '短'), /class="en blk"/);
});

test('code highlighting: not set = cpp (older courses), plain on request, several languages', () => {
  const E = loadEngine();
  assert.match(E.hlLine('int main() { return 0; }'), /class="c-kw">int/);
  assert.equal(E.hlLine('if x in y:', 'plain'), 'if x in y:');
  assert.match(E.hlLine('def f(x): return x', 'python'), /class="c-kw">def/);
  assert.match(E.hlLine('int main() { return 0; }', 'cpp'), /class="c-kw">int/);
  assert.match(E.hlLine('select name from users', 'sql'), /class="c-kw">select/);
});

test('LS.set shows storage warning when localStorage throws', () => {
  const badStore = makeStorage(0);
  const E = loadEngine(badStore);
  const ok = E.LS.set('stats', { q1: { c: 1, w: 0 } });
  assert.equal(ok, false);
});

test('saveExport / saveParse round-trip including gzip and uncompressed j-fallback', async () => {
  const store = makeStorage();
  const E = loadEngine(store);
  E.LS.set('stats', { 'ch1-1': { c: 2, w: 0, h: '11', t: 1000 } });
  E.LS.set('wrong', ['ch1-2']);
  const exp = await E.saveExport();
  assert.match(exp.code, /^SSB-SAVE fmt1 .* v2\.3 \(unit-course\) .* Chrome 131 \/ Windows .* check [0-9a-f]{8}\nz/);
  assert.match(exp.file, /^UNIT_save_v2\.3_\d{4}-\d{2}-\d{2}_\d{4}_Chrome-Windows\.txt$/);
  const parsed = await E.saveParse(exp.code);
  assert.equal(parsed.fmt, 1);
  assert.equal(parsed.site, '2.3');
  assert.equal(parsed.browser.b, 'Chrome');
  assert.deepEqual(parsed.data.wrong, ['ch1-2']);

  // j fallback when CompressionStream is absent
  const origCS = globalThis.CompressionStream;
  try {
    globalThis.CompressionStream = undefined;
    const E2 = loadEngine(makeStorage());
    E2.LS.set('done', { 'ch1/s1': 1 });
    const expJ = await E2.saveExport();
    assert.match(expJ.code, /\nj/);
    const parsedJ = await E2.saveParse(expJ.code);
    assert.deepEqual(parsedJ.data.done, { 'ch1/s1': 1 });
  } finally {
    globalThis.CompressionStream = origCS;
  }
});

test('saveMerge protects unset SAVE_KEEP/tm:*, prefers newer {t} objects, and prevents mistake resurrection', () => {
  const E = loadEngine();
  const cur = {
    stats: { 'ch1-1': { c: 1, w: 1, h: '01', t: 500 }, 'ch1-2': { c: 0, w: 1, h: '0', t: 100 } },
    wrong: [],
    customObj: { k1: { val: 'local-old', t: 100 } },
    primitive: 'short'
  };
  const imp = {
    lang: 'zh',
    gloss: false,
    budget: 88,
    'tm:s1': 999,
    stats: { 'ch1-1': { c: 0, w: 1, h: '0', t: 200 }, 'ch1-2': { c: 1, w: 1, h: '01', t: 600 } },
    wrong: ['ch1-1'],
    customObj: { k1: { val: 'remote-new', t: 400 } },
    primitive: 'longer-value'
  };
  const merged = E.saveMerge(cur, imp);
  assert.equal('gloss' in merged, false);
  assert.equal('budget' in merged, false);
  assert.equal('tm:s1' in merged, false);
  assert.equal(merged.customObj.k1.val, 'remote-new');
  assert.equal(merged.stats['ch1-1'].t, 500);
  assert.equal(merged.stats['ch1-2'].t, 600);
  assert.equal(merged.wrong.includes('ch1-1'), false);
  assert.equal(merged.primitive, 'longer-value');
});

test('saveApply replace mode preserves local device preferences and timers', () => {
  const store = makeStorage();
  const E = loadEngine(store);
  E.saveWriteAll({ lang: 'en', 'tm:quiz': 12 });
  E.saveApply({ fmt: 1, id: 'unit-course', data: { lang: 'zh', gloss: false, budget: 50, 'tm:other': 99, done: { 'ch1/s1': 1 } } }, 'replace');
  const after = E.saveRead();
  assert.equal(after.lang, 'en');
  assert.equal(after['tm:quiz'], 12);
  assert.equal('gloss' in after, false);
  assert.equal('tm:other' in after, false);
  assert.deepEqual(after.done, { 'ch1/s1': 1 });
});

test('saveParse and saveBoot reject invalid fmt and safely handle failed migrations', async () => {
  const E = loadEngine();
  const mk = obj => {
    const line = 'j' + E.saveB64(new TextEncoder().encode(JSON.stringify(obj)));
    return `SSB-SAVE fmt${obj.fmt} · check ${E.saveHash(line)}\n${line}`;
  };
  await assert.rejects(() => E.saveParse(mk({ fmt: 0, id: 'unit-course', data: {} })), /damaged/);
  await assert.rejects(() => E.saveParse(mk({ fmt: '1', id: 'unit-course', data: {} })), /damaged/);
  await assert.rejects(() => E.saveParse(mk({ fmt: 99, id: 'unit-course', data: {} })), /newer/);
  await assert.rejects(() => E.saveParse(mk({ fmt: 1, id: 'other', data: {} })), /other/);

  // saveBoot does not overwrite _meta on newer fmt
  const store2 = makeStorage();
  const E2 = loadEngine(store2);
  E2.LS.set('_meta', { fmt: 99, site: '9.9', t: 123 });
  E2.saveBoot();
  assert.equal(E2.LS.get('_meta').fmt, 99);
  assert.equal(E2.SITE.saveNewer.fmt, 99);
});

test('addons/cs-algorithms/sim.js and addons/math-tex/tex.js produce expected outputs', async () => {
  const simMod = await import(path.join(ROOT, 'addons/cs-algorithms/sim.js'));
  const T1 = simMod.default;
  const p = T1.partition([7, 2, 9, 4, 1, 8]);
  assert.equal(p.cut, 3);
  assert.deepEqual(p.a, [1, 2, 4, 7, 9, 8]);
  assert.equal(T1.sameExpr('2(n-1)', '2n-2'), true);

  const texMod = await import(path.join(ROOT, 'addons/math-tex/tex.js'));
  const m = texMod.M('\\frac{x^2}{2} + \\alpha');
  assert.match(m, /^<math /);
  assert.match(m, /<mfrac>/);
  assert.match(m, /α/);
  const md = texMod.MD('\\begin{pmatrix}1 & 0\\\\0 & 1\\end{pmatrix}');
  assert.match(md, /display="block"/);
  assert.match(md, /<mtable>/);
  const fl = texMod.M('\\{ a^n b^n \\mid n \\ge 0 \\} \\quad q_0 \\vdash q_1 \\quad \\mathcal{L}');
  assert.match(fl, /∣/);
  assert.match(fl, /⊢/);
  assert.match(fl, /ℒ/);
  assert.doesNotMatch(fl, /merror/);
  assert.match(texMod.M('\\notacommand x'), /<merror>/);   // unknown commands are visible, not silently printed as letters
});

test('mockSplit: by question count, or by past-paper marks (past-paper bank keeps its share)', () => {
  const E = loadEngine(), S = E.SITE;
  const mk = (ch, n) => Array.from({ length: n }, (_, i) => ({ t: 'mcq', ch, id: ch + '-' + (i + 1) }));
  S.chapters = [{ id: 'a' }, { id: 'b' }, { id: 'pp' }];
  S.banks = { a: mk('a', 30), b: mk('b', 10), pp: mk('pp', 10) };
  assert.deepEqual({ ...E.mockSplit(10) }, { a: 6, b: 2, pp: 2 });
  S.course.focus = { bank: 'pp', chapters: { a: { pct: 25 }, b: { pct: 75 } } };
  const per = { ...E.mockSplit(10) };
  assert.equal(per.pp, 2);
  assert.ok(per.b > per.a, 'chapter with more marks gets more questions');
  assert.equal(per.a + per.b, 8);
});

test('cs-theory automata: DFA run, ε-closure, subset construction, generators', async () => {
  const { createRequire } = await import('node:module');
  const FA = createRequire(import.meta.url)(path.join(ROOT, 'addons/cs-theory/automata.js'));
  const D = FA.def('tD', { start: 'q0', accept: ['q2'], edges: 'q0 a q1; q0 b q0; q1 a q1; q1 b q2; q2 a q1; q2 b q0' });   // ends in "ab"
  assert.equal(D.kind, 'DFA'); assert.ok(D.complete);
  for (const [w, ok] of [['ab', true], ['aab', true], ['aba', false], ['', false], ['bab', true]]) assert.equal(FA.accepts(D, w), ok, w);
  assert.equal(FA.trace(D, 'ab'), '(q0, ab) ⊢ (q1, b) ⊢ (q2, ε)');
  const N = FA.def('tN', { start: '0', accept: ['3'], edges: '0 ε 1; 0 eps 2; 1 a 1; 1 b 3; 2 b 2; 2 a 3' });   // a*b | b*a
  assert.equal(N.kind, 'ε-NFA');
  assert.deepEqual(FA.close(N, ['0']), ['0', '1', '2']);
  const rows = FA.subset(N);
  assert.equal(rows.length, 7);
  assert.deepEqual(rows[0].to, { a: ['1', '3'], b: ['2', '3'] });
  const Dn = FA.toDFA(N);
  assert.ok(Dn.isDFA && Dn.complete);
  for (const w of ['', 'a', 'b', 'ab', 'ba', 'aab', 'bba', 'abab', 'aaaab']) assert.equal(FA.accepts(Dn, w), FA.accepts(N, w), w);
  for (let i = 0; i < 50; i++) { const w = FA.randWord(D, { accept: false }); assert.equal(FA.accepts(D, w), false); }
  const g = FA.genAccept('tD')(); assert.equal(g.a, FA.accepts(D, g.q[0].match(/<code>(.*?)<\/code>/)[1]) ? 0 : 1);
  assert.ok(FA.genClosure('tN')().a.includes('0, 1, 2'));
  assert.ok(FA.svg(N).startsWith('<svg') && (FA.svg(N).match(/<circle/g) || []).length === 5);
  assert.throws(() => FA.def('tX', { start: 'q0', accept: ['q9'], edges: 'q0 a q1' }), /q9/);
  assert.throws(() => FA.def('tY', { start: 'q0', edges: 'q0 a' }), /from symbols to/);
});
