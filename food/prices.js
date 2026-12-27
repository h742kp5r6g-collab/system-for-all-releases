/* System for All - Food prices, the logic (27 Dec 2026, Giulio). Works in any browser (phone or computer)
   and in Node for the tests. Prices: Open Prices (prices.openfoodfacts.org), the open food-price database
   anyone can add to. Places: OpenStreetMap (Nominatim). Only a country code or a point on the map is sent. */
(function (root) {
  "use strict";
  const API = "https://prices.openfoodfacts.org/api/v1";
  const GEO = "https://nominatim.openstreetmap.org";
  const ADD_URL = "https://prices.openfoodfacts.org/app";
  const RECENT_DAYS = 180;
  const LOCAL_KM = 10;   // 27 Dec (Giulio): "local should be max 10 km from my location"

  // Common items: Open Food Facts category, unit to compare in, words people type (13 languages).
  // The first word of a language is its button label.
  const ITEMS = [
    ["en:milks", "l", {en: ["Milk"], sv: ["Mjölk"], it: ["Latte"], de: ["Milch"], fr: ["Lait"], es: ["Leche"], pt: ["Leite"], fi: ["Maito"], nb: ["Melk"], da: ["Mælk"], pl: ["Mleko"], zh: ["牛奶", "奶"], ar: ["حليب", "لبن"]}],
    ["en:breads", "kg", {en: ["Bread"], sv: ["Bröd"], it: ["Pane"], de: ["Brot"], fr: ["Pain"], es: ["Pan"], pt: ["Pão"], fi: ["Leipä"], nb: ["Brød"], da: ["Brød"], pl: ["Chleb"], zh: ["面包"], ar: ["خبز"]}],
    ["en:eggs", "piece", {en: ["Eggs", "egg"], sv: ["Ägg"], it: ["Uova", "uovo"], de: ["Eier", "ei"], fr: ["Œufs", "oeufs", "oeuf"], es: ["Huevos", "huevo"], pt: ["Ovos", "ovo"], fi: ["Munat", "kananmunat"], nb: ["Egg"], da: ["Æg"], pl: ["Jajka", "jaja"], zh: ["鸡蛋", "蛋"], ar: ["بيض"]}],
    ["en:butters", "kg", {en: ["Butter"], sv: ["Smör"], it: ["Burro"], de: ["Butter"], fr: ["Beurre"], es: ["Mantequilla"], pt: ["Manteiga"], fi: ["Voi"], nb: ["Smør"], da: ["Smør"], pl: ["Masło"], zh: ["黄油"], ar: ["زبدة"]}],
    ["en:cheeses", "kg", {en: ["Cheese"], sv: ["Ost"], it: ["Formaggio"], de: ["Käse"], fr: ["Fromage"], es: ["Queso"], pt: ["Queijo"], fi: ["Juusto"], nb: ["Ost"], da: ["Ost"], pl: ["Ser"], zh: ["奶酪"], ar: ["جبن", "جبنة"]}],
    ["en:yogurts", "kg", {en: ["Yogurt", "yoghurt"], sv: ["Yoghurt", "fil"], it: ["Yogurt"], de: ["Joghurt"], fr: ["Yaourt"], es: ["Yogur"], pt: ["Iogurte"], fi: ["Jogurtti"], nb: ["Yoghurt"], da: ["Yoghurt"], pl: ["Jogurt"], zh: ["酸奶"], ar: ["زبادي", "روب"]}],
    ["en:pastas", "kg", {en: ["Pasta"], sv: ["Pasta"], it: ["Pasta"], de: ["Nudeln", "pasta"], fr: ["Pâtes", "pates"], es: ["Pasta"], pt: ["Massa"], fi: ["Pasta"], nb: ["Pasta"], da: ["Pasta"], pl: ["Makaron"], zh: ["意大利面", "面条"], ar: ["معكرونة", "مكرونة"]}],
    ["en:rices", "kg", {en: ["Rice"], sv: ["Ris"], it: ["Riso"], de: ["Reis"], fr: ["Riz"], es: ["Arroz"], pt: ["Arroz"], fi: ["Riisi"], nb: ["Ris"], da: ["Ris"], pl: ["Ryż"], zh: ["大米", "米"], ar: ["أرز", "رز"]}],
    ["en:coffees", "kg", {en: ["Coffee"], sv: ["Kaffe"], it: ["Caffè", "caffe"], de: ["Kaffee"], fr: ["Café", "cafe"], es: ["Café", "cafe"], pt: ["Café", "cafe"], fi: ["Kahvi"], nb: ["Kaffe"], da: ["Kaffe"], pl: ["Kawa"], zh: ["咖啡"], ar: ["قهوة"]}],
    ["en:sugars", "kg", {en: ["Sugar"], sv: ["Socker"], it: ["Zucchero"], de: ["Zucker"], fr: ["Sucre"], es: ["Azúcar", "azucar"], pt: ["Açúcar", "acucar"], fi: ["Sokeri"], nb: ["Sukker"], da: ["Sukker"], pl: ["Cukier"], zh: ["糖", "白糖"], ar: ["سكر"]}],
    ["en:wheat-flours", "kg", {en: ["Flour"], sv: ["Vetemjöl", "mjöl"], it: ["Farina"], de: ["Mehl"], fr: ["Farine"], es: ["Harina"], pt: ["Farinha"], fi: ["Vehnäjauho", "jauho"], nb: ["Hvetemel", "mel"], da: ["Hvedemel", "mel"], pl: ["Mąka", "maka"], zh: ["面粉"], ar: ["دقيق", "طحين"]}],
    ["en:olive-oils", "l", {en: ["Olive oil"], sv: ["Olivolja"], it: ["Olio d'oliva", "olio"], de: ["Olivenöl"], fr: ["Huile d'olive"], es: ["Aceite de oliva", "aceite"], pt: ["Azeite"], fi: ["Oliiviöljy"], nb: ["Olivenolje"], da: ["Olivenolie"], pl: ["Oliwa"], zh: ["橄榄油"], ar: ["زيت زيتون"]}],
    ["en:bananas", "kg", {en: ["Bananas", "banana"], sv: ["Bananer", "banan"], it: ["Banane", "banana"], de: ["Bananen", "banane"], fr: ["Bananes", "banane"], es: ["Plátanos", "platano", "banana"], pt: ["Bananas", "banana"], fi: ["Banaanit", "banaani"], nb: ["Bananer", "banan"], da: ["Bananer", "banan"], pl: ["Banany", "banan"], zh: ["香蕉"], ar: ["موز"]}],
    ["en:apples", "kg", {en: ["Apples", "apple"], sv: ["Äpplen", "äpple"], it: ["Mele", "mela"], de: ["Äpfel", "apfel"], fr: ["Pommes", "pomme"], es: ["Manzanas", "manzana"], pt: ["Maçãs", "maca"], fi: ["Omenat", "omena"], nb: ["Epler", "eple"], da: ["Æbler", "æble"], pl: ["Jabłka", "jablko"], zh: ["苹果"], ar: ["تفاح"]}],
    ["en:potatoes", "kg", {en: ["Potatoes", "potato"], sv: ["Potatis"], it: ["Patate", "patata"], de: ["Kartoffeln", "kartoffel"], fr: ["Pommes de terre"], es: ["Patatas", "papas"], pt: ["Batatas", "batata"], fi: ["Perunat", "peruna"], nb: ["Poteter", "potet"], da: ["Kartofler"], pl: ["Ziemniaki"], zh: ["土豆", "马铃薯"], ar: ["بطاطس", "بطاطا"]}],
    ["en:tomatoes", "kg", {en: ["Tomatoes", "tomato"], sv: ["Tomater", "tomat"], it: ["Pomodori", "pomodoro"], de: ["Tomaten", "tomate"], fr: ["Tomates", "tomate"], es: ["Tomates", "tomate"], pt: ["Tomates", "tomate"], fi: ["Tomaatit", "tomaatti"], nb: ["Tomater", "tomat"], da: ["Tomater", "tomat"], pl: ["Pomidory", "pomidor"], zh: ["西红柿", "番茄"], ar: ["طماطم", "بندورة"]}],
    ["en:onions", "kg", {en: ["Onions", "onion"], sv: ["Lök", "gul lök"], it: ["Cipolle", "cipolla"], de: ["Zwiebeln", "zwiebel"], fr: ["Oignons", "oignon"], es: ["Cebollas", "cebolla"], pt: ["Cebolas", "cebola"], fi: ["Sipulit", "sipuli"], nb: ["Løk"], da: ["Løg"], pl: ["Cebula"], zh: ["洋葱"], ar: ["بصل"]}],
    ["en:carrots", "kg", {en: ["Carrots", "carrot"], sv: ["Morötter", "morot"], it: ["Carote", "carota"], de: ["Karotten", "möhren"], fr: ["Carottes", "carotte"], es: ["Zanahorias", "zanahoria"], pt: ["Cenouras", "cenoura"], fi: ["Porkkanat", "porkkana"], nb: ["Gulrøtter", "gulrot"], da: ["Gulerødder"], pl: ["Marchew"], zh: ["胡萝卜"], ar: ["جزر"]}],
  ];

  // Every country and territory (ISO 3166-1); the browser writes the names in the reader's language.
  const COUNTRIES = ("AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW " +
    "BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO " +
    "FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP " +
    "KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT " +
    "MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW " +
    "SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US " +
    "UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW").split(" ");

  function norm(t) { return String(t || "").toLowerCase().replace(/’/g, "'").split(/\s+/).filter(Boolean).join(" "); }

  function findItem(word) {
    const w = norm(word);
    if (!w) return null;
    for (const item of ITEMS)
      for (const lang in item[2])
        if (item[2][lang].some(x => norm(x) === w)) return item;
    return null;
  }

  function label(item, lang) { return (item[2][lang] || item[2].en)[0]; }

  function countryName(code, lang) {
    try { return new Intl.DisplayNames([lang, "en"], {type: "region"}).of(code) || code; } catch (e) { return code; }
  }

  function countries(lang) {
    return COUNTRIES.map(c => ({code: c, name: countryName(c, lang)}))
      .sort((a, b) => a.name.localeCompare(b.name, lang));
  }

  function since(days, today) {
    const d = new Date((today || new Date()).getTime() - days * 86400000);
    return d.toISOString().slice(0, 10);
  }

  function query(obj) {
    return Object.keys(obj).map(k => encodeURIComponent(k) + "=" + encodeURIComponent(obj[k])).join("&");
  }

  function pricesUrl(where, what, today) {
    return API + "/prices?" + query(Object.assign({size: 100, order_by: "-date", date__gte: since(RECENT_DAYS, today)}, where, what));
  }

  async function getJson(url, fetcher) {
    const r = await (fetcher || fetch)(url, {headers: {Accept: "application/json"}});
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  }

  async function countryCount(code, fetcher) {
    const d = await getJson(API + "/prices?" + query({location__osm_address_country_code: code, size: 1}), fetcher);
    return d.total || 0;
  }

  async function findCity(city, code, fetcher) {
    const d = await getJson(GEO + "/search?" + query({city: city, countrycodes: code.toLowerCase(), format: "json", limit: 1}), fetcher);
    if (!d.length) return null;
    return {lat: +d[0].lat, lon: +d[0].lon, name: d[0].display_name};
  }

  async function whereAmI(lat, lon, fetcher) {
    const d = await getJson(GEO + "/reverse?" + query({lat: lat, lon: lon, format: "json", zoom: 10}), fetcher);
    const a = d.address || {};
    return {code: (a.country_code || "").toUpperCase(), city: a.city || a.town || a.village || a.municipality || ""};
  }

  async function productCodes(text, fetcher) {
    const d = await getJson(API + "/products?" + query({product_name__like: text, order_by: "-price_count", size: 20}), fetcher);
    return (d.items || []).filter(p => p.code && p.price_count).map(p => p.code);
  }

  // place = {code: "SE", lat?, lon?}. With a point on the map: only shops within LOCAL_KM, never further.
  // The whole country only without a point, or when the person asks for it (wide = true).
  // Returns {prices, far}: far = LOCAL_KM, "country", or null (nothing found).
  async function search(place, word, fetcher, today, wide) {
    const item = findItem(word);
    let whats;
    if (item) whats = [{category_tag: item[0]}, {product__categories_tags__contains: item[0]}];
    else {
      const codes = await productCodes(word, fetcher);
      if (!codes.length) return {prices: [], far: null};
      whats = [{product_code__in: codes.join(",")}];
    }
    async function all(where) {
      let found = [];
      for (const what of whats) found = found.concat((await getJson(pricesUrl(where, what, today), fetcher)).items || []);
      return found;
    }
    const local = place.lat != null && place.lon != null && !wide;
    if (local) {
      const found = (await all({lat: Math.round(place.lat * 1e4) / 1e4, lon: Math.round(place.lon * 1e4) / 1e4, radius_km: LOCAL_KM}))
        .filter(p => { const d = km(place, p.location); return d == null || d <= LOCAL_KM + 0.05; });  // a second check here
      return {prices: found, far: found.length ? LOCAL_KM : null};
    }
    if (place.code) {
      const found = await all({location__osm_address_country_code: place.code});
      if (found.length) return {prices: found, far: "country"};
    }
    return {prices: [], far: null};
  }

  function comparable(p) {
    const price = parseFloat(p.price);
    if (!isFinite(price)) return [null, null];
    if (p.type === "CATEGORY") return [price, {KILOGRAM: "kg", LITER: "l", UNIT: "piece"}[(p.price_per || "").toUpperCase()] || "piece"];
    const prod = p.product || {};
    const qty = parseFloat(prod.product_quantity), unit = (prod.product_quantity_unit || "").toLowerCase();
    if (qty > 0) {
      if (unit === "g" || unit === "") return [price / (qty / 1000), "kg"];
      if (unit === "ml") return [price / (qty / 1000), "l"];
    }
    return [price, null];
  }

  function shopName(loc) {
    loc = loc || {};
    const brand = (loc.osm_brand || "").trim(), name = (loc.osm_name || "").trim();
    if (brand && name && name.toLowerCase().indexOf(brand.toLowerCase()) < 0) return brand + " " + name;
    return name || brand || "?";
  }

  function km(place, loc) {
    if (!place || place.lat == null || !loc || loc.osm_lat == null) return null;
    const r = Math.PI / 180, la1 = place.lat * r, la2 = +loc.osm_lat * r;
    const a = Math.sin((la2 - la1) / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin((+loc.osm_lon - place.lon) * r / 2) ** 2;
    return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
  }

  // One row per shop with its lowest comparable price, cheapest first; unknown sizes last.
  function cheapestPerShop(prices, place, wantUnit) {
    const best = new Map(), seen = new Set();
    for (const p of prices) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      const [value, per] = comparable(p);
      if (value == null) continue;
      const loc = p.location || {}, prod = p.product || {};
      const key = [loc.id || p.location_id, p.currency, per].join("|");
      const row = {shop: shopName(loc), city: loc.osm_address_city || "", km: km(place, loc), price: value,
        currency: p.currency || "", per: per, paid: parseFloat(p.price), product: prod.product_name || p.product_name || "",
        size: prod.quantity || "", date: p.date || "", offer: !!p.price_is_discounted};
      const old = best.get(key);
      if (!old || value < old.price || (value === old.price && row.date > old.date)) best.set(key, row);
    }
    const group = r => r.per == null ? 2 : (wantUnit && r.per !== wantUnit ? 1 : 0);
    return [...best.values()].sort((a, b) => group(a) - group(b) || a.currency.localeCompare(b.currency) || a.price - b.price);
  }

  function money(v, cur) {
    const t = v >= 100 ? Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") : v.toFixed(2);
    return (t + " " + (cur || "")).trim();
  }

  const P = {API, GEO, ADD_URL, LOCAL_KM, ITEMS, COUNTRIES, norm, findItem, label, countryName, countries, pricesUrl, countryCount,
    findCity, whereAmI, productCodes, search, comparable, shopName, km, cheapestPerShop, money};
  if (typeof module !== "undefined" && module.exports) module.exports = P; else root.FoodPrices = P;
})(typeof self !== "undefined" ? self : this);
