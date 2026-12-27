# Food prices (System for All)

Web app for any phone or computer: https://h742kp5r6g-collab.github.io/system-for-all-releases/food/
The ASUS opens it in its own window (`src/foodprices`).

- Prices: Open Prices (prices.openfoodfacts.org), the open food-price database anyone adds to.
- Places: OpenStreetMap (Nominatim). Only a country code or a point on the map is sent.
- Shared family lists: Supabase project **FoodPrices** (aqdqrxizybdxldihxfce, eu-north-1, free plan).
  The page holds only the *publishable* key, which is made to be public. The tables have row level
  security and no policies; the page can only call the six list functions, and each needs the
  list's secret id from the shared link (`#list=...`, never sent to GitHub Pages).
  To rebuild the database: run `database.sql` in the Supabase SQL editor.
  Free projects pause after 7 days without use: Supabase dashboard -> FoodPrices -> Restore.
- Tests: `node tests/test_foodprices_web.js` (logic), `bash install/test-accounts.sh` (everything).
- Reading price photos with a free AI: Supabase Edge Function `read-prices` (source: `server/read-prices.ts`).
  It uses Google Gemini's free tier with the project secret `GEMINI_API_KEY` (or Claude with `ANTHROPIC_API_KEY`).
  At most `AI_DAILY_LIMIT` (default 200) photos a day (table `ai_usage`, function `ai_take`, service role only).
  Children's accounts (`?child=1`, set by `src/foodprices` outside sfa-parents) never use it.
  No key: the page falls back to the phone's own reader (Tesseract) by itself.

## Reading a shop's web page (27 Dec)

In the scan card, paste a link (for example a Lidl search page) and tap "Read the page". The server function
`read-prices` (body `{"url": ...}`) fetches the page as `SystemForAll-FoodPrices/1.0`, only when the shop's
robots.txt allows it, never past a block (401/403/429), checks every redirect again, and the AI reads the page's
text. Errors: `robots`, `blocked`, `no_prices`, `bad_link`, `unreachable`, which the page explains with "use a
screenshot instead". On Android the installed app also appears in "Share" (manifest share_target).
