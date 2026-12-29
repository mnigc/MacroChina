import fs from "node:fs/promises";
import path from "node:path";
import { CACHE_DIR, normalizeSeries, requestJson, withCache } from "../lib/http.mjs";

const EM_API = "https://datacenter-web.eastmoney.com/api/data/v1/get";

/**
 * 东方财富数据中心通用报表查询。
 * @param {string} reportName
 * @param {{pageSize?: number, sortColumns?: string, sortTypes?: string, filter?: string, maxPages?: number}} [opts]
 */
export async function emReport(reportName, opts = {}) {
  const {
    pageSize = 500,
    sortColumns = "REPORT_DATE",
    sortTypes = "-1",
    filter,
    maxPages = 20,
  } = opts;
  const rows = [];
  let pages = 1;
  for (let page = 1; page <= Math.min(pages, maxPages); page++) {
    const params = new URLSearchParams({
      reportName,
      columns: "ALL",
      pageNumber: String(page),
      pageSize: String(pageSize),
      sortColumns,
      sortTypes,
      source: "WEB",
      client: "WEB",
    });
    if (filter) params.set("filter", filter);
    const json = await requestJson(`${EM_API}?${params.toString()}`);
    if (!json?.success || !json?.result) {
      throw new Error(`东方财富报表 ${reportName} 返回异常：${json?.message ?? "空结果"}`);
    }
    const result = json.result;
    pages = Number(result.pages ?? 1);
    rows.push(...(result.data ?? []));
    if (page >= pages) break;
  }
  return rows;
}

const MACRO_REPORTS = [
  "RPT_ECONOMY_GDP",
  "RPT_ECONOMY_CPI",
  "RPT_ECONOMY_PPI",
  "RPT_ECONOMY_PMI",
  "RPT_ECONOMY_CURRENCY_SUPPLY",
  "RPT_ECONOMY_RMB_LOAN",
  "RPT_ECONOMY_INDUS_GROW",
  "RPT_ECONOMY_ASSET_INVEST",
  "RPT_ECONOMY_TOTAL_RETAIL",
  "RPT_ECONOMY_CUSTOMS",
  "RPT_ECONOMY_GOLD_CURRENCY",
  "RPT_ECONOMY_INCOME",
  "RPT_ECONOMY_FAITH_INDEX",
];

/**
 * 一次同步 13 张官方宏观报表（国家统计局 / 人民银行 / 海关总署 / 财政部口径，东方财富数据中心汇总）。
 * @returns {Promise<{data: Record<string, any[]>, fromCache: boolean, cachedAt: string | null, error: string | null}>}
 */
export async function fetchMacroBundle() {
  return withCache("eastmoney-macro", async () => {
    let priorTables = {};
    try {
      const prior = JSON.parse(await fs.readFile(path.join(CACHE_DIR, "eastmoney-macro.json"), "utf8"));
      priorTables = prior?.data ?? {};
    } catch {
      priorTables = {};
    }
    const errors = [];
    const results = await Promise.all(
      MACRO_REPORTS.map(async (report) => {
        try {
          const rows = await emReport(report, { pageSize: 2000, sortColumns: "REPORT_DATE", sortTypes: "-1" });
          if (!rows.length) throw new Error("返回空表");
          return [report, rows];
        } catch (err) {
          // 单表失败：优先用旧缓存中的同表补齐（保持 13 张表口径完整），旧缓存也缺该表才抛出让整体缓存降级兜底
          const fallback = priorTables[report];
          if (Array.isArray(fallback) && fallback.length) {
            errors.push(`${report} 使用旧缓存补齐：${String(err?.message ?? err)}`);
            return [report, fallback];
          }
          throw err;
        }
      }),
    );
    return { ...Object.fromEntries(results), _partialErrors: errors };
  });
}

/**
 * Shibor 拆放利率（全国银行间同业拆借中心报价，东方财富报表 RPT_IMP_INTRESTRATEN）。
 * 1W（INDICATOR_ID=101）与 3M（INDICATOR_ID=203），输出日频 [[YYYY-MM-DD, %]]。
 */
export async function fetchShiborBundle() {
  return withCache("eastmoney-shibor", async () => {
    const fetchTenor = async (indicatorId) => {
      const rows = await emReport("RPT_IMP_INTRESTRATEN", {
        pageSize: 500,
        maxPages: 12,
        sortColumns: "REPORT_DATE",
        sortTypes: "-1",
        filter: `(MARKET_CODE="001")(CURRENCY_CODE="CNY")(INDICATOR_ID="${indicatorId}")`,
      });
      const points = rows.map((r) => [String(r.REPORT_DATE ?? "").slice(0, 10), Number(r.IR_RATE)]);
      const series = normalizeSeries(points).filter(([d, v]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(v));
      if (series.length < 250) throw new Error(`Shibor ${indicatorId} 有效数据点过少（${series.length}）`);
      return series;
    };
    const [shibor_1w, shibor_3m] = await Promise.all([fetchTenor("101"), fetchTenor("203")]);
    return { shibor_1w, shibor_3m };
  });
}

/**
 * 70 个大中城市新建商品住宅价格指数（月度，2020-01 起）。
 * 字段：FIRST_COMHOUSE_SAME（同比指数，上年同月=100）、FIRST_COMHOUSE_SEQUENTIAL（环比指数，上月=100）。
 */
export async function fetchHousePrices() {
  return withCache("eastmoney-house-price", async () => {
    return emReport("RPT_ECONOMY_HOUSE_PRICE", {
      pageSize: 500,
      sortColumns: "REPORT_DATE,CITY",
      sortTypes: "-1,-1",
      filter: "(REPORT_DATE>='2020-01-01')",
      maxPages: 20,
    });
  });
}

export const EASTMONEY_SOURCE = {
  id: "eastmoney",
  name: "东方财富数据中心",
  publisher: "国家统计局 / 中国人民银行 / 海关总署 / 财政部（汇总）",
  url: "https://data.eastmoney.com/cjsj/",
  note: "聚合官方发布数据；以官方原始发布为最终口径。",
};

export const SHIBOR_SOURCE = {
  id: "eastmoney-shibor",
  name: "全国银行间同业拆借中心 · Shibor",
  publisher: "全国银行间同业拆借中心（东方财富数据中心汇总）",
  url: "https://data.eastmoney.com/shibor/",
  note: "Shibor 1 周与 3 个月品种日度报价，用于刻画银行间短端资金价格松紧；接入流动性因子时取月末值并对利率变动取反向（下行=宽松）。",
};
