// Price history floor. Points recorded before this date are never used or kept: the 28 November 2026 fetch was made
// from a PC in Switzerland before the currency and pagination fixes, so some stores answered in CHF and their
// "prices" never existed. Showing them as a past or lowest price would mislead visitors (and EU price-reduction rules
// forbid it). Applied both when the history is saved (fetch-prices.mjs) and when it is read (build.mjs), so an old
// point that came back through a rebase is still ignored.
export const HISTORY_START = '2026-12-03';

/** Removes the points older than HISTORY_START (in place) and the products left without any point. */
export function cleanHistory(hist) {
  for (const [slug, pts] of Object.entries(hist)) {
    const kept = Array.isArray(pts) ? pts.filter(([d]) => d >= HISTORY_START) : [];
    if (kept.length) hist[slug] = kept;
    else delete hist[slug];
  }
  return hist;
}
