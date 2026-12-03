// Refreshes real prices from every store and rebuilds data/catalog.json.
// Usage: node scripts/fetch-prices.mjs [--cache]   (--cache reuses downloads younger than 12 h)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { downloadAll } from './lib/download.mjs';
import { buildCatalog } from './lib/normalize.mjs';
import { cleanHistory } from './lib/history.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const useCache = process.argv.includes('--cache');
const stores = JSON.parse(fs.readFileSync(path.join(root, 'data/stores.json'), 'utf8'));

async function getRates() {
  // Units of each currency per 1 USD (European Central Bank reference rates).
  const fallback = path.join(root, 'data/rates.json');
  try {
    const res = await fetch('https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR,GBP,AUD,CAD,NZD,NOK,SEK,DKK,PLN,CZK,CHF', { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const j = await res.json();
    const rates = { USD: 1, ...j.rates, date: j.date };
    fs.writeFileSync(fallback, JSON.stringify(rates, null, 2));
    return rates;
  } catch (e) {
    if (fs.existsSync(fallback)) {
      console.log(`  exchange rates: live fetch failed (${e.message}), using saved rates`);
      return JSON.parse(fs.readFileSync(fallback, 'utf8'));
    }
    throw new Error(`No exchange rates available: ${e.message}`);
  }
}

console.log('Downloading store catalogues…');
const startedAt = new Date().toISOString();
const { results, errors } = await downloadAll(stores, { maxAgeHours: useCache ? 12 : 0 });
// On GitHub, show problem stores as warnings on the run page (readable without signing in, unlike the logs).
if (process.env.GITHUB_ACTIONS && !useCache) {
  for (const [id, msg] of Object.entries(errors)) console.log(`::warning title=Store failed::${id}: ${msg}`);
  for (const [id, r] of Object.entries(results)) if (r.fetchedAt < startedAt) console.log(`::warning title=Store uses a saved copy::${id}: download failed, using the copy from ${r.fetchedAt}`);
}
const rates = await getRates();
const { date: ratesDate, ...rateTable } = rates;
const { products, stats } = buildCatalog(stores, results, rateTable);

// Last successful download of each store, kept in the repository so a store that fails for days
// can still show when it was last read (the catalogue itself is rebuilt from scratch every day).
const statusFile = path.join(root, 'data/store-status.json');
const status = fs.existsSync(statusFile) ? JSON.parse(fs.readFileSync(statusFile, 'utf8')) : {};
for (const s of stores) {
  const at = results[s.id]?.fetchedAt;
  if (at && (!status[s.id]?.lastOk || at > status[s.id].lastOk)) status[s.id] = { lastOk: at };
}
fs.writeFileSync(statusFile, JSON.stringify(status, null, 1));

const catalog = {
  generatedAt: new Date().toISOString(),
  rates: rateTable, ratesDate,
  stores: stores.map((s) => ({ ...s, listings: stats[s.id] || 0, fetchedAt: results[s.id]?.fetchedAt || null, lastOk: status[s.id]?.lastOk || null, error: errors[s.id] || null })),
  products,
};
fs.writeFileSync(path.join(root, 'data/catalog.json'), JSON.stringify(catalog));

// Health of today's fetch, for the daily check in the workflow (health.json, not committed).
// savedCopy: download failed, yesterday's copy used. failed: no data at all. zero: no product kept from the store.
// With --cache, reused downloads are not failures, so savedCopy stays empty.
const savedCopy = useCache ? [] : Object.entries(results).filter(([, r]) => r.fetchedAt < startedAt).map(([id]) => id);
const zero = stores.filter((s) => !stats[s.id]).map((s) => s.id);
fs.writeFileSync(path.join(root, 'health.json'), JSON.stringify({
  date: catalog.generatedAt.slice(0, 10),
  stores: stores.length,
  ok: stores.length - new Set([...savedCopy, ...Object.keys(errors), ...zero]).size,
  savedCopy, failed: Object.keys(errors), zero,
  zeroWithoutCopy: zero.filter((id) => !savedCopy.includes(id)),
  products: products.length,
  listings: products.reduce((n, p) => n + p.listings.length, 0),
  ratesDate: ratesDate || null,
}, null, 1));

// price history: one point per product per day (lowest in-stock price in USD)
const histFile = path.join(root, 'data/price-history.json');
// cleanHistory drops points older than HISTORY_START, so the bad 28 November fetch can never come back.
const hist = cleanHistory(fs.existsSync(histFile) ? JSON.parse(fs.readFileSync(histFile, 'utf8')) : {});
const today = catalog.generatedAt.slice(0, 10);
for (const p of products) {
  const h = (hist[p.slug] ||= []);
  if (h.length && h[h.length - 1][0] === today) h[h.length - 1][1] = p.minUsd;
  else h.push([today, p.minUsd]);
}
// forget products not seen for 120 days (discontinued, or renamed by the store)
const cutoff = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10);
for (const [slug, h] of Object.entries(hist)) if (!h.length || h[h.length - 1][0] < cutoff) delete hist[slug];
fs.writeFileSync(histFile, JSON.stringify(hist));

const byCat = {};
for (const p of products) byCat[p.cat] = (byCat[p.cat] || 0) + 1;
const multi = products.filter((p) => p.stores.length > 1).length;
console.log(`\nCatalogue: ${products.length} products, ${products.reduce((n, p) => n + p.listings.length, 0)} price listings`);
console.log('By category:', JSON.stringify(byCat));
console.log(`Sold by 2+ stores: ${multi}`);
console.log('Listings per store:', JSON.stringify(stats));
if (Object.keys(errors).length) console.log('FAILED stores:', JSON.stringify(errors));
