import { useMemo, useState } from "react";
import { useDataset } from "../lib/data";
import { paletteFor } from "../lib/chartTheme";
import { useLang } from "../lib/i18n";
import { useTheme } from "../lib/theme";
import { changeView, fmtDate, fmtNumber, fmtValue, indName, labelOf, trendLabel, unitText } from "../lib/format";
import type { Frequency, Indicator } from "../lib/types";
import Sparkline from "./ui/Sparkline";
import StateBox from "./ui/StateBox";

type DomainFilter = "all" | string;
type FreqFilter = "all" | Frequency;
type SortKey = "default" | "latest" | "name";

function initialParam(key: string): string | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get(key);
}

function csvEscape(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function IndicatorExplorer() {
  const { data, error, loading } = useDataset();
  const lang = useLang();
  const theme = useTheme();
  const zh = lang === "zh";
  const P = paletteFor(theme);
  const [domain, setDomain] = useState<DomainFilter>(() => initialParam("domain") ?? "all");
  const [category, setCategory] = useState<string>(() => initialParam("cat") ?? "all");
  const [freq, setFreq] = useState<FreqFilter>("all");
  const [query, setQuery] = useState<string>(() => initialParam("q") ?? "");
  const [sort, setSort] = useState<SortKey>("default");
  const [toast, setToast] = useState<string | null>(null);

  const view = useMemo(() => {
    if (!data) return null;
    const q = query.trim().toLowerCase();
    const cats = Object.values(data.meta.categories).sort((a, b) => a.order - b.order);
    const presentCats = cats.filter((c) => data.indicators.some((i) => i.category === c.id));

    const domains = data.meta.domains ?? [];
    const domainOrder = new Map(domains.map((d, i) => [d.id, i]));
    const filtered = data.indicators.filter((ind) => {
      if (domain !== "all" && ind.domain !== domain) return false;
      if (category !== "all" && ind.category !== category) return false;
      if (freq !== "all" && ind.frequency !== freq) return false;
      if (!q) return true;
      const hay = [
        ind.name,
        ind.shortName,
        ind.nameEn ?? "",
        ind.shortNameEn ?? "",
        ind.id,
        ind.description,
        ind.descriptionEn ?? "",
        ind.methodology,
        ind.methodologyEn ?? "",
        data.meta.categories[ind.category]?.label ?? "",
        data.meta.categories[ind.category]?.labelEn ?? "",
        domains.find((d) => d.id === ind.domain)?.name ?? "",
        domains.find((d) => d.id === ind.domain)?.nameEn ?? "",
        ind.roleLabel ?? "",
        ...(ind.tags ?? []),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });

    const sorted = filtered.slice();
    if (sort === "latest") sorted.sort((a, b) => (a.latestDate < b.latestDate ? 1 : -1));
    if (sort === "name") sorted.sort((a) => (zh ? a.shortName : a.shortNameEn ?? a.shortName).localeCompare(zh ? a.shortName : a.shortNameEn ?? a.shortName, zh ? "zh-CN" : "en"));
    if (sort === "default") {
      sorted.sort((a, b) => {
        const d = (domainOrder.get(a.domain ?? "") ?? 99) - (domainOrder.get(b.domain ?? "") ?? 99);
        if (d !== 0) return d;
        return (data.meta.categories[a.category]?.order ?? 99) - (data.meta.categories[b.category]?.order ?? 99);
      });
    }
    return { cats: presentCats, domains, filtered: sorted, total: data.indicators.length };
  }, [data, domain, category, freq, query, sort, zh]);

  if (loading || error || !data || !view) {
    return (
      <div className="container">
        <StateBox loading={loading} error={error} />
      </div>
    );
  }

  const domainCount = (d: DomainFilter) => (d === "all" ? data.indicators.length : data.indicators.filter((i) => i.domain === d).length);
  const catCount = (c: string) => data.indicators.filter((i) => i.category === c).length;
  const hasFilter = domain !== "all" || category !== "all" || freq !== "all" || query.trim() !== "";
  const freqLabel = (f: Frequency) => (zh ? (f === "monthly" ? "月度" : f === "quarterly" ? "季度" : "日度") : f === "monthly" ? "monthly" : f === "quarterly" ? "quarterly" : "daily");

  const reset = () => {
    setDomain("all");
    setCategory("all");
    setFreq("all");
    setQuery("");
    setSort("default");
  };

  const exportCsv = () => {
    const header = zh
      ? ["id", "指标", "研究域", "角色", "类别", "频率", "单位", "最新日期", "最新值", "较前值", "同比(%)", "5年分位(%)", "Z分数", "是否滞后", "数据来源"]
      : ["id", "indicator", "domain", "role", "category", "frequency", "unit", "latest_date", "latest", "change", "yoy_pct", "pct_5y", "z_score", "stale", "source"];
    const rows = view.filtered.map((i: Indicator) => [
      i.id,
      indName(i, lang),
      zh ? view.domains.find((d) => d.id === i.domain)?.name ?? i.domain ?? "" : view.domains.find((d) => d.id === i.domain)?.nameEn ?? i.domain ?? "",
      zh ? i.roleLabel ?? i.role ?? "" : i.roleLabelEn ?? i.role ?? "",
      zh ? data.meta.categories[i.category]?.label ?? i.category : data.meta.categories[i.category]?.labelEn ?? i.category,
      i.frequency,
      unitText(i.unit, lang),
      i.latestDate,
      i.latest,
      i.delta,
      i.yoyPct,
      i.percentile,
      i.zscore,
      i.stale ? (zh ? "是" : "yes") : zh ? "否" : "no",
      zh ? i.source.name : i.source.nameEn ?? i.source.name,
    ]);
    const csv = "\ufeff" + [header, ...rows].map((r) => r.map(csvEscape).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `macrochina-indicators-${data.meta.asOfDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setToast(zh ? `已导出 ${view.filtered.length} 个指标` : `Exported ${view.filtered.length} indicators`);
    window.setTimeout(() => setToast(null), 2200);
  };

  return (
    <div className="container">
      <div className="page-hero" style={{ borderBottom: 0, paddingBottom: 0 }}>
        <div className="page-hero-grid">
          <div>
            <span className="eyebrow">Data Dictionary</span>
            <h1>{zh ? "指标字典" : "Data Dictionary"}</h1>
            <p className="lead">
              {zh
                ? `${view.total} 个指标的完整口径、来源与历史。按研究域、类别、频率与关键词筛选；点击任意一行查看历史走势、计算公式、数据来源与相关指标。主导航按研究域组织，本页是底层数据字典。`
                : `${view.total} indicators with definitions, sources and history. Filter by research domain, category, frequency or keyword; click any row for history, formulas, sources and related series.`}
            </p>
          </div>
          <div className="page-hero-stats">
            <div className="ph-stat">
              <b>{view.domains.length}</b>
              <span>{zh ? "研究域" : "Domains"}</span>
            </div>
            <div className="ph-stat">
              <b>{view.cats.length}</b>
              <span>{zh ? "类别" : "Categories"}</span>
            </div>
            <div className="ph-stat">
              <b>{data.meta.research?.signalCount ?? 12}</b>
              <span>{zh ? "信号契约" : "Signals"}</span>
            </div>
          </div>
        </div>
      </div>

      <section className="panel explorer-toolbar" aria-label={zh ? "指标筛选" : "Indicator filters"}>
        <div className="toolbar-row">
          <span className="toolbar-label">{zh ? "研究域" : "Domain"}</span>
          <div className="chip-group">
            <button className={`chip ${domain === "all" ? "active" : ""}`} onClick={() => setDomain("all")}>
              {zh ? "全部" : "All"} <span className="count">{domainCount("all")}</span>
            </button>
            {view.domains.map((d) => (
              <button key={d.id} className={`chip ${domain === d.id ? "active" : ""}`} onClick={() => setDomain(d.id)}>
                {zh ? d.name : d.nameEn} <span className="count">{domainCount(d.id)}</span>
              </button>
            ))}
          </div>
          <div className="search-box" style={{ marginLeft: "auto" }}>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={zh ? "搜索指标名称、关键词或口径…" : "Search names, keywords or definitions…"}
              aria-label={zh ? "搜索指标" : "Search indicators"}
            />
            <span className="search-icon" aria-hidden="true">⌕</span>
          </div>
        </div>

        <div className="toolbar-row">
          <span className="toolbar-label">{zh ? "类别" : "Category"}</span>
          <div className="chip-group">
            <button className={`chip ${category === "all" ? "active" : ""}`} onClick={() => setCategory("all")}>
              {zh ? "全部" : "All"}
            </button>
            {view.cats.map((c) => (
              <button key={c.id} className={`chip ${category === c.id ? "active" : ""}`} onClick={() => setCategory(c.id)}>
                {labelOf(c, lang)} <span className="count">{catCount(c.id)}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="toolbar-row">
          <span className="toolbar-label">{zh ? "频率" : "Frequency"}</span>
          <div className="chip-group">
            {(
              [
                ["all", zh ? "全部" : "All"],
                ["monthly", zh ? "月度" : "Monthly"],
                ["quarterly", zh ? "季度" : "Quarterly"],
                ["daily", zh ? "日度" : "Daily"],
              ] as [FreqFilter, string][]
            ).map(([v, label]) => (
              <button key={v} className={`chip ${freq === v ? "active" : ""}`} onClick={() => setFreq(v)}>
                {label}
              </button>
            ))}
          </div>
          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10 }}>
            <label className="toolbar-label" htmlFor="sort-select" style={{ width: "auto" }}>{zh ? "排序" : "Sort"}</label>
            <select
              id="sort-select"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              style={{ height: 32, border: "1px solid var(--line)", background: "var(--surface)", borderRadius: 3, padding: "0 8px", fontSize: 12 }}
            >
              <option value="default">{zh ? "研究域 / 类别" : "Domain / category"}</option>
              <option value="latest">{zh ? "最新更新" : "Latest update"}</option>
              <option value="name">{zh ? "名称" : "Name"}</option>
            </select>
            {hasFilter && (
              <button className="btn btn-sm" onClick={reset}>{zh ? "清除筛选" : "Clear filters"}</button>
            )}
          </div>
        </div>
      </section>

      <div className="explorer-meta">
        <span>
          {zh ? (
            <>
              共 <b>{view.filtered.length}</b> 个指标{hasFilter ? `（全部 ${view.total} 个）` : ""} · 数据截至 <b>{data.meta.asOfDate}</b>
            </>
          ) : (
            <>
              <b>{view.filtered.length}</b> indicators{hasFilter ? ` of ${view.total}` : ""} · Data as of <b>{data.meta.asOfDate}</b>
            </>
          )}
        </span>
        <button className="btn btn-sm" onClick={exportCsv} disabled={!view.filtered.length}>
          {zh ? "导出 CSV ↓" : "Export CSV ↓"}
        </button>
      </div>

      <div className="table-wrap">
        {view.filtered.length === 0 ? (
          <div className="table-empty">
            {zh ? "没有符合当前条件的指标。试试清除筛选或更换关键词。" : "No indicators match the current filters. Try clearing them or changing the keyword."}
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>{zh ? "指标" : "Indicator"}</th>
                <th>{zh ? "研究域" : "Domain"}</th>
                <th>{zh ? "类别" : "Category"}</th>
                <th>{zh ? "最新值" : "Latest"}</th>
                <th>{zh ? "最新变化" : "Change"}</th>
                <th>{zh ? "5年分位" : "5Y pct"}</th>
                <th>{zh ? "24期走势" : "24-period trend"}</th>
                <th>{zh ? "数据日期" : "As of"}</th>
              </tr>
            </thead>
            <tbody
              key={`${domain}-${category}-${freq}-${query}-${sort}-${lang}`}
              className="mc-table-body"
            >
              {view.filtered.map((ind) => {
                const chg = changeView(ind, lang);
                const color = chg.dir === "up" ? P.red : chg.dir === "down" ? P.green : P.muted;
                const pct = ind.percentile ?? 0;
                return (
                  <tr
                    key={ind.id}
                    tabIndex={0}
                    onClick={() => { window.location.href = `/indicators/${ind.id}`; }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") window.location.href = `/indicators/${ind.id}`;
                    }}
                  >
                    <td>
                      <div className="cell-name">
                        <span className="cn">{indName(ind, lang)}</span>
                        <span className="en">
                          {ind.id} · {freqLabel(ind.frequency)}
                          {ind.stale ? (zh ? " · 更新滞后" : " · stale") : ""}
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="tag tag-neutral">{zh ? view.domains.find((d) => d.id === ind.domain)?.name ?? ind.domain : view.domains.find((d) => d.id === ind.domain)?.nameEn ?? ind.domain}</span>
                    </td>
                    <td>{labelOf(data.meta.categories[ind.category], lang) ?? ind.category}</td>
                    <td>
                      <span className="cell-val">{fmtValue(ind)}</span>
                      {ind.unit && <span className="muted" style={{ fontSize: 11, marginLeft: 3 }}>{unitText(ind.unit, lang)}</span>}
                    </td>
                    <td>
                      <span className={`cell-sub ${chg.dir}`} style={{ marginTop: 0 }}>{chg.text}</span>{" "}
                      <span className="muted" style={{ fontSize: 10.5 }}>{trendLabel(ind, lang)}</span>
                    </td>
                    <td>
                      <div className="pct-cell" title={zh ? `近5年分位 ${fmtNumber(ind.percentile, 0)}%` : `5Y percentile ${fmtNumber(ind.percentile, 0)}%`}>
                        <span className="pct-track">
                          <span className="pct-fill" style={{ width: `${Math.max(2, pct)}%`, background: pct >= 70 ? P.red : pct <= 30 ? P.green : P.muted }} />
                        </span>
                        <span className="pct-num">{ind.percentile === null ? "—" : `${Math.round(pct)}%`}</span>
                      </div>
                    </td>
                    <td className="cell-spark">
                      <Sparkline data={ind.spark} color={color} width={92} height={28} />
                    </td>
                    <td>
                      <span className="cell-date">{fmtDate(ind.latestDate, ind.frequency)}</span>
                      {ind.stale && (
                        <>
                          <br />
                          <span className="tag tag-stale" style={{ marginTop: 4 }}>
                            {zh ? `滞后 ${ind.lagMonths} 月` : ind.lagMonths !== null ? `Stale ${ind.lagMonths}m` : "Stale"}
                          </span>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <p className="muted" style={{ fontSize: 11.5, marginTop: 12 }}>
        {zh
          ? "说明：“5年分位”指最新值在近 5 年（日频为 1250 个交易日、月频为 60 个月、季频为 20 个季度）样本中的百分位；“最新变化”按指标口径显示同比、百分点、点数或环比。"
          : "Note: “5Y pct” is the percentile of the latest reading within the past five years (1,250 trading days for daily, 60 months for monthly, 20 quarters for quarterly). “Change” shows YoY, percentage points, points or period-over-period change depending on the indicator's convention."}
      </p>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
