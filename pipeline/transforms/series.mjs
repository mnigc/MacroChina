import { normalizeSeries, toNumber } from "../lib/http.mjs";
import { addMonths, monthKey, toMonthDate } from "../lib/dates.mjs";
import { mean, round } from "../lib/stats.mjs";
import { pickAnchor } from "../anchors.mjs";

/** 把记录数组转成按 REPORT_DATE 排序的 [[YYYY-MM-01, value], ...] */
function monthlyFromRows(rows, pick) {
  const points = [];
  for (const row of rows ?? []) {
    const date = toMonthDate(row.REPORT_DATE);
    if (!date) continue;
    points.push([date, pick(row)]);
  }
  return normalizeSeries(points);
}

/** 取某日期所在月份在序列中的值（序列需按日期升序、日期为 YYYY-MM-01）。 */
function monthLookup(series) {
  const map = new Map();
  for (const [date, value] of series) map.set(monthKey(date), value);
  return (key) => (map.has(key) ? map.get(key) : null);
}

/** 按月份分组取最后一条（用于日频→月频）。 */
function monthEnd(series) {
  const map = new Map();
  for (const [date, value] of series) map.set(monthKey(date), value);
  return map;
}

/** 日频序列按自然月求均值，返回 Map<YYYY-MM, number>。 */
export function monthAverageMap(series) {
  const buckets = new Map();
  for (const [date, value] of series) {
    const k = monthKey(date);
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(value);
  }
  const out = new Map();
  for (const [k, arr] of buckets) out.set(k, mean(arr));
  return out;
}

/** 截至某月（含）的最后一个季末月（YYYY-MM）。 */
export function quarterEndMonthOf(mk) {
  const [y, m] = mk.split("-").map(Number);
  const qm = m >= 12 ? 12 : m >= 9 ? 9 : m >= 6 ? 6 : m >= 3 ? 3 : 0;
  return qm === 0 ? `${y - 1}-12` : `${y}-${String(qm).padStart(2, "0")}`;
}

/**
 * 某月末时点“已公布”的最新季度（YYYY-MM 季末月）。
 * 季度 GDP 在季末次月中旬发布，因此月末 t 只能看到季末月 <= t-1 的季度，
 * 用于避免把尚未发布的当季 GDP 提前用于当月评分（无前视）。
 */
export function publishedQuarterMonth(mk) {
  return quarterEndMonthOf(monthKey(addMonths(mk, -1)));
}

/** 解 3×3 线性方程组（高斯消元）；奇异时返回 null。 */
function solve3(A, b) {
  const m = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < 3; col++) {
    let pivot = col;
    for (let r = col + 1; r < 3; r++) if (Math.abs(m[r][col]) > Math.abs(m[pivot][col])) pivot = r;
    if (Math.abs(m[pivot][col]) < 1e-12) return null;
    [m[col], m[pivot]] = [m[pivot], m[col]];
    const div = m[col][col];
    for (let c = col; c < 4; c++) m[col][c] /= div;
    for (let r = 0; r < 3; r++) {
      if (r === col) continue;
      const f = m[r][col];
      for (let c = col; c < 4; c++) m[r][c] -= f * m[col][c];
    }
  }
  return [m[0][3], m[1][3], m[2][3]];
}

/** 合成 Z 加权：可用权重占总权重比例低于 minCoverage 时返回 null，不强行重归一化。 */
export function combineWeightedZ(parts, minCoverage = 0.6) {
  let sum = 0;
  let wsum = 0;
  let totalW = 0;
  for (const [z, w] of parts) {
    totalW += w;
    if (z !== null && z !== undefined && Number.isFinite(z)) {
      sum += z * w;
      wsum += w;
    }
  }
  return totalW > 0 && wsum > 0 && wsum / totalW >= minCoverage - 1e-9 ? sum / wsum : null;
}

/**
 * 构建全部基础/派生指标序列（不含五因子得分）。
 * @param {{macro: Record<string, any[]>, market: any, social: any[], housePrices: any[], pbcAnchor: any}} raw
 * @returns {{series: Record<string, Array<[string, number]>>, internals: Record<string, any>}}
 */
export function buildSeries(raw) {
  const { macro, market, social, housePrices, pbcAnchor } = raw;
  /** @type {Record<string, Array<[string, number]>>} */
  const s = {};
  const internals = {};

  // ── GDP 与名义增长 / 平减指数 / TTM ────────────────────────────────
  const gdpRows = macro.RPT_ECONOMY_GDP ?? [];
  s.gdp_yoy = monthlyFromRows(gdpRows, (r) => toNumber(r.SUM_SAME));
  const gdpCum = new Map();
  for (const row of gdpRows) {
    const d = toMonthDate(row.REPORT_DATE);
    const v = toNumber(row.DOMESTICL_PRODUCT_BASE);
    if (d && v !== null) gdpCum.set(d, v);
  }
  const gdpCumSorted = [...gdpCum.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const nominalYoY = [];
  for (const [date, cum] of gdpCumSorted) {
    const priorDate = `${addMonths(monthKey(date), -12)}-01`;
    const prior = gdpCum.get(priorDate);
    if (prior && prior > 0) nominalYoY.push([date, round((cum / prior - 1) * 100, 2)]);
  }
  s.gdp_nominal_yoy = nominalYoY;

  // 单季现价 GDP = 本期累计 − 上季累计（同一年内）；Q1 直接取累计。
  const singleQuarter = [];
  for (const [date, cum] of gdpCumSorted) {
    const m = Number(date.slice(5, 7));
    let single = cum;
    if (m !== 3) {
      const prevMonth = String(m - 3).padStart(2, "0");
      const prevCum = gdpCum.get(`${date.slice(0, 4)}-${prevMonth}-01`);
      if (prevCum !== undefined) single = cum - prevCum;
    }
    singleQuarter.push([date, single]);
  }
  const gdpTtm = [];
  for (let i = 3; i < singleQuarter.length; i++) {
    const ttm = singleQuarter[i][1] + singleQuarter[i - 1][1] + singleQuarter[i - 2][1] + singleQuarter[i - 3][1];
    gdpTtm.push([singleQuarter[i][0], ttm]);
  }
  internals.gdpTtm = gdpTtm;

  // GDP 平减指数代理 = 名义同比 − 实际同比
  const realMap = monthLookup(s.gdp_yoy);
  s.gdp_deflator = normalizeSeries(
    nominalYoY.map(([date, nom]) => {
      const real = realMap(monthKey(date));
      return [date, real === null ? null : round(nom - real, 2)];
    }),
  );

  // ── 价格 ──────────────────────────────────────────────────────────
  s.cpi_yoy = monthlyFromRows(macro.RPT_ECONOMY_CPI, (r) => toNumber(r.NATIONAL_SAME));
  internals.cpiMom = monthLookup(monthlyFromRows(macro.RPT_ECONOMY_CPI, (r) => toNumber(r.NATIONAL_SEQUENTIAL)));
  s.ppi_yoy = monthlyFromRows(macro.RPT_ECONOMY_PPI, (r) => toNumber(r.BASE_SAME));

  // ── 景气 ──────────────────────────────────────────────────────────
  s.pmi_mfg = monthlyFromRows(macro.RPT_ECONOMY_PMI, (r) => toNumber(r.MAKE_INDEX));
  s.pmi_nonmfg = monthlyFromRows(macro.RPT_ECONOMY_PMI, (r) => toNumber(r.NMAKE_INDEX));
  s.consumer_confidence = monthlyFromRows(macro.RPT_ECONOMY_FAITH_INDEX, (r) => toNumber(r.CONSUMERS_FAITH_INDEX));

  // ── 货币与信贷 ────────────────────────────────────────────────────
  s.m2_yoy = monthlyFromRows(macro.RPT_ECONOMY_CURRENCY_SUPPLY, (r) => toNumber(r.BASIC_CURRENCY_SAME));
  s.m1_yoy = monthlyFromRows(macro.RPT_ECONOMY_CURRENCY_SUPPLY, (r) => toNumber(r.CURRENCY_SAME));
  internals.m2Balance = monthlyFromRows(macro.RPT_ECONOMY_CURRENCY_SUPPLY, (r) => toNumber(r.BASIC_CURRENCY));
  s.rmb_loan_new = monthlyFromRows(macro.RPT_ECONOMY_RMB_LOAN, (r) => toNumber(r.RMB_LOAN));

  const m1Map = monthLookup(s.m1_yoy);
  const m2Map = monthLookup(s.m2_yoy);
  s.m1_m2_scissors = normalizeSeries(
    s.m1_yoy.map(([date, m1]) => {
      const m2 = m2Map(monthKey(date));
      return [date, m2 === null ? null : round(m1 - m2, 2)];
    }),
  );

  // ── 生产与需求 ────────────────────────────────────────────────────
  s.indus_va_yoy = monthlyFromRows(macro.RPT_ECONOMY_INDUS_GROW, (r) => toNumber(r.BASE_SAME));
  s.retail_yoy = monthlyFromRows(macro.RPT_ECONOMY_TOTAL_RETAIL, (r) => toNumber(r.RETAIL_TOTAL_SAME));

  // 固投：用累计值计算同比，避免单月同比的高波动
  const faiRows = macro.RPT_ECONOMY_ASSET_INVEST ?? [];
  const faiCum = new Map();
  for (const row of faiRows) {
    const d = toMonthDate(row.REPORT_DATE);
    const v = toNumber(row.BASE_ACCUMULATE);
    if (d && v !== null && v > 0) faiCum.set(d, v);
  }
  const faiYoy = [];
  for (const [date, cum] of [...faiCum.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const prior = faiCum.get(`${addMonths(monthKey(date), -12)}-01`);
    if (prior && prior > 0) faiYoy.push([date, round((cum / prior - 1) * 100, 2)]);
  }
  s.fai_yoy = normalizeSeries(faiYoy);

  // ── 外贸 ──────────────────────────────────────────────────────────
  s.exports_yoy = monthlyFromRows(macro.RPT_ECONOMY_CUSTOMS, (r) => toNumber(r.EXIT_BASE_SAME));
  s.imports_yoy = monthlyFromRows(macro.RPT_ECONOMY_CUSTOMS, (r) => toNumber(r.IMPORT_BASE_SAME));
  s.trade_balance = monthlyFromRows(macro.RPT_ECONOMY_CUSTOMS, (r) => {
    const ex = toNumber(r.EXIT_BASE);
    const im = toNumber(r.IMPORT_BASE);
    if (ex === null || im === null) return null;
    // 原始单位：千美元；1 亿美元 = 100,000 千美元
    return round((ex - im) / 1e5, 2);
  });
  internals.exportsUsd = monthlyFromRows(macro.RPT_ECONOMY_CUSTOMS, (r) => {
    const ex = toNumber(r.EXIT_BASE);
    return ex === null ? null : round(ex / 1e5, 2);
  });

  // ── 外部缓冲 ──────────────────────────────────────────────────────
  s.fx_reserves = monthlyFromRows(macro.RPT_ECONOMY_GOLD_CURRENCY, (r) => toNumber(r.FOREX));
  s.gold_reserves = monthlyFromRows(macro.RPT_ECONOMY_GOLD_CURRENCY, (r) => toNumber(r.GOLD_RESERVES));

  // ── 财政 ──────────────────────────────────────────────────────────
  s.fiscal_revenue_yoy = monthlyFromRows(macro.RPT_ECONOMY_INCOME, (r) => toNumber(r.ACCUMULATE_SAME));
  s.fiscal_exp_yoy = normalizeSeries(raw.mof?.expenditureYoy ?? []);
  s.land_revenue_yoy = normalizeSeries(raw.mof?.landRevenueYoy ?? []);

  // ── 短端资金价格与中长期贷款分项 ─────────────────────────────────────
  s.shibor_1w = normalizeSeries(raw.shibor?.shibor_1w ?? []);
  s.shibor_3m = normalizeSeries(raw.shibor?.shibor_3m ?? []);
  s.household_mlt_loan = normalizeSeries(raw.pbcMlt?.household ?? []);
  s.corp_mlt_loan = normalizeSeries(raw.pbcMlt?.corp ?? []);

  // ── 社融：增量、TTM、存量同比、信用脉冲、社融—M2（连续序列，无单点跳接） ─────
  // 历史月度增量来自商务部转载（精确到亿元，更新滞后数月）；末段用人民银行近 16 期报告
  // 累计增量逐月差分得到的单月增量无缝续接（四舍五入精度 ±0.01 万亿元），只逐月顺延不跨缺口。
  const sfRows = [...(social ?? [])]
    .map((r) => ({ date: toMonthDate(r.date), value: toNumber(r.tiosfs) }))
    .filter((r) => r.date && r.value !== null)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  const mofcomFlowByMonth = new Map(sfRows.map((r) => [monthKey(r.date), r.value]));
  const mofcomLastMk = sfRows.length ? monthKey(sfRows[sfRows.length - 1].date) : null;

  const pbcFlowByMonth = new Map(
    (raw.pbcMonthly ?? []).map(([d, v]) => [monthKey(d), toNumber(v)]).filter(([, v]) => v !== null && v > 0),
  );
  const pbcYoyByMonth = new Map(
    (raw.pbcStockYoy ?? []).map(([d, v]) => [monthKey(d), toNumber(v)]).filter(([, v]) => v !== null),
  );

  const mergedFlow = new Map(mofcomFlowByMonth);
  const extendedMonths = [];
  if (mofcomLastMk) {
    let cur = addMonths(mofcomLastMk, 1);
    while (pbcFlowByMonth.has(cur)) {
      mergedFlow.set(cur, pbcFlowByMonth.get(cur));
      extendedMonths.push(cur);
      cur = addMonths(cur, 1);
    }
  } else {
    for (const [mk, v] of pbcFlowByMonth.entries()) mergedFlow.set(mk, v);
  }
  const overlapDiffs = [];
  for (const [mk, v] of pbcFlowByMonth.entries()) {
    if (mofcomFlowByMonth.has(mk)) overlapDiffs.push(Math.abs(mofcomFlowByMonth.get(mk) - v));
  }
  internals.sfSplice = {
    mofcomLastMonth: mofcomLastMk,
    extendedMonths,
    pbcLatestMonth: pbcFlowByMonth.size ? [...pbcFlowByMonth.keys()].sort().at(-1) : null,
    crossCheckOverlapCount: overlapDiffs.length,
    crossCheckMaxDiffYi: overlapDiffs.length ? Math.round(Math.max(...overlapDiffs)) : null,
  };

  const flowMonthsSorted = [...mergedFlow.keys()].sort();
  s.sf_increment = normalizeSeries(flowMonthsSorted.map((mk) => [`${mk}-01`, round(mergedFlow.get(mk), 2)]));

  // 社融 TTM：严格按日历月取最近 12 个月求和，任一月缺失则不产出该月 TTM（绝不在断口上滚动相加）
  const sfTtm = [];
  for (const mk of flowMonthsSorted) {
    const windowMonths = Array.from({ length: 12 }, (_, k) => addMonths(mk, -(11 - k)));
    if (!windowMonths.every((w) => mergedFlow.has(w))) continue;
    const sum = windowMonths.reduce((a, w) => a + mergedFlow.get(w), 0);
    sfTtm.push([`${mk}-01`, sum]);
  }
  internals.sfTtm = sfTtm;
  const sfTtmMap = new Map(sfTtm.map(([d, v]) => [monthKey(d), v]));

  // 社融存量余额：历史段以官方锚点 + 月度增量回溯校准；锚点之后按连续月度增量顺延余额，
  // 存量同比在延长段优先采用人民银行报告官方同比，缺失时回退到余额同比。
  const anchor = mofcomLastMk ? pickAnchor(mofcomLastMk) : null;
  const stockByMonth = new Map();
  const anchorIdx = anchor ? sfRows.findIndex((r) => r.date === anchor.date) : -1;
  if (anchor && anchorIdx >= 0) {
    stockByMonth.set(anchor.date, anchor.stock * 10_000);
    for (let i = anchorIdx - 1; i >= 0; i--) {
      stockByMonth.set(sfRows[i].date, stockByMonth.get(sfRows[i + 1].date) - sfRows[i + 1].value);
    }
    for (let i = anchorIdx + 1; i < sfRows.length; i++) {
      stockByMonth.set(sfRows[i].date, stockByMonth.get(sfRows[i - 1].date) + sfRows[i].value);
    }
    // 从锚点月起往后顺延所有已拼接的连续月份
    let cur = addMonths(monthKey(anchor.date), 1);
    while (mergedFlow.has(cur) && cur <= (mofcomLastMk ?? cur)) {
      stockByMonth.set(`${cur}-01`, stockByMonth.get(`${addMonths(cur, -1)}-01`) + mergedFlow.get(cur));
      cur = addMonths(cur, 1);
    }
    for (const mk of extendedMonths) {
      stockByMonth.set(`${mk}-01`, stockByMonth.get(`${addMonths(mk, -1)}-01`) + mergedFlow.get(mk));
    }
  }
  internals.sfStock = [...stockByMonth.entries()].map(([d, v]) => [d, round(v, 2)]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  internals.sfAnchor = anchor;

  const sfStockYoy = [];
  for (const mk of flowMonthsSorted) {
    if (stockByMonth.has(`${mk}-01`) && (!mofcomLastMk || mk <= mofcomLastMk)) {
      const stock = stockByMonth.get(`${mk}-01`);
      const prior = stockByMonth.get(`${addMonths(mk, -12)}-01`);
      if (prior && prior > 0) sfStockYoy.push([`${mk}-01`, round((stock / prior - 1) * 100, 2)]);
    } else if (pbcYoyByMonth.has(mk)) {
      sfStockYoy.push([`${mk}-01`, round(pbcYoyByMonth.get(mk), 2)]);
    }
  }
  s.sf_stock_yoy = normalizeSeries(sfStockYoy);
  s.sf_m2_scissors = normalizeSeries(
    s.sf_stock_yoy.map(([date, sf]) => {
      const m2 = m2Map(monthKey(date));
      return [date, m2 === null ? null : round(sf - m2, 2)];
    }),
  );

  // 信用脉冲：社融 TTM / 名义 GDP TTM 的同比变化；GDP TTM 使用月末已公布的最新季度（季末月 ≤ 当月−1），无前视
  const gdpTtmSorted = [...gdpTtm].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const gdpTtmAsOf = (month) => {
    const target = `${month}-01`;
    let val = null;
    for (const [d, v] of gdpTtmSorted) {
      if (d <= target) val = v;
      else break;
    }
    return val;
  };
  const impulse = [];
  for (const [date, ttm] of sfTtm) {
    const mk = monthKey(date);
    const prevMk = addMonths(mk, -12);
    const gNow = gdpTtmAsOf(publishedQuarterMonth(mk));
    const gPrev = gdpTtmAsOf(publishedQuarterMonth(prevMk));
    const ttmPrev = sfTtmMap.get(prevMk);
    if (gNow && gPrev && ttmPrev) {
      impulse.push([date, round((ttm / gNow - ttmPrev / gPrev) * 100, 2)]);
    }
  }

  s.credit_impulse = normalizeSeries(impulse);

  // ── 实际利率：月末 10Y 收益率 − 上月 CPI 同比（当月 CPI 次月中旬才发布，用上月值避免前视） ──
  const cpiMap = monthLookup(s.cpi_yoy);
  const y10MonthEnd = monthEnd(market?.yields?.cgb_10y ?? []);
  const realRate = [];
  for (const [mk, y10] of [...y10MonthEnd.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const cpi = cpiMap(addMonths(mk, -1));
    if (cpi !== null && Number.isFinite(y10)) realRate.push([`${mk}-01`, round(y10 - cpi, 2)]);
  }
  s.real_rate_10y = normalizeSeries(realRate);

  // ── 名义增长−财政收入缺口：名义 GDP 同比（季度前推）− 财政收入累计同比（仅展示，不入流动性因子） ────
  const nominalMap = new Map(s.gdp_nominal_yoy.map(([d, v]) => [monthKey(d), v]));
  const nominalQuarters = s.gdp_nominal_yoy.map(([d]) => monthKey(d)).sort();
  const nominalAsOf = (mk) => {
    let val = null;
    for (const q of nominalQuarters) {
      if (q <= mk) val = nominalMap.get(q);
      else break;
    }
    return val;
  };
  s.fiscal_relative_strength = normalizeSeries(
    s.fiscal_revenue_yoy.map(([date, fis]) => {
      const mk = monthKey(date);
      const nom = nominalAsOf(publishedQuarterMonth(mk));
      return [date, nom === null ? null : round(nom - fis, 2)];
    }),
  );

  // ── 外需相对动能 ──────────────────────────────────────────────────
  const impMap = monthLookup(s.imports_yoy);
  s.external_momentum = normalizeSeries(
    s.exports_yoy.map(([date, ex]) => {
      const im = impMap(monthKey(date));
      return [date, im === null ? null : round(ex - im, 2)];
    }),
  );

  // ── 特别指标：行情 ────────────────────────────────────────────────
  for (const id of ["rebar_futures", "iron_ore_futures", "copper_futures", "usdcnh"]) {
    s[id] = normalizeSeries(market?.klines?.[id] ?? []);
  }
  s.cgb_10y = normalizeSeries(market?.yields?.cgb_10y ?? []);
  s.term_spread = normalizeSeries(market?.yields?.term_spread ?? []);

  // ── 特别指标：70 城房价扩散与同比均值 ────────────────────────────
  const byMonth = new Map();
  for (const row of housePrices ?? []) {
    const d = toMonthDate(row.REPORT_DATE);
    if (!d) continue;
    if (!byMonth.has(d)) byMonth.set(d, []);
    byMonth.get(d).push(row);
  }
  const diffusion = [];
  const yoyAvg = [];
  for (const [date, rows] of [...byMonth.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const momRows = rows.filter((r) => toNumber(r.FIRST_COMHOUSE_SEQUENTIAL) !== null);
    const up = momRows.filter((r) => toNumber(r.FIRST_COMHOUSE_SEQUENTIAL) > 100).length;
    if (momRows.length) diffusion.push([date, round((up / momRows.length) * 100, 2)]);
    const yoyRows = rows.filter((r) => toNumber(r.FIRST_COMHOUSE_SAME) !== null);
    if (yoyRows.length) {
      yoyAvg.push([date, round(mean(yoyRows.map((r) => toNumber(r.FIRST_COMHOUSE_SAME) - 100)), 2)]);
    }
  }
  s.house_price_diffusion = normalizeSeries(diffusion);
  s.house_price_yoy_avg = normalizeSeries(yoyAvg);

  // ── 研究域自研指标（第二代） ─────────────────────────────────────
  // 回测资产序列为 ETF 前复权全收益代理（assetSeries）；宏观指标与 FCI/高频动量仍用沪深300官方价格指数（indexSeries.csi300）
  const assetSeries = market?.assets ?? {};
  const eqIndexSeries = market?.indexSeries?.csi300?.length ? market.indexSeries.csi300 : assetSeries.csi300 ?? [];
  s.csi300 = normalizeSeries(eqIndexSeries);

  const zArray = (values, { window = 60, minSamples = 24, clip = 2.5, invert = false } = {}) => {
    const out = [];
    const hist = [];
    for (const v of values) {
      if (v === null || v === undefined || !Number.isFinite(v)) {
        out.push(null);
        continue;
      }
      hist.push(v);
      const sample = hist.slice(-window);
      if (sample.length < minSamples) {
        out.push(null);
        continue;
      }
      const m = mean(sample);
      const sd = Math.sqrt(sample.reduce((a, b) => a + (b - m) ** 2, 0) / (sample.length - 1));
      if (!sd) {
        out.push(null);
        continue;
      }
      const z = (v - m) / sd;
      out.push(Math.max(-clip, Math.min(clip, invert ? -z : z)));
    }
    return out;
  };
  // 合成权重重归一化需设最小权重覆盖门槛（默认 60%）：缺项过多时宁可缺值，不强行重归一化凑出跳变点
  // （与顶部导出 combineWeightedZ 同一实现）
  const combineZ = combineWeightedZ;
  const pctChange = (now, prev) => (now && prev && prev > 0 ? (now / prev - 1) * 100 : null);
  const valueAt = (map, mk) => (map.has(mk) ? map.get(mk) : null);

  // 1) 中国金融条件指数（FCI）：0 为历史均值，正 = 宽松
  // 不纳入沪深300等权益价格动量：避免 FCI 信号回测权益时“用资产价格预测资产价格”的自相关；
  // 月份轴严格对齐信用脉冲可得的月份，防止因信用脉冲未发布而重归一化凑出最新月伪点。
  {
    const realMap = monthEnd(s.real_rate_10y);
    const creditMap = monthEnd(s.credit_impulse);
    const termMap = monthEnd(s.term_spread);
    const fxMap = monthEnd(s.usdcnh);
    const keys = [...creditMap.keys()].filter((k) => k >= "2018-01").sort();
    if (keys.length) {
      const zReal = zArray(keys.map((mk) => valueAt(realMap, mk)), { invert: true });
      const zCredit = zArray(keys.map((mk) => valueAt(creditMap, mk)));
      const zTerm = zArray(keys.map((mk) => valueAt(termMap, mk)));
      const zFx = zArray(keys.map((mk) => pctChange(valueAt(fxMap, mk), valueAt(fxMap, addMonths(mk, -3)))), { invert: true });
      const out = [];
      for (let i = 0; i < keys.length; i++) {
        const v = combineZ([
          [zReal[i], 0.3],
          [zCredit[i], 0.3],
          [zFx[i], 0.2],
          [zTerm[i], 0.2],
        ], 0.75);
        if (v !== null) out.push([`${keys[i]}-01`, round(v, 2)]);
      }
      if (out.length) s.fci = normalizeSeries(out);
    }
  }

  // 2) 地产链景气指数（房价同源分项合计降至 0.4，引入土地财政收入端维度 0.2）
  {
    const diffMap = monthEnd(s.house_price_diffusion);
    const yoyMap = monthEnd(s.house_price_yoy_avg);
    const landMap = monthEnd(s.land_revenue_yoy);
    const rebarMap = monthEnd(s.rebar_futures);
    const ironMap = monthEnd(s.iron_ore_futures);
    // 土地出让收入累计同比 1 月不单独发布（1—2 月合并），月份轴剔除这些 1 月，保证每期五项成分固定、权重恒定
    const keys = [...diffMap.keys()].filter((mk) => landMap.has(mk)).sort();
    if (keys.length) {
      const zDiff = zArray(keys.map((mk) => valueAt(diffMap, mk)));
      const zYoy = zArray(keys.map((mk) => valueAt(yoyMap, mk)));
      const zLand = zArray(keys.map((mk) => valueAt(landMap, mk)));
      const zRebar = zArray(keys.map((mk) => pctChange(valueAt(rebarMap, mk), valueAt(rebarMap, addMonths(mk, -12)))));
      const zIron = zArray(keys.map((mk) => pctChange(valueAt(ironMap, mk), valueAt(ironMap, addMonths(mk, -12)))));
      const out = [];
      for (let i = 0; i < keys.length; i++) {
        const v = combineZ([
          [zDiff[i], 0.2],
          [zYoy[i], 0.2],
          [zLand[i], 0.2],
          [zRebar[i], 0.2],
          [zIron[i], 0.2],
        ], 0.8);
        if (v !== null) out.push([`${keys[i]}-01`, round(v, 2)]);
      }
      if (out.length) s.property_chain = normalizeSeries(out);
    }
  }

  // 3) 政策立场偏离：10Y 收益率对增长/价格代理的滚动 OLS 残差
  {
    const y10Map = monthEnd(s.cgb_10y);
    const months = [...y10Map.keys()].filter((mk) => mk >= "2018-01").sort();
    if (months.length) {
      const pmiMap = monthEnd(s.pmi_mfg);
      const vaMap = monthEnd(s.indus_va_yoy);
      const retailMap = monthEnd(s.retail_yoy);
      const expMap = monthEnd(s.exports_yoy);
      const cpiMap = monthEnd(s.cpi_yoy);
      const ppiMap = monthEnd(s.ppi_yoy);
      const zPmi = zArray(months.map((mk) => valueAt(pmiMap, mk)));
      const zVa = zArray(months.map((mk) => valueAt(vaMap, mk)));
      const zRetail = zArray(months.map((mk) => valueAt(retailMap, mk)));
      const zExp = zArray(months.map((mk) => valueAt(expMap, mk)));
      const zCpi = zArray(months.map((mk) => valueAt(cpiMap, mk)));
      const zPpi = zArray(months.map((mk) => valueAt(ppiMap, mk)));
      const growth = months.map((_, i) =>
        combineZ([
          [zPmi[i], 0.25],
          [zVa[i], 0.25],
          [zRetail[i], 0.25],
          [zExp[i], 0.25],
        ]),
      );
      const price = months.map((_, i) =>
        combineZ([
          [zCpi[i], 0.5],
          [zPpi[i], 0.5],
        ]),
      );
      const y = months.map((mk) => valueAt(y10Map, mk));
      const out = [];
      for (let i = 0; i < months.length; i++) {
        if (y[i] === null || growth[i] === null || price[i] === null) continue;
        const rows = [];
        for (let j = Math.max(0, i - 59); j <= i; j++) {
          if (y[j] !== null && growth[j] !== null && price[j] !== null) rows.push([1, growth[j], price[j], y[j]]);
        }
        if (rows.length < 36) continue;
        const XtX = [
          [0, 0, 0],
          [0, 0, 0],
          [0, 0, 0],
        ];
        const XtY = [0, 0, 0];
        for (const [c0, c1, c2, yy] of rows) {
          const x = [c0, c1, c2];
          for (let a = 0; a < 3; a++) {
            XtY[a] += x[a] * yy;
            for (let b = 0; b < 3; b++) XtX[a][b] += x[a] * x[b];
          }
        }
        const beta = solve3(XtX, XtY);
        if (!beta) continue;
        const fitted = beta[0] + beta[1] * growth[i] + beta[2] * price[i];
        out.push([`${months[i]}-01`, round(y[i] - fitted, 3)]);
      }
      if (out.length) s.policy_gap = normalizeSeries(out);
    }
  }

  // 4) 盈利周期代理：PPI、PMI−50、实际利率（反向）
  {
    const months = [...monthEnd(s.ppi_yoy).keys()].filter((mk) => mk >= "2018-01").sort();
    if (months.length) {
      const ppiMap = monthEnd(s.ppi_yoy);
      const pmiMap = monthEnd(s.pmi_mfg);
      const realMap = monthEnd(s.real_rate_10y);
      const zPpi = zArray(months.map((mk) => valueAt(ppiMap, mk)));
      const zPmi = zArray(months.map((mk) => (valueAt(pmiMap, mk) === null ? null : valueAt(pmiMap, mk) - 50)));
      const zReal = zArray(months.map((mk) => valueAt(realMap, mk)), { invert: true });
      const out = [];
      for (let i = 0; i < months.length; i++) {
        const v = combineZ([
          [zPpi[i], 0.4],
          [zPmi[i], 0.35],
          [zReal[i], 0.25],
        ]);
        if (v !== null) out.push([`${months[i]}-01`, round(v, 2)]);
      }
      if (out.length) s.profit_cycle = normalizeSeries(out);
    }
  }

  // 5) 出口额−PPI 剪刀差 = 出口金额同比 − PPI 同比（非出口物量增速）
  {
    const expMap = monthEnd(s.exports_yoy);
    const ppiMap = monthEnd(s.ppi_yoy);
    const out = [];
    for (const [mk, ex] of [...expMap.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      const ppi = ppiMap.get(mk);
      if (ex !== null && ppi !== undefined && ppi !== null) out.push([`${mk}-01`, round(ex - ppi, 2)]);
    }
    if (out.length) s.export_volume_proxy = normalizeSeries(out);
  }

  // 6) 高频市场价格动量指数：各分项 20 日价格涨跌幅的滚动 250 日 Z 加权
  {
    const comps = [
      ["copper", market?.klines?.copper_futures, 0.3, false],
      ["rebar", market?.klines?.rebar_futures, 0.2, false],
      ["iron", market?.klines?.iron_ore_futures, 0.15, false],
      ["csi300", eqIndexSeries, 0.2, false],
      ["usdcnh", market?.klines?.usdcnh, 0.15, true],
    ];
    const zMaps = comps
      .map(([, arr, w, invert]) => {
        if (!arr || arr.length < 30) return null;
        const closes = arr.map(([, v]) => v);
        const hist = [];
        const map = new Map();
        for (let i = 20; i < arr.length; i++) {
          const prev = closes[i - 20];
          if (!prev || prev <= 0) continue;
          const ch = (closes[i] / prev - 1) * 100;
          if (!Number.isFinite(ch)) continue;
          hist.push(ch);
          const sample = hist.slice(-250);
          if (sample.length < 120) continue;
          const m = mean(sample);
          const sd = Math.sqrt(sample.reduce((a, b) => a + (b - m) ** 2, 0) / (sample.length - 1));
          if (!sd) continue;
          let z = Math.max(-2.5, Math.min(2.5, (ch - m) / sd));
          if (invert) z = -z;
          map.set(arr[i][0], z);
        }
        return { map, w };
      })
      .filter(Boolean);
    const dateSet = new Set();
    for (const item of zMaps) for (const d of item.map.keys()) dateSet.add(d);
    const out = [];
    for (const d of [...dateSet].sort()) {
      let sum = 0;
      let ws = 0;
      for (const item of zMaps) {
        if (item.map.has(d)) {
          sum += item.map.get(d) * item.w;
          ws += item.w;
        }
      }
      if (ws >= 0.6) out.push([d, round(sum / ws, 2)]);
    }
    if (out.length) s.highfreq_activity = normalizeSeries(out);
  }

  // 7) 信用脉冲 3 个月动量
  {
    const map = monthEnd(s.credit_impulse);
    const out = [];
    for (const [mk, v] of [...map.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      const prev = map.get(addMonths(mk, -3));
      if (v !== null && prev !== undefined && prev !== null) out.push([`${mk}-01`, round(v - prev, 2)]);
    }
    if (out.length) s.credit_momentum = normalizeSeries(out);
  }

  // 8) 财政支出 6 个月动量（一般公共预算支出累计同比的 6 个月变化，直接刻画支出端发力而非收入缺口）
  {
    const map = monthEnd(s.fiscal_exp_yoy);
    const out = [];
    for (const [mk, v] of [...map.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      const prev = map.get(addMonths(mk, -6));
      if (v !== null && prev !== undefined && prev !== null) out.push([`${mk}-01`, round(v - prev, 2)]);
    }
    if (out.length) s.fiscal_momentum = normalizeSeries(out);
  }

  // 9) M2 − 名义 GDP 剪刀差（名义 GDP 按发布时点前推）
  {
    const m2Map = monthEnd(s.m2_yoy);
    const nominalMapQ = new Map(s.gdp_nominal_yoy.map(([d, v]) => [monthKey(d), v]));
    const quarters = s.gdp_nominal_yoy.map(([d]) => monthKey(d)).sort();
    const nominalAsOfQ = (mk) => {
      let val = null;
      for (const q of quarters) {
        if (q <= mk) val = nominalMapQ.get(q);
        else break;
      }
      return val;
    };
    const out = [];
    for (const [mk, m2] of [...m2Map.entries()].filter(([k]) => k >= "2018-01").sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      const nom = nominalAsOfQ(publishedQuarterMonth(mk));
      if (m2 !== null && nom !== null) out.push([`${mk}-01`, round(m2 - nom, 2)]);
    }
    if (out.length) s.m2_gdp_gap = normalizeSeries(out);
  }

  internals.assetSeries = assetSeries;
  internals.pbcAnchor = pbcAnchor ?? null;
  internals.derived = {
    cpiMom: s.cpi_yoy.map(([d]) => [d, internals.cpiMom(monthKey(d))]).filter(([, v]) => v !== null),
    faiCum: faiCum.size,
  };
  return { series: s, internals };
}
