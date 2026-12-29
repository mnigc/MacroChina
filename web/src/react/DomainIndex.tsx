import { useDataset, useResearch } from "../lib/data";
import { useLang } from "../lib/i18n";
import { hitRate } from "../lib/research";
import DomainCard from "./DomainCards";
import StateBox from "./ui/StateBox";

export default function DomainIndex() {
  const { data, error, loading } = useDataset();
  const { data: research, error: rError, loading: rLoading } = useResearch();
  const lang = useLang();
  const zh = lang === "zh";

  if (loading || rLoading) return <StateBox loading />;
  if (error || rError || !data || !research) return <StateBox error={error ?? rError ?? "缺少研究数据"} />;

  const domains = data.meta.domains ?? research.meta.domains;
  const hits = hitRate(research.ledger);

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <div className="page-hero-grid">
            <div>
              <h1>{zh ? "研究域" : "Research domains"}</h1>
              <p className="lead">
                {zh
                  ? "指标按研究问题分为六个域；域内指标按状态、驱动、验证、资产信号四类角色标注，信号对应到资产映射与台账。"
                  : "Indicators are grouped into six domains by research question; within each domain they carry one of four roles (state, driver, validation, asset signal)."}
              </p>
            </div>
            <div className="page-hero-stats">
              <div className="ph-stat">
                <b>{domains.length}</b>
                <span>{zh ? "研究域" : "domains"}</span>
              </div>
              <div className="ph-stat">
                <b>{research.signals.length}</b>
                <span>{zh ? "信号" : "signals"}</span>
              </div>
              <div className="ph-stat">
                <b>{hits.n ? `${hits.hits}/${hits.n}` : "—"}</b>
                <span>{zh ? "台账命中（已结算）" : "ledger hits (resolved)"}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="domain-grid">
            {domains.map((d) => (
              <DomainCard key={d.id} domain={d} dataset={data} research={research} />
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
