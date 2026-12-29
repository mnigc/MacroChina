/**
 * 英文元数据层：与 registry.mjs 同源，仅提供英文展示文案，不改动任何口径与公式。
 * 数据管道在富化阶段把这些字段并入指标对象（nameEn / shortNameEn / descriptionEn / methodologyEn），
 * 前端在 lang=en 时优先读取；中文仍是主口径与默认语言。
 */

export const TIER_EN = {
  featured: { labelEn: "Featured", descEn: "Official statistics in China's institutional context: GDP, industrial output, retail sales, FAI, trade, CPI/PPI, PMI, money and credit, fiscal revenue, 70-city home prices." },
  special: { labelEn: "Special", descEn: "High-frequency, market-traded or alternative data: commodity futures, offshore CNY, CGB yields and curve, home-price diffusion — used to lead and cross-check official readings." },
  synthetic: { labelEn: "Synthetic", descEn: "Platform-built composites and derived series: five-factor scores, credit impulse, real rate, TSF-stock YoY proxy, diffusion index and fiscal stance — each with an explicit formula." },
};

export const CATEGORY_EN = {
  growth: "Growth",
  price: "Prices",
  credit: "Credit",
  external: "External",
  fiscal: "Fiscal",
  property: "Property",
  liquidity: "Liquidity",
  industry: "Industrials",
  sentiment: "Sentiment",
  cycle: "Cycle",
  market: "Market",
};

export const QUADRANT_EN = {
  reflation: {
    labelEn: "Reflation",
    shortEn: "Growth↑ Prices↑",
    descEn: "Growth momentum and price pressure both sit above their historical means — an expansion with reflation.",
  },
  recovery: {
    labelEn: "Mild Recovery",
    shortEn: "Growth↑ Prices↓",
    descEn: "Growth momentum is above its mean while price pressure stays soft — a typical early-recovery mix with policy room left.",
  },
  stagflation: {
    labelEn: "Stagflation Risk",
    shortEn: "Growth↓ Prices↑",
    descEn: "Growth momentum is fading while price pressure stays elevated; policy has to balance support against inflation.",
  },
  slowdown: {
    labelEn: "Low-Inflation Slowdown",
    shortEn: "Growth↓ Prices↓",
    descEn: "Both growth and price momentum sit below their historical means; weak demand dominates and policy leans toward support.",
  },
};

export const SOURCE_EN = {
  "国家统计局": "National Bureau of Statistics",
  "中国人民银行": "People's Bank of China",
  "中国人民银行《金融统计数据报告》": "PBoC Financial Statistics Report",
  "商务部数据中心（转载人民银行口径）": "MOFCOM Data Center (PBoC data)",
  "海关总署": "General Administration of Customs",
  "财政部": "Ministry of Finance",
  "新浪财经行情（上期所 / 大商所 / 外汇交易中心）": "Sina Finance (SHFE / DCE / CFETS)",
  "腾讯证券行情（中证指数 / 交易所）": "Tencent Securities (CSI / exchanges)",
  "中债国债收益率曲线": "ChinaBond CGB Yield Curve",
  "MacroChina 模型合成": "MacroChina model",
};

export const VIA_EN = {
  "东方财富数据中心": "Eastmoney Data Center",
  "人民银行官网": "pbc.gov.cn",
  "商务部": "MOFCOM",
  "新浪财经": "Sina Finance",
  "腾讯证券": "Tencent Securities",
  "本平台": "MacroChina",
};

export const NOTES_EN = [
  "Data comes from public sources and follows original release definitions; official revisions supersede earlier values.",
  "Monthly scores use the latest complete official data month; high-frequency series update to the latest trading day.",
  "Auto-narratives and composite scores are rule-generated for personal research only and are not investment advice.",
];

/** 40 个指标的英文名称、简称、说明与口径（与 registry.mjs 一一对应）。 */
export const INDICATOR_EN = {
  gdp_yoy: {
    name: "Real GDP YoY",
    shortName: "GDP",
    description: "Real (constant-price) GDP growth, the headline gauge of aggregate output and the anchor for the cycle call.",
    methodology: "NBS quarterly release at constant prices; the platform uses cumulative YoY (e.g. Q3 equals the year-to-date growth through September).",
  },
  indus_va_yoy: {
    name: "Industrial Value Added YoY",
    shortName: "Industrial VA",
    description: "Real growth of value added by industrial enterprises above designated size — the timeliest monthly production reading.",
    methodology: "NBS monthly release at constant prices; January and February are published together, so no stand-alone January value exists.",
  },
  retail_yoy: {
    name: "Retail Sales YoY",
    shortName: "Retail sales",
    description: "Nominal growth of retail sales of consumer goods, tracking consumption demand and household spending appetite.",
    methodology: "NBS monthly release aggregating above- and below-threshold units; nominal, not deflated for prices.",
  },
  fai_yoy: {
    name: "Fixed-Asset Investment YoY (cumulative)",
    shortName: "FAI",
    description: "Year-to-date growth of fixed-asset investment excluding rural households — the combined pull of infrastructure, manufacturing and property.",
    methodology: "The raw report gives only monthly YoY and cumulative levels; the platform computes (cumulative this year ÷ cumulative last year − 1) to avoid base distortions. Jan–Feb are combined.",
  },
  exports_yoy: {
    name: "Exports YoY (USD)",
    shortName: "Exports",
    description: "Customs exports in USD terms year over year, reflecting external demand and export competitiveness.",
    methodology: "GAC monthly release in USD; raw figures are in thousands of USD, converted to USD 100mn before computing YoY.",
  },
  imports_yoy: {
    name: "Imports YoY (USD)",
    shortName: "Imports",
    description: "Customs imports in USD terms year over year — a read on domestic demand, also distorted by commodity prices and processing trade.",
    methodology: "GAC monthly release in USD; raw figures are in thousands of USD, converted to USD 100mn before computing YoY.",
  },
  trade_balance: {
    name: "Trade Balance",
    shortName: "Trade balance",
    description: "Monthly exports minus imports, measuring the goods trade surplus and its year-over-year change.",
    methodology: "Customs exports minus imports (in thousands of USD), converted to USD 100mn; positive values are a surplus.",
  },
  cpi_yoy: {
    name: "CPI YoY",
    shortName: "CPI",
    description: "Consumer price inflation year over year — household inflation pressure and the temperature of nominal demand.",
    methodology: "NBS monthly release, YoY basis; month-over-month readings are kept internally for the price factor.",
  },
  ppi_yoy: {
    name: "PPI YoY",
    shortName: "PPI",
    description: "Producer price inflation year over year, more sensitive to industrial prices, corporate margins and the inventory cycle.",
    methodology: "NBS monthly release, YoY basis (same month last year = 100).",
  },
  pmi_mfg: {
    name: "Manufacturing PMI",
    shortName: "Mfg PMI",
    description: "Purchasing managers' index for manufacturing, with 50 as the expansion line; a month-over-month diffusion index.",
    methodology: "NBS and CFLP monthly release; PMI is a diffusion index of month-over-month changes and should not be compared directly with the same month a year ago.",
  },
  pmi_nonmfg: {
    name: "Non-Manufacturing Business Activity",
    shortName: "Non-mfg PMI",
    description: "Business activity index for services and construction, with 50 as the expansion line; broadens the sentiment read beyond factories.",
    methodology: "NBS and CFLP monthly release; month-over-month diffusion index.",
  },
  m2_yoy: {
    name: "M2 YoY",
    shortName: "M2",
    description: "Broad money growth — the overall water level of liquidity and credit expansion in the financial system.",
    methodology: "PBoC monthly release; since 2023 the definition includes consumer finance, wealth-management and financial asset investment companies; history follows official comparable series.",
  },
  m1_yoy: {
    name: "M1 YoY",
    shortName: "M1",
    description: "Narrow money growth, reflecting the activity of corporate demand deposits and transaction money.",
    methodology: "PBoC monthly release; a revised definition took effect in January 2025 (M0 + corporate demand deposits + household demand deposits + customer reserves at non-bank payment institutions); 2024 history is on a comparable basis.",
  },
  rmb_loan_new: {
    name: "New RMB Loans",
    shortName: "New loans",
    description: "Monthly flow of new RMB loans from financial institutions — the pace of credit supply and real-economy financing demand.",
    methodology: "PBoC monthly release; strongly seasonal (January front-loading, quarter-end dips); YoY change is provided alongside.",
  },
  sf_increment: {
    name: "Total Social Financing (flow)",
    shortName: "TSF flow",
    description: "Monthly net financing provided to the real economy — loans, bonds, equities, off-balance-sheet credit and government bonds.",
    methodology: "PBoC definition, monthly history redistributed by the MOFCOM Data Center; that source lags, so the latest month follows PBoC reports.",
  },
  fx_reserves: {
    name: "FX Reserves",
    shortName: "FX reserves",
    description: "Official foreign exchange reserves in USD — the external buffer and capacity to smooth currency moves.",
    methodology: "PBoC monthly release in USD; changes reflect both conversion effects and asset price moves.",
  },
  gold_reserves: {
    name: "Gold Reserves (USD)",
    shortName: "Gold reserves",
    description: "Official gold reserves valued in USD, driven by both the tonnage held and the gold price.",
    methodology: "PBoC monthly release, reported in USD; not the same as the physical quantity held.",
  },
  fiscal_revenue_yoy: {
    name: "Fiscal Revenue YoY (cumulative)",
    shortName: "Fiscal revenue",
    description: "Year-to-date growth of general public budget revenue — the revenue side of the primary fiscal account.",
    methodology: "MOF monthly release on a cumulative YoY basis; Jan–Feb are combined; year-to-date figures are distorted by base effects and tax rebates.",
  },
  consumer_confidence: {
    name: "Consumer Confidence",
    shortName: "Consumer confidence",
    description: "Households' assessment of current and expected conditions, with 100 as neutral; a gauge of household risk appetite.",
    methodology: "NBS China Economic Climate Monitoring Center monthly release; typically lags one to two months.",
  },
  rebar_futures: {
    name: "Rebar Futures (continuous)",
    shortName: "Rebar",
    description: "Closing price of the SHFE rebar front continuous contract — a high-frequency proxy for physical property and infrastructure demand.",
    methodology: "Sina Finance continuous contract (RB0) daily close; not back-adjusted, so contract rolls create gaps.",
  },
  iron_ore_futures: {
    name: "Iron Ore Futures (continuous)",
    shortName: "Iron ore",
    description: "Closing price of the DCE iron ore front continuous contract, sensitive to mill utilization and property/infrastructure demand expectations.",
    methodology: "Sina Finance continuous contract (I0) daily close; not back-adjusted.",
  },
  copper_futures: {
    name: "Copper Futures (continuous)",
    shortName: "Copper",
    description: "Closing price of the SHFE copper front continuous contract — 'Dr. Copper' for manufacturing, grid investment and global risk appetite.",
    methodology: "Sina Finance continuous contract (CU0) daily close; not back-adjusted.",
  },
  cgb_10y: {
    name: "10Y China Government Bond Yield",
    shortName: "10Y CGB",
    description: "10-year CGB yield to maturity — the long-end risk-free anchor pricing growth, inflation and policy expectations.",
    methodology: "ChinaBond CGB yield curve, published daily via Eastmoney Data Center; closing value of each trading day.",
  },
  term_spread: {
    name: "10Y-2Y Term Spread",
    shortName: "10Y-2Y spread",
    description: "10-year minus 2-year CGB yield, measuring curve steepness and growth/policy expectations.",
    methodology: "ChinaBond 10Y minus 2Y yield to maturity (the raw report provides the 10Y-2Y field directly).",
  },
  usdcnh: {
    name: "USD/CNH",
    shortName: "USD/CNH",
    description: "Offshore dollar-yuan exchange rate; a higher value means a weaker yuan, reacting quickly to external shocks and risk appetite.",
    methodology: "Sina Finance offshore yuan (fx_susdcnh) daily close, topped up with real-time quotes and cut off at the current Beijing date.",
  },
  house_price_diffusion: {
    name: "Share of 70 Cities with MoM Home Price Gains",
    shortName: "Home price diffusion",
    description: "Share of the 70 large and mid-sized cities where new home prices rose month over month — the breadth of the property price stabilization.",
    methodology: "Aggregated from the NBS 70-city index: MoM index above 100 counts as a gain; missing cities excluded; 50% is the diffusion balance line.",
  },
  house_price_yoy_avg: {
    name: "70-City Average New Home Price YoY",
    shortName: "70-city price YoY",
    description: "Simple average YoY change of new home prices across 70 large and mid-sized cities (index minus 100).",
    methodology: "Arithmetic mean of the 70-city YoY index (same month last year = 100) minus 100; cities equally weighted, not weighted by sales area or population.",
  },
  macro_prosperity: {
    name: "Macro Prosperity Composite",
    shortName: "Macro prosperity",
    description: "Composite score built from the growth, credit, external and policy-liquidity factors, with 50 as the historical mean.",
    methodology: "Composite Z = 0.35×growth + 0.30×credit + 0.20×external + 0.15×liquidity; score = 50 + 15×Z, clipped to 0–100. The price factor is kept out and used as the quadrant's vertical axis.",
  },
  growth_momentum: {
    name: "Growth Momentum Score",
    shortName: "Growth momentum",
    description: "Standardized composite of PMI, industrial value added, retail sales, FAI and exports, with 50 as the historical mean.",
    methodology: "Rolling five-year Z scores (up to 60 months, at least 24, clipped at ±2.5) weighted: PMI 30%, industrial VA 20%, retail sales 20%, FAI 15%, exports 15%; missing inputs are dropped and weights renormalized.",
  },
  credit_condition: {
    name: "Credit Conditions Score",
    shortName: "Credit conditions",
    description: "Standardized composite of M2, M1, new loans, credit impulse and the TSF-M2 gap, with 50 as the historical mean.",
    methodology: "Rolling five-year Z scores weighted: M2 25%, M1 20%, new loans (3-month rolling sum) 20%, credit impulse 20%, TSF-M2 spread 15%; TSF inputs are dropped and weights renormalized when lagging.",
  },
  price_temperature: {
    name: "Price Temperature Score",
    shortName: "Price temperature",
    description: "Standardized composite of CPI, PPI, the GDP deflator proxy and 70-city home price YoY, with 50 as the historical mean.",
    methodology: "Rolling five-year Z scores weighted: CPI 35%, PPI 35%, GDP deflator proxy 20%, 70-city average home price YoY 10%; score = 50 + 15×Z.",
  },
  external_environment: {
    name: "External Environment Score",
    shortName: "External environment",
    description: "Standardized composite of exports, imports, FX reserves, the offshore yuan and copper, with 50 as the historical mean.",
    methodology: "Z scores weighted: exports 30%, imports 15%, FX reserves YoY 15%, USD/CNH 3-month change (inverted) 20%, copper YoY 20%; score = 50 + 15×Z.",
  },
  policy_liquidity: {
    name: "Policy & Liquidity Score",
    shortName: "Policy liquidity",
    description: "Standardized composite of the 10Y yield, real rate, M2 and fiscal stance, with 50 as the historical mean.",
    methodology: "Rate inputs use inverted Z scores (lower yields = easier policy): 10Y CGB 35%, 10Y real rate 25%, M2 YoY 20%, fiscal stance 20%; score = 50 + 15×Z.",
  },
  credit_impulse: {
    name: "Credit Impulse (TSF flow / GDP)",
    shortName: "Credit impulse",
    description: "Change in the twelve-month flow of total social financing as a share of nominal GDP — the marginal push of credit to the economy.",
    methodology: "Credit impulse = (TSF_TTM_t ÷ GDP_TTM_t − TSF_TTM_{t-12} ÷ GDP_TTM_{t-12}) × 100. TSF TTM rolls up monthly flows; GDP TTM uses the latest published quarter as of each month, with no look-ahead.",
  },
  m1_m2_scissors: {
    name: "M1-M2 Spread",
    shortName: "M1-M2 spread",
    description: "M1 growth minus M2 growth in percentage points — corporate transaction money relative to total liquidity.",
    methodology: "M1 YoY minus M2 YoY (percentage points); M1 uses the revised definition from 2025 with official comparable history.",
  },
  sf_m2_scissors: {
    name: "TSF Stock YoY − M2 YoY (derived)",
    shortName: "TSF-M2 spread",
    description: "Derived TSF stock growth minus M2 growth — whether credit is expanding faster than the broad money stock.",
    methodology: "The stock series is built from the official PBoC stock balance anchor plus monthly flows, then year-over-year growth is computed and M2 YoY subtracted (not the official stock YoY directly); the latest official stock YoY is shown separately and not spliced into this series.",
  },
  real_rate_10y: {
    name: "10Y Real Yield",
    shortName: "Real rate 10Y",
    description: "10-year CGB yield minus CPI inflation — the real cost of long-term funding.",
    methodology: "Last trading day's 10Y CGB yield minus the month's CPI YoY; CPI is published the following month, so the month-end reading is already available and involves no look-ahead.",
  },
  gdp_deflator: {
    name: "GDP Deflator (proxy)",
    shortName: "GDP deflator",
    description: "Broadest domestic price gauge, proxied by nominal minus real GDP growth.",
    methodology: "Nominal GDP YoY (cumulative, from current-price levels) minus real GDP YoY; an approximation of the deflator growth, not an official NBS number.",
  },
  fiscal_relative_strength: {
    name: "Fiscal Stance",
    shortName: "Fiscal stance",
    description: "Nominal GDP growth minus cumulative fiscal revenue growth — a directional proxy for how supportive fiscal policy is.",
    methodology: "Nominal GDP YoY (quarterly value carried forward to months) minus cumulative fiscal revenue YoY; directional only, not a full fiscal impulse (which needs spending and deficit data).",
  },
  external_momentum: {
    name: "External Momentum",
    shortName: "External momentum",
    description: "Exports YoY minus imports YoY — the relative pull of external versus domestic demand.",
    methodology: "Export value YoY minus import value YoY (percentage points); distorted by prices and processing trade, directional reference only.",
  },
  csi300: {
    name: "CSI 300 Index",
    shortName: "CSI 300",
    description: "Close of the core A-share large-cap index; used in the financial conditions index, the high-frequency activity gauge and asset-mapping backtests (price index, excluding dividends).",
    methodology: "Tencent Securities daily closes (sh000300), paginated back to 2018; a market-state and backtest benchmark, not an official total-return series.",
  },
  fci: {
    name: "China Financial Conditions Index (MacroChina FCI)",
    shortName: "FCI",
    description: "A composite of real rates, credit impulse, CNY, A-share performance and the term spread; 0 is the historical mean, positive means easier financial conditions.",
    methodology: "Rolling 5-year Z-scores (60 months max, 24 min, clipped at ±2.5): real rate (inverted) 30%, credit impulse 25%, USD/CNH 3M change (inverted) 15%, CSI 300 3M return 20%, term spread 10%; missing components are re-weighted; no look-ahead.",
  },
  property_chain: {
    name: "Property Chain Prosperity Index",
    shortName: "Property chain",
    description: "Composite of home-price diffusion, 70-city price YoY, rebar and iron ore YoY; 0 is the historical mean.",
    methodology: "Rolling 5-year Z-scores (60 months max, 24 min, clipped at ±2.5): diffusion 30%, 70-city YoY 30%, rebar YoY 20%, iron ore YoY 20%; missing components re-weighted; no look-ahead.",
  },
  policy_gap: {
    name: "Policy Stance Gap (10Y yield residual)",
    shortName: "Policy gap",
    description: "The part of the 10Y CGB yield not explained by growth and inflation fundamentals; positive means tighter than fundamentals imply, negative means more accommodative.",
    methodology: "Rolling 60-month (36 min) OLS of the month-end 10Y yield on a growth proxy (average Z of PMI, IP, retail sales, exports) and a price proxy (average Z of CPI, PPI); residual in percentage points. A proxy for policy stance, not the policy rate.",
  },
  profit_cycle: {
    name: "Profit Cycle Proxy",
    shortName: "Profit cycle",
    description: "Directional proxy for corporate earnings conditions from PPI, PMI and the 10Y real rate; 0 is the historical mean.",
    methodology: "Rolling 5-year Z-scores (60 months max, 24 min, clipped at ±2.5): PPI 40%, PMI−50 35%, real rate (inverted) 25%; industrial profits data is unavailable, so this is a price-sentiment-financing-cost proxy.",
  },
  export_volume_proxy: {
    name: "Export Volume Proxy (exports − PPI)",
    shortName: "Export volume",
    description: "Export value YoY minus PPI YoY as a proxy for export volume growth, stripping out price effects.",
    methodology: "Export value USD YoY minus PPI YoY (percentage points); PPI is a domestic industrial price index, not an export price index, so this is directional only.",
  },
  highfreq_activity: {
    name: "High-Frequency Market Activity Index",
    shortName: "HF activity",
    description: "Daily risk-appetite and real-demand gauge from 20-day moves in copper, rebar, iron ore, CSI 300 and USD/CNH; 0 is the historical mean.",
    methodology: "Each component's 20-trading-day return is Z-scored over a rolling 250-day window (120 min, clipped at ±2.5) and weighted: copper 30%, rebar 20%, iron ore 15%, CSI 300 20%, USD/CNH (inverted) 15%; missing components re-weighted; no look-ahead.",
  },
  credit_momentum: {
    name: "Credit Impulse 3M Momentum",
    shortName: "Credit momentum",
    description: "Change in the credit impulse versus three months earlier — whether credit thrust is accelerating or fading.",
    methodology: "Credit impulse_t minus credit impulse_{t-3} (percentage points).",
  },
  fiscal_momentum: {
    name: "Fiscal Stance 6M Momentum",
    shortName: "Fiscal momentum",
    description: "Six-month change in the fiscal relative strength (nominal GDP YoY minus fiscal revenue YoY).",
    methodology: "Fiscal relative strength_t minus t-6 (percentage points); positive means revenue is weakening relative to nominal growth (looser), though tax-base weakness can also drive it.",
  },
  m2_gdp_gap: {
    name: "M2 minus Nominal GDP Gap",
    shortName: "M2-GDP",
    description: "M2 YoY minus nominal GDP YoY — the redundancy of money supply relative to nominal output; a widening positive gap usually means ample liquidity.",
    methodology: "M2 YoY minus nominal GDP YoY (percentage points); nominal GDP is carried forward at publication timing: month-end t uses only quarters ending on or before t−1.",
  },
};

export const SOURCE_STATUS_EN = {
  "eastmoney-macro": {
    nameEn: "Eastmoney Data Center · Macro releases",
    publisherEn: "National Bureau of Statistics / PBoC / GAC / MOF (via Eastmoney)",
    noteEn: "GDP, CPI, PPI, PMI, money supply, credit, industrial value added, FAI, retail sales, trade, FX and gold reserves, fiscal revenue, consumer confidence.",
  },
  "eastmoney-house": {
    nameEn: "Eastmoney Data Center · 70-city home prices",
    publisherEn: "National Bureau of Statistics (aggregated)",
    noteEn: "New home price indices for 70 large and mid-sized cities; used for the diffusion index and average YoY.",
  },
  market: {
    nameEn: "Sina Finance quotes / ChinaBond yields",
    publisherEn: "Sina Finance, ChinaBond",
    noteEn: "Commodity futures, offshore yuan and CGB yields, updated on trading days.",
  },
  mofcom: {
    nameEn: "MOFCOM Data · TSF flow",
    publisherEn: "MOFCOM (PBoC data)",
    noteEn: "Monthly total social financing flow; lags the official release by several months.",
  },
  pbc: {
    nameEn: "PBoC · Financial Statistics Report",
    publisherEn: "People's Bank of China",
    noteEn: "Official TSF stock and YoY, M2, parsed from the PBoC website as the stock anchor.",
  },
  "market-assets": {
    nameEn: "Tencent Securities · Indices and ETFs",
    publisherEn: "CSI / SSE / SZSE",
    noteEn: "A-share style indices, the 10Y CGB ETF and the gold ETF daily closes, used as asset-mapping backtest vehicles.",
  },
};
