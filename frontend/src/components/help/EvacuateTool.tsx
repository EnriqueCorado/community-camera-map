// Health care tab → "Ready to evacuate": county alerts (StanAware), what Cal
// OES's evacuation terms mean, map layers for shelters, roads and rivers, and a
// printable household plan with meeting places, medicines and a go-bag list.
// The plan lives in memory only (nothing is stored or sent); "Print or save as
// PDF" prints only the plan, with family-plan.css's print styles.
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { LOCALE, useI18n, type Lang } from "../../i18n";
import type { HelpCopy } from "../../help/copy";
import { longDate, todayIso } from "../../help/dates";
import {
  addEvacEntry,
  emptyEvac,
  EVAC_SECTIONS,
  evacHasContent,
  evacPrintSections,
  MULTILINE_MAX,
  removeEvacEntry,
  setEvacField,
  TEXT_MAX,
  toggleEvacTodo,
  type EvacSection,
  type EvacState,
} from "../../help/evacuate";
import { EVACUATE_COPY } from "../../help/evacuate-copy";
import { COUNTY_MAP_URL, EVAC_CHECKED, EVAC_FACTS, STANAWARE_URL } from "../../help/evacuate-facts";
import { ExtLink, FactList, Field, Phone, Result, Sources } from "./ui";
import "./family-plan.css";

type Paper = { mode: "filled" | "blank"; lang: Lang };

/** What's typed stays on the device: no autofill, spell check or writing assistants. */
const PRIVATE_FIELD = { autoComplete: "off", spellCheck: false, autoCorrect: "off", autoCapitalize: "off", "data-gramm": "false" } as const;

/** Map layers worth a look before and during an evacuation. All cover
 *  California (road-incidents doesn't, so Caltrans lane closures stand in). */
const LAYERS = [
  ["open-shelters", "showShelters"],
  ["lane-closures", "showRoads"],
  ["river-gauges", "showRivers"],
] as const;

/** Warn before closing the page with a plan typed (it can't be recovered),
 *  and erase it when the page is left, so Back can't bring it back on a shared computer. */
function useEvacPlan(): [EvacState, React.Dispatch<React.SetStateAction<EvacState>>] {
  const [plan, setPlan] = useState<EvacState>(emptyEvac);
  const dirty = evacHasContent(plan);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    const forget = () => setPlan(emptyEvac());
    window.addEventListener("beforeunload", warn);
    window.addEventListener("pagehide", forget);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("pagehide", forget);
    };
  }, [dirty]);
  return [plan, setPlan];
}

export function EvacuateTool({ c, onShowOnMap }: { c: HelpCopy; onShowOnMap: (layer: string, center?: [number, number]) => void }) {
  const { lang, locale } = useI18n();
  const p = EVACUATE_COPY[lang];
  const uid = useId();
  const root = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [plan, setPlan] = useEvacPlan();
  const [printLang, setPrintLang] = useState<Lang>(lang);
  const [paper, setPaper] = useState<Paper | null>(null);
  const [asking, setAsking] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (asking) cancelRef.current?.focus();
  }, [asking]);

  const find = (sel: string) => root.current?.querySelector<HTMLElement>(sel);
  const changeThenFocus = useCallback(
    (change: (old: EvacState) => EvacState, focus: () => HTMLElement | null | undefined) => {
      flushSync(() => setPlan(change));
      focus()?.focus();
    },
    [setPlan],
  );

  const add = (s: EvacSection, count: number) => {
    changeThenFocus((old) => addEvacEntry(old, s.id), () => find(`[data-entry="${s.id}-${count}"]`));
    setStatus(p.added(s.repeat!.item[lang], count + 1));
  };
  const remove = (s: EvacSection, i: number) => {
    changeThenFocus((old) => removeEvacEntry(old, s.id, i), () => find(`[data-add="${s.id}"]`));
    setStatus(p.removed(s.repeat!.item[lang], i + 1));
  };

  const print = (mode: Paper["mode"]) => {
    const next: Paper = { mode: mode === "filled" && !evacHasContent(plan) ? "blank" : mode, lang: printLang };
    // Render the paper now (print() needs it in the page); clean up after printing.
    document.querySelectorAll(".letter-print").forEach((n) => n.remove());
    flushSync(() => setPaper(next));
    document.documentElement.classList.add("printing-plan");
    const done = () => {
      document.documentElement.classList.remove("printing-plan");
      setPaper(null);
    };
    window.addEventListener("afterprint", done, { once: true });
    window.print();
  };

  const clearAll = () => {
    flushSync(() => setAsking(false));
    changeThenFocus(() => emptyEvac(), () => titleRef.current);
    setStatus(p.cleared);
  };

  return (
    <div ref={root} className="hplan">
      <p className="help__lead">{p.lead}</p>
      <Result tone="bad" title={p.emergency}>
        <p>
          <a href="tel:911" className="hphone">
            {p.call911}
          </a>
        </p>
      </Result>

      <h3>{p.alertsTitle}</h3>
      <FactList facts={EVAC_FACTS.alerts} />
      <ul>
        <li>
          <ExtLink href={STANAWARE_URL} newTab={c.newTab} hrefLang="en">
            {p.signUp}
          </ExtLink>
        </li>
        <li>
          <ExtLink href={COUNTY_MAP_URL} newTab={c.newTab} hrefLang="en">
            {p.countyMap}
          </ExtLink>{" "}
          <span className="hf__hint">{p.countyMapHint}</span>
        </li>
      </ul>

      <h3>{p.termsTitle}</h3>
      <FactList facts={EVAC_FACTS.terms} />

      <h3>{p.onMapTitle}</h3>
      <p className="hf__hint">{p.onMapLead}</p>
      <div className="hplan__actions">
        {LAYERS.map(([layer, key]) => (
          <button key={layer} type="button" className="hbtn" onClick={() => onShowOnMap(layer)}>
            {p[key]}
          </button>
        ))}
      </div>

      <h3 ref={titleRef} tabIndex={-1}>
        {p.title}
      </h3>
      <p>{p.planLead}</p>
      <p className="hf__hint">{p.private}</p>
      <FactList facts={EVAC_FACTS.plan} />

      {EVAC_SECTIONS.map((s) => {
        const list = plan.entries[s.id];
        const keys = plan.keys[s.id];
        const headingId = `${uid}-${s.id}`;
        const fields = (i: number) => (
          <div className="hform">
            {s.fields.map((f, j) => (
              <Field key={f.id} label={f.label[lang]} hint={f.hint?.[lang]} wide={f.kind === "multiline"}>
                {({ id, describedBy }) =>
                  f.kind === "multiline" ? (
                    <textarea
                      id={id}
                      aria-describedby={describedBy}
                      className="hf__input"
                      rows={3}
                      maxLength={MULTILINE_MAX}
                      {...PRIVATE_FIELD}
                      data-entry={j === 0 ? `${s.id}-${i}` : undefined}
                      value={list[i]![f.id] ?? ""}
                      onChange={(e) => setPlan((old) => setEvacField(old, s.id, i, f.id, e.target.value))}
                    />
                  ) : (
                    <input
                      id={id}
                      aria-describedby={describedBy}
                      className="hf__input"
                      type={f.kind === "tel" ? "tel" : "text"}
                      inputMode={f.kind === "tel" ? "tel" : undefined}
                      maxLength={TEXT_MAX}
                      {...PRIVATE_FIELD}
                      data-entry={j === 0 ? `${s.id}-${i}` : undefined}
                      value={list[i]![f.id] ?? ""}
                      onChange={(e) => setPlan((old) => setEvacField(old, s.id, i, f.id, e.target.value))}
                    />
                  )
                }
              </Field>
            ))}
          </div>
        );
        return (
          <section key={s.id} className="hcard" aria-labelledby={headingId}>
            <h4 id={headingId}>{s.title[lang]}</h4>
            {s.lead && <p className="hf__hint">{s.lead[lang]}</p>}
            {s.fields.length > 0 &&
              (s.repeat ? (
                <>
                  {list.map((_, i) => (
                    <fieldset key={keys[i]} className="hplan__entry">
                      <legend className="hf__label">{p.entry(s.repeat!.item[lang], i + 1)}</legend>
                      {fields(i)}
                      {list.length > s.repeat!.min && (
                        <button type="button" className="linkbtn hplan__remove" onClick={() => remove(s, i)}>
                          {p.remove(s.repeat!.item[lang], i + 1)}
                        </button>
                      )}
                    </fieldset>
                  ))}
                  {list.length < s.repeat.max && (
                    <button type="button" className="hbtn" data-add={s.id} onClick={() => add(s, list.length)}>
                      {p.add(s.repeat.item[lang])}
                    </button>
                  )}
                </>
              ) : (
                fields(0)
              ))}
            {s.todo && (
              <fieldset className="hchoice hplan__todo">
                <legend className="hf__label">{p.todo}</legend>
                <div className="hchecks">
                  {s.todo.map((t) => (
                    <label key={t.id} className="hcheck">
                      <input type="checkbox" checked={!!plan.done[t.id]} onChange={() => setPlan((old) => toggleEvacTodo(old, t.id))} />
                      {t.label[lang]}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
          </section>
        );
      })}

      <section className="hcard hplan__done" aria-labelledby={`${uid}-done`}>
        <h4 id={`${uid}-done`}>{p.doneTitle}</h4>
        <div className="hsub" role="group" aria-label={p.printLang}>
          {(["en", "es"] as Lang[]).map((l) => (
            <button key={l} type="button" lang={l} className={`chip${printLang === l ? " chip--on" : ""}`} aria-pressed={printLang === l} onClick={() => setPrintLang(l)}>
              {l === "en" ? "English" : "Español"}
            </button>
          ))}
        </div>
        <div className="hplan__actions">
          <button type="button" className="hbtn hbtn--primary" onClick={() => print("filled")}>
            {p.print}
          </button>
          <button type="button" className="hbtn" onClick={() => print("blank")}>
            {p.printBlank}
          </button>
          <button type="button" className="hbtn" data-clear aria-expanded={asking} onClick={() => setAsking(true)}>
            {p.clear}
          </button>
        </div>
        <p className="hf__hint">{p.printHint}</p>
        {asking && (
          <div className="hresult hresult--warn" role="group" aria-labelledby={`${uid}-ask`}>
            <p id={`${uid}-ask`} className="hresult__title">
              {p.clearAsk}
            </p>
            <div className="hplan__actions">
              <button type="button" className="hbtn hbtn--primary" onClick={clearAll}>
                {p.clearYes}
              </button>
              <button
                ref={cancelRef}
                type="button"
                className="hbtn"
                onClick={() => {
                  flushSync(() => setAsking(false));
                  find("[data-clear]")?.focus();
                }}
              >
                {p.clearNo}
              </button>
            </div>
          </div>
        )}
      </section>
      <p className="sr-only" role="status">
        {status}
      </p>

      <section className="hcard" aria-labelledby={`${uid}-county`}>
        <h4 id={`${uid}-county`}>{p.countyTitle}</h4>
        <div className="hdir__actions">
          <Phone number={EVAC_FACTS.county.phone} />
          <ExtLink href={EVAC_FACTS.county.url} newTab={c.newTab} hrefLang="en">
            {c.website}
          </ExtLink>
        </div>
        <p className="hdir__meta">
          {p.address}: {EVAC_FACTS.county.address}
        </p>
      </section>

      <Sources heading={c.sourcesHeading} checked={c.checkedOn(longDate(EVAC_CHECKED, locale))} items={EVAC_FACTS.sources} newTab={c.newTab} report={{ topic: p.view, checked: EVAC_CHECKED }} />
      {paper && createPortal(<EvacPaper plan={plan} paper={paper} />, document.body)}
    </div>
  );
}

/** The printed plan: only this is visible while printing (family-plan.css). */
function EvacPaper({ plan, paper }: { plan: EvacState; paper: Paper }) {
  const p = EVACUATE_COPY[paper.lang];
  const sections = evacPrintSections(plan, paper.lang, paper.mode);
  const blank = paper.mode === "blank";
  return (
    <div className="plan-print" lang={paper.lang}>
      <h1>{p.paperTitle}</h1>
      <p>{blank ? p.paperBlankLead : p.paperMade(longDate(todayIso(), LOCALE[paper.lang]))}</p>
      <p>{p.paperKeep}</p>
      {sections.map((s) => (
        <section key={s.id}>
          <h2>{s.title}</h2>
          {s.entries.map((e, i) => (
            <div key={i} className="plan-print__entry">
              {e.heading && <h3>{e.heading}</h3>}
              <dl>
                {e.lines.map((l) => (
                  <div key={l.label} className={blank ? `plan-print__blank${l.multiline ? " plan-print__blank--tall" : ""}` : undefined}>
                    <dt>{l.label}</dt>
                    <dd>{l.value || " "}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
          {s.todo.length > 0 && (
            <ul className="plan-print__todo">
              {s.todo.map((t) => (
                <li key={t.label}>
                  <span aria-hidden="true">{t.done ? "☑" : "☐"}</span> {t.label}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
      <p>{p.paperAlerts}</p>
      <p className="plan-print__from">{p.paperFrom}</p>
    </div>
  );
}
