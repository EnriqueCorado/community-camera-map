import type { HelpCopy } from "../../help/copy";
import { useI18n } from "../../i18n";
import { lazy, Suspense } from "react";
import { WagesTool } from "./WagesTool";
import { HeatTool } from "./HeatTool";
import { TAB_LABELS } from "../../help/tab-labels";

import type { WorkView } from "../../help/target";

// Smoke and injury load only when opened.
const SmokeTool = lazy(() => import("./SmokeTool").then((m) => ({ default: m.SmokeTool })));
const InjuryTool = lazy(() => import("./InjuryTool").then((m) => ({ default: m.InjuryTool })));

/** Work tab: unpaid wages, today's heat rules, wildfire smoke, and getting hurt at work. */
export function WorkHelp({ c, view, onView, onLegal }: { c: HelpCopy; view: WorkView; onView: (v: WorkView) => void; onLegal: () => void }) {
  const { lang } = useI18n();
  const views: [WorkView, string][] = [
    ["wages", c.workViewWages],
    ["heat", c.workViewHeat],
    ["smoke", TAB_LABELS.smoke[lang]],
    ["injury", TAB_LABELS.injury[lang]],
  ];
  return (
    <>
      <div className="hsub" role="group" aria-label={c.workViewLabel}>
        {views.map(([v, label]) => (
          <button key={v} type="button" className={`chip${view === v ? " chip--on" : ""}`} aria-pressed={view === v} onClick={() => onView(v)}>
            {label}
          </button>
        ))}
      </div>
      {view === "wages" && <WagesTool c={c} onLegal={onLegal} />}
      {view === "heat" && <HeatTool c={c} />}
      {(view === "smoke" || view === "injury") && (
        <Suspense
          fallback={
            <p className="hf__hint" role="status">
              {c.loading}
            </p>
          }
        >
          {view === "smoke" ? <SmokeTool c={c} onLegal={onLegal} /> : <InjuryTool c={c} onLegal={onLegal} />}
        </Suspense>
      )}
    </>
  );
}
