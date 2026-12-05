import type { HelpCopy } from "../../help/copy";
import { useI18n } from "../../i18n";
import { WagesTool } from "./WagesTool";
import { HeatTool } from "./HeatTool";
import { SmokeTool } from "./SmokeTool";
import { InjuryTool } from "./InjuryTool";
import { SMOKE_COPY } from "../../help/smoke-copy";
import { INJURY_COPY } from "../../help/injury-copy";

import type { WorkView } from "../../help/target";

/** Work tab: unpaid wages, today's heat rules, wildfire smoke, and getting hurt at work. */
export function WorkHelp({ c, view, onView, onLegal }: { c: HelpCopy; view: WorkView; onView: (v: WorkView) => void; onLegal: () => void }) {
  const { lang } = useI18n();
  const views: [WorkView, string][] = [
    ["wages", c.workViewWages],
    ["heat", c.workViewHeat],
    ["smoke", SMOKE_COPY[lang].view],
    ["injury", INJURY_COPY[lang].view],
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
      {view === "smoke" && <SmokeTool c={c} onLegal={onLegal} />}
      {view === "injury" && <InjuryTool c={c} onLegal={onLegal} />}
    </>
  );
}
