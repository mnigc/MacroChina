import { round } from "../lib/stats.mjs";
import { REGIME_QUADRANTS } from "../registry.mjs";

function bandNote(cur) {
  return cur.quadrantRaw && cur.quadrantRaw !== cur.quadrant
    ? `滞回缓冲说明：本月增长 Z（${fmt(cur.growthZ, 2, true)}）与价格 Z（${fmt(cur.priceZ, 2, true)}）虽按零线阈值落入「${REGIME_QUADRANTS[cur.quadrantRaw]?.label ?? cur.quadrantRaw}」，但相对上一确认象限未反向突破 ±0.2σ 缓冲带，故延续当前象限（轴附近 Z 值允许略低于或略高于零）。`
    : "";
}
function stagStructureNote(cur) {
  if (cur.quadrant !== "stagflation" || !Number.isFinite(cur.cpiZ) || !Number.isFinite(cur.ppiZ)) return "";
  return cur.ppiZ > cur.cpiZ + 0.4
    ? `价格结构提示：PPI Z（${fmt(cur.ppiZ, 2)}）明显高于 CPI Z（${fmt(cur.cpiZ, 2)}），价格温度偏高主要由上游工业品价格拉动、终端 CPI 温和，更偏成本端价格冲击而非全面需求过热。`
    : `价格结构提示：CPI Z（${fmt(cur.cpiZ, 2)}）与 PPI Z（${fmt(cur.ppiZ, 2)}）共同作用，终端消费价格对价格温度贡献相对突出。`;
}

function fmt(value, digits = 1, withSign = false) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const s = Number(value).toFixed(digits);
  return withSign && value > 0 ? `+${s}` : s;
}

function toneOf(score) {
  if (score >= 52) return "positive";
  if (score <= 48) return "negative";
  return "neutral";
}

function strengthLabel(score, strong, neutral, weak) {
  if (score >= 52) return strong;
  if (score <= 48) return weak;
  return neutral;
}

/**
 * 规则驱动的自动叙述。所有句子由最新数据与模型结果生成，不做因果推断。
 * @param {Record<string, any>} map 指标 id → 富化后的指标对象
 * @param {{regime: any, pbcAnchor: any, asOfMonth: string, asOfDate: string}} ctx
 */
export function buildNarratives(map, ctx) {
  const { regime, pbcAnchor, asOfMonth } = ctx;
  const cur = regime.current;
  const I = (id) => map[id];
  const gdp = I("gdp_yoy");
  const pmi = I("pmi_mfg");
  const pmiN = I("pmi_nonmfg");
  const va = I("indus_va_yoy");
  const retail = I("retail_yoy");
  const fai = I("fai_yoy");
  const cpi = I("cpi_yoy");
  const ppi = I("ppi_yoy");
  const deflator = I("gdp_deflator");
  const hpDiff = I("house_price_diffusion");
  const hpYoy = I("house_price_yoy_avg");
  const m2 = I("m2_yoy");
  const m1 = I("m1_yoy");
  const loan = I("rmb_loan_new");
  const sfInc = I("sf_increment");
  const impulse = I("credit_impulse");
  const scissors = I("m1_m2_scissors");
  const sfM2 = I("sf_m2_scissors");
  const exportsI = I("exports_yoy");
  const importsI = I("imports_yoy");
  const balance = I("trade_balance");
  const fx = I("fx_reserves");
  const usdcnh = I("usdcnh");
  const y10 = I("cgb_10y");
  const spread = I("term_spread");
  const realRate = I("real_rate_10y");
  const shibor1w = I("shibor_1w");
  const rebar = I("rebar_futures");
  const iron = I("iron_ore_futures");
  const copper = I("copper_futures");
  const fiscal = I("fiscal_revenue_yoy");
  const confidence = I("consumer_confidence");

  const q = REGIME_QUADRANTS[cur.quadrant];
  const pbcStockYoy = pbcAnchor?.sfStockYoy ?? null;
  const pbcSpread =
    pbcAnchor?.sfStockYoy !== null && pbcAnchor?.m2Yoy !== null
      ? round(pbcAnchor.sfStockYoy - pbcAnchor.m2Yoy, 2)
      : null;

  const growthWord = strengthLabel(cur.growthScore, "增长动能偏强", "增长动能中性", "增长动能偏弱");
  const priceWord = strengthLabel(cur.priceScore, "价格温度偏高", "价格温度中性", "价格温度偏冷");
  const creditWord = strengthLabel(cur.creditScore, "信用条件偏宽", "信用条件中性", "信用条件偏紧");
  const externalWord = strengthLabel(cur.externalScore, "外部环境偏强", "外部环境中性", "外部环境偏弱");
  const liquidityWord = strengthLabel(cur.liquidityScore, "政策流动性偏松", "政策流动性中性", "政策流动性偏紧");

  const [year, month] = asOfMonth.split("-");
  const monthLabel = `${Number(year)} 年 ${Number(month)} 月`;
  const headline = `${monthLabel}：${growthWord}、${priceWord}，周期象限落在「${q.label}」`;

  const gdpQuarter = `第 ${Math.ceil(Number(gdp.latestDate.slice(5, 7)) / 3)} 季度`;
  const factorScores = [cur.growthScore, cur.priceScore, cur.creditScore, cur.externalScore, cur.liquidityScore];
  const maxScore = Math.max(...factorScores);
  const minScore = Math.min(...factorScores);
  const extRank =
    cur.externalScore === maxScore ? "最强" : cur.externalScore === minScore ? "最弱" : "居中";
  const commPcts = [rebar.percentile, iron.percentile, copper.percentile].filter((v) => v !== null);
  const commLow = commPcts.length === 3 && commPcts.every((v) => v < 30);
  const commHigh = commPcts.length === 3 && commPcts.every((v) => v > 70);
  const commPosition = commLow ? "整体处于历史偏低分位" : commHigh ? "整体处于历史偏高区间" : "分位分化";
  const ppiVsCpi = ppi.latest > cpi.latest;
  const ppiNote =
    ppi.latest > 0 && ppiVsCpi
      ? "PPI 同比为正且高于 CPI，基数与成本端对上游价格同比读数的影响不可忽视"
      : "PPI 同比未明显高于 CPI，上游价格向终端传导的压力有限";
  const hpBalanceNote =
    hpDiff.latest < 50
      ? "低于 50% 的扩散平衡线，房价企稳的广度仍有限"
      : "高于 50% 的扩散平衡线，房价企稳面在扩大";
  const y10Pct = y10.percentile;
  const y10Position =
    y10Pct === null ? "分位数据不足" : y10Pct <= 30 ? "处于近 5 年偏低分位" : y10Pct >= 70 ? "处于近 5 年偏高区间" : "处于近 5 年中间区间";
  const staleNames = [sfInc, impulse, sfM2, confidence]
    .filter((i) => i.stale)
    .map((i) => `${i.shortName}止于 ${i.latestDate.slice(0, 7)}`)
    .join("、");
  const staleNote = staleNames
    ? `${staleNames}，明显滞后于官方数据月，相关分项已从合成评分中剔除并重新归一化权重`
    : "全部指标均在常规更新节奏内";

  const growthText =
    `增长端，制造业 PMI 为 ${fmt(pmi.latest, 1)}（较前值 ${fmt(pmi.delta, 1, true)}），` +
    `${pmi.latest >= 50 ? "位于荣枯线上" : "位于荣枯线下"}；非制造业商务活动指数 ${fmt(pmiN.latest, 1)}。` +
    `工业增加值同比 ${fmt(va.latest, 1)}%，社零同比 ${fmt(retail.latest, 1)}%，固投累计同比 ${fmt(fai.latest, 1)}%；` +
    `${gdpQuarter} GDP 实际同比 ${fmt(gdp.latest, 1)}%。` +
    `${va.latest > retail.latest ? "生产端读数继续高于消费端" : "生产与消费增长大致匹配"}，` +
    `增长动能得分 ${fmt(cur.growthScore, 1)}，处于评分历史 ${fmt(I("growth_momentum").percentile, 0)}% 分位，${growthWord}。`;

  const priceText =
    `价格端，CPI 同比 ${fmt(cpi.latest, 1)}%（较前值 ${fmt(cpi.delta, 1, true)}pp），PPI 同比 ${fmt(ppi.latest, 1)}%（较前值 ${fmt(ppi.delta, 1, true)}pp），` +
    `GDP 平减指数代理 ${fmt(deflator.latest, 2)}%。70 城新房价格同比均值 ${fmt(hpYoy.latest, 2)}%，` +
    `环比上涨城市占比 ${fmt(hpDiff.latest, 1)}%。价格温度得分 ${fmt(cur.priceScore, 1)}，处于评分历史 ${fmt(I("price_temperature").percentile, 0)}% 分位。` +
    `${cpi.latest < 1.5 && ppi.latest > 2 ? "上游工业品价格偏强、终端 CPI 仍温和，价格压力更多集中在工业品端，而非全面需求拉动。" : ppi.latest > cpi.latest ? "PPI 高于 CPI，中下游利润空间仍受成本端约束。" : "价格结构整体较为均衡。"}`;

  const creditText =
    `信用端，${pbcAnchor?.date ? `${pbcAnchor.date.slice(0, 7)} 社融存量同比 ${fmt(pbcStockYoy ?? sfM2.latest, 1)}%` : `社融存量同比 ${fmt(sfM2.latest + m2.latest, 1)}%`}，` +
    `M2 同比 ${fmt(m2.latest, 1)}%，社融-M2 差 ${fmt(sfM2.latest, 2)}pp；M1 同比 ${fmt(m1.latest, 1)}%，M1-M2 剪刀差 ${fmt(scissors.latest, 1)}pp；` +
    `新增人民币贷款 ${fmt(loan.latest, 0)} 亿元（同比 ${fmt(loan.yoyPct, 1, true)}%）。` +
    `信用脉冲最新值 ${fmt(impulse.latest, 2)}pp（数据月 ${impulse.latestDate.slice(0, 7)}${impulse.stale ? "，更新滞后" : ""}），` +
    `3 个月动量 ${fmt(I("credit_momentum").latest, 2)}pp。信用条件得分 ${fmt(cur.creditScore, 1)}，处于评分历史 ${fmt(I("credit_condition").percentile, 0)}% 分位，${creditWord}。`;

  const externalText =
    `外部端，出口同比 ${fmt(exportsI.latest, 1)}%，进口同比 ${fmt(importsI.latest, 1)}%，贸易顺差 ${fmt(balance.latest, 1)} 亿美元；` +
    `外汇储备 ${fmt(fx.latest, 0)} 亿美元，美元兑离岸人民币 ${fmt(usdcnh.latest, 4)}（近一年 ${fmt(usdcnh.yoyPct, 1, true)}%）。` +
    `外部环境得分 ${fmt(cur.externalScore, 1)}，在五因子中${extRank}；` +
    `进口增速${importsI.latest > exportsI.latest ? "快于出口，外需相对动能转弱，但进口读数同时受价格与基数影响" : "慢于出口，外需相对动能偏强"}（进口仅作内需参考，不计入外部因子）。`;

  const regimeText =
    `周期定位：增长 Z 分数 ${fmt(cur.growthZ, 2)}、价格 Z 分数 ${fmt(cur.priceZ, 2)}，落在「${q.label}」象限（${q.short}）。` +
    `综合景气得分 ${fmt(cur.compositeScore, 1)}（前值 ${fmt(regime.prev?.compositeScore, 1)}），` +
    `五因子分别为：增长 ${fmt(cur.growthScore, 1)}、价格 ${fmt(cur.priceScore, 1)}、信用 ${fmt(cur.creditScore, 1)}、外部 ${fmt(cur.externalScore, 1)}、政策流动性 ${fmt(cur.liquidityScore, 1)}。` +
    `${liquidityWord}：10 年期国债收益率 ${fmt(y10.latest, 4)}%（${y10Position}），10Y-2Y 期限利差 ${fmt(spread.latest, 2)}pp，10 年期实际收益率 ${fmt(realRate.latest, 2)}%。` +
    `Shibor 1 周利率 ${fmt(shibor1w?.latest, 3)}% 与上述长端、实际利率共同构成纯利率价格维度的流动性因子。` +
    `${bandNote(cur)}${stagStructureNote(cur)}` +
    `模型含义：${q.desc}`;

  const specialText =
    `特别指标方面，螺纹钢期货 ${fmt(rebar.latest, 0)} 元/吨（近一年 ${fmt(rebar.yoyPct, 1, true)}%，近 5 年 ${fmt(rebar.percentile, 0)}% 分位），` +
    `铁矿石 ${fmt(iron.latest, 1)} 元/吨（${fmt(iron.yoyPct, 1, true)}%，${fmt(iron.percentile, 0)}% 分位），` +
    `沪铜 ${fmt(copper.latest, 0)} 元/吨（${fmt(copper.yoyPct, 1, true)}%，${fmt(copper.percentile, 0)}% 分位）。` +
    `地产链商品价格${commPosition}；${ppiNote}。` +
    `70 城新房价格环比上涨城市占比 ${fmt(hpDiff.latest, 1)}%，${hpBalanceNote}。`;

  const riskText =
    `风险与口径提示：① ${staleNote}；` +
    `② 消费者信心指数最新止于 ${confidence.latestDate.slice(0, 7)}；③ 单月数据波动较大，PMI 为环比扩散指数，不宜直接与上年同月比较水平；` +
    `④ 商品期货为主力连续合约，换月跳空与基差会影响短期读数；⑤ 五因子权重与 Z 分数窗口为固定规则，属于研究代理而非预测模型；` +
    `⑥ 季度 GDP 按发布时点滞后使用（月末只使用已公布季度），实际利率使用上月 CPI；⑦ 本报告由规则自动生成，不构成投资建议。`;

  const bullets = [
    { topic: "增长", tone: toneOf(cur.growthScore), text: growthText },
    { topic: "价格", tone: toneOf(cur.priceScore), text: priceText },
    { topic: "信用", tone: toneOf(cur.creditScore), text: creditText },
    { topic: "外部", tone: toneOf(cur.externalScore), text: externalText },
    { topic: "周期定位", tone: "neutral", text: regimeText },
  ];

  return {
    headline,
    monthLabel,
    asOfMonth,
    pbcStockYoy,
    pbcSpread,
    bullets,
    sections: {
      growth: {
        title: `增长：${growthWord}，生产端读数${va.latest > retail.latest ? "高于" : "接近"}消费端`,
        text: growthText,
      },
      price: {
        title: `价格：${cpi.latest < 1.5 && ppi.latest > 2 ? "工业品偏强、终端温和的结构性温差" : priceWord}`,
        text: priceText,
      },
      credit: { title: `信用：${creditWord}，关注边际推力`, text: creditText },
      external: {
        title: `外部：${externalWord}，长端利率${y10.percentile !== null && y10.percentile <= 30 ? "处于低位" : y10.percentile !== null && y10.percentile >= 70 ? "处于高位" : "区间波动"}`,
        text: externalText,
      },
      regime: { title: `周期定位：${q.label}象限`, text: regimeText },
      special: { title: "市场交叉验证：商品价格与房价扩散", text: specialText },
      risk: { title: "风险提示与口径说明", text: riskText },
    },
  };
}
