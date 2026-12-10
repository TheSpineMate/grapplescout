// Fingerprint of what a page really says, for an honest <lastmod> (see seoFiles in build.mjs).
//
// It reads the content only: the text of the page body, its links and product images, plus the title, description,
// canonical, robots and structured data. The design is left out: tags, classes, styles, CSS, scripts, icons, buttons,
// menus and decorative photos, and the site header and footer, which are the same on every page. So a new look moves no
// date and sends nothing to IndexNow.
// Also left out: the build date and asset version, the exchange rates, and dollar amounts converted from other
// currencies (they move every day with the rates). Native store prices stay in (data-amt), so a real price change
// still counts.
// An element marked data-ui only repeats, for the eye, what the page already says (counters, labels): it is left out
// too. It must not contain an element of its own tag (the end of the first one closes it here).
//
// Change FP_VERSION whenever this reading changes: the next build then keeps every page's date (see seoFiles).
import crypto from 'node:crypto';

export const FP_VERSION = 'content-1';

const KEEP = /\s(href|src|alt|content|data-amt|data-cur)="([^"]*)"/g;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function makeFingerprint({ ver, updated, updatedHuman }) {
  const moving = new RegExp([ver, updated, updatedHuman].filter(Boolean).map(esc).join('|'), 'g');
  return (html) => crypto.createHash('sha1').update(html
    .replace(/<!-- Cloudflare Web Analytics -->[\s\S]*?<!-- End Cloudflare Web Analytics -->/g, ' ')
    .replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, ' $1 ')
    .replace(/<(script|style|svg|button|select|template|header|footer)\b[\s\S]*?<\/\1>/g, ' ')
    .replace(/<(\w+)\b[^>]*\sdata-ui\b[^>]*>[\s\S]*?<\/\1>/g, ' ')
    .replace(/<img\b[^>]*images\.unsplash\.com[^>]*>/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<([a-zA-Z][\w-]*)\b([^>]*)>/g, (m, tag, attrs) => {
      tag = tag.toLowerCase();
      if (tag === 'meta' && !/\s(name="(description|robots)"|property="og:)/.test(attrs)) return ' ';
      if (tag === 'link' && !/\srel="canonical"/.test(attrs)) return ' ';
      const kept = [...attrs.matchAll(KEEP)].map((a) => a[1] + '=' + a[2]).join(' ');
      return kept ? ` [${kept}] ` : ' ';
    })
    .replace(/<\/[^>]*>/g, ' ')
    .replace(moving, '')
    .replace(/"(low|high)Price":[\d.]+/g, '').replace(/\$[\d,]+(\.\d+)?/g, '$')
    .replace(/\s+/g, ' ')).digest('hex').slice(0, 12);
}
