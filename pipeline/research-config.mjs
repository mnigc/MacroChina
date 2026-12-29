/**
 * 研究域配置：指标按“研究问题”重组，而不是按“特色/特别/特殊”分组。
 * 每个研究域包含：核心指标、主读指标、可证伪信号；信号定义供回测引擎与前端记分卡共用。
 */
import { REGIME_QUADRANTS } from "./registry.mjs";

export const HORIZONS = [1, 3, 6, 12];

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
    tagline: "生产、需求、盈利与高频景气",
    taglineEn: "Production, demand, profit and high-frequency activity",
    description:
      "GDP、工业增加值、社零、固投与 PMI 构成增长读数，盈利周期代理与高频市场景气作为辅助。库存周期缺少稳定的免费库存源，用 PPI、PMI 与融资成本代理。",
    descriptionEn:
      "GDP, industrial value added, retail sales, fixed asset investment and PMI as growth readings, with a profit-cycle proxy and a high-frequency activity index. Inventory data has no stable free source; PPI, PMI and financing costs are used as proxies.",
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
      "以社融、M2/M1、信贷、信用脉冲与社融—M2 剪刀差判断信用扩张的方向与速度；金融条件指数（FCI）把实际利率、信用脉冲、汇率、权益与期限利差合成一个状态变量。分项按发布时点对齐，社融增量源滞后时以人民银行报告锚点补点。",
    descriptionEn:
      "TSF, M2/M1, loans, credit impulse and the TSF-M2 gap track the direction and pace of credit expansion. The FCI combines the real rate, credit impulse, USD/CNH, CSI 300 and the term spread into one state variable. Components are aligned to publication dates; PBoC report anchors fill the lagging TSF increment series.",
    primary: ["credit_impulse", "fci", "credit_condition", "m2_gdp_gap"],
    signals: ["credit_impulse_dir", "fci_state", "credit_momentum_state", "m2_gdp_state"],
  },
  {
    id: "property-fiscal",
    name: "地产与财政",
    nameEn: "Property & Fiscal",
    short: "地产财政",
    color: "#2e6e58",
    tagline: "房价、地产链与财政力度",
    taglineEn: "Home prices, property chain and fiscal stance",
    description:
      "以 70 城房价扩散指数、房价同比均值、螺纹钢与铁矿石合成地产链景气；财政端跟踪收入相对名义增长的力度及其动量。该财政指标只覆盖收入端，不含支出与赤字，不能当作完整的财政脉冲。",
    descriptionEn:
      "70-city price diffusion, average home price growth, rebar and iron ore form a property-chain index. The fiscal side tracks revenue relative to nominal growth and its momentum; it covers revenue only, not spending or the deficit, so it is not a full fiscal impulse.",
    primary: ["property_chain", "house_price_diffusion", "fiscal_relative_strength", "fiscal_momentum"],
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
      "CPI、PPI、GDP 平减指数代理与房价同比合成价格温度，用作周期象限纵轴；出口额同比与 PPI 同比之差用于观察价格对出口量的扰动。",
    descriptionEn:
      "CPI, PPI, a GDP deflator proxy and home price growth form the price temperature used on the vertical axis of the cycle quadrant. Export value growth minus PPI growth is used to separate price from volume effects.",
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
      "出口、进口、贸易差额、外储与黄金储备、离岸人民币与外部环境得分刻画外需和外部约束；出口量代理用出口额同比减 PPI 同比，粗略区分价格与数量。",
    descriptionEn:
      "Exports, imports, trade balance, FX and gold reserves, USD/CNH and an external environment score describe external demand and constraints. The export volume proxy subtracts PPI growth from export value growth to separate price from volume.",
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
      "10Y 国债、期限利差、实际利率与政策立场偏离（10Y 收益率对增长和通胀基本面的滚动 OLS 残差）刻画政策松紧；沪深300、十年国债 ETF、黄金 ETF 与商品进入资产映射。",
    descriptionEn:
      "The 10Y CGB yield, term spread, real rate and a policy stance gap (rolling OLS residual of the 10Y yield on growth and inflation proxies) describe policy tightness; CSI 300, the 10Y CGB ETF, gold ETF and commodities enter the asset mapping.",
    primary: ["policy_gap", "policy_liquidity", "cgb_10y", "csi300"],
    signals: ["policy_gap_state", "cycle_quadrant"],
  },
];

export const DOMAIN_MAP = Object.fromEntries(DOMAINS.map((d) => [d.id, d]));

const quadrantStates = Object.values(REGIME_QUADRANTS).map((q) => ({
  id: q.id,
  label: q.label,
  labelEn: q.id,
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
    description: "增长动能与价格温度的四象限组合；用于回答“当前周期位置历史上对应什么资产收益”。",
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
    falsifier: "若外部环境偏强时未来 3 个月人民币计价资产收益未高于偏弱时，或 USD/CNH 方向与定义相反，则该信号失效。",
    falsifierEn: "Fails if strong external states do not deliver higher CNY asset returns than weak states over the next three months, or USD/CNH moves opposite to the definition.",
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
    name: "高频市场景气",
    nameEn: "High-frequency activity",
    domain: "growth-cycle",
    indicator: "highfreq_activity",
    kind: "threshold",
    lagMonths: 0,
    description: "日频市场景气在月末高于 +0.5σ 视为偏强，低于 −0.5σ 视为偏弱；月末收盘确认，次日交易。",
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
    name: "出口量代理方向",
    nameEn: "Export volume direction",
    domain: "external-fx",
    indicator: "export_volume_proxy",
    kind: "sign",
    lagMonths: 1,
    description: "出口额同比减 PPI 同比为正，视为外需量能扩张，反之为收缩。",
    states: [
      { id: "expanding", label: "量能扩张", labelEn: "Expanding", tone: "red" },
      { id: "contracting", label: "量能收缩", labelEn: "Contracting", tone: "green" },
    ],
    rule: { pos: "expanding", neg: "contracting" },
    primaryAssets: ["csi300", "usdcnh", "copper"],
    claimHorizon: 3,
    falsifier: "若出口量代理扩张时未来 3 个月沪深300/铜收益未高于收缩时，则该信号失效。",
    falsifierEn: "Fails if expanding export volume does not deliver higher CSI 300 / copper returns than contracting volume over the next three months.",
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
    name: "财政力度动量",
    nameEn: "Fiscal momentum",
    domain: "property-fiscal",
    indicator: "fiscal_momentum",
    kind: "sign",
    lagMonths: 1,
    description: "财政相对力度 6 个月动量为正表示财政收入相对名义增长走弱（偏扩张），为负表示偏紧。",
    states: [
      { id: "loosening", label: "偏扩张", labelEn: "Loosening", tone: "red" },
      { id: "tightening", label: "偏收紧", labelEn: "Tightening", tone: "green" },
    ],
    rule: { pos: "loosening", neg: "tightening" },
    primaryAssets: ["csi300", "rebar", "copper"],
    claimHorizon: 3,
    falsifier: "若财政力度动量偏扩张时未来 3 个月权益/螺纹钢收益未高于偏收紧时，则该信号失效。",
    falsifierEn: "Fails if loosening fiscal momentum does not deliver higher equity/rebar returns than tightening over the next three months.",
  },
];

export const SIGNAL_MAP = Object.fromEntries(SIGNALS.map((s) => [s.id, s]));

/** 回测资产额外元数据（已在高频行情中抓取的商品与汇率）。 */
export const EXTRA_ASSETS = [
  { id: "rebar", name: "螺纹钢主连", nameEn: "Rebar futures", kind: "commodity", note: "上期所螺纹钢主力连续合约收盘价，不含展期损益。" },
  { id: "copper", name: "沪铜主连", nameEn: "Copper futures", kind: "commodity", note: "上期所铜主力连续合约收盘价，不含展期损益。" },
  { id: "usdcnh", name: "美元兑离岸人民币", nameEn: "USD/CNH", kind: "fx", note: "数值上升代表人民币贬值；收益为正代表美元相对人民币升值。" },
];

export const RESEARCH_NOTES = [
  "所有信号仅使用截至信号月月末已发布的数据；宏观月频信号统一滞后 1 个月才用于交易，日频市场信号月末收盘确认、下一交易日收盘入场。",
  "前瞻收益按非重叠抽样计算（步长等于持有期），避免重叠样本高估显著性；每个条件组同时给出无条件基线与样本数。",
  "样本数少于 10 的条件组合不展示结论；显著性使用 Welch t 统计量，仅作参考，不构成投资建议。",
  "回测未计交易成本、滑点、税费与期货展期损益；指数为价格指数不含股息，ETF 为前复权价。",
  "信号定义、状态阈值与失效条件在信号契约中固定并公开，按月在 data/claim-ledger.json 中记录与结算，避免事后改写。",
];

export const RESEARCH_NOTES_EN = [
  "Signals use only data published by the end of the signal month; monthly macro signals are lagged one month before trading, and the daily market signal is confirmed at the month-end close with entry at the next close.",
  "Forward returns are sampled without overlap (step equal to the horizon) to avoid inflated significance; every conditional group reports the unconditional baseline and sample size.",
  "Conditional groups with fewer than 10 observations show no call; significance uses Welch's t and is for reference only, not investment advice.",
  "Backtests exclude transaction costs, slippage, taxes and futures roll yield; indices are price indices excluding dividends, ETFs use adjusted prices.",
  "Signal definitions, state thresholds and falsifiers are fixed and public, recorded and settled monthly in data/claim-ledger.json.",
];
