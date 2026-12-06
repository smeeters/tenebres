/* It's Darkness / C'est les ténèbres — interface « Lanterne ». Communique avec plugin.js par messages. */
'use strict';
import A11Y from './core.js';
import { ic, LOGO } from './icons.js';
import { initLang, getLang, setLang, t } from './i18n.js';
import './ui.css';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtNum = (n, d = 2) => {
  const s = (Math.floor(n * 10 ** d) / 10 ** d).toFixed(d);
  return getLang() === 'fr' ? s.replace('.', ',') : s;
};
const lcAbs = v => Math.round(Math.abs(v));
/** Traduit un code d'erreur venant du sandbox (ex. "LAYER_NOT_FOUND", "UNKNOWN_ACTION:foo") ;
 * retombe sur le message brut s'il ne s'agit pas d'un code connu. */
function trErr(msg) {
  if (typeof msg !== 'string') return msg;
  if (msg.startsWith('UNKNOWN_ACTION:')) return t('rpc.unknownAction', { type: msg.slice('UNKNOWN_ACTION:'.length) });
  const k = 'err.' + msg;
  const v = t(k);
  return v === k ? msg : v;
}
$('#logo').innerHTML = LOGO;

// ================================================================ RPC
let reqSeq = 0; const pending = new Map();
function call(type, payload) {
  return new Promise((resolve, reject) => {
    const reqId = ++reqSeq;
    const timer = setTimeout(() => { if (pending.has(reqId)) { pending.delete(reqId); reject(new Error(t('rpc.timeout', { type }))); } }, 20000);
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
function toast(msg) { const t2 = $('#toast'); t2.textContent = msg; t2.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t2.classList.remove('show'), 2400); }
async function safe(fn) { try { return await fn(); } catch (e) { toast('⚠ ' + trErr(e.message)); console.error(e); } }
const select = id => call('select', { id });

// ================================================================ langue
initLang({
  get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* noop */ } },
});
function applyStaticI18n() {
  document.documentElement.lang = getLang();
  document.title = t('app.title');
  const nameEl = $('.name'); if (nameEl) nameEl.textContent = t('app.title');
  $('#menu').setAttribute('aria-label', t('nav.tools'));
  $('#v-contrast').setAttribute('aria-label', t('menu.contrast'));
  $('#v-legibility').setAttribute('aria-label', t('menu.legibility'));
  $('#v-report').setAttribute('aria-label', t('menu.report'));
  $$('#menu [data-go]').forEach(b => {
    const key = b.dataset.go;
    const label = t('menu.' + key);
    b.title = label; b.setAttribute('aria-label', label);
    const lbl = b.querySelector('.lbl'); if (lbl) lbl.textContent = label;
  });
  $('#norm').setAttribute('aria-label', t('norm.group'));
  const wcagBtn = $('#norm [data-n="wcag"]'), apcaBtn = $('#norm [data-n="apca"]');
  if (wcagBtn) { wcagBtn.title = t('norm.wcag.title'); wcagBtn.querySelector('.lbl').textContent = t('norm.wcag'); wcagBtn.querySelector('.sub').textContent = t('norm.wcag.sub'); }
  if (apcaBtn) { apcaBtn.title = t('norm.apca.title'); apcaBtn.querySelector('.lbl').textContent = t('norm.apca'); apcaBtn.querySelector('.sub').textContent = t('norm.apca.sub'); }
  $('#lang').setAttribute('aria-label', t('lang.label'));
  const enBtn = $('#lang [data-l="en"]'), frBtn = $('#lang [data-l="fr"]');
  if (enBtn) enBtn.title = t('lang.en.title');
  if (frBtn) frBtn.title = t('lang.fr.title');
  $$('#lang button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === getLang()));
}
function changeLang(lang) {
  setLang(lang);
  call('setSetting', { key: 'lang', value: lang }).catch(() => {});
  applyStaticI18n(); render();
}
$$('#lang button').forEach(b => b.onclick = () => changeLang(b.dataset.l));

// ================================================================ état global
const S = { view: 'contrast', norm: 'wcag', scope: 'selection', sel: null, R: null };
const TOOLS = [['contrast', 'contrast'], ['legibility', 'text_fields'], ['report', 'description']];
$('#menu').innerHTML = TOOLS.map(([k, icn]) =>
  `<button data-go="${k}">${ic(icn, 's')}<span class="lbl"></span><span class="n" id="dot-${k}"></span></button>`).join('');
$$('#menu [data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
$('#menu').addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { $('#menu').scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
applyStaticI18n();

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
  } catch (e) { toast('⚠ ' + trErr(e.message)); }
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
    title: `« ${r.text ? r.text.text || r.fgName : r.fgName} » ${S.norm === 'apca' ? 'Lc ' + lcAbs(r.apca) : fmtNum(r.ratio) + ':1'}`,
    sub: S.norm === 'apca' ? `APCA · min Lc ${r.apcaT[0]}` : 'Contrast · 1.4.3' }));
  R.contrast.filter(r => r.error).forEach(r => I.push({ k: 'w', tool: 'contrast', id: r.fgId, title: `${r.fgName}: ${trErr(r.error)}` }));
  R.alt.filter(a => !a.alt && !a.decorative).forEach(a => I.push({ k: 'f', tool: 'legibility', id: a.id, title: `${a.name}` }));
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
  const t2 = P.wcagT || (P.isText ? (large ? 3 : 4.5) : 3);
  return { kind: 'wcag', t: t2, aaa: P.isText ? (large ? 4.5 : 7) : null, large: P.isText && !large ? 3 : null };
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
  if (!P) {
    el.innerHTML = `<div class="empty">${S.sel && S.sel.pair && S.sel.pair.error ? t('contrast.emptyError', { error: esc(trErr(S.sel.pair.error)) }) : t('contrast.emptyDefault')}</div>`;
    return;
  }
  const T = thresholds(P);
  const fgNow = P.fg, bgNow = P.bg;
  const v = measure(fgNow, bgNow), ok = passes(v, T);
  const ti = P.text;
  const kindLabel = P.isText ? t('contrast.kind.text') : t('contrast.kind.shape');
  const bgName = P.bgName || t('contrast.bgDefault');
  const top = `<div class="pair">
      <div class="swatch"><span class="chip" style="background:${fgNow}"></span><div class="grow"><input id="c-fg" value="${fgNow}" maxlength="7" spellcheck="false" aria-label="${t('contrast.fgAria')}"><div class="sm trunc">${t('contrast.fgLabel', { kind: kindLabel, name: esc(P.fgName || '') })}</div></div></div>
      <button class="swap" id="c-swap" aria-label="${t('contrast.swapAria')}">${ic('swap_horiz', 's')}</button>
      <div class="swatch"><span class="chip" style="background:${bgNow}"></span><div class="grow"><input id="c-bg" value="${bgNow}" maxlength="7" spellcheck="false" aria-label="${t('contrast.bgAria')}"><div class="sm trunc">${t('contrast.bgLabel', { name: esc(bgName) })}</div></div></div></div>
      <div class="stage" style="background:${bgNow};color:${fgNow}"><span class="big">${esc(ti ? ti.text || P.fgName : P.fgName)}</span><span class="samp">${ti ? t('contrast.sampleText', { size: ti.size, weight: ti.weight }) : (P.fgSource && P.fgSource !== 'fill' ? t('contrast.sampleGraphicSource', { source: t('source.' + P.fgSource) }) : t('contrast.sampleGraphic'))}</span></div>
      ${P.complex || P.partial ? `<div class="warnbox">${P.complex ? t('contrast.warnComplex') : t('contrast.warnPartial')}${P.isText ? `<button class="text-btn" id="c-sample" style="align-self:flex-start;color:var(--warn)">${t('contrast.sampleBtn')}</button>` : ''}</div>` : ''}`;
  let gauge, suggestOpts = null;
  if (T.kind === 'wcag') {
    const large = P.isText && P.text && P.text.large;
    const applicable = !P.isText ? 'ui' : (large ? 'large' : 'normal');
    const crit = A11Y.allCriteria(v);
    const rows = [
      ['normal', t('contrast.crit.normal')], ['large', t('contrast.crit.large')], ['ui', t('contrast.crit.ui')],
    ].map(([k, label]) => {
      const r = crit[k], th = A11Y.thresholdsFor(k === 'ui' ? { kind: 'ui' } : { large: k === 'large' });
      return `<div class="crow${k === applicable ? ' me' : ''}"><span class="clabel">${label}</span>
        <span class="cell ${r.AA ? 'p' : 'f'}"><b>AA ${r.AA ? '✓' : '✗'}</b>${fmtNum(th.AA, 1)}:1</span>
        <span class="cell ${r.AAA ? 'p' : 'f'}"><b>AAA ${r.AAA ? '✓' : '✗'}</b>${fmtNum(th.AAA, 1)}:1</span></div>`;
    }).join('');
    const sizeMeta = P.text ? `${P.text.size} px` : '';
    gauge = `<div class="gauge"><div class="gmain"><div class="gval" style="color:${ok ? 'var(--pass)' : 'var(--fail)'}">${fmtNum(v)}<small>:1</small></div><div class="sm">${t('contrast.gauge.sub')}<br>${P.isText ? t('contrast.gauge.textMeta', { kind: large ? t('contrast.gauge.textLarge') : t('contrast.gauge.textNormal'), size: sizeMeta.replace(' px', '') }) : t('contrast.gauge.graphic')}</div></div>
      <div class="crit">${rows}</div></div>`;
    if (!ok) { suggestOpts = { kind: P.isText ? 'text' : 'ui', large }; gauge += `<div class="gauge"><h3>${t('contrast.suggest.title')}</h3><div id="c-suggest"><div class="sm">${t('contrast.suggest.loading')}</div></div></div>`; }
  } else {
    const lc = A11Y.apcaLc(A11Y.parseHex(fgNow), A11Y.parseHex(bgNow)), col = v >= T.rec ? 'var(--pass)' : v >= T.min ? 'var(--warn)' : 'var(--fail)';
    const dir = lc < 0 ? 'light-on-dark' : 'dark-on-light';
    gauge = `<div class="gauge apca"><div class="gmain"><div class="gval" style="color:${col}">Lc ${v}</div><div class="sm">${t('contrast.apca.sub', { dir: t('contrast.apca.' + dir) })}<br>${P.isText ? t('contrast.apca.textMeta', { size: P.text ? P.text.size : '', weight: P.text ? P.text.weight : '' }) : t('contrast.apca.graphic')}</div></div>
      <div class="ascale" aria-hidden="true"><i style="width:15%;background:#3A3549"></i><i style="width:15%;background:#4B4459"></i><i style="width:15%;background:rgba(255,190,92,.35)"></i><i style="width:15%;background:rgba(255,190,92,.6)"></i><i style="width:15%;background:rgba(107,221,170,.55)"></i><i style="width:25%;background:rgba(107,221,170,.85)"></i>
        <span class="tick tmin" style="left:${T.min}%"></span><span class="tick trec" style="left:${T.rec}%"></span><span class="amark" style="left:${Math.min(100, v)}%;background:${col}"></span></div>
      <div class="alabels"><span style="left:7.5%">${t('contrast.apca.scale.borders')}</span><span style="left:22.5%">${t('contrast.apca.scale.disabled')}</span><span style="left:37.5%">${t('contrast.apca.scale.icons')}</span><span style="left:52.5%">${t('contrast.apca.scale.shortText')}</span><span style="left:67.5%">${t('contrast.apca.scale.body')}</span><span style="left:87.5%">${t('contrast.apca.scale.ideal')}</span></div>
      <div class="row" style="flex-wrap:wrap;gap:6px"><span class="pill ${v >= T.min ? 'p' : 'f'}">${v >= T.min ? t('contrast.apca.minReached', { min: T.min }) : t('contrast.apca.minMissing', { min: T.min, delta: T.min - v })}</span><span class="pill ${v >= T.rec ? 'p' : 'w'}">${v >= T.rec ? t('contrast.apca.recReached', { rec: T.rec }) : t('contrast.apca.recMissing', { rec: T.rec, delta: T.rec - v })}</span></div></div>`;
  }
  gauge += `<div class="gauge" id="c-theme"><h3>${t('contrast.theme.title')}</h3><div class="sm">${t('contrast.theme.loading')}</div></div>`;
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
    if (!candidates.length) { box.innerHTML = `<div class="sm">${t('contrast.suggest.none')}</div>`; return; }
    const target = A11Y.parseHex(P.fg), other = A11Y.parseHex(P.bg);
    const fix = A11Y.suggestFix(target, other, candidates, opts);
    if (!fix.aa && !fix.aaa) { box.innerHTML = `<div class="sm">${t('contrast.suggest.noneReach')}</div>`; return; }
    const sameAAA = fix.aa && fix.aaa && A11Y.toHex(fix.aa.color) === A11Y.toHex(fix.aaa.color);
    const row = (pick, label) => !pick ? '' : `<div class="suggest-row"><span class="chip sm2" style="background:${A11Y.toHex(pick.color)}"></span>
      <div class="grow"><b class="trunc">${esc(pick.name)}</b><div class="sm trunc">${label} · ${A11Y.toHex(pick.color)}</div></div>
      <button class="text-btn" data-apply="${A11Y.toHex(pick.color)}">${t('contrast.suggest.apply')}</button></div>`;
    box.innerHTML = row(fix.aa, t('contrast.suggest.reachAA')) + (sameAAA ? '' : row(fix.aaa, t('contrast.suggest.reachAAA')));
    box.querySelectorAll('[data-apply]').forEach(b => b.onclick = () => safe(async () => {
      await call('applyColor', { id: P.fgId, hex: b.dataset.apply });
      C.edit = null; toast(t('contrast.suggest.applied')); analyze();
    }));
  } catch (e) { if (box.isConnected) box.innerHTML = `<div class="sm">⚠ ${esc(trErr(e.message))}</div>`; }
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
    if (!themes.length) { box.innerHTML = `<h3>${t('contrast.theme.title')}</h3><div class="sm">${t('contrast.theme.none')}</div>`; return; }
    if (!themePick.a || !themes.some(t3 => t3.id === themePick.a)) themePick.a = (themes.find(t3 => /dark|sombre|nuit/i.test(t3.name)) || themes[0]).id;
    if (!themePick.b || !themes.some(t3 => t3.id === themePick.b)) themePick.b = (themes.find(t3 => /light|clair|jour/i.test(t3.name) && t3.id !== themePick.a) || themes.find(t3 => t3.id !== themePick.a) || themes[0]).id;
    const opt = sel => themes.map(t3 => `<option value="${t3.id}" ${t3.id === sel ? 'selected' : ''}>${esc(t3.name)}</option>`).join('');
    box.innerHTML = `<h3>${t('contrast.theme.title')}</h3>
      <div class="row" style="gap:8px;flex-wrap:wrap"><select class="input grow" id="th-a">${opt(themePick.a)}</select><select class="input grow" id="th-b">${opt(themePick.b)}</select>
      <button class="text-btn" id="th-go">${t('contrast.theme.compare')}</button></div><div id="th-res"></div>`;
    $('#th-a').onchange = e => { themePick.a = e.target.value; };
    $('#th-b').onchange = e => { themePick.b = e.target.value; };
    $('#th-go').onclick = () => safe(async () => {
      $('#th-res').innerHTML = `<div class="sm">${t('contrast.theme.comparing')}</div>`;
      const { a, b } = await call('compareThemes', { a: themePick.a, b: themePick.b, pair: { fgId: P.fgId, bgId: P.bgId } });
      const show = r => {
        if (r.error) return `<span class="pill n">${t('contrast.theme.error', { theme: esc(r.theme), error: esc(trErr(r.error)) })}</span>`;
        const v2 = S.norm === 'apca' ? lcAbs(r.apca) : r.ratio, ok2 = passes(v2, T);
        return `<span class="pill ${ok2 ? 'p' : 'f'}">${t('contrast.theme.result', { theme: esc(r.theme), value: S.norm === 'apca' ? 'Lc ' + v2 : fmtNum(v2) + ':1' })}</span>`;
      };
      $('#th-res').innerHTML = `<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:8px">${show(a)}${show(b)}</div>`;
    });
  } catch (e) { if (box.isConnected) box.innerHTML = `<h3>${t('contrast.theme.title')}</h3><div class="sm">⚠ ${esc(trErr(e.message))}</div>`; }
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
    if (!worst) return toast(t('contrast.noPixel'));
    C.edit = { bg: worst.hex, bgId: null, bgName: t('contrast.worstCaseName'), complex: null, partial: false }; renderContrast();
    toast(t('contrast.worstCase', { hex: worst.hex }));
  });
}


// ================================================================ 6. LISIBILITÉ
RENDER.legibility = () => {
  const el = $('#v-legibility'), R = S.R;
  if (!R || R.needSel) { el.innerHTML = `<div class="empty">${t('legibility.empty')}</div>`; return; }
  const max = Math.max(1, ...R.sizes.map(s => s.count));
  const small = R.sizes.filter(s => s.size < 12).reduce((a, s) => a + s.count, 0);
  const alt = R.alt;
  el.innerHTML = `<h2>${t('legibility.sizesTitle')}</h2>
    <div class="card">${R.sizes.length ? `<div class="histo" aria-label="${t('legibility.histoAria')}">${R.sizes.map(s => `<div class="${s.size < 12 ? 'f' : s.size < 14 ? 'w' : ''}" title="${t('legibility.barTitle', { count: s.count, size: s.size })}"><i style="height:${Math.max(4, 44 * s.count / max)}px"></i>${s.size}</div>`).join('')}</div>` : `<span class="sm">${t('legibility.noText')}</span>`}
      <div class="row" style="flex-wrap:wrap;gap:6px">${small ? `<span class="pill f">${t('legibility.underSize', { count: small })}</span>` : `<span class="pill p">${t('legibility.noUnderSize')}</span>`}</div></div>
    <h2>${t('legibility.altTitle')}</h2>
    <div class="card">${alt.length ? alt.map(a => `<div class="alt" data-alt-id="${a.id}"><button class="th" data-sel="${a.id}" aria-label="${t('legibility.selectAria', { name: esc(a.name) })}">${ic('image')}</button><div class="grow" style="display:flex;flex-direction:column;gap:6px"><div class="row"><b class="grow trunc">${esc(a.name)}</b><span class="pill ${a.decorative ? 'n' : a.alt ? 'p' : 'f'}">${a.decorative ? t('legibility.decorative') : a.alt ? t('legibility.filled') : t('legibility.missing')}</span></div>
        <textarea aria-label="${t('legibility.altAria', { name: esc(a.name) })}" placeholder="${t('legibility.altPlaceholder')}" class="${!a.alt && !a.decorative ? 'err' : ''}" ${a.decorative ? 'hidden' : ''}>${esc(a.alt)}</textarea>
        <label class="row sm" style="gap:8px;cursor:pointer">${t('legibility.decorativeLabel')}<span class="sw2"><input type="checkbox" ${a.decorative ? 'checked' : ''}><span></span></span></label></div></div>`).join('')
      : `<span class="sm">${t('legibility.noImages')}</span>`}</div>`;
  el.querySelectorAll('[data-sel]').forEach(b => b.onclick = () => select(b.dataset.sel));
  el.querySelectorAll('.alt').forEach(card => {
    const a = alt.find(x => x.id === card.dataset.altId), ta = card.querySelector('textarea'), cb = card.querySelector('input[type=checkbox]'), pill = card.querySelector('.pill');
    const save = () => safe(async () => { await call('setAlt', { id: a.id, alt: ta.value, decorative: cb.checked }); a.alt = ta.value; a.decorative = cb.checked;
      ta.hidden = cb.checked; ta.classList.toggle('err', !a.alt && !a.decorative);
      pill.className = 'pill ' + (a.decorative ? 'n' : a.alt ? 'p' : 'f'); pill.textContent = a.decorative ? t('legibility.decorative') : a.alt ? t('legibility.filled') : t('legibility.missing');
      buildIssues(); });
    ta.onchange = save; cb.onchange = save;
  });
};

// ================================================================ 7. RAPPORT
function reportRows() {
  const R = S.R; if (!R || R.needSel) return [];
  const rows = [];
  (R.contrast || []).forEach(r => {
    if (r.error) { rows.push({ type: t('report.type.contrast'), nom: r.fgName, valeur: t('report.dash'), statut: t('report.status.toCheck') }); return; }
    const large = r.isText && r.text && r.text.large;
    rows.push({
      type: t('report.type.contrast'), nom: r.text ? (r.text.text || r.fgName) : r.fgName,
      valeur: t('report.valueThreshold', { ratio: fmtNum(r.ratio), threshold: fmtNum(A11Y.thresholdsFor(r.isText ? { large } : { kind: 'ui' }).AA, 1) }),
      statut: r.result.AA ? (r.result.AAA ? 'AAA' : 'AA') : t('report.status.fail'),
    });
  });
  (R.alt || []).forEach(a => {
    rows.push({ type: t('report.type.alt'), nom: a.name, valeur: a.decorative ? t('legibility.decorative') : (a.alt || t('report.dash')), statut: a.decorative || a.alt ? t('report.status.ok') : t('report.status.missing') });
  });
  return rows;
}
function toMarkdown(rows) {
  const esc3 = v => String(v == null ? '' : v).replace(/\|/g, '\\|');
  const head = `| ${t('report.col.type')} | ${t('report.col.name')} | ${t('report.col.value')} | ${t('report.col.status')} |\n|---|---|---|---|`;
  const lines = rows.map(r => `| ${esc3(r.type)} | ${esc3(r.nom)} | ${esc3(r.valeur)} | ${esc3(r.statut)} |`);
  const locale = getLang() === 'fr' ? 'fr-FR' : 'en-US';
  return [t('report.md.heading', { appTitle: t('app.title') }), '', t('report.md.generated', { date: new Date().toLocaleDateString(locale), scope: S.scope === 'page' ? t('report.scope.page') : t('report.scope.selection') }), '', head, ...lines].join('\n');
}
function toCSV(rows) {
  const esc4 = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
  const lines = [[t('report.col.type'), t('report.col.name'), t('report.col.value'), t('report.col.status')].map(esc4).join(';'), ...rows.map(r => [r.type, r.nom, r.valeur, r.statut].map(esc4).join(';'))];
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
  if (!R || R.needSel) { el.innerHTML = `<div class="empty">${t('report.empty')}</div>`; return; }
  const rows = reportRows();
  const scopeLabel = S.scope === 'page' ? t('report.scope.page') : t('report.scope.selection');
  el.innerHTML = `<h2>${t('report.title')}</h2>
    <div class="card"><div class="sm">${t('report.info', { n: rows.length, scope: scopeLabel })}</div>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button class="text-btn" id="r-md">${ic('description', 's')} ${t('report.exportMd')}</button><button class="text-btn" id="r-csv">${ic('description', 's')} ${t('report.exportCsv')}</button></div></div>
    ${rows.length ? `<div class="card"><table class="rtable"><thead><tr><th>${t('report.col.type')}</th><th>${t('report.col.name')}</th><th>${t('report.col.value')}</th><th>${t('report.col.status')}</th></tr></thead>
      <tbody>${rows.map(r => `<tr><td>${esc(r.type)}</td><td class="trunc">${esc(r.nom)}</td><td>${esc(r.valeur)}</td><td><span class="pill ${r.statut === t('report.status.ok') || r.statut === 'AA' || r.statut === 'AAA' ? 'p' : r.statut === t('report.status.fail') || r.statut === t('report.status.missing') ? 'f' : 'n'}">${esc(r.statut)}</span></td></tr>`).join('')}</tbody></table></div>`
      : `<div class="empty">${t('report.empty2')}</div>`}`;
  const md = $('#r-md'), csv = $('#r-csv');
  if (md) md.onclick = () => downloadText(t('report.filename.md'), 'text/markdown', toMarkdown(rows));
  if (csv) csv.onclick = () => downloadText(t('report.filename.csv'), 'text/csv', toCSV(rows));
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
  if (r.lang) { setLang(r.lang); applyStaticI18n(); }
  $$('#norm button').forEach(b => b.setAttribute('aria-pressed', b.dataset.n === S.norm));
  go('contrast'); analyze();
}).catch(e => toast(trErr(e.message)));
