#!/usr/bin/env node
/**
 * MacroChina 数据同步入口：抓取 → 标准化 → 派生/评分 → 校验 → 写出数据产品。
 * 用法：node pipeline/sync.mjs [--quiet]
 */
import fs from "node:fs/promises";
import path from "node:path";
import { DATA_DIR, formatBeijingDate, nowIso, todayShanghai } from "./lib/http.mjs";
import { validateDataset } from "./lib/validate.mjs";
import {
  CATEGORIES,
  HOME_KPIS,
  INDICATORS,
  INDICATOR_MAP,
  MODEL,
  REGIME_QUADRANTS,
  TIERS,
} from "./registry.mjs";
import { fetchHousePrices, fetchMacroBundle, fetchShiborBundle, EASTMONEY_SOURCE, SHIBOR_SOURCE } from "./sources/eastmoney.mjs";
import { fetchAssetBundle, fetchMarketBundle, MARKET_SOURCE, ASSET_SOURCE } from "./sources/market.mjs";
import { fetchSocialFinancing, MOFCOM_SOURCE } from "./sources/mofcom.mjs";
import { fetchPbcBundle, PBC_SOURCE } from "./sources/pbc.mjs";
import { fetchMofBundle, MOF_SOURCE } from "./sources/mof.mjs";
import { buildSeries } from "./transforms/series.mjs";
import { buildScores } from "./transforms/scores.mjs";
import { enrichIndicators } from "./transforms/enrich.mjs";
import { buildNarratives } from "./transforms/narratives.mjs";
import { buildNarrativesEn } from "./transforms/narratives.en.mjs";
import { buildResearch } from "./transforms/research.mjs";
import { DOMAINS, INDICATOR_DOMAIN, ROLE_LABEL } from "./research-config.mjs";
import { CATEGORY_EN, NOTES_EN, QUADRANT_EN, SOURCE_STATUS_EN, TIER_EN } from "./labels.en.mjs";

const quiet = process.argv.includes("--quiet");
const log = (...args) => {
  if (!quiet) console.log(...args);
};

function sourceState(res) {
  return {
    status: res.fromCache ? "cache-fallback" : "live",
    cachedAt: res.cachedAt,
    error: res.error,
  };
}

function latestOf(indicators, ids) {
  let latest = null;
  for (const id of ids) {
    const d = indicators.find((i) => i.id === id)?.latestDate;
    if (d && (!latest || d > latest)) latest = d;
  }
  return latest;
}

async function main() {
  const startedAt = nowIso();
  log(`[MacroChina] 开始同步 ${formatBeijingDate(startedAt)}（北京时间）`);

  // 1. 数据源并行抓取；单个来源失败不直接终止（有缓存则降级，无缓存则显式告警）。
  const [macroRes, houseRes, marketRes, socialRes, pbcRes, assetRes, mofRes, shiborRes] = await Promise.all([
    fetchMacroBundle(),
    fetchHousePrices(),
    fetchMarketBundle(),
    fetchSocialFinancing().catch((error) => ({
      data: null,
      fromCache: false,
      cachedAt: null,
      error: String(error?.message ?? error),
    })),
    fetchPbcBundle().catch((error) => ({
      data: null,
      fromCache: false,
      cachedAt: null,
      error: String(error?.message ?? error),
    })),
    fetchAssetBundle().catch((error) => ({
      data: null,
      fromCache: false,
      cachedAt: null,
      error: String(error?.message ?? error),
    })),
    fetchMofBundle().catch((error) => ({
      data: null,
      fromCache: false,
      cachedAt: null,
      error: String(error?.message ?? error),
    })),
    fetchShiborBundle().catch((error) => ({
      data: null,
      fromCache: false,
      cachedAt: null,
      error: String(error?.message ?? error),
    })),
  ]);

  for (const [name, res] of [
    ["东方财富宏观报表", macroRes],
    ["70 城房价", houseRes],
    ["高频行情", marketRes],
    ["商务部社融历史增量", socialRes],
    ["人民银行社融报告序列", pbcRes],
    ["资产价格行情", assetRes],
    ["财政部收支报告", mofRes],
    ["Shibor 短端利率", shiborRes],
  ]) {
    if (res.fromCache) log(`  ! ${name} 使用缓存降级：${res.error}`);
    else if (res.error) log(`  ! ${name} 失败：${res.error}`);
    else log(`  ✓ ${name} 抓取成功`);
  }
  if (marketRes.data?.errors?.length) {
    log(`  ! 高频行情部分失败：${marketRes.data.errors.join("；")}`);
  }
  if (assetRes.data?.errors?.length) {
    log(`  ! 资产行情部分失败：${assetRes.data.errors.join("；")}`);
  }
  if (macroRes.data?._partialErrors?.length) {
    log(`  ! 宏观报表部分使用旧缓存补齐：${macroRes.data._partialErrors.join("；")}`);
  }

  // 2. 构造序列
  const { series, internals } = buildSeries({
    macro: macroRes.data,
    market: {
      ...(marketRes.data ?? {}),
      assets: assetRes.data?.series ?? {},
      indexSeries: assetRes.data?.indexSeries ?? {},
    },
    social: socialRes.data,
    housePrices: houseRes.data,
    pbcAnchor: pbcRes.data?.anchor ?? null,
    pbcMonthly: pbcRes.data?.monthlyFlows ?? [],
    pbcStockYoy: pbcRes.data?.stockYoy ?? [],
    mof: mofRes.data ?? {},
    shibor: shiborRes.data ?? {},
    pbcMlt: {
      household: pbcRes.data?.householdMltMonthly ?? [],
      corp: pbcRes.data?.corpMltMonthly ?? [],
    },
  });

  // 3. 五因子评分
  const scores = buildScores(series, internals);
  const allSeries = { ...series, ...scores.series };

  // 4. 富化指标
  const { indicators, regime } = enrichIndicators(allSeries, {
    regime: scores.regime,
    asOfMonth: scores.regime.asOfMonth,
    asOfDate: marketRes.data?.cutoff ?? todayShanghai(),
  });

  // 研究域归属：每个指标绑定一个研究域与角色，替代“特色/特别/特殊”分组作为主浏览维度
  for (const ind of indicators) {
    const [domain, role] = INDICATOR_DOMAIN[ind.id] ?? ["growth-cycle", "state"];
    ind.domain = domain;
    ind.role = role;
    ind.roleLabel = ROLE_LABEL[role]?.zh ?? role;
    ind.roleLabelEn = ROLE_LABEL[role]?.en ?? role;
  }

  const asOfDate = indicators.reduce((acc, i) => (i.latestDate > acc ? i.latestDate : acc), "0000-00-00");
  const asOfMonth = regime.asOfMonth;
  const map = Object.fromEntries(indicators.map((i) => [i.id, i]));

  // 5. 自动叙述（中文为主，英文同规则另生成一份）
  const m2Ind = map.m2_yoy;
  const pbcAnchorRaw = pbcRes.data?.anchor ?? null;
  const pbcAnchor = pbcAnchorRaw
    ? { ...pbcAnchorRaw, m2Yoy: pbcAnchorRaw.m2Yoy ?? m2Ind?.latest ?? null }
    : null;
  const narrativeCtx = {
    regime,
    pbcAnchor,
    asOfMonth,
    asOfDate,
  };
  const narratives = buildNarratives(map, narrativeCtx);
  const narrativesEn = buildNarrativesEn(map, narrativeCtx);

  // 5b. 资产映射与回测（读取既有 claim 台账，追加当月判断并结算到期条目）
  let priorLedger = [];
  try {
    priorLedger = JSON.parse(await fs.readFile(path.join(DATA_DIR, "claim-ledger.json"), "utf8"));
  } catch {
    priorLedger = [];
  }
  const { research, assets, ledger } = buildResearch({
    series: allSeries,
    internals,
    regime,
    asOfDate,
    ledger: priorLedger,
  });

  // 6. 数据源状态
  const sourceStatus = [
    {
      id: "eastmoney-macro",
      name: "东方财富数据中心 · 宏观报表",
      publisher: EASTMONEY_SOURCE.publisher,
      url: EASTMONEY_SOURCE.url,
      note: "GDP、CPI、PPI、PMI、货币供应、信贷、工业增加值、固投、社零、进出口、外储与金储、财政收入、消费者信心。",
      latestDate: latestOf(indicators, [
        "gdp_yoy",
        "cpi_yoy",
        "ppi_yoy",
        "pmi_mfg",
        "m2_yoy",
        "indus_va_yoy",
        "fai_yoy",
        "retail_yoy",
        "exports_yoy",
        "fx_reserves",
        "fiscal_revenue_yoy",
        "consumer_confidence",
      ]),
      ...sourceState(macroRes),
      partialErrors: macroRes.data?._partialErrors ?? [],
    },
    {
      id: "eastmoney-house",
      name: "东方财富数据中心 · 70 城房价指数",
      publisher: "国家统计局（汇总）",
      url: "https://data.eastmoney.com/cjsj/newhouse.html",
      note: "70 个大中城市新建商品住宅价格同比/环比指数，用于扩散指数与同比均值。",
      latestDate: latestOf(indicators, ["house_price_diffusion", "house_price_yoy_avg"]),
      ...sourceState(houseRes),
    },
    {
      id: "market",
      ...MARKET_SOURCE,
      latestDate: latestOf(indicators, ["rebar_futures", "iron_ore_futures", "copper_futures", "usdcnh", "cgb_10y"]),
      ...sourceState(marketRes),
      partialErrors: marketRes.data?.errors ?? [],
    },
    {
      id: "mofcom",
      ...MOFCOM_SOURCE,
      latestDate: (() => {
        const max = (socialRes.data ?? []).reduce((a, r) => {
          const s = String(r.date ?? "");
          const d = s.length === 6 ? `${s.slice(0, 4)}-${s.slice(4, 6)}-01` : "";
          return d > a ? d : a;
        }, "");
        return max || null;
      })(),
      ...sourceState(socialRes),
    },
    {
      id: "pbc",
      ...PBC_SOURCE,
      note: `${PBC_SOURCE.note}（差分续接月数 ${internals.sfSplice?.extendedMonths?.length ?? 0}，重叠月对账最大差 ${internals.sfSplice?.crossCheckMaxDiffYi ?? "—"} 亿元）`,
      latestDate: pbcAnchor?.date ?? null,
      ...sourceState(pbcRes),
    },
    {
      id: "market-assets",
      ...ASSET_SOURCE,
      latestDate: latestOf(indicators, ["csi300"]),
      ...sourceState(assetRes),
      partialErrors: assetRes.data?.errors ?? [],
    },
    {
      id: "mof-fiscal",
      ...MOF_SOURCE,
      latestDate: latestOf(indicators, ["fiscal_exp_yoy", "land_revenue_yoy"]),
      ...sourceState(mofRes),
    },
    {
      id: "eastmoney-shibor",
      ...SHIBOR_SOURCE,
      latestDate: latestOf(indicators, ["shibor_1w", "shibor_3m"]),
      ...sourceState(shiborRes),
    },
  ].map((s) => ({ ...s, ...(SOURCE_STATUS_EN[s.id] ?? {}) }));

  const tierCounts = { featured: 0, special: 0, synthetic: 0 };
  for (const ind of indicators) tierCounts[ind.tier]++;

  const meta = {
    name: "MacroChina",
    title: "MacroChina 中国宏观经济研判平台",
    version: "0.2.0",
    generatedAt: nowIso(),
    startedAt,
    asOfDate,
    asOfMonth,
    cutoff: marketRes.data?.cutoff ?? todayShanghai(),
    indicatorCount: indicators.length,
    tierCounts,
    tiers: Object.fromEntries(Object.entries(TIERS).map(([id, t]) => [id, { ...t, ...(TIER_EN[id] ?? {}) }])),
    categories: Object.fromEntries(Object.entries(CATEGORIES).map(([id, c]) => [id, { ...c, labelEn: CATEGORY_EN[id] ?? c.label }])),
    model: MODEL,
    quadrants: Object.fromEntries(Object.entries(REGIME_QUADRANTS).map(([id, q]) => [id, { ...q, ...(QUADRANT_EN[id] ?? {}) }])),
    pbcAnchor: pbcAnchor ?? null,
    sfAnchor: internals.sfAnchor ?? null,
    sfSplice: internals.sfSplice ?? null,
    homeKpis: HOME_KPIS,
    sourceStatus,
    domains: DOMAINS,
    research: {
      generatedAt: research.meta.generatedAt,
      methodVersion: research.meta.methodVersion,
      signalCount: research.meta.signalCount,
      assetCount: research.meta.assets.length,
      horizons: research.meta.horizons,
      minSamples: research.meta.minSamples,
      activeClaims: research.signals.filter((s) => s.claim.status === "active").length,
      resolvedClaims: ledger.filter((e) => e.resolved).length,
    },
    notes: [
      "数据来自公开渠道，按原始发布口径整理；官方修订后以最新发布为准。",
      "月度评分截至最新完整官方数据月；高频行情更新至最近交易日。",
      "自动叙述与合成分数均由规则生成，仅用于个人研究，不构成投资建议。",
    ],
    notesEn: NOTES_EN,
  };

  const dataset = {
    meta,
    narratives,
    narrativesEn,
    regime,
    indicators,
  };

  // 7. 校验
  const validation = validateDataset(dataset, INDICATOR_MAP);
  meta.validation = {
    ok: validation.errors.length === 0,
    errors: validation.errors,
    warnings: validation.warnings,
    checks: validation.checks,
  };

  if (validation.errors.length) {
    console.error("[MacroChina] 数据校验失败：");
    for (const e of validation.errors) console.error("  ✗", e);
    process.exitCode = 1;
    return;
  }

  // 8. 写出
  await fs.mkdir(DATA_DIR, { recursive: true });
  const snapshotDir = path.join(DATA_DIR, "snapshots");
  await fs.mkdir(snapshotDir, { recursive: true });

  const datasetJson = JSON.stringify(dataset);
  const manifest = {
    name: meta.name,
    version: meta.version,
    generatedAt: meta.generatedAt,
    asOfDate: meta.asOfDate,
    asOfMonth: meta.asOfMonth,
    indicatorCount: meta.indicatorCount,
    tierCounts: meta.tierCounts,
    sources: sourceStatus,
    pbcAnchor: meta.pbcAnchor,
    sfAnchor: meta.sfAnchor,
    sfSplice: meta.sfSplice,
    validation: meta.validation,
    staleIndicators: indicators.filter((i) => i.stale).map((i) => ({ id: i.id, name: i.name, nameEn: i.nameEn, latestDate: i.latestDate, reason: i.staleReason })),
    research: {
      signalCount: research.meta.signalCount,
      assetCount: research.meta.assets.length,
      activeClaims: research.signals.filter((s) => s.claim.status === "active").length,
      resolvedClaims: ledger.filter((e) => e.resolved).length,
      ledgerEntries: ledger.length,
    },
    files: {
      dataset: "macro-china.json",
      snapshot: `snapshots/macro-china-${asOfDate}.json`,
      research: "research.json",
      assets: "assets.json",
      ledger: "claim-ledger.json",
    },
  };

  await Promise.all([
    fs.writeFile(path.join(DATA_DIR, "macro-china.json"), datasetJson, "utf8"),
    fs.writeFile(path.join(DATA_DIR, "manifest.json"), JSON.stringify(manifest, null, 2), "utf8"),
    fs.writeFile(path.join(snapshotDir, `macro-china-${asOfDate}.json`), datasetJson, "utf8"),
    fs.writeFile(path.join(DATA_DIR, "research.json"), JSON.stringify(research), "utf8"),
    fs.writeFile(path.join(DATA_DIR, "assets.json"), JSON.stringify(assets), "utf8"),
    fs.writeFile(path.join(DATA_DIR, "claim-ledger.json"), JSON.stringify(ledger, null, 2), "utf8"),
  ]);

  log(`[MacroChina] 同步完成：${indicators.length} 个指标（研究域组织，历史 tier 仅作兼容字段保留）`);
  log(`  研究域：${DOMAINS.length} 个；信号 ${research.meta.signalCount} 个；资产 ${research.meta.assets.length} 类；有效判断 ${research.signals.filter((s) => s.claim.status === "active").length} 个；台账 ${ledger.length} 条（已结算 ${ledger.filter((e) => e.resolved).length}）`);
  log(`  数据截止：高频 ${asOfDate}，月度评分 ${asOfMonth}`);
  log(`  当前象限：${regime.current.quadrantLabel}（增长 Z ${regime.current.growthZ} / 价格 Z ${regime.current.priceZ} / 综合 ${regime.current.compositeScore}）`);
  log(`  校验：${validation.checks.length} 项通过，${validation.warnings.length} 条警告`);
  for (const w of validation.warnings) log(`    - ${w}`);
  log(`  输出：data/macro-china.json（${(datasetJson.length / 1024).toFixed(0)} KB）`);
}

main().catch((error) => {
  console.error("[MacroChina] 同步异常：", error);
  process.exit(1);
});
