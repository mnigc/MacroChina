import { requestText, withCache } from "../lib/http.mjs";

const PBC_BASE = "https://www.pbc.gov.cn";
export const PBC_STATS_LIST = `${PBC_BASE}/diaochatongjisi/116219/116225/index.html`;
const MAX_REPORTS = 54;
const MAX_LIST_PAGES = 6;
const FETCH_CONCURRENCY = 4;

const CN_NUM = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 十一: 11, 十二: 12 };

function stripHtml(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&mdash;/g, "—")
    .replace(/\s+/g, " ");
}

function compactText(html) {
  return stripHtml(html).replace(/\s+/g, "");
}

/** 解析“（增加|减少）X万亿元/亿元”为亿元带符号数值。 */
function signedYiFromSegment(seg, label) {
  const re = new RegExp(`${label}(增加|减少)([\\d.]+)(万亿元|亿元)`);
  const m = re.exec(seg);
  if (!m) return null;
  const n = Number(m[2]);
  if (!Number.isFinite(n)) return null;
  const yi = m[3] === "万亿元" ? n * 10_000 : n;
  return Math.round(m[1] === "减少" ? -yi : yi);
}

/** 从去空白正文提取住户与企（事）业单位中长期贷款 YTD 增量（亿元，带符号）。 */
export function parseMltLoanYtdYi(compact) {
  const hhStart = compact.indexOf("住户贷款");
  const corpStart = compact.search(/企[（(]事[）)]业单位贷款/);
  const endStart = compact.indexOf("非银行业金融机构贷款", Math.max(hhStart, corpStart));
  if (hhStart < 0 || corpStart < 0 || corpStart <= hhStart) return { hhMltYtdYi: null, corpMltYtdYi: null };
  const hhSeg = compact.slice(hhStart, corpStart);
  const corpSeg = compact.slice(corpStart, endStart > corpStart ? endStart : corpStart + 400);
  return {
    hhMltYtdYi: signedYiFromSegment(hhSeg, "中长期贷款"),
    corpMltYtdYi: signedYiFromSegment(corpSeg, "中长期贷款"),
  };
}

/** 从标题解析报告所属年、月（兼容“一季度/上半年/前三季度/全年”与“YYYY年金融统计数据报告”）。 */
export function reportPeriodFromTitle(title) {
  const t = String(title ?? "").trim();
  if (!t || t.includes("地区") || t.includes("统计表")) return null;
  const mMonth = t.match(/^(\d{4})年(\d{1,2})月金融统计数据报告$/);
  if (mMonth) return { year: Number(mMonth[1]), month: Number(mMonth[2]) };
  const mQ = t.match(/^(\d{4})年(一季度|上半年|前三季度)金融统计数据报告$/);
  if (mQ) {
    const month = mQ[2] === "一季度" ? 3 : mQ[2] === "上半年" ? 6 : 9;
    return { year: Number(mQ[1]), month };
  }
  const mYear = t.match(/^(\d{4})年金融统计数据报告$/);
  if (mYear) return { year: Number(mYear[1]), month: 12 };
  return null;
}

function cnToNum(raw) {
  if (!raw) return null;
  if (CN_NUM[raw]) return CN_NUM[raw];
  const n = Number(raw);
  return Number.isFinite(n) && n >= 1 && n <= 12 ? n : null;
}

/**
 * 解析单篇《金融统计数据报告》正文（纯函数，便于测试）。
 * 返回存量、存量同比、M2、累计增量 YTD（万亿元）与单月增量（万亿元，若有直接表述）。
 */
export function parseReportText(rawHtmlOrText, { title = "", url = "" } = {}) {
  const text = stripHtml(rawHtmlOrText);
  // 年报写“2025年末…”，月报写“2026年11月末…”
  const stockMatch = text.match(
    /(\d{4})年(?:(\d{1,2})月)?末[^。]{0,40}?社会融资规模存量为\s*([\d.]+)\s*万亿元[^。]{0,40}?同比增长\s*([\d.]+)%/,
  );
  // 部分月份《金融统计数据报告》不含社融章节（社融单列发布），且正文只写“8月末”不带年份；
  // 此类报告用标题解析出的年月兜底，只要正文含信贷段落即保留其中的中长期贷款分项。
  const titlePeriod = reportPeriodFromTitle(title);
  const hasLoanText = compactText(rawHtmlOrText).includes("中长期贷款");
  if (!stockMatch && !(titlePeriod && hasLoanText)) return null;

  const year = stockMatch ? Number(stockMatch[1]) : titlePeriod.year;
  const month = stockMatch ? (stockMatch[2] ? Number(stockMatch[2]) : 12) : titlePeriod.month;
  const date = `${year}-${String(month).padStart(2, "0")}-01`;

  const m2Match = text.match(
    /(\d{1,2})月末[，,]?\s*广义货币[（(]M2[）)]余额[^。]{0,30}?([\d.]+)\s*万亿元[^。]{0,30}?同比增长\s*([\d.]+)%/,
  );

  let sfIncrementYtd = null;
  let ytdMonths = null;
  const ytdMatch = text.match(/前([一二三四五六七八九十两\d]+)个月社会融资规模增量累计为\s*([\d.]+)\s*万亿元/);
  const ytdNamedMatch = text.match(
    /(一季度|上半年|前三季度|全年)社会融资规模增量累计为\s*([\d.]+)\s*万亿元/,
  );
  if (ytdMatch) {
    const n = cnToNum(ytdMatch[1]);
    if (n) {
      ytdMonths = n;
      sfIncrementYtd = Number(ytdMatch[2]);
    }
  } else if (ytdNamedMatch) {
    const label = ytdNamedMatch[1];
    ytdMonths = label === "一季度" ? 3 : label === "上半年" ? 6 : label === "前三季度" ? 9 : 12;
    sfIncrementYtd = Number(ytdNamedMatch[2]);
  }

  // 单月直接表述：如“1月份社会融资规模增量为7.22万亿元”
  let singleFlowYi = null;
  const singleMatch = text.match(/(\d{1,2})月份社会融资规模增量为\s*([\d.]+)\s*万亿元/);
  if (singleMatch && Number(singleMatch[1]) === month) {
    singleFlowYi = Math.round(Number(singleMatch[2]) * 10_000);
  }
  if (month === 1 && sfIncrementYtd === null && singleFlowYi !== null) {
    ytdMonths = 1;
    sfIncrementYtd = singleFlowYi / 10_000;
  }

  const { hhMltYtdYi, corpMltYtdYi } = parseMltLoanYtdYi(compactText(rawHtmlOrText));

  return {
    title,
    url,
    date,
    year,
    month,
    sfStock: stockMatch ? Number(stockMatch[3]) : null,
    sfStockYoy: stockMatch ? Number(stockMatch[4]) : null,
    m2: m2Match ? Number(m2Match[2]) : null,
    m2Yoy: m2Match ? Number(m2Match[3]) : null,
    sfIncrementYtd,
    ytdMonths,
    singleFlowYi,
    hhMltYtdYi,
    corpMltYtdYi,
  };
}

/**
 * 由多期报告累计值（亿元）还原单月值（亿元）。
 * 规则与社融一致：1 月取当年累计；其余月份仅同年内紧相邻两月差分，不跨缺口硬凑；
 * 与社融不同，贷款分项允许单月净减少（负值）。
 */
export function buildMonthlyDeltasFromYtd(reports, field, { maxAbsYi = 80_000 } = {}) {
  const byYear = new Map();
  for (const r of reports ?? []) {
    if (!r || !Number.isInteger(r.year) || !Number.isInteger(r.month) || !Number.isFinite(r[field])) continue;
    if (!byYear.has(r.year)) byYear.set(r.year, new Map());
    byYear.get(r.year).set(r.month, r[field]);
  }
  const out = [];
  for (const [year, monthMap] of byYear.entries()) {
    for (const m of [...monthMap.keys()].sort((a, b) => a - b)) {
      const cur = monthMap.get(m);
      let delta;
      if (m === 1) delta = cur;
      else {
        if (!monthMap.has(m - 1)) continue;
        delta = cur - monthMap.get(m - 1);
      }
      if (!Number.isFinite(delta) || Math.abs(delta) > maxAbsYi) continue;
      out.push([`${year}-${String(m).padStart(2, "0")}-01`, Math.round(delta)]);
    }
  }
  return out.sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

/**
 * 由多期报告还原连续的单月社融增量（单位：亿元）。
 * 规则：1 月直接取当月累计；其余月份仅在“同一自然年内相邻两月累计增量均存在”时做差分，
 * 绝不用跨缺口的两期累计值硬凑单月（宁缺毋滥，保证序列不造数）。
 * @returns {Array<[string, number]>} 按月份升序的 [YYYY-MM-01, 亿元]
 */
export function buildMonthlyFlowsFromReports(reports) {
  const byYear = new Map();
  const out = new Map();

  for (const r of reports ?? []) {
    if (!r || !Number.isInteger(r.year) || !Number.isInteger(r.month)) continue;
    if (!byYear.has(r.year)) byYear.set(r.year, new Map());
    byYear.get(r.year).set(r.month, r);
    if (Number.isFinite(r.singleFlowYi) && r.singleFlowYi > 0) {
      out.set(r.date, r.singleFlowYi);
    }
  }

  for (const [year, monthMap] of byYear.entries()) {
    const months = [...monthMap.keys()].sort((a, b) => a - b);
    for (const m of months) {
      const cur = monthMap.get(m);
      const date = `${year}-${String(m).padStart(2, "0")}-01`;
      if (out.has(date)) continue; // 优先采用官方直接给出的单月值
      if (!Number.isFinite(cur?.sfIncrementYtd)) continue;
      if (m === 1) {
        out.set(date, Math.round(cur.sfIncrementYtd * 10_000));
        continue;
      }
      const prev = monthMap.get(m - 1); // 必须是紧挨着的上一个月
      if (!prev || !Number.isFinite(prev.sfIncrementYtd)) continue;
      const diffWanYi = cur.sfIncrementYtd - prev.sfIncrementYtd;
      // 四舍五入到 0.01 万亿元的两个累计值相减，极端误差约 ±0.01 万亿元（±100 亿元）；负值或不合理跳变剔除
      if (diffWanYi <= 0 || diffWanYi > 15) continue;
      out.set(date, Math.round(diffWanYi * 10_000));
    }
  }

  return [...out.entries()]
    .map(([mk, v]) => [`${mk.slice(0, 4)}-${mk.slice(5, 7)}-01`, v])
    .sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

async function mapWithConcurrency(items, limit, worker) {
  const results = new Array(items.length).fill(null);
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const idx = cursor++;
      try {
        results[idx] = await worker(items[idx], idx);
      } catch {
        results[idx] = null; // 单篇失败不拖垮整批
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()));
  return results;
}

/**
 * 抓取人民银行调查统计司近 16 期《金融统计数据报告》，输出：
 * - anchor：最新一期锚点（兼容原 meta.pbcAnchor 字段结构）
 * - monthlyFlows：由累计增量逐月差分还原的连续单月增量（[[YYYY-MM-01, 亿元]]）
 * - stockYoy：各月官方社融存量同比（[[YYYY-MM-01, %]]）
 * - reportCount / missingCount：抓取情况统计
 */
export async function fetchPbcBundle() {
  return withCache("pbc-sf-reports-v2", async () => {
    const firstHtml = await requestText(PBC_STATS_LIST);
    const nextPattern =
      firstHtml.match(/tagname=['"]([^'"]+-\d+\.html)['"]/)?.[1] ??
      firstHtml.match(/onclick=['"]queryArticleByCondition\([^)]*['"]([^'"]+-\d+\.html)['"]/)?.[1];

    const pageHtmls = [firstHtml];
    if (nextPattern) {
      for (let p = 2; p <= MAX_LIST_PAGES; p++) {
        const pathOnly = nextPattern.replace(/-\d+\.html$/, `-${p}.html`);
        const pageUrl = pathOnly.startsWith("http") ? pathOnly : `${PBC_BASE}${pathOnly}`;
        try {
          pageHtmls.push(await requestText(pageUrl, { timeoutMs: 25_000, retries: 2 }));
        } catch {
          // 单页列表失败不阻断其余页
        }
      }
    }

    const links = pageHtmls.flatMap((html) =>
      [...html.matchAll(/<a[^>]*href=['"]([^'"]+)['"][^>]*>([\s\S]*?)<\/a>/gi)].map((m) => ({
        href: m[1],
        title: stripHtml(m[2]).trim(),
      })),
    );

    // 按月份去重：若同一月份既有“X月”标题又有“前三季度”等标题，优先精确月份标题
    const candidates = [];
    for (const l of links) {
      const p = reportPeriodFromTitle(l.title);
      if (!p || p.month < 1 || p.month > 12) continue;
      const url = new URL(l.href, PBC_STATS_LIST).href;
      candidates.push({ ...p, title: l.title, url, exactTitle: new RegExp(`^${p.year}年${p.month}月`).test(l.title) });
    }
    candidates.sort((a, b) => {
      const ka = a.year * 12 + a.month;
      const kb = b.year * 12 + b.month;
      if (kb !== ka) return kb - ka;
      return Number(b.exactTitle) - Number(a.exactTitle);
    });
    const seen = new Set();
    const picked = [];
    for (const c of candidates) {
      const key = `${c.year}-${c.month}`;
      if (seen.has(key)) continue;
      seen.add(key);
      picked.push(c);
      if (picked.length >= MAX_REPORTS) break;
    }
    if (!picked.length) throw new Error("人民银行调查统计司列表页未找到《金融统计数据报告》链接");

    const fetched = await mapWithConcurrency(picked, FETCH_CONCURRENCY, async (item) => {
      const html = await requestText(item.url, { timeoutMs: 25_000, retries: 2 });
      return parseReportText(html, { title: item.title, url: item.url });
    });
    const reports = fetched
      .filter(Boolean)
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    if (reports.length < 12) throw new Error(`人民银行报告详情页有效样本过少（${reports.length}）`);

    const latestSf = [...reports].reverse().find((r) => Number.isFinite(r.sfStock) && Number.isFinite(r.sfStockYoy));
    if (!latestSf) throw new Error("人民银行报告序列中未解析到社融存量锚点");
    const latest = latestSf;
    const anchor = {
      title: latest.title,
      url: latest.url,
      date: latest.date,
      sfStock: latest.sfStock,
      sfStockYoy: latest.sfStockYoy,
      m2: latest.m2,
      m2Yoy: latest.m2Yoy,
      sfIncrementYtd: latest.sfIncrementYtd,
      ytdMonths: latest.ytdMonths,
      fetchedFromTitle: latest.title,
    };
    const monthlyFlows = buildMonthlyFlowsFromReports(reports);
    const stockYoy = reports
      .filter((r) => Number.isFinite(r.sfStockYoy))
      .map((r) => [r.date, r.sfStockYoy]);

    return {
      anchor,
      reports,
      monthlyFlows,
      stockYoy,
      householdMltMonthly: buildMonthlyDeltasFromYtd(reports, "hhMltYtdYi"),
      corpMltMonthly: buildMonthlyDeltasFromYtd(reports, "corpMltYtdYi"),
      reportCount: reports.length,
      missingCount: picked.length - reports.length,
    };
  });
}

export const PBC_SOURCE = {
  id: "pbc",
  name: "中国人民银行 · 金融统计数据报告",
  publisher: "中国人民银行（调查统计司）",
  url: PBC_STATS_LIST,
  note: "抓取近期约 40 期报告，解析社融存量及同比、M2、累计与单月增量、住户与企事业中长期贷款累计增量；相邻月累计差分还原单月值，社融与历史精确序列无缝续接（中长期贷款不跨缺口差分）。",
};
