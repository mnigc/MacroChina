import { useMemo, useState } from "react";
import { useDataset } from "../lib/data";
import { paletteFor } from "../lib/chartTheme";
import {
  changeView,
  fmtDate,
  fmtNumber,
  precisionOf,
  sliceRange,
  staleText,
  trendLabel,
  unitText,
  valueWithUnit,
  indDesc,
  indMethod,
  indName,
  indShort,
  labelOf,
} from "../lib/format";
import { useLang } from "../lib/i18n";
import type { Lang } from "../lib/i18n";
import { useTheme } from "../lib/theme";
import type { Dataset, Indicator } from "../lib/types";
import EChart from "./charts/EChart";
import StateBox from "./ui/StateBox";

const RANGE_LABELS: [string, string, string][] = [
  ["1y", "近 1 年", "1Y"],
  ["3y", "近 3 年", "3Y"],
  ["5y", "近 5 年", "5Y"],
  ["all", "全部", "All"],
];

function thresholdOf(ind: Indicator, lang: Lang): { value: number; label: string } | null {
  const zh = lang === "zh";
  if (["pmi_mfg", "pmi_nonmfg"].includes(ind.id)) return { value: 50, label: zh ? "荣枯线 50" : "Boom-bust line 50" };
  if (ind.id === "consumer_confidence") return { value: 100, label: zh ? "中性参考 100" : "Neutral ref 100" };
  if (["macro_prosperity", "growth_momentum", "credit_condition", "price_temperature", "external_environment", "policy_liquidity"].includes(ind.id)) {
    return { value: 50, label: zh ? "历史均值 50" : "Historical mean 50" };
  }
  if (ind.id === "house_price_diffusion") return { value: 50, label: zh ? "扩散平衡线 50%" : "Diffusion balance 50%" };
  if (
    ["gdp_yoy", "indus_va_yoy", "retail_yoy", "fai_yoy", "exports_yoy", "imports_yoy", "cpi_yoy", "ppi_yoy", "m2_yoy", "m1_yoy", "fiscal_revenue_yoy", "credit_impulse", "m1_m2_scissors", "sf_m2_scissors", "real_rate_10y", "gdp_deflator", "fiscal_relative_strength", "external_momentum", "term_spread", "house_price_yoy_avg"].includes(ind.id)
  ) {
    return { value: 0, label: zh ? "零线" : "Zero line" };
  }
  return null;
}

function yoyUnitSuffix(unit: string, lang: Lang): string {
  if (unit === "%" || unit === "pp") return "pp";
  if (unit === "点") return lang === "zh" ? "点" : " pts";
  if (unit === "分") return lang === "zh" ? "分" : " pts";
  return "";
}

function insightOf(ind: Indicator, data: Dataset, lang: Lang): string[] {
  const zh = lang === "zh";
  const chg = changeView(ind, lang);
  const pct = ind.percentile === null ? "—" : `${fmtNumber(ind.percentile, 0)}%`;
  const out: string[] = [];
  const yoyPart =
    ind.yoyDelta !== null && ["%", "pp", "点", "分"].includes(ind.unit)
      ? zh
        ? `与上年同期相比变动 ${fmtNumber(ind.yoyDelta, precisionOf(ind), true)}${yoyUnitSuffix(ind.unit, lang)}。`
        : ` vs year-ago ${fmtNumber(ind.yoyDelta, precisionOf(ind), true)}${yoyUnitSuffix(ind.unit, lang)}.`
      : ind.yoyPct !== null
        ? zh
          ? `与上年同期相比 ${fmtNumber(ind.yoyPct, 1, true)}%。`
          : ` vs year-ago ${fmtNumber(ind.yoyPct, 1, true)}%.`
        : "";
  out.push(
    zh
      ? `最新读数 ${valueWithUnit(ind, ind.latest, lang)}（${fmtDate(ind.latestDate, ind.frequency)}），较前值 ${chg.text}，处于近 5 年 ${pct} 分位，位置${trendLabel(ind, lang)}。${yoyPart}`
      : `Latest reading ${valueWithUnit(ind, ind.latest, lang)} (${fmtDate(ind.latestDate, ind.frequency)}), ${chg.text} vs prior, in the ${pct} percentile of the past five years, trend ${trendLabel(ind, lang).toLowerCase()}.${yoyPart}`,
  );
  if (ind.tier === "synthetic" && ind.inputs?.length) {
    const parts = ind.inputs.map((id) => {
      const sub = data.indicators.find((i) => i.id === id);
      return sub ? `${indShort(sub, lang)} ${valueWithUnit(sub, sub.latest, lang)}` : id;
    });
    out.push(
      zh
        ? `合成输入：${parts.join("；")}。分项缺失时模型自动剔除并重新归一化权重，避免用旧值“填充”。`
        : `Synthetic inputs: ${parts.join("; ")}. When a component is missing the model drops it and renormalizes the weights instead of carrying the old value forward.`,
    );
  }
  if (ind.tier === "special") {
    out.push(
      zh
        ? "高频或市场交易型指标，用于对官方月度读数做先行与交叉验证；单日或单月波动不构成趋势判断。"
        : "A high-frequency or market-traded series, used to lead and cross-check official monthly readings; a single day or month is not a trend.",
    );
  }
  if (ind.stale) {
    const reason = staleText(ind, lang);
    out.push(
      zh
        ? `注意：该指标${reason}，在合成评分与自动叙述中已自动降权或剔除，不应外推为当期读数。`
        : `Note: this series is stale (${reason}); it is down-weighted or excluded from factor scores and narratives and should not be read as a current print.`,
    );
  }
  return out;
}

export default function IndicatorDetail({ id }: { id: string }) {
  const { data, error, loading } = useDataset();
  const [range, setRange] = useState<string | null>(null);
  const lang = useLang();
  const theme = useTheme();
  const P = paletteFor(theme);
  const zh = lang === "zh";

  const view = useMemo(() => {
    if (!data) return null;
    const ind = data.indicators.find((i) => i.id === id);
    if (!ind) return null;
    const activeRange = range ?? (ind.frequency === "daily" ? "1y" : ind.frequency === "quarterly" ? "all" : "5y");
    const sliced = sliceRange(ind.history, ind.frequency, activeRange);
    const related = data.indicators
      .filter((i) => i.id !== ind.id && i.category === ind.category)
      .slice(0, 3);
    if (related.length < 3) {
      for (const cand of data.indicators) {
        if (related.length >= 3) break;
        if (cand.id !== ind.id && cand.tier === ind.tier && !related.some((r) => r.id === cand.id)) related.push(cand);
      }
    }
    return { ind, activeRange, sliced, related };
  }, [data, id, range]);

  if (loading || error || !data || !view) {
    return (
      <div className="container">
        <StateBox loading={loading} error={error ?? (data ? (zh ? `未找到指标：${id}` : `Indicator not found: ${id}`) : null)} />
      </div>
    );
  }

  const { ind, activeRange, sliced, related } = view;
  const chg = changeView(ind, lang);
  const tierColor: Record<string, string> = { featured: P.red, special: P.gold, synthetic: P.teal };
  const color = tierColor[ind.tier] ?? P.red;
  const threshold = thresholdOf(ind, lang);
  const pct = ind.percentile;
  const catLabel = labelOf(data.meta.categories[ind.category] ?? { label: ind.category }, lang);
  const freqLabel = ind.frequency === "monthly" ? (zh ? "月度" : "Monthly") : ind.frequency === "quarterly" ? (zh ? "季度" : "Quarterly") : zh ? "日度" : "Daily";
  const lastPoint = sliced[sliced.length - 1];

  const chartOption = {
    animationDuration: 650,
    grid: { left: 54, right: 24, top: 30, bottom: 34 },
    tooltip: {
      trigger: "axis",
      backgroundColor: "rgba(24,22,18,0.95)",
      borderWidth: 0,
      padding: [10, 13],
      textStyle: { color: "#F8F4EA", fontSize: 12 },
      formatter: (params: any) => {
        const p = Array.isArray(params) ? params[0] : params;
        if (!p) return "";
        const d = sliced[p.dataIndex];
        if (!d) return "";
        const val = Number(d[1]);
        const digits = precisionOf(ind);
        const unit = unitText(ind.unit, lang);
        return `<div style="font-family:monospace;font-size:11px;opacity:.65;margin-bottom:4px">${fmtDate(d[0], ind.frequency)}</div>
          <div style="font-size:15px;font-weight:700;font-family:monospace">${fmtNumber(val, digits)}${unit ? ` <span style="font-size:11px;font-weight:500;opacity:.75">${unit}</span>` : ""}</div>`;
      },
    },
    xAxis: {
      type: "category",
      boundaryGap: false,
      data: sliced.map(([d]) => d),
      axisLine: { lineStyle: { color: P.line } },
      axisTick: { show: false },
      axisLabel: {
        color: P.muted,
        fontSize: 11,
        interval: Math.max(0, Math.ceil(sliced.length / 7) - 1),
        formatter: (value: string) => {
          if (ind.frequency === "quarterly") return `${value.slice(2, 4)}Q${Math.ceil(Number(value.slice(5, 7)) / 3)}`;
          if (ind.frequency === "daily") return value.slice(2, 7).replace("-", ".");
          return value.slice(2, 7).replace("-", ".");
        },
      },
      splitLine: { show: false },
    },
    yAxis: {
      type: "value",
      scale: true,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: P.muted, fontSize: 11 },
      splitLine: { lineStyle: { color: P.grid } },
    },
    series: [
      {
        name: indShort(ind, lang),
        type: "line",
        data: sliced.map(([, v]) => v),
        smooth: 0.12,
        showSymbol: false,
        symbol: "circle",
        symbolSize: 7,
        lineStyle: { width: 2.3, color },
        itemStyle: { color },
        areaStyle: {
          color: {
            type: "linear",
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: `${color}2e` },
              { offset: 1, color: `${color}00` },
            ],
          },
        },
        markLine: threshold
          ? {
              silent: true,
              symbol: ["none", "none"],
              lineStyle: { color: P.faint, type: "dashed", width: 1 },
              label: { formatter: threshold.label, color: P.muted, fontSize: 10, position: "insideEndTop" },
              data: [{ yAxis: threshold.value }],
            }
          : undefined,
        markPoint: lastPoint
          ? {
              symbol: "circle",
              symbolSize: 8,
              itemStyle: { color, borderColor: P.paper, borderWidth: 2 },
              label: { show: false },
              data: [{ coord: [sliced.length - 1, lastPoint[1]] }],
            }
          : undefined,
      },
    ],
  };

  const chgColor = chg.dir === "up" ? "#F0A08E" : chg.dir === "down" ? "#8FC9B2" : "rgba(248,243,232,0.7)";
  const yoyVal = ind.yoyDelta ?? ind.yoyPct ?? 0;
  const deltaText =
    ind.delta === null
      ? "—"
      : `${fmtNumber(ind.delta, precisionOf(ind), true)}${ind.unit === "%" || ind.unit === "pp" ? "pp" : ind.unit === "点" || ind.unit === "分" ? (zh ? ind.unit : " pts") : ""}`;
  const yoyText =
    ind.yoyDelta !== null && ["%", "pp", "点", "分"].includes(ind.unit)
      ? `${fmtNumber(ind.yoyDelta, precisionOf(ind), true)}${yoyUnitSuffix(ind.unit, lang)}`
      : ind.yoyPct !== null
        ? `${fmtNumber(ind.yoyPct, 1, true)}%`
        : "—";
  const sourceName = zh ? ind.source.name : ind.source.nameEn ?? ind.source.name;
  const sourceVia = zh ? ind.source.via : ind.source.viaEn ?? ind.source.via;

  return (
    <div className="container">
      <div className="detail-head">
        <div>
          <div className="breadcrumb">
            <a href="/">{zh ? "总览" : "Overview"}</a>
            <span className="sep">/</span>
            <a href="/indicators">{zh ? "指标字典" : "Data Dictionary"}</a>
            <span className="sep">/</span>
            <span>{indName(ind, lang)}</span>
          </div>
          <div className="detail-title">
            {ind.domain && (
              <span className="tag tag-neutral">
                {zh
                  ? data.meta.domains?.find((d) => d.id === ind.domain)?.name ?? ind.domain
                  : data.meta.domains?.find((d) => d.id === ind.domain)?.nameEn ?? ind.domain}
              </span>
            )}
            {(zh ? ind.roleLabel : ind.roleLabelEn) && (
              <span className="tag tag-neutral">{zh ? ind.roleLabel : ind.roleLabelEn}</span>
            )}
            <span className="tag tag-neutral">{catLabel}</span>
            <span className="tag tag-neutral">{freqLabel}</span>
            {ind.stale && <span className="tag tag-stale">{zh ? "更新滞后" : "Stale"}</span>}
          </div>
          <h1 style={{ marginTop: 6 }}>{indName(ind, lang)}</h1>
          <p className="detail-desc">{indDesc(ind, lang)}</p>
          <div className="detail-tags">
            {(ind.tags ?? [])
              .filter((t) => zh || /^[\x20-\x7E]+$/.test(t))
              .map((t) => (
                <span className="tag tag-neutral" key={t}>#{t}</span>
              ))}
          </div>
        </div>

        <div className="detail-quote">
          <div className="label">{zh ? "最新读数" : "Latest Reading"}</div>
          <div className="big">
            <span className="v">{fmtNumber(ind.latest, precisionOf(ind))}</span>
            {ind.unit && <span className="u">{unitText(ind.unit, lang)}</span>}
          </div>
          <div className={`chg ${chg.dir}`} style={{ color: chgColor }}>
            {chg.text}
          </div>
          <div className="date">
            {fmtDate(ind.latestDate, ind.frequency)} · {zh ? "5年分位" : "5Y pct"} {pct === null ? "—" : `${fmtNumber(pct, 0)}%`}
          </div>
        </div>
      </div>

      {ind.stale && (
        <div className="stale-banner" role="note">
          <strong>{zh ? "更新滞后" : "Stale series"}</strong>
          <span>
            {staleText(ind, lang)}
            {zh
              ? "。历史序列保留供参考，当期判断请用更及时的读数交叉验证。"
              : ". History is kept for reference; cross-check current readings against timelier series."}
          </span>
        </div>
      )}

      <div className="detail-stats">
        <div className="detail-stat">
          <div className="k">{zh ? "较前值" : "Vs prior"}</div>
          <div className={`v ${chg.dir}`}>{deltaText}</div>
          <div className="s">{chg.detail || (zh ? `前值 ${fmtNumber(ind.prev, precisionOf(ind))}` : `Prior ${fmtNumber(ind.prev, precisionOf(ind))}`)}</div>
        </div>
        <div className="detail-stat">
          <div className="k">{zh ? "较上年同期" : "Vs year-ago"}</div>
          <div className={`v ${yoyVal > 0 ? "up" : yoyVal < 0 ? "down" : "flat"}`}>{yoyText}</div>
          <div className="s">
            {ind.yearAgo !== null
              ? zh
                ? `上年同期 ${fmtNumber(ind.yearAgo, precisionOf(ind))}`
                : `Year-ago ${fmtNumber(ind.yearAgo, precisionOf(ind))}`
              : zh
                ? "历史长度不足一年"
                : "Less than one year of history"}
          </div>
        </div>
        <div className="detail-stat">
          <div className="k">{zh ? "近 5 年分位" : "5-year percentile"}</div>
          <div className="v">{pct === null ? "—" : `${fmtNumber(pct, 0)}%`}</div>
          <div className="s">{trendLabel(ind, lang)} · {zh ? "滚动窗口" : "rolling window"}</div>
        </div>
        <div className="detail-stat">
          <div className="k">{zh ? "Z 分数" : "Z-score"}</div>
          <div className="v">{ind.zscore === null ? "—" : fmtNumber(ind.zscore, 2, true)}</div>
          <div className="s">{zh ? "相对滚动窗口均值（标准差倍数）" : "Vs rolling mean (std devs)"}</div>
        </div>
      </div>

      <section className="panel detail-chart-panel">
        <div className="chart-toolbar">
          <div>
            <h3 style={{ fontSize: 17 }}>{zh ? "历史走势" : "Historical path"}</h3>
            <span className="muted" style={{ fontSize: 11.5 }}>
              {zh ? "单位" : "Unit"}: {unitText(ind.unit, lang) || "—"} · {sliced.length} {zh ? "个观测" : "obs"} · {zh ? "最新" : "latest"} {fmtDate(ind.latestDate, ind.frequency)}
            </span>
          </div>
          <div className="range-tabs" role="tablist" aria-label={zh ? "时间范围" : "Time range"}>
            {RANGE_LABELS.map(([key, label, labelEn]) => (
              <button key={key} role="tab" aria-selected={activeRange === key} className={activeRange === key ? "active" : ""} onClick={() => setRange(key)}>
                {zh ? label : labelEn}
              </button>
            ))}
          </div>
        </div>
        <div className="detail-chart-body">
          <EChart option={chartOption} height={320} ariaLabel={zh ? `${ind.name}历史走势图` : `${indName(ind, lang)} historical chart`} />
        </div>
      </section>

      <div className="detail-grid">
        <article className="panel method-box">
          <h3>{zh ? "口径与方法" : "Definition & method"}</h3>
          <p>{indMethod(ind, lang)}</p>
          {ind.formula && <div className="formula">{ind.formula}</div>}
          {ind.inputs?.length ? (
            <>
              <div className="eyebrow plain" style={{ marginTop: 10, color: "var(--muted)" }}>{zh ? "合成输入" : "Synthetic inputs"}</div>
              <div className="input-chips">
                {ind.inputs.map((inputId) => {
                  const sub = data.indicators.find((i) => i.id === inputId);
                  return (
                    <a className="chip" href={`/indicators/${inputId}`} key={inputId}>
                      {sub ? indShort(sub, lang) : inputId}
                    </a>
                  );
                })}
              </div>
            </>
          ) : null}
          <div className="meta-row">
            <span>{zh ? "来源" : "Source"}：<b>{sourceName}</b></span>
            <span>{zh ? "渠道" : "Channel"}：<b>{sourceVia}</b></span>
            <span>
              {zh ? "链接" : "Link"}：<a href={ind.source.url} target="_blank" rel="noreferrer" style={{ color: "var(--teal)", textDecoration: "underline", textUnderlineOffset: 3 }}>{zh ? "查看原始来源 ↗" : "View original source ↗"}</a>
            </span>
          </div>
        </article>

        <article className="panel method-box">
          <h3>{zh ? "自动解读" : "Automated read"}</h3>
          {insightOf(ind, data, lang).map((text, i) => (
            <p key={i} style={{ marginTop: i === 0 ? 0 : 10 }}>{text}</p>
          ))}
          <div className="meta-row">
            <span>{zh ? "频率" : "Frequency"}：<b>{freqLabel}</b></span>
            <span>{zh ? "最新日期" : "Latest date"}：<b>{ind.latestDate}</b></span>
            <span>{zh ? "数据快照" : "Data snapshot"}：<b>{data.meta.asOfDate}</b></span>
          </div>
        </article>
      </div>

      {related.length > 0 && (
        <section className="section" style={{ paddingTop: 12 }}>
          <div className="section-head">
            <div className="sh-main">
              <h2>{zh ? "相关指标" : "Related indicators"}</h2>
            </div>
            <a className="section-link" href={`/indicators?cat=${ind.category}`}>
              {zh ? "同类别全部指标 →" : "All indicators in this category →"}
            </a>
          </div>
          <div className="related-grid">
            {related.map((r) => {
              const rc = changeView(r, lang);
              return (
                <a className="related-card" href={`/indicators/${r.id}`} key={r.id}>
                  <span className="muted" style={{ fontSize: 11 }}>
                    {zh
                      ? data.meta.domains?.find((d) => d.id === r.domain)?.name ?? ""
                      : data.meta.domains?.find((d) => d.id === r.domain)?.nameEn ?? ""}
                    {" · "}
                    {labelOf(data.meta.categories[r.category] ?? { label: r.category }, lang)}
                  </span>
                  <span className="r-name">{indName(r, lang)}</span>
                  <span className="r-val">{valueWithUnit(r, r.latest, lang)}</span>
                  <span className={`r-chg ${rc.dir}`}>{rc.text}</span>
                </a>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
