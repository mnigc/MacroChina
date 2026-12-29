/**
 * 数据产品出厂校验：结构性错误直接失败；口径/滞后类问题记为警告。
 * @param {any} dataset
 * @param {Record<string, {tier: string}>} registryMap
 */
export function validateDataset(dataset, registryMap) {
  const errors = [];
  const warnings = [];
  const checks = [];

  const addCheck = (name, ok, detail) => {
    checks.push({ name, ok, detail });
    if (!ok) errors.push(`${name}：${detail}`);
  };

  const indicators = dataset.indicators ?? [];
  addCheck(
    "指标数量与注册表一致",
    indicators.length === Object.keys(registryMap).length,
    `数据 ${indicators.length} 个 / 注册表 ${Object.keys(registryMap).length} 个`,
  );

  const ids = new Set();
  for (const ind of indicators) {
    if (ids.has(ind.id)) errors.push(`指标 id 重复：${ind.id}`);
    ids.add(ind.id);
    if (!registryMap[ind.id]) errors.push(`未注册指标：${ind.id}`);
    if (!Array.isArray(ind.history) || ind.history.length === 0) {
      errors.push(`${ind.id} 历史序列为空`);
      continue;
    }
    if (!Number.isFinite(ind.latest)) errors.push(`${ind.id} 最新值非数值`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ind.latestDate ?? "")) errors.push(`${ind.id} 最新日期格式异常`);
    let prevDate = "";
    for (const [date, value] of ind.history) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.push(`${ind.id} 日期格式异常：${date}`);
      if (!Number.isFinite(value)) errors.push(`${ind.id} 存在非数值：${date}`);
      if (date <= prevDate) errors.push(`${ind.id} 日期未严格升序：${date} <= ${prevDate}`);
      prevDate = date;
    }
    const [lastDate, lastValue] = ind.history[ind.history.length - 1];
    if (lastDate !== ind.latestDate || lastValue !== ind.latest) {
      errors.push(`${ind.id} latest 与 history 末项不一致`);
    }
    if (ind.stale) warnings.push(`${ind.id}（${ind.name}）：${ind.staleReason}`);
  }

  addCheck(
    "指标均绑定研究域",
    indicators.every((ind) => typeof ind.domain === "string" && ind.domain.length > 0),
    "按研究域覆盖替代历史三层 tier 非空校验",
  );

  const regime = dataset.regime;
  addCheck("周期评分历史充足", (regime?.history?.length ?? 0) >= 24, `${regime?.history?.length ?? 0} 个月`);
  addCheck(
    "评分最新月与数据月一致",
    regime?.current?.month === dataset.meta?.asOfMonth,
    `${regime?.current?.month} vs ${dataset.meta?.asOfMonth}`,
  );
  const cur = regime?.current;
  addCheck(
    "当前五因子与综合得分在 0—100",
    cur && ["growthScore", "priceScore", "creditScore", "externalScore", "liquidityScore", "compositeScore"].every(
      (k) => Number.isFinite(cur[k]) && cur[k] >= 0 && cur[k] <= 100,
    ),
    "范围校验",
  );

  if (dataset.meta?.pbcAnchor) {
    const a = dataset.meta.pbcAnchor;
    addCheck("人民银行社融存量锚点合理", a.sfStock > 100 && a.sfStockYoy > -10 && a.sfStockYoy < 30, `${a.date} ${a.sfStock} 万亿 / ${a.sfStockYoy}%`);
  } else {
    warnings.push("缺少人民银行最新报告锚点，首页社融存量同比将回退到推算序列");
  }

  // 社融拼接对账：央行差分单月增量与商务部重叠月份偏差应处于四舍五入精度内
  const splice = dataset.meta?.sfSplice;
  if (splice && splice.crossCheckOverlapCount > 0 && (splice.crossCheckMaxDiffYi ?? 0) > 150) {
    warnings.push(`商务部与央行差分社融增量重叠月最大偏差 ${splice.crossCheckMaxDiffYi} 亿元，超出四舍五入容忍范围，请核对口径`);
  }

  // 数据新鲜度：官方月度指标（非 stale）不应落后数据月 3 个月以上
  for (const ind of indicators) {
    if (ind.frequency === "daily" || ind.stale) continue;
    if ((ind.lagMonths ?? 0) >= 3) warnings.push(`${ind.id} 最新数据滞后 ${ind.lagMonths} 个月`);
  }

  // 量级合理区间：极端读数记为警告（不阻断同步），提示人工复核
  const BOUNDS = {
    gdp_yoy: [-10, 20],
    indus_va_yoy: [-30, 40],
    retail_yoy: [-40, 40],
    fai_yoy: [-40, 40],
    exports_yoy: [-60, 120],
    imports_yoy: [-60, 120],
    cpi_yoy: [-10, 30],
    ppi_yoy: [-15, 25],
    pmi_mfg: [30, 70],
    pmi_nonmfg: [30, 70],
    m1_yoy: [-15, 50],
    m2_yoy: [0, 40],
    rmb_loan_new: [-30000, 100000],
    trade_balance: [-2000, 5000],
    fx_reserves: [10000, 60000],
    gold_reserves: [500, 10000],
    fiscal_revenue_yoy: [-30, 40],
    consumer_confidence: [50, 140],
    house_price_diffusion: [0, 100],
    house_price_yoy_avg: [-30, 30],
    cgb_10y: [0.5, 6],
    usdcnh: [5, 10],
    real_rate_10y: [-10, 10],
    csi300: [500, 20000],
    fci: [-6, 6],
    property_chain: [-6, 6],
    policy_gap: [-3, 3],
    profit_cycle: [-6, 6],
    highfreq_activity: [-6, 6],
    m2_gdp_gap: [-30, 40],
    fiscal_exp_yoy: [-30, 40],
    land_revenue_yoy: [-80, 150],
    shibor_1w: [0, 15],
    shibor_3m: [0, 15],
    household_mlt_loan: [-20000, 35000],
    corp_mlt_loan: [-20000, 50000],
  };
  const byId = new Map(indicators.map((i) => [i.id, i]));
  for (const [id, [lo, hi]] of Object.entries(BOUNDS)) {
    const ind = byId.get(id);
    if (!ind || !Number.isFinite(ind.latest)) continue;
    if (ind.latest < lo || ind.latest > hi) {
      warnings.push(`${id}（${ind.name}）最新值 ${ind.latest} 超出常规区间 [${lo}, ${hi}]，请核对数据源`);
    }
  }

  // 跳变检查：最新一期变化超过过去 60 期变化标准差的 5 倍（流量类指标季节性跳变属正常，跳过）
  const FLOW_LIKE = new Set(["rmb_loan_new", "sf_increment", "trade_balance", "credit_impulse", "external_momentum", "fiscal_relative_strength", "household_mlt_loan", "corp_mlt_loan"]);
  for (const ind of indicators) {
    if (FLOW_LIKE.has(ind.id) || ind.frequency !== "monthly" || (ind.history?.length ?? 0) < 36) continue;
    const vals = ind.history.slice(-61).map(([, v]) => v);
    const diffs = vals.slice(1).map((v, i) => v - vals[i]);
    const latestDiff = diffs[diffs.length - 1];
    const histDiffs = diffs.slice(0, -1);
    const meanD = histDiffs.reduce((a, b) => a + b, 0) / histDiffs.length;
    const sdD = Math.sqrt(histDiffs.reduce((a, b) => a + (b - meanD) ** 2, 0) / Math.max(1, histDiffs.length - 1));
    if (sdD > 0 && Math.abs(latestDiff - meanD) > 5 * sdD) {
      warnings.push(`${ind.id}（${ind.name}）最新一期变化 ${latestDiff.toFixed(2)} 超过近 60 期变化标准差的 5 倍，请核对`);
    }
  }

  // 跨序列一致性：M1-M2 剪刀差应等于 M1 同比 − M2 同比
  const m1 = byId.get("m1_yoy");
  const m2 = byId.get("m2_yoy");
  const sc = byId.get("m1_m2_scissors");
  if (m1 && m2 && sc && Number.isFinite(m1.latest) && Number.isFinite(m2.latest) && Number.isFinite(sc.latest)) {
    const diff = Math.abs(m1.latest - m2.latest - sc.latest);
    if (diff > 0.2) {
      warnings.push(`m1_m2_scissors 与 M1−M2 不一致（差 ${diff.toFixed(2)}pp）`);
    }
  }

  return { errors, warnings, checks };
}
