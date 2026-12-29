# MacroChina

中国宏观研究终端。与同目录的 [MacroEdge](../MacroEdge)（偏重美国与全球大宗商品的宏观投资决策平台）不同，MacroChina 专注中国统计与制度语境下的宏观数据，但不再停留在“读数 + 打分 + 叙述”：

- **按研究问题组织**：指标不再以“特色 / 特别 / 特殊”分层作为主导航，而是重组为六个研究域，每个指标绑定研究域与角色（状态 / 驱动 / 验证 / 资产信号）。
- **自研合成**：在原有五因子与信用脉冲之外，新增中国金融条件指数（FCI）、地产链景气、政策立场偏离（10Y 收益率滚动 OLS 残差）、盈利周期代理、出口量增速代理、高频市场景气、信用脉冲动量、财政力度动量、M2−名义 GDP 缺口等 10 个自研口径。
- **资产映射与回测**：把 12 个信号接到 A 股宽基/风格、十年国债 ETF、黄金 ETF、商品与离岸人民币，做时点正确、非重叠抽样的前瞻收益、条件分布、无条件基线与事件研究。
- **可证伪**：每个信号固定状态阈值、发布滞后、持有期、主资产与失效条件，并维护 `data/claim-ledger.json` 台账，逐月记录、到期自动结算。

| | MacroEdge | MacroChina |
| --- | --- | --- |
| 研究对象 | 美国与全球大宗商品（黄金、全球流动性、组合信号） | 中国宏观（增长、信用、地产财政、通胀、外部、政策市场） |
| 指标组织 | 决策信号模块 | 六个研究域 × 四种角色 × 十二个可证伪信号 |
| 数据与存储 | 纯静态 JSON + Python 同步脚本 | 版本化 JSON 数据产品（含研究回测与台账）+ Node 管道 |
| 部署 | Cloudflare Workers（SSR） | 任意静态托管（纯静态输出） |

MacroChina 本身是**零后端、零数据库、纯静态**的：根目录的 Node 数据管道负责抓取与计算，产出 `data/` 下的 JSON 数据产品；`web/` 是 Astro + React 岛 + ECharts 的静态站点，构建时把同一份 JSON 暴露为静态端点。

## 快速开始

```bash
# 1. 同步数据（抓取 → 转换 → 自研合成 → 评分 → 研究域回测 → 校验 → 写入 data/）
npm run sync

# 2. 运行测试（统计工具单测 + 数据产品契约 + 研究域/回测契约）
npm test

# 3. 安装前端依赖并启动开发服务器
npm --prefix web install
npm run dev            # http://localhost:4321

# 4. 构建与本地预览静态站点
npm run build
npm run preview        # http://localhost:4322
```

要求 Node.js ≥ 20。数据管道没有任何第三方依赖；前端依赖见 `web/package.json`。

## 核心功能模块

| 模块 | 路由 | 能做什么 |
| --- | --- | --- |
| **研究总览** | `/` | 当前周期象限与五因子；本月有效判断（按 \|t\| 排序）；六个研究域入口；资产统计速览；最近 claim 台账与命中率 |
| **研究域总览** | `/domains` | 六个研究域卡片：指标数、信号数、主读指标最新值；读法说明 |
| **研究域详情** | `/domains/[domain]` | 研究问题、主读指标卡（含迷你走势与 Z/分位）、本域信号当前判断与证据表、按角色分组的全部指标、相关资产表现 |
| **资产映射** | `/mapping` | 选择信号 / 资产 / 持有期（1/3/6/12M）与指标（超额中位 / 条件中位 / 胜率）：各状态条件收益表、条件中位 vs 基线柱状图、当前状态信号×资产热力矩阵、事件研究路径（[-5,+60] 交易日）、资产统计 |
| **信号记分卡** | `/scorecard` | 12 个信号契约：当前状态、判断文本、证据（条件中位、基线、胜率、超额、t）、失效条件；完整 claim 台账（信号月、数据月、入场、到期、实际收益、命中/落空/待结算） |
| **指标字典** | `/indicators` | 50 个指标的总表：按研究域、类别（11 类）、频率筛选，关键词搜索，排序；最新值、变化、5 年分位、迷你走势、滞后标记；支持导出 CSV |
| **指标详情** | `/indicators/[id]` | 单个指标的全景页：最新读数与变动、统计、时间范围切换、口径与方法、自动解读、合成输入、公式、同类别相关指标 |
| **报告工坊** | `/reports` | 3 套模板、可选章节、数据表与迷你走势开关；Markdown 下载/复制与打印 PDF，全部在浏览器本地完成 |
| **方法论** | `/methodology` | 研究域与角色、五因子权重、打分/象限/叙述规则、数据来源与更新链路、资产映射与回测规则、信号契约与台账、关键约束、扩展指南 |

历史页面 `/special`（特别观察）与 `/regime`（周期定位）仍保留构建，但不再出现在主导航；主导航为：总览 / 研究域 / 资产映射 / 信号记分卡 / 指标字典 / 报告工坊 / 方法论。

## 研究域与信号

指标定义集中在 `pipeline/registry.mjs`，研究域、信号契约与资产清单集中在 `pipeline/research-config.mjs`，两者共同构成唯一事实来源。

| 研究域 | id | 核心问题 | 主读指标 | 信号 |
| --- | --- | --- | --- | --- |
| 增长与库存周期 | `growth-cycle` | 增长在什么位置、盈利环境是否配合 | 增长动能、PMI、盈利周期代理、高频景气 | 周期象限、盈利周期、高频景气 |
| 信用与流动性 | `credit-liquidity` | 信用脉冲方向、金融条件松紧 | 信用脉冲、FCI、信用条件、M2−GDP 缺口 | 信用脉冲方向、金融条件、信用动量、M2−GDP 缺口 |
| 地产与财政 | `property-fiscal` | 地产链是否见底、财政是否加码 | 地产链景气、房价扩散、财政相对力度、财政动量 | 地产链景气、财政动量 |
| 通胀与价格传导 | `inflation-prices` | 价格温度与政策空间 | 价格温度、PPI、CPI、GDP 平减 | 周期象限 |
| 外部与汇率 | `external-fx` | 外需的量与价、汇率与外部约束 | 外部环境、出口、USD/CNH、出口量代理 | 外部环境、出口量方向 |
| 政策与市场 | `policy-markets` | 政策立场偏离与资产定价 | 政策立场偏离、政策流动性、10Y 国债、沪深300 | 政策立场偏离、周期象限 |

**新增自研指标（10 个）**：`fci`（金融条件指数）、`property_chain`（地产链景气）、`policy_gap`（政策立场偏离）、`profit_cycle`（盈利周期代理）、`export_volume_proxy`（出口量代理）、`highfreq_activity`（高频市场景气）、`credit_momentum`（信用脉冲 3M 动量）、`fiscal_momentum`（财政力度 6M 动量）、`m2_gdp_gap`（M2−名义 GDP 缺口）、`csi300`（沪深300，作为市场状态与合成输入）。全部口径、公式与输入见 [`docs/indicators.md`](docs/indicators.md)。

**诚实的代理与数据缺口**：工业企业利润、产成品库存、DR007、土地出让金等数据没有稳定的免费来源，因此“库存周期”用价格—景气—融资成本代理（`profit_cycle`）替代，“财政脉冲”以收入相对名义增长的力度与动量代理（`fiscal_relative_strength` / `fiscal_momentum`），并在指标说明与页面上明确标注为代理而非官方口径。

## 资产映射与回测规则

- **资产（11 类）**：沪深300、中证500、中证1000、创业板指、上证50、中证红利（价格指数，不含股息）；十年国债 ETF（511260）、黄金 ETF（518880）（前复权，含分红再投资）；螺纹钢、沪铜主连（不含展期损益）；美元兑离岸人民币（数值上升 = 人民币贬值）。
- **持有期**：1 / 3 / 6 / 12 个月。每个“信号 × 资产 × 持有期”都给出同一样本期的无条件基线与条件分布。
- **发布滞后**：宏观月频信号统一滞后 1 个月才用于交易（月末 t 只用 t−1 月数据）；日频市场信号（高频市场景气）月末收盘确认、滞后 0。
- **入场 / 出场**：信号月末后的下一交易日收盘入场，持有期末月末收盘出场；不使用信号收盘前的任何信息。
- **非重叠抽样**：步长等于持有期，避免重叠样本虚增显著性；条件组与基线共用同一组样本月份。
- **统计量**：样本数、均值、中位数、胜率、超额均值/中位、Welch t；条件样本 < 10 不出具结论。
- **事件研究**：周期象限、信用脉冲方向、金融条件、政策立场、地产链景气在状态切换前后 [-5, +60] 交易日的平均累计收益路径。
- **局限**：未计交易成本、滑点、税费与期货展期；指数不含股息；历史关系可能失效；仅用于个人研究，不构成投资建议。

## 信号契约与 Claim 台账

每个信号固定指标、状态阈值、发布滞后、持有期、主资产与失效条件。每月同步时：

1. 计算当前有效状态与条件证据（样本不足 10 个则标记“样本不足”，不出具结论）。
2. 将当月有效判断写入 `data/claim-ledger.json`：信号月、数据月、状态、资产、持有期、方向（相对基线）、基线中位数、失效条件。
3. 对到期条目按实际收益与基线中位数自动结算：方向为正时实际收益高于基线中位数记命中，方向为负则相反。
4. 台账随代码版本化，事后不改写；记分卡展示命中率与已结算条目的平均超额。

## 数据来源与更新方式

| 数据源 | 覆盖指标 | 抓取方式 | 更新节奏 |
| --- | --- | --- | --- |
| 东方财富数据中心 `datacenter-web.eastmoney.com` | 13 张 `RPT_ECONOMY_*` 报表：GDP、工增、社零、固投、进出口、CPI、PPI、PMI、货币供应、贷款、外储、财政、消费者信心 | JSON API | 月度，约每月 15—20 日 |
| 东方财富数据中心 `RPT_ECONOMY_HOUSE_PRICE` | 70 城新房价格指数 → 扩散指数、同比均值 | JSON API | 月度，约每月 15 日 |
| 新浪财经 `InnerFuturesNewService.getDailyKLine` | 螺纹钢 RB0、铁矿石 I0、沪铜 CU0 连续合约 | JSONP 日 K | 交易日收盘后 |
| 新浪财经 `fx_susdcnh` + `hq.sinajs.cn` | 美元兑离岸人民币 | JSONP + 实时补齐 | 交易日 |
| 东方财富中债收益率 `RPTA_WEB_TREASURYYIELD` | 10Y、2Y 国债收益率 → 期限利差 | JSON API（分页） | 交易日 |
| 腾讯证券 `web.ifzq.gtimg.cn` 日线 | 沪深300/中证500/中证1000/创业板指/上证50/中证红利、十年国债 ETF、黄金 ETF | JSON API（640 根分页回溯至 2018） | 交易日收盘后 |
| 商务部 `data.mofcom.gov.cn` | 社会融资规模增量（滞后源） | POST JSON | 月度，滞后数月 |
| 人民银行《金融统计数据报告》列表页 | 社融存量与同比、M2 锚点 | 网页正则解析 | 月度，约每月 10—14 日 |

**更新链路**（`npm run sync`）：

1. **抓取**：每个适配器通过 `withCache(name, loader)` 包装，原始响应落盘 `.cache/*.json`；上游失败或限流时自动回退最近缓存，并在 `manifest.json` 标记 `cache-fallback`。资产行情单独缓存（`market-assets`），与高频指标源互不拖累。
2. **转换**：`transforms/series.mjs` 统一口径，并计算 10 个研究域自研指标（FCI、地产链景气、政策立场偏离、盈利周期代理、出口量代理、高频景气、信用/财政动量、M2−GDP 缺口）。
3. **评分**：`transforms/scores.mjs` 计算五因子滚动 Z（最多 60 月、最少 24 月、截断 ±2.5）→ 0—100 分 → 象限；评分历史自 2020-01 起；季度 GDP 按发布时点滞后使用，月度 CPI 滞后一期。
4. **富化**：`transforms/enrich.mjs` 生成最新值、变动、同比、Z、分位、迷你走势、滞后标记，并附加研究域与角色。
5. **叙述**：`transforms/narratives.mjs` / `narratives.en.mjs` 规则生成中英文标题、要点与七段解读。
6. **研究回测**：`transforms/research.mjs` 生成 `data/research.json`（信号、回测矩阵、事件研究、资产统计、台账）与 `data/assets.json`（资产月度序列与统计）；读取并更新 `data/claim-ledger.json`。
7. **校验**：`lib/validate.mjs` 检查指标数量、日期升序、最新值一致、评分范围、锚点合理性与滞后告警；有错误时同步失败退出。
8. **落盘**：`data/macro-china.json`、`data/research.json`、`data/assets.json`、`data/claim-ledger.json`、`data/manifest.json`、`data/snapshots/macro-china-{日期}.json`。

## 主题、语言、动效与跨站导航

- **布局**：页首仅保留主导航栏（7 个入口）；页脚保留版权/同步信息；所有模块入口统一走顶部菜单。
- **深浅主题（三档）**：`auto → light → dark`，与 MacroEdge 共用 `localStorage.theme`、`html[data-theme]` 约定；ECharts 通过 `lib/chartTheme.ts` 的 `paletteFor(theme)` 换用暗色色板。
- **中英双语**：`localStorage.lang` 与 `html[data-lang]` 驱动；React 岛用 `useLang()` 订阅 `mc:lang`；静态文案由 Layout 引导脚本替换；方法论中英文整块共存。
- **英文数据**：指标 `nameEn / shortNameEn / descriptionEn / methodologyEn`、来源、象限、研究域（`nameEn`）与英文叙述 `narrativesEn`；信号含 `nameEn`、`labelEn`。
- **跨站导航组件 `<em-stations>`**：页脚上方 `mode="bar"`，`current="macrochina"`，随主题与语言同步。

## 用户交互流程

1. **晨间判断**：研究总览 → 看当前象限与五因子 → 读本月有效判断（含样本与 t 值）→ 进入最关心的研究域。
2. **域内研究**：研究域详情 → 看研究问题与主读指标 → 读本域信号证据表 → 查按角色分组的指标 → 点击指标看口径与公式。
3. **验证信号**：资产映射 → 选信号/资产/持有期 → 看各状态条件收益与基线对比、事件研究路径 → 在热力矩阵中横向比较信号与资产。
4. **检验可证伪性**：信号记分卡 → 读契约与失效条件 → 查 claim 台账的命中率与到期结算。
5. **产出报告**：报告工坊 → 选模板 → 勾章节 → 预览 → 下载 Markdown 或打印 PDF。

## 项目结构

```
MacroChina/
├─ package.json               # 根脚本：sync / test / build / dev / preview / typecheck
├─ pipeline/                  # Node 数据管道（零依赖，ESM）
│  ├─ sync.mjs                # 入口：抓取 → 转换 → 评分 → 富化 → 叙述 → 研究回测 → 校验 → 落盘
│  ├─ registry.mjs            # 指标注册表：50 指标、类别、来源、公式、五因子权重
│  ├─ research-config.mjs     # 六个研究域、指标角色、12 个信号契约、资产元数据
│  ├─ labels.en.mjs           # 英文元数据（类别/象限/指标/来源）
│  ├─ anchors.mjs             # 官方存量锚点（社融）
│  ├─ lib/                    # http（重试+缓存回退）、stats、dates、validate
│  ├─ sources/                # eastmoney / market（新浪+腾讯资产）/ mofcom / pbc 适配器
│  ├─ transforms/             # series → scores → enrich → narratives → research
│  └─ test/                   # stats.test.mjs、dataset.test.mjs
├─ data/                      # 数据产品（版本化）
│  ├─ macro-china.json        # 完整数据集（meta / narratives / regime / indicators）
│  ├─ research.json           # 研究域信号、回测矩阵、事件研究、台账
│  ├─ assets.json             # 资产月度序列与统计
│  ├─ claim-ledger.json       # 可证伪判断台账
│  ├─ manifest.json           # 轻量清单：日期、源状态、校验结果、滞后指标
│  └─ snapshots/              # 每日快照
├─ web/                       # Astro 5 + React 19 + ECharts 5 静态站点
│  ├─ src/pages/              # index / domains / mapping / scorecard / indicators / reports / methodology
│  │  └─ data/                # /data/macro-china.json、research.json、assets.json 等静态端点
│  ├─ src/components/         # Header / Ticker / Footer
│  ├─ src/react/              # ResearchHome / DomainPage / AssetMapping / Scorecard / IndicatorExplorer / RegimeLab 等
│  ├─ src/lib/                # types、data、research、format、chartTheme、report、i18n、theme
│  └─ src/styles/global.css   # 纸本 + 朱砂 + 墨色设计系统、暗色令牌、响应式、打印样式
├─ docs/indicators.md         # 50 个指标清单、口径、合成公式与信号表
└─ .github/workflows/sync.yml # 定时同步 + 测试 + 构建
```

## 关键约束

- **无前视**：第 t 期 Z 分数只用 t−1 期及之前的滚动窗口；季度 GDP 按发布时点滞后；实际利率使用上月 CPI；回测宏观信号再滞后 1 个月、下一交易日入场。
- **非重叠与最小样本**：前瞻收益按持有期步长抽样；条件样本 < 10 不出具结论。
- **不填充**：缺失分项从加权平均中剔除并重新归一化权重；覆盖度不足的因子记空。
- **代理显式标注**：库存周期、盈利周期、财政脉冲、出口量等均为代理口径，名称、说明与页面上明确标注，不冒充官方数据。
- **推算值显式标注**：社融存量同比由人民银行锚点 + 月度增量推算；依赖滞后源的信用动量指标会标记“更新滞后”。
- **台账不改写**：`claim-ledger.json` 记录当时判断与失效条件，到期自动结算，事后不可修改。
- **静态无后端**：没有登录、没有数据库、没有服务端计算；报告在浏览器本地生成，数据不上传。
- **非投资建议**：合成分数、信号判断与回测结果属于平台研究，仅用于个人研究。

## 可扩展性

- **加指标**：在 `pipeline/registry.mjs` 注册定义 → 在 `transforms/series.mjs` 加标准化逻辑 → 在 `research-config.mjs` 绑定研究域与角色 → `npm run sync`。页面、筛选、报告自动出现该指标。
- **加信号**：在 `research-config.mjs` 的 `SIGNALS` 增加状态规则、滞后、主资产与失效条件；回测引擎、记分卡、资产映射与台账自动纳入。
- **加资产**：在 `sources/market.mjs` 的 `ASSET_TARGETS` 增加腾讯代码，或加入 `EXTRA_ASSETS` 复用已有序列；回测矩阵与统计自动扩展。
- **改模型**：权重集中在 `MODEL` 常量；新增因子只需增加权重表与一次 `weightedAverage` 调用。
- **换部署**：`web/dist` 为纯静态产物，可托管于任意静态主机。

## 文档与测试

- 指标清单、公式与信号表：[`docs/indicators.md`](docs/indicators.md)
- 站点内方法论：`/methodology`
- 测试：`npm test`（8 项：统计工具 + 数据契约 + 研究域/回测契约——50 指标、研究域归属、信号状态、基线/样本门槛、事件研究路径、台账结算字段）
- 类型检查：`npm run typecheck`；构建：`npm run build`
