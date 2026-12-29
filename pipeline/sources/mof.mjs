import { withCache } from "../lib/http.mjs";

const MOF_BASE = "https://gks.mof.gov.cn";
const MOF_LIST_URL = `${MOF_BASE}/tongjishuju/`;
const LIST_PAGES = 20; // index.htm + index_1.htm .. index_19.htm，可回溯至 2011 年前后
const MAX_REPORTS = 145; // 覆盖 2014 年末以来全部月度累计期
const MIN_YEAR_MONTH = 2014 * 12 + 12;
const FETCH_CONCURRENCY = 4;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** 财政部老页面可能是 GB2312/GBK，按 meta charset 自动解码，避免 UTF-8 硬解乱码。 */
async function requestHtmlAuto(url, retries = 3) {
  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(25_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      const head = buf.toString("latin1", 0, Math.min(buf.length, 3000));
      const cs = (head.match(/charset\s*=\s*["']?([\w-]+)/i)?.[1] ?? "utf-8").toLowerCase();
      const encoding = cs === "gb2312" || cs === "gbk" ? "gbk" : "utf-8";
      return new TextDecoder(encoding).decode(buf);
    } catch (err) {
      lastErr = err;
      if (attempt < retries) await sleep(400 * 2 ** (attempt - 1));
    }
  }
  throw new Error(`MOF 请求失败 ${url}：${lastErr?.message ?? lastErr}`);
}

function cleanHtml(html) {
  return String(html ?? "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;|&#160;|&ensp;|&emsp;|&#8194;|&#8195;/g, "")
    .replace(/&mdash;|&ndash;/g, "-")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, "");
}

/** 从列表页标题解析累计期末年月；兼容 1-11月、1—11月、N月份、前三季度、上半年、全年与纯年度标题。 */
export function parseMofPeriodFromTitle(rawTitle) {
  const t = cleanHtml(rawTitle);
  if (!t || !t.includes("财政收支情况") || t.includes("部门") || t.includes("政府性基金预算收支情况")) return null;
  const exactMonth = t.match(/^(\d{4})年1[-—–](\d{1,2})月(?:份)?(?:公共)?财政收支情况$/);
  if (exactMonth) return { year: Number(exactMonth[1]), month: Number(exactMonth[2]), exactTitle: true };
  const mMonth = t.match(/^(\d{4})年(\d{1,2})月(?:份)?(?:公共)?财政收支情况$/);
  if (mMonth) return { year: Number(mMonth[1]), month: Number(mMonth[2]), exactTitle: true };
  const mNamed = t.match(/^(\d{4})年(一季度|前三季度|上半年|全年)(?:公共)?财政收支情况$/);
  if (mNamed) {
    const month = mNamed[2] === "一季度" ? 3 : mNamed[2] === "前三季度" ? 9 : mNamed[2] === "上半年" ? 6 : 12;
    return { year: Number(mNamed[1]), month, exactTitle: false };
  }
  const mYear = t.match(/^(\d{4})年财政收支情况$/);
  if (mYear) return { year: Number(mYear[1]), month: 12, exactTitle: false };
  return null;
}

function signedRate(action, numRaw) {
  if (action === "零增长" || numRaw === undefined) return action === "零增长" ? 0 : null;
  const n = Number(numRaw);
  if (!Number.isFinite(n)) return null;
  return action === "下降" ? -n : n;
}

// 增长率尾缀：支持“同比增长/下降/零增长 x%”与年报“比上年增长 x%”；捕获组 1=动作、2=数值
const RATE_TAIL = `(?:(?:同比|比上年(?:同期)?)(增长|下降|零增长)(?:([\\d.]+)%)?)`;

/**
 * 解析单篇财政部财政收支正文（纯函数）。
 * 注意：全部提取“自年初累计同比”，避免抓到“10月份当月同比”；1—2 月合并期以正文期末月为准。
 */
export function parseMofReportText(rawHtml) {
  const text = cleanHtml(rawHtml);
  if (!text) return null;

  const spendSecIdx = text.indexOf("一般公共预算支出情况");
  const spendSec = spendSecIdx >= 0 ? text.slice(spendSecIdx, spendSecIdx + 260) : text;
  const spendRe = new RegExp(`全国(?:一般公共预算|公共财政预算)支出([\\d.]+)亿元[，,]${RATE_TAIL}`);
  const spendM = spendRe.exec(spendSec);
  if (!spendM) return null;
  const expenditureYoy = signedRate(spendM[2], spendM[3]);
  // 正文累计区间期末月（优先于标题，防止“2月”标题实际为“1-2月”）
  const endMonthM = spendSec.slice(0, spendM.index).match(/1[-—–](\d{1,2})月(?:累计)?/) ??
    text.slice(Math.max(0, spendSecIdx), spendSecIdx + 60).match(/1[-—–](\d{1,2})月/);
  const bodyEndMonth = endMonthM ? Number(endMonthM[1]) : null;

  // 土地出让收入：一种写法带绝对金额，另一种仅写“其中土地出让收入同比增长 x%”
  let landRevenueYoy = null;
  const landAmtM = new RegExp(`(?:国有)?土地使用权出让收入(?!相关)([\\d.]+)亿元[，,]${RATE_TAIL}`).exec(text);
  if (landAmtM) {
    landRevenueYoy = signedRate(landAmtM[2], landAmtM[3]);
  } else {
    const landOnlyM = new RegExp(`其中[，,]?(?:国有)?土地使用权出让收入${RATE_TAIL}|其中[，,]?土地出让收入${RATE_TAIL}`).exec(text);
    if (landOnlyM) {
      if (landOnlyM[1] !== undefined) landRevenueYoy = signedRate(landOnlyM[1], landOnlyM[2]);
      else landRevenueYoy = signedRate(landOnlyM[3], landOnlyM[4]);
    }
  }

  let govFundExpYoy = null;
  const gfIdx = text.indexOf("政府性基金预算支出情况");
  if (gfIdx >= 0) {
    const gfM = new RegExp(`全国政府性基金预算支出([\\d.]+)亿元[，,]${RATE_TAIL}`).exec(text.slice(gfIdx, gfIdx + 240));
    if (gfM) govFundExpYoy = signedRate(gfM[2], gfM[3]);
  }

  return { expenditureYoy, landRevenueYoy, govFundExpYoy, bodyEndMonth };
}

function absoluteUrl(href, pageUrl) {
  return new URL(href, pageUrl).href;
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
        results[idx] = null;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()));
  return results;
}

/**
 * 抓取财政部国库司《财政收支情况》序列，输出：
 * - expenditureYoy：一般公共预算支出累计同比（%，[[YYYY-MM-01, v]]）
 * - landRevenueYoy：国有土地使用权出让收入累计同比（%）
 * - govFundExpYoy：全国政府性基金预算支出累计同比（%）
 */
export async function fetchMofBundle() {
  return withCache("mof-fiscal", async () => {
    const pageUrls = [MOF_LIST_URL];
    for (let p = 1; p < LIST_PAGES; p++) pageUrls.push(`${MOF_BASE}/tongjishuju/index_${p}.htm`);

    const listResults = await mapWithConcurrency(pageUrls, FETCH_CONCURRENCY, async (u) => ({
      url: u,
      html: await requestHtmlAuto(u, 2),
    }));

    const candidates = [];
    for (const res of listResults.filter(Boolean)) {
      const tagRe = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
      for (const m of res.html.matchAll(tagRe)) {
        const attrs = m[1];
        const href = attrs.match(/href\s*=\s*["']([^"']+\.htm)["']/i)?.[1];
        const titleAttr = attrs.match(/title\s*=\s*["']([^"']+)["']/i)?.[1];
        const title = cleanHtml(titleAttr || m[2]).replace(/&[a-z#0-9]+;/gi, "");
        if (!href || !title.includes("财政收支情况")) continue;
        const p = parseMofPeriodFromTitle(title);
        if (!p || p.month < 1 || p.month > 12) continue;
        candidates.push({
          ...p,
          title,
          url: absoluteUrl(href, res.url),
        });
      }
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
      if (c.year * 12 + c.month < MIN_YEAR_MONTH) continue;
      const key = `${c.year}-${c.month}`;
      if (seen.has(key)) continue;
      seen.add(key);
      picked.push(c);
      if (picked.length >= MAX_REPORTS) break;
    }
    if (!picked.length) throw new Error("财政部列表页未解析到《财政收支情况》报告链接");

    const fetched = await mapWithConcurrency(picked, FETCH_CONCURRENCY, async (item) => {
      const html = await requestHtmlAuto(item.url, 2);
      const parsed = parseMofReportText(html);
      if (!parsed) return null;
      const month = parsed.bodyEndMonth && parsed.bodyEndMonth >= 1 && parsed.bodyEndMonth <= 12 ? parsed.bodyEndMonth : item.month;
      const date = `${item.year}-${String(month).padStart(2, "0")}-01`;
      return { date, year: item.year, month, ...parsed };
    });

    const byDate = new Map();
    for (const r of fetched.filter(Boolean)) byDate.set(r.date, r);
    const rows = [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
    const expenditureYoy = rows.filter((r) => Number.isFinite(r.expenditureYoy)).map((r) => [r.date, r.expenditureYoy]);
    const landRevenueYoy = rows.filter((r) => Number.isFinite(r.landRevenueYoy)).map((r) => [r.date, r.landRevenueYoy]);
    const govFundExpYoy = rows.filter((r) => Number.isFinite(r.govFundExpYoy)).map((r) => [r.date, r.govFundExpYoy]);
    if (expenditureYoy.length < 24) throw new Error(`财政部支出累计同比有效样本过少（${expenditureYoy.length}）`);

    return {
      expenditureYoy,
      landRevenueYoy,
      govFundExpYoy,
      reportCount: rows.length,
      failedCount: picked.length - rows.length,
    };
  });
}

export const MOF_SOURCE = {
  id: "mof-fiscal",
  name: "财政部国库司 · 财政收支情况",
  publisher: "财政部",
  url: MOF_LIST_URL,
  note: "抓取财政部历年财政收支月度累计报告正文，解析一般公共预算支出累计同比、国有土地使用权出让收入累计同比与政府性基金预算支出累计同比（1—2 月合并期按正文累计期末月对齐）。",
};
