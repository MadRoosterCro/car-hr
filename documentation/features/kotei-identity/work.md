# Feature: Kotei visual system on car.hr

Slug: kotei-identity

## Related artifacts

- Source of the port: `MadRoosterCro.github.io` (`www.kotei.hr`), branch
  `feat/kotei-identity`, merged 2026-12-03, and its
  `documentation/features/kotei-identity/work.md`.
- `PROJECT_MANIFEST.md` §2–§7.
- Supersedes the visual layer of `documentation/features/site-redesign/work.md`.

## Goal

Apply the same sweep as on kotei.hr: Kotei tokens, self-hosted Outfit and
Inter, accessibility and performance fixes, theme switch, premium pass, and
copy without em dashes.

## Decisions (owner-approved, 2026-12-03)

- Header keeps the text wordmark "Dario Car" set in Outfit; no Kotei logo.
  Favicon is a red "D" on ink.

## Default decisions (reason recorded)

- Kept car.hr-specific behavior unchanged: obfuscated contact address with no
  `mailto:`, the visitor counter and its Worker, the GitHub link, and the
  resume generated from the print stylesheet by `npm run resume:pdf`. Reason:
  existing behavior; the request was a visual sweep.
- The kotei.hr `files/resume.html` was not ported. Reason: it prints phone,
  home address and email, which car.hr deliberately does not expose.
- Footer is "© year Dario Car" plus the counter; "Built with care" removed.
  Reason: owner preference against filler copy.
- Copy rewritten without em dashes in `index.html` and two descriptions in
  `data/positions.json`; facts unchanged.
- Print resume forces the light tokens and prints the SpecLine card outlined.
  Experience groups may break across pages; single engagements do not.
- `images/og.jpg` and the touch icon were regenerated to match.
- The visitor count stays at 14% opacity by design and is `aria-hidden`.

## Files

- `index.html`, `app.css`, `app.js`, `data/positions.json`
- `fonts/*.woff2` (Inter variable 400–600, Outfit 600; SIL OFL)
- `images/dario-{640,960,1280}.{avif,webp}`, `images/dario-960.jpg`
- `images/favicon.svg`, `images/apple-touch-icon.png`, `images/og.jpg`
- `files/Dario-Car-Resume.pdf` (regenerated)

## Verification

- `npm run format:check`: pass.
- `npm run resume:pdf`: 2 A4 pages, Outfit and Inter embedded, no em dash in
  extracted text.
- Scripted checks at 360, 768, 1280 px: no horizontal overflow, every link at
  least 44×44 px, reveal completes, dark theme applies.
- Lighthouse 13.7.0 (one-off `npx`, not in the lockfile), local server:
  see the table in the pull request.

## Follow-ups

- Not tested in Safari or Firefox, with a screen reader, or with the live
  counter (it is origin-gated, so it stays hidden on localhost).
- `images/dario.jpg` and `images/dario.png` are no longer referenced.
