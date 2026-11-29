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

const referralHeaders = { ...securityHeaders, "Cache-Control": "no-store", "Content-Security-Policy": securityHeaders["Content-Security-Policy"].replace("img-src data:", "img-src 'self' data:") };
const providerToken = "127962732";
const referralAppDetails = {
  "6829416890": { image: "/assets/asterloop.jpg", description: "Guide an orb through space, collect energy, dodge hazards, and chase a new high score." },
  "6833856320": { image: "/assets/cosmic-serpent.jpg", description: "A colorful cosmic take on snake. Keep growing, plan your turns, and beat your best run." },
  "6748248874": { image: "/assets/strategic-fretboard.jpg", description: "Explore notes, scales, chords, and tunings across a guitar or bass fretboard." },
};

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
  const isMom = code === "mom";
  const cards = apps.map(app => {
    const detail = referralAppDetails[app.apple_app_id];
    const artwork = detail ? `<img src="${detail.image}" alt="${escapeHtml(app.name)} app artwork" width="112" height="112" loading="lazy">` : `<span class="app-fallback" aria-hidden="true">${escapeHtml(app.name.slice(0, 1))}</span>`;
    return `<li class="app-card"><div class="app-art">${artwork}</div><div class="app-copy"><h2>${escapeHtml(app.name)}</h2>${detail ? `<p>${escapeHtml(detail.description)}</p>` : ""}<a class="app-link" href="/ref/${encodeURIComponent(code)}/go/${encodeURIComponent(app.apple_app_id)}" aria-label="View ${escapeHtml(app.name)} on the App Store">View on the App Store <span aria-hidden="true">↗</span></a></div></li>`;
  }).join("");
  const title = isMom ? "A note from Taylor’s mom" : `Apps shared by ${partner.name}`;
  const introduction = isMom
    ? "Taylor built these apps himself, and I’m proud to share them with you. Take a look, find one you might enjoy, and thanks for supporting his work."
    : `Explore the apps ${partner.name} shared with you. Each one is made independently by BuiltByIrbs.`;
  const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>${escapeHtml(title)} | BuiltByIrbs</title><meta name="description" content="Independent apps shared by ${escapeHtml(partner.name)}."><style>
    :root{color-scheme:dark;font-family:ui-sans-serif,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}*{box-sizing:border-box}body{margin:0;background:radial-gradient(circle at 83% 0%,#163f52 0%,transparent 31rem),#071520;color:#edf7f8;line-height:1.55}a{color:inherit}header,main,footer{width:min(100% - 2.5rem,960px);margin-inline:auto}header{padding:28px 0 18px;display:flex;align-items:center;justify-content:space-between;gap:1rem}.brand{text-decoration:none;font-weight:800;letter-spacing:-.04em;font-size:1.35rem}.brand span{color:#40d5c4}.back{font-size:.88rem;color:#afc5cd;text-decoration:none}.back:hover,.back:focus-visible{text-decoration:underline}main{padding:34px 0 54px}.eyebrow{margin:0 0 14px;color:#55dacb;font-size:.76rem;font-weight:800;letter-spacing:.19em;text-transform:uppercase}h1{font-size:clamp(2.6rem,8vw,5.5rem);letter-spacing:-.06em;line-height:1.02;margin:0;max-width:780px}.intro{max-width:680px;color:#c4d7dc;font-size:clamp(1.05rem,2vw,1.25rem);margin:24px 0 10px}.explain{color:#91aeb6;margin:0 0 36px;font-size:.92rem}.apps-label{border-top:1px solid #31505c;padding-top:18px;color:#8eafb8;font-size:.75rem;font-weight:800;letter-spacing:.16em;text-transform:uppercase}ul{list-style:none;padding:0;margin:15px 0 0;display:grid;gap:16px}.app-card{display:flex;gap:24px;align-items:center;padding:22px;background:linear-gradient(115deg,#142b38,#10212d);border:1px solid #34505c;border-radius:22px;box-shadow:0 16px 42px #0003}.app-art{width:112px;height:112px;flex:0 0 112px;overflow:hidden;border-radius:24px;background:#0a1b28;box-shadow:0 10px 24px #0005}.app-art img{width:100%;height:100%;display:block;object-fit:cover}.app-fallback{display:grid;place-items:center;width:100%;height:100%;font-size:3rem;font-weight:800;color:#55dacb}.app-copy{flex:1}h2{font-size:1.4rem;line-height:1.15;letter-spacing:-.025em;margin:0 0 7px}.app-copy p{color:#afc5cd;margin:0 0 14px}.app-link{display:inline-flex;align-items:center;gap:.55rem;text-decoration:none;background:#59dbca;color:#08212b;font-weight:800;padding:10px 15px;border-radius:11px}.app-link:hover,.app-link:focus-visible{background:#a5f3e8}.app-link span{font-size:1.1em}footer{border-top:1px solid #31505c;padding:22px 0 38px;color:#8eafb8;font-size:.84rem}footer p{margin:0 0 8px}footer a{text-underline-offset:3px}@media(max-width:620px){header{padding-top:21px}main{padding-top:26px}.app-card{align-items:flex-start;gap:16px;padding:16px}.app-art{width:76px;height:76px;flex-basis:76px;border-radius:17px}.app-copy p{font-size:.9rem}.app-link{font-size:.85rem;padding:9px 11px}}
  </style></head><body><header><a class="brand" href="/">builtbyirbs<span>.</span></a><a class="back" href="/">Explore all the work ↗</a></header><main><p class="eyebrow">A personal recommendation</p><h1>${escapeHtml(title)}</h1><p class="intro">${escapeHtml(introduction)}</p><p class="explain">Choose an app to see its details and price in Apple’s App Store.</p><div class="apps-label">Explore the apps</div><ul>${cards}</ul></main><footer><p>App Store prices are the same as on the regular listing; this link does not apply a discount.</p><p>We count visits to this page and taps to the App Store in aggregate. An App Store tap does not confirm a purchase. <a href="/">BuiltByIrbs</a></p></footer></body></html>`;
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
