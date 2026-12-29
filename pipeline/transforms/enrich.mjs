import { addMonths, monthKey } from "../lib/dates.mjs";
import { mean, percentileRank, round, std } from "../lib/stats.mjs";
import { INDICATOR_EN, SOURCE_EN, VIA_EN } from "../labels.en.mjs";
import { INDICATORS, INDICATOR_MAP } from "../registry.mjs";

const PRECISION = {
  usdcnh: 4,
  cgb_10y: 4,
  term_spread: 4,
  macro_prosperity: 1,
  growth_momentum: 1,
  credit_condition: 1,
  price_temperature: 1,
  external_environment: 1,
  policy_liquidity: 1,
  pmi_mfg: 1,
  pmi_nonmfg: 1,
  consumer_confidence: 1,
  rebar_futures: 1,
  iron_ore_futures: 1,
  copper_futures: 1,
  csi300: 1,
  fci: 2,
  property_chain: 2,
  policy_gap: 3,
  profit_cycle: 2,
  export_volume_proxy: 2,
  highfreq_activity: 2,
  credit_momentum: 2,
  fiscal_momentum: 2,
  m2_gdp_gap: 2,
  shibor_1w: 3,
  shibor_3m: 3,
};

const FACTOR_Z_FIELD = {
  macro_prosperity: "compositeZ",
  growth_momentum: "growthZ",
  credit_condition: "creditZ",
  price_temperature: "priceZ",
  external_environment: "externalZ",
  policy_liquidity: "liquidityZ",
};

function precisionOf(id) {
  return PRECISION[id] ?? 2;
}

function sliceStart(def) {
  // 历史截断只按频率区分，不再因 tier === "synthetic" 人为截到 2019（保留长历史用于回测与区间对照）
  if (def.frequency === "daily") return "2018-01-01";
  return "2015-01-01";
}

function valueOneYearAgo(history, def) {
  if (!history.length) return null;
  const [lastDate] = history[history.length - 1];
  if (def.frequency === "daily") {
    const target = new Date(`${lastDate}T00:00:00Z`);
    target.setUTCFullYear(target.getUTCFullYear() - 1);
    const targetStr = target.toISOString().slice(0, 10);
    let candidate = null;
    for (const [d, v] of history) {
      if (d <= targetStr) candidate = v;
      else break;
    }
    return candidate;
  }
  const targetMonth = addMonths(monthKey(lastDate), -12);
  for (const [d, v] of history) if (monthKey(d) === targetMonth) return v;
  return null;
}

function staleInfo(def, latestDate, asOfMonth, asOfDate) {
  if (!latestDate) return { stale: true, lagMonths: null, lagDays: null, staleReason: "暂无数据", staleReasonEn: "No data yet" };
  if (def.frequency === "daily") {
    const lagDays = Math.round((Date.parse(asOfDate) - Date.parse(latestDate)) / 86_400_000);
    const stale = lagDays > 7;
    return {
      stale,
      lagMonths: null,
      lagDays,
      staleReason: stale ? `最新行情止于 ${latestDate}，较数据截止日滞后 ${lagDays} 天` : null,
      staleReasonEn: stale ? `Latest quote is ${latestDate}, ${lagDays} days behind the data cutoff` : null,
    };
  }
  const lm = monthKey(latestDate);
  const [ay, am] = asOfMonth.split("-").map(Number);
  const [ly, lmth] = lm.split("-").map(Number);
  const lagMonths = (ay - ly) * 12 + (am - lmth);
  const threshold = def.frequency === "quarterly" ? 4 : 3;
  const stale = lagMonths >= threshold;
  return {
    stale,
    lagMonths,
    lagDays: null,
    staleReason: stale ? `最新数据止于 ${lm}，较官方数据月 ${asOfMonth} 滞后 ${lagMonths} 个月` : null,
    staleReasonEn: stale ? `Latest data is ${lm}, ${lagMonths} months behind the official data month ${asOfMonth}` : null,
  };
}

/**
 * 把序列富化为前端可直接消费的指标对象。
 * @param {Record<string, Array<[string, number]>>} series
 * @param {{regime: any, asOfMonth: string, asOfDate: string}} ctx
 */
export function enrichIndicators(series, ctx) {
  const { regime, asOfMonth, asOfDate } = ctx;
  const indicators = [];

  for (const def of INDICATORS) {
    const start = sliceStart(def);
    const precision = precisionOf(def.id);
    const history = (series[def.id] ?? [])
      .filter(([date, value]) => date >= start && Number.isFinite(value))
      .map(([date, value]) => [date, round(value, precision)]);
    if (!history.length) {
      throw new Error(`指标 ${def.id} 无可用历史数据`);
    }
    const [latestDate, latest] = history[history.length - 1];
    const prev = history.length > 1 ? history[history.length - 2][1] : null;
    const prevDate = history.length > 1 ? history[history.length - 2][0] : null;
    const delta = prev === null ? null : round(latest - prev, 4);
    const deltaPct = prev !== null && Math.abs(prev) > 1e-9 ? round((latest / prev - 1) * 100, 2) : null;
    const yearAgo = valueOneYearAgo(history, def);
    // 比率/得分类序列（%、pp、点、分）的“同比百分比”没有经济含义，只保留水平差 yoyDelta。
    const levelLike = !["%", "pp", "点", "分", "σ"].includes(def.unit);
    const yoyPct = levelLike && yearAgo !== null && yearAgo > 0 ? round((latest / yearAgo - 1) * 100, 2) : null;
    const yoyDelta = yearAgo === null ? null : round(latest - yearAgo, 4);

    const window = def.frequency === "daily" ? 1250 : def.frequency === "quarterly" ? 20 : 60;
    const minSamples = def.frequency === "daily" ? 250 : def.frequency === "quarterly" ? 12 : 24;
    const sample = history.slice(-window).map(([, v]) => v);
    const m = sample.length >= minSamples ? mean(sample) : null;
    const sd = sample.length >= minSamples ? std(sample) : null;
    let zscore = sd && sd > 0 ? round((latest - m) / sd, 2) : null;
    let percentile = sample.length >= minSamples ? round(percentileRank(latest, sample), 1) : null;

    // 合成因子得分卡上的 Z / 分位直接采用周期模型的因子 Z（与周期页同口径），
    // 而不是对得分序列再做一次 Z——否则同一因子在两页会出现两个不同的“Z”。
    const factorField = FACTOR_Z_FIELD[def.id];
    if (factorField && regime?.history?.length) {
      const zHist = regime.history.map((h) => h[factorField]).filter(Number.isFinite);
      const curZ = regime.current?.[factorField];
      if (Number.isFinite(curZ) && zHist.length >= 6) {
        zscore = round(curZ, 2);
        percentile = round(percentileRank(curZ, zHist), 1);
      }
    }

    const sparkN = def.frequency === "daily" ? 30 : def.frequency === "quarterly" ? 12 : 24;
    const spark = history.slice(-sparkN).map(([d, v]) => [d, v]);

    const stale = staleInfo(def, latestDate, asOfMonth, asOfDate);
    const en = INDICATOR_EN[def.id] ?? {};

    indicators.push({
      ...def,
      nameEn: en.name ?? def.name,
      shortNameEn: en.shortName ?? def.shortName,
      descriptionEn: en.description ?? def.description,
      methodologyEn: en.methodology ?? def.methodology,
      source: {
        ...def.source,
        nameEn: SOURCE_EN[def.source.name] ?? def.source.name,
        viaEn: VIA_EN[def.source.via] ?? def.source.via,
      },
      latestDate,
      latest,
      prev,
      prevDate,
      delta,
      deltaPct,
      yoyPct,
      yoyDelta,
      yearAgo,
      zscore,
      percentile,
      spark,
      history,
      ...stale,
    });
  }

  // 校验所有合成指标的输入都存在于注册表
  for (const ind of indicators) {
    for (const input of ind.inputs ?? []) {
      if (!INDICATOR_MAP[input]) throw new Error(`指标 ${ind.id} 的输入 ${input} 未注册`);
    }
  }

  return { indicators, regime };
}
