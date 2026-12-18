// Downloads each store's public Shopify catalogue feed (/products.json) and keeps a slim copy on disk.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const CACHE_DIR = process.env.CW_CACHE_DIR || path.join(os.tmpdir(), 'comparateur-web-cache');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const PAGE_SIZE = 250;
const MAX_PAGES = 60;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function stripHtml(html) {
  return String(html || '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function slim(p) {
  return {
    id: p.id,
    title: p.title,
    handle: p.handle,
    vendor: p.vendor,
    type: p.product_type,
    tags: Array.isArray(p.tags) ? p.tags : String(p.tags || '').split(',').map((t) => t.trim()).filter(Boolean),
    published: p.published_at,
    updated: p.updated_at,
    options: (p.options || []).map((o) => ({ name: o.name, values: o.values })),
    variants: (p.variants || []).map((v) => ({
      id: v.id, o1: v.option1, o2: v.option2, o3: v.option3,
      price: v.price, compare: v.compare_at_price, available: v.available,
    })),
    images: (p.images || []).slice(0, 2).map((i) => i.src),
    text: stripHtml(p.body_html).slice(0, 1500),
  };
}

async function fetchJson(url, attempt = 0, expectCurrency = '') {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, redirect: 'follow', signal: AbortSignal.timeout(40000) });
  if (res.status === 429 || res.status >= 500) {
    if (attempt >= 5) throw new Error(`HTTP ${res.status} after retries: ${url}`);
    const wait = Number(res.headers.get('retry-after')) * 1000 || 3000 * (attempt + 1);
    await sleep(wait);
    return fetchJson(url, attempt + 1, expectCurrency);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${url}`);
  // Safety net: Shopify says in the cart_currency cookie which currency the prices are in.
  // Prices in another currency than the store's would be shown with the wrong symbol, so refuse them.
  const cookies = res.headers.getSetCookie ? res.headers.getSetCookie().join('; ') : res.headers.get('set-cookie') || '';
  const got = /\bcart_currency=([A-Z]{3})\b/.exec(cookies)?.[1];
  if (expectCurrency && got && got !== expectCurrency) throw new Error(`prices came in ${got} instead of ${expectCurrency}: ${url}`);
  return res.json();
}

export async function downloadStore(store, { maxAgeHours = 0, log = console.log } = {}) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const file = path.join(CACHE_DIR, `${store.id}.json`);
  if (maxAgeHours > 0 && fs.existsSync(file)) {
    const ageH = (Date.now() - fs.statSync(file).mtimeMs) / 36e5;
    const cached = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (ageH < maxAgeHours && cached.currency === store.currency) return cached;
  }
  const products = [];
  try {
    for (let page = 1; page <= MAX_PAGES; page++) {
      // With Shopify Markets the feed answers in the currency of the visitor's country (USD from GitHub's US servers),
      // so ask for the store's own currency explicitly. Not country=: venum-row is registered in Hong Kong but sells in USD.
      const data = await fetchJson(`https://${store.domain}/products.json?limit=${PAGE_SIZE}&page=${page}&currency=${store.currency}`, 0, store.currency);
      const batch = data.products || [];
      products.push(...batch.map(slim));
      // Shopify can return a short page before the end (hidden products still count toward the page size),
      // so only an empty page means the catalogue is finished.
      if (!batch.length) break;
      await sleep(900);
    }
  } catch (e) {
    // A store that is briefly down or blocking us keeps yesterday's data for up to 3 days,
    // so its product pages do not vanish from the site (and from Google) for one bad day.
    const saved = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
    // Copies saved before 3 Dec 2026 carry no currency stamp and may hold USD prices: never reuse them.
    if (saved && saved.currency === store.currency && (Date.now() - Date.parse(saved.fetchedAt)) / 36e5 < 72) {
      log(`  ${store.id}: download failed (${e.message}), using the copy from ${saved.fetchedAt.slice(0, 10)}`);
      return saved;
    }
    throw e;
  }
  const out = { store: store.id, currency: store.currency, fetchedAt: new Date().toISOString(), products };
  fs.writeFileSync(file, JSON.stringify(out));
  log(`  ${store.id}: ${products.length} products`);
  return out;
}

export async function downloadAll(stores, opts = {}) {
  const results = {};
  const errors = {};
  const queue = [...stores];
  const worker = async () => {
    while (queue.length) {
      const store = queue.shift();
      try {
        results[store.id] = await downloadStore(store, opts);
      } catch (e) {
        errors[store.id] = e.message;
        (opts.log || console.log)(`  ${store.id}: FAILED — ${e.message}`);
      }
    }
  };
  // Most stores sit on Shopify's shared infrastructure, which blocks an address that sends too many requests at once:
  // a few stores at a time, with a pause between pages, keeps the daily check polite.
  await Promise.all(Array.from({ length: 4 }, worker));
  return { results, errors };
}
