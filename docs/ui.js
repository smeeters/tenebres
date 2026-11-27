/* C'est les ténèbres — interface « Lanterne ». Communique avec plugin.js par messages. */
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fr = (n, d = 2) => (Math.floor(n * 10 ** d) / 10 ** d).toFixed(d).replace('.', ',');
const lcAbs = v => Math.round(Math.abs(v));
$('#logo').innerHTML = LOGO;

// ================================================================ RPC
let reqSeq = 0; const pending = new Map();
function call(type, payload) {
  return new Promise((resolve, reject) => {
    const reqId = ++reqSeq;
    const timer = setTimeout(() => { if (pending.has(reqId)) { pending.delete(reqId); reject(new Error(`Pas de réponse du plugin (${type}). Rechargez le plugin.`)); } }, 20000);
    pending.set(reqId, { resolve: v => { clearTimeout(timer); resolve(v); }, reject: e => { clearTimeout(timer); reject(e); } });
    parent.postMessage({ type, reqId, payload }, '*');
  });
}
window.addEventListener('message', ev => {
  if (ev.source !== parent) return; // n'accepte que les messages du plugin hôte (penpot.js), pas d'un tiers dans l'iframe
  const m = ev.data; if (!m || !m.type) return;
  if (m.type === 'reply') { const p = pending.get(m.reqId); if (!p) return; pending.delete(m.reqId); m.error ? p.reject(new Error(m.error)) : p.resolve(m.result); }
  else if (m.type === 'selection') onSelection(m.payload);
  else if (m.type === 'toast') toast(m.payload);
});
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2400); }
async function safe(fn) { try { return await fn(); } catch (e) { toast('⚠ ' + e.message); console.error(e); } }
const select = id => call('select', { id });

// ================================================================ état global
const S = { view: 'contrast', norm: 'wcag', scope: 'selection', sel: null, R: null };
const TOOLS = [
  ['contrast', 'contrast', 'Contraste'], ['legibility', 'text_fields', 'Lisibilité'], ['report', 'description', 'Rapport'],
];
$('#menu').innerHTML = TOOLS.map(([k, icn, l]) =>
  `<button data-go="${k}" title="${l}" aria-label="${l}">${ic(icn, 's')}<span class="lbl">${l}</span><span class="n" id="dot-${k}"></span></button>`).join('');
$$('#menu [data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
$('#menu').addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { $('#menu').scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });

const RENDER = {};
function go(v) {
  S.view = v;
  $$('#menu [data-go]').forEach(b => { const on = b.dataset.go === v; b.toggleAttribute('aria-current', on); if (on) b.setAttribute('aria-current', 'page'); if (on) b.scrollIntoView({ inline: 'nearest', block: 'nearest' }); });
  $$('.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
  $('#main').scrollTop = 0;
  call('setView', { view: v }).then(s => { S.sel = s; render(); }).catch(render);
}
function render() { if (RENDER[S.view]) RENDER[S.view](); }

// bascules globales
function setNorm(n) {
  S.norm = n; $$('#norm button').forEach(b => b.setAttribute('aria-pressed', b.dataset.n === n));
  call('setSetting', { key: 'norm', value: n }).catch(() => {});
  buildIssues(); render();
}
$$('#norm button').forEach(b => b.onclick = () => setNorm(b.dataset.n));

// ================================================================ analyse globale
let analyzing = false;
async function analyze() {
  if (analyzing) return; analyzing = true;
  try {
    if (!(S.sel && S.sel.count)) { S.R = { needSel: true }; buildIssues(); render(); return; }
    const scope = S.scope;
    const R = await call('auditAll', { scope });
    S.R = { ...R, at: new Date() };
    buildIssues(); render();
  } catch (e) { toast('⚠ ' + e.message); }
  finally { analyzing = false; }
}
let selTimer = null;

function contrastFails(r) {
  if (r.error) return false;
  if (S.norm === 'apca') return lcAbs(r.apca) < r.apcaT[0];
  return !r.result.AA;
}
function buildIssues() {
  const R = S.R; S.issues = [];
  if (!R || R.needSel) { S.counts = null; return; }
  const I = S.issues;
  R.contrast.filter(contrastFails).forEach(r => I.push({ k: 'f', tool: 'contrast', id: r.fgId, row: r,
    title: `« ${r.text ? r.text.text || r.fgName : r.fgName} » ${S.norm === 'apca' ? 'Lc ' + lcAbs(r.apca) : fr(r.ratio) + ':1'}`,
    sub: S.norm === 'apca' ? `Contraste APCA · minimum Lc ${r.apcaT[0]}` : 'Contraste du texte · 1.4.3' }));
  R.contrast.filter(r => r.error).forEach(r => I.push({ k: 'w', tool: 'contrast', id: r.fgId, title: `${r.fgName} : ${r.error}`, sub: 'Contraste à vérifier à la main', act: 'Voir' }));
  R.alt.filter(a => !a.alt && !a.decorative).forEach(a => I.push({ k: 'f', tool: 'legibility', id: a.id, title: `${a.name} sans texte alternatif`, sub: 'Contenu non textuel · 1.1.1', act: 'Décrire' }));
  const fails = I.filter(i => i.k === 'f').length, warns = I.filter(i => i.k === 'w').length;
  const total = R.contrast.length + R.alt.length;
  const failChecks = R.contrast.filter(contrastFails).length + R.alt.filter(a => !a.alt && !a.decorative).length;
  S.counts = { fails, warns, pass: Math.max(0, total - failChecks), total, score: total ? Math.round(100 * (total - failChecks) / total) : null };
  // points de statut sur le menu
  const dot = (k, cls) => { const d = $('#dot-' + k); if (d) d.className = 'n' + (cls ? ' ' + cls : ''); };
  dot('contrast', R.contrast.some(contrastFails) ? 'f' : '');
  dot('legibility', R.alt.some(a => !a.alt && !a.decorative) ? 'f' : '');
}

// ================================================================ 2. CONTRASTE
const C = { edit: null };
function thresholds(P) {
  if (S.norm === 'apca') return { kind: 'apca', min: P.apcaT[0], rec: P.apcaT[1] };
  const large = P.isText && P.text && P.text.large;
  const t = P.wcagT || (P.isText ? (large ? 3 : 4.5) : 3);
  return { kind: 'wcag', t, aaa: P.isText ? (large ? 4.5 : 7) : null, large: P.isText && !large ? 3 : null };
}
function measure(fg, bg) {
  const f = A11Y.parseHex(fg), b = A11Y.parseHex(bg);
  return S.norm === 'apca' ? lcAbs(A11Y.apcaLc(f, b)) : A11Y.contrastRatio(f, b);
}
const passes = (v, T) => T.kind === 'apca' ? v >= T.min : Math.floor(v * 100) / 100 >= T.t;

function curPair() {
  const p = S.sel && S.sel.pair && !S.sel.pair.error ? { ...S.sel.pair, name: S.sel.pair.fgName } : null;
  if (p && C.edit) Object.assign(p, C.edit);
  return p;
}
RENDER.contrast = () => renderContrast();
function renderContrast() {
  const el = $('#v-contrast');
  const P = curPair();
  if (!P) { el.innerHTML = `<div class="empty">${S.sel && S.sel.pair && S.sel.pair.error ? esc(S.sel.pair.error) + '.<br>Sélectionnez deux calques (premier plan + fond).' : 'Sélectionnez un texte, une icône ou un composant.<br>Avec deux calques, celui du dessus est le premier plan.'}</div>`; return; }
  const T = thresholds(P);
  const fgNow = P.fg, bgNow = P.bg;
  const v = measure(fgNow, bgNow), ok = passes(v, T);
  const ti = P.text;
  const top = `<div class="pair">
      <div class="swatch"><span class="chip" style="background:${fgNow}"></span><div class="grow"><input id="c-fg" value="${fgNow}" maxlength="7" spellcheck="false" aria-label="Couleur du premier plan"><div class="sm trunc">${P.isText ? 'Texte' : 'Forme'} · ${esc(P.fgName || '')}</div></div></div>
      <button class="swap" id="c-swap" aria-label="Inverser premier plan et fond">${ic('swap_horiz', 's')}</button>
      <div class="swatch"><span class="chip" style="background:${bgNow}"></span><div class="grow"><input id="c-bg" value="${bgNow}" maxlength="7" spellcheck="false" aria-label="Couleur du fond"><div class="sm trunc">Fond · ${esc(P.bgName || '')}</div></div></div></div>
      <div class="stage" style="background:${bgNow};color:${fgNow}"><span class="big">${esc(ti ? ti.text || P.fgName : P.fgName)}</span><span class="samp">${ti ? `${ti.size} px, graisse ${ti.weight}` : `Élément graphique${P.fgSource && P.fgSource !== 'remplissage' ? ' · couleur ' + P.fgSource : ''}`}</span></div>
      ${P.complex || P.partial ? `<div class="warnbox">${P.complex ? 'Fond en image ou dégradé : résultat approximatif.' : 'Le fond ne couvre pas entièrement l\'élément.'}${P.isText ? '<button class="text-btn" id="c-sample" style="align-self:flex-start;color:var(--warn)">Échantillonner les pixels du fond</button>' : ''}</div>` : ''}`;
  let gauge, suggestOpts = null;
  if (T.kind === 'wcag') {
    const large = P.isText && P.text && P.text.large;
    const applicable = !P.isText ? 'ui' : (large ? 'large' : 'normal');
    const crit = A11Y.allCriteria(v);
    const rows = [
      ['normal', 'Texte normal'], ['large', 'Grand texte'], ['ui', 'Composants UI'],
    ].map(([k, label]) => {
      const r = crit[k], th = A11Y.thresholdsFor(k === 'ui' ? { kind: 'ui' } : { large: k === 'large' });
      return `<div class="crow${k === applicable ? ' me' : ''}"><span class="clabel">${label}</span>
        <span class="cell ${r.AA ? 'p' : 'f'}"><b>AA ${r.AA ? '✓' : '✗'}</b>${fr(th.AA, 1)}:1</span>
        <span class="cell ${r.AAA ? 'p' : 'f'}"><b>AAA ${r.AAA ? '✓' : '✗'}</b>${fr(th.AAA, 1)}:1</span></div>`;
    }).join('');
    gauge = `<div class="gauge"><div class="gmain"><div class="gval" style="color:${ok ? 'var(--pass)' : 'var(--fail)'}">${fr(v)}<small>:1</small></div><div class="sm">Ratio WCAG 2.2<br>${P.isText ? (large ? 'Texte large' : 'Texte normal') + ` · ${P.text ? P.text.size + ' px' : ''}` : 'Élément graphique (1.4.11)'}</div></div>
      <div class="crit">${rows}</div></div>`;
    if (!ok) { suggestOpts = { kind: P.isText ? 'text' : 'ui', large }; gauge += `<div class="gauge"><h3>Couleur corrigée suggérée</h3><div id="c-suggest"><div class="sm">Recherche en cours…</div></div></div>`; }
  } else {
    const lc = A11Y.apcaLc(A11Y.parseHex(fgNow), A11Y.parseHex(bgNow)), col = v >= T.rec ? 'var(--pass)' : v >= T.min ? 'var(--warn)' : 'var(--fail)';
    gauge = `<div class="gauge apca"><div class="gmain"><div class="gval" style="color:${col}">Lc ${v}</div><div class="sm">Score APCA · ${lc < 0 ? 'clair sur foncé' : 'foncé sur clair'}<br>${P.isText ? `Texte · ${P.text ? P.text.size + ' px, graisse ' + P.text.weight : ''}` : 'Icône ou forme'}</div></div>
      <div class="ascale" aria-hidden="true"><i style="width:15%;background:#3A3549"></i><i style="width:15%;background:#4B4459"></i><i style="width:15%;background:rgba(255,190,92,.35)"></i><i style="width:15%;background:rgba(255,190,92,.6)"></i><i style="width:15%;background:rgba(107,221,170,.55)"></i><i style="width:25%;background:rgba(107,221,170,.85)"></i>
        <span class="tick tmin" style="left:${T.min}%"></span><span class="tick trec" style="left:${T.rec}%"></span><span class="amark" style="left:${Math.min(100, v)}%;background:${col}"></span></div>
      <div class="alabels"><span style="left:7.5%">Bordures</span><span style="left:22.5%">Désactivé</span><span style="left:37.5%">Icônes</span><span style="left:52.5%">Texte court</span><span style="left:67.5%">Courant</span><span style="left:87.5%">Idéal</span></div>
      <div class="row" style="flex-wrap:wrap;gap:6px"><span class="pill ${v >= T.min ? 'p' : 'f'}">${v >= T.min ? `Minimum Lc ${T.min} atteint` : `Minimum Lc ${T.min} : +${T.min - v}`}</span><span class="pill ${v >= T.rec ? 'p' : 'w'}">${v >= T.rec ? `Lc ${T.rec} recommandé atteint` : `Lc ${T.rec} recommandé : +${T.rec - v}`}</span></div></div>`;
  }
  gauge += `<div class="gauge" id="c-theme"><h3>Vérifier Dark/Light</h3><div class="sm">Chargement des thèmes…</div></div>`;
  el.innerHTML = top + gauge;
  const fgI = $('#c-fg'), bgI = $('#c-bg');
  if (fgI) fgI.onchange = () => { const c = A11Y.parseHex(fgI.value.trim()); if (c) { C.edit = { ...(C.edit || {}), fg: A11Y.toHex(c) }; renderContrast(); } };
  if (bgI) bgI.onchange = () => { const c = A11Y.parseHex(bgI.value.trim()); if (c) { C.edit = { ...(C.edit || {}), bg: A11Y.toHex(c) }; renderContrast(); } };
  const sw = $('#c-swap'); if (sw) sw.onclick = () => { C.edit = { fg: P.bg, bg: P.fg, fgId: P.bgId, bgId: P.fgId, fgName: P.bgName, bgName: P.fgName }; renderContrast(); };
  const smp = $('#c-sample'); if (smp) smp.onclick = () => sampleBehind(P);
  if (suggestOpts) renderSuggestion(P, suggestOpts);
  renderThemeCompare(P, T);
}

// ---- couleur corrigée suggérée (tokens / bibliothèque) ----
let catalogPromise = null;
function getCatalog() {
  if (!catalogPromise) catalogPromise = call('colorCatalog').catch(e => { catalogPromise = null; throw e; });
  return catalogPromise;
}
async function renderSuggestion(P, opts) {
  const box = $('#c-suggest'); if (!box) return;
  try {
    const candidates = await getCatalog();
    if (!box.isConnected) return; // la vue a changé pendant le chargement
    if (!candidates.length) { box.innerHTML = '<div class="sm">Aucun token ni couleur de bibliothèque trouvé dans ce fichier.</div>'; return; }
    const target = A11Y.parseHex(P.fg), other = A11Y.parseHex(P.bg);
    const fix = A11Y.suggestFix(target, other, candidates, opts);
    if (!fix.aa && !fix.aaa) { box.innerHTML = '<div class="sm">Aucune couleur disponible n’atteint le contraste requis ici.</div>'; return; }
    const sameAAA = fix.aa && fix.aaa && A11Y.toHex(fix.aa.color) === A11Y.toHex(fix.aaa.color);
    const row = (pick, label) => !pick ? '' : `<div class="suggest-row"><span class="chip sm2" style="background:${A11Y.toHex(pick.color)}"></span>
      <div class="grow"><b class="trunc">${esc(pick.name)}</b><div class="sm trunc">${label} · ${A11Y.toHex(pick.color)}</div></div>
      <button class="text-btn" data-apply="${A11Y.toHex(pick.color)}">Appliquer</button></div>`;
    box.innerHTML = row(fix.aa, 'Atteint AA') + (sameAAA ? '' : row(fix.aaa, 'Atteint AAA'));
    box.querySelectorAll('[data-apply]').forEach(b => b.onclick = () => safe(async () => {
      await call('applyColor', { id: P.fgId, hex: b.dataset.apply });
      C.edit = null; toast('Couleur appliquée au calque'); analyze();
    }));
  } catch (e) { if (box.isConnected) box.innerHTML = `<div class="sm">⚠ ${esc(e.message)}</div>`; }
}

// ---- comparaison Dark / Light (thèmes de tokens) ----
let themesPromise = null;
function getThemes() {
  if (!themesPromise) themesPromise = call('themeList').catch(e => { themesPromise = null; throw e; });
  return themesPromise;
}
const themePick = { a: null, b: null };
async function renderThemeCompare(P, T) {
  const box = $('#c-theme'); if (!box) return;
  try {
    const themes = await getThemes();
    if (!box.isConnected) return;
    if (!themes.length) { box.innerHTML = '<h3>Vérifier Dark/Light</h3><div class="sm">Aucun thème de tokens dans ce fichier.</div>'; return; }
    if (!themePick.a || !themes.some(t => t.id === themePick.a)) themePick.a = (themes.find(t => /dark|sombre|nuit/i.test(t.name)) || themes[0]).id;
    if (!themePick.b || !themes.some(t => t.id === themePick.b)) themePick.b = (themes.find(t => /light|clair|jour/i.test(t.name) && t.id !== themePick.a) || themes.find(t => t.id !== themePick.a) || themes[0]).id;
    const opt = sel => themes.map(t => `<option value="${t.id}" ${t.id === sel ? 'selected' : ''}>${esc(t.name)}</option>`).join('');
    box.innerHTML = `<h3>Vérifier Dark/Light</h3>
      <div class="row" style="gap:8px;flex-wrap:wrap"><select class="input grow" id="th-a">${opt(themePick.a)}</select><select class="input grow" id="th-b">${opt(themePick.b)}</select>
      <button class="text-btn" id="th-go">Comparer</button></div><div id="th-res"></div>`;
    $('#th-a').onchange = e => { themePick.a = e.target.value; };
    $('#th-b').onchange = e => { themePick.b = e.target.value; };
    $('#th-go').onclick = () => safe(async () => {
      $('#th-res').innerHTML = '<div class="sm">Comparaison…</div>';
      const { a, b } = await call('compareThemes', { a: themePick.a, b: themePick.b, pair: { fgId: P.fgId, bgId: P.bgId } });
      const show = r => {
        if (r.error) return `<span class="pill n">${esc(r.theme)} : ${esc(r.error)}</span>`;
        const v2 = S.norm === 'apca' ? lcAbs(r.apca) : r.ratio, ok2 = passes(v2, T);
        return `<span class="pill ${ok2 ? 'p' : 'f'}">${esc(r.theme)} · ${S.norm === 'apca' ? 'Lc ' + v2 : fr(v2) + ':1'}</span>`;
      };
      $('#th-res').innerHTML = `<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:8px">${show(a)}${show(b)}</div>`;
    });
  } catch (e) { if (box.isConnected) box.innerHTML = `<h3>Vérifier Dark/Light</h3><div class="sm">⚠ ${esc(e.message)}</div>`; }
}
async function decodePng(bytes) {
  const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height;
  const ctx = cv.getContext('2d', { willReadFrequently: true }); ctx.drawImage(bmp, 0, 0); return { cv, ctx };
}
function sampleBehind(P) {
  safe(async () => {
    const { bytes, crop } = await call('exportBehind', { id: P.fgId });
    const { cv, ctx } = await decodePng(bytes);
    const x = Math.max(0, Math.floor(crop.x)), y = Math.max(0, Math.floor(crop.y)), w = Math.max(1, Math.min(cv.width - x, Math.ceil(crop.w))), h = Math.max(1, Math.min(cv.height - y, Math.ceil(crop.h)));
    const d = ctx.getImageData(x, y, w, h).data; let worst = null;
    for (let i = 0; i < d.length; i += 12) { if (d[i + 3] < 8) continue; const hex = A11Y.toHex({ r: d[i], g: d[i + 1], b: d[i + 2] }); const v = measure(P.fg, hex); if (!worst || v < worst.v) worst = { v, hex }; }
    if (!worst) return toast('Aucun pixel exploitable');
    C.edit = { bg: worst.hex, bgId: null, bgName: 'pixel le plus défavorable', complex: null, partial: false }; renderContrast();
    toast(`Pire cas sous le texte : ${worst.hex}`);
  });
}


// ================================================================ 6. LISIBILITÉ
RENDER.legibility = () => {
  const el = $('#v-legibility'), R = S.R;
  if (!R || R.needSel) { el.innerHTML = '<div class="empty">Sélectionnez un board.</div>'; return; }
  const max = Math.max(1, ...R.sizes.map(s => s.count));
  const small = R.sizes.filter(s => s.size < 12).reduce((a, s) => a + s.count, 0);
  const alt = R.alt;
  el.innerHTML = `<h2>Tailles de texte</h2>
    <div class="card">${R.sizes.length ? `<div class="histo" aria-label="Répartition des tailles de texte">${R.sizes.map(s => `<div class="${s.size < 12 ? 'f' : s.size < 14 ? 'w' : ''}" title="${s.count} texte(s) en ${s.size} px"><i style="height:${Math.max(4, 44 * s.count / max)}px"></i>${s.size}</div>`).join('')}</div>` : '<span class="sm">Aucun texte.</span>'}
      <div class="row" style="flex-wrap:wrap;gap:6px">${small ? `<span class="pill f">${small} texte${small > 1 ? 's' : ''} sous 12 px</span>` : '<span class="pill p">Aucun texte sous 12 px</span>'}</div></div>
    <h2>Texte alternatif</h2>
    <div class="card">${alt.length ? alt.map(a => `<div class="alt" data-alt-id="${a.id}"><button class="th" data-sel="${a.id}" aria-label="Sélectionner ${esc(a.name)}">${ic('image')}</button><div class="grow" style="display:flex;flex-direction:column;gap:6px"><div class="row"><b class="grow trunc">${esc(a.name)}</b><span class="pill ${a.decorative ? 'n' : a.alt ? 'p' : 'f'}">${a.decorative ? 'Décorative' : a.alt ? 'Renseigné' : 'Manquant'}</span></div>
        <textarea aria-label="Texte alternatif de ${esc(a.name)}" placeholder="Décrire l'information transmise…" class="${!a.alt && !a.decorative ? 'err' : ''}" ${a.decorative ? 'hidden' : ''}>${esc(a.alt)}</textarea>
        <label class="row sm" style="gap:8px;cursor:pointer">Image décorative (alt vide)<span class="sw2"><input type="checkbox" ${a.decorative ? 'checked' : ''}><span></span></span></label></div></div>`).join('')
      : '<span class="sm">Aucune image dans la portée.</span>'}</div>`;
  el.querySelectorAll('[data-sel]').forEach(b => b.onclick = () => select(b.dataset.sel));
  el.querySelectorAll('.alt').forEach(card => {
    const a = alt.find(x => x.id === card.dataset.altId), ta = card.querySelector('textarea'), cb = card.querySelector('input[type=checkbox]'), pill = card.querySelector('.pill');
    const save = () => safe(async () => { await call('setAlt', { id: a.id, alt: ta.value, decorative: cb.checked }); a.alt = ta.value; a.decorative = cb.checked;
      ta.hidden = cb.checked; ta.classList.toggle('err', !a.alt && !a.decorative);
      pill.className = 'pill ' + (a.decorative ? 'n' : a.alt ? 'p' : 'f'); pill.textContent = a.decorative ? 'Décorative' : a.alt ? 'Renseigné' : 'Manquant';
      buildIssues(); });
    ta.onchange = save; cb.onchange = save;
  });
};

// ================================================================ 7. RAPPORT
function reportRows() {
  const R = S.R; if (!R || R.needSel) return [];
  const rows = [];
  (R.contrast || []).forEach(r => {
    if (r.error) { rows.push({ type: 'Contraste', nom: r.fgName, valeur: '—', statut: 'À vérifier' }); return; }
    const large = r.isText && r.text && r.text.large;
    rows.push({
      type: 'Contraste', nom: r.text ? (r.text.text || r.fgName) : r.fgName,
      valeur: `${fr(r.ratio)}:1 (seuil AA ${fr(A11Y.thresholdsFor(r.isText ? { large } : { kind: 'ui' }).AA, 1)}:1)`,
      statut: r.result.AA ? (r.result.AAA ? 'AAA' : 'AA') : 'Échec',
    });
  });
  (R.alt || []).forEach(a => {
    rows.push({ type: 'Texte alternatif', nom: a.name, valeur: a.decorative ? 'Décorative' : (a.alt || '—'), statut: a.decorative || a.alt ? 'OK' : 'Manquant' });
  });
  return rows;
}
function toMarkdown(rows) {
  const esc3 = v => String(v == null ? '' : v).replace(/\|/g, '\\|');
  const head = '| Type | Nom | Valeur | Statut |\n|---|---|---|---|';
  const lines = rows.map(r => `| ${esc3(r.type)} | ${esc3(r.nom)} | ${esc3(r.valeur)} | ${esc3(r.statut)} |`);
  return [`# Rapport d'accessibilité — C'est les ténèbres`, '', `Généré le ${new Date().toLocaleDateString('fr-FR')} · portée : ${S.scope === 'page' ? 'page entière' : 'sélection'}`, '', head, ...lines].join('\n');
}
function toCSV(rows) {
  const esc4 = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
  const lines = [['Type', 'Nom', 'Valeur', 'Statut'].map(esc4).join(';'), ...rows.map(r => [r.type, r.nom, r.valeur, r.statut].map(esc4).join(';'))];
  return lines.join('\r\n');
}
function downloadText(filename, mime, content) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
RENDER.report = () => {
  const el = $('#v-report'), R = S.R;
  if (!R || R.needSel) { el.innerHTML = '<div class="empty">Sélectionnez un calque ou un board.</div>'; return; }
  const rows = reportRows();
  el.innerHTML = `<h2>Rapport d'accessibilité</h2>
    <div class="card"><div class="sm">${rows.length} ligne${rows.length > 1 ? 's' : ''} · portée : ${S.scope === 'page' ? 'page entière' : 'sélection'} · aucune donnée envoyée à l'extérieur</div>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button class="text-btn" id="r-md">${ic('description', 's')} Exporter en Markdown</button><button class="text-btn" id="r-csv">${ic('description', 's')} Exporter en CSV</button></div></div>
    ${rows.length ? `<div class="card"><table class="rtable"><thead><tr><th>Type</th><th>Nom</th><th>Valeur</th><th>Statut</th></tr></thead>
      <tbody>${rows.map(r => `<tr><td>${esc(r.type)}</td><td class="trunc">${esc(r.nom)}</td><td>${esc(r.valeur)}</td><td><span class="pill ${r.statut === 'OK' || r.statut === 'AA' || r.statut === 'AAA' ? 'p' : r.statut === 'Échec' || r.statut === 'Manquant' ? 'f' : 'n'}">${esc(r.statut)}</span></td></tr>`).join('')}</tbody></table></div>`
      : '<div class="empty">Rien à signaler dans cette portée.</div>'}`;
  const md = $('#r-md'), csv = $('#r-csv');
  if (md) md.onclick = () => downloadText('rapport-accessibilite.md', 'text/markdown', toMarkdown(rows));
  if (csv) csv.onclick = () => downloadText('rapport-accessibilite.csv', 'text/csv', toCSV(rows));
};

// ================================================================ sélection
function onSelection(s) {
  const changed = !S.sel || !s || JSON.stringify((S.sel.items || []).map(i => i.id)) !== JSON.stringify((s.items || []).map(i => i.id));
  S.sel = s;
  if (changed) C.edit = null;
  if (S.view === 'contrast') renderContrast();
  if (changed) { clearTimeout(selTimer); selTimer = setTimeout(analyze, 500); }
}

// ================================================================ démarrage
call('init').then(r => {
  S.sel = r.selection; S.norm = r.norm || 'wcag'; S.scope = 'selection';
  $$('#norm button').forEach(b => b.setAttribute('aria-pressed', b.dataset.n === S.norm));
  go('contrast'); analyze();
}).catch(e => toast(e.message));
