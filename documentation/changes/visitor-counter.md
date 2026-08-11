# Change: visitor counter

Type: feature

## Escalation triggers named

Per `CLAUDE.md`, this change touches **external service**, **deployment
topology**, **persistence**, and **privacy**. Approved by the owner in session
("ok lets do it if its free"), with "free tier only" as an explicit constraint.

## Requirements

- The static page shows a running visitor count.
- Placement is deliberately understated, not a badge.
- Zero cost: everything stays inside vendor free tiers.
- No third party receives car.hr visit data.

## Decisions

- **Cloudflare Worker + Workers KV** at `https://count.car.hr`, in `worker/`.
  Chosen over a hosted counter API so no external party holds the data, and over
  Durable Objects because those are not free.
- **Custom domain via `wrangler.jsonc` `routes`** (`custom_domain: true`).
  Wrangler creates the proxied `count.car.hr` record in the existing Cloudflare
  zone; the apex stays DNS-only so GitHub Pages keeps serving the site.
- **Two surfaces:** a footer number at `opacity: 0.14` that rises to `0.75` on
  footer hover, plus a styled `console.log` line for anyone who opens devtools.
- **Dedupe by salted daily IP hash** (36h TTL) plus a `localStorage` stamp, so
  refreshes and the owner's own visits do not inflate the count.
- **Approximate total** accepted (KV read-modify-write can lose an increment
  inside the ~60s KV cache window). Recorded in `PROJECT_MANIFEST.md` §10 so the
  number is never mistaken for analytics.
- **Wrangler via `npx`, not a repo dependency** — it never runs in the site's
  deploy path, so `package.json` stays formatter-only.

## Changed paths

- `worker/counter.js`, `worker/wrangler.jsonc`, `worker/README.md` — new.
- `app.js` — `HITS_URL`, `HITS_SEEN_KEY`, `loadHitCount()`, fire-and-forget call
  from `load()`.
- `index.html` — `#hits` span in the footer (`hidden`, `aria-hidden="true"`).
- `app.css` — `.hits` and `.footer:hover .hits`.
- `_config.yml` — `exclude` list so `worker/` and the npm files are not
  published by Pages.
- `PROJECT_MANIFEST.md` — §1–7, §10 updated; stale `www.kotei.hr` references
  corrected to `car.hr` (this repo serves car.hr; `MadRoosterCro.github.io`
  serves www.kotei.hr).

## Verification

- Worker logic, 21 assertions under a fake KV (`node`, no wrangler): first visit
  counts; repeat visit deduped; bot and `curl` user-agents not counted; foreign
  origin 403 with no CORS header and no increment; `www` and localhost origins
  allowed; `GET /hit` and unknown paths 404; preflight 204; stored keys contain
  no raw IP and match `seen:[0-9a-f]{24}`. All pass.
- Client logic, 13 assertions running the real `app.js` in a DOM stub: POST on
  first visit, GET when already counted, `· 1,042` footer text and title, both
  console wordings, `localStorage` stamp, and silent-and-hidden behaviour on
  network failure, HTTP 500, and a non-numeric total. All pass.
- `npx wrangler@4 deploy --dry-run` — config valid, bundle 3.01 KiB, `COUNTER`
  KV binding resolved.
- `npm run format:check` — clean.

## Follow-ups

- Owner must run the deploy steps in `worker/README.md` (login, create KV
  namespace, paste its id, set `HASH_SALT`, deploy). Until then the counter
  stays hidden and the page is unchanged for visitors.
- Not verified in a real browser; the DOM stub covers logic, not rendering.
- If the count ever matters as data, add Cloudflare Web Analytics (free,
  cookieless) rather than reading this number as traffic.
