import { useEffect, useState } from "react";
import { ago } from "../freshness";
import { useI18n } from "../i18n";
import { liveAge } from "../live-age";

// Amber note on its own background, so it reads the same in light and dark
// themes (#422006 on #fde68a: about 11:1).
const STALE_STYLE = {
  background: "#fde68a",
  color: "#422006",
  borderRadius: 4,
  padding: "0 4px",
  fontWeight: 600,
} as const;

/** "Live layers updated 12 min ago" (static site: meta.json's live_at), with
 *  an amber "Data may be out of date" once that's over 3 hours old. Re-reads
 *  the clock every minute, so an open page ages honestly. */
export function LiveStamp({ bakedAt, liveAt }: { bakedAt: string | null; liveAt: string | null }) {
  const { t, locale } = useI18n();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  const age = liveAge(liveAt, now);
  if (bakedAt && age) {
    const when = ago(age.epochSec, locale, now);
    const time = new Date(age.epochSec * 1000).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" });
    if (age.stale) {
      return (
        <span className="sidebar__asof" data-stale="true" title={t("liveStaleDetail", { when, time })}>
          <span style={STALE_STYLE}>
            <span aria-hidden="true">⚠ </span>
            {t("liveStale")}
          </span>{" "}
          {t("liveUpdatedAgo", { when })}
        </span>
      );
    }
    return (
      <span className="sidebar__asof" title={t("liveUpdatedAt", { time })}>
        {t("liveUpdatedAgo", { when })}
      </span>
    );
  }
  return (
    <span className="sidebar__asof">
      {bakedAt ? t("dataAsOf", { date: new Date(bakedAt).toLocaleDateString(locale) }) : t("dataLive")}
    </span>
  );
}
