import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useResearch } from "../lib/data";
import { useLang } from "../lib/i18n";
import { useTheme } from "../lib/theme";
import { axesFor, lineSeries, paletteFor, tooltipBase } from "../lib/chartTheme";
import { directionClass, fmtPlain, fmtSigned, toneClass } from "../lib/research";
import type { ConditionMetrics, Research, Signal } from "../lib/types";
import EChart from "./charts/EChart";
import StateBox from "./ui/StateBox";

type MetricKey = "diffMean" | "excessMedian" | "median" | "winRate";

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

function cellHeat(value: number | null, metric: MetricKey, red: string, green: string, baseWinRate: number | null | undefined, horizon: number): CSSProperties {
  if (value === null) return {};
  const centered = metric === "winRate" ? value - (baseWinRate ?? 50) : value;
  // 胜率色阶按相对全样本基线胜率的偏离计；收益色阶随持有期平方根缩放（3M 基准尺度 8pp）
  const scale = metric === "winRate" ? 20 : 8 * Math.sqrt(horizon / 3);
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
  const [metric, setMetric] = useState<MetricKey>("diffMean");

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
    const window = byState[states[0].id]?.window ?? [-5, 60];
    const x = window.map((v) => (v > 0 ? `+${v}` : String(v)));
    const colors = [P.red, P.gold, P.teal, P.purple, P.green];
    const bandStateId = signal.current && byState[signal.current.state] ? signal.current.state : states[0].id;
    const bandColorIdx = states.findIndex((st) => st.id === bandStateId);
    const bandColor = colors[Math.max(0, bandColorIdx) % colors.length];
    const bandSt = byState[bandStateId];
    const lowerData = bandSt.avg.map((a, k) => (a !== null && bandSt.se?.[k] !== null && bandSt.se?.[k] !== undefined ? a - (bandSt.se[k] as number) : null));
    const widthData = bandSt.avg.map((a, k) => (a !== null && bandSt.se?.[k] !== null && bandSt.se?.[k] !== undefined ? 2 * (bandSt.se[k] as number) : null));
    const legendLabels = states.map((st) => `${zh ? st.label : st.labelEn ?? st.id} (n=${byState[st.id].n})`);
    const series: any[] = states.map((st, i) =>
      lineSeries(
        legendLabels[i],
        byState[st.id].avg,
        colors[i % colors.length],
        {
          lineStyle: { width: st.id === bandStateId ? 2.4 : 1.5, color: colors[i % colors.length], type: st.id === bandStateId ? "solid" : "dashed" },
          z: st.id === bandStateId ? 5 : 3,
        },
      ),
    );
    if (bandSt.se?.some((v) => v !== null)) {
      series.push(
        lineSeries("__band_low", lowerData, bandColor, { stack: "ev-se", showSymbol: false, symbol: "none", lineStyle: { opacity: 0, width: 0 }, silent: true, z: 1 }),
        lineSeries("__band_width", widthData, bandColor, {
          stack: "ev-se",
          showSymbol: false,
          symbol: "none",
          lineStyle: { opacity: 0, width: 0 },
          areaStyle: { color: hexToRgba(bandColor, 0.12) },
          silent: true,
          z: 1,
        }),
      );
    }
    return {
      animationDuration: 520,
      grid: { left: 46, right: 16, top: 32, bottom: 30 },
      tooltip: {
        ...tooltipBase,
        formatter: (params: any) => {
          const arr = Array.isArray(params) ? params.filter((p) => !String(p.seriesName).startsWith("__band")) : [];
          if (!arr.length) return "";
          const k = arr[0].dataIndex;
          const head = `${zh ? "交易日" : "Day"} ${x[k]}`;
          const lines = arr.map((p: any) => {
            const stIdx = legendLabels.indexOf(String(p.seriesName));
            const st = stIdx >= 0 ? byState[states[stIdx].id] : null;
            const seVal = st?.se?.[k];
            const cnt = st?.count?.[k];
            const seText = seVal !== null && seVal !== undefined ? ` ±${Number(seVal).toFixed(2)}%` : "";
            const nText = cnt !== undefined ? ` (n=${cnt})` : "";
            const valText = p.value === null || p.value === undefined ? "—" : `${Number(p.value).toFixed(2)}%`;
            return `${p.marker ?? ""}${p.seriesName}: ${valText}${seText}${nText}`;
          });
          return `<div>${head}</div>${lines.join("<br/>")}`;
        },
      },
      legend: { top: 0, right: 0, data: legendLabels, itemWidth: 14, itemHeight: 3, icon: "rect", textStyle: { color: P.ink2, fontSize: 11 } },
      xAxis: {
        type: "category",
        data: x,
        boundaryGap: false,
        ...A.category,
        axisLabel: { ...A.category.axisLabel, interval: Math.max(0, Math.ceil(x.length / 7) - 1) },
      },
      yAxis: { type: "value", ...A.value, axisLabel: { ...A.value.axisLabel, formatter: (v: number) => `${v}%` } },
      series,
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

  // 判断文案随当前选中的“信号 / 资产 / 持有期”实时生成，不再固定显示主资产默认期限的文案
  let dynamicClaimText = "";
  const curLabel = signal.current ? (zh ? signal.current.stateLabel : signal.current.stateLabelEn) : "";
  const ev = currentMetrics;
  const base = cell?.baseline ?? null;
  if (!signal.current) {
    dynamicClaimText = zh ? "当前无可用信号状态（数据尚未发布）。" : "No usable signal state (data not yet published).";
  } else if (!ev || !base || !ev.complement?.n) {
    dynamicClaimText = zh
      ? `所选「${curLabel}」状态下，${assetName(assetId)}在 ${horizon}M 持有期下暂无足够非重叠样本或补集对照样本。`
      : `Insufficient non-overlapping or complement samples for the ${curLabel} state on ${assetName(assetId)} over ${horizon}M.`;
  } else {
    const p = ev.phase;
    const phaseText = p
      ? zh
        ? `跨 ${p.nPhases} 个起始相位 n=${p.nMin}–${p.nMax}（中位 ${p.nMedian}，${p.enoughPhases} 个相位样本达标，${p.posDiffShare ?? "—"}% 相位均值差同向）`
        : `Across ${p.nPhases} starting phases: n=${p.nMin}–${p.nMax} (median ${p.nMedian}, ${p.enoughPhases} phases above n threshold, mean diff aligned in ${p.posDiffShare ?? "—"}% of phases)`
      : "";
    if (!ev.enough) {
      dynamicClaimText = zh
        ? `当前状态「${curLabel}」：未来 ${horizon}M ${assetName(assetId)}代表相位非重叠条件样本仅 ${ev.n} 个（<${research.meta.minSamples}），不出具方向结论；条件均值 ${fmtSigned(ev.mean, 2)}%（补集均值 ${fmtSigned(ev.complement?.mean ?? null, 2)}%），无条件基线中位 ${fmtSigned(base.median, 2)}%（n=${base.n}）。${phaseText}。`
        : `In the "${curLabel}" state, only ${ev.n} representative-phase non-overlapping samples for ${assetName(assetId)} over ${horizon}M (<${research.meta.minSamples}); no directional call. Conditional mean ${fmtSigned(ev.mean, 2)}% (complement mean ${fmtSigned(ev.complement?.mean ?? null, 2)}%), unconditional median ${fmtSigned(base.median, 2)}% (n=${base.n}). ${phaseText}.`;
    } else {
      const tVal = ev.t ?? 0;
      const relZh = (ev.direction ?? 0) > 0 ? "高于" : (ev.direction ?? 0) < 0 ? "低于" : "接近";
      const relEn = (ev.direction ?? 0) > 0 ? "above" : (ev.direction ?? 0) < 0 ? "below" : "close to";
      const sigNote = zh
        ? Math.abs(tVal) >= 2
          ? "均值差 |t|≥2，历史条件均值差异较明显；但多信号×多资产检验下约 1/20 格可能纯随机过线，且仍需跨相位与子区间一致才更可信，不构成预测承诺。"
          : "均值差 |t|<2，统计差异不显著，仅作历史条件分布描述。"
        : Math.abs(tVal) >= 2
          ? "Mean difference has |t|≥2. With many signal×asset cells, roughly 1 in 20 can pass by chance alone; cross-phase and subsample consistency matter. Not a forecast guarantee."
          : "Mean difference has |t|<2 and is not statistically significant; descriptive only.";
      dynamicClaimText = zh
        ? `当前状态「${curLabel}」：未来 ${horizon}M ${assetName(assetId)}非重叠条件收益均值 ${fmtSigned(ev.mean, 2)}%，非本状态补集均值 ${fmtSigned(ev.complement.mean, 2)}%（均值差 ${fmtSigned(ev.diffMean, 2)}%，相对补集${relZh}），Welch t=${ev.t ?? "—"}；条件中位 ${fmtSigned(ev.median, 2)}% vs 全样本基线中位 ${fmtSigned(base.median, 2)}%，胜率 ${fmtPlain(ev.winRate, 1)}%（基线 ${fmtPlain(base.winRate, 1)}%），代表相位 n=${ev.n}。${sigNote}${phaseText}。`
        : `In the "${curLabel}" state, ${assetName(assetId)} mean non-overlapping return over ${horizon}M is ${fmtSigned(ev.mean, 2)}% vs non-state complement ${fmtSigned(ev.complement.mean, 2)}% (diff ${fmtSigned(ev.diffMean, 2)}%, ${relEn} complement), Welch t=${ev.t ?? "—"}; median ${fmtSigned(ev.median, 2)}% vs unconditional median ${fmtSigned(base.median, 2)}%, win rate ${fmtPlain(ev.winRate, 1)}% (baseline ${fmtPlain(base.winRate, 1)}%), representative n=${ev.n}. ${sigNote} ${phaseText}.`;
    }
  }

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <div className="page-hero-grid">
            <div>
              <h1>{zh ? "信号与资产收益" : "Signals and asset returns"}</h1>
              <p className="lead">
                {zh
                  ? "条件收益按多相位贪心非重叠抽样计算，t 检验比较本状态与非本状态补集（两组互斥且各自非重叠），方向与均值差同号。资产采用含分红的 ETF 全收益口径，宏观信号滞后 1 个月，入场为信号月末次一交易日收盘。"
                  : "Conditional returns use multi-phase greedy non-overlapping sampling; Welch t compares this state with the non-state complement (mutually exclusive, internally non-overlapping groups), and direction follows the mean difference. Assets use dividend-adjusted ETF total returns, macro signals are lagged one month, and entry is the close after signal month-end."}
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
            <div className="panel-body" style={{ display: "grid", gap: 6 }}>
              <div className="control-row">
                <span className="control-label">{zh ? "持有期" : "Horizon"}</span>
                {research.meta.horizons.map((h) => (
                  <button key={h} type="button" className={`chip ${horizon === h ? "active" : ""}`} onClick={() => setHorizon(h)}>
                    {h}M
                  </button>
                ))}
                <span className="control-label" style={{ marginLeft: 10 }}>{zh ? "矩阵指标" : "Matrix metric"}</span>
                {([
                  ["diffMean", zh ? "均值差(vs补集)" : "Mean diff (comp.)"],
                  ["excessMedian", zh ? "中位超额(vs全样本)" : "Median excess"],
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

      <section className="section section-tight">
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
                <p className="claim-text" style={{ marginBottom: 8 }}>{dynamicClaimText}</p>
                <div className="matrix-scroll">
                  <table className="metric-table">
                    <thead>
                      <tr>
                        <th>{zh ? "状态" : "State"}</th>
                        <th title={zh ? "代表相位样本数（括号内为各起始相位范围）" : "Representative-phase n (range across phases)"}>{zh ? "样本 n" : "n"}</th>
                        <th>{zh ? "条件均值" : "Mean"}</th>
                        <th>{zh ? "补集均值" : "Comp. mean"}</th>
                        <th>{zh ? "均值差" : "Diff mean"}</th>
                        <th>{zh ? "条件中位" : "Median"}</th>
                        <th>{zh ? "胜率" : "Win rate"}</th>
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
                          <td>
                            {m ? m.n : "—"}
                            {m?.phase && m.phase.nMin !== m.phase.nMax && (
                              <div style={{ fontSize: 10, color: "var(--muted)" }}>({m.phase.nMin}–{m.phase.nMax})</div>
                            )}
                          </td>
                          <td className={directionClass(m?.mean ?? null)}>{m ? fmtSigned(m.mean, 2) : "—"}</td>
                          <td>{m?.complement ? fmtSigned(m.complement.mean, 2) : "—"}</td>
                          <td className={directionClass(m?.diffMean ?? null)}>{m ? fmtSigned(m.diffMean ?? null, 2) : "—"}</td>
                          <td className={directionClass(m?.median ?? null)}>{m ? fmtSigned(m.median, 2) : "—"}</td>
                          <td>{m ? `${fmtPlain(m.winRate, 1)}%` : "—"}</td>
                          <td>{m?.t === null || m?.t === undefined ? "—" : fmtPlain(m.t, 2)}</td>
                          <td>
                            {m ? (
                              <span
                                className={m.enough && Math.abs(m.t ?? 0) >= 2 ? "tag tag-live" : m.enough ? "tag tag-neutral" : "tag tag-stale"}
                                title={m.phase ? `相位方向一致占比 ${m.phase.posDiffShare ?? "—"}%，样本达标相位 ${m.phase.enoughPhases}/${m.phase.nPhases}` : ""}
                              >
                                {!m.enough
                                  ? zh ? "样本不足" : "Thin"
                                  : Math.abs(m.t ?? 0) >= 2
                                    ? zh ? "差异较明显" : "Notable"
                                    : zh ? "差异不显著" : "Insignificant"}
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>
                        </tr>
                      ))}
                      <tr>
                        <td>{zh ? "全样本基线" : "Uncond. baseline"}</td>
                        <td>{cell?.baseline?.n ?? "—"}</td>
                        <td className={directionClass(cell?.baseline?.mean ?? null)}>
                          {cell?.baseline ? fmtSigned(cell.baseline.mean, 2) : "—"}
                        </td>
                        <td>—</td>
                        <td>—</td>
                        <td className={directionClass(cell?.baseline?.median ?? null)}>
                          {cell?.baseline ? fmtSigned(cell.baseline.median, 2) : "—"}
                        </td>
                        <td>{cell?.baseline ? `${fmtPlain(cell.baseline.winRate, 1)}%` : "—"}</td>
                        <td>—</td>
                        <td>—</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <p className="chart-note" style={{ marginTop: 8, padding: 0 }}>
                  {zh
                    ? `当前状态：${signal.current?.stateLabel ?? "—"}；“均值差”= 条件均值 − 非本状态补集均值（补集为该代表相位样本中所有非本状态观测，与条件组互斥且各自非重叠），t 亦由这两组计算，故均值差与 t 始终同号。代表相位 n<${research.meta.minSamples} 标“样本不足”。`
                    : `Current state: ${signal.current?.stateLabelEn ?? "—"}. Mean diff = conditional mean − non-state complement mean (mutually exclusive and individually non-overlapping groups on the same representative phase), so diffMean and Welch t always share sign. Representative n < ${research.meta.minSamples} is marked thin.`}
                </p>
              </div>
            </article>

            <article className="panel chart-card">
              <div className="panel-head">
                <h3>{zh ? "各状态中位收益" : "Median return by state"}</h3>
              </div>
              <div className="panel-body">
                {barOption ? <EChart option={barOption} height={260} ariaLabel={zh ? "条件收益柱状图" : "Conditional return bars"} /> : <p className="muted">{zh ? "暂无数据" : "No data"}</p>}
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="section section-tight">
        <div className="container">
          <div className="panel">
            <div className="panel-head">
              <h3>{zh ? "当前状态矩阵（信号 × 资产）" : "Current-state matrix (signal × asset)"}</h3>
              <span className="hint">
                {horizon}M · {metric === "diffMean" ? (zh ? "均值差（条件均值 − 补集均值）" : "Mean diff (cond − comp)") : metric === "excessMedian" ? (zh ? "中位超额（相对全样本基线中位）" : "Median excess vs baseline") : metric === "median" ? (zh ? "条件中位收益（绝对值）" : "Conditional median return") : zh ? "胜率（绝对值）" : "Win rate"}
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
                        const bt = s.backtests?.[a.id]?.[String(horizon)];
                        const m = s.current ? bt?.states?.[s.current.state] : null;
                        const v = m && m.enough ? metricValue(m, metric) : null;
                        return (
                          <td
                            key={a.id}
                            className="cell-heat"
                            style={{ ...cellHeat(v, metric, P.red, P.green, bt?.baseline?.winRate, horizon), cursor: "pointer" }}
                            title={m ? `n=${m.n} (${m.phase ? `${m.phase.nMin}–${m.phase.nMax}` : "—"}), mean=${fmtSigned(m.mean, 2)}, compMean=${fmtSigned(m.complement?.mean ?? null, 2)}, diffMean=${fmtSigned(m.diffMean ?? null, 2)}, t=${m.t ?? "—"}` : ""}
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
            <div className="panel-body" style={{ paddingTop: 6 }}>
              <p className="chart-note" style={{ padding: 0 }}>
                {zh
                  ? `每格为该信号当前状态在代表相位的条件指标，样本少于 ${research.meta.minSamples} 个显示 —（薄样本不涂色块）。均值差、超额中位与条件中位均按正负着色（红正绿负）；胜率按相对该资产全样本基线胜率的高低着色（不固定对 50%）。收益色阶随持有期 √H 缩放。点击行切换信号，点击单元格同时切换资产。`
                  : `Each cell shows the representative-phase metric for the signal's current state; n < ${research.meta.minSamples} shows —. Mean diff / median excess / conditional median are red when positive and green when negative; win rate is colored by deviation from that asset's unconditional baseline win rate. Return color scale scales with √H. Click a row to switch signal, a cell to switch asset too.`}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="section section-tight">
        <div className="container">
          <div className="two-col">
            <article className="panel chart-card">
              <div className="panel-head">
                <h3>{zh ? "状态切换后 [-5, +60] 交易日" : "Event study: [-5, +60] trading days"}</h3>
                <span className="hint">{zh ? signal.name : signal.nameEn} · {assetName(assetId)}</span>
              </div>
              <div className="panel-body">
                {eventOption ? (
                  <>
                    <EChart option={eventOption} height={280} ariaLabel={zh ? "事件研究路径" : "Event study paths"} />
                    <p className="chart-note" style={{ marginTop: 4, padding: 0 }}>
                      {zh
                        ? "基准为状态切换信号日收盘。阴影带为当前（或首个）状态的均值 ±1 倍截面标准误（SE = σ/√n，不含重叠窗口间相关性修正），tooltip 中括号 n 为该交易日仍有效的历史事件数（末端窗口自然衰减）。"
                        : "Rebased to the signal close on the switch date. Shaded band is mean ±1 cross-sectional SE for the current (or first) state; tooltip n shows how many historical events still have data at that trading day."}
                    </p>
                  </>
                ) : (
                  <p className="muted">
                    {signal.events && Object.keys(signal.events).length
                      ? zh
                        ? `该信号的事件路径预计算在主资产与核心资产池（${Object.keys(signal.events).map(assetName).join("、")}）内，当前所选「${assetName(assetId)}」不在事件池中；请切换资产查看，或参考上方该资产的条件收益表。`
                        : `Event paths for this signal are precomputed for its asset pool (${Object.keys(signal.events).map(assetName).join(", ")}), which excludes ${assetName(assetId)}. Switch asset above or use the conditional return table.`
                      : zh
                        ? "该信号历史状态切换次数不足（少于 2 次），无法构建事件路径。"
                        : "Fewer than two state-switch events in history; event path unavailable."}
                  </p>
                )}
              </div>
            </article>

            <article className="panel">
              <div className="panel-head">
                <h3>{zh ? "资产统计（含分红全收益口径，2018 起）" : "Asset stats (total-return basis, since 2018)"}</h3>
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

      <section className="section section-tight">
        <div className="container">
          <div className="callout">
            <strong>{zh ? "方法说明：" : "Method notes: "}</strong>
            <ul style={{ marginTop: 4, paddingLeft: 18, fontSize: 11.5, lineHeight: 1.65 }}>
              {(zh ? research.meta.notes : research.meta.notesEn ?? research.meta.notes).map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
