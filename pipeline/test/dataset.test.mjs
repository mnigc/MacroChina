import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSeries } from "../transforms/series.mjs";
import {
  computeNonOverlappingBacktest,
  evaluateFalsifier,
  greedyNonOverlappingIndices,
  isConfirmedMonthEnd,
} from "../transforms/research.mjs";
import { buildMonthlyDeltasFromYtd, buildMonthlyFlowsFromReports, parseReportText } from "../sources/pbc.mjs";
import { parseMofPeriodFromTitle, parseMofReportText } from "../sources/mof.mjs";
import { combineWeightedZ } from "../transforms/series.mjs";
import { applyQuadrantHysteresis, quadrantForAxes } from "../transforms/scores.mjs";
import { SIGNAL_MAP } from "../research-config.mjs";
import { addMonths } from "../lib/dates.mjs";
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
  assert.equal(INDICATORS.length, 56);
  for (const ind of INDICATORS) {
    for (const input of ind.inputs ?? []) assert.ok(INDICATOR_MAP[input], `${ind.id} 的输入 ${input} 未注册`);
  }
});

test("数据产品契约：56 个指标、研究域归属完整、无未来日期、评分完整", () => {
  const file = path.join(ROOT, "data", "macro-china.json");
  if (!fs.existsSync(file)) {
    assert.fail("缺少 data/macro-china.json，请先运行 npm run sync");
  }
  const ds = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.equal(ds.indicators.length, INDICATORS.length);
  assert.equal(ds.indicators.length, 56);
  // tierCounts 仅作历史元数据统计保留，不再要求三层非零或固定比例
  assert.equal(Object.values(ds.meta.tierCounts).reduce((a, b) => a + b, 0), ds.indicators.length);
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
    if (ind.frequency === "monthly") {
      assert.ok(ind.latestDate.endsWith("-01"), `${ind.id} 月度日期格式异常`);
    }
    if (ind.inputs?.length) {
      assert.ok(!ind.tier || ["featured", "special", "synthetic"].includes(ind.tier), "历史 tier 字段取值合法");
    }
  }
  // 社融序列已由人民银行差分增量连续续接：社融增量、信用脉冲、信用动量与社融-M2 均不应再滞后
  for (const id of ["sf_increment", "credit_impulse", "credit_momentum", "sf_m2_scissors"]) {
    const ind = ds.indicators.find((i) => i.id === id);
    assert.equal(ind.stale, false, `${id} 不应标记 stale`);
    assert.ok(ind.latestDate >= `${ds.meta.asOfMonth}-01`, `${id} 最新月份应达到官方数据月`);
  }
  // 新接入的 MOF 财政支出/土地出让与 PBoC 中长贷、Shibor 不应标记为滞后失效，FCI 不得出现信用脉冲未发布月的伪点
  for (const id of ["fiscal_exp_yoy", "land_revenue_yoy", "household_mlt_loan", "corp_mlt_loan", "shibor_1w", "shibor_3m"]) {
    const ind = ds.indicators.find((i) => i.id === id);
    assert.ok(ind && !ind.stale, `${id} 应存在且非 stale`);
  }
  const fci = ds.indicators.find((i) => i.id === "fci");
  assert.ok(fci.latestDate <= `${ds.meta.asOfMonth}-01`, `FCI 末月 ${fci.latestDate} 不应晚于官方数据月 ${ds.meta.asOfMonth}`);
  // 社融增量近 24 个月必须逐月连续，不允许任何断月或单点跳接
  const sfInc = ds.indicators.find((i) => i.id === "sf_increment");
  const tail = sfInc.history.slice(-24).map(([d]) => d.slice(0, 7));
  for (let i = 1; i < tail.length; i++) {
    assert.equal(tail[i], addMonths(tail[i - 1], 1), `sf_increment 月份不连续：${tail[i - 1]} -> ${tail[i]}`);
  }
  // 商务部与央行差分重叠月份对账误差应在四舍五入精度内（±100~150 亿元）
  const splice = ds.meta.sfSplice;
  assert.ok(splice && splice.extendedMonths.length >= 1, "应存在央行差分续接月份");
  if (splice.crossCheckOverlapCount > 0) {
    assert.ok(splice.crossCheckMaxDiffYi <= 150, `重叠月对账偏差过大：${splice.crossCheckMaxDiffYi} 亿元`);
  }
});

test("央行报告解析与差分：兼容前两个月/年末/季度表述，不跨缺口造单月", () => {
  const htmlOf = (inner) => `<html><body>${inner}</body></html>`;
  const texts = [
    ["2026年5月金融统计数据报告", "2026年5月末社会融资规模存量为458.81万亿元，同比增长7.7%。", "前五个月社会融资规模增量累计为20.84万亿元", null],
    ["2026年4月金融统计数据报告", "2026年4月末社会融资规模存量为456.89万亿元，同比增长7.8%。", "前四个月社会融资规模增量累计为15.45万亿元", null],
    ["2026年一季度金融统计数据报告", "2026年3月末社会融资规模存量为456.46万亿元，同比增长7.9%。", "一季度社会融资规模增量累计为14.83万亿元", null],
    ["2026年2月金融统计数据报告", "2026年2月末社会融资规模存量为451.40万亿元，同比增长8.2%。", "前两个月社会融资规模增量累计为9.6万亿元", null],
    ["2026年1月金融统计数据报告", "2026年1月末社会融资规模存量为449.11万亿元，同比增长8.2%。", "1月份社会融资规模增量为7.22万亿元", null],
    ["2025年金融统计数据报告", "2025年末社会融资规模存量为442.12万亿元，同比增长8.3%。", "全年社会融资规模增量累计为35.6万亿元", null],
  ];
  const reports = texts
    .map(([title, s1, s2]) =>
      parseReportText(htmlOf(`<p>${title}</p><p>初步统计，${s1}</p><p>初步统计，2026年${s2}。</p>`), {
        title,
        url: "https://example.test",
      }),
    )
    .filter(Boolean);
  assert.equal(reports.length, 6);
  const dec2025 = reports.find((r) => r.year === 2025 && r.month === 12);
  assert.ok(dec2025 && dec2025.sfStock === 442.12 && dec2025.sfStockYoy === 8.3, "年报年末表述应解析正确");
  assert.equal(dec2025.sfIncrementYtd, 35.6);

  const flows = buildMonthlyFlowsFromReports(reports);
  // 没有 2025-12 之外的上年 11 月 YTD，但 2026 年 1 月有直接单月值、2–5 月相邻差分
  assert.deepEqual(flows, [
    ["2026-01-01", 72200],
    ["2026-02-01", 23800],
    ["2026-03-01", 52300],
    ["2026-04-01", 6200],
    ["2026-05-01", 53900],
  ]);

  // 缺 2 月累计值时，3 月不能拿 3 月 YTD 减 1 月 YTD 硬凑
  const gapFlows = buildMonthlyFlowsFromReports(reports.filter((r) => r.month !== 2 && r.month !== 5 && r.year === 2026));
  assert.ok(!gapFlows.some(([d]) => d === "2026-03-01"), "跨缺口差分必须被拒绝");
});


test("MOF 解析：标题累计期、亿元同比/比上年、增长下降零增长与土地出让双格式", () => {
  assert.deepEqual(parseMofPeriodFromTitle("2026年1-11月财政收支情况"), { year: 2026, month: 11, exactTitle: true });
  assert.equal(parseMofPeriodFromTitle("2026年1-2月财政收支情况").month, 2);
  assert.equal(parseMofPeriodFromTitle("2026年一季度财政收支情况").month, 3);
  assert.equal(parseMofPeriodFromTitle("2025年财政收支情况").month, 12);
  assert.equal(parseMofPeriodFromTitle("2025年全国政府采购简要情况"), null);

  const html1 = `<html><body>
    <p>（一）一般公共预算收入情况。1- 11 月，全国一般公共预算收入 209592 亿元，同比增长 4.5%。</p>
    <p>（二）一般公共预算支出情况。1- 11 月累计，全国一般公共预算支出 250293 亿元，同比增长 0.7%。</p>
    <p>其中，国有土地使用权出让收入 22557 亿元，同比下降 22.5%；国有土地使用权出让收入相关支出 31275 亿元，同比下降 18.7%。</p>
    <p>（二）政府性基金预算支出情况。1-11 月累计，全国政府性基金预算支出 80004 亿元，同比下降 13.2%。</p>
  </body></html>`;
  const p1 = parseMofReportText(html1);
  assert.equal(p1.bodyEndMonth, 11);
  assert.equal(p1.expenditureYoy, 0.7);
  assert.equal(p1.landRevenueYoy, -22.5, "不得误取土地出让收入相关支出");
  assert.equal(p1.govFundExpYoy, -13.2);

  const htmlAnnual = `<p>（二）一般公共预算支出情况。2025年，全国一般公共预算支出287395亿元，比上年增长1%。</p><p>其中土地出让收入同比增长3.1%。</p>`;
  const p2 = parseMofReportText(htmlAnnual);
  assert.equal(p2.expenditureYoy, 1);
  assert.equal(p2.landRevenueYoy, 3.1);

  const htmlZero = `<p>一般公共预算支出情况。1—2月累计，全国一般公共预算支出40000亿元，同比零增长。</p>`;
  assert.equal(parseMofReportText(htmlZero).expenditureYoy, 0);
  assert.equal(parseMofReportText(htmlZero).bodyEndMonth, 2);
});

test("中长贷还原：无社融章节报告仍保留贷款、万亿元与亿元混算与负增长、不跨缺口", () => {
  const html = (hhSeg, corpSeg) =>
    `<p>8月末，广义货币(M2)余额331.98万亿元，同比增长8.8%。</p><p>住户贷款增加7110亿元，其中，短期贷款减少3725亿元，中长期贷款${hhSeg}；企（事）业单位贷款增加12.22万亿元，其中，短期贷款增加3.82万亿元，中长期贷款${corpSeg}，票据融资增加8778亿元；非银行业金融机构贷款增加1227亿元。</p>`;
  const rAug = parseReportText(html("增加1.08万亿元", "增加7.38万亿元"), { title: "2025年8月金融统计数据报告" });
  assert.ok(rAug && rAug.sfStock === null, "不含社融的报告应保留且 sfStock=null");
  assert.equal(rAug.hhMltYtdYi, 10800);
  assert.equal(rAug.corpMltYtdYi, 73800);
  const rNov = parseReportText(html("减少1658亿元", "增加8.49万亿元"), { title: "2026年11月金融统计数据报告" });
  assert.equal(rNov.hhMltYtdYi, -1658, "中长期贷款减少应解析为负亿元值");

  const fake = [
    { year: 2026, month: 1, hh: 40000 },
    { year: 2026, month: 3, hh: 48000 }, // 缺 2 月累计 → 3 月不得跨缺口差分
    { year: 2026, month: 4, hh: 52000 },
  ];
  const deltas = buildMonthlyDeltasFromYtd(fake, "hh");
  assert.deepEqual(deltas, [["2026-01-01", 40000], ["2026-04-01", 4000]]);
});

test("合成权重覆盖门槛与象限滞回缓冲带", () => {
  assert.equal(combineWeightedZ([[1, 0.5], [null, 0.5]], 0.6), null, "50% 覆盖低于 60% 门槛应返回 null");
  assert.equal(combineWeightedZ([[1, 0.5], [2, 0.5]], 0.6), 1.5);
  assert.ok(Math.abs(combineWeightedZ([[1, 0.65], [null, 0.35]], 0.6) - 1) < 1e-9, "65% 覆盖达门槛时按可用权重归一化");

  assert.equal(quadrantForAxes(0.1, -0.1), "recovery");
  assert.equal(applyQuadrantHysteresis(-0.1, -0.1, "recovery", 0.2), "recovery", "增长轴 -0.1 未跌破 -0.2 缓冲带应维持复苏");
  assert.equal(applyQuadrantHysteresis(-0.25, -0.1, "recovery", 0.2), "slowdown", "增长轴跌破 -0.2 确认切换");
  assert.equal(applyQuadrantHysteresis(0.1, -0.1, "slowdown", 0.2), "slowdown", "反向穿越未越过 +0.2 缓冲带维持低通胀放缓");
  assert.equal(applyQuadrantHysteresis(0.22, 0.25, "slowdown", 0.2), "reflation");
});

test("月末收盘确认：月中不视为月末，最后一个交易日收盘才算确认", () => {
  const cal = ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31"];
  assert.equal(isConfirmedMonthEnd("2026-12-29", ["2026-12-28", "2026-12-29"]), false, "12-29 后仍有 12-30/12-31 工作日，非月末");
  assert.equal(isConfirmedMonthEnd("2026-12-29", cal), false);
  assert.equal(isConfirmedMonthEnd("2026-12-31", cal), true, "12-31 收盘后为月末确认");
  // 2026-05-31 为周日，最后交易日为 5-29（周五）
  const mayCal = ["2026-05-27", "2026-05-28", "2026-05-29"];
  assert.equal(isConfirmedMonthEnd("2026-05-29", mayCal), true, "月末最后一天为周末时，周五收盘即月末确认");
  assert.equal(isConfirmedMonthEnd("2026-05-28", mayCal), false);
});


test("回测抽样与方向一致性：贪心非重叠、非状态补集 t、均值差与 t 同号", () => {
  // 贪心非重叠：缺信号月份自动顺延，但相邻入选间隔恒 ≥ h；相位偏移产生不同抽样起点
  assert.deepEqual(greedyNonOverlappingIndices([0, 1, 2, 3, 4, 5, 6], 3, 0), [0, 3, 6]);
  assert.deepEqual(greedyNonOverlappingIndices([0, 1, 2, 3, 4, 5, 6], 3, 1), [1, 4]);
  assert.deepEqual(greedyNonOverlappingIndices([0, 5, 6, 7, 12], 3, 0), [0, 5, 12], "跳过的月份不应触发跨缺口硬凑或重叠");

  // h=1 时贪心选中全部月份，可精确构造均值与中位数方向相反：A 组 [-5,-5,-5,-5,40,40] 重复（30 个：中位 -5、均值 +10）
  const exactCands = [];
  const valsA = [-5, -5, -5, -5, 40, 40];
  for (let i = 0; i < 30; i++) exactCands.push({ mi: i * 2, state: "A", ret: valsA[i % 6] });
  for (let i = 0; i < 30; i++) exactCands.push({ mi: i * 2 + 1, state: "B", ret: [0.2, -0.1, 0.1][i % 3] });
  exactCands.sort((a, b) => a.mi - b.mi);
  const bt1 = computeNonOverlappingBacktest(exactCands, 1, ["A", "B"], 10);
  const m1A = bt1.states.A;
  assert.equal(m1A.n, 30);
  assert.ok(m1A.median < 0 && m1A.mean > 0, "构造样本应满足中位为负、均值为正");
  assert.equal(m1A.direction, 1, "方向必须由均值差决定，不再随中位数判负");
  assert.ok(m1A.t > 0 && m1A.diffMean > 0, "t 与均值差必须与方向同号");
  assert.equal(m1A.n + m1A.complement.n, bt1.baseline.n, "h=1 下条件与补集划分全部样本");

  // h=3 非重叠抽样：60 个连续月份代表相位基线恰为 20 个，且补集/方向符号恒自洽
  const bt = computeNonOverlappingBacktest(exactCands, 3, ["A", "B"], 10);
  assert.equal(bt.baseline?.n, 20, "h=3 在 60 个连续月份上每个相位基线样本应为 20 个");
  assert.ok(bt.phaseInfo && bt.phaseInfo.nPhases === 3 && bt.phaseInfo.repPhase >= 0 && bt.phaseInfo.repPhase < 3);
  for (const m of Object.values(bt.states)) {
    assert.equal(m.n + m.complement.n, bt.baseline.n, "条件组与补集必须构成代表相位样本的精确互斥划分");
    assert.equal(Math.sign(m.direction), Math.sign(m.diffMean));
    assert.equal(Math.sign(m.direction), Math.sign(m.t));
  }
});

test("代码化 falsifier：台账结算门槛、命中率与方向调整超额的组合判定", () => {
  const spec = { minSettled: 4, minHitRate: 50, minAvgExcess: 0 };
  const mk = (i, ret, dir, bench, hit) => ({
    signalId: "s1",
    resolved: true,
    returnPct: ret,
    direction: dir,
    benchmarkMean: bench,
    benchmarkMedian: bench,
    hit,
  });
  assert.equal(evaluateFalsifier({ spec, signalId: "s1", ledger: [] }).status, "accumulating");
  const two = [mk(1, -5, 1, 0, false), mk(2, -3, 1, 0, false)];
  assert.equal(evaluateFalsifier({ spec, signalId: "s1", ledger: two }).status, "accumulating", "不足 4 笔不做失效判定");

  const fourBad = [mk(1, -5, 1, 0, false), mk(2, -3, -1, 0, false), mk(3, -4, 1, 0, false), mk(4, -2, -1, 0, false)];
  assert.equal(evaluateFalsifier({ spec, signalId: "s1", ledger: fourBad }).status, "breached");

  const fourGood = [mk(1, 5, 1, 0, true), mk(2, -1, 1, -2, true), mk(3, -3, -1, 0, true), mk(4, 2, 1, 0, true)];
  assert.equal(evaluateFalsifier({ spec, signalId: "s1", ledger: fourGood }).status, "pass");

  // 3 小赢 1 大亏：命中率 75% ≥ 50%，但方向调整平均超额为负 → 仅超额一项不满足，记 warning
  const skewed = [mk(1, 0.1, 1, 0, true), mk(2, 0.1, 1, 0, true), mk(3, 0.1, 1, 0, true), mk(4, -10, 1, 0, false)];
  assert.equal(evaluateFalsifier({ spec, signalId: "s1", ledger: skewed }).status, "warning");
});

test("研究域与回测契约：信号、基线、非重叠样本、台账、事件研究", () => {
  const file = path.join(ROOT, "data", "research.json");
  if (!fs.existsSync(file)) assert.fail("缺少 data/research.json，请先运行 npm run sync");
  const r = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.equal(r.meta.domains.length, 6);
  assert.equal(r.signals.length, 12);
  assert.ok(r.meta.assets.length >= 8);
  assert.ok(r.meta.notes.length >= 4);
  assert.deepEqual(r.meta.horizons, [1, 3, 6], "12M 非重叠年度窗口不足 10 个，检验期限应收敛为 1/3/6M");
  assert.equal(r.meta.assets.find((a) => a.id === "csi300")?.name.includes("ETF"), true, "权益回测资产应为 ETF 全收益代理");
  assert.ok(r.assetStats.csi300.endDate.startsWith(r.meta.asOfDate.slice(0, 7)), "资产回测序列不应停留在旧缓存月份");

  for (const s of r.signals) {
    assert.ok(s.states.length >= 2, `${s.id} 状态不足`);
    assert.ok(s.claim && typeof s.claim.text === "string" && s.claim.text.length > 8, `${s.id} 缺少判断文本`);
    assert.ok(s.claim.falsifier && s.claim.falsifier.length > 8, `${s.id} 缺少失效条件`);
    assert.ok(s.falsifierSpec && s.claim.falsifierStatus, `${s.id} 缺少 falsifier 代码规则与状态`);
    assert.equal(s.claim.falsifierStatus.status, evaluateFalsifier({ spec: s.falsifierSpec, ledger: r.ledger, signalId: s.id }).status);
    if (s.current) {
      const maxMonth = s.lagMonths === 0 ? r.meta.asOfDate.slice(0, 7) : r.meta.asOfMonth;
      assert.ok(s.current.dataMonth <= maxMonth, `${s.id} 数据月晚于数据截止月`);
      assert.ok(s.current.asOfMonth >= s.current.dataMonth, `${s.id} 信号月早于数据月`);
    }
    // 每个信号都必须有回测矩阵，且样本不足 10 时不得标记为 enough
    for (const [assetId, byH] of Object.entries(s.backtests)) {
      for (const [h, cell] of Object.entries(byH)) {
        assert.ok(Number(h) !== 12, `${s.id}/${assetId} 不应输出 12M 检验格`);
        if (cell.baseline) {
          assert.ok(cell.baseline.n > 0, `${s.id}/${assetId}/${h} 基线无样本`);
        }
        for (const [stateId, m] of Object.entries(cell.states)) {
          assert.equal(m.enough, m.n >= r.meta.minSamples, `${s.id}/${assetId}/${h}/${stateId} enough 标记错误`);
          if (m.baseline) assert.ok(m.n <= m.baseline.n, `${s.id} 条件样本不应超过基线样本`);
          assert.ok(m.complement, `${s.id} 缺少补集指标`);
          assert.equal(m.n + m.complement.n, m.baseline.n, `${s.id} 条件组与补集应精确划分代表相位样本`);
          if (m.t !== null && m.t !== undefined && m.diffMean && m.t !== 0) {
            // t 与均值差共用同一分子 m1-m2，但 t 为 0.00 时属四舍五入到零的统计不显著情形，不判符号冲突
            assert.ok(Math.sign(m.t) === Math.sign(m.diffMean), `${s.id} t 与均值差方向不一致`);
            assert.equal(Math.sign(m.direction || 0), Math.sign(m.diffMean), `${s.id} direction 与均值差方向不一致`);
          }
        }
      }
    }
  }

  // 非重叠：每个“信号 × 资产 × 持有期”的样本数不应超过月份跨度 / 持有期 + 1
  const sample = r.signals.find((s) => s.id === "fci_state");
  const cell = sample.backtests.csi300["3"];
  assert.ok(cell.baseline.n <= 40, "3 个月持有期样本应受非重叠抽样约束");

  // 事件研究路径长度 = 窗口长度（66），含标准误 se 与有效样本数 count
  const ev = r.signals.find((s) => s.id === "credit_impulse_dir").events;
  assert.ok(ev && ev.csi300, "缺少事件研究");
  for (const byState of Object.values(ev.csi300)) {
    assert.equal(byState.avg.length, 66);
    assert.equal(byState.se.length, 66);
    assert.equal(byState.count.length, 66);
  }

  // 台账：非月末确认日可以为空；每条记录必须有固定失效条件与基准、不得事后补录历史月份或月中提前结算
  assert.ok(Array.isArray(r.ledger), "台账必须为数组");
  for (const e of r.ledger) {
    const sig = SIGNAL_MAP[e.signalId];
    assert.ok(sig, `${e.id} 信号未定义`);
    assert.ok(e.falsifier && e.falsifier.length > 8);
    assert.ok(Number.isFinite(e.benchmarkMean ?? e.benchmarkMedian), `${e.id} 缺少结算基准`);
    assert.equal(e.dataMonth, addMonths(e.asOfMonth, -sig.lagMonths), `${e.id} 数据月与信号滞后规则不一致`);
    assert.ok(e.createdAt.slice(0, 7) <= e.asOfMonth, `${e.id} 存在事后补录（创建月份晚于信号月）`);
    if (e.entryDate) assert.ok(e.entryDate.slice(0, 7) > e.asOfMonth, `${e.id} 入场日必须在信号月末之后`);
    if (e.resolved) {
      assert.ok(Number.isFinite(e.returnPct) && typeof e.hit === "boolean", `${e.id} 结算信息不完整`);
      assert.equal(e.resolveDate?.slice(0, 7), addMonths(e.asOfMonth, e.horizonMonths), `${e.id} 结算日期不在到期月末`);
    }
  }
});
