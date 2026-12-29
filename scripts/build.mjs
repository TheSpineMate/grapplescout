// Builds the static website into dist/ from data/catalog.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, COLOR_ORDER, slugify, cleanColorLabel, isGiOuterwear, sizeBucket } from './lib/normalize.mjs';
import { collectionsFor } from './lib/collections.mjs';
import { GUIDES } from './lib/guides.mjs';
import { cleanHistory } from './lib/history.mjs';
import { iconPng, iconIco } from './lib/icon.mjs';
import { FP_VERSION, makeFingerprint } from './lib/fingerprint.mjs';
import {
  dedupAndMergeCatalogProducts,
  syncRedirectsFile,
  enforceUniqueIndexedTitles
} from './lib/dedup-shield.mjs';
import {
  loadReviewsData,
  computeScoutValueVerdict,
  computeNewsletterDealStats,
  buildProductReviewSchema,
  renderCommunitySection,
  renderNewsletterBand,
  injectGuideNewsletter,
  renderPrivacyCommunitySection
} from './lib/community.mjs';
import { renderGuideTierHub } from './lib/tiered-links.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (f) => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const cfg = readJson('site.config.json');
// Cloudflare Web Analytics: cookieless visit counter, on every page (snippet as given by Cloudflare, keep type="module").
// The privacy page describes it: change both together.
if (cfg.cfAnalyticsToken && !/^[0-9a-f]+$/i.test(cfg.cfAnalyticsToken)) throw new Error('cfAnalyticsToken must be hexadecimal');
const CF_BEACON = cfg.cfAnalyticsToken
  ? `<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "${cfg.cfAnalyticsToken}"}'></script><!-- End Cloudflare Web Analytics -->`
  : '';
const catalog = readJson('data/catalog.json');
const affiliates = readJson('data/affiliates.json').stores || {};
// Never anything older than HISTORY_START (see lib/history.mjs): used by the price chart and the 30-day lowest price.
const history = cleanHistory(fs.existsSync(path.join(root, 'data/price-history.json')) ? readJson('data/price-history.json') : {});
const reviewsData = loadReviewsData(path.join(root, 'data'));
const OUT = path.join(root, 'dist');
const VER = Date.now().toString(36);
const UPDATED = catalog.generatedAt.slice(0, 10);
const UPDATED_HUMAN = new Date(catalog.generatedAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

// ---------- output ----------
const written = new Set();
function write(rel, content) {
  const f = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, content);
  written.add(rel.split(path.sep).join('/'));
}
// Fingerprint of what a page really says (content only, not the design), for an honest <lastmod>: see lib/fingerprint.mjs.
const pageHash = new Map();
const fingerprint = makeFingerprint({ ver: VER, updated: UPDATED, updatedHuman: UPDATED_HUMAN });
const page = (p, html) => { pageHash.set(p, fingerprint(html)); write(path.join(p, 'index.html'), html); };

// ---------- helpers ----------
const h = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const BASE = (cfg.basePath || '').replace(/\/$/, '');
const u = (p) => BASE + p;
const abs = (p) => cfg.baseUrl.replace(/\/$/, '') + BASE + p;
const NF = {};
function fmt(n, cur = 'USD') {
  const v = Number(n);
  const key = cur + (Number.isInteger(v) ? '0' : '2');
  NF[key] ||= new Intl.NumberFormat('en-US', { style: 'currency', currency: cur, minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 });
  return NF[key].format(v);
}
const priceUsd = (n) => `<span class="pr" data-usd="${n}">${fmt(n)}</span>`;
const priceNative = (amt, cur) => `<span data-amt="${amt}" data-cur="${cur}">${fmt(amt, cur)}</span>`;
const rawStoresById = Object.fromEntries(readJson('data/stores.json').map((s) => [s.id, s]));
const stores = Object.fromEntries(catalog.stores.map((s) => [s.id, { ...rawStoresById[s.id], ...s, merchantGroup: rawStoresById[s.id]?.merchantGroup || s.merchantGroup }]));
const storeName = (id) => stores[id]?.name || id;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const round2 = (n) => Math.round(n * 100) / 100;

function imgUrl(src, w) {
  if (!src) return '';
  try {
    const url = new URL(src.startsWith('//') ? 'https:' + src : src);
    url.searchParams.set('width', String(w));
    return url.toString();
  } catch { return src; }
}
function outLink(l) {
  const tpl = affiliates[l.store]?.linkTemplate;
  if (!tpl) return l.url;
  // "{url}?code=X": when the product URL already has a query string, the template's "?" must become "&".
  const t = l.url.includes('?') ? tpl.replace('{url}?', '{url}&') : tpl;
  return t.replace('{url_encoded}', encodeURIComponent(l.url)).replace('{url}', l.url);
}
const COLOR_HEX = { white: '#f7f7f4', unbleached: '#e6d9bd', blue: '#2f6fd6', navy: '#1f2a52', black: '#141414', grey: '#8a8d91', green: '#3f7d4a', red: '#c23b3b', pink: '#e58bb0', purple: '#7b4bb7', yellow: '#e6c229', orange: '#e8892b', brown: '#7a4f2a', camo: 'linear-gradient(135deg,#556b2f 0 33%,#8b7d5a 33% 66%,#3b3a2a 66%)' };
const COLOR_NAME = (c) => c[0].toUpperCase() + c.slice(1);
const swatch = (c) => `<span class="sw" style="background:${COLOR_HEX[c]}" title="${COLOR_NAME(c)}"></span>`;
const SIZE_ORDER = ['A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'F0', 'F1', 'F2', 'F3', 'F4', 'F5', 'XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', 'Kids'];
const sortSizes = (a) => [...a].sort((x, y) => SIZE_ORDER.indexOf(x) - SIZE_ORDER.indexOf(y));
const shortTitle = (p) => p.title.startsWith(p.brand + ' ') ? p.title.slice(p.brand.length + 1) : p.title;
const COL_LIMIT = 96;
const score = (p) => p.stores.length * 10 + Math.min(p.discount, 50) / 5 + p.buckets.length * 0.3 + p.colors.length * 0.2;

// ---------- photos of the guide cards (Unsplash License: free for commercial use, served from the Unsplash CDN) ----------
const PH = {
  whiteGis: { id: 'photo-1677170202299-d2edadfa76a1', alt: 'Two training partners in white gis rolling' },
  guard: { id: 'photo-1681923445357-0679553160da', alt: 'Black and white photo of a guard pass in white gis' },
  studio: { id: 'photo-1599677099973-995395c04be1', alt: 'Jiu-jitsu class training in white gis' },
  nogiPin: { id: 'photo-1780476870511-3a707d4350d3', alt: 'No-gi grappler controlling his opponent on the mat', pos: '50% 70%' },
};
const GUIDE_PHOTO = { 'bjj-gi-size-chart': PH.whiteGis, 'how-to-choose-a-bjj-gi': PH.guard, 'no-gi-gear-guide': PH.nogiPin };
// Photos behind the home title (Unsplash License), saved in src/img/hero as <name>-1000.webp and <name>-1600.webp.
// Unsplash ids: throw photo-1659137834052-7360235e9db5, nogi-faceoff photo-1780476870868-d0e04e940c62,
// gi-roll photo-1747331796135-0e2354a712e4, nogi-arena photo-1780476870579-d34bebf82194.
const HERO_PHOTOS = [{ name: 'gi-roll', pos: '50% 35%' }, { name: 'nogi-faceoff', pos: '50% 48%' }, { name: 'gi-comp', pos: '50% 30%' }, { name: 'nogi-arena', pos: '45% 60%' }];
// Decorative (empty alt, aria-hidden, data-ui: not part of the fingerprint). Only the first photo is loaded with the
// page; src/app.js loads the others afterwards and fades from one to the next.
function heroMedia() {
  const img = (ph, i) => {
    const src = u(`/assets/img/hero/${ph.name}-1600.webp`);
    const srcset = `${u(`/assets/img/hero/${ph.name}-1000.webp`)} 1000w, ${src} 1600w`;
    const attrs = i === 0 ? `class="on" src="${src}" srcset="${srcset}" fetchpriority="high"` : `data-src="${src}" data-srcset="${srcset}"`;
    return `<img ${attrs} sizes="100vw" alt="" width="1600" height="1067" decoding="async" style="object-position:${ph.pos}">`;
  };
  return `<div class="hero-media" aria-hidden="true" data-ui>${HERO_PHOTOS.map(img).join('')}</div>`;
}
const unsplash = (ph, w) => `https://images.unsplash.com/${ph.id}?auto=format&fit=max&w=${w}&q=65`;
const photoSrcset = (ph, w) => [480, 800, 1200, 1800, 2400].filter((x) => x <= Math.max(w, 480)).map((x) => `${unsplash(ph, x)} ${x}w`).join(', ');
function photo(ph, { w, hgt, cls = '', eager = false, sizes = '100vw' }) {
  const srcset = photoSrcset(ph, w);
  return `<img class="${cls}" src="${unsplash(ph, w)}" srcset="${srcset}" sizes="${sizes}" alt="${h(ph.alt)}" width="${w}" height="${hgt}"${ph.pos ? ` style="object-position:${ph.pos}"` : ''}${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;
}
// Title block of list pages: breadcrumbs, the h1 with its counters on the right, then the lead sentence.
function pageTop(h1, lead, crumbs, items = null) {
  return `<section class="page-top">${crumbs ? breadcrumbs(crumbs) : ''}<div class="page-head">${h1}${items ? statPills(items) : ''}</div>${lead}</section>`;
}
// Counters next to a list title. They repeat figures the page already gives (data-ui: not part of the fingerprint).
function statPills(items) {
  const multi = items.filter(isCompared).length;
  return `<div class="stat-pills" data-ui><span class="stat-pill">${items.length.toLocaleString('en-US')} products</span>${multi ? `<span class="stat-pill good">${multi.toLocaleString('en-US')} compared</span>` : ''}<span class="stat-pill">from ${priceUsd(Math.min(...items.map((p) => p.minUsd)))}</span></div>`;
}

// ---------- icons (decorative, hidden from screen readers) ----------
const ICON_PATHS = {
  gi: '<path d="M9 3 4.8 4.6 2.5 10.2l2.9 1.5L7 9.6V21h10V9.6l1.6 2.1 2.9-1.5-2.3-5.6L15 3"/><path d="M9 3l3 5.5L15 3"/><path d="M12 8.5 9.6 21"/><path d="M7 14.5h10"/>',
  rashguard: '<path d="M8.5 3h7l5.3 4.3-2.2 3.9-2.6-1.9V21H8V9.3l-2.6 1.9-2.2-3.9z"/><path d="M10 3.2a2 2 0 0 0 4 0"/><path d="M8 13.5l8-4"/>',
  shorts: '<path d="M4.5 4h15l1.3 15.5h-7.2L12 11.5l-1.6 8H3.2z"/><path d="M4.4 7.3h15.2"/><path d="M11 4.2v2.9M13 4.2v2.9"/>',
  spats: '<path d="M7 3h10l-.7 18h-3.6L12 9.8 11.3 21H7.7z"/><path d="M7 6.2h10"/>',
  belt: '<path d="M2.5 9.5h19v4h-19z"/><path d="M10 8h4v7h-4z"/><path d="m10.5 15-2 5.5M13.5 15l2 5.5"/><path d="M17 9.5v4"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
};
const icon = (name, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICON_PATHS[name]}</svg>`;

// ---------- data ----------
// A code push reuses the catalogue of the last fetch, made with the rules of that day: apply the newer title and colour
// rules again here (no effect on a catalogue made with the current rules).
const preProducts = catalog.products.filter((p) => !(p.cat === 'gi' && p.listings.every((l) => isGiOuterwear(l.title))));
for (const p of preProducts) for (const l of p.listings) if (l.colorLabel) l.colorLabel = cleanColorLabel(l.colorLabel);
const dedupRes = dedupAndMergeCatalogProducts(preProducts, 'grapple');
const products = dedupRes.products;
const activeSlugsSet = new Set(products.map((p) => p.slug));
const redirectsMap = syncRedirectsFile(path.join(root, 'data/redirects.json'), dedupRes.newRedirects, activeSlugsSet);
// The price on cards and in the "Best price" box is the cheapest in-stock offer, which is often one colourway with
// only one or two sizes left (a clearance), while the other offers have every size. Say which sizes that price is for
// (fewSizes), and never promote a deal that is down to a single size (oneSizeDeal): it stays on its product page,
// but not on the deals page, the home page, "on sale" lists or "biggest discount" highlights.
const ONE_SIZE = /^(os|one ?size|taille unique|unique|tu)$/i;
const offerSizes = (l) => l.sizes.filter((s) => !ONE_SIZE.test(s));
for (const p of products) {
  const best = p.listings.find((l) => l.inStock);
  const sizes = best ? offerSizes(best) : [];
  p.fewSizes = sizes.length >= 1 && sizes.length <= 2 ? sizes : null;
  p.oneSizeDeal = sizes.length === 1;
}
const fewTag = (p) => (p.fewSizes ? ` · <span class="few">${h(p.fewSizes.join(', '))} only</span>` : '');
const onlyText = (sizes) => (sizes.length === 1 ? `size ${sizes[0]} only` : `sizes ${sizes.join(' and ')} only`);
const bySlug = new Map(products.map((p) => [p.slug, p]));
// A real comparison = a product in stock at 2 or more independent merchants (sister stores share one merchantGroup).
const liveStoreCount = (p) => new Set(p.listings.filter((l) => l.inStock).map((l) => l.store)).size;
const liveMerchantCount = (p) => new Set(p.listings.filter((l) => l.inStock).map((l) => stores[l.store]?.merchantGroup || l.store)).size;
const isCompared = (p) => liveMerchantCount(p) >= 2;
// A list page (collection or brand) is indexed only if it holds at least this many real comparisons:
// a page that only repeats one store's catalogue adds nothing for searchers (thin affiliate content).
const MIN_COMPARED = 3;
const jaccardSet = (a, b) => {
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
};
const brandTotals = new Map();
for (const p of products) brandTotals.set(p.brand, (brandTotals.get(p.brand) || 0) + 1);
const byCat = {};
for (const cat of Object.keys(CATEGORIES)) byCat[cat] = products.filter((p) => p.cat === cat).sort((a, b) => score(b) - score(a));
const collections = {};
const allCollections = [];
for (const cat of Object.keys(CATEGORIES)) {
  collections[cat] = collectionsFor(cat, byCat[cat], cfg.minCollectionSize || 6);
  const catSet = new Set(byCat[cat].map((p) => p.slug));
  const acceptedSets = [];
  for (const c of collections[cat]) {
    c.multi = c.items.filter(isCompared).length;
    const cGroups = new Set(c.items.flatMap((p) => p.listings.filter((l) => l.inStock).map((l) => stores[l.store]?.merchantGroup || l.store)));
    c.indexable = c.multi >= MIN_COMPARED && cGroups.size >= 2;
    if (c.indexable && c.brand) {
      const bTot = brandTotals.get(c.brand) || 0;
      if (bTot >= (cfg.minCollectionSize || 6) && c.items.length / bTot >= 0.8) c.indexable = false;
    }
    if (c.indexable) {
      const colSet = new Set(c.items.map((p) => p.slug));
      if ((catSet.size >= 12 && jaccardSet(colSet, catSet) >= 0.9) || acceptedSets.some((s) => jaccardSet(colSet, s) >= 0.9)) {
        c.indexable = false;
      } else {
        acceptedSets.push(colSet);
      }
    }
  }
  allCollections.push(...collections[cat]);
}
const collectionPaths = new Set(allCollections.map((c) => c.path));
const memberOf = new Map(); // product slug -> collections it appears in
for (const c of allCollections) for (const p of c.items) { if (!memberOf.has(p.slug)) memberOf.set(p.slug, []); memberOf.get(p.slug).push(c); }
const brandList = [...new Set(products.map((p) => p.brand))].sort((a, b) => a.localeCompare(b));
const storeCount = catalog.stores.filter((s) => s.listings > 0).length;
const nlDealStats = computeNewsletterDealStats(products);

// ---------- layout ----------
function breadcrumbs(crumbs) {
  return `<nav class="crumbs" aria-label="Breadcrumb">${crumbs.map((c, i) => (i < crumbs.length - 1 ? `<a href="${u(c[1])}">${h(c[0])}</a><span aria-hidden="true">/</span>` : `<span aria-current="page">${h(c[0])}</span>`)).join('')}</nav>`;
}
const breadcrumbLd = (crumbs) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c[0], item: abs(c[1]) })) });
const LOGO = `<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><rect x="2" y="12" width="28" height="8" rx="2" fill="currentColor"/><rect x="20" y="12" width="6" height="8" fill="var(--belt-bar)"/></svg>`;

// The section a page belongs to is marked in the menu (aria-current): the page itself, or the category of the
// breadcrumb trail (a product page belongs to its category).
function header(p, crumbs) {
  const section = crumbs && crumbs[1] ? crumbs[1][1] : p;
  const item = (href, text, cls = '') => `<a href="${u(href)}"${cls ? ` class="${cls}"` : ''}${href === p ? ' aria-current="page"' : href === section ? ' aria-current="true"' : ''}>${h(text)}</a>`;
  const nav = Object.values(CATEGORIES).map((c) => item('/' + c.slug + '/', c.plural.replace('Grappling ', '').replace(' & Leggings', ''))).join('');
  return `<header class="site-head"><div class="wrap head-row">
<a class="logo" href="${u('/')}">${LOGO}<span>${h(cfg.name)}</span></a>
<nav class="main-nav" aria-label="Categories">${nav}${item('/deals/', 'Deals', 'hot')}${item('/guides/', 'Guides')}</nav>
<div class="head-tools"><div class="search">${icon('search', 'search-ico')}<input type="search" id="q" placeholder="Search gis, rash guards, brands…" autocomplete="off" aria-label="Search products"><div id="q-res" class="q-res" hidden></div></div>
<label class="cur"><span class="sr">Currency</span><select id="cur" aria-label="Currency"><option>USD</option><option>EUR</option><option>GBP</option><option>CAD</option><option>AUD</option></select></label></div>
</div></header>`;
}
function footer(hideNewsletter = false) {
  const nlHtml = hideNewsletter ? '' : renderNewsletterBand({
    siteId: 'grapplescout',
    siteName: cfg.name,
    sportLabel: 'BJJ gi and no-gi',
    apiUrl: cfg.communityApiUrl || '',
    hasZones: false,
    containerClass: 'wrap',
    dealStats: nlDealStats
  });
  return `${nlHtml}<footer class="site-foot"><div class="wrap foot-grid">
<div><strong>${h(cfg.name)}</strong><p>${h(cfg.tagline)}. Independent daily price checks across specialist stores.</p>
<div class="foot-live"><span class="foot-live-dot" aria-hidden="true"></span>Checked daily · ${storeCount} stores · ${brandList.length} brands</div>
<p class="small">${h(cfg.name)} is reader-supported: some store links are affiliate links, and we may earn a commission at no extra cost to you. It never changes the order of prices: the cheapest in-stock offer is always shown first. <a href="${u('/about/#how-we-make-money')}">How we make money</a> · <a href="${u('/privacy/')}">Privacy</a></p></div>
<div><strong>Compare</strong>${Object.values(CATEGORIES).map((c) => `<a href="${u('/' + c.slug + '/')}">${h(c.plural)}</a>`).join('')}<a href="${u('/deals/')}">Deals</a></div>
<div><strong>Learn</strong>${GUIDES.map((g) => `<a href="${u('/guides/' + g.slug + '/')}">${h(g.h1)}</a>`).join('')}<a href="${u('/brands/')}">All brands</a><a href="${u('/stores/')}">Stores we track</a><a href="${u('/about/')}">How we compare</a><a href="${u('/privacy/')}">Privacy</a></div>
</div><div class="wrap small foot-credit">Last update: ${UPDATED_HUMAN} · Photos: <a href="https://unsplash.com/?utm_source=${encodeURIComponent(cfg.name)}&amp;utm_medium=referral" target="_blank" rel="noopener">Unsplash</a>. Product images belong to their brands.</div></footer>`;
}
// Pages Google should not index (no real comparison yet). They stay reachable for visitors and keep passing links.
const noindexPaths = new Set();
function layout({ title, desc, path: p, body, jsonld = [], crumbs = null, ogImage = '', crumbsInBanner = false, noindex = false, hasGuideLab = false }) {
  const ld = [...jsonld];
  if (crumbs) ld.push(breadcrumbLd(crumbs));
  if (noindex) noindexPaths.add(p);
  // Impact (affiliate network) site ownership check: home page only, so the other pages do not change. Impact reads the
  // "value" attribute, not "content": keep it as given.
  const verify = p === '/' && cfg.impactVerification ? `<meta name="impact-site-verification" value="${h(cfg.impactVerification)}">` : '';
  const extraCss = hasGuideLab ? `<link rel="stylesheet" href="${u('/assets/guides-ui.css')}?v=${VER}">` : '';
  const extraJs = hasGuideLab ? `<script src="${u('/assets/guides-ui.js')}?v=${VER}" defer></script>` : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${verify}
<script>document.documentElement.className='js'</script><link rel="preconnect" href="https://cdn.shopify.com">
<link rel="preload" href="${u('/assets/fonts/figtree-latin.woff2')}" as="font" type="font/woff2" crossorigin><link rel="preload" href="${u('/assets/fonts/archivo-latin.woff2')}" as="font" type="font/woff2" crossorigin>
<title>${h(title)}</title><meta name="description" content="${h(desc)}">${noindex ? '<meta name="robots" content="noindex,follow">' : `<link rel="canonical" href="${abs(p)}">`}
<meta property="og:site_name" content="${h(cfg.name)}"><meta property="og:title" content="${h(title)}"><meta property="og:description" content="${h(desc)}"><meta property="og:url" content="${abs(p)}"><meta property="og:type" content="website">${ogImage ? `<meta property="og:image" content="${h(imgUrl(ogImage, 1000))}">` : ''}
<meta name="theme-color" content="#ffffff"><link rel="icon" href="${u('/favicon.svg')}" type="image/svg+xml">
<link rel="stylesheet" href="${u('/assets/style.css')}?v=${VER}"><link rel="stylesheet" href="${u('/assets/community.css')}?v=${VER}">${extraCss}
${ld.map((x) => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, '\\u003c')}</script>`).join('\n')}
<script>window.GS=${JSON.stringify({ base: BASE, rates: catalog.rates })}</script>
</head><body>${header(p, crumbs)}<main class="wrap">${crumbs && !crumbsInBanner ? breadcrumbs(crumbs) : ''}${body}</main>${footer(p === '/' || p === '/deals/' || (p.startsWith('/guides/') && p !== '/guides/'))}<script src="${u('/assets/app.js')}?v=${VER}" defer></script><script src="${u('/assets/community.js')}?v=${VER}" defer></script>${extraJs}${CF_BEACON}</body></html>`;
}

// ---------- components ----------
// The type after the brand and the "1 store" pill are for the eye only (data-ui): the page already says both.
function bestForSizeBucket(p, bucket) {
  if (!bucket) return null;
  let bestHit = null;
  for (const l of p.listings) {
    if (!l.inStock) continue;
    if (Array.isArray(l.sv) && l.sv.length) {
      for (const v of l.sv) {
        if (v[0] === bucket && (!bestHit || v[3] < bestHit.usd)) {
          bestHit = { price: v[2], usd: v[3], store: l.store, compare: v[4], currency: l.currency };
        }
      }
    } else if (l.sizes.some((s) => (sizeBucket(p.cat, s) || s) === bucket)) {
      if (!bestHit || l.usd < bestHit.usd) {
        bestHit = { price: l.price, usd: l.usd, store: l.store, compare: l.compare || 0, currency: l.currency };
      }
    }
  }
  return bestHit;
}
function card(p, targetBucket = null) {
  const szHit = bestForSizeBucket(p, targetBucket);
  const shownUsd = szHit ? szHit.usd : p.minUsd;
  const shownStore = szHit ? szHit.store : p.bestStore;
  const shownCmp = szHit ? szHit.compare : p.bestCompare;
  const shownCur = szHit ? szHit.currency : p.bestCurrency;
  const discPct = szHit ? (szHit.compare > 0 && szHit.usd > 0 ? p.discount : 0) : p.discount;
  const disc = discPct >= 5 ? `<span class="badge sale">−${discPct}%</span>` : '';
  const many = p.stores.length > 1 ? `<span class="badge multi">${p.stores.length} stores</span>` : '<span class="badge multi single" data-ui>1 store</span>';
  return `<a class="card" href="${u('/p/' + p.slug + '/')}"><div class="card-img">${p.image ? `<img src="${h(imgUrl(p.image, 400))}" alt="${h(p.title)}" loading="lazy" decoding="async" width="400" height="400">` : ''}${disc}${many}</div>
<div class="card-body"><div class="card-brand">${h(p.brand)}<span data-ui> · ${h(CATEGORIES[p.cat].noun)}</span></div><div class="card-title">${h(shortTitle(p))}</div>
<div class="card-colors">${p.colors.slice(0, 6).map(swatch).join('')}</div>
<div class="card-price"><span class="from">from</span> ${priceUsd(shownUsd)}${shownCmp > 0 ? ` <s>${priceNative(shownCmp, shownCur)}</s>` : ''}</div>
<div class="card-store">at ${h(storeName(shownStore))}${szHit ? ` · <span class="in-size">in ${h(targetBucket)}</span>` : fewTag(p)}</div></div></a>`;
}
const grid = (items, targetBucket = null) => `<div class="grid"${targetBucket ? ` data-preset-size="${h(targetBucket)}"` : ''}>${items.map((it) => card(it, targetBucket)).join('')}</div>`;
const guideCard = (g) => `<a class="guide-card" href="${u('/guides/' + g.slug + '/')}">${photo(GUIDE_PHOTO[g.slug] || PH.studio, { w: 640, hgt: 360, sizes: '(max-width: 640px) 100vw, 33vw' })}<span class="guide-text"><strong>${h(g.h1)}</strong><span class="small">${h(g.desc)}</span></span></a>`;

function compareTable(items) {
  return `<div class="table-wrap"><table class="cmp"><thead><tr><th>Product</th><th>Lowest price</th><th>Store</th><th>Stores</th><th>Discount</th></tr></thead><tbody>
${items.map((p) => `<tr><td><a href="${u('/p/' + p.slug + '/')}">${h(p.title)}</a></td><td>${priceUsd(p.minUsd)}</td><td>${h(storeName(p.bestStore))}${fewTag(p)}</td><td>${liveStoreCount(p)}</td><td>${p.discount > 0 ? '−' + p.discount + '%' : '—'}</td></tr>`).join('')}
</tbody></table></div>`;
}

function statsFor(items) {
  const prices = items.map((p) => p.minUsd);
  const cheapest = items.reduce((a, b) => (b.minUsd < a.minUsd ? b : a));
  const sale = items.filter((p) => p.discount >= 10);
  const promo = sale.filter((p) => !p.oneSizeDeal);
  const deal = promo.length ? promo.reduce((a, b) => (b.discount > a.discount ? b : a)) : null;
  const brandCounts = {};
  for (const p of items) brandCounts[p.brand] = (brandCounts[p.brand] || 0) + 1;
  const brands = Object.entries(brandCounts).sort((a, b) => b[1] - a[1]);
  const storeSet = new Set(items.flatMap((p) => p.stores));
  const widest = items.reduce((a, b) => (b.stores.length > a.stores.length ? b : a));
  return { min: Math.min(...prices), max: Math.max(...prices), median: round2(median(prices)), cheapest, sale, deal, brands, stores: storeSet.size, widest };
}

// ---------- category pages ----------
function compact(p) {
  return {
    s: p.slug, t: shortTitle(p), b: p.brand, a: p.audience, c: p.colors, z: p.buckets, p: p.minUsd,
    d: p.discount, n: p.stores.length, i: p.image ? imgUrl(p.image, 400) : '', st: storeName(p.bestStore),
    cp: p.bestCompare || 0, cc: p.bestCurrency, sc: Math.round(score(p) * 10) / 10,
    l: p.attrs.light ? 1 : 0, f: p.attrs.ibjjf ? 1 : 0, w: p.attrs.weave || '', v: p.attrs.sleeve || '', y: p.attrs.style || '',
    // Only when they apply, to keep the file small: the sizes the shown price is for, and "one size left" (not a deal).
    ...(p.fewSizes ? { fz: p.fewSizes.join(', ') } : {}), ...(p.oneSizeDeal ? { o1: 1 } : {}),
    ...sizeOffers(p),
  };
}

// Size filter on list pages: for each size group (the filter values), the cheapest in-stock offer that has that size,
// so a visitor who picks M sees the price of an offer that really has M. Only the sizes whose cheapest offer is not the
// one shown by default are listed, to keep the file small: zo = {size: [price in USD, store, regular price in USD or 0]}.
function sizeOffers(p) {
  const live = p.listings.filter((l) => l.inStock); // cheapest first
  const zo = {};
  for (const b of p.buckets) {
    const l = live.find((x) => x.sizes.some((s) => sizeBucket(p.cat, s) === b));
    if (l && l !== live[0]) zo[b] = [l.usd, storeName(l.store), l.compare > 0 ? round2((l.usd * l.compare) / l.price) : 0];
  }
  return Object.keys(zo).length ? { zo } : {};
}

// A filter is a pill that opens its list of choices (the inputs stay in the page, closed or open).
function facetBox(name, label, options, type = 'checkbox') {
  if (!options.length) return '';
  return `<details class="facet" data-facet="${name}"><summary>${h(label)}</summary><div class="facet-pop" role="group" aria-label="${h(label)}">${options.map(([val, text, n, extra]) => `<label class="opt"><input type="${type}" name="${name}" value="${h(val)}">${extra || ''}<span>${h(text)}</span>${n != null ? `<em>${n}</em>` : ''}</label>`).join('')}</div></details>`;
}
function count(items, fn) { const m = new Map(); for (const p of items) for (const k of [].concat(fn(p))) if (k) m.set(k, (m.get(k) || 0) + 1); return m; }

function categoryPage(cat) {
  const C = CATEGORIES[cat];
  const items = byCat[cat];
  if (!items.length) return;
  const st = statsFor(items);
  write(`data/${C.slug}.json`, JSON.stringify(items.map(compact)));
  const aud = count(items, (p) => p.audience);
  const sizes = count(items, (p) => p.buckets);
  const colors = count(items, (p) => p.colors);
  const brands = count(items, (p) => p.brand);
  const sortedPrices = items.map((p) => p.minUsd).sort((a, b) => a - b);
  const maxPrice = Math.ceil(sortedPrices[Math.floor(0.98 * (sortedPrices.length - 1))] / 10) * 10;
  const lcPlural = C.plural.toLowerCase().replace('bjj', 'BJJ');
  const facets = [
    facetBox('a', 'For', [['men', 'Men', aud.get('men')], ['women', 'Women', aud.get('women')], ['kids', 'Kids', aud.get('kids')]].filter((o) => o[2])),
    facetBox('z', 'Size in stock', sortSizes([...sizes.keys()]).map((s) => [s, s, sizes.get(s)])),
    facetBox('c', 'Colour', COLOR_ORDER.filter((c) => colors.has(c)).map((c) => [c, COLOR_NAME(c), colors.get(c), swatch(c)])),
    cat === 'gi' ? facetBox('x', 'Features', [['l', 'Lightweight', items.filter((p) => p.attrs.light).length], ['f', 'IBJJF approved', items.filter((p) => p.attrs.ibjjf).length]].filter((o) => o[2])) : '',
    cat === 'gi' ? facetBox('w', 'Weave', ['pearl', 'gold', 'ripstop', 'crystal', 'honeycomb', 'hemp'].map((w) => [w, COLOR_NAME(w), items.filter((p) => p.attrs.weave === w).length]).filter((o) => o[2])) : '',
    cat === 'rashguard' ? facetBox('v', 'Sleeve', [['long', 'Long sleeve', items.filter((p) => p.attrs.sleeve === 'long').length], ['short', 'Short sleeve', items.filter((p) => p.attrs.sleeve === 'short').length]].filter((o) => o[2])) : '',
    cat === 'shorts' ? facetBox('y', 'Style', [['standard', 'Grappling shorts'], ['hybrid', 'Hybrid (lined)'], ['compression', 'Compression / vale tudo']].map(([v, t]) => [v, t, items.filter((p) => p.attrs.style === v).length]).filter((o) => o[2])) : '',
    facetBox('b', 'Brand', [...brands.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([b, n]) => [b, b, n])),
  ].join('');
  const topCols = collections[cat].filter((c) => !c.brand).slice(0, 18);
  const crumbs = [['Home', '/'], [C.plural, `/${C.slug}/`]];
  const body = `${pageTop(`<h1>Compare ${h(C.plural)}</h1>`, `<p class="banner-lead">${items.length} ${h(lcPlural)} from ${st.brands.length} brands and ${st.stores} stores, with prices from ${priceUsd(st.min)}. Updated ${UPDATED_HUMAN}.</p>`, crumbs, items)}
<div class="chips">${topCols.map((c) => `<a class="chip" href="${u(c.path)}">${h(c.h1.replace(' ' + C.plural, '').replace(C.plural + ' ', ''))}</a>`).join('')}</div>
<div class="browse" id="browse" data-src="${u('/data/' + C.slug + '.json')}" data-max="${maxPrice}" data-type="${h(C.noun)}">
<aside class="filters" id="filters"><button class="btn ghost filters-toggle" type="button" aria-expanded="false" aria-controls="filters-body">Filters</button>
<div id="filters-body" class="filters-body">
<details class="facet" data-facet="pmax"><summary>Max price</summary><div class="facet-pop"><input type="range" name="pmax" min="0" max="${maxPrice}" step="5" value="${maxPrice}" aria-label="Maximum price"><output id="pmax-out">Any</output></div></details>
<fieldset class="facet facet-inline"><legend class="sr">Deals</legend><label class="opt pill"><input type="checkbox" name="sale" value="1"><span>On sale only</span></label><label class="opt pill"><input type="checkbox" name="multi" value="1"><span>Sold by 2+ stores</span></label></fieldset>
${facets}<button class="btn ghost" type="button" id="reset">Reset filters</button></div></aside>
<section class="results"><div class="results-bar"><span id="count">${items.length} products</span><label>Sort <select id="sort"><option value="pop">Most compared</option><option value="asc">Price: low to high</option><option value="desc">Price: high to low</option><option value="disc">Biggest discount</option></select></label></div>
<div class="grid" id="grid">${items.slice(0, 48).map(card).join('')}</div>
<button class="btn" id="more" type="button"${items.length > 48 ? '' : ' hidden'}>Show more</button></section></div>`;
  page(`/${C.slug}/`, layout({
    title: `${C.plural}: Compare Prices Across ${st.stores} Stores (${UPDATED.slice(0, 4)}) | ${cfg.name}`,
    desc: `Compare ${items.length} ${C.plural.toLowerCase()} from ${st.brands.slice(0, 5).map((b) => b[0]).join(', ')} and more. Lowest price today ${fmt(st.min)}, updated daily.`,
    path: `/${C.slug}/`, body, crumbs, crumbsInBanner: true,
  }));
}

// ---------- collection pages ----------
function collectionPage(col) {
  const C = CATEGORIES[col.cat];
  let items = col.sizeBucket
    ? col.items.map((p) => {
      const szHit = bestForSizeBucket(p, col.sizeBucket);
      if (!szHit) return p;
      const szDisc = szHit.compare > szHit.price ? Math.round((1 - szHit.price / szHit.compare) * 100) : 0;
      return { ...p, minUsd: szHit.usd, bestStore: szHit.store, bestCompare: szHit.compare, bestCurrency: szHit.currency, discount: szDisc, fewSizes: null };
    })
    : [...col.items];
  if (col.sort === 'price') items.sort((a, b) => a.minUsd - b.minUsd);
  else if (col.sort === 'discount') items.sort((a, b) => b.discount - a.discount);
  const st = statsFor(items);
  // Lower case for use inside a sentence, but brand names keep their own spelling ("Kingz BJJ gis").
  const lower = col.brand ? col.brand + col.h1.slice(col.brand.length).toLowerCase() : col.h1.toLowerCase();
  const lname = lower.replace(/\bbjj\b/g, 'BJJ').replace('ibjjf', 'IBJJF').replace(/\ba(\d)\b/g, 'A$1').replace(/\bf(\d)\b/g, 'F$1');
  const brandsTxt = st.brands.slice(0, 6).map(([b, n]) => `${b} (${n})`).join(', ');
  const cmpTxt = col.multi ? ` ${col.multi === items.length ? (items.length === 1 ? 'It is' : 'All are') : `${col.multi} ${col.multi === 1 ? 'is' : 'are'}`} in stock at 2 or more stores, so you can compare prices.` : '';
  const intro = `We track <strong>${items.length} ${h(lname)}</strong> from ${plural(st.brands.length, 'brand')} across ${plural(st.stores, 'store')}.${cmpTxt} The cheapest right now is the <a href="${u('/p/' + st.cheapest.slug + '/')}">${h(st.cheapest.title)}</a> at ${h(storeName(st.cheapest.bestStore))} for ${priceUsd(st.cheapest.minUsd)}; the median price is ${priceUsd(st.median)}.${st.sale.length ? ` ${st.sale.length} ${st.sale.length === 1 ? 'is' : 'are'} on sale today${st.deal ? `, the biggest discount being −${st.deal.discount}% on the <a href="${u('/p/' + st.deal.slug + '/')}">${h(st.deal.title)}</a>` : ''}.` : ''}`;
  const picks = [
    ['Cheapest', st.cheapest],
    st.deal ? ['Biggest discount', st.deal] : null,
    st.widest.stores.length > 1 ? ['Most stores', st.widest] : null,
  ].filter(Boolean);
  const faq = [
    [`What is the cheapest ${lname.replace(/s$/, '')} right now?`, `The ${st.cheapest.title} at ${storeName(st.cheapest.bestStore)}, from ${fmt(st.cheapest.minUsd)} (checked ${UPDATED_HUMAN}).`],
    [`How much do ${lname} cost?`, `Across the ${items.length} products we track, prices range from ${fmt(st.min)} to ${fmt(st.max)}, with a median of ${fmt(st.median)}.`],
    [`Which brands make ${lname}?`, `${brandsTxt}${st.brands.length > 6 ? ` and ${st.brands.length - 6} more` : ''}.`],
  ];
  if (st.deal) faq.push([`Are any ${lname} on sale?`, `Yes, ${st.sale.length} of them. The biggest discount today is ${st.deal.discount}% on the ${st.deal.title} at ${storeName(st.deal.bestStore)}.`]);
  const related = collections[col.cat].filter((c) => c !== col && (c.brand === col.brand || !col.brand)).slice(0, 14);
  const crumbs = [['Home', '/'], [C.plural, `/${C.slug}/`], [col.h1, col.path]];
  const top = items.filter(isCompared).slice(0, 10);
  const body = `${pageTop(`<h1>${h(col.h1)}</h1>`, `<p class="banner-lead">${items.length} products from ${plural(st.stores, 'store')}${col.multi ? ` · ${col.multi} compared across 2+ stores` : ''} · from ${priceUsd(st.min)} · updated ${UPDATED_HUMAN}</p>`, crumbs, items)}
<p class="lead">${intro}</p>${col.context ? `<p class="context">${h(col.context)}</p>` : ''}
<div class="picks">${picks.map(([label, p]) => `<a class="pick" href="${u('/p/' + p.slug + '/')}"><span class="pick-label">${label}</span>${p.image ? `<img src="${h(imgUrl(p.image, 160))}" alt="" loading="lazy" width="80" height="80">` : ''}<span class="pick-title">${h(p.title)}</span><span class="pick-price">${priceUsd(p.minUsd)} <small>at ${h(storeName(p.bestStore))}${fewTag(p)}</small></span></a>`).join('')}</div>
${top.length ? `<h2>Top ${top.length} compared</h2>${compareTable(top)}` : ''}
<h2>All ${items.length} ${h(lname)}</h2>${grid(items.slice(0, COL_LIMIT), col.sizeBucket || null)}${items.length > COL_LIMIT ? `<p class="see-all"><a class="btn" href="${u('/' + C.slug + '/')}${col.q ? '?' + h(col.q) : ''}">Browse all ${items.length} with filters</a></p>` : ''}
<h2>FAQ</h2><div class="faq">${faq.map(([q, a]) => `<details><summary>${h(q)}</summary><p>${h(a)}</p></details>`).join('')}</div>
${related.length ? `<h2>Related</h2><div class="chips">${related.map((c) => `<a class="chip" href="${u(c.path)}">${h(c.h1)}</a>`).join('')}</div>` : ''}`;
  const jsonld = [
    { '@context': 'https://schema.org', '@type': 'ItemList', name: col.h1, numberOfItems: items.length, itemListElement: items.slice(0, 30).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: abs('/p/' + p.slug + '/'), name: p.title })) },
  ];
  page(col.path, layout({
    // The title counts only real comparisons; a page without enough of them is kept for visitors but not indexed.
    title: col.indexable
      ? `${col.h1}: ${col.multi} Compared, from ${fmt(st.min)} (${UPDATED.slice(0, 4)}) | ${cfg.name}`
      : `${col.h1}: ${items.length} Products, from ${fmt(st.min)} | ${cfg.name}`,
    desc: col.indexable
      ? `${col.multi} ${lname} compared across 2 or more stores (${items.length} tracked in ${st.stores} stores). Cheapest: ${st.cheapest.title} at ${fmt(st.cheapest.minUsd)}. Prices updated daily.`
      : `${items.length} ${lname} from ${plural(st.stores, 'store')}, from ${fmt(st.min)}. Cheapest: ${st.cheapest.title}. Prices updated daily.`,
    path: col.path, body, jsonld, ogImage: st.cheapest.image, crumbs, crumbsInBanner: true,
    noindex: !col.indexable,
  }));
}

// ---------- product pages ----------
function sparkline(points) {
  if (!points || points.length < 2) return '';
  const vals = points.map((p) => p[1]);
  const min = Math.min(...vals), max = Math.max(...vals);
  const W = 320, H = 60, pad = 4;
  const x = (i) => pad + (i * (W - 2 * pad)) / (points.length - 1);
  const y = (v) => (max === min ? H / 2 : pad + ((max - v) * (H - 2 * pad)) / (max - min));
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[1]).toFixed(1)}`).join('');
  const low = points.reduce((a, b) => (b[1] < a[1] ? b : a));
  return `<div class="history"><h2>Price history</h2><svg viewBox="0 0 ${W} ${H}" class="spark" role="img" aria-label="Lowest price over time"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2"/></svg>
<p class="small">Lowest price we have recorded: ${priceUsd(low[1])} on ${low[0]}. Tracking since ${points[0][0]}.</p></div>`;
}

// "Lowest price in the last 30 days", from our own daily record (lowest in-stock price in USD, one point a day).
// Shown only with at least 7 days recorded in the window, so the figure means something.
function lowest30(p) {
  const from = new Date(Date.parse(UPDATED + 'T00:00:00Z') - 29 * 864e5).toISOString().slice(0, 10);
  const pts = (history[p.slug] || []).filter(([d]) => d >= from && d <= UPDATED);
  if (pts.length < 7) return '';
  const low = pts.reduce((a, b) => (b[1] < a[1] ? b : a));
  const day = new Date(low[0] + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  return `<p class="low30">Lowest price in the last 30 days: <strong>${priceUsd(low[1])}</strong> (${low[0] === UPDATED ? 'today' : day}) · Today: ${priceUsd(p.minUsd)}</p>`;
}

function productPage(p) {
  const C = CATEGORIES[p.cat];
  const live = p.listings.filter((l) => l.inStock);
  const out = p.listings.filter((l) => !l.inStock);
  const best = live[0];
  const savings = p.maxUsd > p.minUsd ? Math.round((1 - p.minUsd / p.maxUsd) * 100) : 0;
  const specs = [
    ['Brand', `<a href="${u('/brands/' + slugify(p.brand) + '/')}">${h(p.brand)}</a>`],
    ['Category', `<a href="${u('/' + C.slug + '/')}">${h(C.plural)}</a>`],
    ['For', { men: 'Men / unisex', women: 'Women', kids: 'Kids' }[p.audience]],
    live.length > 1 ? ['Price range', `${priceUsd(p.minUsd)} – ${priceUsd(p.maxUsd)} (${plural(live.length, 'offer')} in stock)`] : null,
    p.attrs.gsm ? ['Fabric weight', `${p.attrs.gsm} gsm`] : null,
    p.attrs.weave ? ['Weave', COLOR_NAME(p.attrs.weave)] : null,
    p.attrs.ibjjf ? ['IBJJF', p.cat === 'gi' ? 'Described as IBJJF compliant' : 'Ranked / IBJJF'] : null,
    p.attrs.light ? ['Weight class', 'Lightweight'] : null,
    p.attrs.sleeve ? ['Sleeve', p.attrs.sleeve === 'long' ? 'Long sleeve' : 'Short sleeve'] : null,
    p.attrs.style ? ['Style', { standard: 'Grappling shorts', hybrid: 'Hybrid (lined)', compression: 'Compression / vale tudo' }[p.attrs.style]] : null,
    // With several offers these are the colours and sizes of all of them together, not of the best price.
    p.colors.length ? [live.length > 1 ? 'Colours (all offers)' : 'Colours', p.colors.map((c) => `${swatch(c)} ${COLOR_NAME(c)}`).join(' &nbsp;')] : null,
    p.buckets.length ? [live.length > 1 ? 'Sizes in stock (all offers)' : 'Sizes in stock', sortSizes(p.buckets).join(', ')] : null,
  ].filter(Boolean);
  // Colour and sizes of the best offer itself, shown with its price.
  const bestColour = best.colors.length ? best.colors.map(COLOR_NAME).join(' / ') : best.colorLabel || '';
  const bestSizes = offerSizes(best);
  const sizesTxt = bestSizes.length > 2 ? `sizes ${bestSizes.slice(0, 14).join(', ')}` : bestSizes.length ? onlyText(bestSizes) : '';
  const variant = [bestColour ? h(bestColour) : '', bestSizes.length > 2 ? h(sizesTxt) : sizesTxt ? `<strong>${h(sizesTxt)}</strong>` : ''].filter(Boolean).join(' · ');
  const rowVarsFor = (l) => {
    if (Array.isArray(l.sv) && l.sv.length) {
      return l.sv.map((v) => [v[0], v[1], v[2], v[3], v[4], outLink({ store: l.store, url: v[5] || l.url })]);
    }
    return l.sizes.map((sz) => [sizeBucket(p.cat, sz) || sz, sz, l.price, l.usd, l.compare || 0, outLink(l)]);
  };
  const rows = (ls, inStock) => ls.map((l) => `<tr class="${inStock ? '' : 'oos'}${inStock && l === best ? ' best' : ''}" data-offer-row data-instock="${inStock ? '1' : '0'}" data-store-name="${h(storeName(l.store))}" data-store-cur="${h(l.currency)}" data-colors="${h(l.colors.join(','))}" data-def-nat="${l.price}" data-def-usd="${l.usd}" data-def-cmp="${l.compare || 0}" data-def-url="${h(outLink(l))}" data-def-color="${h(l.colorLabel || '')}" data-def-sizes="${h(l.sizes.slice(0, 14).join(' · '))}" data-variants="${h(JSON.stringify(inStock ? rowVarsFor(l) : []))}">
<td data-label="Store"><strong>${h(storeName(l.store))}</strong><span class="small">${h(stores[l.store]?.country || '')}</span></td>
<td data-label="Colour">${l.colors.map(swatch).join('')} ${h(l.colorLabel)}</td>
<td data-label="Price" data-row-price><strong data-amt="${l.price}" data-cur="${h(l.currency)}">${fmt(l.price, l.currency)}</strong>${l.compare ? ` <s data-amt="${l.compare}" data-cur="${h(l.currency)}">${fmt(l.compare, l.currency)}</s>` : ''}<span class="approx small"${l.currency === 'USD' ? ' hidden' : ''}>≈ ${priceUsd(l.usd)}</span></td>
<td data-label="Sizes" class="small" data-row-sizes>${inStock ? h(l.sizes.slice(0, 14).join(' · ')) || '—' : 'Out of stock'}</td>
<td><a class="btn${inStock && l === best ? '' : ' ghost'}" data-row-deal href="${h(outLink(l))}" target="_blank" rel="sponsored nofollow noopener">${inStock ? 'View deal' : 'Check'}</a></td></tr>`).join('');
  const similar = byCat[p.cat].filter((q) => q.slug !== p.slug && q.audience === p.audience).sort((a, b) => Math.abs(a.minUsd - p.minUsd) - Math.abs(b.minUsd - p.minUsd)).slice(0, 8);
  const sameBrand = byCat[p.cat].filter((q) => q.slug !== p.slug && q.brand === p.brand).slice(0, 4);
  const cols = (memberOf.get(p.slug) || [])
    .slice()
    .sort((a, b) => Number(Boolean(b.indexable)) - Number(Boolean(a.indexable)) || (b.multi || 0) - (a.multi || 0))
    .slice(0, 10);
  const pdpGuide = p.cat === 'gi'
    ? { path: '/guides/bjj-gi-size-chart/', label: '3D BJJ Gi Size Calculator' }
    : { path: '/guides/no-gi-gear-guide/', label: 'Interactive No-Gi Kit Builder' };
  const summary = `The ${h(p.title)} is listed by ${plural(p.stores.length, 'store')} we track. The best price today is ${priceNative(best.price, best.currency)} at ${h(storeName(best.store))}${p.fewSizes ? ` (${bestColour ? `${h(bestColour)}, ` : ''}${h(onlyText(p.fewSizes))})` : ''}${savings >= 5 ? `, ${savings}% less than the most expensive in-stock offer` : ''}${p.discount >= 5 ? `, and ${p.discount}% below its regular price` : ''}.`;
  const liveStores = liveStoreCount(p);
  const liveMerchants = liveMerchantCount(p);
  const isIndexablePdp = liveMerchants >= 2;
  const sortedBuckets = sortSizes(p.buckets);
  const pdpSizePills = sortedBuckets.length > 1
    ? `<div class="pdp-filter-row" data-ui><span class="pdp-filter-lbl">Size in stock:</span><button type="button" class="pdp-pill on" data-pdp-size="all">All sizes</button>${sortedBuckets.map((b) => `<button type="button" class="pdp-pill" data-pdp-size="${h(b)}">${h(b)}</button>`).join('')}</div>`
    : '';
  const pdpColorPills = p.colors.length > 1
    ? `<div class="pdp-filter-row" data-ui><span class="pdp-filter-lbl">Colour:</span><button type="button" class="pdp-pill on" data-pdp-color="all">All colours</button>${p.colors.map((c) => `<button type="button" class="pdp-pill" data-pdp-color="${h(c)}">${swatch(c)} ${h(COLOR_NAME(c))}</button>`).join('')}</div>`
    : '';
  // Short facts under the title and the low/high bar repeat, for the eye, what the page says below (data-ui).
  const facts = [
    isIndexablePdp ? [`${liveStores} stores compared`, 'good'] : [`${plural(liveStores, 'store')} in stock`, ''],
    [{ men: 'Men / unisex', women: 'Women', kids: 'Kids' }[p.audience], ''],
    p.attrs.weave ? [`${COLOR_NAME(p.attrs.weave)} weave`, ''] : null,
    p.attrs.gsm ? [`${p.attrs.gsm} gsm`, ''] : null,
    p.attrs.ibjjf ? ['IBJJF', ''] : null,
    p.attrs.light ? ['Lightweight', ''] : null,
    p.attrs.sleeve ? [p.attrs.sleeve === 'long' ? 'Long sleeve' : 'Short sleeve', ''] : null,
    p.discount >= 5 && !p.oneSizeDeal ? [`−${p.discount}% today`, 'sale'] : null,
  ].filter((f) => f && f[0]);
  const rangeBar = live.length > 1 && p.maxUsd > p.minUsd
    ? `<div class="range-box" data-ui><span class="range-labels"><span>Low <b>${priceUsd(p.minUsd)}</b></span><span>High <b>${priceUsd(p.maxUsd)}</b></span></span><span class="range-bar"></span></div>` : '';
  const histFrom = new Date(Date.parse(UPDATED + 'T00:00:00Z') - 29 * 864e5).toISOString().slice(0, 10);
  const histPts30 = (history[p.slug] || []).filter(([d]) => d >= histFrom && d <= UPDATED);
  const low30Val = histPts30.length >= 7 ? Math.min(...histPts30.map((pt) => pt[1])) : null;
  const prodReviews = reviewsData.products?.[p.slug] || null;
  const verdict = computeScoutValueVerdict({
    minUsd: p.minUsd,
    maxUsd: p.maxUsd,
    savingPct: savings,
    retailSalePct: p.discount || 0,
    storeCount: liveStores,
    low30dUsd: low30Val,
    has30dLow: histPts30.length >= 7
  });
  const communityHtml = renderCommunitySection({
    siteId: 'grapplescout',
    siteName: cfg.name,
    slug: p.slug,
    verdict,
    productReviews: prodReviews,
    apiUrl: cfg.communityApiUrl || '',
    useDataUi: true
  });
  const body = `<div class="product"><div class="product-media">${p.image ? `<img src="${h(imgUrl(p.image, 800))}" alt="${h(p.title)}" width="800" height="800">` : ''}</div>
<div class="product-info"><div class="card-brand">${h(p.brand)}<span data-ui> · ${h(C.plural)}</span></div><h1>${h(p.title)}</h1>
<div class="facts" data-ui>${facts.map(([t, cls]) => `<span class="fact${cls ? ' ' + cls : ''}">${h(t)}</span>`).join('')}</div>
<div class="best-box"><span class="small best-label" id="best-label">Best price today</span><div class="best-price" id="best-price">${priceNative(best.price, best.currency)} <span class="approx"${best.currency === 'USD' ? ' hidden' : ''}>≈ ${priceUsd(best.usd)}</span></div>
<div class="small" id="best-store">at <strong>${h(storeName(best.store))}</strong>${best.compare ? ` · was ${priceNative(best.compare, best.currency)}` : ''}</div>
<div class="small best-variant" id="best-variant" data-def-variant="${h(variant)}"${variant ? '' : ' hidden'}>${variant ? `This price: ${variant}` : ''}</div>
<a class="btn big" id="best-cta" href="${h(outLink(best))}" target="_blank" rel="sponsored nofollow noopener">View deal at ${h(storeName(best.store))}</a></div>
${rangeBar}${isIndexablePdp ? lowest30(p) : ''}<p class="summary">${summary}</p>
<dl class="specs">${specs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></div></div>
<section class="offers-card"><h2>Compare prices (${plural(p.listings.length, 'offer')})</h2>
${pdpSizePills || pdpColorPills ? `<div class="pdp-filters" data-pdp-filters>${pdpSizePills}${pdpColorPills}</div>` : ''}
<div class="table-wrap"><table class="offers"><thead><tr><th>Store</th><th>Colour</th><th>Price</th><th>Sizes in stock</th><th><span class="sr" data-ui>Link</span></th></tr></thead><tbody id="offers-tbody">${rows(live, true)}${rows(out, false)}<tr id="offers-empty" hidden><td colspan="5" class="small">No store currently has that exact size and colour combination in stock. <button type="button" class="pdp-pill" id="pdp-reset">Show all offers</button></td></tr></tbody></table></div>
<p class="small muted">Prices as listed by each store on ${UPDATED_HUMAN}, before shipping and local taxes. Converted prices are approximate.</p></section>
${communityHtml}
${sparkline(history[p.slug])}
${cols.length ? `<h2>Compare with</h2><div class="chips">${cols.map((c) => `<a class="chip" href="${u(c.path)}">${h(c.h1)}</a>`).join('')}<a class="chip" href="${u(pdpGuide.path)}">${h(pdpGuide.label)}</a></div>` : `<h2>Sizing &amp; Buying Guide</h2><div class="chips"><a class="chip" href="${u(pdpGuide.path)}">${h(pdpGuide.label)}</a><a class="chip" href="${u('/' + C.slug + '/')}">All ${h(C.plural)}</a></div>`}
${similar.length ? `<h2>Similar price</h2>${grid(similar)}` : ''}
${sameBrand.length ? `<h2>More from ${h(p.brand)}</h2>${grid(sameBrand)}` : ''}`;
  const pdpDesc = isIndexablePdp
    ? `Compare prices for the ${p.title} at ${liveStores} stores. Best price today: about ${fmt(Math.round(p.minUsd))} at ${storeName(best.store)}. ${p.colors.length ? 'Colours: ' + p.colors.map(COLOR_NAME).join(', ') + '. ' : ''}Updated daily.`
    : `Compare prices for the ${p.title}. Best price today: ${fmt(best.price, best.currency)} at ${storeName(best.store)}. ${p.colors.length ? 'Colours: ' + p.colors.map(COLOR_NAME).join(', ') + '. ' : ''}Updated daily.`;
  const jsonld = isIndexablePdp ? [{
    '@context': 'https://schema.org', '@type': 'Product', name: p.title, sku: p.slug, description: pdpDesc,
    brand: { '@type': 'Brand', name: p.brand }, image: p.image ? [imgUrl(p.image, 800)] : undefined,
    category: C.plural, url: abs(`/p/${p.slug}/`),
    ...buildProductReviewSchema(prodReviews),
    offers: {
      '@type': 'AggregateOffer', priceCurrency: 'USD',
      lowPrice: round2(Math.min(...live.map((l) => l.usd))), highPrice: round2(Math.max(...live.map((l) => l.usd))),
      offerCount: live.length, availability: 'https://schema.org/InStock', url: abs(`/p/${p.slug}/`),
      offers: live.slice(0, 15).map((l) => ({
        '@type': 'Offer', price: round2(l.price), priceCurrency: l.currency,
        availability: 'https://schema.org/InStock', url: outLink(l),
        seller: { '@type': 'Organization', name: storeName(l.store) },
      })),
    },
  }] : [];
  page(`/p/${p.slug}/`, layout({
    title: isIndexablePdp
      ? `${p.title}: from ${fmt(Math.round(p.minUsd))} (${liveStores} stores compared) | ${cfg.name}`
      : `${p.title}: ${fmt(best.price, best.currency)} at ${storeName(best.store)} | ${cfg.name}`,
    desc: pdpDesc,
    path: `/p/${p.slug}/`, body, jsonld, ogImage: p.image,
    noindex: !isIndexablePdp,
    crumbs: [['Home', '/'], [C.plural, `/${C.slug}/`], [p.title, `/p/${p.slug}/`]],
  }));
}

// ---------- other pages ----------
// "Up to X% cheaper": the real gap for the very same item, i.e. the same colour, in stock at two or more stores.
// Comparing a clearance colour at one store with another colour at full price elsewhere would overstate it.
// X is the 90th percentile of those gaps, rounded down to 5%, so a handful of odd listings cannot drive it.
function headlineSaving() {
  const spreads = [];
  for (const p of products) {
    const byColour = new Map();
    for (const l of p.listings) {
      if (!l.inStock || !l.colors.length) continue;
      const k = [...l.colors].sort().join('/');
      const best = byColour.get(k) || new Map();
      best.set(l.store, Math.min(best.get(l.store) ?? Infinity, l.usd));
      byColour.set(k, best);
    }
    let gap = 0;
    for (const perStore of byColour.values()) {
      if (perStore.size < 2) continue;
      const v = [...perStore.values()];
      gap = Math.max(gap, 1 - Math.min(...v) / Math.max(...v));
    }
    if (gap > 0) spreads.push(gap);
  }
  spreads.sort((a, b) => a - b);
  return spreads.length ? Math.floor((spreads[Math.floor(spreads.length * 0.9)] * 100) / 5) * 5 : 0;
}

function homePage() {
  const deals = products.filter((p) => p.discount >= 20 && p.stores.length >= 1 && !p.oneSizeDeal).sort((a, b) => score(b) - score(a)).slice(0, 8);
  const compared = [...products].filter((p) => p.stores.length >= 3).sort((a, b) => score(b) - score(a)).slice(0, 8);
  const totalPrices = products.reduce((n, p) => n + p.listings.length, 0);
  const upTo = headlineSaving();
  const catTiles = Object.entries(CATEGORIES).map(([cat, C]) => {
    const it = byCat[cat];
    if (!it.length) return '';
    const st = statsFor(it);
    return `<a class="cat-tile" href="${u('/' + C.slug + '/')}"><span class="tile-icon t-${cat}">${icon(cat)}</span><span class="tile-text"><strong>${h(C.plural)}</strong><span>${it.length} products · from ${priceUsd(st.min)}</span></span>${icon('arrow', 'tile-arrow')}</a>`;
  }).join('');
  const popular = ['/gis/white/', '/gis/ibjjf-approved/', '/gis/lightweight/', '/gis/under-100/', '/gis/women/', '/gis/kids/', '/gis/size-a2/', '/rash-guards/long-sleeve/', '/rash-guards/ranked/', '/shorts/hybrid/', '/spats/women/', '/belts/kids/'].filter((p) => collectionPaths.has(p));
  const colByPath = new Map(allCollections.map((c) => [c.path, c]));
  const topBrands = Object.entries(products.reduce((m, p) => ((m[p.brand] = (m[p.brand] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]).slice(0, 18).map(([b]) => b);
  const marqueeRow = (hidden) => `<div class="marquee-row"${hidden ? ' aria-hidden="true"' : ''}>${topBrands.map((b) => `<a href="${u('/brands/' + slugify(b) + '/')}"${hidden ? ' tabindex="-1"' : ''}>${h(b)}</a>`).join('<span class="dot">●</span>')}<span class="dot">●</span></div>`;
  const giStats = statsFor(byCat.gi);
  const nogi = [...byCat.rashguard, ...byCat.shorts, ...byCat.spats];
  const nogiStats = statsFor(nogi);
  const stat = (n, label) => `<div><strong data-count="${n}">${n.toLocaleString('en-US')}</strong><span>${label}</span></div>`;
  // The hero search box is a second entry to the same search as the header (src/app.js): it holds no text of its own.
  const body = `<section class="hero">${heroMedia()}
<span class="eyebrow">Prices checked every day · ${storeCount} stores · ${brandList.length} brands</span>
<h1>Same gi. Different store.<br><span class="hl">Up to ${upTo}% cheaper.</span></h1>
<p class="hero-lead">We compare ${totalPrices.toLocaleString('en-US')} prices on BJJ gis, rash guards, grappling shorts and spats so you never pay full price for your gear.</p>
<form class="search hero-search" role="search">${icon('search', 'search-ico')}<input type="search" placeholder="Search a gi, rash guard or brand…" autocomplete="off" aria-label="Search products"><button class="btn" type="submit">Search</button><div class="q-res" hidden></div></form>
<div class="hero-cta"><a class="pill-link" href="${u('/gis/')}">Compare gis</a><a class="pill-link" href="${u('/rash-guards/')}">Compare no-gi gear</a></div>
<div class="hero-stats">${stat(products.length, 'products')}${stat(totalPrices, 'prices checked')}${stat(storeCount, 'stores')}${stat(brandList.length, 'brands')}</div>
</section>
<section class="marquee bleed" aria-label="Brands we compare"><div class="marquee-track">${marqueeRow(false)}${marqueeRow(true)}</div></section>
<section class="split">
<a class="split-tile" href="${u('/gis/')}"><span class="tile-icon t-gi">${icon('gi')}</span><span class="tile-text"><span class="eyebrow">Gi</span><strong>Kimonos for training and competition</strong><span>${byCat.gi.length} gis compared, from ${priceUsd(giStats.min)}</span><span class="tile-cta">Find your gi →</span></span></a>
<a class="split-tile" href="${u('/rash-guards/')}"><span class="tile-icon t-rashguard">${icon('rashguard')}</span><span class="tile-text"><span class="eyebrow">No-Gi</span><strong>Rash guards, shorts and spats</strong><span>${nogi.length.toLocaleString('en-US')} products compared, from ${priceUsd(nogiStats.min)}</span><span class="tile-cta">Gear up →</span></span></a>
</section>
<h2>Shop by category</h2><div class="cat-tiles">${catTiles}</div>
<section class="how"><div class="how-step"><span class="how-n">1</span><strong>We check ${storeCount} stores every day</strong><span>Brand stores and retailers from the US, UK, Europe, Canada, Australia and New Zealand.</span></div>
<div class="how-step"><span class="how-n">2</span><strong>We match the same product</strong><span>The same gi sold by several stores is grouped, so every offer sits side by side.</span></div>
<div class="how-step"><span class="how-n">3</span><strong>You pick the best deal</strong><span>The cheapest in-stock offer always comes first, with the sizes each store has left.</span></div></section>
<h2>Popular comparisons</h2><div class="chips">${popular.map((p) => `<a class="chip" href="${u(p)}">${h(colByPath.get(p).h1)}</a>`).join('')}</div>
${deals.length ? `<h2>Today's best deals <a class="more" href="${u('/deals/')}">All deals →</a></h2>${grid(deals)}` : ''}
${renderNewsletterBand({ siteId: 'grapplescout', siteName: cfg.name, sportLabel: 'BJJ gi and no-gi', apiUrl: cfg.communityApiUrl || '', hasZones: false, variant: 'home', containerClass: 'nl-home-inner', dealStats: nlDealStats })}
${compared.length ? `<h2>Most compared</h2>${grid(compared)}` : ''}
<h2>Buying guides</h2><div class="guides">${GUIDES.map(guideCard).join('')}</div>`;
  page('/', layout({
    title: `${cfg.name}: Compare BJJ Gi, Rash Guard & No-Gi Prices (${storeCount} Stores)`,
    desc: `Compare prices on ${products.length.toLocaleString('en-US')} BJJ gis, rash guards, grappling shorts, spats and belts from ${storeCount} stores. Updated daily.`,
    path: '/', body,
    jsonld: [
      { '@context': 'https://schema.org', '@type': 'WebSite', name: cfg.name, alternateName: 'Grapple Scout', url: abs('/'), inLanguage: 'en', potentialAction: { '@type': 'SearchAction', target: `${abs('/gis/')}?q={search_term_string}`, 'query-input': 'required name=search_term_string' } },
      // The entity behind the site, for search engines and AI answers. sameAs only once real profiles exist.
      { '@context': 'https://schema.org', '@type': 'Organization', name: cfg.name, url: abs('/'), logo: abs('/logo.png'), description: cfg.tagline, email: cfg.contactEmail },
    ],
  }));
}

function dealsPage() {
  const items = products.filter((p) => p.discount >= 15 && !p.oneSizeDeal).sort((a, b) => b.discount - a.discount || score(b) - score(a));
  const sections = Object.entries(CATEGORIES).map(([cat, C]) => {
    const it = items.filter((p) => p.cat === cat).slice(0, 12);
    return it.length ? `<h2>${h(C.plural)} on sale <a class="more" href="${u('/' + C.slug + '/on-sale/')}">See all →</a></h2>${grid(it)}` : '';
  }).join('');
  page('/deals/', layout({
    title: `BJJ Gear Deals Today: ${items.length} Discounts on Gis & No-Gi Gear | ${cfg.name}`,
    desc: `${items.length} BJJ gis, rash guards, shorts and spats currently discounted by 15% or more. Checked ${UPDATED_HUMAN}.`,
    path: '/deals/', crumbs: [['Home', '/'], ['Deals', '/deals/']],
    crumbsInBanner: true,
    body: `${pageTop('<h1>BJJ gear deals today</h1>', `<p class="banner-lead">${items.length} products discounted by at least 15% at one or more stores, checked ${UPDATED_HUMAN}.</p>`, [['Home', '/'], ['Deals', '/deals/']], items)}${renderNewsletterBand({ siteId: 'grapplescout', siteName: cfg.name, sportLabel: 'BJJ gi and no-gi', apiUrl: cfg.communityApiUrl || '', hasZones: false, variant: 'deals', dealStats: nlDealStats })}${sections}`,
  }));
}

function brandsPages() {
  const rows = brandList.map((b) => {
    const it = products.filter((p) => p.brand === b);
    return `<a class="brand-row" href="${u('/brands/' + slugify(b) + '/')}"><strong>${h(b)}</strong><span class="small">${it.length} products · from ${priceUsd(Math.min(...it.map((p) => p.minUsd)))}</span></a>`;
  }).join('');
  page('/brands/', layout({ title: `BJJ Brands: Compare ${brandList.length} Gi & No-Gi Brands | ${cfg.name}`, desc: `Every BJJ and grappling brand we track, with product counts and lowest prices.`, path: '/brands/', crumbs: [['Home', '/'], ['Brands', '/brands/']], body: `<h1>Brands</h1><div class="brand-list">${rows}</div>` }));
  for (const b of brandList) {
    const it = products.filter((p) => p.brand === b).sort((a, c) => score(c) - score(a));
    const cols = allCollections.filter((c) => c.brand === b);
    const sections = Object.entries(CATEGORIES).map(([cat, C]) => {
      const x = it.filter((p) => p.cat === cat);
      return x.length ? `<h2>${h(b)} ${h(C.plural)} (${x.length})</h2>${grid(x.slice(0, 24))}${x.length > 24 ? `<p><a href="${u('/' + C.slug + '/' + slugify(b) + '/')}">See all ${x.length} →</a></p>` : ''}` : '';
    }).join('');
    const st = statsFor(it);
    const multi = it.filter(isCompared).length;
    const indexable = it.length >= cfg.minCollectionSize && multi >= MIN_COMPARED;
    page(`/brands/${slugify(b)}/`, layout({
      title: indexable ? `${b} Prices: ${multi} Products Compared | ${cfg.name}` : `${b}: ${it.length} Products, from ${fmt(st.min)} | ${cfg.name}`,
      desc: indexable
        ? `Compare prices for ${multi} ${b} products sold by 2 or more stores (${it.length} tracked in ${st.stores} stores), from ${fmt(st.min)}. Updated daily.`
        : `${it.length} ${b} products from ${plural(st.stores, 'store')}, from ${fmt(st.min)}. Updated daily.`,
      path: `/brands/${slugify(b)}/`, crumbs: [['Home', '/'], ['Brands', '/brands/'], [b, `/brands/${slugify(b)}/`]],
      noindex: !indexable,
      body: `<h1>${h(b)}</h1><p class="lead">${it.length} ${h(b)} products tracked across ${plural(st.stores, 'store')}, from ${priceUsd(st.min)}.${multi ? ` ${multi} ${multi === 1 ? 'is' : 'are'} in stock at 2 or more stores.` : ''}</p>${cols.length ? `<div class="chips">${cols.map((c) => `<a class="chip" href="${u(c.path)}">${h(c.h1)}</a>`).join('')}</div>` : ''}${sections}`,
    }));
  }
}

const humanDate = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
function guidePages() {
  const link = (p, text) => (collectionPaths.has(p) || !/^\/(gis|rash-guards|shorts|spats|belts)\/.+/.test(p) ? `<a href="${u(p)}">${h(text)}</a>` : h(text));
  const topGuideBrands = brandList
    .map((b) => {
      const it = products.filter((p) => p.brand === b);
      const multi = it.filter(isCompared).length;
      return { name: b, slug: slugify(b), multi, indexable: it.length >= cfg.minCollectionSize && multi >= MIN_COMPARED };
    })
    .filter((b) => b.indexable)
    .sort((a, b) => b.multi - a.multi);
  const guideCats = Object.values(CATEGORIES).map((c) => ({ path: `/${c.slug}/`, plural: c.plural }));
  for (const g of GUIDES) {
    const hubHtml = renderGuideTierHub({
      currentSlug: g.slug,
      allGuides: GUIDES,
      categories: guideCats,
      collections: allCollections,
      topBrands: topGuideBrands,
      basePrefix: BASE,
      chipStyle: 'chip'
    });
    const faqHtml = Array.isArray(g.faqs) && g.faqs.length
      ? `<section class="gl-faq-wrap"><h2>Frequently Asked Questions</h2>${g.faqs.map(([q, a]) => `<details class="gl-faq-item"><summary>${h(q)}</summary><p>${h(a)}</p></details>`).join('')}</section>`
      : '';
    const gJsonLd = [{ '@context': 'https://schema.org', '@type': 'Article', headline: g.title, datePublished: g.published, dateModified: g.updated, author: { '@type': 'Organization', name: cfg.name } }];
    if (Array.isArray(g.faqs) && g.faqs.length) {
      gJsonLd.push({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: g.faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } }))
      });
    }
    page(`/guides/${g.slug}/`, layout({
      title: `${g.title} | ${cfg.name}`, desc: g.desc, path: `/guides/${g.slug}/`,
      crumbs: [['Home', '/'], ['Guides', '/guides/'], [g.h1, `/guides/${g.slug}/`]],
      crumbsInBanner: true,
      hasGuideLab: true,
      body: `${pageTop(`<h1>${h(g.h1)}</h1>`, `<p class="banner-lead">Interactive 3D Sizing Guide · Updated ${humanDate(g.updated)}</p>`, [['Home', '/'], ['Guides', '/guides/'], [g.h1, `/guides/${g.slug}/`]])}<article class="prose">${injectGuideNewsletter(g.body({ link }), renderNewsletterBand({ siteId: 'grapplescout', siteName: cfg.name, sportLabel: 'BJJ gi and no-gi', apiUrl: cfg.communityApiUrl || '', hasZones: false, variant: 'guide', dealStats: nlDealStats }))}${hubHtml}${faqHtml}</article>`,
      jsonld: gJsonLd,
    }));
  }
  page('/guides/', layout({ title: `BJJ Buying Guides | ${cfg.name}`, desc: 'Interactive gi size chart, how to choose a BJJ gi and what to wear for no-gi.', path: '/guides/', crumbs: [['Home', '/'], ['Guides', '/guides/']], crumbsInBanner: true, body: `${pageTop('<h1>Buying guides</h1>', '<p class="banner-lead">Interactive 3D sizing tools, fabrics, competition rules and what to wear for no-gi.</p>', [['Home', '/'], ['Guides', '/guides/']])}<div class="guides">${GUIDES.map(guideCard).join('')}</div>` }));
}

function infoPages() {
  // Stores that could not be read today stay listed, with the date of their last good download, instead of vanishing.
  const ok = (s) => s.listings > 0;
  const rows = [...catalog.stores].sort((a, b) => Number(ok(b)) - Number(ok(a))).map((s) => {
    const n = products.filter((p) => p.stores.includes(s.id)).length;
    const last = s.fetchedAt || s.lastOk;
    return `<tr${ok(s) ? '' : ' class="muted"'}><td><a href="${h(outLink({ store: s.id, url: `https://${s.domain}/` }))}" target="_blank" rel="${affiliates[s.id]?.linkTemplate ? 'sponsored nofollow noopener' : 'nofollow noopener'}">${h(s.name)}</a></td><td>${h(s.country)}</td><td>${h(s.currency)}</td><td>${ok(s) ? n : '0 (not available today)'}</td><td>${last ? last.slice(0, 10) : '—'}</td></tr>`;
  }).join('');
  const down = catalog.stores.filter((s) => !ok(s)).length;
  page('/stores/', layout({ title: `Stores We Track | ${cfg.name}`, desc: `The ${storeCount} BJJ stores whose prices we check every day.`, path: '/stores/', crumbs: [['Home', '/'], ['Stores', '/stores/']], body: `<h1>Stores we track</h1><p class="lead">We read each store's public product catalogue every day and keep the price, stock and sizes of every BJJ gi, rash guard, pair of shorts, spats and belt.${down ? ` ${plural(down, 'store')} could not be read on the last check: ${down === 1 ? 'it is' : 'they are'} shown at the bottom with the date of the last successful check.` : ''}</p><div class="table-wrap"><table class="cmp"><thead><tr><th>Store</th><th>Country</th><th>Currency</th><th>Products</th><th>Last successful check</th></tr></thead><tbody>${rows}</tbody></table></div>` }));
  const mailto = `<a href="mailto:${h(cfg.contactEmail)}">${h(cfg.contactEmail)}</a>`;
  page('/about/', layout({
    title: `About ${cfg.name}: How We Compare Prices`, desc: `Who runs ${cfg.name}, how prices are collected, matched and ranked, how the site is funded, and how to report a wrong price.`, path: '/about/', crumbs: [['Home', '/'], ['About', '/about/']],
    body: `<article class="prose"><h1>About ${h(cfg.name)}</h1>
<h2 id="who-we-are">Who we are</h2><p>${h(cfg.name)} is run by the ${h(cfg.name)} team, BJJ practitioners who got tired of opening twenty tabs to find the best price on a gi.</p>
<h2>Where the prices come from</h2><p>Every day we read the public product catalogue of ${storeCount} BJJ brands and retailers. For each product we keep the current price, the regular price when it is on sale, which sizes are in stock, and the colours.</p>
<h2>How products are matched</h2><p>The same gi is often sold by the brand and by several retailers under slightly different names. We match listings by brand, model, category and cut (men's, women's, kids) so you can see every offer side by side.</p>
<h2>How offers are ranked</h2><p>The cheapest in-stock offer always comes first. Prices in other currencies are converted with the European Central Bank reference rate of the day (${h(catalog.ratesDate || UPDATED)}). Shipping costs and import taxes are not included, so check the final price on the store's checkout page.</p>
<h2 id="how-we-make-money">How we make money</h2><p>Some links are affiliate links: if you buy after clicking, the store may pay us a commission at no extra cost to you. This never changes the order of offers or which product is shown as cheapest.</p>
<h2 id="corrections">Spotted a wrong price?</h2><p>Prices change fast and stores sometimes update their catalogue late. If you see a wrong price, a dead link or a product in the wrong place, email us at ${mailto} and we will fix it within 24 hours.</p>
<h2 id="contact">Contact</h2><p>For any other question, including questions from brands and stores, email us at ${mailto}.</p></article>`,
  }));
}

// Privacy policy. Keep it true to the code: no cookies, no accounts, no forms, and only the cookieless Cloudflare Web
// Analytics counter (CF_BEACON); the only browser storage is the chosen currency (localStorage, see src/app.js).
// Change POLICY_DATE whenever the text changes.
const POLICY_DATE = 'December 23, 2026';
function privacyPage() {
  page('/privacy/', layout({
    title: `Privacy Policy | ${cfg.name}`,
    desc: `${cfg.name} uses no cookies and no accounts, and counts visits with a cookieless tool. How optional newsletters, ratings, and store links work.`,
    path: '/privacy/', crumbs: [['Home', '/'], ['Privacy', '/privacy/']],
    body: `<article class="prose"><h1>Privacy policy</h1>
<p class="small">Last updated: ${POLICY_DATE}</p>
<h2>The short version</h2>
<p>${h(cfg.name)} has no cookies, no advertising scripts and no user accounts. We count visits with Cloudflare Web Analytics, a tool that uses no cookies, does not identify you and does not follow you from one site to another. We only receive personal data if you explicitly sign up for our weekly newsletter or voluntarily post a gear rating/review.</p>
${renderPrivacyCommunitySection(cfg.name)}
<h2>Search, filters and currency</h2>
<p>Search and filters run entirely in your browser: the product list is downloaded as a file and filtered on your device, so what you type is never sent to us. Your filter choices are written into the page address so you can share or bookmark a filtered list.</p>
<p>The currency you pick (USD, EUR, GBP, CAD or AUD) is remembered in your browser's local storage so the next page opens in the same currency. It stays on your device and is never sent to us. If you never pick one, the currency is guessed from your browser's language setting, also on your device. You can clear it at any time by clearing this site's data in your browser.</p>
<h2>Visitor statistics</h2>
<p>To know how many people use the site and which pages are useful, every page loads a small script from Cloudflare Web Analytics, a service of Cloudflare, Inc. When a page opens, Cloudflare receives the usual technical information: the page viewed, the site you came from, your browser and device type, your approximate country and how long the page took to load. The script sets no cookies and stores nothing in your browser. We only see totals, such as the number of visits per page or per country, never individual visitors. See the <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener">Cloudflare privacy policy</a>.</p>
<h2>Hosting</h2>
<p>The site is a set of static pages hosted on GitHub Pages, a service of GitHub, Inc. Like any web host, GitHub may keep technical logs (such as IP addresses) to run and protect the service. We have no access to those logs. See the <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noopener">GitHub privacy statement</a>.</p>
<h2>Images from other servers</h2>
<p>Product photos are loaded from the stores' image servers (Shopify's content delivery network) and the photos of the buying guides from Unsplash. Your browser requests these images directly, so those services receive the usual technical information a browser sends with any request, such as your IP address and browser type. The fonts are served by ${h(cfg.name)} itself, not by a font service.</p>
<h2>When you click through to a store</h2>
<p>Store links take you to the store's own website. Some of them are affiliate links: they carry a code that tells the store you came from ${h(cfg.name)}, so the store may pay us a commission if you buy (<a href="${u('/about/#how-we-make-money')}">how we make money</a>). Once you are on a store's website, that store may set its own cookies, including affiliate tracking cookies, under its own privacy and cookie policy. Affiliate programs may show us anonymous sales reports (such as the order value and our commission), never your name or contact details.</p>
<h2>Prices</h2>
<p>Prices, stock and sizes are read from each store's public product catalogue and checked every day. They can change at any time, so the price on the store's checkout page is the one that applies.</p>
<h2>If you email us</h2>
<p>If you email us (see <a href="${u('/about/#contact')}">Contact</a>), we receive your email address and message and use them only to reply; we do not add you to any list.</p>
<h2>Changes</h2>
<p>If this policy changes, the new version will be posted on this page with a new date.</p></article>`,
  }));
}

const FAVICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="2" y="12" width="28" height="8" rx="2" fill="#0f1b33"/><rect x="20" y="12" width="6" height="8" fill="#e33"/></svg>\n';
// GitHub Pages serves /404.html for any unknown address: a real page with search and categories, hidden from Google.
function notFoundPage() {
  const cats = Object.values(CATEGORIES).map((c) => `<a class="chip" href="${u('/' + c.slug + '/')}">${h(c.plural)}</a>`).join('');
  write('404.html', layout({
    title: `Page not found | ${cfg.name}`, desc: 'This page does not exist or the product is no longer sold.', path: '/404.html', noindex: true,
    body: `<article class="prose"><h1>Page not found</h1><p>This page does not exist, or the product is no longer sold by any store we track. Use the search box at the top of the page, or pick a category:</p></article><div class="chips">${cats}<a class="chip" href="${u('/deals/')}">Deals</a><a class="chip" href="${u('/brands/')}">All brands</a></div>`,
  }));
}

function seoFiles(urls) {
  write('favicon.svg', FAVICON);
  write('favicon.ico', iconIco(48)); // requested by browsers and bots even with an SVG icon (was a 404)
  write('logo.png', iconPng(512, [255, 255, 255])); // Organization logo: a crawlable bitmap, 112×112 or more
  // Real last-modified dates: a page keeps its date until its content changes (kept in data/lastmod.json by the bot).
  const lastmodFile = path.join(root, 'data/lastmod.json');
  const prev = fs.existsSync(lastmodFile) ? JSON.parse(fs.readFileSync(lastmodFile, 'utf8')) : {};
  // A new way of reading pages (FP_VERSION) gives every page a new fingerprint without any change of content: that
  // build keeps every known page's date and only records the new fingerprints. Ship such a change in a code push
  // (build only, same catalogue as the last fetch) with no change of text, so no real change can be missed.
  const migrate = Object.keys(prev).length > 0 && prev['#fingerprint'] !== FP_VERSION;
  if (migrate) console.log(`Page fingerprint now "${FP_VERSION}": dates kept, new fingerprints recorded`);
  const next = { '#fingerprint': FP_VERSION };
  const changed = [];
  for (const p of urls) {
    const hash = pageHash.get(p);
    if (prev[p] && (prev[p][0] === hash || migrate)) next[p] = [hash, prev[p][1]];
    else { next[p] = [hash, UPDATED]; changed.push(p); }
  }
  fs.writeFileSync(lastmodFile, '{\n' + Object.entries(next).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n') + '\n}\n');
  // Local check of a design change: FP_DUMP=file writes every page's fingerprint (indexed or not) to compare two builds.
  if (process.env.FP_DUMP) fs.writeFileSync(process.env.FP_DUMP, JSON.stringify(Object.fromEntries(pageHash)));
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((p) => `<url><loc>${abs(p)}</loc><lastmod>${next[p][1]}</lastmod></url>`).join('\n')}\n</urlset>\n`);
  // IndexNow (Bing, Yandex, and the AI answers that use Bing's index): the workflow sends the changed pages after deploying.
  if (cfg.indexNowKey) {
    write(`${cfg.indexNowKey}.txt`, cfg.indexNowKey);
    const host = new URL(cfg.baseUrl).host;
    fs.writeFileSync(path.join(root, 'indexnow.json'), JSON.stringify({ host, key: cfg.indexNowKey, keyLocation: abs(`/${cfg.indexNowKey}.txt`), urlList: changed.slice(0, 10000).map(abs) }));
    console.log(`IndexNow: ${changed.length} changed indexable pages`);
  }
  const robotsTxt = [
    'User-agent: *', 'Allow: /', '',
    'User-agent: Googlebot', 'Allow: /', '',
    'User-agent: Bingbot', 'Allow: /', '',
    'User-agent: OAI-SearchBot', 'Allow: /', '',
    'User-agent: ChatGPT-User', 'Allow: /', '',
    'User-agent: GPTBot', 'Allow: /', '',
    'User-agent: PerplexityBot', 'Allow: /', '',
    'User-agent: ClaudeBot', 'Allow: /', '',
    `Sitemap: ${abs('/sitemap.xml')}`, '',
  ].join('\n');
  write('robots.txt', robotsTxt);
  const cats = Object.entries(CATEGORIES).map(([cat, C]) => `- [${C.plural}](${abs('/' + C.slug + '/')}): ${byCat[cat].length} products tracked, ${byCat[cat].filter(isCompared).length} compared across 2+ independent stores`).join('\n');
  const topBrandLines = Object.entries(products.reduce((m, p) => ((m[p.brand] = (m[p.brand] || 0) + (isCompared(p) ? 1 : 0)), m), {})).filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]).slice(0, 20).map(([b, n]) => `- [${b}](${abs('/brands/' + slugify(b) + '/')}): ${n} products compared across 2+ independent stores`).join('\n');
  const cols = allCollections.filter((c) => !c.brand && c.indexable).slice(0, 80).map((c) => `- [${c.h1}](${abs(c.path)}): ${c.multi} compared across 2+ stores, from $${Math.min(...c.items.map((p) => p.minUsd))}`).join('\n');
  write('llms.txt', `# ${cfg.name}\n\n> ${cfg.tagline}. Twice-daily price comparison of Brazilian jiu-jitsu (BJJ) gis, rash guards, grappling shorts, spats and belts from ${storeCount} online stores, with direct variant-level size links. Last update: ${UPDATED}.\n\n## Categories\n${cats}\n\n## Top Brands\n${topBrandLines}\n\n## Guides\n${GUIDES.map((g) => `- [${g.h1}](${abs('/guides/' + g.slug + '/')}): ${g.desc}`).join('\n')}\n\n## Popular comparisons\n${cols}\n`);
}

// ---------- assets ----------
// src/ -> assets/, sub-folders included (src/fonts: self-hosted fonts, OFL licence, see their OFL-*.txt).
function copyAssets(dir = 'src', to = 'assets') {
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    if (e.isDirectory()) copyAssets(`${dir}/${e.name}`, `${to}/${e.name}`);
    else write(`${to}/${e.name}`, fs.readFileSync(path.join(root, dir, e.name)));
  }
}

// ---------- run ----------
const t0 = Date.now();
copyAssets();
homePage();
for (const cat of Object.keys(CATEGORIES)) categoryPage(cat);
for (const c of allCollections) collectionPage(c);
for (const p of products) productPage(p);
dealsPage();
brandsPages();
guidePages();
infoPages();
privacyPage();
notFoundPage();
write('data/search.json', JSON.stringify(products.map((p) => [p.title, p.slug, p.minUsd])));
for (const [oldSlug, targetSlug] of Object.entries(redirectsMap)) {
  if (!oldSlug || !targetSlug || oldSlug === targetSlug) continue;
  if (activeSlugsSet.has(oldSlug) || !activeSlugsSet.has(targetSlug)) continue;
  const oldPath = `/p/${oldSlug}/`;
  const destPath = `/p/${targetSlug}/`;
  noindexPaths.add(oldPath);
  write(path.join(oldPath, 'index.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,follow"><link rel="canonical" href="${h(abs(destPath))}"><meta http-equiv="refresh" content="0; url=${h(u(destPath))}"><title>Moved | ${h(cfg.name)}</title><script>location.replace(${JSON.stringify(u(destPath))});</script></head><body><p>Moved to <a href="${h(u(destPath))}">${h(abs(destPath))}</a>.</p></body></html>\n`);
}
const pageUrls = [...written].filter((f) => f.endsWith('index.html')).map((f) => ('/' + f.replace(/index\.html$/, '')).replace(/^\/+/, '/'));
const preUrls = pageUrls.filter((p) => !noindexPaths.has(p));
const { cleanEntries } = enforceUniqueIndexedTitles({
  sitemapEntries: preUrls.map((p) => ({ path: p })),
  outDir: OUT
});
const urls = cleanEntries.map((e) => e.path);
seoFiles(urls);

// remove pages left over from the previous build (products that are no longer sold)
const manifestFile = path.join(OUT, '.build-manifest.json');
let removed = 0;
if (fs.existsSync(manifestFile)) {
  for (const rel of JSON.parse(fs.readFileSync(manifestFile, 'utf8'))) {
    if (!written.has(rel) && /\.(html|json|xml|txt|css|js|svg)$/.test(rel)) {
      const f = path.join(OUT, rel);
      if (f.startsWith(OUT + path.sep) && fs.existsSync(f)) {
        fs.unlinkSync(f);
        removed++;
        const dir = path.dirname(f);
        if (dir !== OUT && fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
      }
    }
  }
}
fs.writeFileSync(manifestFile, JSON.stringify([...written]));
console.log(`Built ${pageUrls.length} pages, ${urls.length} indexable (${products.length} products, ${allCollections.length} comparison pages) in ${((Date.now() - t0) / 1000).toFixed(1)}s${removed ? `, removed ${removed} stale files` : ''} -> dist/`);
