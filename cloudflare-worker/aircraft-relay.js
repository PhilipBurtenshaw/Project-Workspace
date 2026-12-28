/**
 * Ireland Atlas: aircraft relay (Cloudflare Worker, free plan).
 *
 * The free ADS-B flight feeds refuse requests made straight from a web page (CORS), so this
 * tiny relay fetches the aircraft around Ireland on the Atlas's behalf and hands them back.
 *
 * Locked down on purpose:
 *  - it only ever calls the fixed feeds below, for the fixed Ireland area (it is not an open proxy);
 *  - only the origins in ALLOWED_ORIGINS may read the answer;
 *  - each answer is cached for 10 seconds, so many visitors at once cause one upstream request.
 *
 * Deploy: Cloudflare dashboard > Workers & Pages > Create > Worker > paste this file > Deploy.
 */
const ALLOWED_ORIGINS = [
  "https://philipburtenshaw.com",
  "https://www.philipburtenshaw.com",
  "https://philipburtenshaw.github.io",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
];

// Centre of Ireland, 250 nautical miles: covers the island and its approaches
const FEEDS = [
  { name: "adsb.fi", url: "https://opendata.adsb.fi/api/v3/lat/53.5/lon/-7.7/dist/250" },
  { name: "adsb.lol", url: "https://api.adsb.lol/v2/point/53.5/-7.7/250" },
  { name: "airplanes.live", url: "https://api.airplanes.live/v2/point/53.5/-7.7/250" },
];
const CACHE_SECONDS = 10;

function corsHeaders(origin) {
  const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Vary": "Origin",
  };
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders(origin) });
    if (request.method !== "GET") return new Response("Method not allowed", { status: 405 });

    // Serve from Cloudflare's cache when a fresh copy exists
    const cache = caches.default;
    const cacheKey = new Request(new URL("/aircraft", request.url).toString());
    let cached = await cache.match(cacheKey);
    if (cached) {
      const r = new Response(cached.body, cached);
      for (const [k, v] of Object.entries(corsHeaders(origin))) r.headers.set(k, v);
      return r;
    }

    for (const feed of FEEDS) {
      try {
        const res = await fetch(feed.url, {
          headers: { "User-Agent": "ireland-atlas-aircraft-relay/1.0 (personal, non-commercial)", "Accept": "application/json" },
          cf: { cacheTtl: CACHE_SECONDS },
        });
        if (!res.ok) continue;
        const data = await res.json();
        const ac = data.ac || data.aircraft || [];
        const body = JSON.stringify({ source: feed.name, now: Date.now(), ac });
        const out = new Response(body, {
          headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${CACHE_SECONDS}`, ...corsHeaders(origin) },
        });
        ctx.waitUntil(cache.put(cacheKey, out.clone()));
        return out;
      } catch (e) {
        // try the next feed
      }
    }
    return new Response(JSON.stringify({ error: "All flight feeds are unavailable right now" }), {
      status: 503,
      headers: { "Content-Type": "application/json", ...corsHeaders(origin) },
    });
  },
};
