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
    descEn: "Growth momentum is fading while price pressure is elevated (confirmed outside a ±0.2σ band). If driven mainly by upstream PPI while CPI stays mild, it signals a cost shock rather than broad demand overheating.",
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
  "财政部（国库司财政收支）": "Ministry of Finance (Treasury)",
  "全国银行间同业拆借中心（Shibor）": "NIFC (Shibor)",
  "新浪财经行情（上期所 / 大商所 / 外汇交易中心）": "Sina Finance (SHFE / DCE / CFETS)",
  "腾讯证券行情（中证指数 / 交易所）": "Tencent Securities (CSI / exchanges)",
  "东方财富证券行情（沪深交易所）": "Eastmoney Securities (SSE / SZSE)",
  "中债国债收益率曲线": "ChinaBond CGB Yield Curve",
  "MacroChina 模型合成": "MacroChina model",
};

export const VIA_EN = {
  "东方财富数据中心": "Eastmoney Data Center",
  "东方财富": "Eastmoney",
  "财政部官网": "mof.gov.cn",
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

/** 指标的英文名称、简称、说明与口径（与 registry.mjs 一一对应）。 */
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
    methodology: "PBoC definition: exact historical monthly flows (in CNY 100mn) redistributed by MOFCOM, spliced seamlessly onto monthly flows differenced from cumulative YTD figures in the latest 16 PBoC Financial Statistics Reports (Jan = YTD; rounding precision ±0.01 trillion CNY). Contiguous month-by-month extension only, with no missing-month gaps.",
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
    description: "Interest-rate liquidity score combining Shibor 1W, the 10Y CGB yield and the 10Y real rate; higher scores mean easier rate conditions.",
    methodology: "All inputs are rate prices with inverted rolling Z (lower rates = easier): Shibor 1W month-end 35%, 10Y CGB month-end 35%, 10Y real rate 30%; fiscal variables and M2 are excluded, minimum coverage 60%; score = 50 + 15×Z.",
  },
  credit_impulse: {
    name: "Credit Impulse (TSF flow / GDP)",
    shortName: "Credit impulse",
    description: "Change in the twelve-month flow of total social financing as a share of nominal GDP — the marginal push of credit to the economy.",
    methodology: "Credit impulse = (TSF_TTM_t ÷ GDP_TTM_t − TSF_TTM_{t-12} ÷ GDP_TTM_{t-12}) × 100. TSF TTM sums 12 consecutive calendar months of monthly flows (spliced MOFCOM history plus PBoC YTD-differenced tail; TTM is omitted if any month is missing); GDP TTM uses the latest published quarter as of each month, with no look-ahead.",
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
    methodology: "Historical TSF stock YoY is calibrated from the official PBoC stock anchor and monthly flows; the extended months use official TSF stock YoY published in PBoC reports (contiguous, no single-point jumps), minus same-month M2 YoY.",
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
    name: "Nominal Growth – Fiscal Revenue Gap",
    shortName: "Nominal–revenue gap",
    description: "Nominal GDP YoY minus cumulative fiscal revenue YoY; a positive value means revenue is growing slower than nominal output (tax-base or tax-rebate effects), not proof of fiscal easing.",
    methodology: "Nominal GDP YoY (quarterly, publication-lagged) minus fiscal revenue cumulative YoY (pp); removed from the liquidity factor and kept only for display alongside direct spending indicators.",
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
    description: "Close of the core A-share large-cap price index (excluding dividends); used in the high-frequency price momentum gauge. Asset-mapping backtests use dividend-adjusted CSI 300 ETF total-return proxies and the FCI no longer includes equity momentum.",
    methodology: "Daily close of the CSI 300 index (000300) from Eastmoney (Tencent as backup) since 2018; a price index excluding dividends. Total-return backtests use the forward-adjusted 510300 ETF.",
  },
  fci: {
    name: "China Financial Conditions Index (MacroChina FCI)",
    shortName: "FCI",
    description: "Composite of real rates, credit impulse, USD/CNH and the term spread; 0 is the historical mean, positive means easier conditions. Excludes equity price momentum to avoid target-asset autocorrelation.",
    methodology: "Rolling 5-year Z-scores (60 months max, 24 min, clipped at ±2.5): real rate (inverted) 30%, credit impulse 30%, USD/CNH 3M change (inverted) 20%, term spread 20%; month axis follows credit impulse availability and requires at least 75% weight coverage; no look-ahead.",
  },
  property_chain: {
    name: "Property Chain Prosperity Index",
    shortName: "Property chain",
    description: "Composite of home-price diffusion, 70-city price YoY, land-sale revenue YoY, rebar and iron ore YoY; 0 is the historical mean.",
    methodology: "Equal-weighted 20% each: home-price diffusion, 70-city YoY (combined home-price weight cut from 60% to 40%), land-sale revenue cumulative YoY, rebar YoY and iron ore YoY. Months without land-revenue data (Jan) are skipped and weight coverage below 80% is rejected.",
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
    name: "Exports – PPI Spread",
    shortName: "Exports–PPI gap",
    description: "USD export value YoY minus domestic PPI YoY, showing nominal export growth relative to factory-gate prices; it is not a real export volume growth series.",
    methodology: "Export value USD YoY minus PPI YoY (pp); PPI is a domestic producer price, not an export price index, and commodity price spikes can push the spread well above actual volume growth.",
  },
  highfreq_activity: {
    name: "High-Frequency Market Price Momentum",
    shortName: "HF price momentum",
    description: "Daily market price momentum from 20-day moves in copper, rebar, iron ore, CSI 300 and USD/CNH; 0 is the historical mean. Measures price risk appetite, not physical output.",
    methodology: "Each component's 20-trading-day return is Z-scored over a rolling 250-day window (120 min, clipped at ±2.5) and weighted: copper 30%, rebar 20%, iron ore 15%, CSI 300 20%, USD/CNH (inverted) 15%; minimum weight coverage 60%; no look-ahead.",
  },
  credit_momentum: {
    name: "Credit Impulse 3M Momentum",
    shortName: "Credit momentum",
    description: "Change in the credit impulse versus three months earlier — whether credit thrust is accelerating or fading.",
    methodology: "Credit impulse_t minus credit impulse_{t-3} (percentage points).",
  },
  fiscal_momentum: {
    name: "Fiscal Spending 6M Momentum",
    shortName: "Spending momentum",
    description: "Six-month change in cumulative general public budget expenditure YoY — directly measures whether fiscal spending is accelerating.",
    methodology: "Expenditure cumulative YoY_t minus t-6 (pp); positive means spending growth is faster than six months ago. Skips months lacking a t-6 counterpart (such as Jan).",
  },
  m2_gdp_gap: {
    name: "M2 minus Nominal GDP Gap",
    shortName: "M2-GDP",
    description: "M2 YoY minus nominal GDP YoY — the redundancy of money supply relative to nominal output; a widening positive gap usually means ample liquidity.",
    methodology: "M2 YoY minus nominal GDP YoY (percentage points); nominal GDP is carried forward at publication timing: month-end t uses only quarters ending on or before t−1.",
  },
  shibor_1w: {
    name: "Shibor Overnight-Week (1W)",
    shortName: "Shibor 1W",
    description: "1-week Shanghai Interbank Offered Rate — a direct gauge of short-end interbank funding conditions.",
    methodology: "Daily NIFC Shibor fixing (annualised %) aggregated by Eastmoney (INDICATOR_ID=101); month-end values enter the policy liquidity factor with inverted Z.",
  },
  shibor_3m: {
    name: "Shibor 3-Month",
    shortName: "Shibor 3M",
    description: "3-month Shibor fixing — the key benchmark for negotiable certificates of deposit and medium-term interbank funding.",
    methodology: "Daily NIFC Shibor fixing (annualised %) via Eastmoney (INDICATOR_ID=203).",
  },
  fiscal_exp_yoy: {
    name: "Fiscal Expenditure YoY (YTD)",
    shortName: "Fiscal spending",
    description: "Year-to-date cumulative YoY growth of general public budget expenditure — tracks the pace of fiscal outlays directly.",
    methodology: "Parsed from MOF monthly Fiscal Revenue & Expenditure reports ('1–N month cumulative'); January is not published separately (Jan–Feb combined release).",
  },
  land_revenue_yoy: {
    name: "Land-Sale Revenue YoY (YTD)",
    shortName: "Land revenue",
    description: "Year-to-date cumulative YoY growth of state-owned land-use rights sale revenue — bridges developer land buying and local government fund revenue.",
    methodology: "Parsed from MOF Fiscal Revenue & Expenditure reports; YTD cumulative YoY (some earlier releases disclosed only the YoY rate without the level).",
  },
  household_mlt_loan: {
    name: "Household MLT Loan Monthly Flow",
    shortName: "Household MLT loans",
    description: "Monthly net increase in household medium- and long-term loans (mostly mortgages), capturing household leverage demand for housing.",
    methodology: "Differenced from year-to-date PBoC Financial Statistics Report figures (converted to CNY 100mn, negative changes allowed) between adjacent months of the same year only; gaps are never interpolated.",
  },
  corp_mlt_loan: {
    name: "Corporate MLT Loan Monthly Flow",
    shortName: "Corporate MLT loans",
    description: "Monthly net increase in corporate (institution) medium- and long-term loans, proxying capex financing appetite free of bill-financing noise.",
    methodology: "Differenced from YTD PBoC report figures (CNY 100mn, negative changes allowed) between adjacent months of the same year only.",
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
    nameEn: "MOFCOM Data · TSF flow (history)",
    publisherEn: "MOFCOM (PBoC data)",
    noteEn: "Exact monthly TSF flow history (lags by months); months after its cutoff are extended continuously from PBoC cumulative-flow differences.",
  },
  pbc: {
    nameEn: "PBoC · Financial Statistics Report",
    publisherEn: "People's Bank of China",
    noteEn: "Recent ~40 PBoC reports parsed for TSF stock, M2 and MLT loan YTD flows; adjacent-month YTD differences extend monthly flows without cross-gap interpolation.",
  },
  "mof-fiscal": {
    nameEn: "Ministry of Finance · Fiscal Revenue & Expenditure",
    publisherEn: "Ministry of Finance (Treasury Department)",
    noteEn: "Monthly cumulative reports parsed directly from mof.gov.cn for general public budget expenditure and land-sale revenue YoY (and government fund expenditure).",
  },
  "eastmoney-shibor": {
    nameEn: "Shibor (NIFC) via Eastmoney Data Center",
    publisherEn: "National Interbank Funding Center (via Eastmoney)",
    noteEn: "Daily Shibor 1W and 3M fixings for interbank liquidity pricing and the liquidity factor.",
  },
  "market-assets": {
    nameEn: "Eastmoney Securities · Total-return ETF proxies",
    publisherEn: "Eastmoney (SSE / SZSE quotes)",
    noteEn: "Forward-adjusted ETF closes (dividends reinvested) for backtests and ledger; the CSI 300 macro indicator itself remains the official price index.",
  },
};
