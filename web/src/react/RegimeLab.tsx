import { useMemo } from "react";
import { useDataset } from "../lib/data";
import { axesFor, lineSeries, paletteFor, tooltipBase } from "../lib/chartTheme";
import type { ChartPalette } from "../lib/chartTheme";
import { factorScore, fmtNumber, quadDesc, quadLabel, quadShort, regimeTone, scoreTone } from "../lib/format";
import { useLang } from "../lib/i18n";
import { useTheme } from "../lib/theme";
import EChart from "./charts/EChart";
import QuadrantChart from "./charts/QuadrantChart";
import Gauge from "./ui/Gauge";
import StateBox from "./ui/StateBox";

type Tone = "red" | "gold" | "teal" | "green" | "purple";

function toneColor(tone: Tone, p: ChartPalette): string {
  if (tone === "red") return p.red;
  if (tone === "gold") return p.gold;
  if (tone === "teal") return p.teal;
  if (tone === "purple") return p.purple;
  return p.green;
}

function hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha.toFixed(2)})`;
}

function cellStyle(score: number, p: ChartPalette): { background: string; color: string } {
  const diff = score - 50;
  const alpha = Math.min(0.58, 0.08 + (Math.abs(diff) / 50) * 0.5);
  const background = diff >= 0 ? hexToRgba(p.red, alpha) : hexToRgba(p.green, alpha);
  return { background, color: Math.abs(diff) >= 22 ? "#fffaf0" : "var(--ink)" };
}

function factorDefs(zh: boolean) {
  return [
    { key: "growth", label: zh ? "增长动能" : "Growth", colorKey: "red" as const },
    { key: "price", label: zh ? "价格温度" : "Prices", colorKey: "purple" as const },
    { key: "credit", label: zh ? "信用条件" : "Credit", colorKey: "gold" as const },
    { key: "external", label: zh ? "外部环境" : "External", colorKey: "teal" as const },
    { key: "liquidity", label: zh ? "政策流动性" : "Policy liquidity", colorKey: "blue" as const },
  ];
}

export default function RegimeLab() {
  const { data, error, loading } = useDataset();
  const lang = useLang();
  const theme = useTheme();
  const P = paletteFor(theme);
  const A = axesFor(theme);
  const zh = lang === "zh";
  const FACTORS = useMemo(() => factorDefs(zh), [zh]);

  const view = useMemo(() => {
    if (!data) return null;
    const cur = data.regime.current;
    const history = data.regime.history;

    const counts: Record<string, number> = {};
    for (const p of history) counts[p.quadrant] = (counts[p.quadrant] ?? 0) + 1;

    const lastMonths = history.slice(-12);
    const heatRows: { label: string; values: number[] }[] = [
      ...FACTORS.map((f) => ({ label: f.label, values: lastMonths.map((p) => factorScore(p, f.key)) })),
      { label: zh ? "综合景气" : "Composite", values: lastMonths.map((p) => p.compositeScore) },
    ];

    return { cur, history, counts, lastMonths, heatRows };
  }, [data, FACTORS, zh]);

  const factorLineOption = useMemo(() => {
    if (!view) return null;
    const hist = view.history;
    const keys = hist.map((h) => h.month);
    return {
      animationDuration: 650,
      grid: { left: 44, right: 18, top: 38, bottom: 28 },
      tooltip: { ...tooltipBase, valueFormatter: (v: any) => (v === null || v === undefined ? "—" : Number(v).toFixed(1)) },
      legend: { top: 2, right: 0, itemWidth: 14, itemHeight: 3, icon: "rect", textStyle: { color: P.ink2, fontSize: 11 } },
      xAxis: {
        type: "category",
        data: keys,
        boundaryGap: false,
        ...A.category,
        axisLabel: { ...A.category.axisLabel, interval: Math.max(0, Math.ceil(keys.length / 7) - 1), formatter: (v: string) => v.slice(2).replace("-", ".") },
      },
      yAxis: { type: "value", min: 20, max: 80, ...A.value },
      series: FACTORS.map((f) => {
        const color = P[f.colorKey];
        return lineSeries(
          f.label,
          hist.map((p) => factorScore(p, f.key)),
          color,
          {
            lineStyle: { width: 1.8, color },
            ...(f.key === "growth"
              ? {
                  markLine: {
                    silent: true,
                    symbol: ["none", "none"],
                    label: { show: false },
                    lineStyle: { color: P.faint, type: "dashed", width: 1 },
                    data: [{ yAxis: 50 }],
                  },
                }
              : {}),
          },
        );
      }),
    };
  }, [view, theme, FACTORS, P, A]);

  if (loading || error || !data || !view || !factorLineOption) {
    return (
      <div className="container">
        <StateBox loading={loading} error={error} />
      </div>
    );
  }

  const { cur, history, counts, lastMonths, heatRows } = view;
  const prev = data.regime.prev;
  const qLabel = quadLabel(data.meta, cur.quadrant, lang);
  const qShort = quadShort(data.meta, cur.quadrant, lang);
  const qDesc = quadDesc(data.meta, cur.quadrant, lang);
  const qColor = toneColor(regimeTone(cur.quadrant), P);
  const scoreColor = toneColor(scoreTone(cur.compositeScore), P);
  const order = ["reflation", "recovery", "stagflation", "slowdown"];

  // 环形图配置：象限定义来自 meta.quadrants，颜色随主题色板
  const pieOption = {
    animationDuration: 650,
    tooltip: {
      trigger: "item",
      backgroundColor: "rgba(24,22,18,0.95)",
      borderWidth: 0,
      textStyle: { color: "#F8F4EA", fontSize: 12 },
      formatter: zh ? "{b}<br/>{c} 个月（{d}%）" : "{b}<br/>{c} months ({d}%)",
    },
    legend: { bottom: 0, left: "center", itemWidth: 9, itemHeight: 9, icon: "circle", textStyle: { color: P.ink2, fontSize: 11 }, itemGap: 14 },
    series: [
      {
        type: "pie",
        radius: ["56%", "78%"],
        center: ["50%", "44%"],
        avoidLabelOverlap: true,
        label: { show: false },
        labelLine: { show: false },
        itemStyle: { borderColor: P.paper, borderWidth: 2 },
        data: order
          .filter((k) => (counts[k] ?? 0) > 0)
          .map((k) => ({
            name: quadLabel(data.meta, k, lang),
            value: counts[k],
            itemStyle: { color: toneColor(regimeTone(k), P) },
          })),
      },
    ],
    graphic: [
      { type: "text", left: "center", top: "36%", style: { text: `${history.length}`, fill: P.ink, font: '600 30px "JetBrains Mono", monospace', textAlign: "center" } },
      { type: "text", left: "center", top: "47%", style: { text: zh ? "个月样本" : "monthly obs", fill: P.muted, font: '11px "Noto Sans SC", sans-serif', textAlign: "center" } },
    ],
  };

  return (
    <div className="container">
      <div className="page-hero" style={{ borderBottom: 0, paddingBottom: 0 }}>
        <div className="page-hero-grid">
          <div>
            <span className="eyebrow">Regime Lab</span>
            <h1>{zh ? "周期定位" : "Cycle Position"}</h1>
            <p className="lead">
              {zh
                ? "把核心增长、价格、信用、外部与流动性指标压缩成五个可比较的 Z 分数：增长、价格、信用、外部与政策流动性。以增长为横轴、价格为纵轴，当前落在哪个象限、从哪里来、历史如何分布，一屏看清。"
                : "Core growth, price, credit, external and liquidity indicators compressed into five comparable Z-scores: growth, prices, credit, external and policy liquidity. Growth on the x-axis and prices on the y-axis show which quadrant we are in, how we got here and how history is distributed."}
            </p>
          </div>
          <div className="page-hero-stats">
            <div className="ph-stat">
              <b style={{ color: qColor }}>{qLabel}</b>
              <span>{zh ? "当前象限" : "Current quadrant"}</span>
            </div>
            <div className="ph-stat">
              <b>{fmtNumber(cur.compositeScore, 1)}</b>
              <span>{zh ? "综合景气" : "Composite score"}</span>
            </div>
            <div className="ph-stat">
              <b>{data.regime.asOfMonth}</b>
              <span>{zh ? "评分数据月" : "Score month"}</span>
            </div>
          </div>
        </div>
      </div>

      <section className="regime-top">
        <article className="panel regime-state-card">
          <div className="regime-state-head">
            <div>
              <span className="eyebrow">Current State</span>
              <h2>{qLabel}</h2>
            </div>
            <span className="regime-badge" style={{ background: qColor }}>
              <span className="dot" />
              {qShort}
            </span>
          </div>
          <p className="regime-state-desc">{qDesc}</p>
          <div className="regime-state-grid">
            <div className="rs-mini">
              <div className="k">{zh ? "增长 Z 分数" : "Growth Z-score"}</div>
              <div className={`v ${cur.growthZ >= 0 ? "up" : "down"}`}>{fmtNumber(cur.growthZ, 2, true)}</div>
            </div>
            <div className="rs-mini">
              <div className="k">{zh ? "价格 Z 分数" : "Price Z-score"}</div>
              <div className={`v ${cur.priceZ >= 0 ? "up" : "down"}`}>{fmtNumber(cur.priceZ, 2, true)}</div>
            </div>
            <div className="rs-mini">
              <div className="k">
                {zh ? "综合景气（前值 " : "Composite (prior "}
                {prev ? fmtNumber(prev.compositeScore, 1) : "—"}
                {zh ? "）" : ")"}
              </div>
              <div className="v">{fmtNumber(cur.compositeScore, 1)}</div>
            </div>
            <div className="rs-mini">
              <div className="k">{zh ? "信用 Z / 外部 Z" : "Credit Z / External Z"}</div>
              <div className="v">{fmtNumber(cur.creditZ, 2, true)} / {fmtNumber(cur.externalZ, 2, true)}</div>
            </div>
          </div>
          <p className="muted" style={{ fontSize: 11.5, marginTop: 14, lineHeight: 1.7 }}>
            {zh
              ? `规则口径：两轴滚动 Z 窗口含当期、仅用截至当月已发布数据（无前视）。象限以零线为轴，±${data.regime.quadrantBand ?? 0.2}σ 为滞回缓冲带：任一轴反向突破缓冲带才确认切换，带内维持上一象限${cur.quadrantRaw && cur.quadrantRaw !== cur.quadrant ? "（本月处于缓冲带内）" : ""}。当前 CPI Z ${fmtNumber(cur.cpiZ, 2, true)} / PPI Z ${fmtNumber(cur.ppiZ, 2, true)}，若处滞胀象限可据此判断价格主要由上游 PPI 还是终端 CPI 驱动。模型描述状态而非预测收益。`
              : `Rolling Z windows include t using only data published by month t (no look-ahead). A ±${data.regime.quadrantBand ?? 0.2}σ hysteresis band around zero keeps the prior confirmed quadrant unless an axis reverses beyond the band${cur.quadrantRaw && cur.quadrantRaw !== cur.quadrant ? " (currently inside the band)" : ""}. Current CPI Z ${fmtNumber(cur.cpiZ, 2, true)} vs PPI Z ${fmtNumber(cur.ppiZ, 2, true)} helps tell upstream PPI cost pressure apart from CPI inflation in a stagflation quadrant. Descriptive state model, not a return forecast.`}
          </p>
        </article>

        <article className="panel regime-factor-panel">
          <div className="flex-between" style={{ marginBottom: 10 }}>
            <div>
              <span className="eyebrow">Five Factors</span>
              <h2 style={{ fontSize: 24, marginTop: 4 }}>{zh ? "五因子得分" : "Five factor scores"}</h2>
            </div>
            <span className="tag tag-neutral">{zh ? "50 = 历史均值" : "50 = historical mean"}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "center", margin: "2px 0 6px" }}>
            <Gauge value={cur.compositeScore} label={zh ? "综合景气得分" : "Composite score"} color={scoreColor} />
          </div>
          <div className="factor-bars" style={{ marginTop: 10 }}>
            {FACTORS.map((f) => {
              const score = factorScore(cur, f.key);
              return (
                <div className="factor-row" key={f.key} style={{ gridTemplateColumns: "96px 1fr 46px" }}>
                  <span className="fname">{f.label}</span>
                  <span className="factor-track" style={{ height: 8 }}>
                    <span className="factor-mid" />
                    <span className="factor-fill" style={{ width: `${score}%`, background: toneColor(scoreTone(score), P) }} />
                  </span>
                  <span className="fscore">{fmtNumber(score, 1)}</span>
                </div>
              );
            })}
          </div>
        </article>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="eyebrow">Quadrant Trail</span>
            <h2>{zh ? "象限轨迹" : "Quadrant trail"}</h2>
          </div>
          <p className="sub">
            {zh
              ? "每个点代表一个月；点颜色对应所在象限，深色大点为当前月。轨迹按时间顺序连接。"
              : "Each dot is one month; colour marks the quadrant and the large dark dot is the current month. The trail connects months in order."}
          </p>
        </div>
        <article className="panel">
          <div className="panel-body" style={{ padding: "10px 14px 8px" }}>
            <QuadrantChart history={history} quadrants={data.regime.quadrants} height={450} trailMonths={48} />
          </div>
          <div style={{ padding: "0 24px 20px" }}>
            <div className="quad-legend">
              {order.map((k) => (
                <div className="quad-legend-item" key={k}>
                  <i style={{ background: toneColor(regimeTone(k), P) }} />
                  <span><b style={{ color: "var(--ink)" }}>{quadLabel(data.meta, k, lang)}</b> · {quadShort(data.meta, k, lang)}</span>
                </div>
              ))}
            </div>
          </div>
        </article>
      </section>

      <section className="section">
        <div className="chart-grid">
          <article className="panel chart-card">
            <div className="panel-head">
              <h3>{zh ? "五因子得分走势" : "Factor score history"}</h3>
              <span className="hint">{zh ? "自 " : "Since "}{history[0]?.month} · {zh ? "月度" : "monthly"}</span>
            </div>
            <div className="panel-body">
              <EChart option={factorLineOption} height={320} ariaLabel={zh ? "五因子得分历史走势" : "Five factor score history"} />
            </div>
            <p className="chart-note">
              {zh ? "虚线为 50 分历史均值；得分 = 50 + 15 × 滚动 Z 分数，截断在 0—100。" : "Dashed line is the 50 historical mean; score = 50 + 15 × rolling Z, clipped to 0–100."}
            </p>
          </article>

          <article className="panel chart-card">
            <div className="panel-head">
              <h3>{zh ? "象限历史分布" : "Quadrant distribution"}</h3>
              <span className="hint">{history.length} {zh ? "个月样本" : "monthly obs"}</span>
            </div>
            <div className="panel-body">
              <EChart option={pieOption} height={320} ariaLabel={zh ? "周期象限历史分布环形图" : "Historical quadrant distribution donut"} />
            </div>
            <p className="chart-note">
              {zh
                ? `样本自 ${history[0]?.month} 至 ${history[history.length - 1]?.month}；样本期较短，分布仅作参照，不代表长期概率。`
                : `Sample runs from ${history[0]?.month} to ${history[history.length - 1]?.month}; the window is short, so shares are a reference rather than long-run probabilities.`}
            </p>
          </article>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="eyebrow">Heatmap</span>
            <h2>{zh ? "近 12 个月五因子热力图" : "Five-factor heatmap, last 12 months"}</h2>
          </div>
          <p className="sub">
            {zh
              ? "红色越深代表高于历史均值越多，绿色越深代表低于均值越多；每格为对应月份得分。"
              : "Deeper red means further above the historical mean, deeper green further below; each cell is the score for that month."}
          </p>
        </div>
        <article className="panel">
          <div className="panel-body heatmap-wrap">
            <table className="heatmap">
              <thead>
                <tr>
                  <th className="row-label">{zh ? "因子 / 月份" : "Factor / month"}</th>
                  {lastMonths.map((p) => (
                    <th key={p.month}>{p.month.slice(2).replace("-", ".")}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {heatRows.map((row) => (
                  <tr key={row.label}>
                    <th className="row-label">{row.label}</th>
                    {row.values.map((v, i) => {
                      const st = cellStyle(v, P);
                      return (
                        <td key={i} className="heat-cell" style={st} title={`${row.label} · ${lastMonths[i].month}${zh ? "：" : ": "}${v.toFixed(1)}${zh ? " 分" : ""}`}>
                          {v.toFixed(1)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex-between wrap" style={{ marginTop: 14, fontSize: 11.5, color: "var(--muted)" }}>
              <span>
                {zh ? "数据月" : "Data month"}：{lastMonths[lastMonths.length - 1]?.month} · {zh ? "评分起始" : "Scores start"}：{data.regime.startMonth}
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <i style={{ width: 12, height: 12, borderRadius: 2, background: hexToRgba(P.green, 0.5), display: "inline-block" }} /> {zh ? "偏弱 / 偏冷" : "Weaker / cooler"}
                <i style={{ width: 12, height: 12, borderRadius: 2, background: hexToRgba(P.red, 0.5), display: "inline-block", marginLeft: 6 }} /> {zh ? "偏强 / 偏热" : "Stronger / hotter"}
              </span>
            </div>
          </div>
        </article>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="eyebrow">Model Notes</span>
            <h2>{zh ? "模型规则与读法" : "Model rules & how to read"}</h2>
          </div>
          <a className="section-link" href="/methodology#model">{zh ? "完整方法论 →" : "Full methodology →"}</a>
        </div>
        <div className="tier-grid">
          <article className="tier-card" style={{ ["--tier-color" as string]: P.red }}>
            <div className="tier-card-title" style={{ fontSize: 21 }}>{zh ? "Z 分数与得分映射" : "Z-score to score mapping"}</div>
            <p className="tier-card-desc" style={{ minHeight: 0 }}>
              {zh
                ? "每个分项取当月值，减过去最多 60 个月（至少 24 个月）的均值，再除以样本标准差；截断在 ±2.5。分项 Z 加权合成因子 Z，映射为 50 + 15×Z，并截断在 0—100。"
                : "Each component takes the current month, subtracts the mean of up to 60 (at least 24) prior months and divides by the sample standard deviation, clipped at ±2.5. Component Z-scores are weighted into a factor Z, mapped to 50 + 15×Z and clipped to 0–100."}
            </p>
          </article>
          <article className="tier-card" style={{ ["--tier-color" as string]: P.purple }}>
            <div className="tier-card-title" style={{ fontSize: 21 }}>{zh ? "象限判定" : "Quadrant rule"}</div>
            <p className="tier-card-desc" style={{ minHeight: 0 }}>
              {zh
                ? "横轴为增长 Z、纵轴为价格 Z，以 0 为分界：双正为“复苏扩张”，增长正/价格负为“温和复苏”，增长负/价格正为“滞胀压力”，双负为“低通胀放缓”。"
                : "Growth Z is the x-axis and price Z the y-axis, split at zero: both positive is “Reflation”, growth up / prices down is “Mild Recovery”, growth down / prices up is “Stagflation Risk”, both negative is “Disinflationary Slowdown”."}
            </p>
          </article>
          <article className="tier-card" style={{ ["--tier-color" as string]: P.teal }}>
            <div className="tier-card-title" style={{ fontSize: 21 }}>{zh ? "缺失与滞后处理" : "Missing & stale handling"}</div>
            <p className="tier-card-desc" style={{ minHeight: 0 }}>
              {zh
                ? "分项缺失或滞后时自动剔除并重新归一化剩余权重，绝不用旧值填充。社融增量、信用脉冲与社融-M2 推算序列止于 2026-04，近月信用得分由 M2、M1 与新增贷款 3 个月合计支撑。"
                : "Missing or stale components are dropped and the remaining weights renormalized; old values are never carried forward. TSF increment, credit impulse and the derived TSF-M2 series end in 2026-04, so recent credit scores rest on M2, M1 and the 3-month sum of new loans."}
            </p>
          </article>
        </div>
        <div className="callout">
          {zh ? (
            <>
              <strong>口径提示：</strong>当前“滞胀压力”是模型对“增长动能偏弱 + 价格温度偏高”的组合命名。CPI 同比仍低、PPI 偏强，价格压力主要集中在工业品端，不等同于全面需求拉动的通胀。模型仅用于研究，不构成投资建议。
            </>
          ) : (
            <>
              <strong>Definition note:</strong> “Stagflation Risk” is the model's label for weak growth momentum combined with elevated price pressure. CPI YoY is still low while PPI is firm, so price pressure is concentrated in industrial goods and is not the same as broad demand-pull inflation. The model is for research only and is not investment advice.
            </>
          )}
        </div>
      </section>
    </div>
  );
}
