import { requestJson, withCache } from "../lib/http.mjs";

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
    const results = await Promise.all(
      MACRO_REPORTS.map(async (report) => {
        const rows = await emReport(report, { pageSize: 2000, sortColumns: "REPORT_DATE", sortTypes: "-1" });
        return [report, rows];
      }),
    );
    return Object.fromEntries(results);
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
