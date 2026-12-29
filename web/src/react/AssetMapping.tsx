import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useResearch } from "../lib/data";
import { useLang } from "../lib/i18n";
import { useTheme } from "../lib/theme";
import { axesFor, lineSeries, paletteFor, tooltipBase } from "../lib/chartTheme";
import { directionClass, fmtPlain, fmtSigned, toneClass } from "../lib/research";
import type { ConditionMetrics, Research, Signal } from "../lib/types";
import EChart from "./charts/EChart";
import StateBox from "./ui/StateBox";

type MetricKey = "excessMedian" | "median" | "winRate";

function hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha.toFixed(2)})`;
}

function metricValue(m: ConditionMetrics | null | undefined, metric: MetricKey): number | null {
  if (!m) return null;
  const v = m[metric];
  return Number.isFinite(v) ? (v as number) : null;
}

function cellHeat(value: number | null, metric: MetricKey, red: string, green: string): CSSProperties {
  if (value === null) return {};
  const centered = metric === "winRate" ? value - 50 : value;
  const scale = metric === "winRate" ? 30 : 8;
  const alpha = Math.min(0.55, 0.06 + (Math.abs(centered) / scale) * 0.45);
  const bg = centered >= 0 ? hexToRgba(red, alpha) : hexToRgba(green, alpha);
  return { background: bg, color: Math.abs(centered) > scale * 0.55 ? "var(--on-ink)" : "var(--ink)" };
}

function findSignal(research: Research, id: string): Signal {
  return research.signals.find((s) => s.id === id) ?? research.signals[0];
}

export default function AssetMapping() {
  const { data: research, error, loading } = useResearch();
  const lang = useLang();
  const theme = useTheme();
  const zh = lang === "zh";
  const P = paletteFor(theme);
  const A = axesFor(theme);

  const [horizon, setHorizon] = useState(3);
  const [signalId, setSignalId] = useState("");
  const [assetId, setAssetId] = useState("csi300");
  const [metric, setMetric] = useState<MetricKey>("excessMedian");

  useEffect(() => {
    if (!research) return;
    const params = new URLSearchParams(window.location.search);
    const qs = params.get("signal");
    const qa = params.get("asset");
    if (qs && research.signals.some((s) => s.id === qs)) setSignalId(qs);
    else setSignalId((prev) => prev || research.signals[0]?.id || "");
    if (qa && research.assetStats[qa]) setAssetId(qa);
    else if (!research.assetStats[assetId]) setAssetId(research.meta.assets[0]?.id ?? "csi300");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [research]);

  const view = useMemo(() => {
    if (!research || !signalId) return null;
    const signal = findSignal(research, signalId);
    const cell = signal.backtests?.[assetId]?.[String(horizon)] ?? null;
    const stateRows = signal.states.map((st) => ({
      state: st,
      m: cell?.states?.[st.id] ?? null,
    }));
    const currentMetrics = signal.current ? cell?.states?.[signal.current.state] ?? null : null;
    return { signal, cell, stateRows, currentMetrics };
  }, [research, signalId, assetId, horizon]);

  const barOption = useMemo(() => {
    if (!view || !view.cell) return null;
    const { signal, cell } = view;
    const labels = signal.states.map((s) => (zh ? s.label : s.labelEn ?? s.id));
    const values = signal.states.map((s) => cell.states?.[s.id]?.median ?? null);
    const baseline = cell.baseline?.median ?? null;
    return {
      animationDuration: 520,
      grid: { left: 48, right: 16, top: 30, bottom: 28 },
      tooltip: { ...tooltipBase, valueFormatter: (v: any) => (v === null || v === undefined ? "—" : `${Number(v).toFixed(2)}%`) },
      legend: { top: 0, right: 0, itemWidth: 14, itemHeight: 3, icon: "rect", textStyle: { color: P.ink2, fontSize: 11 } },
      xAxis: { type: "category", data: labels, ...A.category },
      yAxis: { type: "value", ...A.value, axisLabel: { ...A.value.axisLabel, formatter: (v: number) => `${v}%` } },
      series: [
        {
          name: zh ? "条件中位收益" : "Conditional median",
          type: "bar",
          data: values,
          barMaxWidth: 30,
          itemStyle: { color: P.red, borderRadius: [2, 2, 0, 0] },
        },
        {
          name: zh ? "无条件基线" : "Unconditional baseline",
          type: "line",
          data: labels.map(() => baseline),
          symbol: "none",
          lineStyle: { type: "dashed", color: P.muted, width: 1.5 },
          itemStyle: { color: P.muted },
        },
      ],
    };
  }, [view, zh, P, A]);

  const eventOption = useMemo(() => {
    if (!view) return null;
    const { signal } = view;
    const byState = signal.events?.[assetId];
    if (!byState) return null;
    const states = signal.states.filter((st) => byState[st.id]);
    if (!states.length) return null;
    const window = signal.events?.[assetId]?.[states[0].id]?.window ?? [-5, 60];
    const x = window.map((v) => (v > 0 ? `+${v}` : String(v)));
    const colors = [P.red, P.gold, P.teal, P.purple, P.green];
    return {
      animationDuration: 520,
      grid: { left: 46, right: 16, top: 32, bottom: 30 },
      tooltip: {
        ...tooltipBase,
        valueFormatter: (v: any) => (v === null || v === undefined ? "—" : `${Number(v).toFixed(2)}%`),
      },
      legend: { top: 0, right: 0, itemWidth: 14, itemHeight: 3, icon: "rect", textStyle: { color: P.ink2, fontSize: 11 } },
      xAxis: {
        type: "category",
        data: x,
        boundaryGap: false,
        ...A.category,
        axisLabel: { ...A.category.axisLabel, interval: Math.max(0, Math.ceil(x.length / 7) - 1) },
      },
      yAxis: { type: "value", ...A.value, axisLabel: { ...A.value.axisLabel, formatter: (v: number) => `${v}%` } },
      series: states.map((st, i) =>
        lineSeries(
          `${zh ? st.label : st.labelEn ?? st.id} (n=${byState[st.id].n})`,
          byState[st.id].avg,
          colors[i % colors.length],
          { lineStyle: { width: 1.8, color: colors[i % colors.length] } },
        ),
      ),
    };
  }, [view, assetId, zh, P, A]);

  if (loading) return <StateBox loading />;
  if (error || !research) return <StateBox error={error ?? "缺少研究数据"} />;
  if (!view) return <StateBox loading />;

  const { signal, cell, stateRows, currentMetrics } = view;
  const assets = research.meta.assets;
  const assetName = (id: string) => {
    const a = assets.find((x) => x.id === id);
    return a ? (zh ? a.name : a.nameEn) : id;
  };

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <div className="page-hero-grid">
            <div>
              <span className="eyebrow">{zh ? "资产映射" : "ASSET MAPPING"}</span>
              <h1>{zh ? "信号到资产的条件收益" : "From signals to conditional asset returns"}</h1>
              <p className="lead">
                {zh
                  ? "把每个宏观信号的历史状态与 A 股宽基/风格、十年国债 ETF、黄金 ETF、商品与离岸人民币的前瞻收益对齐。所有收益按非重叠抽样计算，入场为信号月末后的下一交易日收盘；宏观信号统一滞后 1 个月。"
                  : "Each macro signal state is aligned with forward returns on A-share indices/styles, the 10Y CGB ETF, gold ETF, commodities and USD/CNH. Samples are non-overlapping; entry is the next close after month-end; macro signals are lagged one month."}
              </p>
            </div>
            <div className="page-hero-stats">
              <div className="ph-stat">
                <b>{research.signals.length}</b>
                <span>{zh ? "信号" : "signals"}</span>
              </div>
              <div className="ph-stat">
                <b>{assets.length}</b>
                <span>{zh ? "资产" : "assets"}</span>
              </div>
              <div className="ph-stat">
                <b>{research.meta.minSamples}</b>
                <span>{zh ? "最小样本" : "min samples"}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="panel">
            <div className="panel-head">
              <h3>{zh ? "选择视图" : "View controls"}</h3>
              <span className="hint">{zh ? "点击矩阵行或单元格可联动下方明细" : "Click matrix rows/cells to update the detail panel"}</span>
            </div>
            <div className="panel-body" style={{ display: "grid", gap: 12 }}>
              <div className="control-row">
                <span className="control-label">{zh ? "持有期" : "Horizon"}</span>
                {research.meta.horizons.map((h) => (
                  <button key={h} type="button" className={`chip ${horizon === h ? "active" : ""}`} onClick={() => setHorizon(h)}>
                    {h}M
                  </button>
                ))}
                <span className="control-label" style={{ marginLeft: 10 }}>{zh ? "矩阵指标" : "Matrix metric"}</span>
                {([
                  ["excessMedian", zh ? "超额中位" : "Excess median"],
                  ["median", zh ? "条件中位" : "Cond. median"],
                  ["winRate", zh ? "胜率" : "Win rate"],
                ] as [MetricKey, string][]).map(([key, label]) => (
                  <button key={key} type="button" className={`chip ${metric === key ? "active" : ""}`} onClick={() => setMetric(key)}>
                    {label}
                  </button>
                ))}
              </div>
              <div className="control-row">
                <span className="control-label">{zh ? "信号" : "Signal"}</span>
                {research.signals.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`chip ${signal.id === s.id ? "active" : ""}`}
                    onClick={() => setSignalId(s.id)}
                  >
                    {zh ? s.name : s.nameEn}
                  </button>
                ))}
              </div>
              <div className="control-row">
                <span className="control-label">{zh ? "资产" : "Asset"}</span>
                {assets.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    className={`chip ${assetId === a.id ? "active" : ""}`}
                    onClick={() => setAssetId(a.id)}
                  >
                    {zh ? a.name : a.nameEn}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="two-col">
            <article className="panel">
              <div className="panel-head">
                <h3>
                  {zh ? signal.name : signal.nameEn} · {assetName(assetId)} · {horizon}M
                </h3>
                {signal.current && (
                  <span className={toneClass(signal.current.tone)}>
                    {zh ? signal.current.stateLabel : signal.current.stateLabelEn}
                  </span>
                )}
              </div>
              <div className="panel-body">
                <p className="claim-text" style={{ marginBottom: 12 }}>{signal.claim.text}</p>
                <div className="matrix-scroll">
                  <table className="metric-table">
                    <thead>
                      <tr>
                        <th>{zh ? "状态" : "State"}</th>
                        <th>{zh ? "样本" : "n"}</th>
                        <th>{zh ? "中位" : "Median"}</th>
                        <th>{zh ? "均值" : "Mean"}</th>
                        <th>{zh ? "胜率" : "Win rate"}</th>
                        <th>{zh ? "超额中位" : "Excess med."}</th>
                        <th>t</th>
                        <th>{zh ? "结论" : "Call"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stateRows.map(({ state, m }) => (
                        <tr key={state.id} className={signal.current?.state === state.id ? "is-selected" : ""}>
                          <td>
                            <span className={toneClass(state.tone)}>{zh ? state.label : state.labelEn ?? state.id}</span>
                          </td>
                          <td>{m ? m.n : "—"}</td>
                          <td className={directionClass(m?.median ?? null)}>{m ? fmtSigned(m.median, 2) : "—"}</td>
                          <td className={directionClass(m?.mean ?? null)}>{m ? fmtSigned(m.mean, 2) : "—"}</td>
                          <td>{m ? `${fmtPlain(m.winRate, 1)}%` : "—"}</td>
                          <td className={directionClass(m?.excessMedian ?? null)}>{m ? fmtSigned(m.excessMedian, 2) : "—"}</td>
                          <td>{m?.t === null || m?.t === undefined ? "—" : fmtPlain(m.t, 2)}</td>
                          <td>
                            {m ? (
                              <span className={m.enough ? "tag tag-live" : "tag tag-stale"}>
                                {m.enough ? (zh ? "可检验" : "Testable") : zh ? "样本不足" : "Thin"}
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>
                        </tr>
                      ))}
                      <tr>
                        <td>{zh ? "无条件基线" : "Baseline"}</td>
                        <td>{cell?.baseline?.n ?? "—"}</td>
                        <td className={directionClass(cell?.baseline?.median ?? null)}>
                          {cell?.baseline ? fmtSigned(cell.baseline.median, 2) : "—"}
                        </td>
                        <td className={directionClass(cell?.baseline?.mean ?? null)}>
                          {cell?.baseline ? fmtSigned(cell.baseline.mean, 2) : "—"}
                        </td>
                        <td>{cell?.baseline ? `${fmtPlain(cell.baseline.winRate, 1)}%` : "—"}</td>
                        <td>—</td>
                        <td>—</td>
                        <td>—</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p className="chart-note" style={{ marginTop: 10 }}>
                  {zh
                    ? `当前状态：${signal.current?.stateLabel ?? "—"}；该状态下条件中位收益 ${currentMetrics ? fmtSigned(currentMetrics.median, 2) : "—"}，基线 ${cell?.baseline ? fmtSigned(cell.baseline.median, 2) : "—"}。样本不足 ${research.meta.minSamples} 个不出具结论。`
                    : `Current state: ${signal.current?.stateLabelEn ?? "—"}; conditional median ${currentMetrics ? fmtSigned(currentMetrics.median, 2) : "—"} vs baseline ${cell?.baseline ? fmtSigned(cell.baseline.median, 2) : "—"}. Fewer than ${research.meta.minSamples} samples yields no call.`}
                </p>
              </div>
            </article>

            <article className="panel chart-card">
              <div className="panel-head">
                <h3>{zh ? "各状态条件中位收益 vs 基线" : "Conditional median by state vs baseline"}</h3>
              </div>
              <div className="panel-body">
                {barOption ? <EChart option={barOption} height={260} ariaLabel={zh ? "条件收益柱状图" : "Conditional return bars"} /> : <p className="muted">{zh ? "暂无数据" : "No data"}</p>}
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="panel">
            <div className="panel-head">
              <h3>{zh ? "当前状态矩阵（信号 × 资产）" : "Current-state matrix (signal × asset)"}</h3>
              <span className="hint">
                {horizon}M · {metric === "excessMedian" ? (zh ? "超额中位收益" : "Excess median") : metric === "median" ? (zh ? "条件中位收益" : "Conditional median") : zh ? "胜率" : "Win rate"}
              </span>
            </div>
            <div className="panel-body matrix-scroll">
              <table className="metric-table">
                <thead>
                  <tr>
                    <th>{zh ? "信号 / 状态" : "Signal / state"}</th>
                    {assets.map((a) => (
                      <th key={a.id}>{zh ? a.name : a.nameEn}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {research.signals.map((s) => (
                    <tr key={s.id} className={`clickable ${s.id === signal.id ? "is-selected" : ""}`} onClick={() => setSignalId(s.id)}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{zh ? s.name : s.nameEn}</div>
                        <div style={{ fontSize: 10.5, color: "var(--muted)", marginTop: 2 }}>
                          {s.current ? (zh ? s.current.stateLabel : s.current.stateLabelEn) : "—"}
                        </div>
                      </td>
                      {assets.map((a) => {
                        const m = s.current ? s.backtests?.[a.id]?.[String(horizon)]?.states?.[s.current.state] : null;
                        const v = m && m.enough ? metricValue(m, metric) : null;
                        return (
                          <td
                            key={a.id}
                            className="cell-heat"
                            style={{ ...cellHeat(v, metric, P.red, P.green), cursor: "pointer" }}
                            title={m ? `n=${m.n}, median=${fmtSigned(m.median, 2)}, baseline=${fmtSigned(m.baseline?.median ?? null, 2)}` : ""}
                            onClick={(ev) => {
                              ev.stopPropagation();
                              setSignalId(s.id);
                              setAssetId(a.id);
                            }}
                          >
                            {v === null ? "—" : metric === "winRate" ? `${v.toFixed(0)}%` : fmtSigned(v, 2)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="panel-body" style={{ paddingTop: 0 }}>
              <p className="chart-note">
                {zh
                  ? "矩阵每格为“该信号当前状态下”的条件指标；条件样本不足 10 个显示为 —。红色表示高于基线/胜率高于 50%，绿色表示低于基线。点击行切换信号，点击单元格同时切换资产。"
                  : "Each cell is the conditional metric for the signal's current state; cells with fewer than 10 samples show —. Red is above baseline / win rate above 50%, green below."}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="two-col">
            <article className="panel chart-card">
              <div className="panel-head">
                <h3>{zh ? "事件研究：状态切换后 [-5, +60] 交易日" : "Event study: [-5, +60] trading days around state switches"}</h3>
                <span className="hint">{zh ? signal.name : signal.nameEn} · {assetName(assetId)}</span>
              </div>
              <div className="panel-body">
                {eventOption ? (
                  <EChart option={eventOption} height={280} ariaLabel={zh ? "事件研究路径" : "Event study paths"} />
                ) : (
                  <p className="muted">{zh ? "该信号或资产暂无足够的状态切换事件。" : "No sufficient state-switch events for this signal/asset."}</p>
                )}
              </div>
            </article>

            <article className="panel">
              <div className="panel-head">
                <h3>{zh ? "资产统计（2018 起）" : "Asset statistics (since 2018)"}</h3>
              </div>
              <div className="panel-body matrix-scroll">
                <table className="metric-table">
                  <thead>
                    <tr>
                      <th>{zh ? "资产" : "Asset"}</th>
                      <th>{zh ? "年化" : "Ann."}</th>
                      <th>{zh ? "波动" : "Vol"}</th>
                      <th>{zh ? "回撤" : "Max DD"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {assets.map((a) => {
                      const st = research.assetStats[a.id];
                      return (
                        <tr key={a.id} className={a.id === assetId ? "is-selected" : ""}>
                          <td>
                            {zh ? a.name : a.nameEn}
                            <div style={{ fontSize: 10.5, color: "var(--muted)" }}>{zh ? a.note : a.kind}</div>
                          </td>
                          <td className={directionClass(st?.annualReturn ?? null)}>{fmtSigned(st?.annualReturn ?? null, 2)}</td>
                          <td>{fmtPlain(st?.annualVol ?? null, 1)}%</td>
                          <td>{fmtPlain(st?.maxDrawdown ?? null, 1)}%</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="callout">
            <strong>{zh ? "方法说明：" : "Method notes: "}</strong>
            <ul style={{ marginTop: 6, paddingLeft: 18, fontSize: 12.5, lineHeight: 1.8 }}>
              {research.meta.notes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
