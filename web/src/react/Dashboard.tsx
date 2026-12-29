import { useMemo } from "react";
import { useDataset } from "../lib/data";
import { paletteFor } from "../lib/chartTheme";
import { useLang } from "../lib/i18n";
import { useTheme } from "../lib/theme";
import {
  changeView,
  factorLabel,
  factorScore,
  fmtDate,
  fmtNumber,
  fmtValue,
  indName,
  indShort,
  labelOf,
  quadDesc,
  quadLabel,
  quadShort,
  regimeTone,
  scoreTone,
  unitText,
  valueWithUnit,
} from "../lib/format";
import type { Dataset, Indicator, Tier } from "../lib/types";
import Gauge from "./ui/Gauge";
import Sparkline from "./ui/Sparkline";
import StateBox from "./ui/StateBox";
import QuadrantChart from "./charts/QuadrantChart";
import CreditChart from "./charts/CreditChart";

const TIER_COPY: Record<
  Tier,
  { zh: string; en: string; subEn: string; descZh: string; descEn: string; preview: string[]; href: string }
> = {
  featured: {
    zh: "特色指标",
    en: "Featured",
    subEn: "China Features",
    descZh: "中国统计与制度语境下独有的官方口径：社融、M1/M2、PMI、工业增加值、固投、70 城房价与财政收支。",
    descEn: "Official statistics in China's institutional context: TSF, M1/M2, PMI, industrial value added, FAI, 70-city home prices and fiscal revenue.",
    preview: ["gdp_yoy", "cpi_yoy", "m2_yoy"],
    href: "/indicators?tier=featured",
  },
  special: {
    zh: "特别指标",
    en: "Special",
    subEn: "Special Watch",
    descZh: "高频、市场交易型与另类数据：商品期货、国债曲线、离岸人民币、房价扩散指数，用于先行与交叉验证。",
    descEn: "High-frequency, market-traded and alternative data: commodity futures, the CGB curve, offshore CNY and home-price diffusion for leading signals and cross-checks.",
    preview: ["rebar_futures", "cgb_10y", "house_price_diffusion"],
    href: "/special",
  },
  synthetic: {
    zh: "特殊指标",
    en: "Synthetic",
    subEn: "Proprietary Synthetics",
    descZh: "平台自研的合成与派生指标：五因子景气得分、信用脉冲、M1-M2 剪刀差、实际利率与平减指数代理。",
    descEn: "Platform-built composites and derived series: five-factor scores, credit impulse, M1-M2 spread, real rate and the GDP deflator proxy.",
    preview: ["macro_prosperity", "credit_impulse", "m1_m2_scissors"],
    href: "/indicators?tier=synthetic",
  },
};

function findInd(ds: Dataset, id: string): Indicator {
  const ind = ds.indicators.find((i) => i.id === id);
  if (!ind) throw new Error(`Missing indicator ${id}`);
  return ind;
}

export default function Dashboard() {
  const { data, error, loading } = useDataset();
  const lang = useLang();
  const theme = useTheme();
  const zh = lang === "zh";
  const P = paletteFor(theme);
  const TONE: Record<string, string> = { red: P.red, gold: P.gold, teal: P.teal, green: P.green, purple: P.purple };
  const tierColor: Record<Tier, string> = { featured: P.red, special: P.gold, synthetic: P.teal };

  const model = useMemo(() => {
    if (!data) return null;
    const map = new Map(data.indicators.map((i) => [i.id, i]));
    const cur = data.regime.current;
    const factorKeys = ["growth", "price", "credit", "external", "liquidity"] as const;
    const factors = factorKeys.map((key) => ({
      key,
      label: factorLabel(key, lang),
      score: factorScore(cur, key),
      tone: scoreTone(factorScore(cur, key)),
    }));
    const kpis = data.meta.homeKpis
      .map((entry) => {
        if (entry.anchor) {
          const a = data.meta.pbcAnchor;
          if (!a) return null;
          const spread = a.m2Yoy !== null ? a.sfStockYoy - a.m2Yoy : null;
          return {
            id: "pbc_sf_stock",
            name: zh ? "社融存量同比" : "TSF stock YoY",
            tag: zh ? "PBOC 官方" : "PBoC official",
            href: "/methodology#data",
            value: fmtNumber(a.sfStockYoy, 1),
            unit: "%",
            changeText: spread !== null ? `${zh ? "社融-M2" : "TSF-M2"} ${fmtNumber(spread, 1, true)}pp` : zh ? "官方口径" : "Official",
            dir: "flat" as const,
            date: a.date.slice(0, 7),
            spark: null as [string, number][] | null,
            anchor: true,
          };
        }
        const ind = map.get(entry.id);
        if (!ind) return null;
        const chg = changeView(ind, lang);
        return {
          id: ind.id,
          name: indShort(ind, lang),
          tag: labelOf(data.meta.tiers[ind.tier], lang),
          href: `/indicators/${ind.id}`,
          value: fmtValue(ind),
          unit: unitText(ind.unit, lang),
          changeText: chg.text,
          dir: chg.dir,
          date: fmtDate(ind.latestDate, ind.frequency),
          spark: ind.spark,
          anchor: false,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const specialMini = ["rebar_futures", "iron_ore_futures", "copper_futures", "usdcnh"].map((id) => map.get(id)!).filter(Boolean);
    const releaseList = data.indicators
      .filter((i) => i.tier !== "synthetic")
      .slice()
      .sort((a, b) => (a.latestDate < b.latestDate ? 1 : -1))
      .slice(0, 8);

    return { map, cur, factors, kpis, specialMini, releaseList };
  }, [data, lang, zh]);

  if (loading || error || !data || !model) {
    return (
      <div className="container">
        <StateBox loading={loading} error={error} />
      </div>
    );
  }

  const { cur, factors, kpis, specialMini, releaseList, map } = model;
  const narratives = zh ? data.narratives : data.narrativesEn ?? data.narratives;
  const { meta } = data;
  const qLabel = quadLabel(meta, cur.quadrant, lang);
  const qShort = quadShort(meta, cur.quadrant, lang);
  const qDesc = quadDesc(meta, cur.quadrant, lang);
  const qColor = TONE[regimeTone(cur.quadrant)];
  const gaugeColor = TONE[scoreTone(cur.compositeScore)];
  const impulse = findInd(data, "credit_impulse");
  const scissors = findInd(data, "m1_m2_scissors");
  const prevScore = data.regime.prev?.compositeScore ?? cur.compositeScore;

  return (
    <>
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy reveal">
            <span className="eyebrow">Macro China · Monthly Pulse</span>
            <h1 className="hero-title">
              {zh ? (
                <>
                  把中国经济的结构性变化，
                  <br />
                  变成<span className="accent">可追踪的信号</span>。
                </>
              ) : (
                <>
                  Turning China&apos;s structural shifts
                  <br />
                  into <span className="accent">trackable signals</span>.
                </>
              )}
            </h1>
            <p className="hero-lead">
              {zh ? (
                <>
                  MacroChina 以 <strong>{meta.indicatorCount} 个指标</strong>构建三层观察体系：特色指标还原官方口径，特别指标用高频与另类数据交叉验证，
                  特殊指标把增长、价格、信用、外部与政策流动性合成为一张<strong>周期地图</strong>。
                </>
              ) : (
                <>
                  MacroChina builds a three-tier system on <strong>{meta.indicatorCount} indicators</strong>: Featured series restore official
                  definitions, Special series cross-check them with high-frequency and alternative data, and Synthetic series combine growth,
                  prices, credit, external demand and policy liquidity into one <strong>cycle map</strong>.
                </>
              )}
            </p>
            <div className="hero-meta">
              <span>{zh ? "数据截止" : "Data as of"} <b>{meta.asOfDate}</b></span>
              <span>{zh ? "月度评分" : "Monthly score"} <b>{meta.asOfMonth}</b></span>
              <span>{zh ? "覆盖" : ""} <b>{meta.sourceStatus.length} {zh ? "类数据源" : "data sources"}</b></span>
              <span>{zh ? "自动同步" : "Auto-synced"} <b>{meta.generatedAt.slice(0, 10)}</b></span>
            </div>
            <div className="hero-actions">
              <a className="btn btn-primary" href="/reports">{zh ? "生成本期月报" : "Generate monthly report"} <span aria-hidden="true">→</span></a>
              <a className="btn" href="/regime">{zh ? "打开周期定位" : "Open cycle position"}</a>
              <a className="btn" href="/indicators">{zh ? "浏览指标中心" : "Browse indicators"}</a>
            </div>
          </div>

          <aside className="hero-panel reveal reveal-2" aria-label={zh ? "本月宏观状态" : "Macro state this month"}>
            <div className="hero-panel-top">
              <div>
                <div className="hero-panel-label">{zh ? "本月宏观状态 · Regime" : "Macro state · Regime"}</div>
                <div className="hero-panel-label" style={{ marginTop: 4, letterSpacing: "0.04em" }}>
                  {narratives.monthLabel} · {zh ? "五因子合成" : "five-factor composite"}
                </div>
              </div>
              <span className="regime-badge" style={{ background: qColor }}>
                <span className="dot" />
                {qLabel}
              </span>
            </div>

            <div className="gauge-wrap">
              <Gauge value={cur.compositeScore} label={zh ? "综合景气得分" : "Composite score"} color={gaugeColor} />
            </div>
            <div className="gauge-caption">
              {zh ? "较上月" : "vs last month"}{" "}
              <b className={cur.compositeScore >= prevScore ? "up" : "down"}>
                {fmtNumber(cur.compositeScore - prevScore, 1, true)} {zh ? "分" : "pts"}
              </b>
              ，{qShort} · {qLabel}
              {zh ? "象限" : " quadrant"}
            </div>

            <div className="factor-bars">
              {factors.map((f) => (
                <div className="factor-row" key={f.key}>
                  <span className="fname">{f.label}</span>
                  <span className="factor-track">
                    <span className="factor-mid" />
                    <span className="factor-fill" style={{ width: `${f.score}%`, background: TONE[f.tone] }} />
                  </span>
                  <span className="fscore">{fmtNumber(f.score, 1)}</span>
                </div>
              ))}
            </div>

            <div className="hero-panel-foot">
              <span>{zh ? "模型：滚动 5 年 Z 分数 · 50 为历史均值" : "Model: rolling 5Y Z-scores · 50 = historical mean"}</span>
              <a href="/regime">{zh ? "查看象限 →" : "View quadrant →"}</a>
            </div>
          </aside>
        </div>
      </section>

      {/* ── 01 Key readings ──────────────────────────────────── */}
      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">01 · Key Readings</span>
              <h2>{zh ? "关键读数" : "Key readings"}</h2>
            </div>
            <p className="sub">
              {zh ? (
                <>
                  八张卡片覆盖增长、价格、信用、外部与长端利率；涨跌颜色遵循中国市场习惯：<span className="up">上行红</span>、<span className="down">下行绿</span>。
                </>
              ) : (
                <>
                  Eight cards cover growth, prices, credit, external demand and long-end rates. Colours follow the Chinese market convention:{" "}
                  <span className="up">red for up</span>, <span className="down">green for down</span>.
                </>
              )}
            </p>
          </div>
          <div className="kpi-grid">
            {kpis.map((kpi) => {
              const sparkColor = kpi.dir === "up" ? P.red : kpi.dir === "down" ? P.green : P.muted;
              return (
                <a className="kpi-card" href={kpi.href} key={kpi.id}>
                  <div className="kpi-top">
                    <span className="kpi-name">{kpi.name}</span>
                    <span className="kpi-tag">{kpi.tag}</span>
                  </div>
                  <div className="kpi-mid">
                    <div className="kpi-value">
                      <span className="v">{kpi.value}</span>
                      {kpi.unit && <span className="u">{kpi.unit}</span>}
                    </div>
                    {kpi.spark ? (
                      <Sparkline className="kpi-spark" data={kpi.spark} color={sparkColor} width={88} height={32} />
                    ) : (
                      <span className="tag tag-live" style={{ alignSelf: "center" }}>{zh ? "官方锚点" : "Official anchor"}</span>
                    )}
                  </div>
                  <div className="kpi-foot">
                    <span className={`kpi-chg ${kpi.dir}`}>{kpi.changeText}</span>
                    <span className="kpi-date">{kpi.date}</span>
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── 02 Cycle & credit ────────────────────────────────── */}
      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">02 · Cycle & Credit</span>
              <h2>{zh ? "周期位置与信用脉冲" : "Cycle position & credit impulse"}</h2>
            </div>
            <p className="sub">
              {zh
                ? "左图：增长 Z 与价格 Z 构成的四象限，近 36 个月轨迹。右图：信用脉冲领先于实体融资需求，与 M1-M2 剪刀差互相印证。"
                : "Left: the growth-Z / price-Z quadrant with a 36-month trail. Right: the credit impulse leads real financing demand and cross-checks the M1-M2 spread."}
            </p>
          </div>
          <div className="chart-grid">
            <article className="panel chart-card">
              <div className="panel-head">
                <h3>{zh ? "增长—价格象限" : "Growth–prices quadrant"}</h3>
                <span className="hint">{zh ? "近 36 个月 · 月度" : "Last 36 months · monthly"}</span>
              </div>
              <div className="panel-body">
                <QuadrantChart history={data.regime.history} quadrants={data.regime.quadrants} height={330} />
              </div>
              <p className="chart-note">
                {zh ? (
                  <>
                    当前落在 <b style={{ color: qColor }}>{qLabel}</b>：{qDesc} 横轴为增长动能 Z 分数，纵轴为价格温度 Z 分数，0 为历史均值。
                  </>
                ) : (
                  <>
                    Currently in <b style={{ color: qColor }}>{qLabel}</b>: {qDesc} The horizontal axis is growth Z and the vertical axis is price Z, with 0 as the historical mean.
                  </>
                )}
              </p>
            </article>
            <article className="panel chart-card">
              <div className="panel-head">
                <h3>{zh ? "信用脉冲与 M1-M2 剪刀差" : "Credit impulse & M1-M2 spread"}</h3>
                <span className="hint">{zh ? "单位：百分点" : "Unit: percentage points"}</span>
              </div>
              <div className="panel-body">
                <CreditChart impulse={impulse} scissors={scissors} height={330} months={42} />
              </div>
              <p className="chart-note">
                {zh ? (
                  <>
                    信用脉冲最新值 <b>{fmtNumber(impulse.latest, 2, true)}pp</b>（{impulse.latestDate.slice(0, 7)}，滞后）；M1-M2 剪刀差 <b>{fmtNumber(scissors.latest, 1, true)}pp</b>（{scissors.latestDate.slice(0, 7)}）。社融增量源滞后期间，信用得分已自动降权。
                  </>
                ) : (
                  <>
                    Credit impulse latest <b>{fmtNumber(impulse.latest, 2, true)}pp</b> ({impulse.latestDate.slice(0, 7)}, lagging); M1-M2 spread <b>{fmtNumber(scissors.latest, 1, true)}pp</b> ({scissors.latestDate.slice(0, 7)}). While the TSF flow source lags, the credit score is automatically down-weighted.
                  </>
                )}
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* ── 03 Monthly narrative ─────────────────────────────── */}
      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">03 · Monthly Narrative</span>
              <h2>{zh ? "本月研判" : "Monthly narrative"}</h2>
            </div>
            <p className="sub">
              {zh
                ? "由数据与模型规则自动生成，不做因果推断；完整段落、图表与口径说明可在报告工坊导出。"
                : "Generated by rules from the data and model — no causal claims. Full sections, tables and caveats can be exported from the Report Studio."}
            </p>
          </div>
          <div className="chart-grid">
            <article className="panel narrative-panel">
              <div className="panel-head">
                <h3>{narratives.headline}</h3>
                <span className="tag tag-neutral">{zh ? "规则自动叙述" : "Rule-generated"}</span>
              </div>
              <div className="panel-body">
                <div className="narrative-list">
                  {narratives.bullets.map((b) => (
                    <div className="narrative-item" key={b.topic}>
                      <div className={`narrative-topic ${b.tone}`}>
                        <span className="bar" />
                        {b.topic}
                      </div>
                      <p className="narrative-text">{b.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            </article>

            <div style={{ display: "grid", gap: 18, alignContent: "start" }}>
              <article
                className="panel"
                style={{
                  background: theme === "dark" ? "linear-gradient(160deg,#1e1a14 0%,#2a251d 100%)" : "linear-gradient(160deg,#23201b 0%,#34302a 100%)",
                  borderColor: theme === "dark" ? "var(--line-strong)" : "#2b2721",
                  color: "#f8f3e8",
                }}
              >
                <div className="panel-body" style={{ padding: "24px 24px 22px" }}>
                  <div className="hero-panel-label" style={{ color: "rgba(248,243,232,0.5)" }}>Report Studio</div>
                  <h3 style={{ fontSize: 25, marginTop: 8, color: "#fbf6ea" }}>
                    {zh ? (
                      <>
                        把本期判断，
                        <br />
                        整理成一页纸月报。
                      </>
                    ) : (
                      <>
                        Turn this month&apos;s view
                        <br />
                        into a one-page report.
                      </>
                    )}
                  </h3>
                  <p style={{ marginTop: 10, fontSize: 13, lineHeight: 1.85, color: "rgba(248,243,232,0.7)" }}>
                    {zh
                      ? "选择模板与章节，实时生成「中国宏观全景月报」；支持 Markdown 下载与打印 / 另存为 PDF，图表与数据表自动嵌入。"
                      : "Pick a template and sections to lay out the China Macro Monthly in real time; download Markdown or print to PDF, with tables and sparklines embedded."}
                  </p>
                  <div style={{ display: "flex", gap: 10, marginTop: 18, flexWrap: "wrap" }}>
                    <a className="btn btn-primary" href="/reports">{zh ? "生成月报 →" : "Build report →"}</a>
                    <a className="btn" href="/methodology" style={{ background: "transparent", color: "#f8f3e8", borderColor: "rgba(248,243,232,0.28)" }}>
                      {zh ? "阅读方法论" : "Read methodology"}
                    </a>
                  </div>
                </div>
              </article>

              <article className="panel">
                <div className="panel-head">
                  <h3>{zh ? "数据状态" : "Data status"}</h3>
                  <span className="tag tag-live">{zh ? "校验通过" : "Validated"}</span>
                </div>
                <div className="panel-body" style={{ paddingTop: 12 }}>
                  <div className="tier-preview">
                    <div className="tier-preview-row">
                      <span className="name">{zh ? "月度评分截止" : "Monthly score through"}</span>
                      <span className="val">{data.regime.asOfMonth}</span>
                    </div>
                    <div className="tier-preview-row">
                      <span className="name">{zh ? "高频行情截止" : "Market data through"}</span>
                      <span className="val">{meta.asOfDate}</span>
                    </div>
                    <div className="tier-preview-row">
                      <span className="name">{zh ? "校验通过 / 警告" : "Checks passed / warnings"}</span>
                      <span className="val">{meta.validation.checks.length} / {meta.validation.warnings.length}</span>
                    </div>
                    <div className="tier-preview-row">
                      <span className="name">{zh ? "滞后指标" : "Stale indicators"}</span>
                      <span className="val">
                        {data.indicators.filter((i) => i.stale).length} {zh ? "个（已标记）" : "(flagged)"}
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </div>
      </section>

      {/* ── 04 Three-tier system ─────────────────────────────── */}
      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">04 · Three-Tier System</span>
              <h2>{zh ? "三层指标体系" : "Three-tier indicator system"}</h2>
            </div>
            <p className="sub">
              {zh
                ? "特色指标看“官方怎么说”，特别指标看“市场先怎么走”，特殊指标看“合起来处在什么位置”。"
                : "Featured tells you what officials report, Special tells you what markets price first, Synthetic tells you where it all nets out."}
            </p>
          </div>
          <div className="tier-grid">
            {(Object.keys(TIER_COPY) as Tier[]).map((tier) => {
              const copy = TIER_COPY[tier];
              return (
                <a className="tier-card" href={copy.href} key={tier} style={{ ["--tier-color" as string]: tierColor[tier] }}>
                  <div className="tier-card-head">
                    <div>
                      <div className="tier-card-title">{zh ? copy.zh : copy.en}</div>
                      <div className="tier-card-en">{zh ? copy.subEn : copy.zh}</div>
                    </div>
                    <div className="tier-count">
                      <b>{meta.tierCounts[tier]}</b>
                      <span>{zh ? "个指标" : "indicators"}</span>
                    </div>
                  </div>
                  <p className="tier-card-desc">{zh ? copy.descZh : copy.descEn}</p>
                  <div className="tier-preview">
                    {copy.preview.map((id) => {
                      const ind = map.get(id);
                      if (!ind) return null;
                      const chg = changeView(ind, lang);
                      return (
                        <div className="tier-preview-row" key={id}>
                          <span className="name">{indShort(ind, lang)}</span>
                          <span className="val">
                            {valueWithUnit(ind, ind.latest, lang)}{" "}
                            <span className={chg.dir} style={{ fontWeight: 500, marginLeft: 4 }}>{chg.text}</span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="tier-card-foot">
                    <span>{zh ? `查看全部${copy.zh}` : `View all ${copy.en.toLowerCase()}`}</span>
                    <span className="arrow">→</span>
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── 05 High-frequency watch ──────────────────────────── */}
      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">05 · High-Frequency Watch</span>
              <h2>{zh ? "高频温度计" : "High-frequency thermometer"}</h2>
            </div>
            <p className="sub">
              {zh
                ? "商品与汇率是预期最敏感的价格信号：地产链商品处于历史低位，而 PPI 同比为正，基数效应值得警惕。"
                : "Commodities and the currency are the most rate-sensitive price signals: property-chain commodities sit near historical lows while PPI is positive — watch base effects."}
            </p>
            <a className="section-link" href="/special">{zh ? "进入特别观察" : "Open Special Watch"} <span aria-hidden="true">→</span></a>
          </div>
          <div className="special-grid">
            {specialMini.map((ind) => {
              const chg = changeView(ind, lang);
              const color = chg.dir === "up" ? P.red : chg.dir === "down" ? P.green : P.muted;
              return (
                <a className="special-card" href={`/indicators/${ind.id}`} key={ind.id}>
                  <div className="sc-head">
                    <span className="sc-name">{indShort(ind, lang)}</span>
                    <span className="tag tag-special">{zh ? "特别指标" : "Special"}</span>
                  </div>
                  <div className="sc-val">
                    <span className="v">{fmtValue(ind)}</span>
                    {ind.unit && <span className="u">{unitText(ind.unit, lang)}</span>}
                  </div>
                  <div className={`sc-chg ${chg.dir}`}>{chg.text}</div>
                  <div className="sc-chart">
                    <Sparkline data={ind.spark} color={color} width={260} height={58} />
                  </div>
                  <div className="sc-foot">
                    <span>{zh ? "近一年" : "1Y"} {fmtNumber(ind.yoyPct, 1, true)}%</span>
                    <span className="sc-pct">{zh ? "5年分位" : "5Y pct"} {fmtNumber(ind.percentile, 0)}%</span>
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── 06 Latest releases ───────────────────────────────── */}
      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">06 · Latest Releases</span>
              <h2>{zh ? "最新更新" : "Latest releases"}</h2>
            </div>
            <p className="sub">
              {zh
                ? "官方数据按发布节奏滚动更新；高频行情逐交易日更新。点击任意指标查看历史、口径与相关指标。"
                : "Official data rolls in with each release; market series update every trading day. Click any indicator for history, definitions and related series."}
            </p>
          </div>
          <div className="release-grid">
            <div className="panel" style={{ overflow: "hidden" }}>
              <div className="release-list">
                {releaseList.map((ind) => {
                  const chg = changeView(ind, lang);
                  return (
                    <a className="release-item" href={`/indicators/${ind.id}`} key={ind.id}>
                      <span className="release-date">{fmtDate(ind.latestDate, ind.frequency)}</span>
                      <span className="release-main">
                        <span className="release-name">
                          {indName(ind, lang)}
                          <span className={`tag tag-${ind.tier}`}>{labelOf(meta.tiers[ind.tier], lang)}</span>
                          {ind.stale && <span className="tag tag-stale">{zh ? "滞后" : "Stale"}</span>}
                        </span>
                      </span>
                      <span className="release-val">
                        {valueWithUnit(ind, ind.latest, lang)}{" "}
                        <span className={chg.dir} style={{ fontSize: 11, marginLeft: 6 }}>{chg.text}</span>
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>
            <div className="quick-grid">
              <a className="quick-card" href="/indicators">
                <span className="q-index">01 / EXPLORER</span>
                <span className="q-title">{zh ? "指标中心" : "Indicators"}</span>
                <span className="q-desc">
                  {zh
                    ? `${meta.indicatorCount} 个指标，按层级、类别、频率与关键词筛选，支持 CSV 导出。`
                    : `${meta.indicatorCount} indicators filterable by tier, category, frequency and keyword, with CSV export.`}
                </span>
              </a>
              <a className="quick-card" href="/special">
                <span className="q-index">02 / SPECIAL</span>
                <span className="q-title">{zh ? "特别观察" : "Special Watch"}</span>
                <span className="q-desc">
                  {zh
                    ? "商品、利率、汇率与房价扩散的高频交叉验证，识别官方数据的“温差”。"
                    : "High-frequency cross-checks from commodities, rates, FX and housing diffusion to spot gaps in official data."}
                </span>
              </a>
              <a className="quick-card" href="/regime">
                <span className="q-index">03 / REGIME</span>
                <span className="q-title">{zh ? "周期定位" : "Cycle Position"}</span>
                <span className="q-desc">
                  {zh
                    ? "五因子热力图、象限轨迹与历史分布，一屏看清当前位置。"
                    : "Five-factor heatmap, quadrant trail and regime distribution on one screen."}
                </span>
              </a>
              <a className="quick-card" href="/reports">
                <span className="q-index">04 / REPORTS</span>
                <span className="q-title">{zh ? "报告工坊" : "Report Studio"}</span>
                <span className="q-desc">
                  {zh
                    ? "三套模板、自由章节，一键生成可下载、可打印的月度报告。"
                    : "Three templates and free section picks — a downloadable, printable monthly report in one click."}
                </span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
