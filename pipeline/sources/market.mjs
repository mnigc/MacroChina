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
