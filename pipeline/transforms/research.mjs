/**
 * 资产映射与回测引擎。
 *
 * 设计原则：
 * 1. 时点正确：信号只使用信号月月末已发布的数据；宏观月频信号滞后 1 个月，日频市场信号月末收盘确认；
 *    入场为信号月末后的下一交易日收盘，出场为持有期末月末收盘。
 * 2. 非重叠抽样：步长等于持有期，避免重叠样本夸大显著性；条件组与无条件基线使用同一组样本月份。
 * 3. 基线可比：每个“信号 × 资产 × 持有期”都给出无条件中位数、均值、胜率、样本数，以及条件组的超额与 Welch t。
 * 4. 可证伪：每个信号有固定状态规则与失效条件，并维护 claim-ledger 逐月记录与结算。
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
const EVENT_SIGNALS = ["cycle_quadrant", "credit_impulse_dir", "fci_state", "policy_gap_state", "property_state"];
const EVENT_ASSETS = ["csi300", "bond_10y_etf", "gold_etf", "copper"];
const EVENT_WINDOW = [-5, 60];

function summarize(values) {
  const xs = values.filter((v) => Number.isFinite(v));
  if (!xs.length) return null;
  const sorted = [...xs].sort((a, b) => a - b);
  const m = mean(xs);
  const sd = std(xs);
  const median = sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
  const winRate = (xs.filter((v) => v > 0).length / xs.length) * 100;
  return {
    n: xs.length,
    mean: round(m, 2),
    median: round(median, 2),
    winRate: round(winRate, 1),
    sd: sd === null ? null : round(sd, 2),
    min: round(sorted[0], 2),
    max: round(sorted[sorted.length - 1], 2),
  };
}

function compareToBaseline(condValues, baseValues) {
  if (!condValues.length) return null;
  const cond = summarize(condValues);
  const base = summarize(baseValues);
  if (!cond || !base) return null;
  const se =
    cond.sd !== null && base.sd !== null
      ? Math.sqrt((cond.sd ** 2) / cond.n + (base.sd ** 2) / base.n)
      : null;
  const t = se && se > 0 ? (cond.mean - base.mean) / se : null;
  return {
    ...cond,
    baseline: base,
    excessMean: round(cond.mean - base.mean, 2),
    excessMedian: round(cond.median - base.median, 2),
    t: t === null ? null : round(t, 2),
    enough: cond.n >= MIN_SAMPLES,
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
  const { months, calendar, monthEnds, series, regime } = ctx;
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
    assetSeries[meta.id] = arr
      .filter(([d, v]) => d <= asOfDate && Number.isFinite(v) && v > 0)
      .sort((a, b) => (a[0] < b[0] ? -1 : 1));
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

  // ── 回测：信号 × 资产 × 持有期 ─────────────────────────────────────
  const backtests = {};
  for (const signal of SIGNALS) {
    const { effective } = timelines[signal.id];
    const signalOut = {};
    for (const meta of availableAssets) {
      const asset = assetSeries[meta.id];
      const byHorizon = {};
      for (const h of HORIZONS) {
        const anchors = months.filter((_, i) => i % h === 0);
        const samples = [];
        for (const mk of anchors) {
          const sig = effective.get(mk);
          if (!sig) continue;
          const idx = calIndex.get(sig.signalDate);
          if (idx === undefined) continue;
          const entryDate = calendar[idx + 1];
          const exitDate = monthEnds.get(addMonths(mk, h));
          if (!entryDate || !exitDate) continue;
          const entry = priceOn(asset, entryDate);
          const exit = priceOn(asset, exitDate);
          if (!entry || !exit) continue;
          samples.push({ mk, state: sig.state, ret: (exit / entry - 1) * 100 });
        }
        if (!samples.length) {
          byHorizon[h] = { baseline: null, states: {} };
          continue;
        }
        const baseValues = samples.map((s) => s.ret);
        const baseline = summarize(baseValues);
        const states = {};
        for (const st of signal.states) {
          const values = samples.filter((s) => s.state === st.id).map((s) => s.ret);
          const cmp = compareToBaseline(values, baseValues);
          if (cmp) states[st.id] = cmp;
        }
        byHorizon[h] = { baseline, states };
      }
      signalOut[meta.id] = byHorizon;
    }
    backtests[signal.id] = signalOut;
  }

  // ── 事件研究：状态切换后 [-5, +60] 交易日的平均累计收益路径 ─────────
  const events = {};
  for (const signalId of EVENT_SIGNALS) {
    const signal = SIGNAL_MAP[signalId];
    if (!signal) continue;
    const { effective } = timelines[signalId];
    const transitions = [];
    let prev = null;
    for (const mk of months) {
      const cur = effective.get(mk);
      if (!cur) continue;
      if (prev && prev.state !== cur.state) transitions.push({ mk, state: cur.state, date: cur.signalDate });
      prev = cur;
    }
    const byAsset = {};
    for (const assetId of EVENT_ASSETS) {
      const asset = assetSeries[assetId];
      if (!asset) continue;
      const byState = {};
      for (const st of signal.states) {
        const evs = transitions.filter((t) => t.state === st.id);
        if (!evs.length) continue;
        const paths = [];
        for (const ev of evs) {
          const idx = calIndex.get(ev.date);
          if (idx === undefined) continue;
          const base = priceOn(asset, ev.date);
          if (!base) continue;
          const path = [];
          for (let k = EVENT_WINDOW[0]; k <= EVENT_WINDOW[1]; k++) {
            const d = calendar[idx + k];
            const p = d ? priceOn(asset, d) : null;
            path.push(p ? (p / base - 1) * 100 : null);
          }
          paths.push(path);
        }
        if (!paths.length) continue;
        const avg = [];
        for (let k = 0; k < paths[0].length; k++) {
          const vals = paths.map((p) => p[k]).filter((v) => v !== null && Number.isFinite(v));
          avg.push(vals.length ? round(mean(vals), 2) : null);
        }
        byState[st.id] = { n: paths.length, window: EVENT_WINDOW, avg };
      }
      if (Object.keys(byState).length) byAsset[assetId] = byState;
    }
    events[signalId] = byAsset;
  }

  // ── 信号契约与当前判断 ────────────────────────────────────────────
  const assetName = (id) => availableAssets.find((a) => a.id === id)?.name ?? id;
  const assetNameEn = (id) => availableAssets.find((a) => a.id === id)?.nameEn ?? id;

  const signalsOut = SIGNALS.map((signal) => {
    const { effective } = timelines[signal.id];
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
    let claimText;
    let claimTextEn;
    if (!cur || !label) {
      claimText = "当前无可用信号状态（数据尚未发布）。";
      claimTextEn = "No usable signal state (data not yet published).";
    } else if (!cond || !base) {
      claimText = `${label.zh}状态下暂无可用回测样本。`;
      claimTextEn = `No backtest samples for the ${label.en} state.`;
    } else if (!enough) {
      claimText = `${label.zh}状态下未来 ${h} 个月${assetName(primaryAsset)}样本仅 ${cond.n} 个（<${MIN_SAMPLES}），暂不出具可检验结论；无条件基线中位收益 ${base.median}%。`;
      claimTextEn = `Only ${cond.n} observations for ${assetNameEn(primaryAsset)} over ${h} months in the ${label.en} state (<${MIN_SAMPLES}); no testable call. Unconditional baseline median ${base.median}%.`;
    } else {
      const direction = cond.median >= base.median ? "跑赢" : "跑输";
      claimText = `${label.zh}状态下，未来 ${h} 个月${assetName(primaryAsset)}条件中位收益 ${cond.median}%（无条件基线 ${base.median}%，胜率 ${cond.winRate}%，样本 ${cond.n}，t=${cond.t ?? "—"}），历史上相对基线${direction}。`;
      const dirEn = cond.median >= base.median ? "above" : "below";
      claimTextEn = `In the ${label.en} state, ${assetNameEn(primaryAsset)} median return over the next ${h} months is ${cond.median}% (baseline ${base.median}%, win rate ${cond.winRate}%, n=${cond.n}, t=${cond.t ?? "—"}), ${dirEn} the baseline.`;
    }
    const direction = cond && base ? (cond.median >= base.median ? 1 : -1) : 0;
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
        evidence: cond
          ? {
              n: cond.n,
              median: cond.median,
              mean: cond.mean,
              winRate: cond.winRate,
              excessMedian: cond.excessMedian,
              excessMean: cond.excessMean,
              t: cond.t,
              baselineMedian: base?.median ?? null,
              baselineMean: base?.mean ?? null,
              baselineWinRate: base?.winRate ?? null,
            }
          : null,
        baseline: base,
        falsifier: signal.falsifier,
        falsifierEn: signal.falsifierEn ?? null,
      },
      backtests: backtests[signal.id],
      events: events[signal.id] ?? null,
    };
  });

  // ── Claim 台账：记录当前判断并在后续同步中结算 ─────────────────────
  const ledgerNext = (Array.isArray(ledger) ? ledger : []).map((e) => ({ ...e }));
  const today = asOfDate;

  // 结算已有 claim（并在追加当月 claim 后再结算一次，覆盖数据滞后信号的历史判断）
  const resolveLedger = () => {
    for (const entry of ledgerNext) {
      const sig = SIGNAL_MAP[entry.signalId];
      if (sig) {
        if (!entry.signalNameEn) entry.signalNameEn = sig.nameEn;
        if (!entry.falsifierEn) entry.falsifierEn = sig.falsifierEn ?? null;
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
      }
      if (!entry.resolveDate) {
        entry.resolveDate = monthEnds.get(addMonths(entry.asOfMonth, entry.horizonMonths)) ?? null;
      }
      if (!entry.resolved && entry.entryPrice && entry.resolveDate && entry.resolveDate <= today) {
        const exit = priceOn(asset, entry.resolveDate) ?? priceOnOrBefore(asset, entry.resolveDate);
        if (exit) {
          entry.resolvePrice = exit;
          entry.returnPct = round((exit / entry.entryPrice - 1) * 100, 2);
          if (entry.benchmarkMedian !== null && entry.benchmarkMedian !== undefined) {
            entry.hit = entry.direction > 0 ? entry.returnPct > entry.benchmarkMedian : entry.returnPct < entry.benchmarkMedian;
          }
          entry.resolved = true;
          entry.resolvedAt = today;
        }
      }
    }
  };
  resolveLedger();

  // 追加当前 claim（每月每信号一条）
  for (const s of signalsOut) {
    if (!s.claim.asOfDate || s.claim.status !== "active" || !s.claim.evidence) continue;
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

  const research = {
    meta: {
      generatedAt,
      asOfDate,
      asOfMonth: regime?.asOfMonth ?? null,
      methodVersion: "1.0",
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
