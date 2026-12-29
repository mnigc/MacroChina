import { useMemo } from "react";
import { useAssets, useDataset, useResearch } from "../lib/data";
import { useLang } from "../lib/i18n";
import { useTheme } from "../lib/theme";
import { paletteFor } from "../lib/chartTheme";
import { directionClass, fmtPlain, fmtSigned, hitRate, toneClass } from "../lib/research";
import type { Research, Signal } from "../lib/types";
import DomainCard from "./DomainCards";
import StateBox from "./ui/StateBox";

function topSignals(research: Research): Signal[] {
  return [...research.signals]
    .filter((s) => s.claim.status === "active" && s.claim.evidence)
    .sort((a, b) => Math.abs(b.claim.evidence?.t ?? 0) - Math.abs(a.claim.evidence?.t ?? 0))
    .slice(0, 4);
}

export default function ResearchHome() {
  const { data, error, loading } = useDataset();
  const { data: research, error: rError, loading: rLoading } = useResearch();
  const { data: assets } = useAssets();
  const lang = useLang();
  const theme = useTheme();
  const zh = lang === "zh";
  const P = paletteFor(theme);

  const view = useMemo(() => {
    if (!data || !research) return null;
    const domains = data.meta.domains ?? research.meta.domains;
    const cur = data.regime.current;
    const resolved = research.ledger.filter((e) => e.resolved);
    const hits = hitRate(research.ledger);
    return {
      domains,
      cur,
      resolved,
      hits,
      active: research.signals.filter((s) => s.claim.status === "active"),
      top: topSignals(research),
    };
  }, [data, research]);

  if (loading || rLoading) return <StateBox loading />;
  if (error || rError || !data || !research || !view) {
    return <StateBox error={error ?? rError ?? "缺少研究数据，请先运行 npm run sync"} />;
  }

  const { domains, cur, hits, active, top } = view;
  const factors: [string, string, number][] = [
    ["growth", zh ? "增长" : "Growth", cur.growthScore],
    ["price", zh ? "价格" : "Prices", cur.priceScore],
    ["credit", zh ? "信用" : "Credit", cur.creditScore],
    ["external", zh ? "外部" : "External", cur.externalScore],
    ["liquidity", zh ? "政策流动性" : "Policy liquidity", cur.liquidityScore],
  ];

  return (
    <>
      <section className="research-hero">
        <div className="container">
          <span className="eyebrow">MACROCHINA · RESEARCH TERMINAL</span>
          <h1>{zh ? "从指标读数到可证伪的资产判断" : "From macro readings to falsifiable asset calls"}</h1>
          <p className="lead">
            {zh
              ? "指标不再按“特色 / 特别 / 特殊”陈列，而是按研究问题重组为六个研究域；每个域给出自研合成指标、公开的信号契约与失效条件，并把信号接到 A 股、国债、黄金、商品与汇率上做时点正确的非重叠回测。"
              : "Indicators are reorganised by research question into six domains. Each domain carries proprietary composites, public signal contracts with falsifiers, and point-in-time, non-overlapping backtests mapped to A-shares, CGBs, gold, commodities and FX."}
          </p>
          <div className="hero-kpis">
            <div className="hero-kpi">
              <b>{data.indicators.length}</b>
              <span>{zh ? "指标（含 10 个新增自研口径）" : "indicators (10 new proprietary)"}</span>
            </div>
            <div className="hero-kpi">
              <b>{domains.length}</b>
              <span>{zh ? "研究域，按问题而非层级组织" : "research domains"}</span>
            </div>
            <div className="hero-kpi">
              <b>{research.signals.length}</b>
              <span>{zh ? "可证伪信号（含失效条件）" : "falsifiable signals"}</span>
            </div>
            <div className="hero-kpi">
              <b>{hits.rate === null ? "—" : `${hits.rate.toFixed(0)}%`}</b>
              <span>
                {zh
                  ? `台账已结算 ${hits.n} 条（命中 ${hits.hits}）`
                  : `${hits.n} resolved claims (${hits.hits} hits)`}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">{zh ? "当前判断" : "CURRENT VIEW"}</span>
              <h2>{zh ? "周期位置与本月信号记分卡" : "Cycle position and this month's signal scorecard"}</h2>
              <p className="sub">
                {zh
                  ? `月度评分截至 ${data.meta.asOfMonth}，行情截至 ${data.meta.asOfDate}。信号判断按发布滞后对齐，台账逐月记录、到期结算。`
                  : `Monthly scores as of ${data.meta.asOfMonth}; market data as of ${data.meta.asOfDate}. Claims are lagged to publication and settled on maturity.`}
              </p>
            </div>
            <a className="section-link" href="/scorecard">
              {zh ? "查看全部信号契约 →" : "All signal contracts →"}
            </a>
          </div>
          <div className="two-col">
            <article className="panel">
              <div className="panel-head">
                <h3>{zh ? "周期象限与五因子" : "Cycle quadrant and five factors"}</h3>
                <span className="hint">
                  {cur.quadrantLabel} · {data.meta.asOfMonth}
                </span>
              </div>
              <div className="panel-body">
                <div className="mapping-grid">
                  <div className="mapping-cell">
                    <div className="m-label">{zh ? "当前象限" : "Quadrant"}</div>
                    <div className="m-val" style={{ color: P.red }}>{cur.quadrantLabel}</div>
                    <div className="m-sub">{cur.quadrant} · Z {cur.compositeZ}</div>
                  </div>
                  {factors.map(([key, label, score]) => (
                    <div className="mapping-cell" key={key}>
                      <div className="m-label">{label}</div>
                      <div className="m-val">{score.toFixed(1)}</div>
                      <div className="m-sub">{zh ? "得分（50 为均值）" : "score (50 = mean)"}</div>
                    </div>
                  ))}
                </div>
                <p className="chart-note" style={{ marginTop: 12 }}>
                  {zh
                    ? "象限由增长动能与价格温度决定；信用、外部与政策流动性为辅助验证维度。历史回测中的象限信号额外滞后 1 个月才用于交易。"
                    : "The quadrant is set by growth momentum and price pressure; credit, external and liquidity are cross-checks. Backtests lag the quadrant by one month before trading."}
                </p>
              </div>
            </article>

            <article className="panel">
              <div className="panel-head">
                <h3>{zh ? "本月有效判断" : "Active claims"}</h3>
                <span className="hint">{active.length} / {research.signals.length}</span>
              </div>
              <div className="panel-body">
                <div className="signal-list">
                  {top.map((s) => (
                    <div className="signal-row" key={s.id} style={{ gridTemplateColumns: "1fr" }}>
                      <div>
                        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                          <span className="signal-name">{zh ? s.name : s.nameEn}</span>
                          {s.current && (
                            <span className={toneClass(s.current.tone)}>
                              {zh ? s.current.stateLabel : s.current.stateLabelEn}
                            </span>
                          )}
                        </div>
                        <div className="claim-text" style={{ marginTop: 4 }}>{s.claim.text}</div>
                        <div className="claim-meta">
                          {s.claim.assetName} · {s.claim.horizonMonths}M · {zh ? "样本" : "n"} {s.claim.evidence?.n} · t {s.claim.evidence?.t ?? "—"}
                        </div>
                      </div>
                    </div>
                  ))}
                  {!top.length && <p className="muted">{zh ? "暂无达到样本门槛的有效判断。" : "No active claims yet."}</p>}
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">{zh ? "研究域" : "RESEARCH DOMAINS"}</span>
              <h2>{zh ? "按研究问题进入六个域" : "Enter six research domains"}</h2>
              <p className="sub">
                {zh
                  ? "每个域包含状态、驱动、验证与资产信号四类指标，并给出对应的自研合成、信号契约与资产证据。"
                  : "Each domain groups state, driver, validation and asset-signal indicators with composites, contracts and asset evidence."}
              </p>
            </div>
            <a className="section-link" href="/domains">
              {zh ? "研究域总览 →" : "All domains →"}
            </a>
          </div>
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
              <span className="eyebrow">{zh ? "资产映射" : "ASSET MAPPING"}</span>
              <h2>{zh ? "信号 → 资产：条件收益与基线对比" : "Signals to assets: conditional returns vs baseline"}</h2>
              <p className="sub">
                {zh
                  ? "每个信号、每类资产、每个持有期都给出无条件基线与条件分布；样本不足 10 个不出具结论。点击进入完整矩阵与事件研究。"
                  : "Every signal, asset and horizon carries an unconditional baseline and conditional distribution; fewer than 10 samples yields no call."}
              </p>
            </div>
            <a className="section-link" href="/mapping">
              {zh ? "打开资产映射 →" : "Open asset mapping →"}
            </a>
          </div>
          <div className="panel">
            <div className="panel-body matrix-scroll">
              <table className="metric-table">
                <thead>
                  <tr>
                    <th>{zh ? "资产" : "Asset"}</th>
                    <th>{zh ? "年化收益" : "Ann. return"}</th>
                    <th>{zh ? "年化波动" : "Ann. vol"}</th>
                    <th>{zh ? "最大回撤" : "Max DD"}</th>
                    <th>{zh ? "累计收益" : "Total return"}</th>
                  </tr>
                </thead>
                <tbody>
                  {(assets?.assets ?? []).map((a) => (
                    <tr key={a.id}>
                      <td>{zh ? a.name : a.nameEn}</td>
                      <td className={directionClass(a.stats.annualReturn)}>{fmtSigned(a.stats.annualReturn, 2)}</td>
                      <td>{fmtPlain(a.stats.annualVol, 1)}%</td>
                      <td>{fmtPlain(a.stats.maxDrawdown, 1)}%</td>
                      <td className={directionClass(a.stats.totalReturn)}>{fmtSigned(a.stats.totalReturn, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">{zh ? "可证伪" : "FALSIFIABILITY"}</span>
              <h2>{zh ? "Claim 台账：写下判断，到期结算" : "Claim ledger: write it down, settle on maturity"}</h2>
              <p className="sub">
                {zh
                  ? "每月同步时把当时有效的判断连同失效条件写入台账；到期后按资产实际收益与基线中位数自动判定命中或落空。"
                  : "Each sync records active claims with their falsifiers; on maturity the ledger scores them against realised returns and the baseline median."}
              </p>
            </div>
            <a className="section-link" href="/scorecard">
              {zh ? "完整台账 →" : "Full ledger →"}
            </a>
          </div>
          <div className="panel">
            <div className="panel-body matrix-scroll">
              <table className="metric-table">
                <thead>
                  <tr>
                    <th>{zh ? "信号月" : "As of"}</th>
                    <th>{zh ? "信号" : "Signal"}</th>
                    <th>{zh ? "状态" : "State"}</th>
                    <th>{zh ? "资产" : "Asset"}</th>
                    <th>{zh ? "持有期" : "Horizon"}</th>
                    <th>{zh ? "基线中位" : "Baseline"}</th>
                    <th>{zh ? "实际收益" : "Return"}</th>
                    <th>{zh ? "结果" : "Outcome"}</th>
                  </tr>
                </thead>
                <tbody>
                  {research.ledger.slice(0, 6).map((e) => (
                    <tr key={e.id}>
                      <td>{e.asOfMonth}</td>
                      <td>{zh ? e.signalName : e.signalNameEn}</td>
                      <td>{e.stateLabel}</td>
                      <td>{e.assetName}</td>
                      <td>{e.horizonMonths}M</td>
                      <td>{fmtSigned(e.benchmarkMedian, 2)}</td>
                      <td>{e.resolved ? fmtSigned(e.returnPct, 2) : "—"}</td>
                      <td>
                        {e.resolved ? (
                          <span className={e.hit ? "ledger-hit" : "ledger-miss"}>{e.hit ? (zh ? "命中" : "Hit") : zh ? "落空" : "Miss"}</span>
                        ) : (
                          <span className="ledger-pending">{zh ? "待结算" : "Pending"}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
