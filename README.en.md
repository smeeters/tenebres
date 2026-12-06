# It's Darkness

Accessibility plugin for Penpot — contrast, legibility and an exportable report. Available in English and French ([lire en français](README.md)).

## Install

- [ ] In Penpot: `Ctrl + Alt + P` → paste `https://smeeters.github.io/tenebres/manifest.json` → Install
- [ ] Self-hosted Docker: if the plugin manager doesn't appear, add `enable-plugins` to `PENPOT_FLAGS` (frontend)
- [ ] Updates: Penpot asks again for permission whenever the manifest lists a new one (e.g. `library:read`)

## Interface — "Lanterne" (v4)

- Dark theme, with Atkinson Hyperlegible (designed for low vision) and Jersey 10 for the wordmark, both embedded
- English by default; a language selector (EN / FR) in the header switches the whole UI — including exported reports — and follows the browser's language on first run
- Header toggle between **WCAG** and **APCA**: one reading at a time, remembered
- Three tools in the menu: **Contrast**, **Legibility** and **Report**, with a red dot on the tool when it detects an issue
- Scope: the current selection — one layer (text, icon, shape) or two (foreground + background)

## Features

| Tab | What it does |
|---|---|
| Contrast | Foreground/background pair detected automatically (or forced by selecting 2 layers) · WCAG 2.2 gauge (AA/AAA, for normal text, large text and UI components, shown together) or APCA (minimum + recommended) · manual color editing, fg/bg swap · background pixel sampling when it's an image or gradient (worst case under the text) · on an AA failure, a **suggested corrected color** (closest in OKLab perceptual distance among the file's active tokens and library colors that reaches AA, then AAA) with an **Apply** button · **Check Dark/Light**: compares the current pair's contrast under two of the file's token themes (the active theme is restored afterwards) |
| Legibility | Histogram of text sizes (flagged under 12px, a caution under 14px) · alt text for images: description, "decorative" flag, select the layer on the canvas |
| Report | Table of results for the current scope (contrast + alt text) · export as **Markdown** or **CSV**, downloaded locally — no data is sent anywhere |

## Data

Stored in `sharedPluginData`, namespace `a11y` (keys: `alt`, `decorative`) — readable by other plugins or an export. Keys from earlier versions (`heading`, `landmark`, `focusOrder`…) remain in files but are no longer read or written.

## Known limitations

- Background detected from layer order; when in doubt, select 2 layers.
- Gradients and images: use "Sample pixels".
- Tokens are read from the active sets; the suggested-color list is loaded once per session (reload the plugin after adding tokens/colors).
- "Apply" replaces the layer's entire fill (or stroke) with a solid color.
- "Check Dark/Light" genuinely toggles the file's active theme while it measures: in multi-user editing, others connected may briefly see the change.
- No AI (alt text, suggestions).
- The `library:read` permission is required for the suggested color and the Dark/Light comparison (Penpot will ask for it again on update).

## Development / updating the code

- [ ] Node.js ≥ 18, `npm install`
- [ ] Edit files under `src/` (`src/plugin.js` is the sandbox/API code, `src/main.js` is the UI, `index.html` at the repo root)
- [ ] `npm run build` → Vite bundles everything into `docs/` (served by GitHub Pages); `public/` (manifest, icon, fonts) is copied as-is
- [ ] Commit and push to `main` → GitHub Pages republishes `https://smeeters.github.io/tenebres/` automatically
- [ ] `npm test` → `node test/core.test.js`: WCAG, APCA, OKLab, simulation, target-size and heading-hierarchy calculations

## Version

Manifest format `2` (Penpot's plugin-manifest schema, not a semver app version) — see `public/manifest.json`.
