// System for All - Food prices: read a price photo or screenshot with a free AI (27 Dec 2026, Giulio:
// "use an AI that is free"). The page sends one shrunk JPEG; we send back every product on it as JSON.
// AI: Google Gemini's free tier (secret GEMINI_API_KEY, model GEMINI_MODEL, default gemini-3.5-flash like Erika, with her backups).
// If a secret ANTHROPIC_API_KEY is set instead, Claude is used. Keys live only in this project's secrets.
// Children's accounts never come here (the page uses the phone's own reader for them), and are refused.
// At most DAILY_LIMIT photos a day for the whole world (public.ai_take), inside the free allowance.
const DAILY_LIMIT = Number(Deno.env.get("AI_DAILY_LIMIT") || 200);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const ITEMS = ["en:milks", "en:breads", "en:eggs", "en:butters", "en:cheeses", "en:yogurts", "en:pastas", "en:rices", "en:coffees",
  "en:sugars", "en:flours", "en:olive-oils", "en:bananas", "en:apples", "en:potatoes", "en:tomatoes", "en:onions", "en:carrots",
  "en:hams", "en:sausages", "en:creams", "en:oat-flakes", "en:breakfast-cereals", "en:teas", "en:orange-juices", "en:waters",
  "en:sunflower-oils", "en:salts", "en:honeys", "en:jams", "en:chocolates", "en:biscuits", "en:canned-tunas", "en:salmons",
  "en:chickens", "en:lentils", "en:chickpeas", "en:tomato-sauces", "en:cucumbers", "en:lemons", "en:oranges", "en:grapes",
  "en:strawberries", "en:garlic", "en:sweet-peppers",
  "en:frozen-foods", "en:frozen-vegetables", "en:frozen-fruits", "en:fish-fingers", "en:frozen-pizzas", "en:ice-creams", "en:french-fries"];

const PROMPT = `You read food prices from ONE photo or screenshot (a shelf label, a supermarket website, an app, a leaflet).
Return ONLY JSON, no other text:
{"shop": string|null, "products": [ {
  "name": string,            // product name as written, with brand, e.g. "Rigatoni No.50 Rummo"
  "size": string|null,       // as written, e.g. "500g", "1,5 l", "5 dl"
  "qty": number|null,        // the size in grams (solids) or millilitres (liquids)
  "qty_unit": "g"|"ml"|null,
  "price": number|null,      // the NORMAL price for one piece (or per kg if sold by weight)
  "unit_price": number|null, // the NORMAL compare price per kg / litre / piece
  "per": "kg"|"l"|"piece"|null,
  "offer_text": string|null, // the offer exactly as written, e.g. "2 f\u00f6r 48 kr", "Lidl Plus -38%", with its end date if shown ("-> 27.12")
  "offer_price": number|null,      // what ONE piece costs with the offer ("2 f\u00f6r 48 kr" -> 24)
  "offer_unit_price": number|null, // the offer's compare price per kg / litre / piece
  "item": string|null        // ONE of these categories if it clearly is one, else null: ${ITEMS.join(", ")}
} ] }
Rules: one entry per product you can see with a readable price; skip cut-off products. A crossed-out price is the normal price.
"shop" = the shop or chain name if written (e.g. "ICA Kvantum Lerum", "Lidl"). Decimal commas become dots. Never guess a number you cannot read.
Pasta shapes (rigatoni, fusilli, penne, riccioli...) are en:pastas; rice kinds (jasmin, basmati, carnaroli...) are en:rices; potatoes en:potatoes.
Frozen products: vegetables en:frozen-vegetables, berries/fruit en:frozen-fruits, fish fingers en:fish-fingers, pizza en:frozen-pizzas, ice cream en:ice-creams, fries en:french-fries, any other frozen product en:frozen-foods.`;

async function askGemini(key: string, parts: unknown[]): Promise<string> {
  // Erika's models (src/sfa_ai.py). Google's free tier sometimes hangs for a minute, so two models are asked AT ONCE
  // and the first good answer wins; if both fail, the other two. Each try has 35 s. No "thinking": reading prices needs none.
  const first = Deno.env.get("GEMINI_MODEL") || "gemini-flash-latest";
  const pairs = [[first, "gemini-3.5-flash-lite"], ["gemini-3.5-flash", "gemini-flash-lite-latest"]];   // 2.5-flash is gone (404)
  const started = Date.now();
  const one = async (model: string): Promise<string> => {
    for (const thinking of model.includes("lite") ? [false] : [true, false]) {   // lite refuses the thinking setting
      const config: Record<string, unknown> = { temperature: 0, responseMimeType: "application/json" };
      if (thinking) config.thinkingConfig = { thinkingBudget: 0 };
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 35_000);
      try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
          method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" }, signal: ctl.signal,
          body: JSON.stringify({ contents: [{ parts }], generationConfig: config }),
        });
        console.log(`gemini ${model} thinking-off=${thinking} -> ${r.status} in ${Date.now() - started} ms`);
        if (r.status === 400 && thinking) { await r.body?.cancel(); continue; }
        if (!r.ok) { await r.body?.cancel(); throw new Error(`${model}: ${r.status}`); }
        const out = await r.json();
        const text = ((out.candidates || [])[0]?.content?.parts || []).map((p: { text?: string }) => p.text || "").join("");
        if (!/\{/.test(text)) throw new Error(`${model}: empty answer`);
        return text;
      } catch (e) { if (ctl.signal.aborted) console.log(`gemini ${model} gave no answer in 35 s`); throw e; }
      finally { clearTimeout(timer); }
    }
    throw new Error(`${model}: refused`);
  };
  let last = "";
  for (const [k, pair] of pairs.entries()) {
    if (k) await new Promise((ok) => setTimeout(ok, 1500));   // "busy" (503) often clears after a moment
    try { return await Promise.any(pair.map(one)); }
    catch (e) { last = String((e as AggregateError).errors?.map(String).join("; ") || e).slice(0, 200); }
  }
  throw new Error("gemini: no model answered (" + last + ")");
}

async function askClaude(key: string, content: unknown[]): Promise<string> {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: Deno.env.get("CLAUDE_MODEL") || "claude-sonnet-5-5", max_tokens: 3000,
      messages: [{ role: "user", content }] }),
  });
  if (!r.ok) throw new Error("claude " + r.status + " " + (await r.text()).slice(0, 200));
  const out = await r.json();
  return (out.content || []).map((c: { text?: string }) => c.text || "").join("");
}


// ---- A shop's web page (27 Dec, Giulio: "type the web page, select the store and the system updates").
// We fetch the page ourselves, as an honest app with its own name, only when the shop's robots.txt allows it,
// never past a block (401/403/429 = the shop said no), then the AI reads the page's text (faster than a picture).
const UA = "SystemForAll-FoodPrices/1.0 (+https://h742kp5r6g-collab.github.io/system-for-all-releases/food/)";
const BOT = "systemforall-foodprices";
const PAGE_PROMPT = PROMPT.replace("You read food prices from ONE photo or screenshot (a shelf label, a supermarket website, an app, a leaflet).",
  "You read food prices from the TEXT of ONE supermarket web page: its visible text, then its own product data (JSON).")
  .replace("skip cut-off products", "skip products without a price; at most 60 products");

class PageError extends Error {}

// robots.txt: the group for our name, else for "*"; the longest matching rule wins, Allow on a tie (like Google)
export function robotsAllows(txt: string, path: string, bot = BOT): boolean {
  const groups: { agents: string[]; rules: [boolean, string][] }[] = [];
  let cur: { agents: string[]; rules: [boolean, string][] } | null = null, lastWasAgent = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].toLowerCase(), val = m[2].trim();
    if (key === "user-agent") {
      if (!cur || !lastWasAgent) { cur = { agents: [], rules: [] }; groups.push(cur); }
      cur.agents.push(val.toLowerCase()); lastWasAgent = true; continue;
    }
    lastWasAgent = false;
    if (!cur) continue;
    if (key === "allow" || key === "disallow") { if (val || key === "allow") cur.rules.push([key === "allow", val]); }
  }
  const mine = groups.filter((g) => g.agents.some((a) => a !== "*" && bot.startsWith(a)));
  const use = mine.length ? mine : groups.filter((g) => g.agents.includes("*"));
  let best = -1, ok = true;
  for (const g of use) for (const [allow, pat] of g.rules) {
    if (!pat) continue;
    const re = new RegExp("^" + pat.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*"));
    if (re.test(path) && (pat.length > best || (pat.length === best && allow))) { best = pat.length; ok = allow; }
  }
  return ok;
}

function safeUrl(raw: string): URL {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { throw new PageError("bad_link"); }
  const h = u.hostname.toLowerCase();
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.port || !h.includes(".") ||
      /^[\d.]+$/.test(h) || h.includes(":") || /(^|\.)(localhost|local|internal|lan|home|arpa)$/.test(h) || h.endsWith("supabase.co"))
    throw new PageError("bad_link");
  u.protocol = "https:";
  return u;
}

async function get(u: URL, ms: number): Promise<Response> {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(u, { headers: { "User-Agent": UA, "Accept": "text/html,application/json;q=0.9,*/*;q=0.5", "Accept-Language": "sv,en;q=0.8" }, redirect: "manual", signal: ctl.signal }); }
  catch { throw new PageError("unreachable"); }
  finally { clearTimeout(t); }
}

const robotsCache = new Map<string, string>();
async function allowed(u: URL): Promise<boolean> {
  let txt = robotsCache.get(u.host);
  if (txt === undefined) {
    const r = await get(new URL("/robots.txt", u), 8000);
    if (r.status >= 500) { await r.body?.cancel(); throw new PageError("unreachable"); }   // the shop is not answering: don't guess
    txt = r.ok ? (await r.text()).slice(0, 500_000) : "";                                   // no robots.txt (404): allowed
    if (r.status === 401 || r.status === 403) txt = "User-agent: *\nDisallow: /";           // robots.txt itself refused: treat as no
    robotsCache.set(u.host, txt);
  }
  return robotsAllows(txt, u.pathname + u.search);
}

// fetch one page: robots.txt first, each redirect checked again, at most 3 MB
async function fetchPage(u: URL): Promise<{ body: string; type: string; url: URL }> {
  for (let hop = 0; hop < 4; hop++) {
    if (!(await allowed(u))) throw new PageError("robots");
    const r = await get(u, 15_000);
    if (r.status >= 300 && r.status < 400 && r.headers.get("location")) { await r.body?.cancel(); u = safeUrl(new URL(r.headers.get("location")!, u).href); continue; }
    if ([401, 403, 429].includes(r.status)) { await r.body?.cancel(); throw new PageError("blocked"); }
    if (!r.ok) { await r.body?.cancel(); throw new PageError("unreachable"); }
    const reader = r.body!.getReader(); const chunks: Uint8Array[] = []; let size = 0;
    while (true) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > 3_000_000) { await reader.cancel(); break; } chunks.push(value); }
    const all = new Uint8Array(size > 3_000_000 ? chunks.reduce((n, c) => n + c.length, 0) : size); let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
    return { body: new TextDecoder().decode(all), type: r.headers.get("content-type") || "", url: u };
  }
  throw new PageError("unreachable");
}

const decode = (t: string) => t.replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));

// the page as text for the AI: title, the shop's own product data (JSON-LD and data scripts with prices), the visible text
export function pageText(html: string, type: string): string {
  if (/json/.test(type) || /^\s*[\[{]/.test(html)) return html.slice(0, 60_000);
  const title = decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "").trim();
  const data: string[] = [];
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = m[1], body = m[2].trim();
    if (/ld\+json/i.test(attrs) || (/(application\/json|__NEXT_DATA__|__NUXT|__INITIAL_STATE__)/i.test(attrs + body.slice(0, 200)) && /price/i.test(body))) data.push(body.slice(0, 25_000));
  }
  const visible = decode(html.replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr|td|span|a)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")).replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
  return ("TITLE: " + title + "\n\nVISIBLE TEXT:\n" + visible.slice(0, 30_000) + "\n\nPAGE DATA:\n" + data.join("\n").slice(0, 30_000)).slice(0, 60_000);
}
const hasPrices = (t: string) => /\d+[.,]\d{2}\b|"price"\s*:\s*"?\d/i.test(t);

// Lidl's search page fills its products in the browser; its own search data (same address, under /q/api/) is used instead,
// again only if robots.txt allows it
function lidlData(u: URL): URL | null {
  if (!/(^|\.)lidl\.[a-z.]+$/.test(u.hostname) || !u.pathname.startsWith("/q/search")) return null;
  const q = u.searchParams.get("q"); if (!q) return null;
  const cc = (u.hostname.split(".").pop() || "se").toUpperCase(), lang = cc === "SE" ? "sv" : cc === "GB" || cc === "IE" ? "en" : cc.toLowerCase();
  return new URL(`/q/api/search?q=${encodeURIComponent(q)}&assortment=${cc}&locale=${lang}_${cc}&version=v2.0.0&fetchsize=48`, u);
}

// Hemköp and Willys (Axfood) also fill their category pages in the browser; their own category data
// (/sortiment/x/y -> /c/x/y) is used instead, again only if robots.txt allows it
function axfoodData(u: URL): URL | null {
  if (!/(^|\.)(hemkop|willys)\.se$/.test(u.hostname) || !u.pathname.startsWith("/sortiment/")) return null;
  return new URL("/c/" + u.pathname.slice("/sortiment/".length).replace(/\/+$/, "") + "?page=0&size=60", u);
}

async function readPage(raw: string): Promise<{ text: string; host: string }> {
  const u = safeUrl(raw);
  const page = await fetchPage(u);
  let text = pageText(page.body, page.type);
  if (!hasPrices(text)) {
    const alt = lidlData(page.url) || axfoodData(page.url);
    if (alt) { try { const d = await fetchPage(alt); const t2 = pageText(d.body, d.type); if (hasPrices(t2)) text = "TITLE: Lidl " + (u.searchParams.get("q") || "") + "\n\nPAGE DATA:\n" + t2; } catch (e) { if (e instanceof PageError && e.message !== "unreachable") throw e; } }
  }
  if (!hasPrices(text)) throw new PageError("no_prices");
  return { text, host: page.url.hostname.replace(/^www\./, "") };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "post only" }, 405);
  const gemini = Deno.env.get("GEMINI_API_KEY"), claude = Deno.env.get("ANTHROPIC_API_KEY");
  if (!gemini && !claude) return json({ error: "no_key" }, 503);
  let body: { image?: string; media_type?: string; child?: boolean; url?: string; page_text?: string };
  try { body = await req.json(); } catch { return json({ error: "bad json" }, 400); }
  // Children's accounts: no online AI here (Gemini never; Claude only when a parent allows it - not built yet)
  if (body.child) return json({ error: "not for children" }, 403);
  const link = typeof body.url === "string" ? body.url.slice(0, 2000) : "";
  const image = String(body.image || "");
  const media = ["image/jpeg", "image/png", "image/webp"].includes(String(body.media_type)) ? String(body.media_type) : "image/jpeg";
  // the text of a page the person has open in their own browser (sent by the "read this page" bookmark): nothing to fetch
  const pageTextIn = typeof body.page_text === "string" ? body.page_text.slice(0, 110_000) : "";
  if (pageTextIn && !link) return json({ error: "bad_link" }, 400);
  if (pageTextIn && !hasPrices(pageTextIn)) return json({ error: "no_prices" }, 422);
  if (!link && (!/^[A-Za-z0-9+/=]+$/.test(image) || image.length < 1000 || image.length > 2_800_000)) return json({ error: "bad image" }, 400);
  if (link) { try { safeUrl(link); } catch { return json({ error: "bad_link" }, 400); } }

  const url = Deno.env.get("SUPABASE_URL"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  try {
    const t = await fetch(`${url}/rest/v1/rpc/ai_take`, {
      method: "POST", headers: { apikey: service!, Authorization: `Bearer ${service}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_limit: DAILY_LIMIT }),
    });
    if (!t.ok || (await t.json()) !== true) return json({ error: "limit" }, 429);
  } catch { return json({ error: "limit check failed" }, 503); }

  let gParts: unknown[] = [], cContent: unknown[] = [], host: string | null = null, pageBody = "";
  if (link) {
    let page: { text: string; host: string };
    try { page = pageTextIn ? { text: pageTextIn, host: safeUrl(link).hostname.replace(/^www\./, "") } : await readPage(link); }
    catch (e) { const why = e instanceof PageError ? e.message : "unreachable"; console.log(`page ${why}: ${link.slice(0, 120)}`); return json({ error: why }, 422); }
    host = page.host; pageBody = page.text;
    console.log(`page ${host}: ${page.text.length} chars`);
    gParts = [{ text: PAGE_PROMPT + "\n\nWEB PAGE (" + host + "):\n" + page.text }];
    cContent = [{ type: "text", text: PAGE_PROMPT + "\n\nWEB PAGE (" + host + "):\n" + page.text }];
  } else {
    gParts = [{ inline_data: { mime_type: media, data: image } }, { text: PROMPT }];
    cContent = [{ type: "image", source: { type: "base64", media_type: media, data: image } }, { type: "text", text: PROMPT }];
  }
  const num = (v: unknown) => { const n = typeof v === "string" ? parseFloat(v.replace(",", ".")) : v;
    return typeof n === "number" && isFinite(n) && n > 0 && n < 100000 ? Math.round(n * 100) / 100 : null; };
  const parse = (text: string) => {
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) throw new Error("no json");
    const data = JSON.parse(m[0]);
    const products = (Array.isArray(data.products) ? data.products : []).slice(0, 80).map((p: Record<string, unknown>) => ({
      name: String(p.name || "").slice(0, 120), size: p.size ? String(p.size).slice(0, 40) : null,
      qty: num(p.qty), qty_unit: p.qty_unit === "g" || p.qty_unit === "ml" ? p.qty_unit : null,
      price: num(p.price), unit_price: num(p.unit_price), per: ["kg", "l", "piece"].includes(String(p.per)) ? p.per : null,
      offer_text: p.offer_text ? String(p.offer_text).slice(0, 60) : null, offer_price: num(p.offer_price),
      offer_unit_price: num(p.offer_unit_price), item: ITEMS.includes(String(p.item)) ? p.item : null,
    })).filter((p: { name: string; price: number | null; offer_price: number | null }) => p.name && (p.price || p.offer_price));
    return { shop: data.shop ? String(data.shop).slice(0, 120) : null, products };
  };
  const by = !gemini ? "claude" : "gemini";
  const ask = (g: unknown[], c: unknown[]) => !gemini ? askClaude(claude!, c) : askGemini(gemini, g);

  // a long page (a whole category, 400+ products): in parts of about 40 products, all asked at the same time
  if (pageBody && pageBody.length > 12_000) {
    const lines = pageBody.split("\n"), head = lines[0] + "\n", parts: string[] = []; let cur = "";
    for (const line of lines) { cur += line + "\n"; if (cur.length >= 9_000 && /\d+[.,]\d{2}/.test(line)) { parts.push(cur); cur = ""; } }
    if (cur.trim()) parts.push(cur);
    const use = parts.slice(0, 12);
    console.log(`page ${host}: ${use.length} parts`);
    // four parts at a time: the free tier allows only a few questions a minute
    const results: PromiseSettledResult<{ shop: string | null; products: unknown[] }>[] = new Array(use.length);
    let next = 0;
    const worker = async () => {
      while (next < use.length) {
        const i = next++;
        const t = PAGE_PROMPT + "\n\nWEB PAGE (" + host + "), PART " + (i + 1) + " OF " + use.length + ":\n" + (i ? head : "") + use[i];
        try { results[i] = { status: "fulfilled", value: parse(await ask([{ text: t }], [{ type: "text", text: t }])) }; }
        catch (e) { results[i] = { status: "rejected", reason: e }; }
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    const ok = results.filter((r) => r.status === "fulfilled") as PromiseFulfilledResult<{ shop: string | null; products: unknown[] }>[];
    console.log(`page ${host}: ${ok.length} of ${use.length} parts answered, ${ok.reduce((n, r) => n + r.value.products.length, 0)} products`);
    if (!ok.length) return json({ error: "ai", detail: String((results[0] as PromiseRejectedResult).reason).slice(0, 200) }, 502);
    const seen = new Set<string>(), products: unknown[] = [];
    for (const r of ok) for (const p of r.value.products as { name: string; price: number | null; offer_price: number | null }[]) {
      const k = p.name.toLowerCase() + "|" + (p.offer_price || p.price); if (!seen.has(k)) { seen.add(k); products.push(p); }
    }
    return json({ shop: ok.map((r) => r.value.shop).find(Boolean) || null, page: host, products: products.slice(0, 600), parts: use.length, parts_ok: ok.length, by });
  }

  let text = "";
  try { text = await ask(gParts, cContent); }
  catch (e) { console.log("ai error: " + String(e).slice(0, 300)); return json({ error: "ai", detail: String(e).slice(0, 300) }, 502); }
  try { const r = parse(text); return json({ shop: r.shop, page: host, products: r.products, by }); }
  catch { return json({ error: "bad json from ai" }, 502); }
});

