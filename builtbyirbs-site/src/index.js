// Static files in public/ are served directly. This Worker handles only dynamic routes.
const CONFIG = {
  siteUrl: "https://builtbyirbs.com",
  contactEmail: "irbs@builtbyirbs.com",
  links: {
    strategicFretboardSite: "https://strategicfretboard.com/home",
    strategicFretboardAppStore: "https://apps.apple.com/app/strategic-fretboard/id6748248874",
    strategicFretboardGooglePlay: "", // Add a verified Google Play URL when available.
    strategicOwlSite: "https://thestrategicowl.com",
    strategicOwlSubstack: "https://strategicowl.substack.com/",
    strategicOwlAppStore: "https://apps.apple.com/us/app/the-strategic-owl/id6748349497",
    asterloopAppStore: "https://apps.apple.com/app/asterloop/id6829416890",
    asterloopGooglePlay: "", // Add a verified Google Play URL when available.
    cosmicSerpentAppStore: "https://apps.apple.com/app/cosmic-serpent/id6833856320",
    cosmicSerpentProject: "https://thestrategicowl.com/marketing_cosmicserpent",
    support: "https://buy.stripe.com/4gM8wP8x5cJB6smcMpdwc04",
  },
};


const escapeHtml = (value) => String(value)
  .replaceAll("&", "&amp;")
  .replaceAll('"', "&quot;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;");

const button = (href, label, kind = "secondary") => href
  ? `<a class="button ${kind}" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${label === "App Store" ? '<svg class="store-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.29-.07 2.2.71 2.96.77 1.13-.23 2.22-.89 3.42-.8 1.44.12 2.52.68 3.24 1.7-2.97 1.78-2.26 5.69.46 6.78-.54 1.41-1.25 2.81-2.08 4.52zM12.03 7.25c-.15-2.1 1.56-3.83 3.52-4 .27 2.43-2.2 4.25-3.52 4z"/></svg>' : ""}${label}<span aria-hidden="true">↗</span></a>`
  : "";


const decodeXml = value => value
  .replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/, "$1")
  .replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, entity) => {
    const named = { amp: "&", lt: "<", gt: ">", quot: '\"', apos: "'" };
    if (entity[0] !== "#") return named[entity.toLowerCase()];
    const code = entity[1].toLowerCase() === "x"
      ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)
      ? String.fromCodePoint(code) : "";
  });

const rssValue = (item, tag) => {
  const match = item.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return match ? decodeXml(match[1].trim()) : "";
};

async function latestArticles() {
  try {
    const response = await fetch(`${CONFIG.links.strategicOwlSubstack}feed`, {
      signal: AbortSignal.timeout(3000),
      cf: { cacheTtl: 900, cacheEverything: true },
      headers: { Accept: "application/rss+xml, application/xml, text/xml" },
    });
    if (!response.ok) throw new Error("Substack feed unavailable");
    const xml = await response.text();
    const cards = [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)]
      .slice(0, 3)
      .map(([, item]) => {
        const title = rssValue(item, "title");
        const rawLink = rssValue(item, "link");
        const date = rssValue(item, "pubDate");
        const media = item.match(/<media:content\b[^>]*\burl=["']([^"']+)["'][^>]*>/i);
        const enclosure = item.match(/<enclosure\b[^>]*\burl=["']([^"']+)["'][^>]*>/i);
        const bodyImage = (rssValue(item, "content:encoded") || rssValue(item, "description"))
          .match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i);
        const rawImage = decodeXml((media || enclosure || bodyImage || [])[1] || "");
        let thumbnail = `<span class="latest-thumb latest-thumb-fallback" aria-hidden="true">SO</span>`;
        try {
          const imageUrl = new URL(rawImage);
          if (imageUrl.protocol === "https:" && (imageUrl.hostname === "substackcdn.com" || imageUrl.hostname.endsWith(".substackcdn.com"))) {
            thumbnail = `<img class="latest-thumb" src="${escapeHtml(imageUrl.href)}" alt="" loading="lazy" decoding="async">`;
          }
        } catch { /* Use the branded thumbnail for posts without a feed image. */ }
        let link;
        try {
          link = new URL(rawLink);
          if (link.protocol !== "https:" || link.hostname !== "strategicowl.substack.com" || !link.pathname.startsWith("/p/")) return "";
        } catch { return ""; }
        if (!title) return "";
        const timestamp = Date.parse(date);
        const published = Number.isNaN(timestamp) ? "" : `<time datetime="${new Date(timestamp).toISOString().slice(0, 10)}">${new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(timestamp)}</time>`;
        return `<a class="latest-post" href="${escapeHtml(link.href)}" target="_blank" rel="noopener noreferrer">${thumbnail}${published}<strong>${escapeHtml(title)}</strong><span>Read article ↗</span></a>`;
      }).filter(Boolean);
    if (cards.length) return `<div class="latest-posts">${cards.join("")}</div>`;
  } catch { /* Keep the page useful if Substack is slow or offline. */ }
  return `<p class="latest-fallback">See the newest articles on <a href="${escapeHtml(CONFIG.links.strategicOwlSubstack)}">The Strategic Owl</a>.</p>`;
}

const securityHeaders = {
  "Content-Type": "text/html; charset=UTF-8",
  "Cache-Control": "public, max-age=300, s-maxage=3600",
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: https://substackcdn.com https://*.substackcdn.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

const referralHeaders = { ...securityHeaders, "Cache-Control": "no-store" };
const providerToken = "127962732";

async function supabaseRequest(env, table, query = "", body) {
  if (!env.SUPABASE_SECRET_KEY || !env.SUPABASE_URL) throw new Error("Supabase is not configured");
  const response = await fetch(`${env.SUPABASE_URL}/rest/v1/${table}${query}`, {
    method: body ? "POST" : "GET",
    headers: {
      apikey: env.SUPABASE_SECRET_KEY,
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json", Prefer: "return=minimal" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) throw new Error(`Supabase ${table}: ${response.status}`);
  return body ? null : response.json();
}

function appStoreCampaignUrl(app, campaignToken) {
  const url = new URL(app.app_store_url);
  url.searchParams.set("pt", providerToken);
  url.searchParams.set("ct", campaignToken);
  url.searchParams.set("mt", "8");
  return url.href;
}

async function referralResponse(request, env, context, url) {
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts[0] !== "ref" || parts.length < 2 || parts.length > 4) return null;
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
  const code = parts[1].toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]{0,29}$/.test(code)) return new Response("Not found", { status: 404 });
  const partners = await supabaseRequest(env, "referral_partners", `?code=eq.${encodeURIComponent(code)}&status=eq.active&select=id,name,code,apple_campaign_token&limit=1`);
  const partner = partners[0];
  if (!partner) return new Response("Not found", { status: 404 });
  const apps = await supabaseRequest(env, "referral_apps", "?active=eq.true&select=id,name,apple_app_id,app_store_url&order=name.asc");
  if (parts.length === 4 && parts[2] === "go") {
    const app = apps.find(item => item.apple_app_id === parts[3]);
    if (!app) return new Response("Not found", { status: 404 });
    if (request.method === "GET") context.waitUntil(supabaseRequest(env, "referral_events", "", { partner_id: partner.id, app_id: app.id, event_type: "app_store_click" }).catch(error => console.error(error)));
    return new Response(null, { status: 302, headers: { Location: appStoreCampaignUrl(app, partner.apple_campaign_token), "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  }
  if (parts.length !== 2) return new Response("Not found", { status: 404 });
  if (request.method === "GET") context.waitUntil(supabaseRequest(env, "referral_events", "", { partner_id: partner.id, event_type: "page_visit" }).catch(error => console.error(error)));
  const cards = apps.map(app => `<li><strong>${escapeHtml(app.name)}</strong><a class="button primary" href="/ref/${encodeURIComponent(code)}/go/${app.apple_app_id}">View on the App Store<span aria-hidden="true">↗</span></a></li>`).join("");
  const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(partner.name)}'s apps | BuiltByIrbs</title><style>body{font-family:system-ui,sans-serif;margin:0;background:#f6f2eb;color:#10283f}main{max-width:720px;margin:8vh auto;padding:24px}h1{font-size:clamp(2rem,6vw,3.5rem)}ul{list-style:none;padding:0}li{background:white;border-radius:18px;padding:24px;margin:16px 0;display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap}.button{display:inline-block;background:#163c5d;color:white;padding:12px 16px;border-radius:10px;text-decoration:none}footer{margin-top:40px;color:#566675}</style></head><body><main><a href="/">BuiltByIrbs</a><h1>Apps shared by ${escapeHtml(partner.name)}</h1><p>Explore independent apps from BuiltByIrbs. Purchases take place in Apple's App Store.</p><ul>${cards}</ul><footer>This link tracks aggregate visits and App Store taps. The App Store price is the same as the regular listing.</footer></main></body></html>`;
  return new Response(request.method === "HEAD" ? null : page, { headers: referralHeaders });
}


const DASHBOARD_OWNER_USER_ID = "5f96faeb-ec9e-4069-9b91-cbc65e422f73";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_CYM_aXzslre6SE8P-tTYBw_sw_-gQ1h";

async function referralDashboardResponse(request, env, url) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Vary": "Authorization",
    "X-Content-Type-Options": "nosniff",
  };
  const jsonError = (status, message) => new Response(JSON.stringify({ error: message }), { status, headers });
  if (request.method !== "GET") return jsonError(405, "Method not allowed");
  const authorization = request.headers.get("Authorization") || "";
  if (!/^Bearer \S+$/.test(authorization)) return jsonError(401, "Sign in required");
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return jsonError(503, "Dashboard unavailable");

  try {
    const userResponse = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: authorization },
    });
    if (!userResponse.ok) return jsonError(401, "Session expired");
    const user = await userResponse.json();
    if (user.id !== DASHBOARD_OWNER_USER_ID) return jsonError(403, "Access denied");

    const requestedDays = Number(url.searchParams.get("days") || "30");
    const days = [7, 30, 90].includes(requestedDays) ? requestedDays : 30;
    const aggregateResponse = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/referral_dashboard`, {
      method: "POST",
      headers: {
        apikey: env.SUPABASE_SECRET_KEY,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ p_days: days }),
    });
    if (!aggregateResponse.ok) {
      console.error("referral_dashboard RPC", aggregateResponse.status);
      return jsonError(503, "Dashboard unavailable");
    }
    return new Response(await aggregateResponse.text(), { status: 200, headers });
  } catch (error) {
    console.error("referral dashboard", error);
    return jsonError(503, "Dashboard unavailable");
  }
}

export default {
  async fetch(request, env, context) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/ref/")) {
      try { return await referralResponse(request, env, context, url); }
      catch (error) { console.error(error); return new Response("Referral page temporarily unavailable", { status: 503, headers: { "Cache-Control": "no-store" } }); }
    }
    if (url.pathname === "/api/referrals/dashboard") return referralDashboardResponse(request, env, url);
    if (url.pathname === "/api/articles") {
      if (request.method !== "GET") return new Response("Method not allowed", { status: 405, headers: { Allow: "GET" } });
      return new Response(await latestArticles(), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300, s-maxage=900", "X-Content-Type-Options": "nosniff" } });
    }
    return new Response("Not found", { status: 404 });
  },
};
