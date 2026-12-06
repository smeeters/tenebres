import { defineConfig } from 'vite';

// GitHub Pages sert ce dépôt depuis le dossier docs/ de la branche main
// (https://smeeters.github.io/tenebres/manifest.json) : la sortie du build
// doit impérativement atterrir là, avec manifest.json/icon.png/polices
// recopiés tels quels depuis public/ (comportement par défaut de Vite).
export default defineConfig({
  base: './',
  build: {
    outDir: 'docs',
    emptyOutDir: true,
    rolldownOptions: {
      input: { plugin: 'src/plugin.js', index: './index.html' },
      output: { entryFileNames: '[name].js' },
    },
  },
});
