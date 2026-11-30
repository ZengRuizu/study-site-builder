/* =====================================================================
   Offline TeX-to-MathML renderer for STEM courses (zero external dependencies).
   Helpers: M(tex) inline math, MD(tex) display block math.
   ===================================================================== */
(function (root) {
  const escXml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const SYM = {
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η',
    theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ',
    pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
    Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
    infty: '∞', partial: '∂', nabla: '∇', forall: '∀', exists: '∃', emptyset: '∅', varnothing: '∅',
    pm: '±', mp: '∓', times: '×', div: '÷', cdot: '·', ast: '∗', star: '⋆', circ: '∘', bullet: '•',
    le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠', approx: '≈', equiv: '≡', sim: '∼', simeq: '≃', prop: '∝', propto: '∝',
    to: '→', rightarrow: '→', leftarrow: '←', leftrightarrow: '↔', Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔', iff: '⇔', implies: '⇒', mapsto: '↦',
    in: '∈', notin: '∉', ni: '∋', subset: '⊂', subseteq: '⊆', supset: '⊃', supseteq: '⊇', cup: '∪', cap: '∩', setminus: '∖',
    land: '∧', lor: '∨', lnot: '¬', neg: '¬', perp: '⊥', parallel: '∥', angle: '∠', triangle: '△',
    mid: '∣', vdash: '⊢', nvdash: '⊬', models: '⊨', vee: '∨', wedge: '∧', top: '⊤', bot: '⊥', therefore: '∴', because: '∵',
    langle: '⟨', rangle: '⟩', lbrace: '{', rbrace: '}', lvert: '|', rvert: '|', Vert: '‖', aleph: 'ℵ', ell: 'ℓ', hbar: 'ℏ',
    longrightarrow: '⟶', Longrightarrow: '⟹', hookrightarrow: '↪', uparrow: '↑', downarrow: '↓', leadsto: '⇝', vdots_: '⋮',
    subsetneq: '⊊', supsetneq: '⊋', nsubseteq: '⊈', ll: '≪', gg: '≫', cong: '≅', oplus: '⊕', otimes: '⊗', square: '□', Box: '□', blacksquare: '■', qed: '∎',
    dots: '…', ldots: '…', cdots: '⋯', vdots: '⋮', ddots: '⋱', prime: '′', deg: '°', '%': '%', '{': '{', '}': '}', '|': '‖', ' ': ' ', ',': '\u2009', ';': '\u2004', '!': ''
  };
  const BIGOP = { sum: '∑', prod: '∏', int: '∫', iint: '∬', oint: '∮', bigcup: '⋃', bigcap: '⋂' };
  const FUNC = new Set('sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh log ln exp lim max min sup inf det gcd dim ker arg'.split(' '));
  const CAL = { A: '𝒜', B: 'ℬ', C: '𝒞', D: '𝒟', E: 'ℰ', F: 'ℱ', G: '𝒢', H: 'ℋ', L: 'ℒ', M: 'ℳ', N: '𝒩', O: '𝒪', P: '𝒫', R: 'ℛ', S: '𝒮', T: '𝒯' };
  const BB = { R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ', E: '𝔼', P: 'ℙ' };

  function parseTeX(src) {
    let i = 0;
    const s = String(src || '').trim();
    const skip = () => { while (i < s.length && /\s/.test(s[i])) i++; };
    const readName = () => {
      if (i >= s.length) return '';
      if (!/[A-Za-z]/.test(s[i])) return s[i++];
      const a = i;
      while (i < s.length && /[A-Za-z]/.test(s[i])) i++;
      return s.slice(a, i);
    };
    const readTextArg = () => {
      skip();
      if (s[i] !== '{') return readName();
      i++;
      let d = 1, out = '';
      while (i < s.length && d > 0) {
        if (s[i] === '{') d++;
        else if (s[i] === '}') { d--; if (d === 0) { i++; break; } }
        out += s[i++];
      }
      return out;
    };
    const readArg = () => {
      skip();
      if (i >= s.length) return '<mrow></mrow>';
      if (s[i] === '{') {
        i++;
        const inner = parseSeq('}');
        if (s[i] === '}') i++;
        return inner;
      }
      return parseAtom();
    };
    const parseMatrix = (env) => {
      const endTag = '\\end{' + env + '}';
      const endPos = s.indexOf(endTag, i);
      const body = endPos < 0 ? s.slice(i) : s.slice(i, endPos);
      i = endPos < 0 ? s.length : endPos + endTag.length;
      const rows = body.split(/\\\\/).map(r => r.split('&').map(c => `<mtd>${texInner(c)}</mtd>`).join(''));
      const tbl = `<mtable>${rows.map(r => `<mtr>${r}</mtr>`).join('')}</mtable>`;
      if (env === 'pmatrix') return `<mrow><mo>(</mo>${tbl}<mo>)</mo></mrow>`;
      if (env === 'bmatrix') return `<mrow><mo>[</mo>${tbl}<mo>]</mo></mrow>`;
      if (env === 'vmatrix') return `<mrow><mo>|</mo>${tbl}<mo>|</mo></mrow>`;
      if (env === 'cases') return `<mrow><mo>{</mo>${tbl}</mrow>`;
      return tbl;
    };
    const parseAtom = () => {
      skip();
      if (i >= s.length) return '<mrow></mrow>';
      const ch = s[i];
      if (ch === '{') return readArg();
      if (ch === '\\') {
        i++;
        const cmd = readName();
        if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac') return `<mfrac>${readArg()}${readArg()}</mfrac>`;
        if (cmd === 'sqrt') {
          skip();
          if (s[i] === '[') {
            i++;
            const deg = parseSeq(']');
            if (s[i] === ']') i++;
            return `<mroot>${readArg()}${deg}</mroot>`;
          }
          return `<msqrt>${readArg()}</msqrt>`;
        }
        if (cmd === 'text' || cmd === 'textrm' || cmd === 'mathrm') return `<mtext>${escXml(readTextArg())}</mtext>`;
        if (cmd === 'mathbf' || cmd === 'boldsymbol') return `<mi mathvariant="bold">${escXml(readTextArg())}</mi>`;
        if (cmd === 'mathcal') { const t = readTextArg(); return `<mi>${escXml(t.split('').map(c => CAL[c] || c).join(''))}</mi>`; }
        if (cmd === 'mathit') return `<mi>${escXml(readTextArg())}</mi>`;
        if (cmd === 'mathtt' || cmd === 'texttt') return `<mi mathvariant="monospace">${escXml(readTextArg())}</mi>`;
        if (cmd === 'operatorname') return `<mi mathvariant="normal">${escXml(readTextArg())}</mi>`;
        if (cmd === 'quad' || cmd === 'qquad') return `<mspace width="${cmd === 'quad' ? 1 : 2}em"></mspace>`;
        if (cmd === 'mathbb') { const t = readTextArg(); return `<mi>${escXml(t.split('').map(c => BB[c] || c).join(''))}</mi>`; }
        if (cmd === 'bar' || cmd === 'overline') return `<mover accent="true">${readArg()}<mo>‾</mo></mover>`;
        if (cmd === 'underline') return `<munder accent="true">${readArg()}<mo>_</mo></munder>`;
        if (cmd === 'tilde') return `<mover accent="true">${readArg()}<mo>~</mo></mover>`;
        if (cmd === 'hat') return `<mover accent="true">${readArg()}<mo>^</mo></mover>`;
        if (cmd === 'vec') return `<mover accent="true">${readArg()}<mo>→</mo></mover>`;
        if (cmd === 'left') { skip(); const d = s[i] === '\\' ? (i++, SYM[readName()] || '') : (s[i++] || ''); return `<mo stretchy="true">${escXml(d === '.' ? '' : d)}</mo>`; }
        if (cmd === 'right') { skip(); const d = s[i] === '\\' ? (i++, SYM[readName()] || '') : (s[i++] || ''); return `<mo stretchy="true">${escXml(d === '.' ? '' : d)}</mo>`; }
        if (cmd === 'begin') return parseMatrix(readTextArg());
        if (BIGOP[cmd]) return `<mo data-big="1">${BIGOP[cmd]}</mo>`;
        if (FUNC.has(cmd)) return `<mi mathvariant="normal">${cmd}</mi>`;
        if (cmd in SYM) return `<mo>${escXml(SYM[cmd])}</mo>`;
        return `<merror><mtext>\\${escXml(cmd)}?</mtext></merror>`;   // unknown command: shown in red, verify.py fails on <merror>
      }
      if (/[0-9]/.test(ch)) {
        const a = i;
        while (i < s.length && /[0-9.]/.test(s[i])) i++;
        return `<mn>${s.slice(a, i)}</mn>`;
      }
      if (/[A-Za-z]/.test(ch)) { i++; return `<mi>${ch}</mi>`; }
      i++;
      return `<mo>${escXml(ch)}</mo>`;
    };
    const parseSeq = (stop) => {
      const items = [];
      while (i < s.length) {
        skip();
        if (i >= s.length || (stop && s[i] === stop)) break;
        let base = parseAtom();
        let sub = null, sup = null;
        while (true) {
          skip();
          if (s[i] === '_' && sub === null) { i++; sub = readArg(); }
          else if (s[i] === '^' && sup === null) { i++; sup = readArg(); }
          else break;
        }
        const under = base.includes('data-big="1"') || base.includes('>lim</mi>');
        if (sub !== null && sup !== null) base = under ? `<munderover>${base}${sub}${sup}</munderover>` : `<msubsup>${base}${sub}${sup}</msubsup>`;
        else if (sub !== null) base = under ? `<munder>${base}${sub}</munder>` : `<msub>${base}${sub}</msub>`;
        else if (sup !== null) base = under ? `<mover>${base}${sup}</mover>` : `<msup>${base}${sup}</msup>`;
        items.push(base);
      }
      return items.length === 1 ? items[0] : `<mrow>${items.join('')}</mrow>`;
    };
    return parseSeq(null);
  }
  const texInner = src => parseTeX(src);
  function texToMathML(tex, display) {
    try { return `<math xmlns="http://www.w3.org/1998/Math/MathML" alttext="${escXml(tex).replace(/"/g, '&quot;')}"${display ? ' display="block"' : ''}>${texInner(tex)}</math>`; }
    catch (e) { return `<code>${escXml(tex)}</code>`; }
  }
  const M = tex => texToMathML(tex, false);
  const MD = tex => texToMathML(tex, true);
  root.M = M;
  root.MD = MD;
  if (root.SITE) {
    root.SITE.tex = texToMathML;
    root.SITE.renderMath = el => {
      if (!el || !el.querySelectorAll) return;
      el.querySelectorAll('.tex').forEach(n => { n.outerHTML = M(n.textContent); });
      el.querySelectorAll('.tex-blk').forEach(n => { n.outerHTML = MD(n.textContent); });
    };
  }
  if (typeof module !== 'undefined') module.exports = { M, MD, texToMathML };
})(typeof globalThis !== 'undefined' ? globalThis : window);
