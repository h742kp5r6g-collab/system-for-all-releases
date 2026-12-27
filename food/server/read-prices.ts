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
  "en:strawberries", "en:garlic", "en:sweet-peppers"];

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
Pasta shapes (rigatoni, fusilli, penne, riccioli...) are en:pastas; rice kinds (jasmin, basmati, carnaroli...) are en:rices; potatoes en:potatoes.`;

async function askGemini(key: string, media: string, image: string): Promise<string> {
  // the same models as Erika (src/sfa_ai.py): the newest first, then the backups. No "thinking": reading
  // prices needs none, and it made a photo take 30-80 s. Each try has 40 s; after a timeout we stop.
  const models = [Deno.env.get("GEMINI_MODEL") || "gemini-3.5-flash", "gemini-flash-latest", "gemini-3.5-flash-lite", "gemini-2.5-flash"];
  let last = "";
  const started = Date.now();
  const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
  // Google's free tier is often "busy" (503) for a moment: two rounds over all models, a short pause between tries.
  for (let round = 0; round < 2; round++) {
    for (const model of models) {
      for (const thinking of [true, false]) {        // first with thinking switched off; if the model refuses that (400), without the setting
        if (Date.now() - started > 100_000) throw new Error("gemini: out of time (" + last.slice(0, 80) + ")");
        const config: Record<string, unknown> = { temperature: 0, responseMimeType: "application/json" };
        if (thinking) config.thinkingConfig = { thinkingBudget: 0 };
        const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 40_000);
        let r: Response;
        try {
          r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
            method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" }, signal: ctl.signal,
            body: JSON.stringify({ contents: [{ parts: [{ inline_data: { mime_type: media, data: image } }, { text: PROMPT }] }], generationConfig: config }),
          });
        } catch (e) { clearTimeout(timer); console.log(`gemini ${model} failed after ${Date.now() - started} ms: ${String(e).slice(0, 80)}`); last = `${model}: timeout`; break; }
        clearTimeout(timer);
        console.log(`gemini r${round} ${model} thinking-off=${thinking} -> ${r.status} in ${Date.now() - started} ms`);
        if (r.status === 400) { last = `${model}: 400 ` + (await r.text()).slice(0, 80); if (thinking) continue; break; }   // try without the setting, then the next model
        if (!r.ok) { last = `${model}: ${r.status}`; await r.body?.cancel(); await sleep(1500); break; }                  // busy or unknown: a short pause, then the next model
        const out = await r.json();
        const text = ((out.candidates || [])[0]?.content?.parts || []).map((p: { text?: string }) => p.text || "").join("");
        if (text) return text;
        last = `${model}: empty answer`; break;
      }
    }
    await sleep(3000);
  }
  throw new Error("gemini: no model answered (" + last.slice(0, 120) + ")");
}

async function askClaude(key: string, media: string, image: string): Promise<string> {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: Deno.env.get("CLAUDE_MODEL") || "claude-sonnet-5-5", max_tokens: 3000,
      messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: media, data: image } }, { type: "text", text: PROMPT }] }] }),
  });
  if (!r.ok) throw new Error("claude " + r.status + " " + (await r.text()).slice(0, 200));
  const out = await r.json();
  return (out.content || []).map((c: { text?: string }) => c.text || "").join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "post only" }, 405);
  const gemini = Deno.env.get("GEMINI_API_KEY"), claude = Deno.env.get("ANTHROPIC_API_KEY");
  if (!gemini && !claude) return json({ error: "no_key" }, 503);
  let body: { image?: string; media_type?: string; child?: boolean };
  try { body = await req.json(); } catch { return json({ error: "bad json" }, 400); }
  // Children's accounts: no online AI here (Gemini never; Claude only when a parent allows it - not built yet)
  if (body.child) return json({ error: "not for children" }, 403);
  const image = String(body.image || "");
  const media = ["image/jpeg", "image/png", "image/webp"].includes(String(body.media_type)) ? String(body.media_type) : "image/jpeg";
  if (!/^[A-Za-z0-9+/=]+$/.test(image) || image.length < 1000 || image.length > 2_800_000) return json({ error: "bad image" }, 400);

  const url = Deno.env.get("SUPABASE_URL"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  try {
    const t = await fetch(`${url}/rest/v1/rpc/ai_take`, {
      method: "POST", headers: { apikey: service!, Authorization: `Bearer ${service}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_limit: DAILY_LIMIT }),
    });
    if (!t.ok || (await t.json()) !== true) return json({ error: "limit" }, 429);
  } catch { return json({ error: "limit check failed" }, 503); }

  let text = "";
  try { text = !gemini ? await askClaude(claude!, media, image) : await askGemini(gemini, media, image); }
  catch (e) { console.log("ai error: " + String(e).slice(0, 300)); return json({ error: "ai", detail: String(e).slice(0, 300) }, 502); }
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return json({ error: "no json" }, 502);
  try {
    const data = JSON.parse(m[0]);
    const num = (v: unknown) => { const n = typeof v === "string" ? parseFloat(v.replace(",", ".")) : v;
      return typeof n === "number" && isFinite(n) && n > 0 && n < 100000 ? Math.round(n * 100) / 100 : null; };
    const products = (Array.isArray(data.products) ? data.products : []).slice(0, 40).map((p: Record<string, unknown>) => ({
      name: String(p.name || "").slice(0, 120), size: p.size ? String(p.size).slice(0, 40) : null,
      qty: num(p.qty), qty_unit: p.qty_unit === "g" || p.qty_unit === "ml" ? p.qty_unit : null,
      price: num(p.price), unit_price: num(p.unit_price), per: ["kg", "l", "piece"].includes(String(p.per)) ? p.per : null,
      offer_text: p.offer_text ? String(p.offer_text).slice(0, 60) : null, offer_price: num(p.offer_price),
      offer_unit_price: num(p.offer_unit_price), item: ITEMS.includes(String(p.item)) ? p.item : null,
    })).filter((p: { name: string; price: number | null; offer_price: number | null }) => p.name && (p.price || p.offer_price));
    return json({ shop: data.shop ? String(data.shop).slice(0, 120) : null, products, by: !gemini ? "claude" : "gemini" });
  } catch { return json({ error: "bad json from ai" }, 502); }
});

