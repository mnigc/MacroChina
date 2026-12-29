import { useMemo } from "react";
import { useDataset } from "../lib/data";
import { axesFor, lineSeries, paletteFor, tooltipBase } from "../lib/chartTheme";
import { changeView, fmtDate, fmtNumber, fmtValue, indName, labelOf, unitText } from "../lib/format";
import { useLang } from "../lib/i18n";
import type { Lang } from "../lib/i18n";
import { useTheme } from "../lib/theme";
import type { Indicator } from "../lib/types";
import EChart from "./charts/EChart";
import Sparkline from "./ui/Sparkline";
import StateBox from "./ui/StateBox";

function signalOf(ind: Indicator, lang: Lang): string {
  const zh = lang === "zh";
  const z = ind.zscore ?? 0;
  switch (ind.id) {
    case "rebar_futures":
    case "iron_ore_futures":
    case "copper_futures":
      return z >= 1 ? (zh ? "价格动能偏强" : "Strong price momentum") : z <= -1 ? (zh ? "价格动能偏弱" : "Weak price momentum") : zh ? "区间震荡" : "Range-bound";
    case "cgb_10y":
      return z <= -1 ? (zh ? "长端利率低位" : "Long yield low") : z >= 1 ? (zh ? "长端利率高位" : "Long yield high") : zh ? "利率中性" : "Yield neutral";
    case "term_spread":
      return z <= -1 ? (zh ? "曲线偏平" : "Curve flat") : z >= 1 ? (zh ? "曲线偏陡" : "Curve steep") : zh ? "曲线中性" : "Curve neutral";
    case "usdcnh":
      return z <= -1 ? (zh ? "人民币偏强" : "CNH firm") : z >= 1 ? (zh ? "人民币偏弱" : "CNH soft") : zh ? "汇率中性" : "FX neutral";
    case "house_price_diffusion":
      return ind.latest >= 50 ? (zh ? "涨价城市过半" : "Majority rising") : ind.latest >= 30 ? (zh ? "局部企稳" : "Partial stabilization") : zh ? "企稳面偏窄" : "Narrow stabilization";
    case "house_price_yoy_avg":
      return ind.latest >= 0 ? (zh ? "同比上涨" : "Up YoY") : ind.latest <= -3 ? (zh ? "同比降幅较大" : "Sharp YoY decline") : zh ? "同比小幅下跌" : "Mild YoY decline";
    default:
      return "—";
  }
}

export default function SpecialWatch() {
  const { data, error, loading } = useDataset();
  const lang = useLang();
  const theme = useTheme();
  const P = paletteFor(theme);
  const A = axesFor(theme);
  const zh = lang === "zh";

  const view = useMemo(() => {
    if (!data) return null;
    const specials = data.indicators.filter((i) => i.tier === "special");
    const byId = new Map(specials.map((i) => [i.id, i]));
    return { specials, byId };
  }, [data]);

  const perfOption = useMemo(() => {
    if (!view) return null;
    const ids = ["rebar_futures", "iron_ore_futures", "copper_futures", "usdcnh"];
    const colors: Record<string, string> = {
      rebar_futures: P.red,
      iron_ore_futures: P.gold,
      copper_futures: P.ink2,
      usdcnh: P.teal,
    };
    const names: Record<string, string> = {
      rebar_futures: zh ? "螺纹钢" : "Rebar",
      iron_ore_futures: zh ? "铁矿石" : "Iron ore",
      copper_futures: zh ? "沪铜" : "Copper",
      usdcnh: "USD/CNH",
    };
    const rebarName = names.rebar_futures;
    const series = ids
      .map((id) => view.byId.get(id))
      .filter((i): i is Indicator => Boolean(i))
      .map((ind) => {
        const slice = ind.history.slice(-252);
        const base = slice[0]?.[1] ?? 1;
        return lineSeries(
          names[ind.id],
          slice.map(([d, v]) => [d, (v / base) * 100] as [string, number]),
          colors[ind.id],
          { lineStyle: { width: 1.9, color: colors[ind.id] }, showSymbol: false, connectNulls: true },
        );
      });

    return {
      animationDuration: 700,
      grid: { left: 46, right: 20, top: 40, bottom: 30 },
      tooltip: {
        ...tooltipBase,
        valueFormatter: (v: any) => (v === null || v === undefined ? "—" : Number(v).toFixed(1)),
      },
      legend: { top: 4, right: 8, itemWidth: 16, itemHeight: 3, icon: "rect", textStyle: { color: P.ink2, fontSize: 11.5 } },
      xAxis: {
        type: "time",
        axisLine: { lineStyle: { color: P.line } },
        axisTick: { show: false },
        axisLabel: {
          color: P.muted,
          fontSize: 10.5,
          formatter: (val: number) => {
            const d = new Date(val);
            return `${String(d.getUTCMonth() + 1).padStart(2, "0")}.${String(d.getUTCDate()).padStart(2, "0")}`;
          },
        },
        splitLine: { show: false },
      },
      yAxis: { type: "value", scale: true, ...A.value, axisLabel: { ...A.value.axisLabel, formatter: "{value}" } },
      series: series.map((s) => ({
        ...s,
        markLine:
          s.name === rebarName
            ? { silent: true, symbol: ["none", "none"], label: { show: false }, lineStyle: { color: P.faint, type: "dashed", width: 1 }, data: [{ yAxis: 100 }] }
            : undefined,
      })),
    };
  }, [view, theme, lang, P, A, zh]);

  const houseOption = useMemo(() => {
    if (!view) return null;
    const diff = view.byId.get("house_price_diffusion");
    const yoy = view.byId.get("house_price_yoy_avg");
    if (!diff || !yoy) return null;
    const keys = diff.history.slice(-72).map(([d]) => d.slice(0, 7));
    const diffMap = new Map(diff.history.map(([d, v]) => [d.slice(0, 7), v]));
    const yoyMap = new Map(yoy.history.map(([d, v]) => [d.slice(0, 7), v]));
    return {
      animationDuration: 650,
      grid: { left: 46, right: 50, top: 38, bottom: 28 },
      tooltip: {
        ...tooltipBase,
        valueFormatter: (v: any) => (v === null || v === undefined ? "—" : `${Number(v).toFixed(1)}%`),
      },
      legend: { top: 2, right: 4, itemWidth: 16, itemHeight: 3, icon: "rect", textStyle: { color: P.ink2, fontSize: 11 } },
      xAxis: {
        type: "category",
        data: keys,
        boundaryGap: false,
        ...A.category,
        axisLabel: { ...A.category.axisLabel, interval: Math.max(0, Math.ceil(keys.length / 6) - 1), formatter: (v: string) => v.slice(2).replace("-", ".") },
      },
      yAxis: [
        { type: "value", name: zh ? "扩散指数 %" : "Diffusion %", ...A.value, axisLabel: { ...A.value.axisLabel, formatter: "{value}" } },
        { type: "value", name: zh ? "同比均值 %" : "Avg YoY %", ...A.value, splitLine: { show: false }, axisLabel: { ...A.value.axisLabel, formatter: "{value}" } },
      ],
      series: [
        lineSeries(
          zh ? "环比上涨城市占比" : "Cities rising MoM (%)",
          keys.map((k) => diffMap.get(k) ?? null),
          P.red,
          {
            lineStyle: { width: 2.2, color: P.red },
            areaStyle: { color: `${P.red}14` },
            markLine: {
              silent: true,
              symbol: ["none", "none"],
              label: { formatter: zh ? "50% 平衡线" : "50% balance", color: P.muted, fontSize: 10, position: "insideEndTop" },
              lineStyle: { color: P.faint, type: "dashed", width: 1 },
              data: [{ yAxis: 50 }],
            },
          },
        ),
        lineSeries(
          zh ? "70 城房价同比均值" : "70-city avg price YoY",
          keys.map((k) => yoyMap.get(k) ?? null),
          P.teal,
          { yAxisIndex: 1, lineStyle: { width: 2, color: P.teal }, showSymbol: false },
        ),
      ],
    };
  }, [view, theme, lang, P, A, zh]);

  if (loading || error || !data || !view || !perfOption || !houseOption) {
    return (
      <div className="container">
        <StateBox loading={loading} error={error} />
      </div>
    );
  }

  const { specials, byId } = view;

  return (
    <div className="container">
      <div className="page-hero" style={{ borderBottom: 0, paddingBottom: 0 }}>
        <div className="page-hero-grid">
          <div>
            <span className="eyebrow">Special Watch</span>
            <h1>{zh ? "特别观察" : "Special Watch"}</h1>
            <p className="lead">
              {zh
                ? "官方月度数据发布有滞后，价格却每天都在说话。这里用商品期货、国债曲线、离岸人民币与 70 城房价扩散指数，对官方读数做先行与交叉验证，寻找“数据与价格之间的温差”。"
                : "Official monthly data arrives late; prices speak every day. Commodity futures, the sovereign curve, offshore CNH and the 70-city price diffusion index are used here to lead and cross-check official prints — looking for the gap between data and prices."}
            </p>
          </div>
          <div className="page-hero-stats">
            <div className="ph-stat">
              <b>{specials.length}</b>
              <span>{zh ? "特别指标" : "Special series"}</span>
            </div>
            <div className="ph-stat">
              <b>{data.meta.asOfDate.slice(5)}</b>
              <span>{zh ? "行情截止" : "Market as of"}</span>
            </div>
            <div className="ph-stat">
              <b>{data.meta.asOfMonth}</b>
              <span>{zh ? "房价数据月" : "Property month"}</span>
            </div>
          </div>
        </div>
      </div>

      <section className="section section-tight">
        <div className="chart-grid">
          <article className="panel chart-card">
            <div className="panel-head">
              <h3>{zh ? "高频相对强弱：近一年走势" : "High-frequency relative strength: past year"}</h3>
              <span className="hint">{zh ? "起点 = 100 · 日频" : "Start = 100 · daily"}</span>
            </div>
            <div className="panel-body">
              <EChart option={perfOption} height={350} ariaLabel={zh ? "特别指标近一年相对强弱走势" : "Special indicators relative strength over the past year"} />
            </div>
            <p className="chart-note">
              {zh ? (
                <>
                  以近一年前为 100 归一化。<b>USD/CNH 上行代表人民币贬值</b>；商品价格处于近 5 年偏低分位，而 PPI 同比为正，提示低基数对同比读数的抬升。
                </>
              ) : (
                <>
                  Normalized to 100 one year ago. <b>A rising USD/CNH means a weaker renminbi</b>; commodity prices sit in low five-year percentiles while PPI YoY is positive, pointing to base effects lifting the annual reading.
                </>
              )}
            </p>
          </article>

          <article className="panel chart-card">
            <div className="panel-head">
              <h3>{zh ? "70 城房价：扩散指数与同比均值" : "70-city prices: diffusion vs average YoY"}</h3>
              <span className="hint">{zh ? "近 6 年 · 月度" : "Past 6 years · monthly"}</span>
            </div>
            <div className="panel-body">
              <EChart option={houseOption} height={350} ariaLabel={zh ? "70城房价扩散指数与同比均值走势" : "70-city price diffusion index and average YoY"} />
            </div>
            <p className="chart-note">
              {zh ? (
                <>
                  扩散指数最新 <b>{fmtNumber(byId.get("house_price_diffusion")?.latest, 1)}%</b>，低于 50% 平衡线；同比均值{" "}
                  <b>{fmtNumber(byId.get("house_price_yoy_avg")?.latest, 2)}%</b>。价格企稳的“广度”仍偏窄。
                </>
              ) : (
                <>
                  Diffusion index at <b>{fmtNumber(byId.get("house_price_diffusion")?.latest, 1)}%</b>, below the 50% balance line; average YoY{" "}
                  <b>{fmtNumber(byId.get("house_price_yoy_avg")?.latest, 2)}%</b>. The breadth of price stabilization remains narrow.
                </>
              )}
            </p>
          </article>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="eyebrow">Watchlist</span>
            <h2>{zh ? "八只特别指标" : "Eight special series"}</h2>
          </div>
          <p className="sub">
            {zh
              ? "三只商品期货 + 两条利率曲线指标 + 离岸人民币 + 两个房价扩散指标。点击卡片查看完整历史与口径。"
              : "Three commodity futures, two curve measures, offshore CNH and two property diffusion gauges. Click a card for full history and definition."}
          </p>
        </div>
        <div className="special-grid">
          {specials.map((ind) => {
            const chg = changeView(ind, lang);
            const color = chg.dir === "up" ? P.red : chg.dir === "down" ? P.green : P.muted;
            return (
              <a className="special-card" href={`/indicators/${ind.id}`} key={ind.id}>
                <div className="sc-head">
                  <span className="sc-name">{indName(ind, lang)}</span>
                  <span className="tag tag-special">{zh ? "特别指标" : "Special"}</span>
                </div>
                <div className="sc-val">
                  <span className="v">{fmtValue(ind)}</span>
                  {ind.unit && <span className="u">{unitText(ind.unit, lang)}</span>}
                </div>
                <div className={`sc-chg ${chg.dir}`}>{chg.text}</div>
                <div className="sc-chart">
                  <Sparkline data={ind.spark} color={color} width={260} height={54} />
                </div>
                <div className="sc-foot">
                  <span>
                    {ind.frequency === "daily"
                      ? `${zh ? "日频" : "Daily"} · ${fmtDate(ind.latestDate, "daily").slice(5)}`
                      : `${zh ? "月度" : "Monthly"} · ${fmtDate(ind.latestDate, "monthly")}`}
                  </span>
                  <span className="sc-pct">{zh ? "5年分位" : "5Y pct"} {fmtNumber(ind.percentile, 0)}%</span>
                </div>
              </a>
            );
          })}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="eyebrow">Signal Matrix</span>
            <h2>{zh ? "特别指标信号矩阵" : "Special indicator signal matrix"}</h2>
          </div>
          <p className="sub">
            {zh
              ? "Z 分数以近 5 年滚动窗口计算；正负方向按指标自身含义标注，不直接等同于“好 / 坏”。"
              : "Z-scores use a rolling five-year window; sign is interpreted by each series' own meaning and does not map directly to good or bad."}
          </p>
        </div>
        <div className="table-wrap matrix-wrap">
          <table className="matrix-table">
            <thead>
              <tr>
                <th>{zh ? "指标" : "Indicator"}</th>
                <th>{zh ? "最新值" : "Latest"}</th>
                <th>{zh ? "较前值" : "Vs prior"}</th>
                <th>{zh ? "近一年" : "1Y"}</th>
                <th>{zh ? "Z 分数（-2.5 ~ +2.5）" : "Z-score (-2.5 ~ +2.5)"}</th>
                <th>{zh ? "5年分位" : "5Y pct"}</th>
                <th>{zh ? "信号解读" : "Signal"}</th>
              </tr>
            </thead>
            <tbody>
              {specials.map((ind) => {
                const chg = changeView(ind, lang);
                const z = Math.max(-2.5, Math.min(2.5, ind.zscore ?? 0));
                const width = (Math.abs(z) / 2.5) * 50;
                const left = z >= 0 ? 50 : 50 - width;
                const barColor = z >= 0 ? P.red : P.green;
                return (
                  <tr key={ind.id}>
                    <td>
                      <a href={`/indicators/${ind.id}`} className="m-name">{indName(ind, lang)}</a>
                      <div className="muted" style={{ fontSize: 10.5 }}>
                        {labelOf(data.meta.categories[ind.category] ?? { label: ind.category }, lang)} · {ind.frequency === "daily" ? (zh ? "日度" : "Daily") : zh ? "月度" : "Monthly"}
                      </div>
                    </td>
                    <td className="num" style={{ fontWeight: 600 }}>
                      {fmtValue(ind)}
                      {ind.unit ? ` ${unitText(ind.unit, lang)}` : ""}
                    </td>
                    <td className={`num ${chg.dir}`} style={{ fontWeight: 600 }}>{chg.text}</td>
                    <td className={`num ${(ind.yoyPct ?? 0) > 0 ? "up" : (ind.yoyPct ?? 0) < 0 ? "down" : "flat"}`}>
                      {ind.yoyPct === null ? "—" : `${fmtNumber(ind.yoyPct, 1, true)}%`}
                    </td>
                    <td>
                      <div className="m-z">
                        <span className="z-track">
                          <span className="z-mid" />
                          <span className="z-fill" style={{ left: `${left}%`, width: `${Math.max(width, 1)}%`, background: barColor }} />
                        </span>
                        <span className="num" style={{ width: 40, textAlign: "right", fontSize: 11.5 }}>{ind.zscore === null ? "—" : fmtNumber(ind.zscore, 2, true)}</span>
                      </div>
                    </td>
                    <td className="num">{ind.percentile === null ? "—" : `${fmtNumber(ind.percentile, 0)}%`}</td>
                    <td><span className="tag tag-neutral">{signalOf(ind, lang)}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="eyebrow">How to Read</span>
            <h2>{zh ? "如何用特别指标交叉验证" : "How to cross-check with special series"}</h2>
          </div>
        </div>
        <div className="tier-grid">
          <article className="tier-card" style={{ ["--tier-color" as string]: P.gold }}>
            <div className="tier-card-title" style={{ fontSize: 21 }}>{zh ? "① 先行性" : "1. Leading"}</div>
            <p className="tier-card-desc" style={{ minHeight: 0 }}>
              {zh
                ? "螺纹钢、铁矿石对地产与基建开工预期敏感，沪铜对制造业与电网投资敏感，10Y 国债与离岸人民币对增长、通胀和政策预期反应迅速。它们不等待月度统计发布，但也会被交易情绪与资金面扰动。"
                : "Rebar and iron ore are sensitive to property and infrastructure start expectations, copper to manufacturing and grid investment, while 10Y CGBs and offshore CNH react quickly to growth, inflation and policy expectations. They do not wait for monthly statistics, but they are also moved by sentiment and liquidity."}
            </p>
          </article>
          <article className="tier-card" style={{ ["--tier-color" as string]: P.teal }}>
            <div className="tier-card-title" style={{ fontSize: 21 }}>{zh ? "② 背离" : "2. Divergence"}</div>
            <p className="tier-card-desc" style={{ minHeight: 0 }}>
              {zh
                ? "当商品价格处于历史低位而 PPI 同比为正，或汇率走强而出口增速回落，说明“同比读数”与“绝对价格”之间可能存在基数效应或结构分化。背离本身不是交易信号，而是需要追问的问题。"
                : "When commodity prices sit at historic lows while PPI YoY is positive, or the currency firms while export growth slows, the annual reading and the absolute price may be separated by base effects or structural splits. Divergence is not a signal — it is a question to investigate."}
            </p>
          </article>
          <article className="tier-card" style={{ ["--tier-color" as string]: P.red }}>
            <div className="tier-card-title" style={{ fontSize: 21 }}>{zh ? "③ 确认" : "3. Confirmation"}</div>
            <p className="tier-card-desc" style={{ minHeight: 0 }}>
              {zh
                ? "单只特别指标容易噪声化：用 5 年分位判断位置，用 Z 分数判断偏离，再与官方增长、价格、信用读数同向验证。只有“价格—官方数据—合成评分”三者共振时，信号才更可信。"
                : "A single special series is noisy: use five-year percentiles for position and Z-scores for deviation, then confirm against official growth, price and credit readings. A signal is more credible only when prices, official data and factor scores resonate."}
            </p>
          </article>
        </div>
      </section>
    </div>
  );
}
