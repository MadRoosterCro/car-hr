// Visitor counter for car.hr.
//
// The site is static (GitHub Pages), so this Worker holds the only mutable
// state the page has: one KV key with a running visit total. Everything here
// fits the Cloudflare free tier — see worker/README.md for the limits that
// shape the design (notably 1,000 KV writes/day, which caps counted visits).

const ALLOWED_ORIGINS = new Set([
  "https://car.hr",
  "https://www.car.hr",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
]);

const TOTAL_KEY = "hits:total";

// One visitor is counted once per dedupe window. 36h rather than 24h so a
// visitor whose local day straddles UTC midnight is not counted twice.
const VISITOR_TTL_SECONDS = 60 * 60 * 36;

// Crawlers that execute JavaScript would otherwise inflate the count. This is
// a courtesy filter, not a security control.
const BOT_UA =
  /bot|crawl|spider|slurp|curl|wget|python-requests|headless|monitor|uptime|scan/i;

function corsHeaders(origin) {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  };
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers["access-control-allow-origin"] = origin;
    headers["vary"] = "Origin";
  }
  return headers;
}

function json(body, origin, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: corsHeaders(origin),
  });
}

// KV reads are edge-cached for ~60s, so two visits inside that window at the
// same colo can read the same total and one increment is lost. Accepted: the
// number is decoration, and the alternative (Durable Objects) is not free.
async function readTotal(env) {
  const raw = await env.COUNTER.get(TOTAL_KEY);
  return Number(raw) || 0;
}

// Raw IPs are never stored. The salted daily digest is the only visitor
// identity that reaches KV, and it expires with VISITOR_TTL_SECONDS.
async function visitorKey(request, env) {
  const ip = request.headers.get("cf-connecting-ip") ?? "";
  const day = new Date().toISOString().slice(0, 10);
  const salt = env.HASH_SALT ?? "car.hr";
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${salt}|${day}|${ip}`),
  );
  const hex = [...new Uint8Array(digest)]
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `seen:${hex}`;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          ...corsHeaders(origin),
          "access-control-allow-methods": "GET, POST, OPTIONS",
          "access-control-max-age": "86400",
        },
      });
    }

    if (request.method === "GET" && url.pathname === "/") {
      return json({ total: await readTotal(env), counted: false }, origin);
    }

    if (request.method === "POST" && url.pathname === "/hit") {
      if (!origin || !ALLOWED_ORIGINS.has(origin)) {
        return json({ error: "forbidden origin" }, origin, 403);
      }

      const ua = request.headers.get("user-agent") ?? "";
      if (BOT_UA.test(ua)) {
        return json({ total: await readTotal(env), counted: false }, origin);
      }

      const key = await visitorKey(request, env);
      if (await env.COUNTER.get(key)) {
        return json({ total: await readTotal(env), counted: false }, origin);
      }

      await env.COUNTER.put(key, "1", { expirationTtl: VISITOR_TTL_SECONDS });
      const total = (await readTotal(env)) + 1;
      await env.COUNTER.put(TOTAL_KEY, String(total));
      return json({ total, counted: true }, origin);
    }

    return json({ error: "not found" }, origin, 404);
  },
};
