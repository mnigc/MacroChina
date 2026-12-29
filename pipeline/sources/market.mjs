import { requestJson, requestText, todayShanghai, withCache } from "../lib/http.mjs";

const YIELD_API = "https://datacenter.eastmoney.com/api/data/get";
const YIELD_TOKEN = "894050c76af8597a853f5b408b759f5d";
const SINA_HEADERS = { Referer: "https://finance.sina.com.cn/" };

const FUTURES_TARGETS = [
  { id: "rebar_futures", symbol: "RB0", name: "螺纹钢主连" },
  { id: "iron_ore_futures", symbol: "I0", name: "铁矿石主连" },
  { id: "copper_futures", symbol: "CU0", name: "沪铜主连" },
];

/** 新浪期货连续合约日线：返回 JSONP，取收盘价 c。 */
async function fetchSinaFutures(symbol, cutoff) {
  const url = `https://stock2.finance.sina.com.cn/futures/api/jsonp.php/var%20_${symbol}=/InnerFuturesNewService.getDailyKLine?symbol=${symbol}`;
  const text = await requestText(url, { headers: SINA_HEADERS });
  const m = text.match(/=\s*\((\[[\s\S]*\])\)\s*;?\s*$/);
  if (!m) throw new Error(`新浪期货 ${symbol} 响应格式异常`);
  const rows = JSON.parse(m[1]);
  const series = rows
    .map((r) => [String(r.d).slice(0, 10), Number(r.c)])
    .filter(([d, c]) => d >= "2018-01-01" && d <= cutoff && Number.isFinite(c));
  if (!series.length) throw new Error(`新浪期货 ${symbol} 无有效数据`);
  return series;
}

/** 新浪离岸人民币日线：JSONP 字符串，字段为 date,open,low,high,close；再用实时报价补齐当日。 */
async function fetchSinaUsdcnh(cutoff) {
  const url =
    "https://vip.stock.finance.sina.com.cn/forex/api/jsonp.php/var%20_fx_susdcnh=/NewForexService.getDayKLine?symbol=fx_susdcnh";
  const text = await requestText(url, { headers: SINA_HEADERS });
  const m = text.match(/=\("([\s\S]*?)"\)\s*;?\s*$/);
  if (!m) throw new Error("新浪离岸人民币响应格式异常");
  const series = m[1]
    .split("|")
    .filter(Boolean)
    .map((row) => {
      const cols = row.split(",");
      return [cols[0], Number(cols[4])];
    })
    .filter(([d, c]) => d >= "2018-01-01" && d <= cutoff && Number.isFinite(c));

  try {
    const quote = await requestText("https://hq.sinajs.cn/list=fx_susdcnh", { headers: SINA_HEADERS });
    const qm = quote.match(/="([^"]*)"/);
    if (qm) {
      const f = qm[1].split(",");
      const date = f[17];
      const price = Number(f[8]);
      if (/^\d{4}-\d{2}-\d{2}$/.test(date) && date <= cutoff && Number.isFinite(price) && price > 0) {
        const last = series[series.length - 1]?.[0];
        if (!last || date > last) series.push([date, price]);
        else if (date === last) series[series.length - 1][1] = price;
      }
    }
  } catch {
    // 实时报价失败不影响历史序列
  }
  if (!series.length) throw new Error("新浪离岸人民币无有效数据");
  return series;
}

async function fetchYieldPage(page, pageSize = 500) {
  const params = new URLSearchParams({
    type: "RPTA_WEB_TREASURYYIELD",
    sty: "ALL",
    st: "SOLAR_DATE",
    sr: "-1",
    token: YIELD_TOKEN,
    p: String(page),
    ps: String(pageSize),
    pageNo: String(page),
    pageNum: String(page),
  });
  const json = await requestJson(`${YIELD_API}?${params.toString()}`);
  return json?.result?.data ?? [];
}

/**
 * 高频市场数据：商品期货连续合约、离岸人民币、国债收益率曲线。
 * 商品与汇率来自新浪财经（Node 可直接访问），国债收益率来自东方财富数据中心；
 * 截断到北京时间“今天”，避免夜盘次日日期造成“未来数据”。
 */
export async function fetchMarketBundle() {
  return withCache("market-high-frequency", async () => {
    const cutoff = todayShanghai();
    const errors = [];
    const klines = {};

    const futuresResults = await Promise.allSettled(
      FUTURES_TARGETS.map(async (t) => [t.id, await fetchSinaFutures(t.symbol, cutoff)]),
    );
    futuresResults.forEach((r, i) => {
      if (r.status === "fulfilled") klines[r.value[0]] = r.value[1];
      else errors.push(`${FUTURES_TARGETS[i].name}: ${r.reason?.message ?? r.reason}`);
    });

    const fxResult = await Promise.allSettled([fetchSinaUsdcnh(cutoff)]);
    if (fxResult[0].status === "fulfilled") klines.usdcnh = fxResult[0].value;
    else errors.push(`离岸人民币: ${fxResult[0].reason?.message ?? fxResult[0].reason}`);

    // 2018 年至今约 2,200 个交易日，500 条/页取 6 页足够覆盖。
    const yieldPages = await Promise.allSettled(
      Array.from({ length: 6 }, (_, i) => fetchYieldPage(i + 1)),
    );
    const yields = [];
    for (const r of yieldPages) {
      if (r.status === "fulfilled") yields.push(...r.value);
      else errors.push(`国债收益率: ${r.reason?.message ?? r.reason}`);
    }
    if (!yields.length) errors.push("国债收益率：全部页面失败");

    const yieldSeries = { cgb_10y: [], cgb_2y: [], term_spread: [] };
    const seen = new Set();
    for (const row of yields) {
      const date = String(row.SOLAR_DATE ?? "").slice(0, 10);
      if (!date || date > cutoff || seen.has(date)) continue;
      seen.add(date);
      if (row.EMM00166466 !== null && Number.isFinite(Number(row.EMM00166466))) {
        yieldSeries.cgb_10y.push([date, Number(row.EMM00166466)]);
      }
      if (row.EMM00588704 !== null && Number.isFinite(Number(row.EMM00588704))) {
        yieldSeries.cgb_2y.push([date, Number(row.EMM00588704)]);
      }
      if (row.EMM01276014 !== null && Number.isFinite(Number(row.EMM01276014))) {
        yieldSeries.term_spread.push([date, Number(row.EMM01276014)]);
      }
    }
    for (const key of Object.keys(yieldSeries)) {
      yieldSeries[key].sort((a, b) => (a[0] < b[0] ? -1 : 1));
    }

    if (!Object.keys(klines).length && !yieldSeries.cgb_10y.length) {
      throw new Error(`高频行情全部失败：${errors.join("；")}`);
    }
    return { klines, yields: yieldSeries, errors, cutoff };
  });
}

export const MARKET_SOURCE = {
  id: "market",
  name: "新浪财经行情 / 中债收益率",
  publisher: "上海期货交易所 / 大连商品交易所 / 中国外汇交易中心 / 中央结算公司",
  url: "https://finance.sina.com.cn/futures/",
  note: "商品期货为主力连续合约收盘价（RB0/I0/CU0），未做复权；汇率取离岸人民币日线并用实时报价补齐当日；仅作高频价格信号。",
};

// ───────────────────────── 资产价格（研究域回测用） ─────────────────────────

const TENCENT_KLINE = "https://web.ifzq.gtimg.cn/appstock/app/fqkline/get";
const EASTMONEY_KLINE = "https://push2his.eastmoney.com/api/qt/stock/kline/get";
const EM_HEADERS = { Referer: "https://quote.eastmoney.com/" };
const ASSET_START = "2018-01-01";

/**
 * 资产映射回测所用的可投资全收益代理（secid 为东方财富市场代码，fqt=1 前复权含分红再投资）。
 * 权益类全部改用对应宽基/风格 ETF 前复权价（含分红再投资、可交易、含费率与跟踪误差），
 * 避免用不含股息的价格指数与含票息/全收益的债券和黄金 ETF 直接对比。
 * 宏观指标 csi300 仍保留沪深300价格指数（indexSecid = 1.000300），由 indexSeries 单独提供。
 */
export const ASSET_TARGETS = [
  { id: "csi300", secid: "1.510300", symbol: "sh510300", indexSecid: "1.000300", fqt: 1, name: "沪深300ETF", nameEn: "CSI 300 ETF", kind: "equity", note: "510300 前复权收盘价，含分红再投资（全收益代理，含管理费与跟踪误差）。" },
  { id: "csi500", secid: "1.510500", symbol: "sh510500", fqt: 1, name: "中证500ETF", nameEn: "CSI 500 ETF", kind: "equity", note: "510500 前复权收盘价，含分红再投资（全收益代理）。" },
  { id: "csi1000", secid: "1.512100", symbol: "sh512100", fqt: 1, name: "中证1000ETF", nameEn: "CSI 1000 ETF", kind: "equity", note: "512100 前复权收盘价，含分红再投资（全收益代理）。" },
  { id: "chinext", secid: "0.159915", symbol: "sz159915", fqt: 1, name: "创业板ETF", nameEn: "ChiNext ETF", kind: "equity", note: "159915 前复权收盘价，含分红再投资（成长风格全收益代理）。" },
  { id: "sse50", secid: "1.510050", symbol: "sh510050", fqt: 1, name: "上证50ETF", nameEn: "SSE 50 ETF", kind: "equity", note: "510050 前复权收盘价，含分红再投资（大盘价值全收益代理）。" },
  { id: "csi_dividend", secid: "1.510880", symbol: "sh510880", fqt: 1, name: "红利ETF(510880)", nameEn: "Dividend ETF (510880)", kind: "equity", note: "510880（跟踪上证红利指数）前复权价，2018 年起连续，作为红利风格全收益代理。" },
  { id: "bond_10y_etf", secid: "1.511260", symbol: "sh511260", fqt: 1, name: "十年国债ETF", nameEn: "10Y CGB ETF", kind: "bond", note: "长久期利率债总回报代理，前复权价含票息再投资；非中债指数官方收益。" },
  { id: "gold_etf", secid: "1.518880", symbol: "sh518880", fqt: 1, name: "黄金ETF", nameEn: "Gold ETF", kind: "commodity", note: "人民币计价黄金总回报代理，前复权价含展期与费用影响。" },
];

export const ASSET_SOURCE = {
  id: "market-assets",
  name: "东方财富证券行情（ETF 全收益代理）",
  publisher: "东方财富（汇总沪深交易所行情）",
  url: "https://quote.eastmoney.com/",
  note: "资产回测与台账使用 ETF 前复权收盘价（含分红再投资）；腾讯行情作为备用源。指标库中的沪深300读数仍为官方价格指数（不含股息）。",
};

/** 东方财富日 K：一次请求覆盖 2018 以来全量日线（fqt=1 前复权，fqt=0 不复权），返回 [[date, close]] 升序。 */
async function fetchEastmoneyKline(secid, fqt, cutoff) {
  const params = new URLSearchParams({
    secid,
    klt: "101",
    fqt: String(fqt),
    beg: ASSET_START.replace(/-/g, ""),
    end: cutoff.replace(/-/g, ""),
    lmt: "10000",
    fields1: "f1,f2,f3,f4,f5,f6",
    fields2: "f51,f53",
  });
  const json = await requestJson(`${EASTMONEY_KLINE}?${params.toString()}`, { headers: EM_HEADERS });
  const arr = json?.data?.klines;
  if (!Array.isArray(arr) || !arr.length) throw new Error(`东方财富 ${secid} 无有效 K 线`);
  const series = arr
    .map((line) => {
      const cols = String(line).split(",");
      return [cols[0].slice(0, 10), Number(cols[1])];
    })
    .filter(([d, c]) => d >= ASSET_START && d <= cutoff && Number.isFinite(c) && c > 0)
    .sort((a, b) => (a[0] < b[0] ? -1 : 1));
  if (!series.length) throw new Error(`东方财富 ${secid} 区间为空`);
  return series;
}

/** 腾讯日线（备用源）：按 640 根为一页向前翻页。 */
async function fetchTencentKline(symbol, cutoff) {
  const rows = new Map();
  let end = cutoff;
  for (let page = 0; page < 10; page++) {
    const url = `${TENCENT_KLINE}?param=${symbol},day,${ASSET_START},${end},640,qfq`;
    const json = await requestJson(url);
    const data = json?.data?.[symbol];
    const arr = data?.qfqday ?? data?.day ?? [];
    if (!arr.length) break;
    let earliest = null;
    for (const row of arr) {
      const date = String(row[0]).slice(0, 10);
      const close = Number(row[2]);
      if (!earliest || date < earliest) earliest = date;
      if (date >= ASSET_START && date <= cutoff && Number.isFinite(close) && close > 0) rows.set(date, close);
    }
    if (!earliest || earliest <= ASSET_START) break;
    const prev = new Date(`${earliest}T00:00:00Z`);
    prev.setUTCDate(prev.getUTCDate() - 1);
    const nextEnd = prev.toISOString().slice(0, 10);
    if (nextEnd >= end) break;
    end = nextEnd;
  }
  const series = [...rows.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  if (!series.length) throw new Error(`腾讯行情 ${symbol} 无有效数据`);
  return series;
}

/** 抓取资产价格日线（供研究域回测使用）：东方财富主源 + 腾讯备用，单独缓存降级。 */
export async function fetchAssetBundle() {
  return withCache("market-assets", async () => {
    const cutoff = todayShanghai();
    const errors = [];
    const series = {};
    const indexSeries = {};
    const results = await Promise.allSettled(
      ASSET_TARGETS.map(async (t) => {
        try {
          return [t.id, await fetchEastmoneyKline(t.secid, t.fqt ?? 1, cutoff)];
        } catch (emErr) {
          const fallback = await fetchTencentKline(t.symbol, cutoff);
          errors.push(`${t.name} 东方财富失败已切腾讯：${emErr?.message ?? emErr}`);
          return [t.id, fallback];
        }
      }),
    );
    results.forEach((r, i) => {
      if (r.status === "fulfilled") series[r.value[0]] = r.value[1];
      else errors.push(`${ASSET_TARGETS[i].name}: ${r.reason?.message ?? r.reason}`);
    });
    // 沪深300官方价格指数：供宏观指标 csi300 读数与 FCI/高频指标权益动量使用（不含股息）
    try {
      indexSeries.csi300 = await fetchEastmoneyKline("1.000300", 0, cutoff);
    } catch (e) {
      errors.push(`沪深300价格指数: ${e?.message ?? e}`);
    }
    if (!Object.keys(series).length) throw new Error(`资产行情全部失败：${errors.join("；")}`);
    return { series, indexSeries, errors, cutoff };
  });
}
