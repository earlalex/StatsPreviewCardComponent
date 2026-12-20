# Stats Preview Card Component

A modernized, accessible, zero-dependency implementation of the [Frontend Mentor Stats Preview Card Component](https://www.frontendmentor.io/challenges/stats-preview-card-component-8JqbgoU62), powered by **ProtectJS v3.1.0** contracts, Zero-Proxy reactive state, modern CSS `@layer` tokens, and semantic HTML5.

![Stats Preview Card desktop design preview](./docs/design/desktop-preview.jpg)

## Architecture & Highlights

- **ProtectJS v3.1.0 (`src/protect.esm.js` & `src/main.js`)**
  - Runtime schema validation via `defineContract`, `arrayOf`, `oneOf`, `range`, and `createBoundary` for all metric configurations.
  - Zero-Proxy reactive state with `createReactiveStore`, `createSignal`, and `createComputed`.
  - Encapsulated `StatsCounterController` wrapped with `__Protect__(..., { mode: 'fast' })`, guarding private `__` fields and method parameter contracts.
- **Modern CSS Cascade (`src/styles.css`)**
  - Structured with `@layer reset, tokens, layout, components, utilities`.
  - Responsive mobile-first CSS Grid layout matching the Frontend Mentor desktop & mobile designs.
  - WCAG AA contrast ratios, `:focus-visible` outlines, and full `@media (prefers-reduced-motion: reduce)` support.
- **Semantic & Accessible Markup (`index.html`)**
  - Proper `<main>`, `<article>`, `<header>`, and `<dl>`/`<dt>`/`<dd>` metric structure.
  - Responsive `<picture>` art direction (`images/image-header-desktop.jpg` and `images/image-header-mobile.jpg`).
  - Skip-to-content navigation link and `tabular-nums` alignment during count-up animation.
- **GitHub Pages CI/CD (`.github/workflows/static.yml`)**
  - Runs syntax checks and Node unit tests before deploying via `actions/checkout@v4`, `actions/configure-pages@v5`, `actions/upload-pages-artifact@v3`, and `actions/deploy-pages@v4`.

## Project Structure

```text
.
├── .github/workflows/static.yml  # Verification + GitHub Pages deployment
├── docs/
│   ├── design/                   # Reference desktop & mobile design assets
│   └── style-guide.md            # Frontend Mentor typography & color guide
├── images/                       # Production card images & favicon
├── src/
│   ├── main.js                   # ProtectJS contracts, reactive store & animation controller
│   ├── protect.esm.js            # Vendored ProtectJS v3.1.0 ESM bundle
│   └── styles.css                # Layered CSS tokens & responsive layout
├── tests/
│   └── stats.test.mjs            # Node built-in test runner suite
└── index.html                    # Semantic HTML5 entry point
```

## Local Verification

Requires Node.js 20+:

```bash
node --check src/main.js
node --test tests/stats.test.mjs
```
