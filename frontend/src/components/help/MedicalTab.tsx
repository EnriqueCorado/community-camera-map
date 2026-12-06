import { lazy, Suspense, useState } from "react";
import type { HelpCopy } from "../../help/copy";
import type { MedicalView } from "../../help/target";
import { MedicalHelp } from "./MedicalHelp";
import { useI18n } from "../../i18n";
import { EVACUATE_COPY } from "../../help/evacuate-copy";

// The clinic list loads only when opened.
const ClinicsTool = lazy(() => import("./ClinicsTool").then((m) => ({ default: m.ClinicsTool })));
// The evacuation plan loads only when opened.
const EvacuateTool = lazy(() => import("./EvacuateTool").then((m) => ({ default: m.EvacuateTool })));
const WaterTool = lazy(() => import("./WaterTool").then((m) => ({ default: m.WaterTool })));

/** Medical tab: help with a hospital bill, free and low-cost clinics, drinking
 *  water, and getting ready to evacuate (medicines, go-bag, alerts). */
export function MedicalTab({
  c,
  view,
  onView,
  hospitalId,
  onShowOnMap,
  onLegal,
}: {
  c: HelpCopy;
  view: MedicalView;
  onView: (v: MedicalView) => void;
  /** Preselect this hospital in the bill tool (from a map popup). */
  hospitalId?: string;
  onShowOnMap: (layer: string, center?: [number, number]) => void;
  onLegal: () => void;
}) {
  // The view a link in another view just opened, so focus follows the reader there.
  const [linked, setLinked] = useState<MedicalView | null>(null);
  const { lang } = useI18n();
  const go = (v: MedicalView, fromLink = false) => {
    setLinked(fromLink ? v : null);
    onView(v);
  };
  const views: [MedicalView, string][] = [
    ["bills", c.medicalViewBills],
    ["clinics", c.medicalViewClinics],
    ["evacuate", EVACUATE_COPY[lang].view],
    ["water", c.medicalViewWater],
  ];
  return (
    <>
      <div className="hsub" role="group" aria-label={c.medicalViewLabel}>
        {views.map(([v, label]) => (
          <button key={v} type="button" className={`chip${view === v ? " chip--on" : ""}`} aria-pressed={view === v} onClick={() => go(v)}>
            {label}
          </button>
        ))}
      </div>
      {view === "bills" ? (
        <MedicalHelp c={c} hospitalId={hospitalId} onShowOnMap={onShowOnMap} focusTitle={linked === "bills"} />
      ) : (
        <Suspense
          fallback={
            <p className="hf__hint" role="status">
              {c.loading}
            </p>
          }
        >
          {view === "evacuate" ? (
            <EvacuateTool c={c} onShowOnMap={onShowOnMap} />
          ) : view === "water" ? (
            <WaterTool c={c} onShowOnMap={onShowOnMap} onLegal={onLegal} />
          ) : (
            <ClinicsTool c={c} onShowOnMap={onShowOnMap} onBills={() => go("bills", true)} />
          )}
        </Suspense>
      )}
    </>
  );
}
