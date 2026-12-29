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

  // ── 社融：增量、TTM、存量同比推算、信用脉冲、社融—M2 ─────────────
  const sfRows = [...(social ?? [])]
    .map((r) => ({ date: toMonthDate(r.date), value: toNumber(r.tiosfs) }))
    .filter((r) => r.date && r.value !== null)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  s.sf_increment = normalizeSeries(sfRows.map((r) => [r.date, round(r.value, 2)]));

  const sfTtm = [];
  for (let i = 11; i < sfRows.length; i++) {
    let sum = 0;
    for (let j = i - 11; j <= i; j++) sum += sfRows[j].value;
    sfTtm.push([sfRows[i].date, sum]);
  }
  internals.sfTtm = sfTtm;

  const sfTtmMap = new Map(sfTtm.map(([d, v]) => [monthKey(d), v]));

  // 社融存量余额：以官方存量锚点校准，按月度增量回溯/外推（单位：亿元）。
  // 存量_t = 存量_{t-1} + 增量_t；锚点来自 anchors.mjs（人民银行报告）。
  const anchor = sfRows.length ? pickAnchor(monthKey(sfRows[sfRows.length - 1].date)) : null;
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
  }
  internals.sfStock = [...stockByMonth.entries()].map(([d, v]) => [d, round(v, 2)]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  internals.sfAnchor = anchor;

  const sfStockYoy = [];
  for (const [date, stock] of [...stockByMonth.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const prior = stockByMonth.get(`${addMonths(monthKey(date), -12)}-01`);
    if (prior && prior > 0) sfStockYoy.push([date, round((stock / prior - 1) * 100, 2)]);
  }
  s.sf_stock_yoy = normalizeSeries(sfStockYoy);
  const sfStockMap = monthLookup(s.sf_stock_yoy);
  s.sf_m2_scissors = normalizeSeries(
    s.sf_stock_yoy.map(([date, sf]) => {
      const m2 = m2Map(monthKey(date));
      return [date, m2 === null ? null : round(sf - m2, 2)];
    }),
  );

  // 信用脉冲：社融 TTM / 名义 GDP TTM 的同比变化；GDP TTM 使用当月已公布的最新季度，无前视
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

  // 官方锚点补点：月度增量源（商务部）滞后时，用人民银行报告的最新社融存量同比 / 累计增量，
  // 把社融存量同比、社融-M2 剪刀差与信用脉冲补到最新官方月份（只补锚点月，不伪造中间月份）。
  const anchorMk = pbcAnchor?.date ? monthKey(pbcAnchor.date) : null;
  if (anchorMk && Number.isFinite(pbcAnchor.sfStockYoy) && !sfStockMap(anchorMk)) {
    s.sf_stock_yoy = normalizeSeries([...s.sf_stock_yoy, [pbcAnchor.date, round(pbcAnchor.sfStockYoy, 2)]]);
    const m2Anchor = m2Map(anchorMk);
    if (m2Anchor !== null) {
      s.sf_m2_scissors = normalizeSeries([
        ...s.sf_m2_scissors,
        [pbcAnchor.date, round(pbcAnchor.sfStockYoy - m2Anchor, 2)],
      ]);
    }
  }
  if (anchorMk && Number.isFinite(pbcAnchor.sfIncrementYtd) && sfRows.length >= 24) {
    const ytdMonths = pbcAnchor.ytdMonths ?? Number(anchorMk.slice(5, 7));
    const tailNeeded = 12 - ytdMonths;
    const yearStart = `${anchorMk.slice(0, 4)}-01`;
    const priorRows = sfRows.filter((r) => r.date < `${yearStart}-01`);
    const tail = tailNeeded > 0 ? priorRows.slice(-tailNeeded) : [];
    const prevMk = addMonths(anchorMk, -12);
    const prevWindow = sfRows.filter(
      (r) => r.date >= `${addMonths(prevMk, -11)}-01` && r.date <= `${prevMk}-01`,
    );
    const gNow = gdpTtmAsOf(publishedQuarterMonth(anchorMk));
    const gPrev = gdpTtmAsOf(publishedQuarterMonth(prevMk));
    const lastImpulseDate = s.credit_impulse.length ? s.credit_impulse[s.credit_impulse.length - 1][0] : null;
    if (
      tail.length === tailNeeded &&
      prevWindow.length === 12 &&
      gNow &&
      gPrev &&
      (!lastImpulseDate || pbcAnchor.date > lastImpulseDate)
    ) {
      const ttmAnchor = pbcAnchor.sfIncrementYtd * 10_000 + tail.reduce((a, r) => a + r.value, 0);
      const ttmPrev = prevWindow.reduce((a, r) => a + r.value, 0);
      const impulseAnchor = round((ttmAnchor / gNow - ttmPrev / gPrev) * 100, 2);
      s.credit_impulse = normalizeSeries([...s.credit_impulse, [pbcAnchor.date, impulseAnchor]]);
      internals.creditImpulseAnchor = { date: pbcAnchor.date, value: impulseAnchor };
    }
  }

  // ── 实际利率：月末 10Y 收益率 − 上月 CPI 同比（当月 CPI 次月中旬才发布，用上月值避免前视） ──
  const cpiMap = monthLookup(s.cpi_yoy);
  const y10MonthEnd = monthEnd(market?.yields?.cgb_10y ?? []);
  const realRate = [];
  for (const [mk, y10] of [...y10MonthEnd.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const cpi = cpiMap(addMonths(mk, -1));
    if (cpi !== null && Number.isFinite(y10)) realRate.push([`${mk}-01`, round(y10 - cpi, 2)]);
  }
  s.real_rate_10y = normalizeSeries(realRate);

  // ── 财政相对力度：名义 GDP 同比（季度前推）− 财政收入累计同比 ────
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

  internals.pbcAnchor = pbcAnchor ?? null;
  internals.derived = {
    cpiMom: s.cpi_yoy.map(([d]) => [d, internals.cpiMom(monthKey(d))]).filter(([, v]) => v !== null),
    faiCum: faiCum.size,
  };
  return { series: s, internals };
}
