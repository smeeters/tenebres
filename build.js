// node build.js  ->  dist/ (sans dépendance)
const fs = require('fs');
const path = require('path');
const src = path.join(__dirname, 'src');
const dist = path.join(__dirname, 'dist');
fs.rmSync(dist, { recursive: true, force: true }); fs.mkdirSync(dist, { recursive: true });
const core = fs.readFileSync(path.join(src, 'core.js'), 'utf8');
const main = fs.readFileSync(path.join(src, 'main.js'), 'utf8');
fs.writeFileSync(path.join(dist, 'plugin.js'), 'const A11Y = (() => { const module = { exports: {} };\n' + core + '\nreturn module.exports; })();\n' + main);
for (const f of ['index.html', 'ui.js', 'ui.css', 'core.js', 'icons.js', 'manifest.json', 'icon.png', '_headers', 'CORS']) {
  const p = path.join(src, f);
  if (fs.existsSync(p)) fs.copyFileSync(p, path.join(dist, f));
}
const fsrc = path.join(src, 'fonts'), fdst = path.join(dist, 'fonts');
if (fs.existsSync(fsrc)) { fs.mkdirSync(fdst, { recursive: true }); for (const f of fs.readdirSync(fsrc)) fs.copyFileSync(path.join(fsrc, f), path.join(fdst, f)); }
console.log('dist/ prêt');
