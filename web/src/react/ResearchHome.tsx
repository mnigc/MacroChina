import { useMemo } from "react";
import { useAssets, useDataset, useResearch } from "../lib/data";
import { useLang } from "../lib/i18n";
import { useTheme } from "../lib/theme";
import { paletteFor } from "../lib/chartTheme";
import { directionClass, fmtPlain, fmtSigned, hitRate, toneClass } from "../lib/research";
import { fmtNumber } from "../lib/format";
import type { Research, Signal } from "../lib/types";
import DomainCard from "./DomainCards";
import StateBox from "./ui/StateBox";

function topSignals(research: Research): Signal[] {
  return [...research.signals]
    .filter((s) => s.claim.status === "active" && !s.current?.stale && s.claim.evidence)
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
    const hits = hitRate(research.ledger);
    return {
      domains,
      cur,
      hits,
      active: research.signals.filter((s) => s.claim.status === "active" && !s.current?.stale),
      top: topSignals(research),
    };
  }, [data, research]);

  if (loading || rLoading) return <StateBox loading />;
  if (error || rError || !data || !research || !view) {
    return <StateBox error={error ?? rError ?? "缺少研究数据，请先运行 npm run sync"} />;
  }

  const { domains, cur, hits, active, top } = view;
  const quadrantLabel = zh ? cur.quadrantLabel : data.meta.quadrants?.[cur.quadrant]?.labelEn ?? cur.quadrant;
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
          <div className="page-hero-grid">
            <div>
              <h1>{zh ? "中国宏观研究终端" : "China macro research terminal"}</h1>
              <p className="lead">
                {zh
                  ? `${data.indicators.length} 个指标按六个研究域组织，${research.signals.length} 个信号映射到 A 股、国债、黄金、商品与汇率；每月记录判断，到期按实际收益与基线中位数结算。`
                  : `${data.indicators.length} indicators across six research domains; ${research.signals.length} signals mapped to A-share indices, CGBs, gold, commodities and FX. Claims are recorded monthly and settled against realised returns and the baseline median.`}
              </p>
            </div>
            <div className="page-hero-stats">
              <div className="ph-stat">
                <b>{data.indicators.length}</b>
                <span>{zh ? "指标" : "indicators"}</span>
              </div>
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
          <div className="section-head">
            <div className="sh-main">
              <h2>{zh ? "当前判断" : "Current view"}</h2>
              <span className="sh-note">
                {zh ? `月度数据 ${data.meta.asOfMonth} · 行情 ${data.meta.asOfDate}` : `Monthly data ${data.meta.asOfMonth} · Market ${data.meta.asOfDate}`}
              </span>
            </div>
            <a className="section-link" href="/scorecard">
              {zh ? "信号契约 →" : "Signal contracts →"}
            </a>
          </div>
          <div className="two-col two-col-stretch">
            <article className="panel">
              <div className="panel-head">
                <h3>{zh ? "周期象限与五因子" : "Cycle quadrant and five factors"}</h3>
                <span className="hint">
                  {quadrantLabel} · {data.meta.asOfMonth}
                </span>
              </div>
              <div className="panel-body">
                <div className="factor-grid">
                  <div className="mapping-cell">
                    <div className="m-label">{zh ? "当前象限" : "Quadrant"}</div>
                    <div className="m-val" style={{ color: P.red }}>{quadrantLabel}</div>
                    <div className="m-sub">
                      {zh ? "增长 Z" : "Growth Z"} {fmtNumber(cur.growthZ, 2, true)} · {zh ? "价格 Z" : "Price Z"} {fmtNumber(cur.priceZ, 2, true)}
                    </div>
                  </div>
                  {factors.map(([key, label, score]) => (
                    <div className="mapping-cell" key={key}>
                      <div className="m-label">{label}</div>
                      <div className="m-val">{score.toFixed(1)}</div>
                      <div className="m-sub">{zh ? "50 为历史均值" : "50 = historical mean"}</div>
                    </div>
                  ))}
                </div>
                <p className="chart-note" style={{ marginTop: 8, padding: 0 }}>
                  {zh
                    ? `象限由增长 Z 与价格 Z 决定，轴零线 ±${data.regime.quadrantBand ?? 0.2}σ 滞回缓冲带内延续上一象限${cur.quadrantRaw && cur.quadrantRaw !== cur.quadrant ? "（本月处于缓冲带内）" : ""}；当落入滞胀象限时请结合 CPI Z（${fmtNumber(cur.cpiZ, 2)}）与 PPI Z（${fmtNumber(cur.ppiZ, 2)}）区分上游成本拉动与终端通胀；回测滞后 1 个月。`
                    : `Quadrant from growth and price Z with a ±${data.regime.quadrantBand ?? 0.2}σ hysteresis band around zero${cur.quadrantRaw && cur.quadrantRaw !== cur.quadrant ? " (currently inside the band)" : ""}. In stagflation check CPI Z (${fmtNumber(cur.cpiZ, 2)}) vs PPI Z (${fmtNumber(cur.ppiZ, 2)}) to separate upstream cost shocks from consumer inflation. Backtests lag by 1 month.`}
                </p>
              </div>
            </article>

            <article className="panel">
              <div className="panel-head">
                <h3>{zh ? "样本达标判断（按 |t| 排序）" : "Claims with enough samples (by |t|)"}</h3>
                <span className="hint">{active.length} / {research.signals.length}</span>
              </div>
              <div className="panel-body">
                <div className="signal-list">
                  {top.map((s) => {
                    const ev = s.claim.evidence;
                    return (
                      <div className="signal-row" key={s.id} style={{ gridTemplateColumns: "1fr" }}>
                        <div>
                          <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                            <span className="signal-name">{zh ? s.name : s.nameEn}</span>
                            {s.current && (
                              <span className={toneClass(s.current.tone)}>
                                {zh ? s.current.stateLabel : s.current.stateLabelEn}
                              </span>
                            )}
                            <span className="claim-meta" style={{ marginLeft: "auto", marginTop: 0 }}>
                              {zh ? s.claim.assetName : s.claim.assetNameEn} · {s.claim.horizonMonths}M
                            </span>
                          </div>
                          <div className="claim-meta">
                            {zh ? "均值差" : "Mean diff"} {ev ? fmtSigned(ev.diffMean ?? null, 2) : "—"} · {zh ? "中位" : "med"}{" "}
                            {ev ? fmtSigned(ev.median, 2) : "—"}% · t {ev?.t ?? "—"} · n {ev?.n ?? "—"} · {zh ? "胜率" : "win"}{" "}
                            {ev ? `${fmtPlain(ev.winRate, 1)}%` : "—"}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {!top.length && <p className="muted">{zh ? "暂无达到样本门槛的判断（不代表统计显著）。" : "No claims above the sample threshold (sample sufficiency is not significance)."}</p>}
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div className="sh-main">
              <h2>{zh ? "研究域" : "Research domains"}</h2>
              <span className="sh-note">
                {zh ? "域内指标按状态、驱动、验证、资产信号四类角色标注" : "Indicators carry one of four roles: state, driver, validation, asset signal"}
              </span>
            </div>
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
            <div className="sh-main">
              <h2>{zh ? "资产与台账" : "Assets and ledger"}</h2>
              <span className="sh-note">
                {zh ? `资产区间自 2018 年起；台账共 ${research.ledger.length} 条` : `Asset history since 2018; ${research.ledger.length} ledger entries`}
              </span>
            </div>
          </div>
          <div className="two-col two-col-stretch">
            <article className="panel">
              <div className="panel-head">
                <h3>{zh ? "资产表现" : "Asset performance"}</h3>
                <a className="hint" href="/mapping">{zh ? "资产映射 →" : "Asset mapping →"}</a>
              </div>
              <div className="panel-body matrix-scroll">
                <table className="metric-table">
                  <thead>
                    <tr>
                      <th>{zh ? "资产" : "Asset"}</th>
                      <th>{zh ? "年化收益" : "Ann. return"}</th>
                      <th>{zh ? "年化波动" : "Ann. vol"}</th>
                      <th>{zh ? "最大回撤" : "Max DD"}</th>
                      <th>{zh ? "累计收益" : "Total"}</th>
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
            </article>

            <article className="panel">
              <div className="panel-head">
                <h3>{zh ? "台账" : "Claim ledger"}</h3>
                <a className="hint" href="/scorecard">{zh ? "完整台账 →" : "Full ledger →"}</a>
              </div>
              <div className="panel-body matrix-scroll">
                <table className="metric-table">
                  <thead>
                    <tr>
                      <th>{zh ? "信号月" : "As of"}</th>
                      <th>{zh ? "信号" : "Signal"}</th>
                      <th>{zh ? "资产" : "Asset"}</th>
                      <th>{zh ? "持有" : "H"}</th>
                      <th>{zh ? "实际收益" : "Return"}</th>
                      <th>{zh ? "结果" : "Outcome"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {research.ledger.slice(0, 8).map((e) => (
                      <tr key={e.id}>
                        <td>{e.asOfMonth}</td>
                        <td>{zh ? e.signalName : e.signalNameEn}</td>
                        <td>{zh ? e.assetName : e.assetNameEn ?? e.assetName}</td>
                        <td>{e.horizonMonths}M</td>
                        <td className={directionClass(e.returnPct)}>{e.resolved ? fmtSigned(e.returnPct, 2) : "—"}</td>
                        <td>
                          {e.resolved ? (
                            <span className={e.hit ? "ledger-hit" : "ledger-miss"}>{e.hit ? (zh ? "命中" : "Hit") : zh ? "落空" : "Miss"}</span>
                          ) : (
                            <span className="ledger-pending">{zh ? "待结算" : "Pending"}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {!research.ledger.length && (
                      <tr>
                        <td colSpan={6} className="muted" style={{ fontSize: 12 }}>
                          {zh
                            ? "暂无记录：月末最后一个交易日收盘确认后自动写入，非月末同步只结算到期条目"
                            : "No entries yet: written at confirmed month-end close; mid-month syncs only settle matured claims"}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </article>
          </div>
        </div>
      </section>
    </>
  );
}
