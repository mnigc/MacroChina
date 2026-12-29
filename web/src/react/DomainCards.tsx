import type { Dataset, DomainDef, Research } from "../lib/types";
import { useLang } from "../lib/i18n";
import { indName, valueWithUnit } from "../lib/format";

interface Props {
  domain: DomainDef;
  dataset: Dataset;
  research: Research | null;
}

export default function DomainCard({ domain, dataset, research }: Props) {
  const lang = useLang();
  const zh = lang === "zh";
  const indicators = dataset.indicators.filter((i) => i.domain === domain.id);
  const signals = research?.signals.filter((s) => s.domain === domain.id) ?? [];
  const lead = indicators.find((i) => domain.primary.includes(i.id)) ?? indicators[0];

  return (
    <a className="domain-card" href={`/domains/${domain.id}`}>
      <div className="d-top">
        <span className="d-name">{zh ? domain.name : domain.nameEn}</span>
        <span className="domain-dot" style={{ background: domain.color }} />
      </div>
      <div className="d-tagline">{zh ? domain.tagline : domain.taglineEn ?? domain.tagline}</div>
      <div className="d-desc">{zh ? domain.description : domain.descriptionEn ?? domain.description}</div>
      <div className="d-meta">
        <span>{indicators.length} {zh ? "指标" : "indicators"}</span>
        <span>{signals.length} {zh ? "信号" : "signals"}</span>
        {lead && (
          <span>
            {indName(lead, lang)} {valueWithUnit(lead, lead.latest, lang)}
          </span>
        )}
      </div>
    </a>
  );
}
