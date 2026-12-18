# GrappleScout (`https://grapplescout.com`)

Independent, zero-dependency static price comparison engine for **BJJ Gis**, **Rash Guards**, **Grappling Shorts**, **Spats & Leggings**, and **BJJ Belts** across 70+ specialized international stores.

## Architecture & Core Rules

- **Pure Node.js (`>= 20.0.0`), Zero Dependencies**: No `node_modules`, no framework, no external runtime dependencies. Generates static HTML, self-hosted `Archivo` + `Figtree` assets, PNG/ICO icons, `sitemap.xml`, `robots.txt`, and `llms.txt` directly into `dist/`.
- **Polite Daily & Twice-Daily Shopify Collection**:
  - Reads public `/products.json` store feeds politely (max 4 stores in parallel with per-page pacing) and verifies native checkout currency via `Set-Cookie: cart_currency`.
  - Retains a 72-hour currency-verified backup per store so temporary store downtime never drops valid comparisons.
  - Converts prices client-side across `USD`, `EUR`, `GBP`, `CAD`, and `AUD` using daily ECB reference rates.
- **Strict Search Engine Quality Threshold**:
  - Product pages are indexed (`index,follow` and included in `sitemap.xml`) only when in stock across **2 or more stores**. Single-store pages remain accessible to visitors with `noindex,follow`.
  - Long-tail collection and brand pages are indexed only when they meet minimum product and comparison thresholds.
  - Lowest in-stock offer is always ranked first regardless of affiliate status.

## Commands

```bash
npm run update   # Fetch latest store prices + ECB FX rates and rebuild dist/
npm run build    # Rebuild static site in dist/ from existing catalog data
npm run serve    # Preview dist/ locally
```
