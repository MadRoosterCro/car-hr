# worker/ — visitor counter

Cloudflare Worker + Workers KV behind `https://count.car.hr`. The static page
calls it from `app.js`; nothing else in the repo depends on it, and the page
degrades to no counter if the endpoint is unreachable.

Not part of the GitHub Pages deploy — `_config.yml` excludes this folder.

## API

| Request         | Effect                                                          |
| --------------- | --------------------------------------------------------------- |
| `GET /`         | Read the total. Never increments.                               |
| `POST /hit`     | Increment once per visitor per 36h, then read. Origin-gated.    |

Both return `{ "total": <number>, "counted": <boolean> }`.

## Deploy

Run from this folder. Wrangler is used on demand via `npx` — it is deliberately
not a repo dependency, since it never runs in the site's deploy path.

```bash
npx wrangler@4 login
npx wrangler@4 kv namespace create COUNTER   # paste the printed id into wrangler.jsonc
npx wrangler@4 secret put HASH_SALT          # any long random string
npx wrangler@4 deploy
```

Verify:

```bash
curl -s https://count.car.hr/   # {"total":0,"counted":false}

# A browser-like user-agent is required: curl's own UA is filtered as a bot,
# so without -A the response is {"total":0,"counted":false}.
curl -s -X POST -H "Origin: https://car.hr" -A "Mozilla/5.0" \
  https://count.car.hr/hit      # {"total":1,"counted":true}

# Foreign origins are rejected outright.
curl -s -o /dev/null -w "%{http_code}\n" -X POST \
  -H "Origin: https://evil.example" -A "Mozilla/5.0" \
  https://count.car.hr/hit      # 403
```

Read or reset the total:

```bash
npx wrangler@4 kv key get --binding COUNTER "hits:total" --remote
npx wrangler@4 kv key put --binding COUNTER "hits:total" 0 --remote
```

## Free-tier limits that shape the design

- Workers: 100,000 requests/day.
- KV: 100,000 reads/day, **1,000 writes/day**, 1 GB stored.

A counted visit costs 2 KV writes (dedupe marker + total), so the ceiling is
~500 new visitors/day. Repeat visits inside the dedupe window cost reads only.
Past the write limit, `PUT`s fail and the total simply stops moving — the page
still renders the last known number.

## Privacy

No cookies, no raw IPs, no analytics vendor. The dedupe key is
`SHA-256(HASH_SALT | UTC date | IP)` truncated to 12 bytes, stored with a 36h
TTL. Rotating `HASH_SALT` invalidates all outstanding dedupe keys.
