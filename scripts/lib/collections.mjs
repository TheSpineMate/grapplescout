// Long-tail landing pages: one page per precise search intent ("white BJJ gi A2", "women's long sleeve rash guard"…).
// A page is only generated when enough real products match, so no thin pages.
import { CATEGORIES, COLOR_ORDER, slugify } from './normalize.mjs';

const COLOR_LABEL = { white: 'White', unbleached: 'Unbleached', blue: 'Blue', navy: 'Navy', black: 'Black', grey: 'Grey', green: 'Green', red: 'Red', pink: 'Pink', purple: 'Purple', yellow: 'Yellow', orange: 'Orange', brown: 'Brown', camo: 'Camo' };
const PRICE_CAPS = { gi: [75, 100, 150], rashguard: [30, 40, 50], shorts: [30, 40, 50], spats: [30, 40, 50], belt: [15, 25] };
const GI_SIZES = ['A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6'];
const WOMEN_SIZES = ['F1', 'F2', 'F3', 'F4'];

// Short hand-written context shown at the top of each page type.
const CONTEXT = {
  women: {
    gi: "Women's gis use a shorter jacket, narrower shoulders and a different pant cut, so they fit better than a small men's size. Sizes run F0–F5 (also called W1–W5).",
    rashguard: "Women's rash guards are cut slimmer through the waist and longer in the torso so they stay tucked during scrambles.",
    shorts: "Women's grappling shorts are usually shorter and often have a built-in liner or come in a hybrid shorts-over-spats design.",
    spats: "Women's spats are cut with a higher waist and a contoured fit; most double as gym leggings.",
    belt: "Women's belts are the same IBJJF rank colours, cut to women's gi sizes.",
  },
  kids: {
    gi: 'Kids gis are sized M000–M4 (or K/C/Y depending on the brand). Kids grow fast, so many parents buy one size up and hem the pants.',
    rashguard: 'Kids rash guards protect against mat burn and skin infections and are required at most kids no-gi tournaments.',
    shorts: 'Kids grappling shorts have no pockets or zips, which keeps fingers and toes safe.',
    spats: 'Kids spats go under shorts and protect knees from mat burn.',
    belt: 'Kids belts follow the IBJJF kids rank system: white, grey, yellow, orange and green, with white or black bars.',
  },
  men: {},
  light: 'Lightweight gis (usually 300–375 gsm) dry faster, pack small for travel and keep you under the weight limit at competitions that weigh you in the gi.',
  ibjjf: 'These gis say in their description that they meet IBJJF uniform rules: white, blue or black, cotton or similar, sleeves reaching within 5 cm of the wrist.',
  pearl: 'Pearl weave is the most common gi fabric: a good balance between weight, comfort and durability.',
  gold: 'Gold weave is thicker and softer than pearl weave and very durable, but heavier and slower to dry.',
  ripstop: 'Ripstop pants (and some ripstop jackets) are light and very tear-resistant; the grid pattern stops small tears from spreading.',
  hemp: 'Hemp blends are naturally antibacterial, very strong and get softer with every wash.',
  long: 'Long sleeves protect your arms from mat burn and make it harder for opponents to grip sweaty skin.',
  short: 'Short-sleeve rash guards run cooler and give a little more freedom at the shoulders.',
  ranked: 'Ranked rash guards show your belt colour, which IBJJF and many no-gi tournaments ask for.',
  hybrid: 'Hybrid shorts have a built-in compression liner, so you get the freedom of board shorts with the coverage of spats.',
  compression: 'Compression and vale tudo shorts sit tight to the skin: nothing for fingers or toes to catch on.',
  sale: 'Every product here is currently listed below its regular price by at least one store we track.',
  white: 'White gis are accepted at every IBJJF event and by every academy, which makes them the safest first choice.',
  blue: 'Blue is one of the three IBJJF-legal gi colours and hides stains better than white.',
  black: 'Black gis are IBJJF-legal, hide wear well and are a popular second gi.',
};

const plural = (cat) => CATEGORIES[cat].plural;
const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);

/** Returns the list of collection pages for one category. */
export function collectionsFor(cat, products, minSize) {
  const out = [];
  const seen = new Set();
  const P = plural(cat);
  const add = (slug, h1, filter, extra = {}) => {
    const items = products.filter(filter);
    if (items.length < minSize) return;
    const sig = items.map((p) => p.slug).sort().join(',');
    if (seen.has(sig)) return;
    seen.add(sig);
    out.push({ cat, slug, h1, items, ...extra });
  };
  const aud = { women: "Women's", kids: 'Kids' };

  // audience
  for (const a of ['women', 'kids']) add(a, `${aud[a]} ${P}`, (p) => p.audience === a, { context: CONTEXT[a][cat], q: `a=${a}` });
  if (cat !== 'belt') add('men', `Men's ${P}`, (p) => p.audience === 'men', { q: 'a=men' });

  // colours
  for (const c of COLOR_ORDER) {
    add(c, `${COLOR_LABEL[c]} ${P}`, (p) => p.colors.includes(c) && p.audience !== 'kids', { context: CONTEXT[c], q: `c=${c}` });
    add(`women-${c}`, `${COLOR_LABEL[c]} Women's ${P}`, (p) => p.colors.includes(c) && p.audience === 'women', { q: `a=women&c=${c}` });
    add(`kids-${c}`, `${COLOR_LABEL[c]} Kids ${P}`, (p) => p.colors.includes(c) && p.audience === 'kids', { q: `a=kids&c=${c}` });
  }

  // price caps
  for (const cap of PRICE_CAPS[cat]) {
    add(`under-${cap}`, `${P} Under $${cap}`, (p) => p.minUsd <= cap, { sort: 'price', priceCap: cap, q: `pmax=${cap}&sort=asc` });
    add(`women-under-${cap}`, `Women's ${P} Under $${cap}`, (p) => p.audience === 'women' && p.minUsd <= cap, { sort: 'price', priceCap: cap, q: `a=women&pmax=${cap}&sort=asc` });
  }
  // A deal down to one size left is not listed as "on sale" (see oneSizeDeal in build.mjs).
  add('on-sale', `${P} on Sale`, (p) => p.discount >= 10 && !p.oneSizeDeal, { sort: 'discount', context: CONTEXT.sale, q: 'sale=1&sort=disc' });

  if (cat === 'gi') {
    add('lightweight', `Lightweight ${P}`, (p) => p.attrs.light, { context: CONTEXT.light, q: 'x=l' });
    add('ibjjf-approved', `IBJJF Approved ${P}`, (p) => p.attrs.ibjjf, { context: CONTEXT.ibjjf, q: 'x=f' });
    add('ibjjf-approved-under-100', `IBJJF Approved ${P} Under $100`, (p) => p.attrs.ibjjf && p.minUsd <= 100, { sort: 'price', context: CONTEXT.ibjjf });
    add('white-ibjjf-approved', `White IBJJF Approved ${P}`, (p) => p.attrs.ibjjf && p.colors.includes('white'), { context: CONTEXT.ibjjf });
    add('lightweight-under-100', `Lightweight ${P} Under $100`, (p) => p.attrs.light && p.minUsd <= 100, { sort: 'price', context: CONTEXT.light });
    for (const w of ['pearl', 'gold', 'ripstop', 'hemp']) add(`${w}-weave`, `${w[0].toUpperCase() + w.slice(1)} Weave ${P}`, (p) => p.attrs.weave === w, { context: CONTEXT[w], q: `w=${w}` });
    for (const s of GI_SIZES) {
      add(`size-${s.toLowerCase()}`, `${P} in Size ${s}`, (p) => p.buckets.includes(s) && p.audience !== 'kids', { sizeBucket: s, context: `Every gi on this page is in stock in ${s} (including ${s}L and ${s}H variants) at at least one store.`, q: `z=${s}` });
      for (const c of ['white', 'blue', 'black']) add(`${c}-${s.toLowerCase()}`, `${COLOR_LABEL[c]} ${CATEGORIES.gi.noun} in Size ${s}`, (p) => p.buckets.includes(s) && p.colors.includes(c) && p.audience !== 'kids', { sizeBucket: s, context: CONTEXT[c], q: `z=${s}&c=${c}` });
    }
    for (const s of WOMEN_SIZES) add(`women-size-${s.toLowerCase()}`, `Women's ${P} in Size ${s}`, (p) => p.audience === 'women' && p.buckets.includes(s), { sizeBucket: s, q: `a=women&z=${s}` });
  }
  if (cat === 'rashguard') {
    for (const sl of ['long', 'short']) {
      const L = sl === 'long' ? 'Long Sleeve' : 'Short Sleeve';
      add(`${sl}-sleeve`, `${L} ${P}`, (p) => p.attrs.sleeve === sl, { context: CONTEXT[sl], q: `v=${sl}` });
      add(`women-${sl}-sleeve`, `Women's ${L} ${P}`, (p) => p.attrs.sleeve === sl && p.audience === 'women', { context: CONTEXT[sl], q: `a=women&v=${sl}` });
      add(`kids-${sl}-sleeve`, `Kids ${L} ${P}`, (p) => p.attrs.sleeve === sl && p.audience === 'kids', { context: CONTEXT[sl], q: `a=kids&v=${sl}` });
      for (const c of ['black', 'white', 'blue']) add(`${c}-${sl}-sleeve`, `${COLOR_LABEL[c]} ${L} ${P}`, (p) => p.attrs.sleeve === sl && p.colors.includes(c), { q: `v=${sl}&c=${c}` });
    }
    add('ranked', `Ranked & IBJJF ${P}`, (p) => p.attrs.ibjjf, { context: CONTEXT.ranked });
  }
  if (cat === 'shorts') {
    add('hybrid', `Hybrid Grappling Shorts`, (p) => p.attrs.style === 'hybrid', { context: CONTEXT.hybrid, q: 'y=hybrid' });
    add('compression', `Compression & Vale Tudo Shorts`, (p) => p.attrs.style === 'compression', { context: CONTEXT.compression, q: 'y=compression' });
  }

  // brands
  const brands = {};
  for (const p of products) brands[p.brand] = (brands[p.brand] || 0) + 1;
  for (const b of Object.keys(brands)) {
    add(slugify(b), `${b} ${P}`, (p) => p.brand === b, { brand: b, q: `b=${encodeURIComponent(b)}` });
    add(`${slugify(b)}-women`, `${b} Women's ${P}`, (p) => p.brand === b && p.audience === 'women', { brand: b, q: `b=${encodeURIComponent(b)}&a=women` });
  }

  for (const c of out) c.path = `/${CATEGORIES[cat].slug}/${c.slug}/`;
  return out;
}

export function lcTitle(s) { return lc(s); }
