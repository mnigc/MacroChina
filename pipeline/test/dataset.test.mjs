import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSeries } from "../transforms/series.mjs";
import { INDICATOR_MAP, INDICATORS } from "../registry.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

function emptyMacro() {
  return {
    RPT_ECONOMY_GDP: [],
    RPT_ECONOMY_CPI: [],
    RPT_ECONOMY_PPI: [],
    RPT_ECONOMY_PMI: [],
    RPT_ECONOMY_CURRENCY_SUPPLY: [],
    RPT_ECONOMY_RMB_LOAN: [],
    RPT_ECONOMY_INDUS_GROW: [],
    RPT_ECONOMY_ASSET_INVEST: [],
    RPT_ECONOMY_TOTAL_RETAIL: [],
    RPT_ECONOMY_CUSTOMS: [],
    RPT_ECONOMY_GOLD_CURRENCY: [],
    RPT_ECONOMY_INCOME: [],
    RPT_ECONOMY_FAITH_INDEX: [],
  };
}

test("派生逻辑：GDP 名义同比、平减指数代理、固投累计同比、房价扩散", () => {
  const macro = emptyMacro();
  macro.RPT_ECONOMY_GDP = [
    { REPORT_DATE: "2025-03-01", DOMESTICL_PRODUCT_BASE: 100, SUM_SAME: 5.0 },
    { REPORT_DATE: "2025-06-01", DOMESTICL_PRODUCT_BASE: 220, SUM_SAME: 5.0 },
    { REPORT_DATE: "2026-03-01", DOMESTICL_PRODUCT_BASE: 104, SUM_SAME: 4.0 },
    { REPORT_DATE: "2026-06-01", DOMESTICL_PRODUCT_BASE: 231, SUM_SAME: 4.5 },
  ];
  macro.RPT_ECONOMY_ASSET_INVEST = [
    { REPORT_DATE: "2025-02-01", BASE_ACCUMULATE: 100 },
    { REPORT_DATE: "2025-03-01", BASE_ACCUMULATE: 160 },
    { REPORT_DATE: "2026-02-01", BASE_ACCUMULATE: 90 },
    { REPORT_DATE: "2026-03-01", BASE_ACCUMULATE: 152 },
  ];
  const housePrices = [
    { REPORT_DATE: "2026-11-01", FIRST_COMHOUSE_SEQUENTIAL: 101, FIRST_COMHOUSE_SAME: 98 },
    { REPORT_DATE: "2026-11-01", FIRST_COMHOUSE_SEQUENTIAL: 99.5, FIRST_COMHOUSE_SAME: 96 },
    { REPORT_DATE: "2026-11-01", FIRST_COMHOUSE_SEQUENTIAL: 100, FIRST_COMHOUSE_SAME: 100 },
    { REPORT_DATE: "2026-11-01", FIRST_COMHOUSE_SEQUENTIAL: null, FIRST_COMHOUSE_SAME: null },
  ];
  const { series } = buildSeries({
    macro,
    market: { klines: {}, yields: {} },
    social: [],
    housePrices,
    pbcAnchor: null,
  });

  // 2026Q1 名义同比 = 104/100 - 1 = 4.0%；平减指数代理 = 4.0 - 4.0 = 0
  const q1 = series.gdp_nominal_yoy.find(([d]) => d === "2026-03-01");
  assert.equal(q1[1], 4);
  assert.equal(series.gdp_deflator.find(([d]) => d === "2026-03-01")[1], 0);
  // 2026Q2 名义同比 = 231/220 - 1 = 5.0%；平减 = 5.0 - 4.5 = 0.5
  assert.equal(series.gdp_nominal_yoy.find(([d]) => d === "2026-06-01")[1], 5);
  assert.equal(series.gdp_deflator.find(([d]) => d === "2026-06-01")[1], 0.5);

  // 固投累计同比：2026-02 = 90/100 - 1 = -10%；2026-03 = 152/160 - 1 = -5%
  assert.equal(series.fai_yoy.find(([d]) => d === "2026-02-01")[1], -10);
  assert.equal(series.fai_yoy.find(([d]) => d === "2026-03-01")[1], -5);

  // 房价扩散：3 个有效城市中 1 个上涨 = 33.33%；同比均值 = (98+96+100)/3 - 100 = -2%
  assert.equal(series.house_price_diffusion[0][1], 33.33);
  assert.equal(series.house_price_yoy_avg[0][1], -2);
});

test("注册表：指标 ID 唯一且合成指标输入均已注册", () => {
  const ids = INDICATORS.map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(INDICATORS.length, 50);
  for (const ind of INDICATORS) {
    for (const input of ind.inputs ?? []) assert.ok(INDICATOR_MAP[input], `${ind.id} 的输入 ${input} 未注册`);
  }
});

test("数据产品契约：50 个指标、三层覆盖、无未来日期、评分完整", () => {
  const file = path.join(ROOT, "data", "macro-china.json");
  if (!fs.existsSync(file)) {
    assert.fail("缺少 data/macro-china.json，请先运行 npm run sync");
  }
  const ds = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.equal(ds.indicators.length, 50);
  assert.deepEqual(ds.meta.tierCounts, { featured: 19, special: 9, synthetic: 22 });
  assert.equal(ds.meta.validation.ok, true);
  assert.ok(ds.meta.pbcAnchor && ds.meta.pbcAnchor.sfStock > 0);
  assert.ok(ds.regime.history.length >= 24);
  assert.ok(ds.narratives.headline.length > 10);
  assert.ok(ds.narratives.sections.risk.text.includes("不构成投资建议"));
  // 每个指标必须归属一个研究域
  const domainIds = new Set(ds.meta.domains.map((d) => d.id));
  for (const ind of ds.indicators) {
    assert.ok(domainIds.has(ind.domain), `${ind.id} 缺少有效研究域`);
    assert.ok(ind.role, `${ind.id} 缺少角色`);
  }

  for (const ind of ds.indicators) {
    assert.ok(ind.history.length > 0, `${ind.id} 无历史`);
    assert.ok(ind.latestDate <= ds.meta.asOfDate, `${ind.id} 最新日期超过截止日`);
    let prev = "";
    for (const [d, v] of ind.history) {
      assert.ok(d > prev, `${ind.id} 日期未升序`);
      assert.ok(Number.isFinite(v), `${ind.id} 非数值`);
      prev = d;
    }
    if (ind.frequency === "monthly" && ind.tier !== "synthetic") {
      assert.ok(ind.latestDate.endsWith("-01"), `${ind.id} 月度日期格式异常`);
    }
  }
  // 更新滞后的指标必须被显式标记；信用脉冲与社融-M2 由人民银行锚点补到最新月份，不应再标记 stale
  assert.equal(ds.indicators.find((i) => i.id === "sf_increment").stale, true, "sf_increment 应标记 stale");
  for (const id of ["credit_impulse", "sf_m2_scissors"]) {
    const ind = ds.indicators.find((i) => i.id === id);
    assert.equal(ind.stale, false, `${id} 不应标记 stale`);
    assert.ok(ind.latestDate >= `${ds.meta.asOfMonth}-01`, `${id} 应已由官方锚点补到最新月份`);
  }
});


test("研究域与回测契约：信号、基线、非重叠样本、台账、事件研究", () => {
  const file = path.join(ROOT, "data", "research.json");
  if (!fs.existsSync(file)) assert.fail("缺少 data/research.json，请先运行 npm run sync");
  const r = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.equal(r.meta.domains.length, 6);
  assert.equal(r.signals.length, 12);
  assert.ok(r.meta.assets.length >= 8);
  assert.ok(r.meta.notes.length >= 4);

  for (const s of r.signals) {
    assert.ok(s.states.length >= 2, `${s.id} 状态不足`);
    assert.ok(s.claim && typeof s.claim.text === "string" && s.claim.text.length > 8, `${s.id} 缺少判断文本`);
    assert.ok(s.claim.falsifier && s.claim.falsifier.length > 8, `${s.id} 缺少失效条件`);
    if (s.current) {
      const maxMonth = s.lagMonths === 0 ? r.meta.asOfDate.slice(0, 7) : r.meta.asOfMonth;
      assert.ok(s.current.dataMonth <= maxMonth, `${s.id} 数据月晚于数据截止月`);
      assert.ok(s.current.asOfMonth >= s.current.dataMonth, `${s.id} 信号月早于数据月`);
    }
    // 每个信号都必须有回测矩阵，且样本不足 10 时不得标记为 enough
    for (const [assetId, byH] of Object.entries(s.backtests)) {
      for (const [h, cell] of Object.entries(byH)) {
        if (cell.baseline) {
          assert.ok(cell.baseline.n > 0, `${s.id}/${assetId}/${h} 基线无样本`);
        }
        for (const [stateId, m] of Object.entries(cell.states)) {
          assert.equal(m.enough, m.n >= r.meta.minSamples, `${s.id}/${assetId}/${h}/${stateId} enough 标记错误`);
          if (m.baseline) assert.ok(m.n <= m.baseline.n, `${s.id} 条件样本不应超过基线样本`);
        }
      }
    }
  }

  // 非重叠：每个“信号 × 资产 × 持有期”的样本数不应超过月份跨度 / 持有期 + 1
  const sample = r.signals.find((s) => s.id === "fci_state");
  const cell = sample.backtests.csi300["3"];
  assert.ok(cell.baseline.n <= 40, "3 个月持有期样本应受非重叠抽样约束");

  // 事件研究路径长度 = 窗口长度（66）
  const ev = r.signals.find((s) => s.id === "credit_impulse_dir").events;
  assert.ok(ev && ev.csi300, "缺少事件研究");
  for (const byState of Object.values(ev.csi300)) {
    assert.equal(byState.avg.length, 66);
  }

  // 台账：每条记录必须有固定失效条件与基准，已结算条目必须有收益与命中结果
  assert.ok(Array.isArray(r.ledger) && r.ledger.length > 0, "台账为空");
  for (const e of r.ledger) {
    assert.ok(e.falsifier && e.falsifier.length > 8);
    assert.ok(Number.isFinite(e.benchmarkMedian), `${e.id} 缺少基线中位数`);
    if (e.resolved) {
      assert.ok(Number.isFinite(e.returnPct) && typeof e.hit === "boolean", `${e.id} 结算信息不完整`);
    }
  }
});
