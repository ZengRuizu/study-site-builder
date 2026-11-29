/* =====================================================================
   BOOT — placeholder chapters from SITE.course.chapters, then start the app
   ===================================================================== */
(function () {
  const order = SITE.course.chapters || [];
  order.forEach(([id, num, t]) => { if (!SITE.chapters.find(c => c.id === id)) SITE.chapters.push({ id, num, t, soon: true, sections: [] }); });
  const ix = id => { const i = order.findIndex(x => x[0] === id); return i < 0 ? 999 : i; };
  SITE.chapters.sort((a, b) => ix(a.id) - ix(b.id));
})();
/* ---- boot ---- */
saveBoot();   // stamp stored progress with its format; upgrade older formats (references/design.md)
(function () {
  const langs = allowedLangs(), seg = $('#langseg'), labels = SITE.course.langLabels || {};
  if (seg) {
    $$('button', seg).forEach(b => {
      if (!langs.includes(b.dataset.l)) b.style.display = 'none';
      else if (labels[b.dataset.l]) b.textContent = labels[b.dataset.l];
      b.onclick = () => setLang(b.dataset.l);
    });
    if (langs.length <= 1) seg.style.display = 'none';
  }
  const hasGloss = Object.keys(SITE.GLOSS || {}).length > 0 && langs.some(l => l !== 'zh');
  if (!hasGloss && $('#glbtn')) $('#glbtn').style.display = 'none';
})();
setLang(LS.get('lang', SITE.course.lang || allowedLangs()[0] || 'zh'));
const glSync = () => { document.documentElement.classList.toggle('nogl', !glOn()); const b = $('#glbtn'); if (b) b.classList.toggle('on', glOn()); };
if ($('#glbtn')) $('#glbtn').onclick = () => { LS.set('gloss', !glOn()); glSync(); if (glOn()) glossify($('#page')); };
glSync();
window.addEventListener('hashchange', render);
render();
