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
    tagline: "生产、需求与盈利代理共同决定周期位置",
    description:
      "从 GDP、工业增加值、社零、固投、PMI 出发，结合盈利周期代理与高频市场景气，回答“增长在什么位置、边际在往哪走、盈利环境是否配合”。库存周期缺少官方产成品库存的稳定免费源，本域以价格—景气—融资成本代理替代，并在方法论文档中明确披露。",
    questions: ["增长动能的水平与边际方向？", "盈利周期代理是否确认复苏？", "高频市场景气与官方读数是否背离？"],
    primary: ["growth_momentum", "pmi_mfg", "profit_cycle", "highfreq_activity"],
    signals: ["cycle_quadrant", "profit_state", "highfreq_state"],
  },
  {
    id: "credit-liquidity",
    name: "信用与流动性",
    nameEn: "Credit & Liquidity",
    short: "信用",
    color: "#a97724",
    tagline: "信用脉冲决定边际推力，金融条件决定传导效率",
    description:
      "以社融、M2/M1、信贷、信用脉冲与社融—M2 剪刀差判断信用扩张的方向与速度，并用中国金融条件指数（FCI）把利率、汇率、权益与信用合成一个可回测的单一状态变量。所有分项都按发布时点对齐，社融增量源滞后时以人民银行报告锚点补点。",
    questions: ["信用脉冲在扩张还是收缩？", "金融条件是宽松还是收紧？", "货币供给相对名义产出是否冗余？"],
    primary: ["credit_impulse", "fci", "credit_condition", "m2_gdp_gap"],
    signals: ["credit_impulse_dir", "fci_state", "credit_momentum_state", "m2_gdp_state"],
  },
  {
    id: "property-fiscal",
    name: "地产与财政",
    nameEn: "Property & Fiscal",
    short: "地产财政",
    color: "#2e6e58",
    tagline: "地产链决定信用需求，财政决定对冲力度",
    description:
      "以 70 城房价扩散指数、房价同比均值、螺纹钢与铁矿石合成地产链景气，跟踪地产价格与实物需求的同步性；财政端以收入相对名义增长的力度及其动量作为方向性代理，明确标注其不能替代包含支出与赤字的完整财政脉冲。",
    questions: ["地产链景气是否见底？", "房价扩散与商品价格谁先确认？", "财政力度是在加码还是退坡？"],
    primary: ["property_chain", "house_price_diffusion", "fiscal_relative_strength", "fiscal_momentum"],
    signals: ["property_state", "fiscal_momentum_state"],
  },
  {
    id: "inflation-prices",
    name: "通胀与价格传导",
    nameEn: "Inflation & Price Transmission",
    short: "通胀",
    color: "#7a4e8e",
    tagline: "从 CPI、PPI 到平减指数，判断价格周期与政策空间",
    description:
      "CPI、PPI、GDP 平减指数代理与房价同比合成价格温度，用于周期象限纵轴；同时通过出口额与 PPI 的差观察价格对出口量的扰动，并跟踪实际利率以判断价格对政策空间的约束。",
    questions: ["价格温度处于什么水平？", "PPI 向 CPI 的传导是否顺畅？", "实际利率对政策宽松构成多大约束？"],
    primary: ["price_temperature", "ppi_yoy", "cpi_yoy", "gdp_deflator"],
    signals: ["cycle_quadrant"],
  },
  {
    id: "external-fx",
    name: "外部与汇率",
    nameEn: "External & FX",
    short: "外部",
    color: "#1f5f6b",
    tagline: "外需、汇率与储备共同决定外部约束",
    description:
      "以出口、进口、贸易差额、外储与黄金储备、离岸人民币与外部环境得分刻画外需与外部约束；新增出口量增速代理（出口额同比减 PPI 同比）尝试区分价格与数量，并用人民币汇率作为资产映射中的方向性交易标的。",
    questions: ["外需的“量”与“价”谁在拖累？", "人民币汇率与外部环境是否同步？", "储备变动是估值还是真实干预？"],
    primary: ["external_environment", "exports_yoy", "usdcnh", "export_volume_proxy"],
    signals: ["external_state", "export_volume_state"],
  },
  {
    id: "policy-markets",
    name: "政策与市场",
    nameEn: "Policy & Markets",
    short: "政策市场",
    color: "#8e5a2a",
    tagline: "政策立场、利率曲线与风险资产定价的交叉验证",
    description:
      "用 10Y 国债、期限利差、实际利率与政策立场偏离（10Y 收益率对增长/通胀基本面的滚动 OLS 残差）刻画政策松紧，并把沪深300、十年国债 ETF、黄金 ETF 与商品纳入资产映射与回测，让政策判断落到可证伪的资产收益上。",
    questions: ["当前收益率相对基本面偏紧还是偏松？", "曲线形态在定价什么？", "政策信号对应哪些资产的胜率更高？"],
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
