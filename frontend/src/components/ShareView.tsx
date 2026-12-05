// "Share this view": shares the page's address, which already holds the map
// view (App.tsx keeps the hash in sync, and leaves out a searched address).
// The phone's own Share sheet where the browser has one, else Copy link, else
// the link in a field to copy by hand. Nothing typed is shared or stored.
// (components/help/Share.tsx is the help tools' fuller version: WhatsApp,
// copy and share buttons with help-specific copy; it lives in the lazy help
// bundle, so the map keeps this small one.)
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n";

export interface ShareViewState {
  share: () => void;
  /** Message for the status line ("Link copied", "Couldn't copy"). */
  status: string;
  /** The link to copy by hand when the clipboard is blocked, else null. */
  manual: string | null;
}

export function useShareView(): ShareViewState {
  const { t } = useI18n();
  const [status, setStatus] = useState("");
  const [manual, setManual] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // Clear first, so the same message is announced again on a second press.
  const announce = useCallback((m: string) => {
    window.clearTimeout(timer.current);
    setStatus("");
    timer.current = window.setTimeout(() => setStatus(m), 50);
  }, []);

  const share = useCallback(() => {
    const url = window.location.href;
    const copy = () =>
      navigator.clipboard
        .writeText(url)
        .then(() => {
          setManual(null);
          announce(t("shareViewCopied"));
        })
        .catch(() => {
          setManual(url);
          announce(t("shareViewFailed"));
        });
    if (typeof navigator.share === "function") {
      navigator.share({ title: document.title, text: t("shareViewText"), url }).catch((e: unknown) => {
        // Closing the share sheet rejects with AbortError: nothing to report.
        // Any other failure (not allowed here): fall back to copying.
        if (!(e instanceof DOMException && e.name === "AbortError")) void copy();
      });
      return;
    }
    if (!navigator.clipboard) {
      setManual(url);
      announce(t("shareViewFailed"));
      return;
    }
    void copy();
  }, [announce, t]);

  return { share, status, manual };
}

export function ShareViewButton({ onShare }: { onShare: () => void }) {
  const { t } = useI18n();
  return (
    <button type="button" className="linkbtn" onClick={onShare}>
      {t("shareView")}
    </button>
  );
}

/** The status line (always in the page, so screen readers hear it) and, when
 *  copying was blocked, the link selected in a field. */
export function ShareViewStatus({ status, manual }: { status: string; manual: string | null }) {
  const { t } = useI18n();
  return (
    <>
      <p className="shareview__status" role="status">
        {status}
      </p>
      {manual && (
        <input
          className="shareview__url"
          readOnly
          value={manual}
          aria-label={t("shareViewLabel")}
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
    </>
  );
}
