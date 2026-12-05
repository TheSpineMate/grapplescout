// Reads health.json (written by fetch-prices.mjs) and, on GitHub, writes a readable summary on the run page
// ($GITHUB_STEP_SUMMARY) and the job outputs used by the "check" job.
// It never fails: the daily check must not stop the site from being deployed.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = (k, v) => { if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`); };

try {
  const hj = JSON.parse(fs.readFileSync(path.join(root, 'health.json'), 'utf8'));
  const stores = JSON.parse(fs.readFileSync(path.join(root, 'data/stores.json'), 'utf8'));
  const name = Object.fromEntries(stores.map((s) => [s.id, s.name]));
  const problems = new Set([...hj.failed, ...hj.savedCopy, ...hj.zero]);
  const list = (ids) => (ids.length ? ids.map((id) => `${name[id] || id} (\`${id}\`)`).join(', ') : '—');
  const md = `## Daily check: fetch of ${hj.date}

| | Stores |
|---|---|
| OK | **${hj.ok}** of ${hj.stores} |
| Using yesterday's saved copy | ${hj.savedCopy.length}: ${list(hj.savedCopy)} |
| Failed, no data | ${hj.failed.length}: ${list(hj.failed)} |
| 0 products kept | ${hj.zero.length}: ${list(hj.zero)} |
| **Stores with a problem** (no double count) | **${problems.size}** |

Products: ${hj.products.toLocaleString('en-US')} · price listings: ${hj.listings.toLocaleString('en-US')} · exchange rates of ${hj.ratesDate || 'unknown'}
`;
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  else console.log(md);
  // Annotations are public on the run page, unlike the summary.
  console.log(`::notice title=Stores::${hj.ok} of ${hj.stores} OK, ${problems.size} with a problem. ${hj.products} products, ${hj.listings} price listings.`);
  out('problems', problems.size);
  out('zero_without_copy', hj.zeroWithoutCopy.join(' '));
  out('rates_date', hj.ratesDate || '');
  out('date', hj.date);
  out('products', hj.products);
} catch (e) {
  console.log(`::warning title=Daily check::no health data (${e.message})`);
  out('problems', -1);
}
