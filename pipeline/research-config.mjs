/**
 * 研究域配置：指标按“研究问题”重组，而不是按“特色/特别/特殊”分组。
 * 每个研究域包含：核心指标、主读指标、可证伪信号；信号定义供回测引擎与前端记分卡共用。
 */
import { REGIME_QUADRANTS } from "./registry.mjs";
import { QUADRANT_EN } from "./labels.en.mjs";

/**
 * 回测持有期（月）。
 * 2018-01 至今约 9 年，任何 12 个月互不重叠的持有窗口在数学上最多只有约 9–10 个样本，
 * 在 MIN_SAMPLES=10 下 12M 永远无法达标，因此信号检验期限收敛为 1M / 3M / 6M。
 */
export const HORIZONS = [1, 3, 6];

/** 指标 → [研究域, 角色]；role: state 状态 / driver 驱动 / validation 验证 / signal 资产信号 */
export const INDICATOR_DOMAIN = {
  // 增长与库存周期
  gdp_yoy: ["growth-cycle", "state"],
  indus_va_yoy: ["growth-cycle", "state"],
  retail_yoy: ["growth-cycle", "state"],
  fai_yoy: ["growth-cycle", "driver"],
  pmi_mfg: ["growth-cycle", "state"],
  pmi_nonmfg: ["growth-cycle", "validation"],
  consumer_confidence: ["growth-cycle", "validation"],
  copper_futures: ["growth-cycle", "validation"],
  macro_prosperity: ["growth-cycle", "state"],
  growth_momentum: ["growth-cycle", "state"],
  profit_cycle: ["growth-cycle", "driver"],
  highfreq_activity: ["growth-cycle", "signal"],
  // 信用与流动性
  m2_yoy: ["credit-liquidity", "state"],
  m1_yoy: ["credit-liquidity", "state"],
  rmb_loan_new: ["credit-liquidity", "driver"],
  sf_increment: ["credit-liquidity", "driver"],
  credit_condition: ["credit-liquidity", "state"],
  credit_impulse: ["credit-liquidity", "signal"],
  credit_momentum: ["credit-liquidity", "signal"],
  m1_m2_scissors: ["credit-liquidity", "validation"],
  sf_m2_scissors: ["credit-liquidity", "validation"],
  m2_gdp_gap: ["credit-liquidity", "validation"],
  fci: ["credit-liquidity", "signal"],
  // 地产与财政
  house_price_diffusion: ["property-fiscal", "state"],
  house_price_yoy_avg: ["property-fiscal", "state"],
  property_chain: ["property-fiscal", "signal"],
  rebar_futures: ["property-fiscal", "validation"],
  iron_ore_futures: ["property-fiscal", "validation"],
  fiscal_revenue_yoy: ["property-fiscal", "state"],
  fiscal_relative_strength: ["property-fiscal", "driver"],
  fiscal_momentum: ["property-fiscal", "driver"],
  // 通胀与价格传导
  cpi_yoy: ["inflation-prices", "state"],
  ppi_yoy: ["inflation-prices", "state"],
  gdp_deflator: ["inflation-prices", "validation"],
  price_temperature: ["inflation-prices", "state"],
  // 外部与汇率
  exports_yoy: ["external-fx", "state"],
  imports_yoy: ["external-fx", "state"],
  trade_balance: ["external-fx", "validation"],
  fx_reserves: ["external-fx", "validation"],
  gold_reserves: ["external-fx", "validation"],
  usdcnh: ["external-fx", "signal"],
  external_environment: ["external-fx", "state"],
  external_momentum: ["external-fx", "driver"],
  export_volume_proxy: ["external-fx", "driver"],
  // 政策与市场
  cgb_10y: ["policy-markets", "state"],
  term_spread: ["policy-markets", "state"],
  real_rate_10y: ["policy-markets", "driver"],
  shibor_1w: ["policy-markets", "driver"],
  shibor_3m: ["policy-markets", "validation"],
  fiscal_exp_yoy: ["property-fiscal", "state"],
  land_revenue_yoy: ["property-fiscal", "driver"],
  household_mlt_loan: ["credit-liquidity", "driver"],
  corp_mlt_loan: ["credit-liquidity", "driver"],
  csi300: ["policy-markets", "signal"],
  policy_liquidity: ["policy-markets", "state"],
  policy_gap: ["policy-markets", "signal"],
};

export const ROLE_LABEL = {
  state: { zh: "状态", en: "State" },
  driver: { zh: "驱动", en: "Driver" },
  validation: { zh: "验证", en: "Validation" },
  signal: { zh: "资产信号", en: "Asset signal" },
};

export const DOMAINS = [
  {
    id: "growth-cycle",
    name: "增长与库存周期",
    nameEn: "Growth & Inventory Cycle",
    short: "增长",
    color: "#b53a2c",
    tagline: "生产、需求、盈利与高频价格动量",
    taglineEn: "Production, demand, profit and high-frequency price momentum",
    description:
      "GDP、工业增加值、社零、固投与 PMI 构成增长读数，盈利周期代理与高频市场价格动量作为辅助验证（后者全部为商品价格/股价/汇率动量，不代表实物工作量）。库存周期缺少稳定的免费库存源，用 PPI、PMI 与融资成本代理。",
    descriptionEn:
      "GDP, industrial value added, retail sales, fixed asset investment and PMI as growth readings, with the profit-cycle proxy and a high-frequency market price momentum gauge (commodity/equity/FX price momentum, not physical output). Inventory data has no stable free source; PPI, PMI and financing costs are used as proxies.",
    primary: ["growth_momentum", "pmi_mfg", "profit_cycle", "highfreq_activity"],
    signals: ["cycle_quadrant", "profit_state", "highfreq_state"],
  },
  {
    id: "credit-liquidity",
    name: "信用与流动性",
    nameEn: "Credit & Liquidity",
    short: "信用",
    color: "#a97724",
    tagline: "社融、M2、信贷与金融条件",
    taglineEn: "TSF, M2, loans and financial conditions",
    description:
      "以社融、M2/M1、信用脉冲、居民与企业中长期贷款还原信贷结构（观察“以短顶长”还是真实中长贷需求）；金融条件指数（FCI）由实际利率、信用脉冲、汇率与期限利差合成，已剔除沪深300 价格动量以避免回测权益自相关。社融增量以商务部精确值为底、人民银行报告累计差分顺延，中长贷仅在同年内相邻月差分、不跨缺口。",
    descriptionEn:
      "TSF, M2/M1, credit impulse and household/corporate medium- and long-term loans separate loan composition from headline credit; the FCI combines real rate, credit impulse, USD/CNH and term spread with no equity momentum (avoiding target-price autocorrelation). TSF increments splice MOFCOM levels with PBoC YTD differencing; MLT loan monthly flows are differenced only between adjacent months of the same year.",
    primary: ["credit_impulse", "fci", "credit_condition", "corp_mlt_loan"],
    signals: ["credit_impulse_dir", "fci_state", "credit_momentum_state", "m2_gdp_state"],
  },
  {
    id: "property-fiscal",
    name: "地产与财政",
    nameEn: "Property & Fiscal",
    short: "地产财政",
    color: "#2e6e58",
    tagline: "房价、土地财政与支出力度",
    taglineEn: "Home prices, land revenue and fiscal spending",
    description:
      "地产端以房价扩散/同比、土地出让收入同比、螺纹钢与铁矿石合成地产链景气（两项同源房价权重合计降至 40%，新引入 20% 土地出让收入同比）；财政端直接跟踪一般公共预算支出累计同比与 6 个月支出动量，不再用收入缺口近似财政发力（名义增长−收入缺口仅作辅助展示，1 月财政累计数据随 1—2 月合并发布顺延）。",
    descriptionEn:
      "Property sentiment blends 70-city diffusion/YoY, land-sale revenue YoY, rebar and iron ore (combined home-price weight cut from 60% to 40%; 20% land-revenue weight added). Fiscal stance tracks general public budget expenditure cumulative YoY and its 6M momentum directly rather than inferring expansion from weak revenue. Jan fiscal data is bundled into Jan–Feb releases.",
    primary: ["property_chain", "land_revenue_yoy", "fiscal_exp_yoy", "fiscal_momentum"],
    signals: ["property_state", "fiscal_momentum_state"],
  },
  {
    id: "inflation-prices",
    name: "通胀与价格传导",
    nameEn: "Inflation & Price Transmission",
    short: "通胀",
    color: "#7a4e8e",
    tagline: "CPI、PPI、平减指数与价格温度",
    taglineEn: "CPI, PPI, deflator and price temperature",
    description:
      "CPI、PPI、GDP 平减指数代理与房价同比合成价格温度，用作周期象限纵轴；象限采用 ±0.2σ 滞回缓冲带减少轴附近翻转，当落入“滞胀压力”时同步核对 CPI 与 PPI 的 Z 分数，区分上游成本拉动与终端通胀。",
    descriptionEn:
      "CPI, PPI, a GDP deflator proxy and home price growth form the price temperature on the vertical axis of the cycle quadrant. A ±0.2σ hysteresis band curbs boundary churn, and stagflation readings check CPI vs PPI Z-scores to separate upstream cost shocks from consumer inflation.",
    primary: ["price_temperature", "ppi_yoy", "cpi_yoy", "gdp_deflator"],
    signals: ["cycle_quadrant"],
  },
  {
    id: "external-fx",
    name: "外部与汇率",
    nameEn: "External & FX",
    short: "外部",
    color: "#1f5f6b",
    tagline: "出口、汇率与储备",
    taglineEn: "Exports, FX and reserves",
    description:
      "出口、进口、贸易差额、外储与黄金储备、离岸人民币与外部环境得分刻画外需和外部约束；出口额−PPI 剪刀差仅反映出口名义金额相对国内出厂价的强弱，因缺少免费出口价格指数，不再冠以“出口量增速”名义。",
    descriptionEn:
      "Exports, imports, trade balance, FX and gold reserves, USD/CNH and an external environment score describe external demand and constraints. The export-minus-PPI gap only tracks nominal export growth relative to domestic factory-gate prices and is not labelled as real export volume growth.",
    primary: ["external_environment", "exports_yoy", "usdcnh", "export_volume_proxy"],
    signals: ["external_state", "export_volume_state"],
  },
  {
    id: "policy-markets",
    name: "政策与市场",
    nameEn: "Policy & Markets",
    short: "政策市场",
    color: "#8e5a2a",
    tagline: "利率、政策立场与权益",
    taglineEn: "Rates, policy stance and equities",
    description:
      "Shibor 1W/3M 短端资金利率、10Y 国债、期限利差、实际利率与政策立场偏离（10Y 收益率对增长和通胀基本面的滚动 OLS 残差）刻画政策松紧；政策流动性因子由短端资金利率、长端与实际利率合成，不再混入财政项。",
    descriptionEn:
      "Short-end Shibor 1W/3M, 10Y CGB yield, term spread, real rate and a policy stance gap (rolling OLS residual of the 10Y yield on growth and inflation proxies) describe policy tightness; the liquidity factor blends short- and long-end rates plus real rate, with no fiscal component.",
    primary: ["policy_gap", "policy_liquidity", "shibor_1w", "cgb_10y"],
    signals: ["policy_gap_state", "cycle_quadrant"],
  },
];

export const DOMAIN_MAP = Object.fromEntries(DOMAINS.map((d) => [d.id, d]));

const quadrantStates = Object.values(REGIME_QUADRANTS).map((q) => ({
  id: q.id,
  label: q.label,
  labelEn: QUADRANT_EN[q.id]?.labelEn ?? q.id,
  tone: q.id === "reflation" ? "red" : q.id === "recovery" ? "gold" : q.id === "stagflation" ? "purple" : "green",
}));

/**
 * 可证伪信号定义。
 * kind:
 *   quadrant  = 周期象限（来自 regime.history）
 *   threshold = 指标高于 high 为 highState，低于 low 为 lowState，其余 midState
 *   sign      = 指标 >= 0 为 posState，否则 negState
 * lagMonths: 宏观信号按发布滞后 1 个月才可用于交易（月频数据在次月发布）；日频/市场信号滞后 0。
 */
export const SIGNALS = [
  {
    id: "cycle_quadrant",
    name: "周期象限",
    nameEn: "Cycle quadrant",
    domain: "growth-cycle",
    indicator: "macro_prosperity",
    kind: "quadrant",
    lagMonths: 1,
    description: "增长动能与价格温度的四象限组合（±0.2σ 滞回缓冲带外确认切换）；用于回答“当前周期位置历史上对应什么资产收益”。",
    states: quadrantStates,
    rule: {},
    primaryAssets: ["csi300", "csi500", "bond_10y_etf", "copper"],
    claimHorizon: 3,
    falsifier: "若未来 3 个月该象限主资产的收益中位数未跑赢无条件基线，且滚动记分卡命中率低于 50%，则判定该象限的资产含义失效。",
    falsifierEn: "The quadrant's asset implication fails if, over the next three months, the median return of its primary assets does not beat the unconditional baseline and the rolling scorecard hit rate stays below 50%.",
  },
  {
    id: "credit_impulse_dir",
    name: "信用脉冲方向",
    nameEn: "Credit impulse direction",
    domain: "credit-liquidity",
    indicator: "credit_impulse",
    kind: "sign",
    lagMonths: 1,
    description: "信用脉冲为正表示社融 TTM/GDP 较上年同期扩张，为负表示收缩。",
    states: [
      { id: "expanding", label: "信用扩张", labelEn: "Expanding", tone: "red" },
      { id: "contracting", label: "信用收缩", labelEn: "Contracting", tone: "green" },
    ],
    rule: { pos: "expanding", neg: "contracting" },
    primaryAssets: ["csi300", "csi500", "copper", "bond_10y_etf"],
    claimHorizon: 3,
    falsifier: "若信用脉冲方向在未来 3 个月对应资产的条件中位收益不高于无条件基线，且条件胜率低于 50%，则该信号失效。",
    falsifierEn: "Fails if, over the next three months, the conditional median return of the mapped assets does not exceed the unconditional baseline and the conditional win rate is below 50%.",
  },
  {
    id: "fci_state",
    name: "金融条件松紧",
    nameEn: "Financial conditions",
    domain: "credit-liquidity",
    indicator: "fci",
    kind: "threshold",
    lagMonths: 1,
    description: "FCI 高于 +0.5σ 视为宽松，低于 −0.5σ 视为收紧，其余为中性。",
    states: [
      { id: "easy", label: "宽松", labelEn: "Easy", tone: "red" },
      { id: "neutral", label: "中性", labelEn: "Neutral", tone: "neutral" },
      { id: "tight", label: "收紧", labelEn: "Tight", tone: "green" },
    ],
    rule: { high: 0.5, low: -0.5, highState: "easy", lowState: "tight", midState: "neutral" },
    primaryAssets: ["csi300", "bond_10y_etf", "gold_etf", "csi500"],
    claimHorizon: 3,
    falsifier: "若宽松状态未来 3 个月权益/债券收益未高于收紧状态，或宽松状态胜率不高于无条件基线，则该信号失效。",
    falsifierEn: "Fails if easy conditions do not deliver higher equity/bond returns than tight conditions over the next three months, or the easy-state win rate is not above the unconditional baseline.",
  },
  {
    id: "policy_gap_state",
    name: "政策立场偏离",
    nameEn: "Policy stance gap",
    domain: "policy-markets",
    indicator: "policy_gap",
    kind: "threshold",
    lagMonths: 1,
    description: "10Y 收益率高于基本面隐含水平 +0.15pp 视为偏紧，低于 −0.15pp 视为偏松。",
    states: [
      { id: "accommodative", label: "偏松", labelEn: "Accommodative", tone: "red" },
      { id: "neutral", label: "中性", labelEn: "Neutral", tone: "neutral" },
      { id: "tight", label: "偏紧", labelEn: "Tight", tone: "green" },
    ],
    rule: { high: 0.15, low: -0.15, highState: "tight", lowState: "accommodative", midState: "neutral" },
    primaryAssets: ["bond_10y_etf", "csi300", "csi500"],
    claimHorizon: 3,
    falsifier: "若偏松状态下未来 3 个月债券/权益收益不高于偏紧状态，或条件中位收益不高于无条件基线，则该信号失效。",
    falsifierEn: "Fails if accommodative states do not deliver higher bond/equity returns than tight states over the next three months, or the conditional median does not exceed the unconditional baseline.",
  },
  {
    id: "property_state",
    name: "地产链景气",
    nameEn: "Property chain",
    domain: "property-fiscal",
    indicator: "property_chain",
    kind: "threshold",
    lagMonths: 1,
    description: "地产链景气高于 +0.5σ 视为改善，低于 −0.5σ 视为走弱。",
    states: [
      { id: "booming", label: "改善", labelEn: "Improving", tone: "red" },
      { id: "neutral", label: "中性", labelEn: "Neutral", tone: "neutral" },
      { id: "weak", label: "走弱", labelEn: "Weak", tone: "green" },
    ],
    rule: { high: 0.5, low: -0.5, highState: "booming", lowState: "weak", midState: "neutral" },
    primaryAssets: ["csi300", "rebar", "copper", "csi500"],
    claimHorizon: 3,
    falsifier: "若改善状态下未来 3 个月地产链相关资产（螺纹钢/沪深300）收益未高于走弱状态，则该信号失效。",
    falsifierEn: "Fails if improving states do not deliver higher returns on property-chain assets (rebar, CSI 300) than weak states over the next three months.",
  },
  {
    id: "external_state",
    name: "外部环境强弱",
    nameEn: "External environment",
    domain: "external-fx",
    indicator: "external_environment",
    kind: "threshold",
    lagMonths: 1,
    description: "外部环境得分高于 55 视为偏强，低于 45 视为偏弱。",
    states: [
      { id: "strong", label: "偏强", labelEn: "Strong", tone: "red" },
      { id: "neutral", label: "中性", labelEn: "Neutral", tone: "neutral" },
      { id: "weak", label: "偏弱", labelEn: "Weak", tone: "green" },
    ],
    rule: { high: 55, low: 45, highState: "strong", lowState: "weak", midState: "neutral" },
    primaryAssets: ["csi300", "usdcnh", "copper", "csi500"],
    claimHorizon: 3,
    falsifier: "",
  },
  {
    id: "profit_state",
    name: "盈利周期代理",
    nameEn: "Profit cycle proxy",
    domain: "growth-cycle",
    indicator: "profit_cycle",
    kind: "threshold",
    lagMonths: 1,
    description: "盈利周期代理高于 +0.5σ 视为改善，低于 −0.5σ 视为走弱。",
    states: [
      { id: "improving", label: "改善", labelEn: "Improving", tone: "red" },
      { id: "neutral", label: "中性", labelEn: "Neutral", tone: "neutral" },
      { id: "weakening", label: "走弱", labelEn: "Weakening", tone: "green" },
    ],
    rule: { high: 0.5, low: -0.5, highState: "improving", lowState: "weakening", midState: "neutral" },
    primaryAssets: ["csi300", "csi500", "csi1000", "chinext"],
    claimHorizon: 3,
    falsifier: "若盈利周期改善状态下未来 3 个月权益资产收益未高于走弱状态，或改善状态胜率低于 50%，则该信号失效。",
    falsifierEn: "Fails if improving profit states do not deliver higher equity returns than weakening states over the next three months, or the improving-state win rate is below 50%.",
  },
  {
    id: "highfreq_state",
    name: "高频价格动量",
    nameEn: "High-frequency price momentum",
    domain: "growth-cycle",
    indicator: "highfreq_activity",
    kind: "threshold",
    lagMonths: 0,
    description: "高频市场价格动量（商品/权益/汇率 20 日涨跌合成）月末高于 +0.5σ 视为偏强，低于 −0.5σ 视为偏弱；月末收盘确认，次日交易。",
    states: [
      { id: "risk_on", label: "偏强", labelEn: "Risk-on", tone: "red" },
      { id: "neutral", label: "中性", labelEn: "Neutral", tone: "neutral" },
      { id: "risk_off", label: "偏弱", labelEn: "Risk-off", tone: "green" },
    ],
    rule: { high: 0.5, low: -0.5, highState: "risk_on", lowState: "risk_off", midState: "neutral" },
    primaryAssets: ["csi300", "copper", "rebar", "csi500"],
    claimHorizon: 1,
    falsifier: "若高频景气偏强时未来 1 个月风险资产收益未高于偏弱时，或条件胜率不高于 50%，则该信号失效。",
    falsifierEn: "Fails if risk-on states do not deliver higher risk-asset returns than risk-off states over the next month, or the conditional win rate is not above 50%.",
  },
  {
    id: "m2_gdp_state",
    name: "M2−名义 GDP 缺口",
    nameEn: "M2-GDP gap",
    domain: "credit-liquidity",
    indicator: "m2_gdp_gap",
    kind: "sign",
    lagMonths: 1,
    description: "M2 同比高于名义 GDP 同比（缺口为正）视为流动性偏宽，反之为偏紧。",
    states: [
      { id: "ample", label: "流动性偏宽", labelEn: "Ample", tone: "red" },
      { id: "scarce", label: "流动性偏紧", labelEn: "Scarce", tone: "green" },
    ],
    rule: { pos: "ample", neg: "scarce" },
    primaryAssets: ["csi300", "bond_10y_etf", "csi500"],
    claimHorizon: 3,
    falsifier: "若缺口为正时未来 3 个月权益/债券收益未高于缺口为负时，则该信号失效。",
    falsifierEn: "Fails if a positive gap does not deliver higher equity/bond returns than a negative gap over the next three months.",
  },
  {
    id: "export_volume_state",
    name: "出口额−PPI 剪刀差",
    nameEn: "Export–PPI spread",
    domain: "external-fx",
    indicator: "export_volume_proxy",
    kind: "sign",
    lagMonths: 1,
    description: "出口额美元同比减 PPI 同比为正记正剪刀差（名义出口强于国内出厂价），为负记负剪刀差；不代表出口物量增速。",
    states: [
      { id: "expanding", label: "正剪刀差", labelEn: "Positive spread", tone: "red" },
      { id: "contracting", label: "负剪刀差", labelEn: "Negative spread", tone: "green" },
    ],
    rule: { pos: "expanding", neg: "contracting" },
    primaryAssets: ["csi300", "usdcnh", "copper"],
    claimHorizon: 3,
    falsifier: "",
  },
  {
    id: "credit_momentum_state",
    name: "信用脉冲动量",
    nameEn: "Credit impulse momentum",
    domain: "credit-liquidity",
    indicator: "credit_momentum",
    kind: "sign",
    lagMonths: 1,
    description: "信用脉冲 3 个月动量为正表示信用推力加速，为负表示减速。",
    states: [
      { id: "accelerating", label: "加速", labelEn: "Accelerating", tone: "red" },
      { id: "decelerating", label: "减速", labelEn: "Decelerating", tone: "green" },
    ],
    rule: { pos: "accelerating", neg: "decelerating" },
    primaryAssets: ["csi300", "csi500", "copper"],
    claimHorizon: 3,
    falsifier: "若信用脉冲加速时未来 3 个月权益/铜收益未高于减速时，则该信号失效。",
    falsifierEn: "Fails if accelerating credit momentum does not deliver higher equity/copper returns than decelerating momentum over the next three months.",
  },
  {
    id: "fiscal_momentum_state",
    name: "财政支出动量",
    nameEn: "Fiscal spending momentum",
    domain: "property-fiscal",
    indicator: "fiscal_momentum",
    kind: "sign",
    lagMonths: 1,
    description: "一般公共预算支出累计同比的 6 个月变化为正表示支出端加速，为负表示支出端减速。",
    states: [
      { id: "loosening", label: "支出加速", labelEn: "Spending up", tone: "red" },
      { id: "tightening", label: "支出减速", labelEn: "Spending down", tone: "green" },
    ],
    rule: { pos: "loosening", neg: "tightening" },
    primaryAssets: ["csi300", "rebar", "copper"],
    claimHorizon: 3,
    falsifier: "",
  },
].map((signal) => {
  // falsifier 文案与 evaluateFalsifier 代码规则严格一一对应，杜绝“文字一套、代码一套”
  const falsifierSpec = { minSettled: 4, minHitRate: 50, minAvgExcess: 0 };
  const falsifier = `代码化失效规则：本信号台账累计已结算判断达到 ${falsifierSpec.minSettled} 笔后，若方向命中率低于 ${falsifierSpec.minHitRate}% 且相对建仓时非本状态补集均值基准的方向调整平均超额为负，判定失效（breached）；两者仅其一成立记为预警（warning），均未触发记为通过（pass）。结算不足 ${falsifierSpec.minSettled} 笔时状态为“样本积累中”（accumulating），不做失效判定；信号持有期为 ${signal.claimHorizon} 个月。`;
  const falsifierEn = `Coded falsifier: once at least ${falsifierSpec.minSettled} claims for this signal are settled in the ledger, it is breached if the directional hit rate is below ${falsifierSpec.minHitRate}% AND mean direction-adjusted excess over the complement-mean benchmark frozen at entry is negative; either condition alone is a warning, and pass means neither is triggered. With fewer than ${falsifierSpec.minSettled} settled claims the status is accumulating (no falsification verdict). Signal horizon: ${signal.claimHorizon} months.`;
  return { ...signal, falsifierSpec, falsifier, falsifierEn };
});

export const SIGNAL_MAP = Object.fromEntries(SIGNALS.map((s) => [s.id, s]));

/** 回测资产额外元数据（已在高频行情中抓取的商品与汇率）。 */
export const EXTRA_ASSETS = [
  { id: "rebar", name: "螺纹钢主连", nameEn: "Rebar futures", kind: "commodity", note: "上期所螺纹钢主力连续合约收盘价，不含展期损益。" },
  { id: "copper", name: "沪铜主连", nameEn: "Copper futures", kind: "commodity", note: "上期所铜主力连续合约收盘价，不含展期损益。" },
  { id: "usdcnh", name: "离岸人民币(升值计)", nameEn: "Offshore CNY (appreciation)", kind: "fx", note: "由 USD/CNH 倒数构造的离岸人民币兑美元升值收益指数（起点=100）：人民币升值（USDCNH 下跌）对应正收益，与人民币资产方向一致。" },
];

export const RESEARCH_NOTES = [
  "时点正确：宏观月频信号滞后 1 个月用于交易（确保信号月月末已发布），日频市场信号月末收盘确认；统一在信号月末次一交易日收盘入场、到期月末收盘出场。",
  "非重叠贪心多相位抽样：从每个起始相位（0 至 H−1 个月）分别贪心抽取间隔至少 H 个月的样本；主表指标取自基线样本数为中位数的代表相位，样本区间与方向一致性跨全部相位汇总。",
  "检验基准为非状态补集：Welch t 与均值差比较“本状态”与“非本状态”两组互斥且各自非重叠的样本（不再把条件样本混入对照基线）；方向 direction 与均值差/t 同号（看多本状态相对补集跑赢记 +1），中位数作为稳健参考并列展示。",
  "样本与期限约束：代表相位条件样本少于 10 个不出具方向结论；2018 年以来仅约 9 个完整年度窗口，12M 非重叠样本在数学上无法满足最小样本门槛，故检验期限收敛为 1M/3M/6M。",
  "资产全收益口径：权益类一律使用宽基/风格 ETF 前复权收盘价（含分红再投资，可交易，含管理费与跟踪误差），债券与黄金用对应 ETF 前复权价；人民币资产按离岸人民币兑美元升值计收益（避免 USDCNH 上涨=人民币贬值被判为正收益的方向矛盾）。",
  "局限与失效规则：未计交易成本、滑点、税费与期货展期损益；falsifier 已代码化（依据已结算台账的命中率与方向调整超额判定，见各信号契约），台账仅在月末最后交易日收盘确认后写入、到期月完整结束后结算，保存在 data/claim-ledger.json 且事后不改写。",
];

export const RESEARCH_NOTES_EN = [
  "Point-in-time timing: monthly macro signals are lagged one month to ensure release before the signal month-end, and the daily market signal is confirmed at the month-end close; entry is the next trading close and exit the maturity month-end close.",
  "Greedy non-overlapping sampling across phases: for each starting phase (0 to H−1 months) we greedily pick observations spaced at least H months apart. Headline metrics come from the representative phase with the median unconditional sample count, with cross-phase ranges also reported.",
  "Non-state complement test: Welch's t and mean difference compare this state against the complement (all non-this-state observations) in the same mutually exclusive, non-overlapping sample — the complement never overlaps the tested group. Direction matches the sign of mean difference and t; medians are shown as a robust reference.",
  "Sample and horizon limits: no directional call when representative-phase conditional n < 10. Since 2018 there are only about nine full non-overlapping 12M windows, so 12M can never pass the minimum-sample test and horizons are limited to 1M/3M/6M.",
  "Total-return vehicles: equities use forward-adjusted broad/style ETF prices (dividends reinvested, tradable, net of fund fees and tracking error), bonds and gold use ETF adjusted prices, and CNY exposure is expressed as CNY appreciation versus USD so direction aligns with CNY assets.",
  "Limitations and coded falsifiers: excludes transaction costs, slippage, taxes and futures roll yield. Falsifiers are code-evaluated from settled ledger hit rates and direction-adjusted excess returns (see each contract); ledger entries are written only after confirmed month-end close and settled after the maturity month completes, stored in data/claim-ledger.json without retrospective edits.",
];
