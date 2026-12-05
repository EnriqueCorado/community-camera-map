// Work tab → "Smoke at work": what Cal/OSHA's wildfire smoke rule (8 CCR
// §5141.1) requires at a given AQI for PM2.5, with the nearest AirNow
// monitor's reading for a Stanislaus city. Nothing typed leaves the page: the
// only request is the same fixed county-wide monitor list for everyone, and
// the nearest monitor is picked here.
import { useEffect, useState } from "react";
import { useI18n } from "../../i18n";
import type { HelpCopy } from "../../help/copy";
import { SMOKE_COPY } from "../../help/smoke-copy";
import { SMOKE_CHECKED, SMOKE_FACTS } from "../../help/smoke-facts";
import { HEAT_FACTS } from "../../help/heat-facts";
import { HEAT_CITIES } from "../../help/heat-forecast";
import { getMonitors } from "../../help/smoke-airnow";
import { aqiBand, nearestMonitor, parseAqi, smokeTier, type Monitor } from "../../help/smoke";
import { longDate } from "../../help/dates";
import { ExtLink, FactList, Field, Phone, Result, Sources, type Tone } from "./ui";
import "./smoke.css";

type Reading = { status: "loading" } | { status: "error" } | { status: "ok"; list: Monitor[] };

export function SmokeTool({ c, onLegal }: { c: HelpCopy; onLegal: () => void }) {
  const { lang, locale } = useI18n();
  const s = SMOKE_COPY[lang];
  const [city, setCity] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [reading, setReading] = useState<Reading | null>(null);
  const [typed, setTyped] = useState("");

  // One county-wide request; the city only picks a monitor from it, here.
  const wantReadings = city !== "";
  useEffect(() => {
    if (!wantReadings) return;
    let live = true;
    setReading({ status: "loading" });
    getMonitors().then(
      (list) => live && setReading({ status: "ok", list }),
      () => live && setReading({ status: "error" }),
    );
    return () => {
      live = false;
    };
  }, [wantReadings, attempt]);

  const place = HEAT_CITIES.find((x) => x.id === city);
  const near = place && reading?.status === "ok" ? nearestMonitor(reading.list, place.lat, place.lon) : null;
  const typedAqi = parseAqi(typed);
  const typedBad = typed.trim() !== "" && typedAqi == null;
  // A typed number wins; the monitor is only a stand-in.
  const aqi = typedAqi ?? (typedBad ? null : (near?.aqi ?? null));
  const tier = aqi == null ? null : smokeTier(aqi);
  const tone: Tone = tier === "required" ? "bad" : tier === "covered" ? "warn" : "info";
  const title = aqi == null ? "" : tier === "required" ? s.resultRequired(aqi) : tier === "covered" ? s.resultCovered(aqi) : s.resultBelow(aqi);

  return (
    <>
      <p className="help__lead">{s.lead}</p>

      <section className="hcard" aria-labelledby="smoke-step1">
        <h3 id="smoke-step1">{s.step1}</h3>
        <div className="hform">
          <Field label={s.city} hint={s.cityHint} wide>
            {({ id, describedBy }) => (
              <select id={id} aria-describedby={describedBy} className="hf__input" value={city} onChange={(e) => setCity(e.target.value)}>
                <option value="">{s.chooseCity}</option>
                {HEAT_CITIES.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <div aria-live="polite">
          {city && reading?.status === "loading" && <p>{c.loading}</p>}
          {city && reading?.status === "error" && (
            <p>
              {s.readingError}{" "}
              <button type="button" className="linkbtn" onClick={() => setAttempt((n) => n + 1)}>
                {s.retry}
              </button>
            </p>
          )}
          {city && reading?.status === "ok" && !near && <p>{s.readingNone}</p>}
          {city && near && (
            <>
              <p className="hstat smoke__aqi">{s.reading(near.aqi, aqiBand(near.aqi)[lang])}</p>
              <p className="hf__hint">
                {near.name && s.readingWhere(near.name, Math.max(1, Math.round(near.miles)))} {near.time && s.readingTime(near.time)}
              </p>
            </>
          )}
        </div>
        {city && reading?.status === "ok" && (
          <p className="hf__hint">
            <ExtLink href={SMOKE_FACTS.airNow.url} newTab={c.newTab} hrefLang="en">
              {s.attribution}
            </ExtLink>
          </p>
        )}
        <p className="hf__hint">{s.readingCaveat}</p>
      </section>

      <section className="hcard" aria-labelledby="smoke-step2">
        <h3 id="smoke-step2">{s.step2}</h3>
        <div className="hform">
          <Field label={s.aqi} hint={s.aqiHint}>
            {({ id, describedBy }) => (
              <input
                id={id}
                aria-describedby={describedBy}
                aria-invalid={typedBad || undefined}
                className="hf__input"
                inputMode="numeric"
                autoComplete="off"
                maxLength={4}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
              />
            )}
          </Field>
        </div>
        <div aria-live="polite">
          {typedBad && <p role="alert">{s.aqiInvalid}</p>}
          {aqi == null && !typedBad && <p className="hf__hint">{s.needMore}</p>}
          {aqi != null && tier && (
            <Result tone={tone} title={title}>
              <p className="hf__hint">{typedAqi != null ? s.basisTyped : s.basisMonitor}</p>
              {tier === "below" ? (
                <p>{s.belowText}</p>
              ) : (
                <>
                  <h4>{s.at151Title}</h4>
                  <FactList facts={SMOKE_FACTS.at151} />
                  {tier === "required" ? (
                    <>
                      <h4>{s.over500Title}</h4>
                      <FactList facts={SMOKE_FACTS.over500} />
                    </>
                  ) : (
                    <p>{s.next500}</p>
                  )}
                </>
              )}
            </Result>
          )}
        </div>
        <FactList facts={SMOKE_FACTS.scope} />
        <h4>{s.exemptionsTitle}</h4>
        <p>{s.exemptionsLead}</p>
        <FactList facts={SMOKE_FACTS.exemptions} />
      </section>

      <h3>{s.findTitle}</h3>
      <p>{s.findText}</p>
      <ul>
        <li>
          <ExtLink href={SMOKE_FACTS.airNow.url} newTab={c.newTab} hrefLang="en">
            {s.findAirNow}
          </ExtLink>
        </li>
        <li>
          <ExtLink href={SMOKE_FACTS.airNow.fireUrl} newTab={c.newTab} hrefLang="en">
            {s.findFire}
          </ExtLink>
        </li>
      </ul>

      <h3>{s.healthTitle}</h3>
      <Result tone="bad" title={s.emergency}>
        <p>
          <a href="tel:911" className="hphone">
            {s.call911}
          </a>
        </p>
      </Result>
      <FactList facts={SMOKE_FACTS.health} />

      <h3>{s.reportTitle}</h3>
      <p>{s.reportLead}</p>
      <div className="hcard">
        <p className="hdir__meta">{HEAT_FACTS.calOshaLine.name[lang]}</p>
        <div className="hdir__actions">
          <Phone number={HEAT_FACTS.calOshaLine.phone} />
          <ExtLink href={lang === "es" ? HEAT_FACTS.calOshaLine.urlEs : HEAT_FACTS.calOshaLine.url} newTab={c.newTab} hrefLang={lang}>
            {c.website}
          </ExtLink>
        </div>
      </div>
      <section className="hcard" aria-labelledby="smoke-office">
        <h4 id="smoke-office">{HEAT_FACTS.modestoOffice.name[lang]}</h4>
        <div className="hdir__actions">
          <Phone number={HEAT_FACTS.modestoOffice.phone} />
          <span>
            {s.email}: <a href={`mailto:${HEAT_FACTS.modestoOffice.email}`}>{HEAT_FACTS.modestoOffice.email}</a>
          </span>
        </div>
        <p className="hdir__meta">
          {s.address}: {HEAT_FACTS.modestoOffice.address}
        </p>
        <p className="hf__hint">{HEAT_FACTS.modestoOffice.hours[lang]}</p>
      </section>
      <p>
        <ExtLink href={HEAT_FACTS.complaintPage.url} newTab={c.newTab} hrefLang="en">
          {HEAT_FACTS.complaintPage.name[lang]}
        </ExtLink>
      </p>
      <FactList facts={HEAT_FACTS.complaint} />

      <h3>{s.rightsTitle}</h3>
      <FactList facts={SMOKE_FACTS.rights} />
      <p className="hf__hint">
        {s.notAdvice}{" "}
        <button type="button" className="linkbtn" onClick={onLegal}>
          {s.legalButton}
        </button>
      </p>

      <Sources heading={c.sourcesHeading} checked={c.checkedOn(longDate(SMOKE_CHECKED, locale))} items={SMOKE_FACTS.sources} newTab={c.newTab} report={{ topic: s.view, checked: SMOKE_CHECKED }} />
    </>
  );
}
