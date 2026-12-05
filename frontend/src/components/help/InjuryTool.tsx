// Work tab → "Hurt at work": workers' comp steps and deadlines, free state
// help, and a dated letter to report the injury in writing. Everything runs in
// this tab: nothing typed is stored or sent (LetterBuilder only copies, prints
// or downloads the letter on this device).
import { useI18n } from "../../i18n";
import type { HelpCopy } from "../../help/copy";
import { INJURY_COPY } from "../../help/injury-copy";
import { DWC1_URL, INJURY_CHECKED, INJURY_FACTS } from "../../help/injury-facts";
import { injuryLetter } from "../../help/injury-letter";
import { longDate } from "../../help/dates";
import { LetterBuilder } from "./LetterBuilder";
import { ExtLink, FactList, Phone, Result, Sources } from "./ui";

export function InjuryTool({ c, onLegal }: { c: HelpCopy; onLegal: () => void }) {
  const { lang, locale } = useI18n();
  const h = INJURY_COPY[lang];
  return (
    <>
      <p className="help__lead">{h.lead}</p>
      <Result tone="bad" title={h.emergency}>
        <p>
          <a href="tel:911" className="hphone">
            {h.call911}
          </a>
        </p>
      </Result>

      <h3>{h.stepsTitle}</h3>
      <FactList facts={INJURY_FACTS.steps} />
      <p>
        <ExtLink href={DWC1_URL} newTab={c.newTab}>
          {h.formLink}
        </ExtLink>
      </p>
      <p className="hf__hint">{h.formNote}</p>

      <h3>{injuryLetter.title[lang]}</h3>
      <p>{injuryLetter.blurb[lang]}</p>
      <p className="hf__hint">{h.letterNote}</p>
      <LetterBuilder def={injuryLetter} c={c} />

      <h3>{h.medicalTitle}</h3>
      <FactList facts={INJURY_FACTS.medical} />

      <h3>{h.rightsTitle}</h3>
      <FactList facts={INJURY_FACTS.rights} />

      <h3>{h.helpTitle}</h3>
      <p>{h.helpText}</p>
      <div className="hcard">
        <p className="hdir__meta">{INJURY_FACTS.iaLine.name[lang]}</p>
        <div className="hdir__actions">
          <Phone number={INJURY_FACTS.iaLine.phone} />
          <ExtLink href={INJURY_FACTS.iaLine.url} newTab={c.newTab} hrefLang="en">
            {c.website}
          </ExtLink>
        </div>
      </div>
      {INJURY_FACTS.offices.map((o, i) => (
        <section key={o.phone} className="hcard" aria-labelledby={`injury-office-${i}`}>
          <h4 id={`injury-office-${i}`}>{o.name[lang]}</h4>
          <div className="hdir__actions">
            <Phone number={o.phone} />
          </div>
          <p className="hdir__meta">
            {h.address}: {o.address}
          </p>
        </section>
      ))}
      <p className="hf__hint">
        {h.notAdvice}{" "}
        <button type="button" className="linkbtn" onClick={onLegal}>
          {h.legalButton}
        </button>
      </p>

      <Sources heading={c.sourcesHeading} checked={c.checkedOn(longDate(INJURY_CHECKED, locale))} items={INJURY_FACTS.sources} newTab={c.newTab} report={{ topic: h.view, checked: INJURY_CHECKED }} />
    </>
  );
}
