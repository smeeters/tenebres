/* i18n — dictionnaire FR/EN, détection de langue, sélecteur.
 * Anglais par défaut ; la langue du navigateur est utilisée si elle est reconnue ;
 * le choix explicite de l'utilisateur (sélecteur) est mémorisé et toujours prioritaire. */
'use strict';

export const LANGS = ['en', 'fr'];
export const DEFAULT_LANG = 'en';

const DICT = {
  en: {
    'app.title': "It's Darkness",
    'menu.contrast': 'Contrast',
    'menu.legibility': 'Legibility',
    'menu.report': 'Report',
    'nav.tools': 'Tools',
    'norm.group': 'Contrast standard',
    'norm.wcag': 'WCAG',
    'norm.wcag.sub': 'standard',
    'norm.wcag.title': 'WCAG 2.2: standard norm, contrast ratio',
    'norm.apca': 'APCA',
    'norm.apca.sub': 'advanced',
    'norm.apca.title': 'APCA: advanced norm, perceived contrast (WCAG 3 draft)',
    'lang.label': 'Language',
    'lang.en': 'EN',
    'lang.fr': 'FR',
    'lang.en.title': 'English',
    'lang.fr.title': 'Français',

    'contrast.emptyError': '{error}.<br>Select two layers (foreground + background).',
    'contrast.emptyDefault': 'Select a text, an icon or a component.<br>With two layers, the one on top is the foreground.',
    'contrast.kind.text': 'Text',
    'contrast.kind.shape': 'Shape',
    'contrast.fgLabel': '{kind} · {name}',
    'contrast.bgLabel': 'Background · {name}',
    'contrast.bgDefault': 'Default background (white)',
    'contrast.fgAria': 'Foreground color',
    'contrast.bgAria': 'Background color',
    'contrast.swapAria': 'Swap foreground and background',
    'contrast.sampleText': '{size} px, weight {weight}',
    'contrast.sampleGraphic': 'Graphic element',
    'contrast.sampleGraphicSource': 'Graphic element · {source} color',
    'source.stroke': 'stroke',
    'source.dominant': 'dominant',
    'source.fill': 'fill',
    'contrast.warnComplex': 'Image or gradient background: approximate result.',
    'contrast.warnPartial': 'The background does not fully cover the element.',
    'contrast.sampleBtn': 'Sample background pixels',
    'contrast.crit.normal': 'Normal text',
    'contrast.crit.large': 'Large text',
    'contrast.crit.ui': 'UI components',
    'contrast.gauge.sub': 'WCAG 2.2 ratio',
    'contrast.gauge.textLarge': 'Large text',
    'contrast.gauge.textNormal': 'Normal text',
    'contrast.gauge.textMeta': '{kind} · {size} px',
    'contrast.gauge.graphic': 'Graphic element (1.4.11)',
    'contrast.suggest.title': 'Suggested corrected color',
    'contrast.suggest.loading': 'Searching…',
    'contrast.suggest.none': 'No token or library color found in this file.',
    'contrast.suggest.noneReach': 'No available color reaches the required contrast here.',
    'contrast.suggest.reachAA': 'Reaches AA',
    'contrast.suggest.reachAAA': 'Reaches AAA',
    'contrast.suggest.apply': 'Apply',
    'contrast.suggest.applied': 'Color applied to the layer',
    'contrast.apca.sub': 'APCA score · {dir}',
    'contrast.apca.dark-on-light': 'dark on light',
    'contrast.apca.light-on-dark': 'light on dark',
    'contrast.apca.textMeta': 'Text · {size} px, weight {weight}',
    'contrast.apca.graphic': 'Icon or shape',
    'contrast.apca.scale.borders': 'Borders',
    'contrast.apca.scale.disabled': 'Disabled',
    'contrast.apca.scale.icons': 'Icons',
    'contrast.apca.scale.shortText': 'Short text',
    'contrast.apca.scale.body': 'Body text',
    'contrast.apca.scale.ideal': 'Ideal',
    'contrast.apca.minReached': 'Minimum Lc {min} reached',
    'contrast.apca.minMissing': 'Minimum Lc {min}: +{delta}',
    'contrast.apca.recReached': 'Recommended Lc {rec} reached',
    'contrast.apca.recMissing': 'Recommended Lc {rec}: +{delta}',
    'contrast.theme.title': 'Check Dark/Light',
    'contrast.theme.loading': 'Loading themes…',
    'contrast.theme.none': 'No token theme in this file.',
    'contrast.theme.compare': 'Compare',
    'contrast.theme.comparing': 'Comparing…',
    'contrast.theme.result': '{theme} · {value}',
    'contrast.theme.error': '{theme}: {error}',
    'contrast.noPixel': 'No usable pixel',
    'contrast.worstCase': 'Worst case under the text: {hex}',
    'contrast.worstCaseName': 'worst-case pixel',

    'legibility.empty': 'Select a board.',
    'legibility.sizesTitle': 'Text sizes',
    'legibility.histoAria': 'Distribution of text sizes',
    'legibility.barTitle': '{count} text(s) at {size} px',
    'legibility.noText': 'No text.',
    'legibility.underSize': '{count} text(s) under 12 px',
    'legibility.noUnderSize': 'No text under 12 px',
    'legibility.altTitle': 'Alt text',
    'legibility.selectAria': 'Select {name}',
    'legibility.decorative': 'Decorative',
    'legibility.filled': 'Filled in',
    'legibility.missing': 'Missing',
    'legibility.altAria': 'Alt text for {name}',
    'legibility.altPlaceholder': 'Describe the information conveyed…',
    'legibility.decorativeLabel': 'Decorative image (empty alt)',
    'legibility.noImages': 'No image in this scope.',

    'report.empty': 'Select a layer or a board.',
    'report.title': 'Accessibility report',
    'report.info': '{n} row(s) · scope: {scope} · no data sent outside',
    'report.scope.page': 'entire page',
    'report.scope.selection': 'selection',
    'report.exportMd': 'Export as Markdown',
    'report.exportCsv': 'Export as CSV',
    'report.col.type': 'Type',
    'report.col.name': 'Name',
    'report.col.value': 'Value',
    'report.col.status': 'Status',
    'report.empty2': 'Nothing to report in this scope.',
    'report.type.contrast': 'Contrast',
    'report.type.alt': 'Alt text',
    'report.dash': '—',
    'report.status.toCheck': 'To check',
    'report.status.fail': 'Fail',
    'report.status.missing': 'Missing',
    'report.status.ok': 'OK',
    'report.valueThreshold': '{ratio}:1 (AA threshold {threshold}:1)',
    'report.md.heading': '# Accessibility report — {appTitle}',
    'report.md.generated': 'Generated on {date} · scope: {scope}',
    'report.filename.md': 'accessibility-report.md',
    'report.filename.csv': 'accessibility-report.csv',

    'rpc.timeout': 'No response from the plugin ({type}). Reload the plugin.',
    'rpc.unknownAction': 'Unknown action: {type}. Reload the plugin.',
    'err.LAYER_NOT_FOUND': 'Layer not found',
    'err.INVALID_COLOR': 'Invalid color',
    'err.NO_TOKENS_IN_FILE': 'No tokens in this file',
    'err.THEME_NOT_FOUND': 'Theme not found (reload the plugin)',
    'err.LAYER_NOT_FOUND_CHANGED': 'Layer not found (did the selection change?)',
    'err.NO_PARENT_BOARD': 'No parent board to sample',
    'err.FG_GRADIENT_OR_IMAGE': 'Foreground is a gradient or an image',
    'err.COLOR_NOT_FOUND': 'Color not found',
  },

  fr: {
    'app.title': "C'est les ténèbres",
    'menu.contrast': 'Contraste',
    'menu.legibility': 'Lisibilité',
    'menu.report': 'Rapport',
    'nav.tools': 'Outils',
    'norm.group': 'Référentiel de contraste',
    'norm.wcag': 'WCAG',
    'norm.wcag.sub': 'standard',
    'norm.wcag.title': 'WCAG 2.2 : norme standard, ratio de contraste',
    'norm.apca': 'APCA',
    'norm.apca.sub': 'avancée',
    'norm.apca.title': 'APCA : norme avancée, contraste perçu (projet WCAG 3)',
    'lang.label': 'Langue',
    'lang.en': 'EN',
    'lang.fr': 'FR',
    'lang.en.title': 'English',
    'lang.fr.title': 'Français',

    'contrast.emptyError': '{error}.<br>Sélectionnez deux calques (premier plan + fond).',
    'contrast.emptyDefault': 'Sélectionnez un texte, une icône ou un composant.<br>Avec deux calques, celui du dessus est le premier plan.',
    'contrast.kind.text': 'Texte',
    'contrast.kind.shape': 'Forme',
    'contrast.fgLabel': '{kind} · {name}',
    'contrast.bgLabel': 'Fond · {name}',
    'contrast.bgDefault': 'Fond par défaut (blanc)',
    'contrast.fgAria': 'Couleur du premier plan',
    'contrast.bgAria': 'Couleur du fond',
    'contrast.swapAria': 'Inverser premier plan et fond',
    'contrast.sampleText': '{size} px, graisse {weight}',
    'contrast.sampleGraphic': 'Élément graphique',
    'contrast.sampleGraphicSource': 'Élément graphique · couleur {source}',
    'source.stroke': 'de trait',
    'source.dominant': 'dominante',
    'source.fill': 'de remplissage',
    'contrast.warnComplex': 'Fond en image ou dégradé : résultat approximatif.',
    'contrast.warnPartial': "Le fond ne couvre pas entièrement l'élément.",
    'contrast.sampleBtn': 'Échantillonner les pixels du fond',
    'contrast.crit.normal': 'Texte normal',
    'contrast.crit.large': 'Grand texte',
    'contrast.crit.ui': 'Composants UI',
    'contrast.gauge.sub': 'Ratio WCAG 2.2',
    'contrast.gauge.textLarge': 'Texte large',
    'contrast.gauge.textNormal': 'Texte normal',
    'contrast.gauge.textMeta': '{kind} · {size} px',
    'contrast.gauge.graphic': 'Élément graphique (1.4.11)',
    'contrast.suggest.title': 'Couleur corrigée suggérée',
    'contrast.suggest.loading': 'Recherche en cours…',
    'contrast.suggest.none': 'Aucun token ni couleur de bibliothèque trouvé dans ce fichier.',
    'contrast.suggest.noneReach': 'Aucune couleur disponible n’atteint le contraste requis ici.',
    'contrast.suggest.reachAA': 'Atteint AA',
    'contrast.suggest.reachAAA': 'Atteint AAA',
    'contrast.suggest.apply': 'Appliquer',
    'contrast.suggest.applied': 'Couleur appliquée au calque',
    'contrast.apca.sub': 'Score APCA · {dir}',
    'contrast.apca.dark-on-light': 'foncé sur clair',
    'contrast.apca.light-on-dark': 'clair sur foncé',
    'contrast.apca.textMeta': 'Texte · {size} px, graisse {weight}',
    'contrast.apca.graphic': 'Icône ou forme',
    'contrast.apca.scale.borders': 'Bordures',
    'contrast.apca.scale.disabled': 'Désactivé',
    'contrast.apca.scale.icons': 'Icônes',
    'contrast.apca.scale.shortText': 'Texte court',
    'contrast.apca.scale.body': 'Courant',
    'contrast.apca.scale.ideal': 'Idéal',
    'contrast.apca.minReached': 'Minimum Lc {min} atteint',
    'contrast.apca.minMissing': 'Minimum Lc {min} : +{delta}',
    'contrast.apca.recReached': 'Lc {rec} recommandé atteint',
    'contrast.apca.recMissing': 'Lc {rec} recommandé : +{delta}',
    'contrast.theme.title': 'Vérifier Dark/Light',
    'contrast.theme.loading': 'Chargement des thèmes…',
    'contrast.theme.none': 'Aucun thème de tokens dans ce fichier.',
    'contrast.theme.compare': 'Comparer',
    'contrast.theme.comparing': 'Comparaison…',
    'contrast.theme.result': '{theme} · {value}',
    'contrast.theme.error': '{theme} : {error}',
    'contrast.noPixel': 'Aucun pixel exploitable',
    'contrast.worstCase': 'Pire cas sous le texte : {hex}',
    'contrast.worstCaseName': 'pixel le plus défavorable',

    'legibility.empty': 'Sélectionnez un board.',
    'legibility.sizesTitle': 'Tailles de texte',
    'legibility.histoAria': 'Répartition des tailles de texte',
    'legibility.barTitle': '{count} texte(s) en {size} px',
    'legibility.noText': 'Aucun texte.',
    'legibility.underSize': '{count} texte(s) sous 12 px',
    'legibility.noUnderSize': 'Aucun texte sous 12 px',
    'legibility.altTitle': 'Texte alternatif',
    'legibility.selectAria': 'Sélectionner {name}',
    'legibility.decorative': 'Décorative',
    'legibility.filled': 'Renseigné',
    'legibility.missing': 'Manquant',
    'legibility.altAria': 'Texte alternatif de {name}',
    'legibility.altPlaceholder': "Décrire l'information transmise…",
    'legibility.decorativeLabel': 'Image décorative (alt vide)',
    'legibility.noImages': 'Aucune image dans la portée.',

    'report.empty': 'Sélectionnez un calque ou un board.',
    'report.title': "Rapport d'accessibilité",
    'report.info': '{n} ligne(s) · portée : {scope} · aucune donnée envoyée à l’extérieur',
    'report.scope.page': 'page entière',
    'report.scope.selection': 'sélection',
    'report.exportMd': 'Exporter en Markdown',
    'report.exportCsv': 'Exporter en CSV',
    'report.col.type': 'Type',
    'report.col.name': 'Nom',
    'report.col.value': 'Valeur',
    'report.col.status': 'Statut',
    'report.empty2': 'Rien à signaler dans cette portée.',
    'report.type.contrast': 'Contraste',
    'report.type.alt': 'Texte alternatif',
    'report.dash': '—',
    'report.status.toCheck': 'À vérifier',
    'report.status.fail': 'Échec',
    'report.status.missing': 'Manquant',
    'report.status.ok': 'OK',
    'report.valueThreshold': '{ratio}:1 (seuil AA {threshold}:1)',
    'report.md.heading': "# Rapport d'accessibilité — {appTitle}",
    'report.md.generated': 'Généré le {date} · portée : {scope}',
    'report.filename.md': 'rapport-accessibilite.md',
    'report.filename.csv': 'rapport-accessibilite.csv',

    'rpc.timeout': 'Pas de réponse du plugin ({type}). Rechargez le plugin.',
    'rpc.unknownAction': 'Action inconnue : {type}. Rechargez le plugin.',
    'err.LAYER_NOT_FOUND': 'Calque introuvable',
    'err.INVALID_COLOR': 'Couleur invalide',
    'err.NO_TOKENS_IN_FILE': 'Aucun token dans ce fichier',
    'err.THEME_NOT_FOUND': 'Thème introuvable (rechargez le plugin)',
    'err.LAYER_NOT_FOUND_CHANGED': 'Calque introuvable (la sélection a changé ?)',
    'err.NO_PARENT_BOARD': 'Aucun board parent à échantillonner',
    'err.FG_GRADIENT_OR_IMAGE': 'Premier plan en dégradé ou image',
    'err.COLOR_NOT_FOUND': 'Couleur introuvable',
  },
};

function detectBrowserLang() {
  try {
    const langs = (typeof navigator !== 'undefined' && (navigator.languages || [navigator.language])) || [];
    for (const l of langs) {
      const base = String(l || '').slice(0, 2).toLowerCase();
      if (LANGS.includes(base)) return base;
    }
  } catch (e) { /* noop */ }
  return DEFAULT_LANG;
}

let current = null;

/** Langue effective : préférence mémorisée > langue du navigateur > anglais. `store` est un
 * accesseur {get(key),set(key,value)} optionnel (ex. penpot.localStorage côté sandbox) ; sans
 * accesseur, utilise window.localStorage si disponible. */
function makeStore(custom) {
  if (custom) return custom;
  try {
    if (typeof localStorage !== 'undefined') {
      return { get: k => localStorage.getItem(k), set: (k, v) => localStorage.setItem(k, v) };
    }
  } catch (e) { /* noop */ }
  return { get: () => null, set: () => {} };
}

export function initLang(store) {
  const s = makeStore(store);
  const saved = s.get('lang');
  current = LANGS.includes(saved) ? saved : detectBrowserLang();
  initLang._store = s;
  return current;
}

export function getLang() { return current || initLang(); }

export function setLang(lang) {
  if (!LANGS.includes(lang)) return getLang();
  current = lang;
  try { (initLang._store || makeStore()).set('lang', lang); } catch (e) { /* noop */ }
  return current;
}

/** Traduction + interpolation `{var}`. Retombe sur l'anglais puis sur la clé elle-même. */
export function t(key, vars) {
  const lang = getLang();
  let str = (DICT[lang] && DICT[lang][key]) ?? DICT.en[key] ?? key;
  if (vars) for (const k in vars) str = str.replace(new RegExp('\\{' + k + '\\}', 'g'), vars[k]);
  return str;
}

export default { LANGS, DEFAULT_LANG, initLang, getLang, setLang, t };
