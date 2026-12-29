import { addMonths, monthKey, monthsBetween } from "../lib/dates.mjs";
import { clamp, mean, round, weightedAverage } from "../lib/stats.mjs";
import { MODEL, REGIME_QUADRANTS } from "../registry.mjs";
import { monthAverageMap, publishedQuarterMonth } from "./series.mjs";

const PANEL_START = "2018-01";

/** 序列（日期为 YYYY-MM-01）→ Map<YYYY-MM, value> */
function toMonthMap(series) {
  const map = new Map();
  for (const [date, value] of series ?? []) map.set(monthKey(date), value);
  return map;
}

/**
 * 季度序列 → 月度 Map（按发布时点前向填充，无前视）。
 * 月末 t 只能使用季末月 <= t-1 的季度值（季度 GDP 在季末次月中旬发布）。
 */
function publishedQuarterMap(series, months) {
  const sorted = [...(series ?? [])].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const out = new Map();
  for (const mk of months) {
    const cutoff = publishedQuarterMonth(mk);
    let val = null;
    for (const [date, v] of sorted) {
      if (monthKey(date) <= cutoff) val = v;
      else break;
    }
    out.set(mk, val);
  }
  return out;
}

/** 对 Map<month, value> 计算每个月的滚动 Z（只用当期及之前，最多 window 个月）。 */
function rollingZMap(monthMap, months, { window = 60, minSamples = 24, clip = 2.5, invert = false } = {}) {
  const out = new Map();
  const history = [];
  for (const mk of months) {
    const v = monthMap.get(mk);
    if (v === null || v === undefined || !Number.isFinite(v)) {
      out.set(mk, null);
      continue;
    }
    history.push(v);
    const sample = history.slice(-window);
    if (sample.length < minSamples) {
      out.set(mk, null);
      continue;
    }
    const m = mean(sample);
    const variance = sample.reduce((a, b) => a + (b - m) ** 2, 0) / (sample.length - 1);
    const sd = Math.sqrt(variance);
    if (!sd) {
      out.set(mk, null);
      continue;
    }
    let z = (v - m) / sd;
    if (invert) z = -z;
    out.set(mk, clamp(z, -clip, clip));
  }
  return out;
}

function latestMonth(seriesMap, ids) {
  let latest = null;
  for (const id of ids) {
    for (const [date] of seriesMap[id] ?? []) {
      const mk = monthKey(date);
      if (!latest || mk > latest) latest = mk;
    }
  }
  return latest;
}

function scoreFromZ(z) {
  if (z === null || z === undefined || !Number.isFinite(z)) return null;
  return round(clamp(50 + 15 * z, 0, 100), 1);
}

/** 0 阈值下的四象限划分（缓冲带未生效时的原始象限）。 */
export function quadrantForAxes(growthZ, priceZ) {
  if (growthZ >= 0 && priceZ >= 0) return "reflation";
  if (growthZ >= 0) return "recovery";
  if (priceZ >= 0) return "stagflation";
  return "slowdown";
}

/**
 * 象限滞回（hysteresis）缓冲：相对上一确认象限，任一坐标轴反向突破 ±band 才确认切换；
 * 轴附近 ±band 内的往复抖动维持上一象限，避免单月在 0 轴上下频繁翻转。
 */
export function applyQuadrantHysteresis(growthZ, priceZ, prevQuadrant, band = 0.15) {
  const q0 = quadrantForAxes(growthZ, priceZ);
  if (!prevQuadrant || !REGIME_QUADRANTS[prevQuadrant] || band <= 0 || q0 === prevQuadrant) return q0;
  const prevGrowthSign = prevQuadrant === "reflation" || prevQuadrant === "recovery" ? 1 : -1;
  const prevPriceSign = prevQuadrant === "reflation" || prevQuadrant === "stagflation" ? 1 : -1;
  const growthFlipped = growthZ * prevGrowthSign < -band;
  const priceFlipped = priceZ * prevPriceSign < -band;
  return growthFlipped || priceFlipped ? q0 : prevQuadrant;
}

/**
 * 五因子月度评分与周期象限。滚动窗口仅用截至当月的已发布数据（无前视）；缺失分项按最低覆盖度 0.6 剔除降权。
 * @param {Record<string, Array<[string, number]>>} series
 * @param {{gdpTtm?: Array<[string, number]>}} internals
 */
export function buildScores(series, internals) {
  const asOfMonth = latestMonth(series, ["pmi_mfg", "cpi_yoy", "m2_yoy", "indus_va_yoy", "retail_yoy"]);
  if (!asOfMonth) throw new Error("缺少核心月度指标，无法计算评分");
  const months = monthsBetween(PANEL_START, asOfMonth);

  // ── 构造评分输入（月频 Map） ─────────────────────────────────────
  const raw = {};
  for (const id of [
    "pmi_mfg",
    "indus_va_yoy",
    "retail_yoy",
    "fai_yoy",
    "exports_yoy",
    "imports_yoy",
    "cpi_yoy",
    "ppi_yoy",
    "m2_yoy",
    "m1_yoy",
    "house_price_yoy_avg",
    "credit_impulse",
    "sf_m2_scissors",
  ]) {
    raw[id] = toMonthMap(series[id]);
  }
  raw.gdp_deflator = publishedQuarterMap(series.gdp_deflator, months);

  // 外汇储备同比（由水平值计算）
  const fxMap = toMonthMap(series.fx_reserves);
  raw.fx_reserves_yoy = new Map();
  for (const mk of months) {
    const now = fxMap.get(mk);
    const prev = fxMap.get(addMonths(mk, -12));
    raw.fx_reserves_yoy.set(mk, now && prev ? (now / prev - 1) * 100 : null);
  }

  // 新增贷款 3 个月滚动合计（平滑单月季调扰动）
  const loanMap = toMonthMap(series.rmb_loan_new);
  raw.rmb_loan_3m = new Map();
  for (const mk of months) {
    const vals = [0, 1, 2].map((k) => loanMap.get(addMonths(mk, -k)));
    raw.rmb_loan_3m.set(mk, vals.every((v) => Number.isFinite(v)) ? vals.reduce((a, b) => a + b, 0) : null);
  }

  // 10Y 国债收益率与 Shibor 1W：每月最后一个交易日
  const y10Map = new Map();
  for (const [date, value] of series.cgb_10y ?? []) y10Map.set(monthKey(date), value);
  raw.cgb_10y = y10Map;
  const shibor1wMap = new Map();
  for (const [date, value] of series.shibor_1w ?? []) shibor1wMap.set(monthKey(date), value);
  raw.shibor_1w = shibor1wMap;

  // 沪铜：月均价同比
  const copperAvg = monthAverageMap(series.copper_futures ?? []);
  raw.copper_yoy = new Map();
  for (const mk of months) {
    const now = copperAvg.get(mk);
    const prev = copperAvg.get(addMonths(mk, -12));
    raw.copper_yoy.set(mk, now && prev ? (now / prev - 1) * 100 : null);
  }

  // USDCNH：月末值，3 个月变动（上升 = 人民币贬值 → 外部环境得分中取反向）
  const fxRateMap = new Map();
  for (const [date, value] of series.usdcnh ?? []) fxRateMap.set(monthKey(date), value);
  raw.usdcnh_3m = new Map();
  for (const mk of months) {
    const now = fxRateMap.get(mk);
    const prev = fxRateMap.get(addMonths(mk, -3));
    raw.usdcnh_3m.set(mk, now && prev ? (now / prev - 1) * 100 : null);
  }

  // 实际利率（已有月度序列）
  raw.real_rate_10y = toMonthMap(series.real_rate_10y);

  // ── 计算各分项滚动 Z ─────────────────────────────────────────────
  const z = {};
  for (const id of [
    "pmi_mfg",
    "indus_va_yoy",
    "retail_yoy",
    "fai_yoy",
    "exports_yoy",
    "imports_yoy",
    "fx_reserves_yoy",
    "copper_yoy",
    "usdcnh_3m",
    "cpi_yoy",
    "ppi_yoy",
    "gdp_deflator",
    "house_price_yoy_avg",
    "m2_yoy",
    "m1_yoy",
    "rmb_loan_3m",
    "credit_impulse",
    "sf_m2_scissors",
    "cgb_10y",
    "real_rate_10y",
    "shibor_1w",
  ]) {
    const invert = id === "usdcnh_3m" || id === "cgb_10y" || id === "real_rate_10y" || id === "shibor_1w";
    const map = raw[id];
    z[id] = rollingZMap(map, months, { ...MODEL, invert });
  }

  const w = MODEL.weights;
  const history = [];
  for (const mk of months) {
    if (mk < MODEL.regimeStart) continue;
    const growthZ = weightedAverage(
      Object.entries(w.growth).map(([id, weight]) => ({ value: z[id].get(mk), weight })),
      0.6,
    );
    const priceZ = weightedAverage(
      Object.entries(w.price).map(([id, weight]) => ({ value: z[id].get(mk), weight })),
      0.6,
    );
    const creditZ = weightedAverage(
      Object.entries(w.credit).map(([id, weight]) => ({ value: z[id].get(mk), weight })),
      0.6,
    );
    const externalZ = weightedAverage(
      Object.entries(w.external).map(([id, weight]) => ({ value: z[id].get(mk), weight })),
      0.6,
    );
    const liquidityZ = weightedAverage(
      Object.entries(w.liquidity).map(([id, weight]) => ({ value: z[id].get(mk), weight })),
      0.6,
    );
    const compositeZ = weightedAverage(
      Object.entries(w.composite).map(([id, weight]) => {
        const val = { growth: growthZ, credit: creditZ, external: externalZ, liquidity: liquidityZ }[id];
        return { value: val, weight };
      }),
      0.8,
    );
    if ([growthZ, priceZ, creditZ, externalZ, liquidityZ, compositeZ].some((v) => v === null)) continue;

    const quadrantRaw = quadrantForAxes(growthZ, priceZ);
    const quadrant = applyQuadrantHysteresis(growthZ, priceZ, history.at(-1)?.quadrant ?? null, MODEL.quadrantBand ?? 0.2);

    history.push({
      date: `${mk}-01`,
      month: mk,
      growthZ: round(growthZ, 2),
      priceZ: round(priceZ, 2),
      creditZ: round(creditZ, 2),
      externalZ: round(externalZ, 2),
      liquidityZ: round(liquidityZ, 2),
      compositeZ: round(compositeZ, 2),
      cpiZ: round(z.cpi_yoy.get(mk), 2),
      ppiZ: round(z.ppi_yoy.get(mk), 2),
      growthScore: scoreFromZ(growthZ),
      priceScore: scoreFromZ(priceZ),
      creditScore: scoreFromZ(creditZ),
      externalScore: scoreFromZ(externalZ),
      liquidityScore: scoreFromZ(liquidityZ),
      compositeScore: scoreFromZ(compositeZ),
      quadrant,
      quadrantRaw,
      quadrantLabel: REGIME_QUADRANTS[quadrant].label,
    });
  }

  if (!history.length) throw new Error("评分历史为空：请检查输入数据覆盖区间");

  const seriesOut = {};
  const mapping = {
    macro_prosperity: "compositeScore",
    growth_momentum: "growthScore",
    credit_condition: "creditScore",
    price_temperature: "priceScore",
    external_environment: "externalScore",
    policy_liquidity: "liquidityScore",
  };
  for (const [id, field] of Object.entries(mapping)) {
    seriesOut[id] = history.map((h) => [h.date, h[field]]);
  }

  const current = history[history.length - 1];
  const prev = history[history.length - 2] ?? null;

  return {
    series: seriesOut,
    regime: {
      asOfMonth,
      startMonth: MODEL.regimeStart,
      current,
      prev,
      history,
      quadrants: REGIME_QUADRANTS,
      quadrantBand: MODEL.quadrantBand ?? 0.2,
    },
    z,
  };
}
