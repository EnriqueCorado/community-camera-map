// How old the deployed live layers are (meta.json `live_at`, stamped by the
// Pages workflow's fast refresh). Pure (unit-tested in e2e/tests/unit-live-age).

/** Past this age the sidebar warns "data may be out of date" (the workflow's
 *  freshness-alarm uses the same 3 hours: backend/scripts/freshness.py). */
export const STALE_AFTER_MS = 3 * 3600_000;

export interface LiveAge {
  /** live_at as epoch seconds (what freshness.ago() takes). */
  epochSec: number;
  ageMs: number;
  stale: boolean;
}

/** null when there's no usable timestamp. A naive ISO time is UTC (the
 *  backend writes "+00:00", older bakes wrote none). A time in the future
 *  (clock skew) reads as age 0. */
export function liveAge(liveAt: string | null | undefined, nowMs = Date.now()): LiveAge | null {
  if (!liveAt) return null;
  const iso = /(?:[zZ]|[+-]\d\d:?\d\d)$/.test(liveAt) ? liveAt : `${liveAt}Z`;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  const ageMs = Math.max(0, nowMs - ms);
  return { epochSec: ms / 1000, ageMs, stale: ageMs > STALE_AFTER_MS };
}
