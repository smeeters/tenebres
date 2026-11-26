// node test/core.test.js
const A = require('../src/core.js');
const assert = require('assert');
const near = (a, b, e = 0.01, m) => assert(Math.abs(a - b) <= e, `${m || ''} attendu ${b}, obtenu ${a}`);
const h = A.parseHex;
let n = 0; const t = (name, fn) => { fn(); n++; console.log('✓', name); };

t('ratio noir/blanc = 21', () => near(A.contrastRatio(h('#000'), h('#fff')), 21));
t('ratio #777/#fff ≈ 4.48 (échec AA)', () => { const r = A.contrastRatio(h('#777777'), h('#fff')); near(r, 4.48); assert(!A.wcagResults(r).AA); });
t('ratio #767676/#fff ≈ 4.54 (AA)', () => { const r = A.contrastRatio(h('#767676'), h('#fff')); near(r, 4.54); assert(A.wcagResults(r).AA); });
t('pas d\'arrondi favorable (4.499 échoue)', () => assert(!A.wcagResults(4.499).AA));
t('texte large', () => { assert(A.isLargeText(24, 400)); assert(A.isLargeText(19, 700)); assert(!A.isLargeText(18, 700)); assert(!A.isLargeText(20, 400)); });
t('seuils large', () => { const r = A.wcagResults(3.2, { large: true }); assert(r.AA && !r.AAA); });
t('alpha composé', () => near(A.contrastRatio({ r: 0, g: 0, b: 0, a: 0.5 }, h('#fff')), A.contrastRatio(h('#808080'), h('#fff')), 0.05));
t('APCA noir/blanc ≈ 106', () => near(A.apcaLc(h('#000'), h('#fff')), 106.04, 0.1));
t('APCA blanc/noir ≈ -107.9', () => near(A.apcaLc(h('#fff'), h('#000')), -107.88, 0.1));
t('APCA #888/#fff ≈ 63.1', () => near(A.apcaLc(h('#888888'), h('#fff')), 63.06, 0.2));
t('oklab : aller-retour stable', () => {
  const c = h('#4A90E2'); const o = A.rgbToOklab(c);
  const back = A.oklchToRgb(o.L, Math.hypot(o.a, o.b), Math.atan2(o.b, o.a));
  assert(Math.abs(back.r - c.r) <= 1 && Math.abs(back.g - c.g) <= 1 && Math.abs(back.b - c.b) <= 1, JSON.stringify(back));
});
t('daltonisme : rouge/vert confondus en deutéranopie', () => {
  const r = A.simulateColor(h('#D32F2F'), 'deuteranopia'), g = A.simulateColor(h('#388E3C'), 'deuteranopia');
  const d0 = Math.hypot(211 - 56, 47 - 142, 47 - 60);
  const d1 = Math.hypot(r.r - g.r, r.g - g.g, r.b - g.b);
  assert(d1 < d0 / 2, `${d1} vs ${d0}`);
});
t('blanc inchangé par les simulations', () => {
  for (const k of Object.keys(A.CVD)) { const w = A.simulateColor(h('#fff'), k); assert(w.r > 250 && w.g > 250 && w.b > 250, k + JSON.stringify(w)); }
});
t('simulatePixels = simulateColor', () => {
  const d = new Uint8ClampedArray([200, 50, 30, 255]);
  A.simulatePixels(d, 'protanopia');
  const c = A.simulateColor({ r: 200, g: 50, b: 30, a: 1 }, 'protanopia');
  near(d[0], c.r, 1.5); near(d[1], c.g, 1.5); near(d[2], c.b, 1.5);
});
t('achromatopsie = gris', () => { const d = new Uint8ClampedArray([255, 0, 0, 255]); A.simulatePixels(d, 'achromatopsia'); assert(d[0] === d[1] && d[1] === d[2]); });
t('cibles : 44 AAA, 30 AA, 16 isolé AA par espacement, 16 serrés échec', () => {
  const r = A.checkTargets([
    { id: 'a', x: 0, y: 0, w: 44, h: 44 }, { id: 'b', x: 100, y: 0, w: 30, h: 30 },
    { id: 'c', x: 300, y: 0, w: 16, h: 16 },
    { id: 'd', x: 0, y: 200, w: 16, h: 16 }, { id: 'e', x: 18, y: 200, w: 16, h: 16 },
  ]);
  const by = Object.fromEntries(r.map(x => [x.id, x]));
  assert(by.a.AAA && by.a.AA); assert(by.b.AA && !by.b.AAA);
  assert(by.c.AA && by.c.spacingException); assert(!by.d.AA && !by.e.AA);
});
t('titres : saut H1→H3 et absence de H1', () => {
  assert(A.checkHeadings([{ id: 1, level: 1, y: 0, x: 0 }, { id: 2, level: 3, y: 10, x: 0 }]).issues.some(i => /Saut/.test(i.msg)));
  assert(A.checkHeadings([{ id: 1, level: 2, y: 0, x: 0 }]).issues.some(i => /H1/.test(i.msg)));
});
t('typo : 11px échec, justifié', () => {
  const i = A.checkTypography({ size: 11, align: 'justify', lines: 1, chars: 10 });
  assert(i.some(x => x.level === 'fail')); assert(i.some(x => /justifié/.test(x.msg)));
});
t('regex interactif', () => { assert(A.INTERACTIVE_RE.test('Button/Primary')); assert(A.INTERACTIVE_RE.test('btn-close')); assert(!A.INTERACTIVE_RE.test('Background')); });
console.log(`\n${n} tests OK`);

