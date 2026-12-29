/**
 * 资产映射与回测引擎（v1.1）。
 *
 * 设计原则：
 * 1. 时点正确：信号只使用信号月月末已发布的数据；宏观月频信号滞后 1 个月，日频市场信号月末收盘确认；
 *    入场为信号月末后的下一交易日收盘，出场为持有期到期月末收盘（月中未结束月份不作为出场月）。
 * 2. 非重叠贪心多相位抽样：每个起始相位 o∈[0, h−1] 贪心选取持有窗口互不重叠（月份序号差 ≥ h）的样本；
 *    主指标取自无条件基线样本数为中位数的代表相位，跨相位范围与方向一致占比一并输出。
 * 3. 非状态补集检验：Welch t 与均值差比较“本状态”与“非本状态补集”（同一样本集内互斥、各自非重叠的两组），
 *    direction 与均值差 / t 同号；无条件基线（全部非重叠样本）单独给出作参照，不混入补集对照组。
 * 4. 全收益与方向一致：权益类使用 ETF 前复权价（含分红再投资）；离岸人民币按升值计收益（人民币升值为正收益）。
 * 5. 可证伪代码化：falsifier 规则由 evaluateFalsifier 直接计算（已结算台账命中率 + 方向调整超额），文案与代码一致。
 */
import { addMonths, monthKey } from "../lib/dates.mjs";
import { mean, round, std } from "../lib/stats.mjs";
import { ASSET_TARGETS } from "../sources/market.mjs";
import {
  DOMAINS,
  EXTRA_ASSETS,
  HORIZONS,
  RESEARCH_NOTES,
  RESEARCH_NOTES_EN,
  SIGNALS,
  SIGNAL_MAP,
} from "../research-config.mjs";

const MIN_SAMPLES = 10;
const CORE_EVENT_ASSETS = ["csi300", "bond_10y_etf", "gold_etf", "copper"];
const EVENT_WINDOW = [-5, 60];

function medianOf(values) {
  const xs = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!xs.length) return null;
  const n = xs.length;
  return n % 2 ? xs[(n - 1) / 2] : (xs[n / 2 - 1] + xs[n / 2]) / 2;
}

function summarize(values) {
  const xs = values.filter((v) => Number.isFinite(v));
  if (!xs.length) return null;
  const sorted = [...xs].sort((a, b) => a - b);
  const m = mean(xs);
  const sd = std(xs);
  const med = medianOf(sorted);
  const winRate = (xs.filter((v) => v > 0).length / xs.length) * 100;
  return {
    n: xs.length,
    mean: round(m, 2),
    median: round(med, 2),
    winRate: round(winRate, 1),
    sd: sd === null ? null : round(sd, 2),
    min: round(sorted[0], 2),
    max: round(sorted[sorted.length - 1], 2),
  };
}

/** Welch 两样本 t（独立样本）：(meanA − meanB) / sqrt(sdA²/nA + sdB²/nB)。 */
export function welchT(valuesA, valuesB) {
  const xs = (valuesA ?? []).filter((v) => Number.isFinite(v));
  const ys = (valuesB ?? []).filter((v) => Number.isFinite(v));
  if (xs.length < 2 || ys.length < 2) return null;
  const m1 = mean(xs);
  const m2 = mean(ys);
  const sd1 = std(xs);
  const sd2 = std(ys);
  if (sd1 === null || sd2 === null || m1 === null || m2 === null) return null;
  const se = Math.sqrt((sd1 ** 2) / xs.length + (sd2 ** 2) / ys.length);
  if (!(se > 0)) return null;
  return (m1 - m2) / se;
}

/**
 * 贪心非重叠抽样：返回选中候选月的 mi 列表。
 * 相位 o 跳过 mi < o 的候选月作为锚点；此后仅保留与上一选中月 mi 差 ≥ h 的月份（保证持有窗口互不重叠）。
 * 与旧的固定网格 i % h === 0 不同：遇到缺信号月份会自动向后顺延到下一个不重叠候选月。
 */
export function greedyNonOverlappingIndices(mis, h, offset = 0) {
  const sorted = [...(mis ?? [])].filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  const picked = [];
  let lastMi = -Infinity;
  for (const mi of sorted) {
    if (mi < offset) continue;
    if (mi - lastMi < h) continue;
    picked.push(mi);
    lastMi = mi;
  }
  return picked;
}

/**
 * 非重叠贪心多相位回测。
 * @param {Array<{mi:number, state:string, ret:number}>} candidates 候选样本（mi 为连续月序 0..M-1）
 * @param {number} h 持有期（月），持有窗口互不重叠要求相邻入选样本 mi 差 ≥ h
 * @param {string[]} stateIds 信号全部状态 ID
 * @param {number} minSamples 最小条件样本门槛
 */
export function computeNonOverlappingBacktest(candidates, h, stateIds, minSamples = MIN_SAMPLES) {
  const sortedCands = [...(candidates ?? [])]
    .filter((c) => Number.isFinite(c.mi) && Number.isFinite(c.ret))
    .sort((a, b) => a.mi - b.mi);
  if (!sortedCands.length || !(h >= 1)) return { baseline: null, states: {}, phaseInfo: null };

  const byPhase = [];
  for (let o = 0; o < h; o++) {
    const pickedMis = new Set(greedyNonOverlappingIndices(sortedCands.map((c) => c.mi), h, o));
    const picked = sortedCands.filter((c) => pickedMis.has(c.mi));
    if (!picked.length) continue;
    const baseline = summarize(picked.map((x) => x.ret));
    const byStateVals = {};
    for (const st of stateIds) byStateVals[st] = picked.filter((x) => x.state === st).map((x) => x.ret);
    byPhase.push({ o, picked, baseline, byStateVals });
  }
  if (!byPhase.length) return { baseline: null, states: {}, phaseInfo: null };

  // 代表相位：无条件基线样本数的中位相位（取真实存在的一组非重叠样本，保证 mean/median/t/n 内部自洽）
  const sortedByN = [...byPhase].sort((a, b) => a.baseline.n - b.baseline.n || a.o - b.o);
  const rep = sortedByN[Math.floor((sortedByN.length - 1) / 2)];
  const baseline = rep.baseline;
  const baseNs = byPhase.map((p) => p.baseline.n);
  const phaseInfo = {
    nPhases: byPhase.length,
    repPhase: rep.o,
    baselineNMin: Math.min(...baseNs),
    baselineNMax: Math.max(...baseNs),
  };

  const states = {};
  for (const st of stateIds) {
    const condVals = rep.byStateVals[st] ?? [];
    if (!condVals.length) continue;
    const cond = summarize(condVals);
    const compVals = rep.picked.filter((x) => x.state !== st).map((x) => x.ret);
    const complement = summarize(compVals) ?? {
      n: 0,
      mean: null,
      median: null,
      winRate: null,
      sd: null,
      min: null,
      max: null,
    };
    const rawCondMean = mean(condVals);
    const rawCompMean = compVals.length ? mean(compVals) : null;
    const rawBaseMean = mean(rep.picked.map((x) => x.ret));
    const t = welchT(condVals, compVals);
    const diffMean = rawCondMean !== null && rawCompMean !== null ? round(rawCondMean - rawCompMean, 2) : null;
    // 方向统一由均值差（与 t 同号）决定，不再出现“方向看 median、t 算 mean”的符号打架
    const direction = diffMean === null ? 0 : diffMean > 0 ? 1 : diffMean < 0 ? -1 : 0;

    const stPhase = [];
    for (const p of byPhase) {
      const vals = p.byStateVals[st] ?? [];
      if (!vals.length) continue;
      const compP = p.picked.filter((x) => x.state !== st).map((x) => x.ret);
      const m = mean(vals);
      const cm = mean(compP);
      stPhase.push({ n: vals.length, diff: cm !== null && m !== null ? m - cm : null, t: welchT(vals, compP) });
    }
    const ns = stPhase.map((x) => x.n);
    const ts = stPhase.map((x) => x.t).filter((v) => Number.isFinite(v));
    const validDiffs = stPhase.map((x) => x.diff).filter((v) => Number.isFinite(v));
    const posShare = validDiffs.length
      ? round((validDiffs.filter((d) => (direction >= 0 ? d > 0 : d < 0)).length / validDiffs.length) * 100, 1)
      : null;

    states[st] = {
      ...cond,
      baseline,
      complement,
      excessMean: rawCondMean !== null && rawBaseMean !== null ? round(rawCondMean - rawBaseMean, 2) : null,
      excessMedian: baseline ? round(cond.median - baseline.median, 2) : null,
      diffMean,
      t: t === null ? null : round(t, 2),
      direction,
      enough: cond.n >= minSamples,
      phase: {
        nPhases: byPhase.length,
        validPhases: stPhase.length,
        nMin: ns.length ? Math.min(...ns) : cond.n,
        nMedian: medianOf(ns) !== null ? Math.round(medianOf(ns)) : cond.n,
        nMax: ns.length ? Math.max(...ns) : cond.n,
        enoughPhases: stPhase.filter((x) => x.n >= minSamples).length,
        tMedian: ts.length ? round(medianOf(ts), 2) : null,
        posDiffShare: posShare, // 各相位均值差与代表相位方向一致的比例（%）
      },
    };
  }
  return { baseline, states, phaseInfo };
}

/**
 * 代码化 falsifier 评估（纯函数）：
 * - 已结算判断 < minSettled → accumulating
 * - 命中率 < minHitRate 且方向调整平均超额 < minAvgExcess → breached
 * - 两者仅满足其一 → warning；均不满足 → pass
 */
export function evaluateFalsifier({ spec, ledger = [], signalId }) {
  const s = spec ?? { minSettled: 4, minHitRate: 50, minAvgExcess: 0 };
  const entries = (Array.isArray(ledger) ? ledger : []).filter(
    (e) => e.signalId === signalId && e.resolved && Number.isFinite(e.returnPct),
  );
  const settled = entries.length;
  let hits = 0;
  const excesses = [];
  for (const e of entries) {
    const bench = Number.isFinite(e.benchmarkMean) ? e.benchmarkMean : e.benchmarkMedian;
    if (typeof e.hit === "boolean") {
      if (e.hit) hits++;
    } else if (Number.isFinite(bench)) {
      const h = (e.direction || 1) > 0 ? e.returnPct > bench : e.returnPct < bench;
      if (h) hits++;
    }
    if (Number.isFinite(bench)) excesses.push((e.direction || 1) * (e.returnPct - bench));
  }
  const hitRate = settled ? round((hits / settled) * 100, 1) : null;
  const avgExcess = excesses.length ? round(mean(excesses), 2) : null;

  let status = "pass";
  if (settled < s.minSettled) status = "accumulating";
  else if (hitRate !== null && hitRate < s.minHitRate && avgExcess !== null && avgExcess < s.minAvgExcess) status = "breached";
  else if ((hitRate !== null && hitRate < s.minHitRate) || (avgExcess !== null && avgExcess < s.minAvgExcess)) status = "warning";

  return {
    status,
    ledgerSettled: settled,
    ledgerHits: hits,
    ledgerHitRate: hitRate,
    ledgerAvgExcess: avgExcess,
    minSettled: s.minSettled,
    minHitRate: s.minHitRate,
  };
}

function monthEndMap(series) {
  const map = new Map();
  for (const [date, value] of series ?? []) {
    if (Number.isFinite(value)) map.set(monthKey(date), value);
  }
  return map;
}

function priceOnOrBefore(series, date) {
  let value = null;
  for (const [d, v] of series ?? []) {
    if (d <= date) value = v;
    else break;
  }
  return value;
}

function priceOn(series, date) {
  for (const [d, v] of series ?? []) {
    if (d === date) return v;
    if (d > date) break;
  }
  return null;
}

/**
 * 判断 asOfDate 是否为该月最后一个交易日：
 * 1) 已知交易日历中 asOfDate 之后没有同月交易日；
 * 2) 从 asOfDate 次日到当月最后一个自然日之间不再有任何工作日（周六、周日除外）。
 * 用于防止月中（如 12-29）把部分月数据当作月末信号写入台账或提前结算。
 */
export function isConfirmedMonthEnd(asOfDate, calendar) {
  const mk = monthKey(asOfDate);
  const idx = calendar.indexOf(asOfDate);
  if (idx < 0) return false;
  if (calendar[idx + 1] && monthKey(calendar[idx + 1]) === mk) return false;
  const [y, m] = mk.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const startDay = Number(asOfDate.slice(8, 10));
  for (let day = startDay + 1; day <= lastDay; day++) {
    const dow = new Date(Date.UTC(y, m - 1, day)).getUTCDay();
    if (dow !== 0 && dow !== 6) return false;
  }
  return true;
}

/** 由原始信号指标计算“数据月 → 状态”。 */
function rawStates(signal, ctx) {
  const { series, regime } = ctx;
  const map = new Map();
  if (signal.kind === "quadrant") {
    for (const h of regime?.history ?? []) map.set(h.month, { state: h.quadrant, value: h.compositeZ });
    return map;
  }
  const values = monthEndMap(series[signal.indicator]);
  for (const [mk, value] of values) {
    let state = null;
    if (signal.kind === "sign") {
      state = value >= 0 ? signal.rule.pos : signal.rule.neg;
    } else if (signal.kind === "threshold") {
      state = value >= signal.rule.high ? signal.rule.highState : value <= signal.rule.low ? signal.rule.lowState : signal.rule.midState;
    }
    if (state) map.set(mk, { state, value });
  }
  return map;
}

function buildSignalTimeline(signal, ctx) {
  const { months, monthEnds, series, regime } = ctx;
  const raw = rawStates(signal, { series, regime });
  const effective = new Map();
  for (const mk of months) {
    const dataMonth = addMonths(mk, -signal.lagMonths);
    const hit = raw.get(dataMonth);
    if (!hit) continue;
    const signalDate = monthEnds.get(mk);
    if (!signalDate) continue;
    effective.set(mk, { ...hit, dataMonth, signalDate });
  }
  return { raw, effective };
}

function stateLabel(signal, stateId) {
  const s = signal.states.find((x) => x.id === stateId);
  return s ? { zh: s.label, en: s.labelEn ?? s.id, tone: s.tone } : { zh: stateId, en: stateId, tone: "neutral" };
}

function spct(x, digits = 2) {
  if (x === null || x === undefined || !Number.isFinite(x)) return "—";
  return `${x > 0 ? "+" : ""}${Number(x).toFixed(digits)}%`;
}

/**
 * @param {object} input
 * @param {Record<string, Array<[string, number]>>} input.series 全部指标序列
 * @param {Record<string, any>} input.internals buildSeries 内部产物（含 assetSeries）
 * @param {object} input.regime 周期模型输出
 * @param {string} input.asOfDate 数据截止日
 * @param {Array<any>} [input.ledger] 既有 claim 台账
 * @returns {{research: any, assets: any, ledger: any[]}}
 */
export function buildResearch({ series, internals, regime, asOfDate, ledger = [] }) {
  const generatedAt = new Date().toISOString();
  const assetSeriesRaw = internals?.assetSeries ?? {};

  // ── 资产序列与元数据 ──────────────────────────────────────────────
  const assetMeta = [...ASSET_TARGETS, ...EXTRA_ASSETS];
  const assetSeries = {};
  for (const meta of assetMeta) {
    let arr = assetSeriesRaw[meta.id];
    if (meta.id === "rebar") arr = series.rebar_futures;
    if (meta.id === "copper") arr = series.copper_futures;
    if (meta.id === "usdcnh") arr = series.usdcnh;
    if (!arr || !arr.length) continue;
    const clean = arr
      .filter(([d, v]) => d <= asOfDate && Number.isFinite(v) && v > 0)
      .sort((a, b) => (a[0] < b[0] ? -1 : 1));
    if (meta.id === "usdcnh" && clean.length) {
      // USD/CNH 上升=人民币贬值；此处转为离岸人民币兑美元升值收益指数（起点=100），使正收益与人民币走强一致
      const first = clean[0][1];
      assetSeries[meta.id] = clean.map(([d, v]) => [d, (first / v) * 100]);
    } else {
      assetSeries[meta.id] = clean;
    }
  }
  const availableAssets = assetMeta.filter((a) => assetSeries[a.id]?.length);
  const primaryCalendar = assetSeries.csi300 ?? assetSeries.copper ?? [];
  const calendar = primaryCalendar.map(([d]) => d);
  const calIndex = new Map(calendar.map((d, i) => [d, i]));
  const monthEnds = new Map();
  for (const d of calendar) monthEnds.set(monthKey(d), d);

  const firstCalendarMonth = calendar.length ? monthKey(calendar[0]) : null;
  const lastCalendarMonth = calendar.length ? monthKey(calendar[calendar.length - 1]) : null;
  const months = [];
  if (firstCalendarMonth && lastCalendarMonth) {
    let cur = firstCalendarMonth < "2018-01" ? "2018-01" : firstCalendarMonth;
    while (cur <= lastCalendarMonth) {
      months.push(cur);
      cur = addMonths(cur, 1);
    }
  }

  // ── 资产统计与月度序列 ────────────────────────────────────────────
  const assetStats = {};
  const assetMonthly = {};
  for (const meta of availableAssets) {
    const arr = assetSeries[meta.id];
    const closes = arr.map(([, v]) => v);
    const dailyRets = [];
    for (let i = 1; i < closes.length; i++) dailyRets.push(closes[i] / closes[i - 1] - 1);
    const nDays = closes.length - 1;
    const years = nDays / 252;
    const annualReturn = closes[0] > 0 && years > 0 ? ((closes[closes.length - 1] / closes[0]) ** (1 / years) - 1) * 100 : null;
    const vol = std(dailyRets);
    let peak = closes[0];
    let maxDD = 0;
    for (const c of closes) {
      if (c > peak) peak = c;
      const dd = c / peak - 1;
      if (dd < maxDD) maxDD = dd;
    }
    assetStats[meta.id] = {
      startDate: arr[0][0],
      endDate: arr[arr.length - 1][0],
      annualReturn: round(annualReturn, 2),
      annualVol: vol === null ? null : round(vol * Math.sqrt(252) * 100, 2),
      maxDrawdown: round(maxDD * 100, 2),
      totalReturn: round((closes[closes.length - 1] / closes[0] - 1) * 100, 2),
    };
    const me = monthEndMap(arr);
    assetMonthly[meta.id] = [...me.entries()].map(([mk, v]) => [mk, round(v, 4)]);
  }

  // ── 信号状态时间线 ────────────────────────────────────────────────
  const ctx = { months, calendar, monthEnds, series, regime };
  const timelines = {};
  for (const signal of SIGNALS) timelines[signal.id] = buildSignalTimeline(signal, ctx);

  // 月末收盘确认：只有确认到当月最后一个交易日，才写入当月 claim、结算在当月到期的 claim，或把当月算作完整回测月
  const confirmedMonthEnd = isConfirmedMonthEnd(asOfDate, calendar);
  const confirmedSignalMonth = confirmedMonthEnd ? lastCalendarMonth : null;
  const monthFinished = (mk) => mk < lastCalendarMonth || (mk === lastCalendarMonth && confirmedMonthEnd);

  // ── 回测：信号 × 资产 × 持有期（贪心非重叠 + 非状态补集 Welch t） ──
  const backtests = {};
  for (const signal of SIGNALS) {
    const { effective } = timelines[signal.id];
    const signalOut = {};
    const stateIds = signal.states.map((st) => st.id);
    for (const meta of availableAssets) {
      const asset = assetSeries[meta.id];
      const byHorizon = {};
      for (const h of HORIZONS) {
        const candidates = [];
        for (let i = 0; i < months.length; i++) {
          const mk = months[i];
          if (!monthFinished(mk)) continue; // 信号月本身未走完不用部分月
          const sig = effective.get(mk);
          if (!sig) continue;
          const idx = calIndex.get(sig.signalDate);
          if (idx === undefined) continue;
          const entryDate = calendar[idx + 1];
          const exitMk = addMonths(mk, h);
          if (!monthFinished(exitMk)) continue; // 出场月必须完整交易结束，杜绝用月中最后价冒充月末收盘
          const exitDate = monthEnds.get(exitMk);
          if (!entryDate || !exitDate) continue;
          const entry = priceOn(asset, entryDate);
          const exit = priceOn(asset, exitDate);
          if (!entry || !exit) continue;
          candidates.push({ mi: i, mk, state: sig.state, ret: (exit / entry - 1) * 100 });
        }
        byHorizon[h] = computeNonOverlappingBacktest(candidates, h, stateIds, MIN_SAMPLES);
        if (!byHorizon[h].baseline) byHorizon[h] = { baseline: null, states: {}, phaseInfo: null };
      }
      signalOut[meta.id] = byHorizon;
    }
    backtests[signal.id] = signalOut;
  }

  // ── 事件研究：全部信号 × 主资产与核心资产，状态切换后 [-5, +60] 交易日累计收益路径与标准误带 ──
  const events = {};
  for (const signal of SIGNALS) {
    const { effective } = timelines[signal.id];
    const transitions = [];
    let prev = null;
    for (const mk of months) {
      if (!monthFinished(mk)) continue;
      const cur = effective.get(mk);
      if (!cur) continue;
      if (prev && prev.state !== cur.state) transitions.push({ mk, state: cur.state, date: cur.signalDate });
      prev = cur;
    }
    const byAsset = {};
    const evAssetIds = [...new Set([...(signal.primaryAssets ?? []), ...CORE_EVENT_ASSETS])].filter((id) => assetSeries[id]);
    for (const assetId of evAssetIds) {
      const asset = assetSeries[assetId];
      const byState = {};
      for (const st of signal.states) {
        const evs = transitions.filter((t) => t.state === st.id);
        if (!evs.length) continue;
        const paths = [];
        let lastEvIdx = -Infinity;
        for (const ev of evs) {
          const idx = calIndex.get(ev.date);
          if (idx === undefined) continue;
          if (idx - lastEvIdx < 10) continue; // 同一状态的相邻事件至少间隔 10 个交易日，减少窗口重叠聚集
          const base = priceOn(asset, ev.date);
          if (!base) continue;
          const path = [];
          for (let k = EVENT_WINDOW[0]; k <= EVENT_WINDOW[1]; k++) {
            const d = calendar[idx + k];
            const p = d ? priceOn(asset, d) : null;
            path.push(p ? (p / base - 1) * 100 : null);
          }
          paths.push(path);
          lastEvIdx = idx;
        }
        if (paths.length < 2) continue;
        const avg = [];
        const se = [];
        const count = [];
        for (let k = 0; k < paths[0].length; k++) {
          const vals = paths.map((p) => p[k]).filter((v) => v !== null && Number.isFinite(v));
          count.push(vals.length);
          if (vals.length >= 3) {
            avg.push(round(mean(vals), 2));
            const sd = std(vals);
            se.push(sd === null ? null : round(sd / Math.sqrt(vals.length), 2));
          } else {
            avg.push(null);
            se.push(null);
          }
        }
        byState[st.id] = { n: paths.length, window: EVENT_WINDOW, avg, se, count };
      }
      if (Object.keys(byState).length) byAsset[assetId] = byState;
    }
    events[signal.id] = Object.keys(byAsset).length ? byAsset : null;
  }

  // ── 信号契约与当前判断 ────────────────────────────────────────────
  const assetName = (id) => availableAssets.find((a) => a.id === id)?.name ?? id;
  const assetNameEn = (id) => availableAssets.find((a) => a.id === id)?.nameEn ?? id;

  const signalsOut = SIGNALS.map((signal) => {
    const { raw, effective } = timelines[signal.id];
    const rawMonths = [...raw.keys()].sort();
    const lastRawMonth = rawMonths[rawMonths.length - 1] ?? null;
    const expectedDataMonth = addMonths(lastCalendarMonth, -signal.lagMonths);
    const currentStale = !lastRawMonth || lastRawMonth < expectedDataMonth;
    const effMonths = [...effective.keys()].sort();
    const lastMk = effMonths[effMonths.length - 1] ?? null;
    const cur = lastMk ? effective.get(lastMk) : null;
    const currentState = cur?.state ?? null;
    const label = currentState ? stateLabel(signal, currentState) : null;
    const primaryAsset = signal.primaryAssets.find((id) => assetSeries[id]) ?? availableAssets[0]?.id ?? "csi300";
    const h = signal.claimHorizon;
    const cell = backtests[signal.id]?.[primaryAsset]?.[h];
    const cond = currentState ? cell?.states?.[currentState] : null;
    const base = cell?.baseline ?? null;
    const enough = !!(cond && cond.enough);
    const direction = cond?.direction ?? 0;

    let claimText;
    let claimTextEn;
    if (!cur || !label) {
      claimText = "当前无可用信号状态（数据尚未发布）。";
      claimTextEn = "No usable signal state (data not yet published).";
    } else if (!cond || !base || !cond.complement?.n) {
      claimText = `${label.zh}状态下暂无可用非重叠回测样本或补集对照样本。`;
      claimTextEn = `No non-overlapping backtest or complement samples for the ${label.en} state.`;
    } else {
      const p = cond.phase;
      const phaseNoteZh = p
        ? `跨 ${p.nPhases} 个起始相位样本数 ${p.nMin}–${p.nMax} 个（中位 ${p.nMedian}，其中 ${p.enoughPhases} 个相位达门槛；${p.posDiffShare ?? "—"}% 的相位均值差方向一致）`
        : "";
      const phaseNoteEn = p
        ? `Across ${p.nPhases} starting phases: n ${p.nMin}–${p.nMax} (median ${p.nMedian}, ${p.enoughPhases} phases above threshold; mean difference aligned in ${p.posDiffShare ?? "—"}% of phases)`
        : "";
      if (!enough) {
        claimText = `${label.zh}状态下，未来 ${h} 个月${assetName(primaryAsset)}代表相位非重叠条件样本仅 ${cond.n} 个（<${MIN_SAMPLES}），不出具方向结论；无条件基线中位收益 ${base.median}%（基线样本 ${base.n}）。${phaseNoteZh}。`;
        claimTextEn = `Only ${cond.n} representative-phase non-overlapping observations for ${assetNameEn(primaryAsset)} over ${h}M in the ${label.en} state (<${MIN_SAMPLES}); no directional call. Unconditional baseline median ${base.median}% (n=${base.n}). ${phaseNoteEn}.`;
      } else {
        const relZh = direction > 0 ? "高于" : direction < 0 ? "低于" : "接近";
        const relEn = direction > 0 ? "above" : direction < 0 ? "below" : "close to";
        const sigZh = cond.t !== null && Math.abs(cond.t) >= 2 ? "（|t|≥2，条件均值差异较明显）" : "（|t|<2 或缺 t 值，统计差异不显著）";
        const sigEn = cond.t !== null && Math.abs(cond.t) >= 2 ? "|t|≥2, a notable mean difference" : "not statistically significant (|t|<2)";
        claimText = `${label.zh}状态下，未来 ${h} 个月${assetName(primaryAsset)}非重叠条件收益均值 ${spct(cond.mean)}，非本状态补集均值 ${spct(cond.complement.mean)}（均值差 ${spct(cond.diffMean)}，相对补集${relZh}），Welch t=${cond.t ?? "—"}${sigZh}；条件中位 ${spct(cond.median)} vs 全样本基线中位 ${spct(base.median)}，胜率 ${cond.winRate}%（基线胜率 ${base.winRate}%）。代表相位 n=${cond.n}；${phaseNoteZh}。`;
        claimTextEn = `In the ${label.en} state, ${assetNameEn(primaryAsset)} mean non-overlapping return over ${h}M is ${spct(cond.mean)} vs non-state complement ${spct(cond.complement.mean)} (mean difference ${spct(cond.diffMean)}, ${relEn} complement), Welch t=${cond.t ?? "—"} (${sigEn}); median ${spct(cond.median)} vs unconditional baseline median ${spct(base.median)}, win rate ${cond.winRate}% (baseline ${base.winRate}%). Representative n=${cond.n}; ${phaseNoteEn}.`;
      }
    }

    return {
      ...signal,
      current: cur
        ? {
            state: currentState,
            stateLabel: label.zh,
            stateLabelEn: label.en,
            tone: label.tone,
            value: round(cur.value, 3),
            dataMonth: cur.dataMonth,
            asOfMonth: lastMk,
            signalDate: cur.signalDate,
            stale: currentStale,
            monthEndConfirmed: confirmedMonthEnd && lastMk === confirmedSignalMonth,
          }
        : null,
      claim: {
        asOfDate: cur?.signalDate ?? null,
        asOfMonth: lastMk,
        dataMonth: cur?.dataMonth ?? null,
        assetId: primaryAsset,
        assetName: assetName(primaryAsset),
        assetNameEn: assetNameEn(primaryAsset),
        horizonMonths: h,
        direction,
        status: enough ? "active" : "insufficient",
        text: claimText,
        textEn: claimTextEn,
        benchmarkMean: cond?.complement?.mean ?? base?.mean ?? null,
        evidence: cond
          ? {
              n: cond.n,
              median: cond.median,
              mean: cond.mean,
              winRate: cond.winRate,
              excessMedian: cond.excessMedian,
              excessMean: cond.excessMean,
              diffMean: cond.diffMean,
              complementMean: cond.complement?.mean ?? null,
              complementMedian: cond.complement?.median ?? null,
              complementN: cond.complement?.n ?? null,
              t: cond.t,
              baselineMedian: base?.median ?? null,
              baselineMean: base?.mean ?? null,
              baselineWinRate: base?.winRate ?? null,
              baselineN: base?.n ?? null,
              phase: cond.phase ?? null,
            }
          : null,
        baseline: base,
        falsifier: signal.falsifier,
        falsifierEn: signal.falsifierEn ?? null,
        falsifierSpec: signal.falsifierSpec,
        falsifierStatus: null, // 台账结算后统一回填
      },
      backtests: backtests[signal.id],
      events: events[signal.id] ?? null,
    };
  });

  // ── Claim 台账：记录当前判断并在后续同步中结算 ─────────────────────
  const ledgerNext = (Array.isArray(ledger) ? ledger : []).map((e) => ({ ...e }));
  const today = asOfDate;

  // 结算已有 claim（含新追加条目结算回填的统一入口）
  const resolveLedger = () => {
    for (const entry of ledgerNext) {
      const sig = SIGNAL_MAP[entry.signalId];
      if (sig) {
        if (!entry.signalNameEn) entry.signalNameEn = sig.nameEn;
        if (!entry.falsifierEn) entry.falsifierEn = sig.falsifierEn ?? null;
        if (!entry.falsifier) entry.falsifier = sig.falsifier;
        if (!entry.stateLabelEn && entry.state) {
          entry.stateLabelEn = sig.states.find((x) => x.id === entry.state)?.labelEn ?? entry.state;
        }
      }
      if (!entry.assetNameEn) {
        entry.assetNameEn = availableAssets.find((a) => a.id === entry.assetId)?.nameEn ?? entry.assetId;
      }
      const asset = assetSeries[entry.assetId];
      if (!asset) continue;
      if (!entry.entryDate) {
        const idx = calIndex.get(entry.asOfDate);
        if (idx !== undefined && calendar[idx + 1]) {
          entry.entryDate = calendar[idx + 1];
          entry.entryPrice = priceOn(asset, entry.entryDate) ?? null;
        }
      } else if (!entry.entryPrice) {
        entry.entryPrice = priceOn(asset, entry.entryDate) ?? priceOnOrBefore(asset, entry.entryDate);
      }
      const resolveMk = addMonths(entry.asOfMonth, entry.horizonMonths);
      // 到期月必须已经完整交易完，防止月中用“当月迄今最后价”提前结算
      const resolveMonthFinished = monthFinished(resolveMk);
      if (!entry.resolveDate && resolveMonthFinished) {
        entry.resolveDate = monthEnds.get(resolveMk) ?? null;
      }
      if (!entry.resolved && entry.entryPrice && entry.resolveDate && resolveMonthFinished && entry.resolveDate <= today) {
        const exit = priceOn(asset, entry.resolveDate) ?? priceOnOrBefore(asset, entry.resolveDate);
        if (exit) {
          entry.resolvePrice = exit;
          entry.returnPct = round((exit / entry.entryPrice - 1) * 100, 2);
          const bench = Number.isFinite(entry.benchmarkMean) ? entry.benchmarkMean : entry.benchmarkMedian;
          if (bench !== null && bench !== undefined) {
            entry.hit = entry.direction > 0 ? entry.returnPct > bench : entry.returnPct < bench;
            entry.excessDir = round((entry.direction || 1) * (entry.returnPct - bench), 2);
          }
          entry.resolved = true;
          entry.resolvedAt = today;
        }
      }
    }
  };
  resolveLedger();

  // 追加当前 claim：仅在“月末最后交易日收盘确认”后写入当月判断，且信号数据月必须新鲜
  const confirmedSignals = confirmedMonthEnd
    ? signalsOut.filter(
        (s) =>
          s.current &&
          !s.current.stale &&
          s.claim.asOfMonth === confirmedSignalMonth &&
          s.claim.dataMonth === addMonths(confirmedSignalMonth, -s.lagMonths),
      )
    : [];
  for (const s of confirmedSignals) {
    if (!s.claim.asOfDate || s.claim.status !== "active" || !s.claim.evidence || !s.claim.direction) continue;
    const exists = ledgerNext.some(
      (e) =>
        e.signalId === s.id &&
        e.asOfMonth === s.claim.asOfMonth &&
        e.assetId === s.claim.assetId &&
        e.horizonMonths === s.claim.horizonMonths,
    );
    if (exists) continue;
    const asset = assetSeries[s.claim.assetId];
    const idx = calIndex.get(s.claim.asOfDate);
    const entryDate = idx !== undefined ? calendar[idx + 1] ?? null : null;
    ledgerNext.push({
      id: `${s.id}:${s.claim.asOfMonth}:${s.claim.assetId}:${s.claim.horizonMonths}M`,
      signalId: s.id,
      signalName: s.name,
      signalNameEn: s.nameEn,
      asOfMonth: s.claim.asOfMonth,
      asOfDate: s.claim.asOfDate,
      dataMonth: s.claim.dataMonth,
      state: s.current.state,
      stateLabel: s.current.stateLabel,
      stateLabelEn: s.current.stateLabelEn,
      assetId: s.claim.assetId,
      assetName: s.claim.assetName,
      assetNameEn: s.claim.assetNameEn,
      horizonMonths: s.claim.horizonMonths,
      direction: s.claim.direction,
      benchmarkMean: s.claim.benchmarkMean,
      benchmarkBasis: "complement_mean",
      benchmarkMedian: s.claim.baseline?.median ?? null,
      entryDate,
      entryPrice: entryDate && asset ? priceOn(asset, entryDate) ?? null : null,
      resolveDate: monthEnds.get(addMonths(s.claim.asOfMonth, s.claim.horizonMonths)) ?? null,
      resolvePrice: null,
      returnPct: null,
      hit: null,
      resolved: false,
      resolvedAt: null,
      createdAt: generatedAt,
      falsifier: s.claim.falsifier,
      falsifierEn: s.claim.falsifierEn ?? null,
    });
  }

  resolveLedger();

  const ledgerSorted = ledgerNext.sort((a, b) => (a.asOfMonth < b.asOfMonth ? 1 : a.asOfMonth > b.asOfMonth ? -1 : 0));
  for (const s of signalsOut) {
    s.claim.falsifierStatus = evaluateFalsifier({
      spec: s.falsifierSpec,
      ledger: ledgerSorted,
      signalId: s.id,
    });
  }

  const research = {
    meta: {
      generatedAt,
      asOfDate,
      asOfMonth: regime?.asOfMonth ?? null,
      methodVersion: "1.1",
      horizons: HORIZONS,
      eventWindow: EVENT_WINDOW,
      minSamples: MIN_SAMPLES,
      assets: availableAssets,
      domains: DOMAINS,
      notes: RESEARCH_NOTES,
      notesEn: RESEARCH_NOTES_EN,
      signalCount: SIGNALS.length,
    },
    assetStats,
    signals: signalsOut,
    ledger: ledgerSorted,
  };

  const assets = {
    generatedAt,
    asOfDate,
    assets: availableAssets.map((a) => ({
      ...a,
      stats: assetStats[a.id],
      monthly: assetMonthly[a.id] ?? [],
    })),
  };

  return { research, assets, ledger: ledgerSorted };
}
