# PROJECT_MANIFEST.md

Source of truth for project facts. Other skills must read this file before
code or test changes.

On conflict: this file wins on project facts; `CLAUDE.md` wins on process.

## 1. Project Overview

- **Purpose:** Personal CV / portfolio site for Dario Car, styled with the
  Kotei tokens (see `documentation/features/kotei-identity/work.md`). One-pager:
  sticky nav, hero (portrait + statement), an "about" note, the featured
  Sonda card, a data-driven experience list, expandable cards for the other
  projects, and an obfuscated contact band (address spelled out as text, no `mailto:` link, to deter scrapers).
- **Primary users:** Recruiters, hiring managers, and professional contacts
  visiting the public site.
- **Load-bearing constraint:** Served as static files by GitHub Pages at the
  custom domain `car.hr` (`CNAME`). No server-side runtime; everything must
  work as plain static assets fetched by the browser. The one exception is the
  visitor counter, which lives in a separate Cloudflare Worker (`worker/`) that
  is deployed by hand and is not part of the Pages build.

## 2. Platform & Tooling

- **Language:** HTML5, CSS3, and vanilla ES (browser JavaScript, ES2020+:
  `fetch`, optional chaining, `Array.prototype.at`, `Intl.DateTimeFormat`).
- **Runtime / target:** Modern evergreen browsers. No transpilation or bundling.
- **Frameworks:** None for the live page (`index.html` / `app.js` are
  framework-free). Legacy template assets bundle jQuery, Bootstrap, and jQuery
  plugins but are not referenced by the current page (see sections 4–5).
- **Package manager:** `npm` with `package-lock.json`. Used only for dev
  tooling (formatting); no runtime dependencies are bundled into the page.
- **Build / run:** No build step for the live page. Serve statically, e.g.
  `python3 -m http.server` from the repo root, then open `index.html`.
  Production is served by GitHub Pages directly from `main`. `node_modules/` is
  git-ignored; run `npm install` to restore dev tooling.
- **Worker build / deploy:** `worker/` is deployed separately with
  `npx wrangler@4 deploy` from that folder (config: `worker/wrangler.jsonc`).
  Wrangler is invoked on demand and is not a repo dependency. Full steps and
  free-tier limits: `worker/README.md`.
- **Typecheck:** None.
- **Lint:** None.
- **Formatter:** Prettier (`prettier` devDependency). Config in `.prettierrc`
  (`printWidth 80`, `tabWidth 2`, `semi true`, `singleQuote false`), scope in
  `.prettierignore`. Commands: `npm run format` (write), `npm run format:check`
  (verify). Run during final review, not mid-change.
- **Resume PDF:** `npm run resume:pdf` (`scripts/resume-pdf.sh`) renders the
  page's print stylesheet to `files/Dario-Car-Resume.pdf` via headless Chrome.
  Re-run after any copy or `data/positions.json` change, otherwise the
  downloadable resume drifts from the site. Requires macOS + Google Chrome.
- **Test runner:** None.

Gaps (as found, not auto-added): no test runner or linter is configured.
Adding either requires user approval and a manifest update.

## 3. Architecture

- **Pattern:** Single static HTML page with progressive enhancement. `app.js`
  fetches `data/positions.json` and renders the experience list into the DOM.
- **Layers:**
  - `index.html` — page structure and static content.
  - `app.css` — presentation: self-hosted `@font-face` rules, Kotei design
    tokens (`:root` plus a `[data-theme="dark"]` block), layout grids, motion
    limited to `transform`/`opacity`, the footer theme switch, responsive
    rules, and the `@media print` block that restructures the page
    into the CV rendered by `npm run resume:pdf`.
  - `app.js` — data fetch, year-range formatting, experience-row rendering, and
    the IntersectionObserver scroll-reveal.
  - `data/positions.json` — content data (work positions).
- **Dependency direction:** `app.js` depends on the DOM ids/classes in
  `index.html` and the shape of `data/positions.json`. No reverse dependency.
- **Concurrency/async:** Single async `load()` on `DOMContentLoaded`; one
  `fetch` for positions with try/catch fallback UI; an IntersectionObserver
  reveals `[data-reveal]` elements once on scroll (immediate-reveal fallback).
- **External resources:** Fonts are self-hosted in `fonts/` (Outfit 600, Inter
  400–600; SIL OFL). `https://count.car.hr`
  (own Cloudflare Worker) for the visitor count, called once per page load.
- **Deployment:** Push to `main` on GitHub triggers GitHub Pages publish.
  `_config.yml` sets a Jekyll theme and excludes `worker/` plus the npm files
  from the published output, but the live page is hand-authored static HTML
  rather than Jekyll-templated content. The Worker deploys independently via
  Wrangler; site pushes never touch it.

## 4. Project Structure

- **Topology:** Single package, single repo.
- **Workspace tool:** None.
- **Manifest / docs location:** `PROJECT_MANIFEST.md` and `documentation/` at
  repo root.
- **Top-level folders:**
  - `data/` — `positions.json` content.
  - `files/` — `Dario-Car-Resume.pdf`, generated by `npm run resume:pdf`. Not
    hand-authored; regenerate rather than editing.
  - `scripts/` — `resume-pdf.sh`, the resume renderer. Excluded from the Pages
    build.
  - `fonts/` — self-hosted woff2 files.
  - `images/` — page imagery. The live portrait is `dario-{640,960,1280}` in
    AVIF and WebP with `dario-960.jpg` as fallback; `dario.jpg` is no longer
    referenced. `og.jpg` is the 1200×630 social card, `favicon.svg` the tab
    icon, `apple-touch-icon.png` the touch icon.
    `{sonda,foramea,autogram}-*-{light,dark}.webp` (1120×700) are the project card
    screenshots: Sonda from its README, Foramea from the design
    mockup, Autogram from a local run with sample data. `dario.png`
    (4.5 MB) is the unoptimised source the JPEGs are derived from and is no
    longer referenced; `about/alone/cover_bg_1/sraka/loc` are unused legacy
    imagery.
  - `worker/` — visitor-counter Cloudflare Worker (`counter.js`,
    `wrangler.jsonc`, `README.md`). Excluded from the Pages build.
- **Live entry points:** `index.html`, `app.css`, `app.js`.
- **Config:** `_config.yml` (`theme: jekyll-theme-midnight`) for GitHub
  Pages/Jekyll; inert for the front-matter-free `index.html`. `package.json`,
  `.prettierrc`, `.prettierignore` for the formatter. `.gitignore` excludes
  `node_modules/` and `.DS_Store`.
- **Removed:** legacy `css/`, `js/`, `sass/`, `fonts/`, and `prepros-6.config`
  (see `documentation/changes/remove-legacy-template-assets.md`).

## 5. Key Modules & Components

- `index.html` — Page shell: sticky nav, hero (portrait + CTAs), about, the
  featured Sonda card (`#projects`, always dark), experience (`#experience`)
  with `#positions` container, "Other projects" (`.projects`, one `.projectCard`
  each), obfuscated contact band (`#contact`), footer with `#year` and the
  `#hits` visitor-count span (`hidden` + `aria-hidden` until a count arrives).
  Sections carry `data-reveal` hooks. Contract: exposes ids `positions`, `year`,
  `hits`, `themeSwitch` consumed by `app.js`. The footer holds the light / dark
  / system theme switch; the choice is stored in `localStorage["theme"]` and
  applied before first paint by an inline `<head>` script.
- `app.js` — IIFE, `"use strict"`. Fetches `POSITIONS_URL`
  (`./data/positions.json`) and renders one group per employer: a header (role,
  employer + optional note, month-year range via `formatMonth`) followed by
  either nested client engagements (`renderEngagement`: client, title·location,
  description, tech stack) or a direct description + stack. Sets the footer year
  and runs `createRevealer()` — an IntersectionObserver (threshold 0.15,
  staggered) that also observes the dynamically added groups. Fails to a
  "Positions unavailable" message on fetch error. Also fires `loadHitCount()`
  without awaiting it, so the counter can never delay page content.
- `initProjectCards()` (in `app.js`) — Toggles each `.projectCard` in place
  (`data-open` plus `aria-expanded`); several can be open. Escape closes the
  card holding focus and returns focus to its button; `#<card id>` in the URL
  opens that card on load. The inline `<head>` script sets `html.js`; without it
  every card is open. Print shows only the closed cards.
  `equalizeProjectRows()` gives cards in one grid row the same open height, on
  load, on resize and once fonts are ready.
- `loadHitCount()` (in `app.js`) — Calls `POST https://count.car.hr/hit` on the
  first visit of a UTC day (tracked in `localStorage["carhr:hits-seen"]`) and
  `GET https://count.car.hr` otherwise, then writes the total into `#hits` and
  logs a styled console line. Every failure path is silent by design: a dead
  endpoint must not print an error into the console this feature writes to.
- `worker/counter.js` — Cloudflare Worker. `GET /` reads the total; `POST /hit`
  increments once per visitor per 36h, gated on an allow-listed `Origin` and a
  bot user-agent filter. Both return `{ total, counted }`. Visitor identity is
  `SHA-256(HASH_SALT | UTC date | IP)` truncated to 12 bytes with a 36h TTL — no
  raw IPs, no cookies. Contract owner for the JSON shape `app.js` consumes.
- `data/positions.json` — Array of employer objects: `employer`, `role`,
  optional `note` (e.g. "Contract"), `start`/`end` (`YYYY-MM` or `Present`),
  and either an `engagements` array (`client`, `title`, `location`,
  `description`, `stack[]`) or a top-level `description` + `stack[]`. Mirrors
  the CV. Order is newest-first and drives display order.
- `app.css` — Design tokens via `:root` custom properties; warm editorial
  palette, three type families, scroll-reveal + hover motion, `≤800px` layout.
  The print block pins `.heroPortrait` order/width explicitly: A4 is ~794px, so
  the `≤800px` breakpoint is live during printing.

## 6. State & Data Flow

- **Content source:** `data/positions.json`, fetched at runtime with
  `cache: "no-cache"`.
- **Lifecycle:** `load()` runs on `DOMContentLoaded` (or immediately if the DOM
  is ready) → sets footer year → binds the reveal observer to static
  `[data-reveal]` elements → fetch JSON → `renderPositions()` appends all rows →
  observer re-binds to the new rows.
- **State:** One `localStorage` key, `carhr:hits-seen` (a `YYYY-MM-DD` stamp),
  so a repeat visit reads the counter instead of incrementing it. No cookies and
  no navigation state. Reveal state is per-element (revealed once, then
  unobserved). The visit total itself lives in Workers KV, not in the page.
- **Error propagation:** Fetch/parse failures are caught; the UI shows a
  fallback message and the error is logged via `console.warn`.

## 7. Dependencies

- **Core toolchain:** `npm` (dev only) hosting the formatter.
- **Runtime dependencies (live page):** None bundled. `app.js` uses only
  browser APIs.
- **External resources:** Google Fonts (Instrument Serif, Libre Franklin, Space
  Mono) loaded from `fonts.googleapis.com` / `fonts.gstatic.com` at runtime.
- **External services (own infrastructure):** Cloudflare Workers + Workers KV
  behind `https://count.car.hr`, free tier. Limits: 100k Worker requests/day,
  100k KV reads/day, 1k KV writes/day. A counted visit costs 2 KV writes, so
  ~500 new visitors/day is the ceiling before the total stops advancing.
- **Dev dependencies:** `prettier` (formatter). Not shipped to the page.
  `wrangler` is used via `npx wrangler@4` for Worker deploys only and is
  deliberately absent from `package.json`.
- **Removed:** the vendored legacy template stack (jQuery, Bootstrap,
  FlexSlider, Owl Carousel, Waypoints, countTo, Modernizr, Respond.js, icomoon)
  was deleted in `documentation/changes/remove-legacy-template-assets.md`.
- **Policy:** Any new dependency requires explicit user approval and a manifest
  update. Do not reintroduce the removed template stack into the live page
  without approval.

## 8. Testing

- **Framework:** None.
- **Layout / naming / suite command:** None.
- **Boundary:** No automated tests exist. New logic in `app.js` is not
  currently unit-testable without introducing a test setup; record that
  decision in the active feature artifact if tests are requested.
- Integration/e2e: manual — serve statically and verify rendering,
  pagination, and the resume download in a browser.

## 9. Conventions

- **Naming:** camelCase CSS class names and DOM ids in the live page (e.g.
  `heroCopy`, `xpRow`, `speclne`). Data keys are lowercase.
- **Formatting:** Enforced by Prettier (`.prettierrc`): 2-space indentation,
  double-quoted strings, semicolons, 80-col print width. Run `npm run format`.
- **File organization:** Live page kept as three root files (`index.html`,
  `app.css`, `app.js`) plus `data/`. Do not reintroduce the removed template
  stack into the live page without approval.
- **Error handling:** Guard DOM lookups and data shapes defensively; degrade to
  a visible fallback rather than throwing.
- **Logging:** `console.warn` for non-fatal runtime issues only.
- **Localization:** English only. Experience dates rendered month-year via
  `formatMonth` (`Present`/`Now` → "Present").

Cross-project rules (always apply):

- English only in committed artifacts.
- Prefer direct control flow and clear names.
- Keep functions/modules small and single-purpose.
- Use standard language/toolchain features before custom machinery.
- Introduce an abstraction only after repeated real need or an approved
  testability seam.
- Avoid speculative options, unused extension points, and clever one-liners.
- Comments explain why: constraints, trade-offs, invariants, side effects,
  temporary workarounds.
- Do not write comments that restate names, types, or steps visible in the
  code.
- Doc comments belong on public/exported APIs only when they add contract,
  units, ranges, side effects, failure modes, examples, or migration notes.
- TODO format: `TODO(scope): action` with ticket when one exists.

## 10. Technical Decisions & Constraints

- **Static-only hosting (GitHub Pages, `car.hr`).** Trade-off: zero
  backend cost and simple deploys, at the price of no server-side logic;
  dynamic content must be client-fetched static JSON.
- **Content in `data/positions.json` rather than hardcoded HTML.** Trade-off:
  experience updates are data edits, not markup changes; the cost is a runtime
  fetch and a fetch-failure fallback path.
- **Vanilla JS with no build step.** Trade-off: no tooling to maintain and
  instant deploys, at the cost of no transpilation, bundling, or type safety.
  The formatter (below) is dev-only and never runs in the deploy path.
- **Prettier via npm for formatting.** Trade-off: consistent style and a
  `format:check` gate, at the cost of introducing `npm`/`node_modules` (dev
  only, git-ignored) into an otherwise dependency-free repo. Chose the full
  npm setup over on-demand `npx` for a pinned, reproducible toolchain.
- **Legacy template stack removed.** Trade-off: smaller, clearer repo; the
  history remains in git if any asset is ever needed again.
- **No test or lint tooling.** Trade-off: minimal friction for a small personal
  site; the cost is no automated safety net. Adding either is a user-approved
  decision.
- **Visitor counter on an own Cloudflare Worker + KV rather than a third-party
  counter API.** Trade-off: the traffic data stays on infrastructure the owner
  controls and there is no vendor that can disappear or add tracking, at the
  cost of one more thing to deploy and a manual `wrangler` step outside the
  Pages flow. A hosted counter badge would have been zero-setup but would have
  handed visit data to an unrelated third party.
- **KV read-modify-write for the total, accepting an approximate count.**
  Trade-off: stays on the free tier, at the cost of losing an increment when two
  visits land in the same ~60s KV cache window at one colo. Durable Objects
  would count exactly but are not free. The number is decoration, so drift is
  acceptable; this is recorded so nobody later reads it as an analytics figure.
- **Counter fails silently and stays hidden.** Trade-off: a broken or
  rate-limited endpoint is invisible to visitors, at the cost of no in-page
  signal when it breaks (check `wrangler tail` or the Cloudflare dashboard).
- **Hashed, salted, expiring visitor keys instead of cookies or an analytics
  vendor.** Trade-off: no consent banner is required and no raw IP is stored, at
  the cost of coarse dedupe (per-IP, 36h) that merges visitors behind one NAT.
