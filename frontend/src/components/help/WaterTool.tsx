// "Is my water safe?": finding your water system and its test results, what
// the State Water Board's Failing / At-Risk ratings mean (never "unsafe": a
// rating is a risk, not a test), boil-water and do-not-drink notices, private
// wells (free testing, nitrate, renters) and who to call. The one choice (where
// the water comes from) stays in this component's state: never stored or sent.
import { useState } from "react";
import { useI18n } from "../../i18n";
import type { HelpCopy } from "../../help/copy";
import { longDate } from "../../help/dates";
import { WATER_CHECKED, WATER_CONTACTS, WATER_FACTS, WATER_LAYERS, WATER_LINKS, WATER_SOURCES } from "../../help/water-facts";
import { WATER_COPY, type WaterSource } from "../../help/water-copy";
import { Choice, ExtLink, FactList, Phone, Result, Sources } from "./ui";

export function WaterTool({
  c,
  onShowOnMap,
  onLegal,
}: {
  c: HelpCopy;
  onShowOnMap: (layer: string, center?: [number, number]) => void;
  onLegal: () => void;
}) {
  const { lang, locale } = useI18n();
  const w = WATER_COPY[lang];
  const [source, setSource] = useState<WaterSource | null>(null);
  const well = source === "well";

  const system = (
    <>
      <section aria-labelledby="water-find">
        <h4 id="water-find">{w.findTitle}</h4>
        <FactList facts={WATER_FACTS.find} />
        <div className="hdir__actions">
          <ExtLink href={WATER_LINKS.lookup} newTab={c.newTab}>
            {w.lookup}
          </ExtLink>
          <ExtLink href={WATER_LINKS.dww} newTab={c.newTab}>
            {w.dww}
          </ExtLink>
          <ExtLink href={WATER_LINKS.ccr} newTab={c.newTab}>
            {w.ccr}
          </ExtLink>
        </div>
      </section>
      <section aria-labelledby="water-risk">
        <h4 id="water-risk">{w.riskTitle}</h4>
        <FactList facts={WATER_FACTS.risk} />
      </section>
    </>
  );

  const wells = (
    <>
      <section aria-labelledby="water-wells">
        <h4 id="water-wells">{w.wellsTitle}</h4>
        <FactList facts={WATER_FACTS.wells} />
        <div className="hdir__actions">
          <ExtLink href={WATER_LINKS.labs} newTab={c.newTab}>
            {w.labs}
          </ExtLink>
        </div>
      </section>
      <section aria-labelledby="water-renters">
        <h4 id="water-renters">{w.rentersTitle}</h4>
        <FactList facts={WATER_FACTS.renters} />
        <p>
          <button type="button" className="linkbtn" onClick={onLegal}>
            {w.legalButton}
          </button>
        </p>
      </section>
    </>
  );

  return (
    <>
      <h3>{w.title}</h3>
      <p className="help__lead">{w.lead}</p>

      <Result tone="warn" title={w.emergencyTitle}>
        <p>{w.emergencyText}</p>
      </Result>

      <section className="hcard" aria-label={w.sourceLegend}>
        <p className="hf__hint">{w.private}</p>
        <Choice
          wide
          legend={w.sourceLegend}
          hint={w.sourceHint}
          value={source}
          onChange={setSource}
          options={(["system", "well", "unsure"] as const).map((v) => ({ value: v, label: w.sources[v] }))}
        />
      </section>

      {/* A well first for well owners; everyone sees everything. */}
      {well ? wells : system}

      <section aria-labelledby="water-notices">
        <h4 id="water-notices">{w.noticesTitle}</h4>
        <FactList facts={WATER_FACTS.notices} />
      </section>

      {well ? system : wells}

      <section aria-labelledby="water-map">
        <h4 id="water-map">{w.mapTitle}</h4>
        <p>{w.mapLead}</p>
        <ul className="hplaces">
          {WATER_LAYERS.map((layer) => (
            <li key={layer}>
              <button type="button" className="linkbtn" onClick={() => onShowOnMap(layer)}>
                {w.layers[layer]}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="water-call">
        <h4 id="water-call">{w.callTitle}</h4>
        <ul className="hplaces">
          {Object.values(WATER_CONTACTS).map((p) => (
            <li key={p.phone}>
              <strong>{p.name[lang]}</strong> {p.phone && <Phone number={p.phone} />}
              {"address" in p && p.address && (
                <>
                  <br />
                  <span className="hf__hint">{p.address}</span>
                </>
              )}
              {"hours" in p && p.hours && (
                <>
                  <br />
                  <span className="hf__hint">{p.hours[lang]}</span>
                </>
              )}
              {"note" in p && p.note && (
                <>
                  <br />
                  <span className="hf__hint">{p.note[lang]}</span>
                </>
              )}
              {"email" in p && p.email && (
                <>
                  <br />
                  {w.emailLabel}: <a href={`mailto:${p.email}`}>{p.email}</a>
                </>
              )}
              <br />
              <ExtLink href={p.url} newTab={c.newTab}>
                {w.website}
                <span className="sr-only"> ({p.name[lang]})</span>
              </ExtLink>
            </li>
          ))}
        </ul>
      </section>

      <p className="hf__hint">{w.notAdvice}</p>
      <Sources
        heading={c.sourcesHeading}
        checked={c.checkedOn(longDate(WATER_CHECKED, locale))}
        items={WATER_SOURCES}
        newTab={c.newTab}
        report={{ topic: w.title, checked: WATER_CHECKED }}
      />
    </>
  );
}
