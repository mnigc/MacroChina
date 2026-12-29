import { useDataset, useResearch } from "../lib/data";
import { useLang } from "../lib/i18n";
import { fmtSigned, hitRate } from "../lib/research";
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
              <span className="eyebrow">{zh ? "研究域" : "RESEARCH DOMAINS"}</span>
              <h1>{zh ? "六个研究域" : "Six research domains"}</h1>
              <p className="lead">
                {zh
                  ? "不再用“特色 / 特别 / 特殊”给指标贴层级标签，而是按研究者真正会问的问题重组：增长在什么位置、信用是否扩张、地产链与财政如何对冲、价格如何传导、外部约束多强、政策立场如何映射到资产。每个域内部再区分状态、驱动、验证与资产信号四类角色。"
                  : "Instead of tier labels, indicators are grouped by the questions a researcher actually asks: where growth sits, whether credit is expanding, how property and fiscal policy offset each other, how inflation transmits, how binding external constraints are, and how policy stance maps to assets."}
              </p>
            </div>
            <div className="page-hero-stats">
              <div className="ph-stat">
                <b>{domains.length}</b>
                <span>{zh ? "研究域" : "domains"}</span>
              </div>
              <div className="ph-stat">
                <b>{research.signals.length}</b>
                <span>{zh ? "信号契约" : "signals"}</span>
              </div>
              <div className="ph-stat">
                <b>{hits.rate === null ? "—" : `${hits.rate.toFixed(0)}%`}</b>
                <span>{zh ? "台账命中率" : "hit rate"}</span>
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

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">{zh ? "怎么读" : "HOW TO READ"}</span>
              <h2>{zh ? "从读数到证据链" : "From readings to an evidence chain"}</h2>
            </div>
          </div>
          <div className="method-cards">
            <div className="method-card">
              <h3>{zh ? "状态与驱动" : "State and drivers"}</h3>
              <p>{zh ? "状态指标回答“现在在哪”，驱动指标回答“为什么变化”；两者都带滚动 Z 与历史分位。" : "State indicators locate the present; drivers explain change; both carry rolling Z-scores and percentiles."}</p>
            </div>
            <div className="method-card">
              <h3>{zh ? "验证与资产信号" : "Validation and asset signals"}</h3>
              <p>{zh ? "验证指标用于交叉核对官方读数；资产信号把状态映射为对可交易资产的相对基线判断。" : "Validation indicators cross-check official readings; asset signals map states into relative-to-baseline calls on tradable assets."}</p>
            </div>
            <div className="method-card">
              <h3>{zh ? "可证伪" : "Falsifiable"}</h3>
              <p>{zh ? "每个信号固定状态阈值、持有期与失效条件，写入 claim 台账并按月结算。" : "Each signal fixes its thresholds, horizon and falsifier, recorded in the claim ledger and settled monthly."}</p>
            </div>
          </div>
          <div className="callout" style={{ marginTop: 16 }}>
            {zh ? (
              <>
                需要横向比较信号与资产？前往 <a href="/mapping">资产映射</a>；查看全部契约与台账？前往{" "}
                <a href="/scorecard">信号记分卡</a>；查口径与公式？前往 <a href="/indicators">指标字典</a> 与{" "}
                <a href="/methodology">方法论</a>。当前台账已结算 {hits.n} 条，累计超额中位收益均值（已结算）
                {hits.n
                  ? ` ${fmtSigned(
                      research.ledger.filter((e) => e.resolved).reduce((a, e) => a + (e.returnPct ?? 0) - e.benchmarkMedian, 0) / hits.n,
                      2,
                    )}`
                  : " —"}
                。
              </>
            ) : (
              <>
                Compare signals across assets in <a href="/mapping">Asset Mapping</a>, read all contracts in the{" "}
                <a href="/scorecard">Signal Scorecard</a>, or check definitions in the <a href="/indicators">Data Dictionary</a> and{" "}
                <a href="/methodology">Methodology</a>.
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
