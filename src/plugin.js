/* Plugin sandbox — Contrast & Accessibility for Penpot. Bundlé par Vite en plugin.js (ES module). */
'use strict';
import A11Y from './core.js';

const NS = 'a11y';                      // namespace pluginData partagé (lisible par d'autres plugins)
const ANNOT_NAME = '♿ A11y · annotations';
const DEFAULT_BG = '#FFFFFF';

// ---------------------------------------------------------------- réglages (utilisé aussi pour le titre du panneau)
function getSetting(k, d) { try { const v = penpot.localStorage.getItem(k); return v == null || v === '' ? d : v; } catch (e) { return d; } }
function setSetting(k, v) { try { penpot.localStorage.setItem(k, v); } catch (e) { /* noop */ } }

// L'interface « Lanterne » est toujours sombre (pas de thème clair) : pas de paramètre de thème,
// et pas d'écoute de penpot.on('themechange') puisque rien côté UI n'en tient compte.
// Le titre du panneau suit la dernière langue choisie dans l'UI (mémorisée via setSetting('lang', …)) ;
// par défaut (aucun choix mémorisé), il s'ouvre en anglais.
const PANEL_TITLE = { en: "It's Darkness", fr: "C'est les ténèbres" };
penpot.ui.open(PANEL_TITLE[getSetting('lang', 'en')] || PANEL_TITLE.en, 'index.html', { width: 480, height: 760 });

const send = (type, payload) => penpot.ui.sendMessage({ type, payload });

// ---------------------------------------------------------------- helpers shapes
const isText = s => s && s.type === 'text';
const isContainer = s => s && (s.type === 'board' || s.type === 'group' || s.type === 'boolean');
const kids = s => (s && Array.isArray(s.children) ? s.children : []);

function absBounds(s) {
  const b = s.bounds || { x: s.x, y: s.y, width: s.width, height: s.height };
  return { x: b.x, y: b.y, w: b.width, h: b.height };
}
function contains(outer, inner) {
  return outer.x <= inner.x + 0.5 && outer.y <= inner.y + 0.5 &&
    outer.x + outer.w >= inner.x + inner.w - 0.5 && outer.y + outer.h >= inner.y + inner.h - 0.5;
}
function centerIn(outer, inner) {
  const cx = inner.x + inner.w / 2, cy = inner.y + inner.h / 2;
  return cx >= outer.x && cx <= outer.x + outer.w && cy >= outer.y && cy <= outer.y + outer.h;
}
function isVisible(s) {
  for (let n = s; n; n = n.parent) { if (n.hidden || n.visible === false) return false; }
  return true;
}

/** Remplissages d'un shape -> [{color:{r,g,b,a}, kind:'solid'|'gradient'|'image'}] (du dessous vers le dessus). */
function readFills(s) {
  let fills = s.fills;
  if (fills === 'mixed' && isText(s)) {
    try { fills = s.getRange(0, 1).fills; } catch (e) { fills = []; }
  }
  if (!Array.isArray(fills)) return [];
  const op = typeof s.opacity === 'number' ? s.opacity : 1;
  // Penpot : fills[0] est dessiné au-dessus -> on inverse pour composer du bas vers le haut
  return fills.slice().reverse().map(f => {
    if (f.fillImage) return { kind: 'image' };
    if (f.fillColorGradient) {
      const stops = (f.fillColorGradient.stops || []).map(st => {
        const c = A11Y.parseHex(st.color); if (c) c.a = (st.opacity == null ? 1 : st.opacity) * op; return c;
      }).filter(Boolean);
      return { kind: 'gradient', stops };
    }
    const c = A11Y.parseHex(f.fillColor);
    if (!c) return null;
    c.a = (f.fillOpacity == null ? 1 : f.fillOpacity) * op;
    return { kind: 'solid', color: c, ref: f.fillColorRefId ? { file: f.fillColorRefFile, id: f.fillColorRefId } : null };
  }).filter(Boolean);
}

function readStrokes(s) {
  if (!Array.isArray(s.strokes)) return [];
  const op = typeof s.opacity === 'number' ? s.opacity : 1;
  return s.strokes.map(st => { const c = A11Y.parseHex(st.strokeColor); if (!c || st.strokeColorGradient) return null; c.a = (st.strokeOpacity == null ? 1 : st.strokeOpacity) * op; return { color: c, w: st.strokeWidth || 1 }; }).filter(Boolean);
}
/** Couleur dominante d'un groupe / SVG / booléen (remplissages et traits, pondérés par la surface). */
function dominantColor(root) {
  const score = new Map();
  const add = (c, weight) => { if (!c || c.a < 0.2) return; const k = A11Y.toHex(c); score.set(k, (score.get(k) || 0) + weight); };
  const visit = (n) => {
    if (hiddenSelf(n)) return;
    if (n !== root && isText(n)) return;
    const b = absBounds(n), area = Math.max(1, b.w * b.h);
    if (!isContainer(n) || n.type === 'boolean') {
      const f = readFills(n).filter(x => x.kind === 'solid'); if (f.length) add(f[f.length - 1].color, area);
      readStrokes(n).forEach(st => add(st.color, Math.max(1, (b.w + b.h) * 2 * st.w)));
    }
    if (n.type !== 'boolean') kids(n).forEach(visit);
  };
  visit(root);
  let best = null, max = 0; score.forEach((v, k) => { if (v > max) { max = v; best = k; } });
  return best ? A11Y.parseHex(best) : null;
}

/** Couleur du premier plan (texte, forme, icône en groupe ou au trait). */
function fgOf(s) {
  const fills = readFills(s);
  const mixed = s.fills === 'mixed';
  const top = fills[fills.length - 1];
  if (!top) {
    const st = readStrokes(s); if (st.length) return { color: st[st.length - 1].color, mixed, stroke: true };
    if (isContainer(s) || s.type === 'svg-raw') { const d = dominantColor(s); if (d) return { color: d, mixed, dominant: true }; }
    return { color: null, mixed };
  }
  if (top.kind !== 'solid') return { color: null, complex: top.kind, mixed };
  let c = top.color;
  // compose les fills inférieurs si le fill du dessus est translucide
  for (let i = fills.length - 2; i >= 0 && c.a < 1; i--) {
    if (fills[i].kind === 'solid') c = { ...A11Y.blend(c, { ...fills[i].color, a: 1 }), a: Math.min(1, c.a + fills[i].color.a * (1 - c.a)) };
  }
  return { color: c, mixed, ref: top.ref };
}

/** Calque d'annotation du plugin (le groupe est toujours à la racine de la page). */
function isAnnotNode(n) { return n.name === ANNOT_NAME || (n.parent && !n.parent.parent && n.type === 'group' && safeGet(n, 'annotation') === '1'); }
const hiddenSelf = n => n.hidden || n.visible === false;

/**
 * Couleur de fond effective sous `shape`.
 * Parcours paresseux du dessus vers le dessous ; s'arrête au premier calque opaque qui couvre l'élément.
 * Ordre z : un parentIndex plus élevé = dessiné au-dessus.
 */
function bgOf(shape) {
  const b = absBounds(shape);
  const layers = [];          // couleurs du dessus vers le dessous
  let complex = null, source = null, partial = false, done = false;
  const consume = (node, fills, covers) => {
    for (let i = fills.length - 1; i >= 0 && !done; i--) {
      const f = fills[i];
      if (f.kind !== 'solid') { complex = complex || { kind: f.kind, id: node.id, name: node.name }; if (f.kind === 'image') done = true; continue; }
      if (!covers) partial = true;
      if (!source) source = { id: node.id, name: node.name };
      layers.push(f.color);
      if (f.color.a >= 1) done = true;
    }
  };
  const visit = (node) => {
    if (done || node.id === shape.id || hiddenSelf(node) || isAnnotNode(node)) return;
    const nb = absBounds(node);
    if (!centerIn(nb, b)) return;
    if (isContainer(node)) {
      const ch = kids(node).slice().sort((a, c) => c.parentIndex - a.parentIndex);
      for (const k of ch) { visit(k); if (done) return; }
    }
    if (node.type !== 'group' && node.type !== 'text') { const f = readFills(node); if (f.length) consume(node, f, contains(nb, b)); }
  };
  let node = shape;
  while (node && node.parent && !done) {
    const parent = node.parent;
    const siblings = kids(parent).filter(k => k.parentIndex < node.parentIndex).sort((a, c) => c.parentIndex - a.parentIndex);
    for (const sib of siblings) { visit(sib); if (done) break; }
    if (!done && parent.type !== 'group' && parent.parent && !hiddenSelf(parent)) { const f = readFills(parent); if (f.length) consume(parent, f, true); }
    node = parent;
  }
  let c = A11Y.parseHex(DEFAULT_BG);
  for (let i = layers.length - 1; i >= 0; i--) c = A11Y.blend(layers[i], c);
  return { color: c, source, complex, partial };
}

function textInfo(s) {
  if (!isText(s)) return null;
  let size = s.fontSize, weight = s.fontWeight, lh = s.lineHeight, style = s.fontStyle;
  if ([size, weight, lh].includes('mixed')) {
    // on prend la plus petite taille rencontrée (cas le plus défavorable)
    const n = (s.characters || '').length;
    let min = Infinity, w = '400';
    for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 20))) {
      try { const r = s.getRange(i, i + 1); const v = parseFloat(r.fontSize); if (v < min) { min = v; w = r.fontWeight; lh = r.lineHeight; } } catch (e) { /* noop */ }
    }
    size = String(min); weight = w;
  }
  const sz = parseFloat(size) || 14;
  const lhr = parseFloat(lh) || null;
  const tb = s.textBounds || { width: s.width, height: s.height };
  const lines = lhr ? Math.max(1, Math.round(tb.height / (sz * lhr))) : 1;
  return {
    size: sz, weight: parseInt(weight, 10) || 400, lineHeight: lhr, lines,
    letterSpacing: s.letterSpacing, transform: s.textTransform, align: s.align,
    italic: style === 'italic', chars: (s.characters || '').length, width: tb.width,
    large: A11Y.isLargeText(sz, weight), text: (s.characters || '').slice(0, 60),
  };
}

/** Repères APCA simplifiés : [minimum, recommandé]. */
function apcaTargets(ti, kind) {
  if (kind === 'boundary') return [30, 45];
  if (!ti) return [45, 60];
  const big = ti.size >= 24 || (ti.size >= 18.66 && ti.weight >= 700);
  if (big) return [45, 60];
  if (ti.size >= 16 || ti.weight >= 600) return [60, 75];
  return [75, 90];
}
function isIconish(n) {
  if (isText(n)) return false;
  const b = absBounds(n);
  if (Math.max(b.w, b.h) > 64) return false;
  if (['path', 'svg-raw', 'boolean'].includes(n.type)) return true;
  if (n.type === 'group' || n.type === 'board') { let hasText = false; walk(n, x => { if (isText(x)) hasText = true; }); return !hasText && /icon|ico|picto|svg|glyph/i.test(n.name); }
  return false;
}

function pairFor(fgShape, bgShape) {
  const fg = fgOf(fgShape);
  const bg = bgShape ? { color: fgOf(bgShape).color, source: { id: bgShape.id, name: bgShape.name }, manual: true } : bgOf(fgShape);
  const ti = textInfo(fgShape);
  const out = {
    fgId: fgShape.id, fgName: fgShape.name, bgId: bg.source && bg.source.id, bgName: bg.source ? bg.source.name : null,
    isText: !!ti, text: ti, fgMixed: fg.mixed, complex: fg.complex || (bg.complex && bg.complex.kind) || null,
    partial: !!bg.partial, manual: !!bg.manual,
  };
  if (!fg.color || !bg.color) return { ...out, error: fg.complex ? 'FG_GRADIENT_OR_IMAGE' : 'COLOR_NOT_FOUND' };
  const ratio = A11Y.contrastRatio(fg.color, bg.color);
  return {
    ...out,
    fg: A11Y.toHex(fg.color), fgAlpha: fg.color.a, bg: A11Y.toHex(bg.color), ratio,
    apca: A11Y.apcaLc(fg.color, bg.color), apcaT: apcaTargets(ti, ti ? 'text' : 'shape'),
    fgSource: fg.stroke ? 'stroke' : fg.dominant ? 'dominant' : 'fill',
    result: A11Y.wcagResults(ratio, { kind: ti ? 'text' : 'ui', large: ti && ti.large }),
  };
}

// ---------------------------------------------------------------- portée
function topBoard(s) {
  let b = null;
  for (let n = s; n && n.parent; n = n.parent) if (n.type === 'board') b = n;
  return b;
}
function walk(node, fn) { if (hiddenSelf(node) || isAnnotNode(node)) return; fn(node); for (const k of kids(node)) walk(k, fn); }
function scopeShapes(scope) {
  const out = [];
  if (scope === 'page') {
    const root = penpot.root; if (root) for (const k of kids(root)) walk(k, s => out.push(s));
  } else {
    const sel = penpot.selection;
    const roots = sel.length ? sel : [];
    const seen = new Set();
    for (const r of roots) walk(r, s => { if (!seen.has(s.id)) { seen.add(s.id); out.push(s); } });
  }
  // walk() élague déjà les calques masqués et les annotations ; on vérifie seulement les ancêtres de la sélection
  return scope === 'page' ? out : out.filter(s => isVisible(s) && !isAnnotation(s));
}
function isAnnotation(s) {
  for (let n = s; n; n = n.parent) if (isAnnotNode(n)) return true;
  return false;
}
/** Accepte soit une chaîne de portée ('page'/'selection'), soit un tableau de calques déjà
 * parcouru (cas d'auditAll, qui ne parcourt l'arbre qu'une seule fois pour les 7 audits). */
function shapesFor(scopeOrShapes) { return Array.isArray(scopeOrShapes) ? scopeOrShapes : scopeShapes(scopeOrShapes); }
function byId(id) { const p = penpot.currentPage; return p ? p.getShapeById(id) : null; }
function safeGet(s, k) { try { return s.getSharedPluginData(NS, k); } catch (e) { return ''; } }
function safeSet(s, k, v) { try { s.setSharedPluginData(NS, k, v); } catch (e) { /* noop */ } }

// ---------------------------------------------------------------- sélection
let needPair = false;
function describeSelection(withPair) {
  if (withPair === undefined) withPair = needPair;
  const sel = penpot.selection;
  if (!sel.length) return { count: 0 };
  const info = { count: sel.length, items: sel.slice(0, 2).map(s => ({ id: s.id, name: s.name, type: s.type })) };
  if (!withPair) { /* rien : calcul du contraste à la demande */ }
  else if (sel.length === 1) info.pair = pairFor(sel[0], null);
  else if (sel.length === 2) {
    // le calque au-dessus (dans le même parent) est le premier plan ; un texte l'emporte
    let [a, b] = sel;
    if (isText(b) && !isText(a)) [a, b] = [b, a];
    else if (!isText(a) && a.parent && b.parent && a.parent.id === b.parent.id && a.parentIndex < b.parentIndex) [a, b] = [b, a];
    info.pair = pairFor(a, b);
  }
  const s0 = sel[0];
  info.annot = {
    landmark: safeGet(s0, 'landmark'), landmarkLabel: safeGet(s0, 'landmarkLabel'), heading: safeGet(s0, 'heading'),
    alt: safeGet(s0, 'alt'), decorative: safeGet(s0, 'decorative') === '1',
  };
  info.board = topBoard(s0) ? { id: topBoard(s0).id, name: topBoard(s0).name } : null;
  return info;
}

// ---------------------------------------------------------------- audits
// Chaque fonction accepte soit une portée ('page'/'selection'), soit un tableau de calques déjà
// obtenu — voir shapesFor() et auditAll() ci-dessous, qui ne parcourent l'arbre qu'une seule fois.
function auditContrast(scope) {
  const shapes = shapesFor(scope).filter(isText).filter(s => (s.characters || '').trim());
  return shapes.map(s => pairFor(s, null));
}
function textSizes(scope) {
  const m = new Map();
  shapesFor(scope).filter(isText).forEach(t => { const sz = Math.round(textInfo(t).size); m.set(sz, (m.get(sz) || 0) + 1); });
  return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([size, count]) => ({ size, count }));
}
function isImage(s) {
  if (s.type === 'image') return true;
  return Array.isArray(s.fills) && s.fills.some(f => f.fillImage);
}
function auditAlt(scope) {
  return shapesFor(scope).filter(isImage).map(s => ({
    id: s.id, name: s.name, alt: safeGet(s, 'alt'), decorative: safeGet(s, 'decorative') === '1',
  }));
}
/** Un seul parcours de l'arbre pour les 3 audits (au lieu d'un scopeShapes() par audit). */
function auditAll(scope) {
  const shapes = scopeShapes(scope);
  return { contrast: auditContrast(shapes), alt: auditAlt(shapes), sizes: textSizes(shapes) };
}

// ---------------------------------------------------------------- vision : échantillonnage du fond
/** Échantillonne les pixels sous un texte : masque le texte, exporte son board, réaffiche. */
async function exportBehind(id) {
  const s = byId(id); if (!s) throw new Error('LAYER_NOT_FOUND');
  const host = topBoard(s) || s.parent;
  if (!host || !host.export) throw new Error('NO_PARENT_BOARD');
  const prev = s.hidden; s.hidden = true;
  try {
    const bytes = await host.export({ type: 'png', scale: 1 });
    const hb = absBounds(host), sb = absBounds(s);
    return { bytes, crop: { x: sb.x - hb.x, y: sb.y - hb.y, w: sb.w, h: sb.h } };
  } finally { s.hidden = prev; }
}

// ---------------------------------------------------------------- couleur corrigée (tokens / bibliothèque)
/** Couleurs disponibles pour une suggestion : tokens actifs + couleurs de bibliothèque. Lecture seule. */
function colorCandidates() {
  const out = [];
  const lib = penpot.library && penpot.library.local;
  if (!lib) return out;
  try {
    (lib.colors || []).forEach(c => {
      const col = A11Y.parseHex(c.color); if (!col) return;
      col.a = c.opacity == null ? 1 : c.opacity;
      out.push({ name: c.name || c.color, color: col, source: 'library' });
    });
  } catch (e) { /* bibliothèque indisponible */ }
  try {
    const cat = lib.tokens;
    (cat && cat.sets || []).filter(s => s.active).forEach(set => {
      (set.tokens || []).filter(t => t.type === 'color').forEach(t => {
        const col = A11Y.parseHex(t.resolvedValue || t.value); if (!col) return;
        out.push({ name: `${set.name} / ${t.name}`, color: col, source: 'token' });
      });
    });
  } catch (e) { /* tokens indisponibles */ }
  return out;
}

/** Remplace le remplissage (ou le trait, si pas de remplissage) d'un calque par une couleur unie. */
function applyColorTo(id, hex) {
  const s = byId(id); if (!s) throw new Error('LAYER_NOT_FOUND');
  const c = A11Y.parseHex(hex); if (!c) throw new Error('INVALID_COLOR');
  const out = A11Y.toHex(c);
  const fills = Array.isArray(s.fills) ? s.fills : [];
  if (fills.length || isText(s) || !(Array.isArray(s.strokes) && s.strokes.length)) {
    s.fills = [{ fillColor: out, fillOpacity: 1 }];
  } else {
    s.strokes = s.strokes.map(st => ({ ...st, strokeColor: out, strokeOpacity: 1, strokeColorGradient: null }));
  }
  return true;
}

// ---------------------------------------------------------------- thèmes de tokens (Dark/Light…)
function listThemes() {
  const cat = penpot.library && penpot.library.local && penpot.library.local.tokens;
  if (!cat) return [];
  return (cat.themes || []).map(t => ({ id: t.id, name: t.name, group: t.group }));
}
const wait = ms => new Promise(r => setTimeout(r, ms));

/**
 * Mesure le contraste de la paire courante sous deux thèmes de tokens, puis restaure l'état
 * d'activation d'origine de tous les sets (try/finally) — rien n'est laissé modifié.
 */
async function compareThemes(themeAId, themeBId, pairDesc) {
  const cat = penpot.library && penpot.library.local && penpot.library.local.tokens;
  if (!cat) throw new Error('NO_TOKENS_IN_FILE');
  const themeA = cat.getThemeById(themeAId), themeB = cat.getThemeById(themeBId);
  if (!themeA || !themeB) throw new Error('THEME_NOT_FOUND');
  const snapshot = cat.sets.map(s => ({ id: s.id, active: s.active }));
  const activate = (theme) => {
    const ids = new Set(theme.activeSets.map(s => s.id));
    cat.sets.forEach(s => { if (s.active !== ids.has(s.id)) s.active = ids.has(s.id); });
  };
  const measure = () => {
    const fg = byId(pairDesc.fgId); if (!fg) throw new Error('LAYER_NOT_FOUND_CHANGED');
    const bg = pairDesc.bgId ? byId(pairDesc.bgId) : null;
    return pairFor(fg, bg);
  };
  try {
    activate(themeA); await wait(60); const a = measure();
    activate(themeB); await wait(60); const b = measure();
    return { a: { theme: themeA.name, ...a }, b: { theme: themeB.name, ...b } };
  } finally {
    snapshot.forEach(s => { const set = cat.getSetById(s.id); if (set && set.active !== s.active) set.active = s.active; });
  }
}

// ---------------------------------------------------------------- messages
const handlers = {
  init: () => ({ selection: describeSelection(), norm: getSetting('norm', 'wcag'), lang: getSetting('lang', null) }),
  setSetting: ({ key, value }) => { setSetting(key, value); return true; },
  setView: ({ view }) => { needPair = view === 'contrast'; return describeSelection(); },
  select: ({ id, ids }) => {
    const list = (ids || [id]).map(byId).filter(Boolean);
    if (list.length) { penpot.selection = list; penpot.viewport.zoomIntoView(list); }
    return true;
  },
  auditAll: ({ scope }) => auditAll(scope),
  setAlt: ({ id, alt, decorative }) => { const s = byId(id); if (s) { safeSet(s, 'alt', alt || ''); safeSet(s, 'decorative', decorative ? '1' : ''); } return true; },
  exportBehind: ({ id }) => exportBehind(id),
  colorCatalog: () => colorCandidates(),
  applyColor: ({ id, hex }) => applyColorTo(id, hex),
  themeList: () => listThemes(),
  compareThemes: ({ a, b, pair }) => compareThemes(a, b, pair),
};

penpot.ui.onMessage(async (msg) => {
  if (!msg || !msg.type) return;
  if (!handlers[msg.type]) { penpot.ui.sendMessage({ type: 'reply', reqId: msg.reqId, error: `UNKNOWN_ACTION:${msg.type}` }); return; }
  try {
    const result = await handlers[msg.type](msg.payload || {});
    penpot.ui.sendMessage({ type: 'reply', reqId: msg.reqId, result });
  } catch (e) {
    penpot.ui.sendMessage({ type: 'reply', reqId: msg.reqId, error: String((e && e.message) || e) });
  }
});

let selTimer = null;
penpot.on('selectionchange', () => {
  const run = () => { try { send('selection', describeSelection()); } catch (e) { /* noop */ } };
  if (typeof setTimeout !== 'function') return run();
  clearTimeout(selTimer);
  selTimer = setTimeout(run, 150);
});
