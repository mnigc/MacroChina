import { useMemo } from "react";
import { useDataset, useResearch } from "../lib/data";
import { useLang } from "../lib/i18n";
import { directionClass, fmtPlain, fmtSigned, hitRate, toneClass } from "../lib/research";
import StateBox from "./ui/StateBox";

export default function Scorecard() {
  const { data: dataset, error, loading } = useDataset();
  const { data: research, error: rError, loading: rLoading } = useResearch();
  const lang = useLang();
  const zh = lang === "zh";

  const view = useMemo(() => {
    if (!research) return null;
    const hits = hitRate(research.ledger);
    const active = research.signals.filter((s) => s.claim.status === "active");
    const resolved = research.ledger.filter((e) => e.resolved);
    const avgExcess = resolved.length
      ? resolved.reduce((a, e) => a + ((e.returnPct ?? 0) - e.benchmarkMedian), 0) / resolved.length
      : null;
    return { hits, active, resolved, avgExcess };
  }, [research]);

  if (loading || rLoading) return <StateBox loading />;
  if (error || rError || !research || !dataset || !view) {
    return <StateBox error={error ?? rError ?? "缺少研究数据"} />;
  }

  const domainName = (id: string) => {
    const d = (dataset.meta.domains ?? research.meta.domains).find((x) => x.id === id);
    return d ? (zh ? d.name : d.nameEn) : id;
  };

  const { hits, active, resolved, avgExcess } = view;

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <div className="page-hero-grid">
            <div>
              <span className="eyebrow">{zh ? "信号记分卡" : "SIGNAL SCORECARD"}</span>
              <h1>{zh ? "可证伪的信号契约与台账" : "Falsifiable signal contracts and ledger"}</h1>
              <p className="lead">
                {zh
                  ? "每个信号都固定了指标、状态阈值、发布滞后、持有期、主资产与失效条件。每月同步把当时有效的判断写入台账，到期后按资产实际收益与同一样本期基线中位数自动结算，事后不可改写。"
                  : "Each signal fixes its indicator, thresholds, publication lag, horizon, primary asset and falsifier. Every sync records active claims in the ledger and settles them on maturity against realised returns and the same-sample baseline median."}
              </p>
            </div>
            <div className="page-hero-stats">
              <div className="ph-stat">
                <b>{research.signals.length}</b>
                <span>{zh ? "信号" : "signals"}</span>
              </div>
              <div className="ph-stat">
                <b>{active.length}</b>
                <span>{zh ? "有效判断" : "active"}</span>
              </div>
              <div className="ph-stat">
                <b>{hits.rate === null ? "—" : `${hits.rate.toFixed(0)}%`}</b>
                <span>{zh ? `命中率（${hits.n} 条）` : `hit rate (${hits.n})`}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">{zh ? "信号契约" : "CONTRACTS"}</span>
              <h2>{zh ? "当前判断、证据与失效条件" : "Current claims, evidence and falsifiers"}</h2>
              <p className="sub">
                {zh
                  ? `样本数少于 ${research.meta.minSamples} 个的信号不出具结论，仅标注“样本不足”。条件收益均为相对同一样本期无条件基线。`
                  : `Signals with fewer than ${research.meta.minSamples} samples issue no call. Conditional returns are relative to the same-sample unconditional baseline.`}
              </p>
            </div>
          </div>

          <div style={{ display: "grid", gap: 14 }}>
            {research.signals.map((s) => {
              const ev = s.claim.evidence;
              return (
                <article className="panel" id={s.id} key={s.id}>
                  <div className="panel-head">
                    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                      <h3>{zh ? s.name : s.nameEn}</h3>
                      <span className="tag tag-neutral">{domainName(s.domain)}</span>
                      {s.current ? (
                        <span className={toneClass(s.current.tone)}>{zh ? s.current.stateLabel : s.current.stateLabelEn}</span>
                      ) : (
                        <span className="tag tag-stale">{zh ? "无状态" : "No state"}</span>
                      )}
                    </div>
                    <span className="hint">
                      {s.indicator} · lag {s.lagMonths}M · {s.claim.assetName} · {s.claim.horizonMonths}M
                    </span>
                  </div>
                  <div className="panel-body">
                    <p className="claim-text">{s.claim.text}</p>
                    <div className="mapping-grid" style={{ marginTop: 12 }}>
                      <div className="mapping-cell">
                        <div className="m-label">{zh ? "条件中位" : "Cond. median"}</div>
                        <div className={`m-val ${directionClass(ev?.median ?? null)}`}>{ev ? fmtSigned(ev.median, 2) : "—"}</div>
                        <div className="m-sub">{zh ? "样本" : "n"} {ev?.n ?? "—"}</div>
                      </div>
                      <div className="mapping-cell">
                        <div className="m-label">{zh ? "无条件基线中位" : "Baseline median"}</div>
                        <div className="m-val">{ev ? fmtSigned(ev.baselineMedian, 2) : "—"}</div>
                        <div className="m-sub">{zh ? "胜率" : "Win rate"} {ev?.baselineWinRate === null || ev?.baselineWinRate === undefined ? "—" : `${fmtPlain(ev.baselineWinRate, 1)}%`}</div>
                      </div>
                      <div className="mapping-cell">
                        <div className="m-label">{zh ? "超额中位" : "Excess median"}</div>
                        <div className={`m-val ${directionClass(ev?.excessMedian ?? null)}`}>{ev ? fmtSigned(ev.excessMedian, 2) : "—"}</div>
                        <div className="m-sub">t = {ev?.t ?? "—"}</div>
                      </div>
                      <div className="mapping-cell">
                        <div className="m-label">{zh ? "状态胜率" : "State win rate"}</div>
                        <div className="m-val">{ev ? `${fmtPlain(ev.winRate, 1)}%` : "—"}</div>
                        <div className="m-sub">{s.claim.status === "active" ? (zh ? "达到样本门槛" : "Testable") : zh ? "样本不足" : "Thin sample"}</div>
                      </div>
                    </div>
                    <div className="callout" style={{ marginTop: 12 }}>
                      <strong>{zh ? "失效条件：" : "Falsifier: "}</strong>
                      {s.claim.falsifier}
                    </div>
                    <div style={{ marginTop: 10, display: "flex", gap: 12, flexWrap: "wrap", fontSize: 12 }}>
                      <a href={`/mapping?signal=${s.id}`}>{zh ? "在资产映射中查看该信号 →" : "Open in asset mapping →"}</a>
                      <a href={`/indicators/${s.indicator}`}>{zh ? "查看底层指标口径 →" : "Underlying indicator →"}</a>
                      <span className="muted">
                        {zh ? "数据月" : "Data month"} {s.current?.dataMonth ?? "—"} · {zh ? "信号月" : "Signal month"} {s.current?.asOfMonth ?? "—"}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">{zh ? "CLAIM 台账" : "CLAIM LEDGER"}</span>
              <h2>{zh ? "已记录判断与到期结算" : "Recorded claims and maturity settlement"}</h2>
              <p className="sub">
                {zh
                  ? `共 ${research.ledger.length} 条，已结算 ${resolved.length} 条；已结算条目平均超额 ${avgExcess === null ? "—" : fmtSigned(avgExcess, 2)}。`
                  : `${research.ledger.length} entries, ${resolved.length} resolved; average excess on resolved claims ${avgExcess === null ? "—" : fmtSigned(avgExcess, 2)}.`}
              </p>
            </div>
          </div>
          <div className="panel">
            <div className="panel-body matrix-scroll">
              <table className="metric-table">
                <thead>
                  <tr>
                    <th>{zh ? "信号月" : "As of"}</th>
                    <th>{zh ? "数据月" : "Data"}</th>
                    <th>{zh ? "信号" : "Signal"}</th>
                    <th>{zh ? "状态" : "State"}</th>
                    <th>{zh ? "资产" : "Asset"}</th>
                    <th>{zh ? "持有期" : "H"}</th>
                    <th>{zh ? "方向" : "Dir"}</th>
                    <th>{zh ? "基线中位" : "Base med."}</th>
                    <th>{zh ? "入场" : "Entry"}</th>
                    <th>{zh ? "结算" : "Resolve"}</th>
                    <th>{zh ? "实际收益" : "Return"}</th>
                    <th>{zh ? "结果" : "Outcome"}</th>
                  </tr>
                </thead>
                <tbody>
                  {research.ledger.map((e) => (
                    <tr key={e.id}>
                      <td>{e.asOfMonth}</td>
                      <td>{e.dataMonth}</td>
                      <td>{zh ? e.signalName : e.signalNameEn}</td>
                      <td>{e.stateLabel}</td>
                      <td>{e.assetName}</td>
                      <td>{e.horizonMonths}M</td>
                      <td>{e.direction > 0 ? (zh ? "高于基线" : "Beat") : zh ? "低于基线" : "Lag"}</td>
                      <td>{fmtSigned(e.benchmarkMedian, 2)}</td>
                      <td>{e.entryDate ?? "—"}</td>
                      <td>{e.resolveDate ?? "—"}</td>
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
                </tbody>
              </table>
            </div>
          </div>
          <div className="callout" style={{ marginTop: 14 }}>
            <strong>{zh ? "台账规则：" : "Ledger rules: "}</strong>
            {zh
              ? "判断方向以“条件中位收益是否高于同一样本期无条件基线中位数”定义；到期时若实际收益高于基线中位数则命中（方向为负则相反）。台账保存在 data/claim-ledger.json，随代码一起版本化。"
              : "Direction is whether the conditional median beats the same-sample unconditional baseline median; on maturity a claim hits if the realised return is above the baseline median (reversed for negative direction). Stored in data/claim-ledger.json and versioned with the code."}
          </div>
        </div>
      </section>
    </>
  );
}
