# 指标清单、口径与合成公式

本文件是 MacroChina 的数据字典。所有定义以 `pipeline/registry.mjs` 与 `pipeline/research-config.mjs` 为准，运行 `npm run sync` 后会写入 `data/macro-china.json` 的 `indicators[]`（含 `domain` / `role`），站点指标详情页展示的 `methodology` 与 `formula` 字段即来自这里。

## 研究域与指标角色

指标不再按“特色 / 特别 / 特殊”分层作为主导航，而是按研究问题组织为六个研究域；每个指标同时绑定一个研究域与一个角色（状态 / 驱动 / 验证 / 资产信号）。旧 `tier` 字段仅保留兼容。

| 研究域 | id | 指标数 | 信号 | 说明 |
| --- | --- | --- | --- | --- |
| 增长与库存周期 | `growth-cycle` | 12 | `cycle_quadrant`、`profit_state`、`highfreq_state` | 生产、需求与盈利代理共同决定周期位置 |
| 信用与流动性 | `credit-liquidity` | 11 | `credit_impulse_dir`、`fci_state`、`credit_momentum_state`、`m2_gdp_state` | 信用脉冲决定边际推力，金融条件决定传导效率 |
| 地产与财政 | `property-fiscal` | 8 | `property_state`、`fiscal_momentum_state` | 地产链决定信用需求，财政决定对冲力度 |
| 通胀与价格传导 | `inflation-prices` | 4 | `cycle_quadrant` | 从 CPI、PPI 到平减指数，判断价格周期与政策空间 |
| 外部与汇率 | `external-fx` | 9 | `external_state`、`export_volume_state` | 外需、汇率与储备共同决定外部约束 |
| 政策与市场 | `policy-markets` | 6 | `policy_gap_state`、`cycle_quadrant` | 政策立场、利率曲线与风险资产定价的交叉验证 |

总计 50 个指标：featured 19 / special 9 / synthetic 22（tier 仅为历史兼容元数据）。

## 50 个指标总表

| 研究域 | 角色 | 指标 | id | 类别 | 频率 | 单位 | 来源 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 增长与库存周期 | 状态 | GDP 实际同比 | `gdp_yoy` | 增长 | 季 | % | 国家统计局 |
| 增长与库存周期 | 状态 | 规模以上工业增加值同比 | `indus_va_yoy` | 增长 | 月 | % | 国家统计局 |
| 增长与库存周期 | 状态 | 社会消费品零售总额同比 | `retail_yoy` | 增长 | 月 | % | 国家统计局 |
| 增长与库存周期 | 驱动 | 固定资产投资累计同比 | `fai_yoy` | 增长 | 月 | % | 国家统计局 |
| 外部与汇率 | 状态 | 出口金额同比（美元） | `exports_yoy` | 外部 | 月 | % | 海关总署 |
| 外部与汇率 | 状态 | 进口金额同比（美元） | `imports_yoy` | 外部 | 月 | % | 海关总署 |
| 外部与汇率 | 验证 | 贸易差额 | `trade_balance` | 外部 | 月 | 亿美元 | 海关总署 |
| 通胀与价格传导 | 状态 | CPI 同比 | `cpi_yoy` | 价格 | 月 | % | 国家统计局 |
| 通胀与价格传导 | 状态 | PPI 同比 | `ppi_yoy` | 价格 | 月 | % | 国家统计局 |
| 增长与库存周期 | 状态 | 制造业 PMI | `pmi_mfg` | 景气 | 月 | 点 | 国家统计局 |
| 增长与库存周期 | 验证 | 非制造业商务活动指数 | `pmi_nonmfg` | 景气 | 月 | 点 | 国家统计局 |
| 信用与流动性 | 状态 | M2 同比 | `m2_yoy` | 信用 | 月 | % | 中国人民银行 |
| 信用与流动性 | 状态 | M1 同比 | `m1_yoy` | 信用 | 月 | % | 中国人民银行 |
| 信用与流动性 | 驱动 | 新增人民币贷款 | `rmb_loan_new` | 信用 | 月 | 亿元 | 中国人民银行 |
| 信用与流动性 | 驱动 | 社会融资规模增量 | `sf_increment` | 信用 | 月 | 亿元 | 商务部数据中心（转载人民银行口径） |
| 外部与汇率 | 验证 | 外汇储备 | `fx_reserves` | 外部 | 月 | 亿美元 | 中国人民银行 |
| 外部与汇率 | 验证 | 黄金储备（美元计价） | `gold_reserves` | 外部 | 月 | 亿美元 | 中国人民银行 |
| 地产与财政 | 状态 | 财政收入累计同比 | `fiscal_revenue_yoy` | 财政 | 月 | % | 财政部 |
| 增长与库存周期 | 验证 | 消费者信心指数 | `consumer_confidence` | 景气 | 月 | 点 | 国家统计局 |
| 地产与财政 | 验证 | 螺纹钢期货主连 | `rebar_futures` | 工业品 | 日 | 元/吨 | 新浪财经行情（上期所 / 大商所 / 外汇交易中心） |
| 地产与财政 | 验证 | 铁矿石期货主连 | `iron_ore_futures` | 工业品 | 日 | 元/吨 | 新浪财经行情（上期所 / 大商所 / 外汇交易中心） |
| 增长与库存周期 | 验证 | 沪铜期货主连 | `copper_futures` | 工业品 | 日 | 元/吨 | 新浪财经行情（上期所 / 大商所 / 外汇交易中心） |
| 政策与市场 | 状态 | 10 年期国债收益率 | `cgb_10y` | 流动性 | 日 | % | 中债国债收益率曲线 |
| 政策与市场 | 状态 | 10Y-2Y 期限利差 | `term_spread` | 流动性 | 日 | pp | 中债国债收益率曲线 |
| 外部与汇率 | 资产信号 | 美元兑离岸人民币 | `usdcnh` | 外部 | 日 | — | 新浪财经行情（上期所 / 大商所 / 外汇交易中心） |
| 政策与市场 | 资产信号 | 沪深300指数 | `csi300` | 市场 | 日 | 点 | 腾讯证券行情（中证指数 / 交易所） |
| 地产与财政 | 状态 | 70 城新房价格环比上涨城市占比 | `house_price_diffusion` | 地产 | 月 | % | 国家统计局 |
| 地产与财政 | 状态 | 70 城新房价格同比均值 | `house_price_yoy_avg` | 地产 | 月 | % | 国家统计局 |
| 增长与库存周期 | 状态 | 宏观景气综合得分 | `macro_prosperity` | 周期 | 月 | 分 | MacroChina 模型合成 |
| 增长与库存周期 | 状态 | 增长动能得分 | `growth_momentum` | 周期 | 月 | 分 | MacroChina 模型合成 |
| 信用与流动性 | 状态 | 信用条件得分 | `credit_condition` | 周期 | 月 | 分 | MacroChina 模型合成 |
| 通胀与价格传导 | 状态 | 价格温度得分 | `price_temperature` | 周期 | 月 | 分 | MacroChina 模型合成 |
| 外部与汇率 | 状态 | 外部环境得分 | `external_environment` | 周期 | 月 | 分 | MacroChina 模型合成 |
| 政策与市场 | 状态 | 政策与流动性得分 | `policy_liquidity` | 周期 | 月 | 分 | MacroChina 模型合成 |
| 信用与流动性 | 资产信号 | 信用脉冲（社融增量 / GDP） | `credit_impulse` | 信用 | 月 | pp | MacroChina 模型合成 |
| 信用与流动性 | 验证 | M1-M2 剪刀差 | `m1_m2_scissors` | 信用 | 月 | pp | MacroChina 模型合成 |
| 信用与流动性 | 验证 | 社融存量同比-M2 同比（推算） | `sf_m2_scissors` | 信用 | 月 | pp | MacroChina 模型合成 |
| 政策与市场 | 驱动 | 10 年期国债实际收益率 | `real_rate_10y` | 流动性 | 月 | % | MacroChina 模型合成 |
| 通胀与价格传导 | 验证 | GDP 平减指数（代理） | `gdp_deflator` | 价格 | 季 | % | MacroChina 模型合成 |
| 地产与财政 | 驱动 | 财政相对力度 | `fiscal_relative_strength` | 财政 | 月 | pp | MacroChina 模型合成 |
| 外部与汇率 | 驱动 | 外需相对动能 | `external_momentum` | 外部 | 月 | pp | MacroChina 模型合成 |
| 信用与流动性 | 资产信号 | 中国金融条件指数（MacroChina FCI） | `fci` | 流动性 | 月 | σ | MacroChina 模型合成 |
| 地产与财政 | 资产信号 | 地产链景气指数 | `property_chain` | 地产 | 月 | σ | MacroChina 模型合成 |
| 政策与市场 | 资产信号 | 政策立场偏离（10Y 收益率残差） | `policy_gap` | 流动性 | 月 | pp | MacroChina 模型合成 |
| 增长与库存周期 | 驱动 | 盈利周期代理 | `profit_cycle` | 周期 | 月 | σ | MacroChina 模型合成 |
| 外部与汇率 | 驱动 | 出口量增速代理（出口额 − PPI） | `export_volume_proxy` | 外部 | 月 | pp | MacroChina 模型合成 |
| 增长与库存周期 | 资产信号 | 高频市场景气指数 | `highfreq_activity` | 工业品 | 日 | σ | MacroChina 模型合成 |
| 信用与流动性 | 资产信号 | 信用脉冲 3 个月动量 | `credit_momentum` | 信用 | 月 | pp | MacroChina 模型合成 |
| 地产与财政 | 驱动 | 财政力度 6 个月动量 | `fiscal_momentum` | 财政 | 月 | pp | MacroChina 模型合成 |
| 信用与流动性 | 验证 | M2−名义 GDP 剪刀差 | `m2_gdp_gap` | 流动性 | 月 | pp | MacroChina 模型合成 |

## 口径处理要点

- **日期**：月度统一归一到当月 1 日（`YYYY-MM-01`），季度为季末月 1 日，日频为交易日。
- **GDP**：不变价累计同比；平减指数为“名义 GDP 累计同比 − 实际 GDP 累计同比”的代理值。
- **固定资产投资**：由累计值计算同比 `(本期累计 / 上年同期累计 − 1) × 100`。
- **M1**：采用 2025 年起修订口径，历史值来自官方可比口径。
- **社会融资规模**：增量源来自商务部转载（滞后数月）；存量与同比以人民银行《金融统计数据报告》为锚点，用月度增量回溯/外推构造连续序列，并用锚点补出最新月份。
- **70 城房价**：扩散指数 = 环比上涨城市数 ÷ 有效城市数 × 100；同比均值 = 各城市同比的算术平均。
- **日频到月度**：期货取月均值算同比，汇率取 3 个月变动并反向，10Y 取月末值，实际利率 = 月末 10Y − 上月 CPI 同比。
- **发布时点（无前视）**：季度 GDP 于季末次月中旬发布，月末 t 只使用季末月 ≤ t−1 的季度值；实际利率使用上月 CPI；回测中宏观月频信号统一再滞后 1 个月。
- **因子去重**：M2 仅计入信用条件因子；进口不进入外部因子；合成指标分项缺失时剔除并重新归一化。
- **比率型指标**（单位 `%`、`pp`、`点`、`分`、`σ`）：只展示水平/百分点变动，不展示百分比同比。

## 合成与自研指标公式

### 宏观景气综合得分 `macro_prosperity`
- 公式：`50 + 15 × (0.35·Z_growth + 0.30·Z_credit + 0.20·Z_external + 0.15·Z_liquidity)`
- 输入：`growth_momentum`、`credit_condition`、`external_environment`、`policy_liquidity`
- 口径：综合 Z = 0.35×增长 + 0.30×信用 + 0.20×外部 + 0.15×政策流动性；得分 = 50 + 15×Z，截断在 0—100。

### 增长动能得分 `growth_momentum`
- 公式：`50 + 15 × Z(0.30·PMI + 0.20·工业增加值 + 0.20·社零 + 0.15·固投 + 0.15·出口)`
- 输入：`pmi_mfg`、`indus_va_yoy`、`retail_yoy`、`fai_yoy`、`exports_yoy`
- 口径：分项滚动 5 年 Z 分数（最多 60 个月、最少 24 个月，截断 ±2.5）加权：PMI 30%、工业增加值 20%、社零 20%、固投 15%、出口 15%；缺失分项自动剔除并重新归一化。

### 信用条件得分 `credit_condition`
- 公式：`50 + 15 × Z(0.25·M2 + 0.20·M1 + 0.20·新增贷款3M + 0.20·信用脉冲 + 0.15·社融-M2)`
- 输入：`m2_yoy`、`m1_yoy`、`rmb_loan_new`、`credit_impulse`、`sf_m2_scissors`
- 口径：分项滚动 5 年 Z 分数加权：M2 25%、M1 20%、新增贷款 3 个月滚动合计 20%、信用脉冲 20%、社融—M2 剪刀差 15%；社融相关分项滞后时自动剔除并重新归一化。

### 价格温度得分 `price_temperature`
- 公式：`50 + 15 × Z(0.35·CPI + 0.35·PPI + 0.20·GDP平减 + 0.10·70城房价同比)`
- 输入：`cpi_yoy`、`ppi_yoy`、`gdp_deflator`、`house_price_yoy_avg`
- 口径：分项滚动 5 年 Z 分数加权：CPI 35%、PPI 35%、GDP 平减指数代理 20%、70 城房价同比均值 10%；得分 = 50 + 15×Z。

### 外部环境得分 `external_environment`
- 公式：`50 + 15 × Z(0.35·出口 + 0.20·外储 + 0.20·(-USDCNH 3M) + 0.25·沪铜同比)`
- 输入：`exports_yoy`、`fx_reserves`、`usdcnh`、`copper_futures`
- 口径：分项 Z 分数加权：出口同比 35%、外汇储备同比 20%、美元兑离岸人民币 3 个月变动（反向）20%、沪铜同比 25%；进口属内需变量，不纳入外部因子以避免方向混淆；得分 = 50 + 15×Z。

### 政策与流动性得分 `policy_liquidity`
- 公式：`50 + 15 × Z(0.45·(-10Y) + 0.30·(-实际利率) + 0.25·财政相对力度)`
- 输入：`cgb_10y`、`real_rate_10y`、`fiscal_relative_strength`
- 口径：利率类分项取反向 Z（收益率下行 = 宽松）：10Y 国债 45%、10Y 实际利率 30%、财政相对力度 25%；M2 已计入信用条件因子，此处不再重复计权；得分 = 50 + 15×Z。

### 信用脉冲（社融增量 / GDP） `credit_impulse`
- 公式：`Δ(社融TTM / 名义GDP_TTM) × 100`
- 输入：`sf_increment`、`gdp_yoy`
- 口径：信用脉冲 = (社融TTM_t ÷ GDP_TTM_t − 社融TTM_{t-12} ÷ GDP_TTM_{t-12}) × 100。社融 TTM 由月度增量滚动加总；GDP TTM 按月末已公布的最新季度（季末月 ≤ 当月−1）取用，无前视；月度增量源滞后时，用人民银行报告的最新累计增量 + 上年同期尾月增量补出锚点月 TTM。

### M1-M2 剪刀差 `m1_m2_scissors`
- 公式：`M1 同比 − M2 同比`
- 输入：`m1_yoy`、`m2_yoy`
- 口径：M1 同比 − M2 同比（百分点）；M1 采用 2025 年起修订口径，历史值来自官方可比口径。

### 社融存量同比-M2 同比（推算） `sf_m2_scissors`
- 公式：`社融存量同比（推算）− M2 同比`
- 输入：`sf_increment`、`m2_yoy`
- 口径：以人民银行官方存量余额为锚点，按月度增量回溯构造存量序列并计算同比，再减 M2 同比（非直接采用官方存量同比）；最新官方存量同比单独展示，并在锚点月追加官方存量同比/M2 同比口径的补点，不向中间缺失月份插值。

### 10 年期国债实际收益率 `real_rate_10y`
- 公式：`10Y 国债收益率（月末）− 上月 CPI 同比`
- 输入：`cgb_10y`、`cpi_yoy`
- 口径：取每月最后一个交易日的 10Y 国债收益率，减上月 CPI 同比（当月 CPI 于次月中旬发布，使用上月值以避免前视）。

### GDP 平减指数（代理） `gdp_deflator`
- 公式：`名义 GDP 同比（累计）− 实际 GDP 同比`
- 输入：`gdp_yoy`
- 口径：名义 GDP 同比由现行价累计值计算（本期累计 ÷ 上年同期累计 − 1），再减不变价 GDP 同比；属于平减指数同比的近似，不是官方核算值。进入月度评分时按发布时点滞后：月末 t 只使用季末月 ≤ t−1 的季度值（季度 GDP 季末次月中旬发布）。

### 财政相对力度 `fiscal_relative_strength`
- 公式：`名义 GDP 同比 − 财政收入累计同比`
- 输入：`gdp_yoy`、`fiscal_revenue_yoy`
- 口径：名义 GDP 同比（季度值按发布时点前推至月：月末 t 只用季末月 ≤ t−1 的季度）− 财政收入累计同比；仅为方向性代理，不等同于财政脉冲（后者需支出与赤字数据），且收入增速偏低也可能来自税基走弱，方向解释需结合支出端判断。

### 外需相对动能 `external_momentum`
- 公式：`出口同比 − 进口同比`
- 输入：`exports_yoy`、`imports_yoy`
- 口径：出口金额同比 − 进口金额同比（百分点）；价格因素与加工贸易会干扰其经济含义，仅作方向参考。

### 中国金融条件指数（MacroChina FCI） `fci`
- 公式：`0.30·Z(-实际利率) + 0.25·Z(信用脉冲) + 0.15·Z(-USDCNH 3M) + 0.20·Z(沪深300 3M) + 0.10·Z(期限利差)`
- 输入：`real_rate_10y`、`credit_impulse`、`usdcnh`、`csi300`、`term_spread`
- 口径：各分项取滚动 5 年 Z 分数（最多 60 个月、最少 24 个月，截断 ±2.5）：实际利率（反向）30%、信用脉冲 25%、美元兑离岸人民币 3 个月变动（反向）15%、沪深300 3 个月涨跌幅 20%、期限利差 10%；缺失分项自动剔除并重新归一化；仅使用当月及之前数据。

### 地产链景气指数 `property_chain`
- 公式：`0.30·Z(房价扩散) + 0.30·Z(70城房价同比) + 0.20·Z(螺纹钢同比) + 0.20·Z(铁矿石同比)`
- 输入：`house_price_diffusion`、`house_price_yoy_avg`、`rebar_futures`、`iron_ore_futures`
- 口径：分项滚动 5 年 Z 分数（最多 60 个月、最少 24 个月，截断 ±2.5）加权：房价扩散指数 30%、70 城房价同比均值 30%、螺纹钢同比 20%、铁矿石同比 20%；缺失分项剔除并重新归一化；仅使用当月及之前数据。

### 政策立场偏离（10Y 收益率残差） `policy_gap`
- 公式：`10Y 收益率 − (α + β1·增长代理 + β2·价格代理)，滚动 60 个月 OLS`
- 输入：`cgb_10y`、`pmi_mfg`、`indus_va_yoy`、`retail_yoy`、`exports_yoy`、`cpi_yoy`、`ppi_yoy`
- 口径：每月末以过去 60 个月（最少 36 个月）滚动 OLS 回归：10Y 国债收益率 = α + β1·增长代理 + β2·价格代理；增长代理为 PMI、工业增加值、社零、出口的滚动 Z 均值，价格代理为 CPI、PPI 的滚动 Z 均值；取当月实际收益率减拟合值的残差（百分点）。属于政策立场代理，不等同于政策利率。

### 盈利周期代理 `profit_cycle`
- 公式：`0.40·Z(PPI) + 0.35·Z(PMI−50) + 0.25·Z(-实际利率)`
- 输入：`ppi_yoy`、`pmi_mfg`、`real_rate_10y`
- 口径：分项滚动 5 年 Z 分数（最多 60 个月、最少 24 个月，截断 ±2.5）加权：PPI 同比 40%、PMI−50 35%、10Y 实际利率（反向）25%；工业企业利润数据缺失，故以价格—景气—融资成本代理，不等同于利润增速。

### 出口量增速代理（出口额 − PPI） `export_volume_proxy`
- 公式：`出口金额同比 − PPI 同比`
- 输入：`exports_yoy`、`ppi_yoy`
- 口径：出口金额美元同比 − PPI 同比（百分点）；PPI 是国内工业品价格，并非出口价格指数，仅为出口量增速的方向性代理，价格与数量并非可加关系。

### 高频市场景气指数 `highfreq_activity`
- 公式：`0.30·Z(铜20日) + 0.20·Z(螺纹20日) + 0.15·Z(铁矿20日) + 0.20·Z(沪深300 20日) + 0.15·Z(-USDCNH 20日)`
- 输入：`copper_futures`、`rebar_futures`、`iron_ore_futures`、`csi300`、`usdcnh`
- 口径：各分项先计算 20 个交易日涨跌幅，再取滚动 250 个交易日 Z 分数（最少 120 日，截断 ±2.5）加权：沪铜 30%、螺纹钢 20%、铁矿石 15%、沪深300 20%、美元兑离岸人民币（反向）15%；缺失分项剔除并重新归一化；仅使用当日及之前数据。

### 信用脉冲 3 个月动量 `credit_momentum`
- 公式：`信用脉冲 − 3 个月前信用脉冲`
- 输入：`credit_impulse`
- 口径：信用脉冲_t − 信用脉冲_{t−3}（百分点）；正值表示信用推力仍在加速。

### 财政力度 6 个月动量 `fiscal_momentum`
- 公式：`财政相对力度 − 6 个月前财政相对力度`
- 输入：`fiscal_relative_strength`
- 口径：财政相对力度_t − 财政相对力度_{t−6}（百分点）；正值表示财政收入相对名义增长走弱（偏扩张），但可能来自税基走弱，需结合支出端判断。

### M2−名义 GDP 剪刀差 `m2_gdp_gap`
- 公式：`M2 同比 − 名义 GDP 同比（发布时点对齐）`
- 输入：`m2_yoy`、`gdp_yoy`
- 口径：M2 同比 − 名义 GDP 同比（百分点）；名义 GDP 同比按发布时点前推：月末 t 只使用季末月 ≤ t−1 的季度值，避免前视。

## 五因子模型

版本 1.0；滚动窗口最多 60 个月、最少 24 个月，截断 ±2.5；评分映射：50 + 15 × Z，截断 0—100；评分历史起点 2020-01。

- **growth**：`pmi_mfg` 30%、`indus_va_yoy` 20%、`retail_yoy` 20%、`fai_yoy` 15%、`exports_yoy` 15%
- **price**：`cpi_yoy` 35%、`ppi_yoy` 35%、`gdp_deflator` 20%、`house_price_yoy_avg` 10%
- **credit**：`m2_yoy` 25%、`m1_yoy` 20%、`rmb_loan_3m` 20%、`credit_impulse` 20%、`sf_m2_scissors` 15%
- **external**：`exports_yoy` 35%、`fx_reserves_yoy` 20%、`usdcnh_3m` 20%、`copper_yoy` 25%
- **liquidity**：`cgb_10y` 45%、`real_rate_10y` 30%、`fiscal_relative_strength` 25%
- **composite**：`growth` 35%、`credit` 30%、`external` 20%、`liquidity` 15%

## 可证伪信号与资产映射

| 信号 | id | 研究域 | 指标 | 规则 | 滞后 | 主资产 | 持有期 | 失效条件 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 周期象限 | `cycle_quadrant` | 增长与库存周期 | `macro_prosperity` | 增长 Z 与价格 Z 的四象限 | 1M | csi300、csi500、bond_10y_etf、copper | 3M | 若未来 3 个月该象限主资产的收益中位数未跑赢无条件基线，且滚动记分卡命中率低于 50%，则判定该象限的资产含义失效。 |
| 信用脉冲方向 | `credit_impulse_dir` | 信用与流动性 | `credit_impulse` | >0 → expanding；<0 → contracting | 1M | csi300、csi500、copper、bond_10y_etf | 3M | 若信用脉冲方向在未来 3 个月对应资产的条件中位收益不高于无条件基线，且条件胜率低于 50%，则该信号失效。 |
| 金融条件松紧 | `fci_state` | 信用与流动性 | `fci` | ≥0.5 → easy；≤-0.5 → tight；其余 neutral | 1M | csi300、bond_10y_etf、gold_etf、csi500 | 3M | 若宽松状态未来 3 个月权益/债券收益未高于收紧状态，或宽松状态胜率不高于无条件基线，则该信号失效。 |
| 政策立场偏离 | `policy_gap_state` | 政策与市场 | `policy_gap` | ≥0.15 → tight；≤-0.15 → accommodative；其余 neutral | 1M | bond_10y_etf、csi300、csi500 | 3M | 若偏松状态下未来 3 个月债券/权益收益不高于偏紧状态，或条件中位收益不高于无条件基线，则该信号失效。 |
| 地产链景气 | `property_state` | 地产与财政 | `property_chain` | ≥0.5 → booming；≤-0.5 → weak；其余 neutral | 1M | csi300、rebar、copper、csi500 | 3M | 若改善状态下未来 3 个月地产链相关资产（螺纹钢/沪深300）收益未高于走弱状态，则该信号失效。 |
| 外部环境强弱 | `external_state` | 外部与汇率 | `external_environment` | ≥55 → strong；≤45 → weak；其余 neutral | 1M | csi300、usdcnh、copper、csi500 | 3M | 若外部环境偏强时未来 3 个月人民币计价资产收益未高于偏弱时，或 USD/CNH 方向与定义相反，则该信号失效。 |
| 盈利周期代理 | `profit_state` | 增长与库存周期 | `profit_cycle` | ≥0.5 → improving；≤-0.5 → weakening；其余 neutral | 1M | csi300、csi500、csi1000、chinext | 3M | 若盈利周期改善状态下未来 3 个月权益资产收益未高于走弱状态，或改善状态胜率低于 50%，则该信号失效。 |
| 高频市场景气 | `highfreq_state` | 增长与库存周期 | `highfreq_activity` | ≥0.5 → risk_on；≤-0.5 → risk_off；其余 neutral | 0M | csi300、copper、rebar、csi500 | 1M | 若高频景气偏强时未来 1 个月风险资产收益未高于偏弱时，或条件胜率不高于 50%，则该信号失效。 |
| M2−名义 GDP 缺口 | `m2_gdp_state` | 信用与流动性 | `m2_gdp_gap` | >0 → ample；<0 → scarce | 1M | csi300、bond_10y_etf、csi500 | 3M | 若缺口为正时未来 3 个月权益/债券收益未高于缺口为负时，则该信号失效。 |
| 出口量代理方向 | `export_volume_state` | 外部与汇率 | `export_volume_proxy` | >0 → expanding；<0 → contracting | 1M | csi300、usdcnh、copper | 3M | 若出口量代理扩张时未来 3 个月沪深300/铜收益未高于收缩时，则该信号失效。 |
| 信用脉冲动量 | `credit_momentum_state` | 信用与流动性 | `credit_momentum` | >0 → accelerating；<0 → decelerating | 1M | csi300、csi500、copper | 3M | 若信用脉冲加速时未来 3 个月权益/铜收益未高于减速时，则该信号失效。 |
| 财政力度动量 | `fiscal_momentum_state` | 地产与财政 | `fiscal_momentum` | >0 → loosening；<0 → tightening | 1M | csi300、rebar、copper | 3M | 若财政力度动量偏扩张时未来 3 个月权益/螺纹钢收益未高于偏收紧时，则该信号失效。 |

资产：沪深300、中证500、中证1000、创业板指、上证50、中证红利（价格指数）；十年国债 ETF、黄金 ETF（前复权）；螺纹钢、沪铜主连；美元兑离岸人民币。回测规则见 `/methodology` 第六节与 `pipeline/transforms/research.mjs`。
