# MacroChina

中国宏观经济研判平台。与同目录的 [MacroEdge](../MacroEdge)（偏重美国与全球大宗商品的宏观投资决策平台）不同，MacroChina 专注中国统计与制度语境下的宏观数据，用**特色指标、特别指标、特殊指标**三层体系组织 40 个指标，并在此之上提供五因子周期定位、规则驱动的自动叙述与可交付的研究报告。

| | MacroEdge | MacroChina |
| --- | --- | --- |
| 研究对象 | 美国与全球大宗商品（黄金、全球流动性、组合信号） | 中国宏观（增长、价格、信用、外部、财政、地产） |
| 指标组织 | 决策信号模块 | 特色 / 特别 / 特殊三层 × 十类 |
| 数据与存储 | 纯静态 JSON（`public/data/`）+ Python 同步脚本 | 版本化 JSON 数据产品 + Node 管道 |
| 部署 | Cloudflare Workers（SSR） | 任意静态托管（纯静态输出） |

MacroChina 本身是**零后端、零数据库、纯静态**的：根目录的 Node 数据管道负责抓取与计算，产出 `data/` 下的 JSON 数据产品；`web/` 是 Astro + React 岛 + ECharts 的静态站点，构建时把同一份 JSON 暴露为静态端点。

## 快速开始

```bash
# 1. 同步数据（抓取 → 转换 → 评分 → 叙述 → 校验 → 写入 data/）
npm run sync

# 2. 运行测试（统计工具单测 + 数据产品契约测试）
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
| **总览 Dashboard** | `/` | 一句话结论 + 综合景气仪表盘 + 五因子条；8 张核心读数卡（含迷你走势）；增长/价格四象限散点；信用脉冲与 M1-M2 剪刀差；本月研判（5 条要点 + 7 段解读）；三层体系入口；数据更新日历；报告工坊入口 |
| **指标中心** | `/indicators` | 40 个指标的总表：按层级（特色/特别/特殊）、类别（10 类）、频率（月/季/日）筛选，关键词搜索，按默认（类别与层级）/名称/最新值排序；每行展示最新值、较前值、同比、近 5 年分位、迷你走势与数据日期，滞后指标带标记；支持导出当前筛选结果为 CSV |
| **指标详情** | `/indicators/[id]` | 单个指标的全景页：最新读数与变动、滞后提示、四项统计（较前值/较上年同期/分位/Z 分数）、可切换时间范围（1/3/5 年/全部）的历史走势、口径与方法、自动解读、合成输入、公式、同类别相关指标 |
| **特别观察** | `/special` | 8 个高频/另类指标（商品期货、汇率、国债收益率、期限利差、房价扩散与同比均值）：常一并列图、房价面板、八张指标卡、信号矩阵（水平/变化/同比/Z/分位/状态）、交叉验证读法 |
| **周期定位** | `/regime` | 当前状态卡与五因子仪表盘；增长—价格四象限轨迹（2023-01 至今）；五因子得分历史曲线；象限历史分布；近 12 个月因子热力图；模型规则与读法 |
| **报告工坊** | `/reports` | 3 套模板、8 个可选章节、数据表与迷你走势开关、自定义标题；右侧实时排版预览；下载 Markdown、复制 Markdown、打印 / 另存为 PDF（A4 打印样式），全部在浏览器本地完成 |
| **方法论** | `/methodology` | 三层指标体系、五因子权重与公式、打分/象限/叙述规则、数据来源与更新链路、关键约束、扩展指南（锚点 `#tiers` `#model` `#data` `#limits` 等） |

## 指标体系与展示形式

40 个指标按「三层 × 十类」组织，定义集中在 `pipeline/registry.mjs`，是所有页面与报告的唯一事实来源。

| 层级 | 数量 | 定位 | 视觉标识 |
| --- | --- | --- | --- |
| **特色指标** `featured` | 19 | 官方口径：GDP、工增、社零、固投、进出口、CPI/PPI、PMI、M2/M1、贷款、社融增量、外储、黄金储备、财政收入、消费者信心 | 朱砂红 |
| **特别指标** `special` | 8 | 高频 / 市场交易型 / 另类：螺纹钢、铁矿石、沪铜期货主连，10Y 国债、10Y-2Y 利差，USD/CNH，70 城房价扩散指数与同比均值 | 赭金 |
| **特殊指标** `synthetic` | 13 | 平台合成：五因子得分与综合景气、信用脉冲、M1-M2 与社融-M2 剪刀差、实际利率、GDP 平减（代理）、财政相对力度、外需相对动能 | 青黛 |

十个类别：增长、价格、信用、外部、财政、地产、流动性、工业品、景气、周期。

**展示形式**：每个指标统一携带 `latest / delta / yoyPct / yoyDelta / zscore / percentile / spark / history / stale` 字段，页面用同一套组件渲染——标签（层级色）、表格行、卡片、迷你走势、可缩放历史图、详情页统计条。比率型指标（`%`、`pp`、`点`、`分`）只展示百分点变动，不展示无意义的百分比同比。涨红跌绿遵循 A 股习惯。

完整清单、口径与合成公式见 [`docs/indicators.md`](docs/indicators.md)。

## 数据来源与更新方式

| 数据源 | 覆盖指标 | 抓取方式 | 更新节奏 |
| --- | --- | --- | --- |
| 东方财富数据中心 `datacenter-web.eastmoney.com` | 13 张 `RPT_ECONOMY_*` 报表：GDP、工增、社零、固投、进出口、CPI、PPI、PMI、货币供应、贷款、外储、财政、消费者信心 | JSON API | 月度，约每月 15—20 日 |
| 东方财富数据中心 `RPT_ECONOMY_HOUSE_PRICE` | 70 城新房价格指数 → 扩散指数、同比均值 | JSON API | 月度，约每月 15 日 |
| 新浪财经 `InnerFuturesNewService.getDailyKLine` | 螺纹钢 RB0、铁矿石 I0、沪铜 CU0 连续合约 | JSONP 日 K | 交易日收盘后 |
| 新浪财经 `fx_susdcnh` + `hq.sinajs.cn` | 美元兑离岸人民币 | JSONP + 实时补齐 | 交易日 |
| 东方财富中债收益率 `RPTA_WEB_TREASURYYIELD` | 10Y、2Y 国债收益率 → 期限利差 | JSON API（分页） | 交易日 |
| 商务部 `data.mofcom.gov.cn` | 社会融资规模增量（滞后源） | POST JSON | 月度，滞后数月 |
| 人民银行《金融统计数据报告》列表页 | 社融存量与同比、M2 锚点 | 网页正则解析 | 月度，约每月 10—14 日 |

**更新链路**（`npm run sync`）：

1. **抓取**：每个适配器通过 `withCache(name, loader)` 包装，原始响应落盘 `.cache/*.json`；上游失败或限流时自动回退最近缓存，并在 `manifest.json` 标记 `cache-fallback`。
2. **转换**：`transforms/series.mjs` 统一口径——月度日期归一到 `YYYY-MM-01`、固投由累计值算同比、GDP 平减为代理值、社融存量以人民银行官方存量/同比为锚点按月度增量回溯外推、信用脉冲 = Δ(社融 TTM / 名义 GDP TTM)、实际利率 = 10Y − CPI、房价扩散指数 = 环比上涨城市占比。
3. **评分**：`transforms/scores.mjs` 计算五因子滚动 Z（最多 60 月、最少 24 月、截断 ±2.5）→ 0—100 分 → 象限；季度 GDP 按发布时点滞后使用，月度 CPI 滞后一期。
4. **富化**：`transforms/enrich.mjs` 生成最新值、变动、同比、Z、分位、迷你走势、滞后标记；合成因子卡片的 Z/分位直接采用周期模型的因子 Z，日频指标分位窗口为 1250 个交易日（5 年）。
5. **叙述**：`transforms/narratives.mjs` 规则生成标题、要点与七段解读；`transforms/narratives.en.mjs` 以同阈值同分支产出英文版 `narrativesEn`。
6. **校验**：`lib/validate.mjs` 检查指标数量、日期升序、最新值一致、评分范围、锚点合理性与滞后告警；有错误时同步失败退出。
7. **落盘**：`data/macro-china.json`（约 430 KB）、`data/manifest.json`、`data/snapshots/macro-china-{日期}.json`。

**自动更新**：`.github/workflows/sync.yml` 在工作日收盘后（北京时间 18:30）与每月 15—20 日（北京时间 11:00）自动同步、跑测试、构建并提交 `data/` 变更，同时上传站点产物。也可随时手动 `workflow_dispatch`。

## 可视化与报告能力

- **图表**：ECharts 5 封装为 React 岛组件——四象限散点（增长 Z × 价格 Z，含当月高亮与历史轨迹）、多序列折线、双轴图（房价扩散与同比）、环形图（象限分布）、信用脉冲面积图、半圆仪表盘（SVG）、迷你走势（SVG）、因子热力图（HTML 表格）。
- **自动叙述**：规则驱动而非生成式模型，所有数字直接取自数据文件，图表与文字不会矛盾；每段解读附带风险口径提示。
- **报告工坊**：`中国宏观全景月报`、`信用与流动性观察`、`特别指标高频跟踪` 三套模板；章节可自由勾选；预览即最终版式；支持 Markdown 下载 / 复制与打印为 PDF；报告内嵌数据表与迷你走势可选。
- **数据快照**：每日一份完整 JSON，可复现任意一天的读数与判断。

## 主题、语言、动效与跨站导航

- **布局精简**：页首仅保留主导航栏（原深色状态条已移除，数据同步时间与版本在页脚底部展示）；页脚只保留版权/同步信息，所有模块入口统一走顶部菜单。
- **滚动条与布局稳定**：参考 MacroEdge 的 8px 细滚动条（透明轨道、`--line-strong` 圆角滑块、hover 转 `--muted`；Firefox 用 `scrollbar-width: thin` / `scrollbar-color`），并在 `html` 启用 `scrollbar-gutter: stable` 常驻滚动条槽位。React 岛（`client:only`）延迟挂载、页面高度变化或跨页跳转时，槽位始终占用固定宽度，避免滚动条出现/隐藏引起内容左右闪烁。
- **动效体系**：借鉴 soulcreator 主站与 MacroEdge 的动效节奏，统一 `--ease: cubic-bezier(0.22, 0.61, 0.36, 1)` 与 `--dur-1/2/3` 令牌。包含首屏分层入场（Hero / 行情条 / 8 张读数卡按 `--i` 交错 55ms）、IntersectionObserver 一次性滚动渐入（兼容 React 岛延迟挂载，打印时强制全显）、顶部滚动进度条（rAF + `transform: scaleX`）、仪表盘端点呼吸脉冲、SVG 弧线与迷你走势描边、按钮与卡片 hover 上浮 / 箭头位移 / 色条联动、筛选与报告切换淡入、同源跨页 `@view-transition` 淡入淡出，以及主题切换时的临时颜色过渡（`html.mc-theme-switch`）。所有动效在 `prefers-reduced-motion: reduce` 下自动降级，无 JS 时内容默认可见。
- **深浅主题（三档）**：顶栏右侧按钮循环 `auto → light → dark`，与 MacroEdge 及主站共用约定——`localStorage.theme`、`html[data-theme="light|dark"]`、`html[data-theme-pref="auto|light|dark"]`、`meta[name=theme-color]`。`Layout.astro` 头部内联脚本在首帧前写入属性避免闪烁；`auto` 跟随 `prefers-color-scheme`。ECharts 通过 `lib/chartTheme.ts` 的 `paletteFor(theme)` / `axesFor(theme)` 换用暗色色板（语义色提亮、网格与纸面压暗），React 岛用 `useTheme()` 订阅 `mc:theme` 事件同步。
- **中英双语**：同一按钮切换 `zh / en`，持久化在 `localStorage.lang`，`html[data-lang]` 为唯一事实来源。React 岛用 `useLang()` 订阅 `mc:lang`；Astro 静态文案（顶栏、行情条、页脚、404）用 `data-i18n-zh/en` 属性由 Layout 引导脚本替换，同时更新 `document.title`、meta description 与 `<em-stations lang>`；方法论页的中英文整块共存，由 CSS 按 `html[data-lang]` 显隐，无 JS 依赖。
- **英文数据**：数据管道产出英文元数据与英文叙述——指标 `nameEn / shortNameEn / descriptionEn / methodologyEn / staleReasonEn`、来源 `source.nameEn / viaEn`、`meta.tiers[].labelEn/descEn`、`meta.categories[].labelEn`、`meta.quadrants[].labelEn/shortEn/descEn`、`meta.notesEn`、`sourceStatus[].nameEn/noteEn`，以及完整英文叙述 `narrativesEn`（与中文同阈值、同分支规则）。文案集中在 `pipeline/labels.en.mjs` 与 `pipeline/transforms/narratives.en.mjs`。
- **跨站导航组件 `<em-stations>`**：引用主站 `https://soulcreator.cn/embed/stations.js`（零依赖 Web Component）。全站页脚上方仅保留一个 `mode="bar"`，传 `current="macrochina"`；`lang` 随语言切换、主题通过 `MutationObserver` 跟随 `html[data-theme]`，配色由宿主 CSS 变量 `--em-accent / --em-bg / --em-card-bg / --em-border / --em-text / --em-muted` 穿透 Shadow DOM 覆盖。主站侧已在 `soulcreator/src/data/site.ts` 的 `stations` 数组登记 `macrochina`，并新增 `src/content/stations/{zh,en}/macrochina.md` 详情页；重新构建/部署主站后，远端 `embed/stations.json` 与 `embed/stations.js` 才包含本站在内，届时当前站高亮生效。

## 用户交互流程

1. **晨间三分钟**：打开总览 → 读 Hero 结论与综合景气仪表盘 → 扫 8 张核心读数卡（红涨绿跌）→ 看四象限位置 → 读「本月研判」五条要点。
2. **从现象到证据**：总览点击任一指标卡 → 指标详情 → 切换时间范围 → 看口径与方法、自动解读、相关指标；或在指标中心用层级/类别/频率/关键词筛选后进入详情。
3. **高频交叉验证**：特别观察 → 商品与汇率常一图 → 信号矩阵找极端 Z / 分位 → 读「先行 / 背离 / 确认」三种读法 → 点击卡片进入详情。
4. **周期定位**：周期定位 → 看当前象限与五因子强弱 → 回看象限轨迹与热力图 → 在方法论核对权重与规则。
5. **产出报告**：报告工坊 → 选模板 → 勾章节 → 开数据表/迷你走势 → 预览 → 下载 Markdown 或打印 PDF；或从总览「打开报告工坊」一键进入。

## 项目结构

```
MacroChina/
├─ package.json               # 根脚本：sync / test / build / dev / preview
├─ pipeline/                  # Node 数据管道（零依赖，ESM）
│  ├─ sync.mjs                # 入口：抓取 → 转换 → 评分 → 富化 → 叙述 → 校验 → 落盘
│  ├─ registry.mjs            # 指标注册表：40 指标、3 层级、10 类别、模型权重
│  ├─ labels.en.mjs           # 英文元数据（层级/类别/象限/指标/来源）
│  ├─ anchors.mjs             # 官方存量锚点（社融）
│  ├─ lib/                    # http（重试+缓存回退）、stats、dates、validate
│  ├─ sources/                # eastmoney / market / mofcom / pbc 适配器
│  ├─ transforms/             # series → scores → enrich → narratives（含 narratives.en）
│  └─ test/                   # stats.test.mjs、dataset.test.mjs
├─ data/                      # 数据产品（版本化）
│  ├─ macro-china.json        # 完整数据集（meta / narratives / narrativesEn / regime / indicators）
│  ├─ manifest.json           # 轻量清单：日期、源状态、校验结果、滞后指标
│  └─ snapshots/              # 每日快照
├─ web/                       # Astro 5 + React 19 + ECharts 5 静态站点
│  ├─ src/pages/              # index / indicators / special / regime / reports / methodology
│  │  └─ data/                # /data/macro-china.json 与 /data/manifest.json 静态端点
│  ├─ src/components/         # Header / Ticker / Footer（Astro，含 data-i18n 双语属性）
│  ├─ src/react/              # 6 个 React 岛 + HeaderTools（主题/语言切换）+ charts / ui
│  ├─ src/lib/                # types、data、format、chartTheme、report、i18n、theme、server-data
│  └─ src/styles/global.css   # 纸本 + 朱砂 + 墨色设计系统、暗色令牌、响应式、打印样式
├─ docs/indicators.md         # 40 个指标清单、口径与合成公式
└─ .github/workflows/sync.yml # 定时同步 + 测试 + 构建
```

## 关键约束

- **无前视**：第 t 期 Z 分数只用 t−1 期及之前的滚动窗口，不使用全样本统计；季度 GDP 按发布时点滞后（月末 t 只使用季末月 ≤ t−1 的季度），实际利率使用上月 CPI。
- **不填充**：缺失分项从加权平均中剔除并重新归一化权重；覆盖度不足的因子记空，不用旧值冒充当期值。
- **推算值显式标注**：社融存量同比由人民银行锚点 + 月度增量推算，名称、说明、详情页与校验告警均标注；信用脉冲等 3 个依赖滞后源的指标在 2026-04 后止步并标记「更新滞后」，不参与当期合成。
- **口径不改写**：GDP 用累计同比，固投由累计值算同比，房价用 70 城均值与扩散指数；全部写在指标的 `methodology` 字段。
- **静态无后端**：没有登录、没有数据库、没有服务端计算；报告在浏览器本地生成，数据不上传。
- **外部依赖**：数据源均为公开接口或网页，可能改版、限流；失败时回退缓存并标注，宁可显示「旧但真」的数据。
- **非投资建议**：合成分数与自动叙述属于平台观点，仅用于研究。

## 可扩展性

- **加指标**：在 `pipeline/registry.mjs` 注册定义 → 在 `sources/eastmoney.mjs` 加报表映射（若已有报表）→ 在 `transforms/series.mjs` 加标准化逻辑 → `npm run sync`。页面、筛选、报告自动出现该指标。
- **加数据源**：实现返回 `{ data, fromCache, cachedAt }` 的适配器并用 `withCache` 包装，其余环节不感知来源。
- **改模型**：权重集中在 `MODEL` 常量；新增因子只需增加权重表与一次 `weightedAverage` 调用。
- **加模板/章节**：在 `web/src/lib/report.ts` 的 `TEMPLATES`、`SECTION_DEFS` 注册，报告工坊自动多一个选项。
- **换部署**：`web/dist` 为纯静态产物，可托管于任意静态主机；若部署在子路径，在 `web/astro.config.mjs` 设置 `site` 与 `base`。

## 文档与测试

- 指标清单与公式：[`docs/indicators.md`](docs/indicators.md)
- 站点内方法论：`/methodology`
- 测试：`npm test`（7 项：统计工具 + 数据契约——40 指标、层级计数、校验通过、无未来日期、滞后标记）
- 类型检查：`npm run typecheck`；构建：`npm run build`
