/* =====================================================================
   ===== Finite automata (DFA / NFA / ε-NFA) — theory-of-computation courses
   Pure core (FA.*, no DOM, testable in Node) + widgets faRun · faQuiz · faSubset
   + question generators FA.genAccept · FA.genStep · FA.genClosure.
   Define a machine once, use it everywhere:
     FA.def('M1', { start: 'q0', accept: ['q2'], edges: 'q0 a q1; q1 b q2; q2 a,b q2; q0 b q0; q1 a q0' });
   An edge is "from symbols to"; several symbols are separated by commas; ε (or eps) is the empty move.
   Optional: states (to fix their order or add isolated ones), alpha (the alphabet, if some symbol
   has no edge), pos: { q0: [0, 0], q1: [1, 0], q2: [2, 1] } (column, row) to copy the paper's layout.
   ===================================================================== */
const FA = { defs: {}, EPS: 'ε', _n: 0 };
const faIsEps = s => s === 'ε' || s === 'eps' || s === 'epsilon' || s === 'λ';
const faKey = (s, a) => s + '\u0001' + a;

FA.make = spec => {
  if (spec && spec._fa) return spec;
  let edges = spec.edges || [];
  if (typeof edges === 'string') edges = edges.split(/[;\n]+/).map(x => x.trim()).filter(Boolean).map(x => {
    const p = x.split(/\s+/); if (p.length !== 3) throw new Error(`FA ${spec.name || ''}: edge "${x}" — write "from symbols to", e.g. "q0 a,b q1"`); return p; });
  const states = [], add = s => { s = String(s); if (!states.includes(s)) states.push(s); };
  (spec.states || []).forEach(add);
  if (spec.start == null) throw new Error(`FA ${spec.name || ''}: no start state`);
  add(spec.start);
  const delta = {}, alpha = [], list = [];
  edges.forEach(([f, syms, t]) => {
    add(f); add(t);
    String(syms).split(',').map(s => s.trim()).filter(s => s !== '').forEach(s => {
      const sym = faIsEps(s) ? FA.EPS : s, k = faKey(f, sym);
      if (sym !== FA.EPS && !alpha.includes(sym)) alpha.push(sym);
      (delta[k] = delta[k] || []); if (!delta[k].includes(String(t))) { delta[k].push(String(t)); list.push([String(f), sym, String(t)]); }
    });
  });
  const accept = (spec.accept || []).map(String);
  accept.forEach(s => { if (!states.includes(s)) throw new Error(`FA ${spec.name || ''}: accept state "${s}" has no edge and is not in states — typo?`); });
  const A = spec.alpha ? spec.alpha.map(String) : alpha.sort();
  const hasEps = list.some(e => e[1] === FA.EPS);
  const isDFA = !hasEps && Object.values(delta).every(v => v.length === 1);
  const complete = isDFA && states.every(s => A.every(a => delta[faKey(s, a)]));
  return { _fa: 1, name: spec.name || '', states, alpha: A, start: String(spec.start), accept, delta, edges: list, hasEps, isDFA, complete,
    pos: spec.pos || null, kind: isDFA ? 'DFA' : hasEps ? FA.EPS + '-NFA' : 'NFA' };
};
FA.def = (name, spec) => (FA.defs[name] = FA.make(Object.assign({ name }, spec)));
FA.get = x => { if (typeof x === 'string') { if (!FA.defs[x]) throw new Error(`FA "${x}" is not defined — FA.def('${x}', {...}) first`); return FA.defs[x]; } return FA.make(x); };

/** states in the machine's own order */
FA.ord = (M, set) => M.states.filter(s => set.includes(s));
FA.close = (M, set) => {
  const seen = new Set(set), st = [...set];
  while (st.length) { const s = st.pop(); (M.delta[faKey(s, FA.EPS)] || []).forEach(t => { if (!seen.has(t)) { seen.add(t); st.push(t); } }); }
  return FA.ord(M, [...seen]);
};
FA.move = (M, set, a) => FA.ord(M, [...new Set(set.flatMap(s => M.delta[faKey(s, a)] || []))]);
FA.step = (M, set, a) => FA.close(M, FA.move(M, set, a));
FA.fmt = set => set.length ? '{' + set.join(', ') + '}' : '∅';
/** a word as a list of symbols: one character each when every symbol is one character, else separated by spaces */
FA.split = (M, w) => {
  if (Array.isArray(w)) return w.map(String);
  w = String(w == null ? '' : w).trim(); if (w === '' || faIsEps(w)) return [];
  return M.alpha.every(a => a.length === 1) ? [...w.replace(/\s+/g, '')] : w.split(/\s+/);
};
FA.word = (M, syms) => syms.length ? (M.alpha.every(a => a.length === 1) ? syms.join('') : syms.join(' ')) : FA.EPS;
/** steps[0] = start (after ε-closure); steps[i] = after reading the i-th symbol. bad = first symbol not in the alphabet */
FA.run = (M, w) => {
  const syms = FA.split(M, w), first = FA.close(M, [M.start]), steps = [{ i: 0, read: null, moved: [M.start], set: first }];
  let set = first, bad = null;
  syms.forEach((a, i) => {
    if (!M.alpha.includes(a) && bad == null) bad = i;
    const moved = FA.move(M, set, a); set = FA.close(M, moved);
    steps.push({ i: i + 1, read: a, moved, set });
  });
  return { syms, steps, set, bad, accepted: set.some(s => M.accept.includes(s)) };
};
FA.accepts = (M, w) => FA.run(M, w).accepted;
/** exam-style written trace: DFA "(q0, abb) ⊢ (q1, bb) ⊢ …", NFA "{q0} –a→ {q0, q1} –b→ …" */
FA.trace = (M, w) => {
  const R = FA.run(M, w);
  if (M.isDFA) return R.steps.map((st, i) => st.set.length ? `(${st.set[0]}, ${FA.word(M, R.syms.slice(i))})` : `(stuck, ${FA.word(M, R.syms.slice(i))})`).join(' ⊢ ');
  return FA.fmt(R.steps[0].set) + R.steps.slice(1).map(st => ` –${st.read}→ ${FA.fmt(st.set)}`).join('');
};
/** subset construction (lazy, reachable sets only), rows in the order they are discovered */
FA.subset = M => {
  const start = FA.close(M, [M.start]), rows = [], seen = {}, q = [start];
  seen[start.join(',')] = 1;
  while (q.length) {
    const set = q.shift(), row = { set, to: {}, acc: set.some(s => M.accept.includes(s)), start: rows.length === 0 };
    M.alpha.forEach(a => { const t = FA.step(M, set, a); row.to[a] = t; const k = t.join(','); if (!seen[k]) { seen[k] = 1; q.push(t); } });
    rows.push(row);
  }
  return rows;
};
FA.toDFA = (M, name) => {
  const rows = FA.subset(M);
  return FA.make({ name: name || (M.name ? M.name + '′' : 'DFA'), start: FA.fmt(rows[0].set), states: rows.map(r => FA.fmt(r.set)),
    accept: rows.filter(r => r.acc).map(r => FA.fmt(r.set)), alpha: M.alpha,
    edges: rows.flatMap(r => M.alpha.map(a => [FA.fmt(r.set), a, FA.fmt(r.to[a])])) });
};
/** random word of length in [lo, hi]; accept: true/false asks for one the machine accepts / rejects (null if none found) */
FA.randWord = (M, opt = {}) => {
  const [lo, hi] = opt.len || [2, 7], rnd = opt.rnd || Math.random;
  for (let k = 0; k < 400; k++) {
    const n = lo + Math.floor(rnd() * (hi - lo + 1)), syms = Array.from({ length: n }, () => M.alpha[Math.floor(rnd() * M.alpha.length)]);
    if (opt.accept == null || FA.run(M, syms).accepted === opt.accept) return FA.word(M, syms);
  }
  return null;
};

/* ---------- drawing: auto layout (breadth-first columns) or pos: {state: [col, row]} ---------- */
FA.layout = M => {
  const r = Math.max(22, Math.max(...M.states.map(s => s.length)) * 4.4 + 9), gx = Math.max(125, 2 * r + 70), gy = Math.max(100, 2 * r + 46);
  let cell = {};
  if (M.pos) M.states.forEach((s, i) => { cell[s] = M.pos[s] || [i, 2]; });
  else {
    const depth = { [M.start]: 0 }, q = [M.start];
    while (q.length) { const s = q.shift(); M.edges.filter(e => e[0] === s).forEach(e => { if (depth[e[2]] == null) { depth[e[2]] = depth[s] + 1; q.push(e[2]); } }); }
    const maxD = Math.max(0, ...Object.values(depth));
    M.states.forEach(s => { if (depth[s] == null) depth[s] = maxD + 1; });
    const cols = {}; M.states.forEach(s => (cols[depth[s]] = cols[depth[s]] || []).push(s));
    const tall = Math.max(...Object.values(cols).map(c => c.length));
    Object.entries(cols).forEach(([d, ss]) => ss.forEach((s, i) => { cell[s] = [+d, i + (tall - ss.length) / 2]; }));
  }
  const pos = {}; M.states.forEach(s => { pos[s] = [r + 58 + cell[s][0] * gx, r + 58 + cell[s][1] * gy]; });
  const W = Math.max(...Object.values(pos).map(p => p[0])) + r + 66, H = Math.max(...Object.values(pos).map(p => p[1])) + r + 62;
  return { pos, r, W, H };
};
const faX = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** the machine in words — the SVG's aria-label, so screen readers and “Copy for AI marking” get the whole diagram */
FA.describe = M => { const by = {}; M.edges.forEach(([f, a, t]) => { const k = f + '\u0001' + a; (by[k] = by[k] || []).push(t); });
  return `${M.name ? M.name + ': ' : ''}${M.kind}. Alphabet {${M.alpha.join(', ')}}. States ${M.states.join(', ')}. Start state ${M.start}. Accepting: ${M.accept.length ? M.accept.join(', ') : 'none'}. Transitions: ${
    Object.entries(by).map(([k, ts]) => { const [f, a] = k.split('\u0001'); return `${f} --${a}--> ${ts.length > 1 ? '{' + ts.join(', ') + '}' : ts[0]}`; }).join('; ') || 'none'}.`; };
/** SVG string. opt.hl: states to highlight; opt.hlEdges: [[from, sym, to], …] to highlight; opt.max: max width in px */
FA.svg = (M, opt = {}) => {
  const L = FA.layout(M), P = L.pos, r = L.r, id = 'fam' + (++FA._n), hl = new Set(opt.hl || []);
  const hlE = new Set((opt.hlEdges || []).map(e => e[0] + '\u0001' + e[2]));
  const groups = {}; M.edges.forEach(([f, a, t]) => { const k = f + '\u0001' + t; (groups[k] = groups[k] || { f, t, syms: [] }).syms.push(a); });
  let out = '';
  const lab = (x, y, s, on) => `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle" font-size="13.5" font-family="var(--mono)" font-weight="${on ? 700 : 500}" fill="${on ? 'var(--accent)' : 'var(--ink)'}" stroke="var(--panel)" stroke-width="4" paint-order="stroke">${faX(s)}</text>`;
  Object.values(groups).forEach(({ f, t, syms }) => {
    const on = hlE.has(f + '\u0001' + t), col = on ? 'var(--accent)' : 'var(--muted)', sw = on ? 2.6 : 1.6, text = syms.join(', ');
    const [x0, y0] = P[f], [x1, y1] = P[t];
    if (f === t) {   // self-loop on the side with the most room: away from this state's other edges
      const used = M.edges.filter(e => e[0] !== e[2] && (e[0] === f || e[2] === f)).map(e => { const o = P[e[0] === f ? e[2] : e[0]]; return Math.atan2(o[1] - y0, o[0] - x0); });
      if (f === M.start) used.push(Math.PI);
      const gap = th => used.length ? Math.min(...used.map(u => { const d = Math.abs(((th - u) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI); return d; })) : 9;
      const th = [-Math.PI / 2, Math.PI / 2, 0, Math.PI, -Math.PI / 4, -3 * Math.PI / 4, Math.PI / 4, 3 * Math.PI / 4].reduce((best, c) => gap(c) > gap(best) + 0.01 ? c : best);
      const pt = (ang, d) => [x0 + Math.cos(ang) * d, y0 + Math.sin(ang) * d].map(v => v.toFixed(1)).join(',');
      out += `<path d="M${pt(th - 0.5, r - 1)} C${pt(th - 0.62, r + 50)} ${pt(th + 0.62, r + 50)} ${pt(th + 0.5, r + 1)}" fill="none" stroke="${col}" stroke-width="${sw}" marker-end="url(#${id}${on ? 'h' : ''})"/>`;
      out += lab(x0 + Math.cos(th) * (r + 46), y0 + Math.sin(th) * (r + 46) + (Math.sin(th) > 0.5 ? 6 : 0), text, on);
      return;
    }
    const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 1, nx = dy / d, ny = -dx / d, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    let k = groups[t + '\u0001' + f] ? 24 : 0;
    M.states.forEach(s => { if (s === f || s === t) return; const [px, py] = P[s], u = ((px - x0) * dx + (py - y0) * dy) / (d * d);
      if (u > 0 && u < 1 && Math.hypot(x0 + u * dx - px, y0 + u * dy - py) < r + 10) k = Math.max(k, r + 34, d * 0.3); });
    const cx = mx + nx * k, cy = my + ny * k, a0 = Math.hypot(cx - x0, cy - y0) || 1, a1 = Math.hypot(cx - x1, cy - y1) || 1;
    const sx = x0 + (cx - x0) / a0 * r, sy = y0 + (cy - y0) / a0 * r, ex = x1 + (cx - x1) / a1 * (r + 2), ey = y1 + (cy - y1) / a1 * (r + 2);
    out += `<path d="M${sx.toFixed(1)},${sy.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}" fill="none" stroke="${col}" stroke-width="${sw}" marker-end="url(#${id}${on ? 'h' : ''})"/>`;
    out += lab(0.25 * sx + 0.5 * cx + 0.25 * ex + nx * 11, 0.25 * sy + 0.5 * cy + 0.25 * ey + ny * 11, text, on);
  });
  const [sx0, sy0] = P[M.start];
  out += `<line x1="${sx0 - r - 40}" y1="${sy0}" x2="${sx0 - r - 3}" y2="${sy0}" stroke="var(--ink)" stroke-width="1.8" marker-end="url(#${id})"/>`;
  M.states.forEach(s => {
    const [x, y] = P[s], on = hl.has(s), fill = on ? 'var(--accent-soft)' : 'var(--panel2)', st = on ? 'var(--accent)' : 'var(--ink)';
    out += `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${st}" stroke-width="${on ? 2.6 : 1.6}"/>`;
    if (M.accept.includes(s)) out += `<circle cx="${x}" cy="${y}" r="${r - 4.5}" fill="none" stroke="${st}" stroke-width="1.4"/>`;
    out += `<text x="${x}" y="${y + 4.5}" text-anchor="middle" font-size="${s.length > 6 ? 11.5 : 14}" font-weight="700" font-family="var(--mono)" fill="var(--ink)">${faX(s)}</text>`;
  });
  const mk = (n, c) => `<marker id="${n}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${c}"/></marker>`;
  return `<svg class="fa-svg" viewBox="0 0 ${Math.ceil(L.W)} ${Math.ceil(L.H)}" width="100%" style="max-width:${Math.round(Math.min(opt.max || Infinity, L.W * 1.3))}px" role="img" aria-label="${faX(FA.describe(M)).replace(/"/g, '&quot;')}"><defs>${mk(id, 'var(--ink)')}${mk(id + 'h', 'var(--accent)')}</defs>${out}</svg>`;
};

/* ---------- question generators: { g: 'gen', t: 'gen', make: FA.genAccept('M1') } ---------- */
const faSay = (en, zh) => [en, zh];
FA.genAccept = (name, opt = {}) => () => {
  const M = FA.get(name), want = Math.random() < 0.5;
  const w = FA.randWord(M, { len: opt.len, accept: want }) ?? FA.randWord(M, { len: opt.len }) ?? 'ε', R = FA.run(M, w), nm = M.name || 'M';
  const why = R.accepted ? faSay(`it ends in ${FA.fmt(R.set)}, which contains an accept state.`, `最后停在 ${FA.fmt(R.set)}，其中有接受态。`)
    : R.set.length ? faSay(`it ends in ${FA.fmt(R.set)}, and no accept state is in it.`, `最后停在 ${FA.fmt(R.set)}，里面没有接受态。`)
    : faSay('the machine gets stuck (no transition), so the word is rejected.', '机器卡住了（没有对应的转移），所以拒绝。');
  return { t: 'mcq', q: faSay(`Does ${nm} accept <code>${faX(w)}</code>?`, `${nm} 接受 <code>${faX(w)}</code> 吗？`), html: opt.html != null ? opt.html : FA.svg(M, { max: 520 }),
    o: [['Accepted', '接受'], ['Rejected', '拒绝']], a: R.accepted ? 0 : 1,
    e: faSay(`Trace: <code>${faX(FA.trace(M, w))}</code> — ${why[0]}`, `过程：<code>${faX(FA.trace(M, w))}</code>——${why[1]}`) };
};
const faPerms = a => a.length <= 1 ? [a] : a.flatMap((x, i) => faPerms(a.filter((_, j) => j !== i)).map(p => [x, ...p]));
const faSetAnswers = set => set.length ? (set.length <= 4 ? faPerms(set) : [set]).map(p => p.join(', ')) : ['∅', 'empty', 'none', 'phi', 'null'];
FA.genStep = (name, opt = {}) => () => {
  const M = FA.get(name), w = FA.randWord(M, { len: opt.len || [2, 4] }) ?? 'ε', R = FA.run(M, w), nm = M.name || 'M';
  const what = M.isDFA ? faSay('which state is it in', '它在哪个状态') : faSay('which set of states is it in', '它所在的状态集合是什么');
  return { t: 'fill', q: faSay(`${nm} starts and reads <code>${faX(w)}</code>. Afterwards, ${what[0]}? (states separated by commas; ∅ if none)`, `${nm} 从起始状态读入 <code>${faX(w)}</code>，读完后${what[1]}？（状态用逗号隔开；没有就写 ∅）`),
    html: opt.html != null ? opt.html : FA.svg(M, { max: 520 }), a: faSetAnswers(R.set), ph: M.isDFA ? M.states[0] : M.states.slice(0, 2).join(', '),
    e: faSay(`<code>${faX(FA.trace(M, w))}</code>${M.hasEps ? ' — take the ${FA.EPS}-closure after every step, and at the start.' : ''}`, `<code>${faX(FA.trace(M, w))}</code>${M.hasEps ? '——开始时和每一步之后都要取 ${FA.EPS}-闭包。' : ''}`) };
};
FA.genClosure = (name, opt = {}) => () => {
  const M = FA.get(name), cand = M.states.filter(s => FA.close(M, [s]).length > 1), s = (cand.length ? cand : M.states)[Math.floor(Math.random() * (cand.length || M.states.length))];
  const c = FA.close(M, [s]), path = c.filter(x => x !== s);
  return { t: 'fill', q: faSay(`In ${M.name || 'M'}, what is ${FA.EPS}-closure(${faX(s)})? (states separated by commas)`, `在 ${M.name || 'M'} 中，${FA.EPS}-closure(${faX(s)}) 是什么？（状态用逗号隔开）`),
    html: opt.html != null ? opt.html : FA.svg(M, { max: 520 }), a: faSetAnswers(c), ph: M.states.slice(0, 2).join(', '),
    e: faSay(`${FA.fmt(c)}: the state itself${path.length ? ', plus ' + path.join(', ') + ', reachable by ${FA.EPS}-moves only' : ' — it has no ${FA.EPS}-moves'}.`, `${FA.fmt(c)}：状态本身${path.length ? '，加上只走 ${FA.EPS} 就能到的 ' + path.join('、') : '——它没有 ${FA.EPS} 转移'}。`) };
};

/* ---------- widgets ---------- */
if (typeof SITE !== 'undefined' && SITE.widgets) {
  SITE.wKinds.fa = 'automaton drill';
  const faCSS = () => { if (document.getElementById('fa-css')) return; const s = document.createElement('style'); s.id = 'fa-css';
    s.textContent = `.fa-tape{display:flex;flex-wrap:wrap;gap:3px;margin:8px 0}.fa-tape span{font-family:var(--mono);min-width:26px;text-align:center;padding:3px 6px;border:1px solid var(--line);border-radius:6px;background:var(--panel2)}.fa-tape span.done{opacity:.45}.fa-tape span.cur{border-color:var(--accent);background:var(--accent-soft);font-weight:700}
.fa-in{width:9em}.fa-tbl input.in{width:8.5em;font-family:var(--mono);padding:3px 6px}.fa-tbl td.ok input,.fa-tbl td.ok{border-color:var(--ok)!important;background:var(--ok-soft)}.fa-tbl td.bad input,.fa-tbl td.bad{border-color:var(--bad)!important;background:var(--bad-soft)}
.fa-q{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:5px 0;border-bottom:1px dashed var(--line)}.fa-q code{min-width:7em}.fa-q .btn.on{outline:2px solid var(--accent)}`;
    document.head.appendChild(s); };
  const faName = M => M.name || M.kind;
  const faCap = (M) => `<div style="font-size:13px;color:var(--muted)">${M.kind} · ${T('start', '起始')} ${faX(M.start)} · ${T('accept', '接受')} ${FA.fmt(M.accept)} · Σ = ${FA.fmt(M.alpha)}${M.isDFA && !M.complete ? ' · ' + T('missing transitions = reject', '缺的转移 = 拒绝') : ''}</div>`;

  /** W('faRun', { fa: 'M1', w: 'abba', title: [en, zh] }) — run a word step by step on the diagram */
  SITE.widgets.faRun = (el, arg = {}) => {
    faCSS(); const M = FA.get(arg.fa);
    let w = arg.w != null ? arg.w : (FA.randWord(M, { len: [3, 6] }) || '');
    el.innerHTML = `<div class="w"><div class="wt">▶ ${arg.title ? T(arg.title[0], arg.title[1]) : T(`Run a word on ${faName(M)}`, `在 ${faName(M)} 上逐步运行`)}</div>${faCap(M)}
      <div class="fa-pic"></div><div class="row"><input class="in fa-in mono" value="${attr(w)}" aria-label="word"><button class="btn sm pri fa-go">${T('Run', '运行')}</button><button class="btn sm fa-rnd">🎲 ${T('Random word', '随机串')}</button></div>
      <div class="fa-tape"></div><div class="msg fa-msg"></div><div class="fa-ctl"></div><details class="fa-tr" style="margin-top:6px"><summary>${T('Written trace (exam style)', '书面过程（考试写法）')}</summary><div class="mono fa-trace" style="margin-top:6px;overflow-wrap:anywhere"></div></details></div>`;
    const pic = $('.fa-pic', el), tape = $('.fa-tape', el), msg = $('.fa-msg', el), ctl = $('.fa-ctl', el);
    const go = () => {
      w = $('.fa-in', el).value; const R = FA.run(M, w); ctl.innerHTML = '';
      $('.fa-trace', el).textContent = FA.trace(M, w);
      if (R.bad != null) { pic.innerHTML = FA.svg(M); tape.innerHTML = ''; msg.innerHTML = `<span class="tag-no">${T(`“${faX(R.syms[R.bad])}” is not in the alphabet`, `“${faX(R.syms[R.bad])}”不在字母表里`)} ${FA.fmt(M.alpha)}</span>`; return; }
      stepPlayer(ctl, R.steps, (st, i) => {
        const prev = i ? R.steps[i - 1].set : [];
        pic.innerHTML = FA.svg(M, { hl: st.set, hlEdges: i ? M.edges.filter(e => e[1] === st.read && prev.includes(e[0])) : [] });
        tape.innerHTML = R.syms.length ? R.syms.map((a, k) => `<span class="${k < i - 1 ? 'done' : k === i - 1 ? 'cur' : ''}">${faX(a)}</span>`).join('') : `<span>${FA.EPS}</span>`;
        let m = i === 0 ? (M.hasEps ? T(`Start: ${FA.EPS}-closure({${faX(M.start)}}) = <b>${FA.fmt(st.set)}</b>`, `开始：${FA.EPS}-closure({${faX(M.start)}}) = <b>${FA.fmt(st.set)}</b>`) : T(`Start in <b>${faX(M.start)}</b>`, `从 <b>${faX(M.start)}</b> 开始`))
          : T(`Read <b>${faX(st.read)}</b>: `, `读入 <b>${faX(st.read)}</b>：`) + (M.isDFA ? `δ(${faX(prev[0] || '—')}, ${faX(st.read)}) = <b>${st.set[0] ? faX(st.set[0]) : '—'}</b>`
            : `δ(${FA.fmt(prev)}, ${faX(st.read)}) = ${FA.fmt(st.moved)}${M.hasEps ? `, ${FA.EPS}-closure → <b>${FA.fmt(st.set)}</b>` : ''}`);
        if (i && !st.set.length) m += ` — ${T('no transition: the machine is stuck', '没有转移：机器卡住了')}`;
        if (i === R.steps.length - 1) m += `<br>${R.accepted ? `<span class="tag-ok">✓ ${T('Accepted', '接受')}</span> ${T('— ends in an accept state.', '——停在接受态。')}` : `<span class="tag-no">✗ ${T('Rejected', '拒绝')}</span> ${st.set.length ? T('— no accept state at the end.', '——结束时不在接受态。') : ''}`}`;
        msg.innerHTML = m;
      });
    };
    $('.fa-go', el).onclick = go;
    $('.fa-in', el).onkeydown = e => { if (e.key === 'Enter') go(); };
    $('.fa-rnd', el).onclick = () => { $('.fa-in', el).value = FA.randWord(M, { len: [3, 7] }) || ''; go(); };
    go();
  };

  /** W('faQuiz', { fa: 'M1', n: 6, len: [2, 7] }) — accepted or rejected? about half of each */
  SITE.widgets.faQuiz = (el, arg = {}) => {
    faCSS(); const M = FA.get(arg.fa), n = arg.n || 6, key = 'fa:acc:' + faName(M);
    const draw = () => {
      const words = [], seen = new Set();
      for (let k = 0; k < n * 6 && words.length < n; k++) { const w = FA.randWord(M, { len: arg.len, accept: k % 2 === 0 }); if (w != null && !seen.has(w)) { seen.add(w); words.push(w); } }
      const pick = {};
      el.innerHTML = `<div class="w"><div class="wt">🎯 ${arg.title ? T(arg.title[0], arg.title[1]) : T(`Accepted or rejected? — ${faName(M)}`, `接受还是拒绝？——${faName(M)}`)}</div>${faCap(M)}
        ${arg.hideDiagram ? '' : FA.svg(M, { max: 560 })}
        ${words.map((w, i) => `<div class="fa-q" data-i="${i}"><code>${faX(w)}</code><button class="btn sm" data-v="1">✓ ${T('Accept', '接受')}</button><button class="btn sm" data-v="0">✗ ${T('Reject', '拒绝')}</button><span class="fa-why" style="font-size:13px"></span></div>`).join('')}
        <div class="row"><button class="btn sm pri fa-chk">${T('Check', '检查')}</button><button class="btn sm fa-new">🎲 ${T('New words', '换一批')}</button><span class="fa-sc"></span> ${wRecHTML(key)}</div></div>`;
      el.onclick = e => {
        const b = e.target.closest('.fa-q .btn'); if (!b) return; const row = b.closest('.fa-q');
        pick[row.dataset.i] = b.dataset.v === '1'; $$('.btn', row).forEach(x => x.classList.toggle('on', x === b));
      };
      $('.fa-new', el).onclick = draw;
      $('.fa-chk', el).onclick = () => {
        let got = 0;
        words.forEach((w, i) => { const R = FA.run(M, w), ok = pick[i] === R.accepted, row = $(`.fa-q[data-i="${i}"]`, el); if (ok) got++;
          $('.fa-why', row).innerHTML = `${ok ? '<span class="tag-ok">✓</span>' : `<span class="tag-no">✗ ${R.accepted ? T('accepted', '接受') : T('rejected', '拒绝')}</span>`} <span class="mono">${faX(FA.trace(M, w))}</span>`; });
        wRec(key, got, words.length, `${faName(M)}: accepted or rejected`);
        $('.fa-sc', el).innerHTML = `<b>${got} / ${words.length}</b>`;
      };
    };
    draw();
  };

  /** W('faSubset', { fa: 'N1' }) — NFA → DFA subset construction table to fill in */
  SITE.widgets.faSubset = (el, arg = {}) => {
    faCSS(); const M = FA.get(arg.fa), rows = FA.subset(M), key = 'fa:sub:' + faName(M);
    const parse = s => { s = String(s).trim(); if (/^(∅|\{\s*\}|empty|none|phi|null|-)$/i.test(s)) return []; return FA.ord(M, s.replace(/[{}()\[\]]/g, ' ').split(/[\s,;]+/).filter(Boolean)); };
    const bad = s => { const p = String(s).replace(/[{}()\[\]]/g, ' ').split(/[\s,;]+/).filter(Boolean); return p.some(x => !M.states.includes(x)); };
    el.innerHTML = `<div class="w"><div class="wt">🧮 ${arg.title ? T(arg.title[0], arg.title[1]) : T(`Subset construction: ${faName(M)} → DFA`, `子集构造：${faName(M)} → DFA`)}</div>${faCap(M)}${FA.svg(M, { max: 560 })}
      ${P(`Each row is one DFA state (a set of ${faName(M)}'s states). Fill in where it goes on each symbol${M.hasEps ? ' — move, then take the ${FA.EPS}-closure' : ''}, and tick the accepting rows. Write sets like <code>${faX(M.states.slice(0, 2).join(', '))}</code>; ∅ for the empty set.`, `每一行是一个 DFA 状态（${faName(M)} 的状态集合）。填出它读每个符号后去哪里${M.hasEps ? '——先走一步，再取 ${FA.EPS}-闭包' : ''}，并勾出接受状态。集合写成 <code>${faX(M.states.slice(0, 2).join(', '))}</code>；空集写 ∅。`)}
      <table class="t fa-tbl"><tr><th>${T('DFA state', 'DFA 状态')}</th>${M.alpha.map(a => `<th>${faX(a)}</th>`).join('')}<th>${T('accept?', '接受？')}</th></tr>
      ${rows.map((r, i) => `<tr><td class="mono">${i === 0 ? '→ ' : ''}${faX(FA.fmt(r.set))}</td>${M.alpha.map(a => `<td data-r="${i}" data-a="${attr(a)}"><input class="in"></td>`).join('')}<td data-r="${i}" data-acc="1"><input type="checkbox"></td></tr>`).join('')}</table>
      <div class="row"><button class="btn sm pri fa-chk">${T('Check', '检查')}</button><button class="btn sm fa-show">${T('Show answer', '看答案')}</button><span class="fa-sc"></span> ${wRecHTML(key)}</div><div class="fa-res"></div></div>`;
    const cells = () => $$('td[data-r]', el);
    $('.fa-chk', el).onclick = () => {
      let got = 0, n = 0, typo = false;
      cells().forEach(td => { const r = rows[+td.dataset.r]; n++; let ok;
        if (td.dataset.acc) ok = $('input', td).checked === r.acc;
        else { const v = $('input', td).value; if (bad(v) && !/^(∅|\{\s*\}|empty|none|phi|null|-)$/i.test(v.trim())) typo = true; ok = v.trim() !== '' && parse(v).join(',') === r.to[td.dataset.a].join(','); }
        td.classList.toggle('ok', ok); td.classList.toggle('bad', !ok); if (ok) got++; });
      wRec(key, got, n, `${faName(M)}: subset construction`);
      $('.fa-sc', el).innerHTML = `<b>${got} / ${n}</b>` + (typo ? ` <span class="tag-no">${T('a state name is not in the machine', '有状态名不在这台机器里')}</span>` : '');
    };
    $('.fa-show', el).onclick = () => {
      cells().forEach(td => { const r = rows[+td.dataset.r]; if (td.dataset.acc) $('input', td).checked = r.acc; else $('input', td).value = FA.fmt(r.to[td.dataset.a]); td.classList.remove('ok', 'bad'); });
      $('.fa-res', el).innerHTML = `<div style="margin-top:8px"><b>${T('The resulting DFA', '得到的 DFA')}</b></div>${FA.svg(FA.toDFA(M), { max: 640 })}`;
    };
  };
}
if (typeof module !== 'undefined') module.exports = FA;
