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
    const active = research.signals.filter((s) => s.claim.status === "active" && !s.current?.stale);
    const resolved = research.ledger.filter((e) => e.resolved);
    const avgExcess = resolved.length
      ? resolved.reduce(
          (a, e) => a + (e.direction || 1) * ((e.returnPct ?? 0) - (e.benchmarkMean ?? e.benchmarkMedian ?? 0)),
          0,
        ) / resolved.length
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
              <h1>{zh ? "信号契约与台账" : "Signal contracts and ledger"}</h1>
              <p className="lead">
                {zh
                  ? "每个信号固定指标、状态阈值、发布滞后、持有期、主资产与代码化失效条件。仅在月末最后交易日收盘确认后写入当前判断，到期月完整结束后按建仓时非本状态补集均值基准结算，已写入条目不再修改。"
                  : "Each signal fixes its indicator, thresholds, publication lag, horizon, primary asset and coded falsifier. Claims are written only after confirmed month-end close and settled after the maturity month completes against the complement-mean benchmark frozen at entry; entries are never rewritten."}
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
              <h2>{zh ? "信号契约" : "Contracts"}</h2>
              <span className="sh-note">
                {zh
                  ? `代表相位样本少于 ${research.meta.minSamples} 个不出具结论；均值差与 Welch t 对比非本状态补集，无条件基线并列展示`
                  : `No directional call when representative-phase n < ${research.meta.minSamples}; mean difference and Welch t compare against the non-state complement, with unconditional baseline shown alongside`}
              </span>
            </div>
          </div>

          <div style={{ display: "grid", gap: 8 }}>
            {research.signals.map((s) => {
              const ev = s.claim.evidence;
              const fs = s.claim.falsifierStatus ?? null;
              const fsBadge = !fs
                ? null
                : fs.status === "pass"
                  ? { cls: "tag tag-live", text: zh ? "失效检验：通过" : "Falsifier: pass" }
                  : fs.status === "warning"
                    ? { cls: "tag tag-stale", text: zh ? "失效检验：预警" : "Falsifier: warning" }
                    : fs.status === "breached"
                      ? { cls: "tag tag-breach", text: zh ? "触发失效" : "Falsifier breached" }
                      : { cls: "tag tag-neutral", text: zh ? `失效检验：积累中 ${fs.ledgerSettled}/${fs.minSettled}` : `Falsifier: ${fs.ledgerSettled}/${fs.minSettled} settled` };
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
                      {s.current?.stale && (
                        <span className="tag tag-stale">{zh ? "数据滞后" : "Stale data"}</span>
                      )}
                      {fsBadge && <span className={fsBadge.cls}>{fsBadge.text}</span>}
                    </div>
                    <span className="hint">
                      {s.indicator} · lag {s.lagMonths}M · {zh ? s.claim.assetName : s.claim.assetNameEn} · {s.claim.horizonMonths}M
                    </span>
                  </div>
                  <div className="panel-body">
                    <p className="claim-text">{zh ? s.claim.text : s.claim.textEn ?? s.claim.text}</p>
                    <div className="mapping-grid" style={{ marginTop: 8 }}>
                      <div className="mapping-cell">
                        <div className="m-label">{zh ? "条件均值" : "Cond. mean"}</div>
                        <div className={`m-val ${directionClass(ev?.mean ?? null)}`}>{ev ? fmtSigned(ev.mean, 2) : "—"}</div>
                        <div className="m-sub">{zh ? "中位" : "Median"} {ev ? fmtSigned(ev.median, 2) : "—"} · n {ev?.n ?? "—"}</div>
                      </div>
                      <div className="mapping-cell">
                        <div className="m-label">{zh ? "补集均值（非本状态）" : "Complement mean"}</div>
                        <div className="m-val">{ev ? fmtSigned(ev.complementMean ?? null, 2) : "—"}</div>
                        <div className="m-sub">{zh ? "全样本基线中位" : "Uncond. median"} {ev ? fmtSigned(ev.baselineMedian, 2) : "—"}</div>
                      </div>
                      <div className="mapping-cell">
                        <div className="m-label">{zh ? "均值差 vs 补集" : "Mean diff vs comp."}</div>
                        <div className={`m-val ${directionClass(ev?.diffMean ?? null)}`}>{ev ? fmtSigned(ev.diffMean ?? null, 2) : "—"}</div>
                        <div className="m-sub">Welch t = {ev?.t ?? "—"}{ev?.t !== null && ev?.t !== undefined && Math.abs(ev.t) >= 2 ? (zh ? "（|t|≥2）" : " (|t|≥2)") : ""}</div>
                      </div>
                      <div className="mapping-cell">
                        <div className="m-label">{zh ? "状态胜率" : "State win rate"}</div>
                        <div className="m-val">{ev ? `${fmtPlain(ev.winRate, 1)}%` : "—"}</div>
                        <div className="m-sub">
                          {zh ? "基线胜率" : "Base"} {ev?.baselineWinRate === null || ev?.baselineWinRate === undefined ? "—" : `${fmtPlain(ev.baselineWinRate, 1)}%`} · {s.claim.status === "active" ? (zh ? "样本达标" : "n ok") : zh ? "样本不足" : "Thin n"}
                        </div>
                      </div>
                    </div>
                    <div className="callout" style={{ marginTop: 8 }}>
                      <strong>{zh ? "失效条件：" : "Falsifier: "}</strong>
                      {zh ? s.claim.falsifier : s.claim.falsifierEn ?? s.claim.falsifier}
                      {fs && fs.ledgerSettled > 0 && (
                        <div className="m-sub" style={{ marginTop: 4 }}>
                          {zh
                            ? `当前台账实测：已结算 ${fs.ledgerSettled} 笔（命中 ${fs.ledgerHits} 笔，命中率 ${fs.ledgerHitRate}%），方向调整平均超额 ${fmtSigned(fs.ledgerAvgExcess, 2)}。`
                            : `Current ledger: ${fs.ledgerSettled} settled (${fs.ledgerHits} hits, ${fs.ledgerHitRate}%), mean direction-adjusted excess ${fmtSigned(fs.ledgerAvgExcess, 2)}.`}
                        </div>
                      )}
                    </div>
                    <div style={{ marginTop: 8, display: "flex", gap: 12, flexWrap: "wrap", fontSize: 11.5 }}>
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
            <div className="sh-main">
              <h2>{zh ? "台账" : "Ledger"}</h2>
              <span className="sh-note">
                {zh
                  ? `共 ${research.ledger.length} 条，已结算 ${resolved.length} 条，已结算方向调整平均超额 ${avgExcess === null ? "—" : fmtSigned(avgExcess, 2)}`
                  : `${research.ledger.length} entries, ${resolved.length} resolved, direction-adjusted avg excess ${avgExcess === null ? "—" : fmtSigned(avgExcess, 2)}`}
              </span>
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
                    <th>{zh ? "结算基准" : "Benchmark"}</th>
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
                      <td>{zh ? e.stateLabel : e.stateLabelEn ?? e.stateLabel}</td>
                      <td>{zh ? e.assetName : e.assetNameEn ?? e.assetName}</td>
                      <td>{e.horizonMonths}M</td>
                      <td>{e.direction > 0 ? (zh ? "高于基线" : "Beat") : zh ? "低于基线" : "Lag"}</td>
                      <td title={`${zh ? "全样本基线中位" : "Unconditional median"}: ${fmtSigned(e.benchmarkMedian, 2)}`}>{fmtSigned(e.benchmarkMean ?? e.benchmarkMedian, 2)}</td>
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
              {!research.ledger.length && (
                <p className="muted" style={{ marginTop: 8, fontSize: 12 }}>
                  {zh
                    ? "台账暂无记录：只有在月末最后一个交易日收盘确认后才会写入当月判断（月中同步不写入、不提前锁定），到期月完整结束后自动结算。"
                    : "No ledger entries yet: claims are written only after the last trading day of the month is confirmed at close, and settled only once the maturity month has fully completed."}
                </p>
              )}
            </div>
          </div>
          <div className="callout" style={{ marginTop: 8 }}>
            <strong>{zh ? "结算规则：" : "Settlement: "}</strong>
            {zh
              ? "方向由建仓时“条件均值 − 补集均值”的符号决定（与 Welch t 同号）：direction 为正时实际收益高于建仓时冻结的非本状态补集均值（benchmarkMean）记为命中，为负则相反；方向调整平均超额 = direction ×（实际收益 − 结算基准），方向一致时恒为正贡献。台账保存在 data/claim-ledger.json，随代码版本化，事后不改写，不补写历史月份。"
              : "Direction is set by the sign of conditional mean minus complement mean at entry (same sign as Welch t). A positive direction hits when realised return exceeds the complement mean frozen at entry (benchmarkMean), and vice versa for a negative direction; direction-adjusted excess = direction × (return − settlement benchmark). Stored in data/claim-ledger.json, versioned, never rewritten or backfilled."}
          </div>
        </div>
      </section>
    </>
  );
}
