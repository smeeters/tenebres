/* a11y-core — math partagée entre le sandbox plugin et l'UI.
 * Aucune dépendance. Exposé via `A11Y` (global) ou module.exports (tests Node). */
(function (root) {
  'use strict';

  // ---------- Couleurs ----------
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  function parseHex(hex) {
    if (!hex || typeof hex !== 'string') return null;
    let h = hex.trim().replace(/^#/, '');
    if (h.length === 3 || h.length === 4) h = h.split('').map(c => c + c).join('');
    if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(h)) return null;
    const n = parseInt(h.slice(0, 6), 16);
    const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a };
  }

  function toHex(c) {
    const p = v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
    return ('#' + p(c.r) + p(c.g) + p(c.b)).toUpperCase();
  }

  /** Composite `top` (avec alpha) sur `bottom` (opaque). */
  function blend(top, bottom) {
    const a = top.a == null ? 1 : top.a;
    return {
      r: top.r * a + bottom.r * (1 - a),
      g: top.g * a + bottom.g * (1 - a),
      b: top.b * a + bottom.b * (1 - a),
      a: 1,
    };
  }

  const s2l = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const l2s = v => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);

  // ---------- WCAG 2.x ----------
  function luminance(c) {
    return 0.2126 * s2l(c.r) + 0.7152 * s2l(c.g) + 0.0722 * s2l(c.b);
  }

  function contrastRatio(fg, bg) {
    const f = fg.a != null && fg.a < 1 ? blend(fg, bg) : fg;
    const L1 = luminance(f), L2 = luminance(bg);
    const hi = Math.max(L1, L2), lo = Math.min(L1, L2);
    return (hi + 0.05) / (lo + 0.05);
  }

  /** Texte large WCAG : ≥ 24px, ou ≥ 18.66px (14pt) en gras (≥ 700). */
  function isLargeText(sizePx, weight) {
    const s = parseFloat(sizePx) || 0;
    const w = parseInt(weight, 10) || 400;
    return s >= 24 || (s >= 18.66 && w >= 700);
  }

  /** Résultats par critère. kind: 'text' | 'ui' */
  function wcagResults(ratio, opts) {
    opts = opts || {};
    const r = Math.floor(ratio * 100) / 100; // pas d'arrondi favorable
    if (opts.kind === 'ui') {
      return { ui: r >= 3, AA: r >= 3, AAA: r >= 3, threshold: { AA: 3, AAA: 3 } };
    }
    const large = !!opts.large;
    const tAA = large ? 3 : 4.5, tAAA = large ? 4.5 : 7;
    return { AA: r >= tAA, AAA: r >= tAAA, ui: r >= 3, threshold: { AA: tAA, AAA: tAAA } };
  }

  // ---------- APCA (APCA-W3 0.0.98G-4g) ----------
  function apcaY(c) {
    const f = v => Math.pow(v / 255, 2.4);
    return 0.2126729 * f(c.r) + 0.7151522 * f(c.g) + 0.0721750 * f(c.b);
  }
  function apcaLc(text, bg) {
    const t = text.a != null && text.a < 1 ? blend(text, bg) : text;
    let Yt = apcaY(t), Yb = apcaY(bg);
    const blkThrs = 0.022, blkClmp = 1.414;
    if (Yt < blkThrs) Yt += Math.pow(blkThrs - Yt, blkClmp);
    if (Yb < blkThrs) Yb += Math.pow(blkThrs - Yb, blkClmp);
    if (Math.abs(Yb - Yt) < 0.0005) return 0;
    let out;
    if (Yb > Yt) { // texte sombre sur fond clair
      const S = (Math.pow(Yb, 0.56) - Math.pow(Yt, 0.57)) * 1.14;
      out = S < 0.1 ? 0 : S - 0.027;
    } else {
      const S = (Math.pow(Yb, 0.65) - Math.pow(Yt, 0.62)) * 1.14;
      out = S > -0.1 ? 0 : S + 0.027;
    }
    return Math.round(out * 1000) / 10; // Lc, signé
  }

  // ---------- OKLab / OKLCH (suggestions) ----------
  function rgbToOklab(c) {
    const r = s2l(c.r), g = s2l(c.g), b = s2l(c.b);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return {
      L: 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
      a: 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
      b: 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
    };
  }
  function oklabToRgbLinear(o) {
    const l = Math.pow(o.L + 0.3963377774 * o.a + 0.2158037573 * o.b, 3);
    const m = Math.pow(o.L - 0.1055613458 * o.a - 0.0638541728 * o.b, 3);
    const s = Math.pow(o.L - 0.0894841775 * o.a - 1.2914855480 * o.b, 3);
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
    ];
  }
  function oklchToRgb(L, C, h) {
    // réduit la chroma jusqu'à rentrer dans le gamut sRGB
    let c = C;
    for (let i = 0; i < 40; i++) {
      const lin = oklabToRgbLinear({ L, a: c * Math.cos(h), b: c * Math.sin(h) });
      if (lin.every(v => v >= -1e-4 && v <= 1 + 1e-4)) {
        return { r: l2s(clamp(lin[0], 0, 1)), g: l2s(clamp(lin[1], 0, 1)), b: l2s(clamp(lin[2], 0, 1)), a: 1 };
      }
      c *= 0.9;
    }
    const lin = oklabToRgbLinear({ L, a: 0, b: 0 });
    return { r: l2s(clamp(lin[0], 0, 1)), g: l2s(clamp(lin[1], 0, 1)), b: l2s(clamp(lin[2], 0, 1)), a: 1 };
  }

  // Note : suggest() (génération de variantes plus contrastées) a été supprimé — plus aucun appelant.
  // rgbToOklab/oklchToRgb restent exposés : bibliothèque couleur utile et testée.

  // ---------- Simulation de la vision (Machado et al. 2009, RGB linéaire) ----------
  const CVD = {
    protanopia:    [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
    deuteranopia:  [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.011820, 0.042940, 0.968881],
    tritanopia:    [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.303900],
    protanomaly:   [0.385450, 0.769005, -0.154455, 0.100526, 0.829802, 0.069673, -0.007442, -0.022190, 1.029632],
    deuteranomaly: [0.498864, 0.674741, -0.173604, 0.205199, 0.754872, 0.039929, -0.011131, 0.030969, 0.980162],
    tritanomaly:   [1.104996, -0.046633, -0.058363, -0.032137, 0.971635, 0.060503, 0.001336, 0.317922, 0.680742],
    achromatopsia: [0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722],
    achromatomaly: [0.618, 0.320, 0.062, 0.163, 0.775, 0.062, 0.163, 0.320, 0.516],
  };
  const VISION_TYPES = [
    { id: 'normal', label: 'Vision normale' },
    { id: 'protanopia', label: 'Protanopie (pas de rouge)', pct: '≈1 % des hommes' },
    { id: 'protanomaly', label: 'Protanomalie (rouge faible)', pct: '≈1 % des hommes' },
    { id: 'deuteranopia', label: 'Deutéranopie (pas de vert)', pct: '≈1 % des hommes' },
    { id: 'deuteranomaly', label: 'Deutéranomalie (vert faible)', pct: '≈5 % des hommes' },
    { id: 'tritanopia', label: 'Tritanopie (pas de bleu)', pct: '< 0,01 %' },
    { id: 'tritanomaly', label: 'Tritanomalie (bleu faible)', pct: '≈0,01 %' },
    { id: 'achromatopsia', label: 'Achromatopsie (aucune couleur)', pct: '≈0,003 %' },
    { id: 'achromatomaly', label: 'Achromatomalie (couleurs faibles)', pct: 'rare' },
    { id: 'blur', label: 'Vision floue', pct: 'myopie, fatigue' },
    { id: 'cataract', label: 'Cataracte', pct: 'fréquente après 60 ans' },
    { id: 'glare', label: 'Plein soleil (éblouissement)', pct: 'usage mobile en extérieur' },
  ];

  function simulateColor(c, type) {
    const m = CVD[type];
    if (!m) return { r: c.r, g: c.g, b: c.b, a: c.a };
    if (type === 'achromatopsia') {
      // luminance relative -> gris
      const y = luminance(c); const v = l2s(y);
      return { r: v, g: v, b: v, a: c.a };
    }
    const r = s2l(c.r), g = s2l(c.g), b = s2l(c.b);
    const lin = type === 'achromatomaly'
      ? [m[0] * c.r + m[1] * c.g + m[2] * c.b, m[3] * c.r + m[4] * c.g + m[5] * c.b, m[6] * c.r + m[7] * c.g + m[8] * c.b].map(v => s2l(v))
      : [m[0] * r + m[1] * g + m[2] * b, m[3] * r + m[4] * g + m[5] * b, m[6] * r + m[7] * g + m[8] * b];
    return { r: l2s(clamp(lin[0], 0, 1)), g: l2s(clamp(lin[1], 0, 1)), b: l2s(clamp(lin[2], 0, 1)), a: c.a };
  }

  /** Applique une simulation à un buffer RGBA (Uint8ClampedArray) en place. LUT pour la vitesse. */
  function simulatePixels(data, type) {
    if (!CVD[type]) return data;
    const lut = new Float64Array(256);
    for (let i = 0; i < 256; i++) lut[i] = s2l(i);
    const m = CVD[type];
    const toS = new Uint8ClampedArray(4097);
    for (let i = 0; i <= 4096; i++) toS[i] = Math.round(l2s(i / 4096));
    const q = v => toS[Math.round(clamp(v, 0, 1) * 4096)];
    for (let i = 0; i < data.length; i += 4) {
      const R = data[i], G = data[i + 1], B = data[i + 2];
      if (type === 'achromatopsia') {
        const v = q(0.2126 * lut[R] + 0.7152 * lut[G] + 0.0722 * lut[B]);
        data[i] = data[i + 1] = data[i + 2] = v;
      } else if (type === 'achromatomaly') {
        data[i] = m[0] * R + m[1] * G + m[2] * B;
        data[i + 1] = m[3] * R + m[4] * G + m[5] * B;
        data[i + 2] = m[6] * R + m[7] * G + m[8] * B;
      } else {
        const r = lut[R], g = lut[G], b = lut[B];
        data[i] = q(m[0] * r + m[1] * g + m[2] * b);
        data[i + 1] = q(m[3] * r + m[4] * g + m[5] * b);
        data[i + 2] = q(m[6] * r + m[7] * g + m[8] * b);
      }
    }
    return data;
  }

  // ---------- Cibles tactiles (WCAG 2.5.8 / 2.5.5) ----------
  const TARGET_AA = 24, TARGET_AAA = 44;
  const INTERACTIVE_RE = /\b(button|btn|bouton|cta|link|lien|input|champ|field|textfield|checkbox|case|radio|switch|toggle|tab|onglet|chip|icon[-_ ]?button|menu[-_ ]?item|select|dropdown|slider|stepper|pagination|close|fermer)\b/i;

  /** Vérifie les cibles. items: [{id,x,y,w,h}] (coordonnées absolues). */
  function checkTargets(items) {
    return items.map(t => {
      const minSide = Math.min(t.w, t.h);
      let aa = minSide >= TARGET_AA;
      let spacing = false;
      if (!aa) {
        // Exception d'espacement 2.5.8 : un cercle de 24px centré sur la cible
        // ne doit croiser aucune autre cible ni cercle de 24px d'une autre cible sous-dimensionnée.
        const cx = t.x + t.w / 2, cy = t.y + t.h / 2;
        spacing = items.every(o => {
          if (o === t) return true;
          const ox = o.x + o.w / 2, oy = o.y + o.h / 2;
          const oUnder = Math.min(o.w, o.h) < TARGET_AA;
          if (oUnder) return Math.hypot(cx - ox, cy - oy) >= TARGET_AA;
          // distance du centre au rectangle de l'autre cible
          const dx = Math.max(o.x - cx, 0, cx - (o.x + o.w));
          const dy = Math.max(o.y - cy, 0, cy - (o.y + o.h));
          return Math.hypot(dx, dy) >= TARGET_AA / 2;
        });
        aa = spacing;
      }
      return { ...t, minSide, AA: aa, AAA: minSide >= TARGET_AAA, spacingException: spacing };
    });
  }

  // ---------- Typographie ----------
  function checkTypography(t) {
    // t: {size, weight, lineHeight(ratio|null), letterSpacing, transform, align, chars, width, lines, italic}
    const issues = [];
    const size = parseFloat(t.size) || 0;
    if (size && size < 12) issues.push({ level: 'fail', msg: `Taille ${size}px < 12px : illisible pour beaucoup d'utilisateurs` });
    else if (size && size < 14) issues.push({ level: 'warn', msg: `Taille ${size}px < 14px : à réserver aux mentions secondaires` });
    if (t.lines > 1 && t.lineHeight && t.lineHeight < 1.5 && size < 24)
      issues.push({ level: 'warn', msg: `Interlignage ${t.lineHeight.toFixed(2)} < 1,5 pour un paragraphe (WCAG 1.4.12)` });
    if (t.transform === 'uppercase' && t.chars > 30)
      issues.push({ level: 'warn', msg: 'Texte long en capitales : lecture plus lente' });
    if (t.align === 'justify')
      issues.push({ level: 'warn', msg: 'Texte justifié : espaces irréguliers (WCAG 1.4.8)' });
    if (t.italic && t.chars > 80)
      issues.push({ level: 'warn', msg: 'Paragraphe long en italique' });
    if (size && t.width && t.lines > 1) {
      const cpl = Math.round(t.width / (size * 0.5));
      if (cpl > 80) issues.push({ level: 'warn', msg: `≈${cpl} caractères par ligne > 80 (WCAG 1.4.8)` });
    }
    const ls = parseFloat(t.letterSpacing) || 0;
    if (ls < 0 && size < 24) issues.push({ level: 'warn', msg: `Approche négative (${ls}px) sur un petit corps` });
    return issues;
  }

  // ---------- Titres ----------
  /** headings: [{id, level, y, x}] -> problèmes de hiérarchie */
  function checkHeadings(headings) {
    const sorted = [...headings].sort((a, b) => (a.y - b.y) || (a.x - b.x));
    const issues = [];
    const h1 = sorted.filter(h => h.level === 1).length;
    if (sorted.length && h1 === 0) issues.push({ level: 'fail', msg: 'Aucun titre H1' });
    if (h1 > 1) issues.push({ level: 'warn', msg: `${h1} titres H1 sur le même écran` });
    let prev = 0;
    for (const h of sorted) {
      if (prev && h.level > prev + 1) issues.push({ level: 'fail', id: h.id, msg: `Saut de niveau H${prev} → H${h.level}` });
      prev = h.level;
    }
    return { sorted, issues };
  }

  // ---------- Critères combinés (normal / large / UI) ----------
  /** Les 3 jeux de seuils WCAG pour un même ratio, en un seul appel. */
  function allCriteria(ratio) {
    return {
      normal: wcagResults(ratio, { kind: 'text', large: false }),
      large: wcagResults(ratio, { kind: 'text', large: true }),
      ui: wcagResults(ratio, { kind: 'ui' }),
    };
  }

  /** Seuils AA/AAA pour un critère donné, indépendamment d'un ratio mesuré. */
  function thresholdsFor(opts) {
    opts = opts || {};
    if (opts.kind === 'ui') return { AA: 3, AAA: 3 };
    const large = !!opts.large;
    return { AA: large ? 3 : 4.5, AAA: large ? 4.5 : 7 };
  }

  // ---------- Suggestion de couleur (tokens / bibliothèque) ----------
  function oklabDistance(c1, c2) {
    const o1 = rgbToOklab(c1), o2 = rgbToOklab(c2);
    return Math.hypot(o1.L - o2.L, o1.a - o2.a, o1.b - o2.b);
  }

  /**
   * Parmi `candidates` ([{..., color}]), la plus proche (OKLab) de `target` dont le contraste
   * face à `other` atteint au moins `minRatio`. Renvoie null si aucune ne passe.
   */
  function nearestPassing(target, other, candidates, minRatio) {
    let best = null, bestDist = Infinity;
    for (const cand of candidates || []) {
      if (!cand || !cand.color) continue;
      const r = contrastRatio(cand.color, other);
      if (r + 1e-9 < minRatio) continue;
      const d = oklabDistance(cand.color, target);
      if (d < bestDist) { bestDist = d; best = cand; }
    }
    return best;
  }

  /** Suggestions AA puis AAA parmi `candidates`, pour le critère `opts` ({kind, large}). */
  function suggestFix(target, other, candidates, opts) {
    const t = thresholdsFor(opts);
    return { aa: nearestPassing(target, other, candidates, t.AA), aaa: nearestPassing(target, other, candidates, t.AAA) };
  }

  const api = {
    parseHex, toHex, blend, luminance, contrastRatio, isLargeText, wcagResults, apcaLc,
    rgbToOklab, oklchToRgb, simulateColor, simulatePixels, CVD, VISION_TYPES,
    checkTargets, TARGET_AA, TARGET_AAA, INTERACTIVE_RE, checkTypography, checkHeadings,
    allCriteria, thresholdsFor, oklabDistance, nearestPassing, suggestFix,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.A11Y = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
