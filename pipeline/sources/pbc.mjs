import { requestText, withCache } from "../lib/http.mjs";

const PBC_BASE = "https://www.pbc.gov.cn";
const PBC_NEWS_LIST = `${PBC_BASE}/goutongjiaoliu/113456/113469/index.html`;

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

/**
 * 人民银行最新一期《金融统计数据报告》中的社融存量锚点。
 * 用于校正“商务部增量滚动推算”的滞后，不参与历史序列拼接。
 */
export async function fetchPbcAnchor() {
  return withCache("pbc-financial-report", async () => {
    const listHtml = await requestText(PBC_NEWS_LIST);
    const links = [...listHtml.matchAll(/<a[^>]*href=['"]([^'"]+)['"][^>]*>([\s\S]*?)<\/a>/gi)].map(
      (m) => ({ href: m[1], text: stripHtml(m[2]).trim() }),
    );
    const hit = links.find((l) => /金融统计数据报告/.test(l.text));
    if (!hit) throw new Error("未在人民银行公告列表中找到《金融统计数据报告》");
    const url = hit.href.startsWith("http") ? hit.href : `${PBC_BASE}${hit.href}`;
    const reportHtml = await requestText(url);
    const text = stripHtml(reportHtml);

    const titleMatch = hit.text.match(/(\d{4})年(\d{1,2})月金融统计数据报告/);
    const stockMatch = text.match(
      /(\d{4})年(\d{1,2})月末[^。]{0,40}?社会融资规模存量为\s*([\d.]+)\s*万亿元[^。]{0,40}?同比增长\s*([\d.]+)%/,
    );
    if (!stockMatch) throw new Error("未能从人民银行报告中解析社融存量与同比");

    const m2Match = text.match(
      /(\d{1,2})月末[，,]?\s*广义货币[（(]M2[）)]余额[^。]{0,30}?([\d.]+)\s*万亿元[^。]{0,30}?同比增长\s*([\d.]+)%/,
    );
    // 累计增量（如“前十一个月社会融资规模增量累计为 30.21 万亿元”“全年社会融资规模增量累计为…”），
    // 用于在月度增量源滞后时，按 TTM 口径补出最新月份的信用脉冲与社融存量同比。
    const ytdMatch = text.match(
      /(?:前([一二三四五六七八九十\d]+)个月|全年)社会融资规模增量累计为\s*([\d.]+)\s*万亿元/,
    );
    const singleMatch = text.match(/(\d{4})年(\d{1,2})月社会融资规模增量为\s*([\d.]+)\s*万亿元/);
    const cnNum = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 十一: 11, 十二: 12 };
    let sfIncrementYtd = null;
    let ytdMonths = null;
    if (ytdMatch) {
      const rawN = ytdMatch[1];
      const n = rawN ? Number(rawN) || cnNum[rawN] : 12;
      if (Number.isFinite(n) && n >= 1 && n <= 12) {
        ytdMonths = n;
        sfIncrementYtd = Number(ytdMatch[2]);
      }
    } else if (singleMatch) {
      ytdMonths = Number(singleMatch[2]);
      sfIncrementYtd = Number(singleMatch[3]);
    }
    const month = Number(stockMatch[2]);
    const date = `${stockMatch[1]}-${String(month).padStart(2, "0")}-01`;
    return {
      title: hit.text,
      url,
      date,
      sfStock: Number(stockMatch[3]),
      sfStockYoy: Number(stockMatch[4]),
      m2: m2Match ? Number(m2Match[2]) : null,
      m2Yoy: m2Match ? Number(m2Match[3]) : null,
      sfIncrementYtd,
      ytdMonths,
      fetchedFromTitle: titleMatch ? titleMatch[0] : hit.text,
    };
  });
}

export const PBC_SOURCE = {
  id: "pbc",
  name: "中国人民银行 · 金融统计数据报告",
  publisher: "中国人民银行",
  url: PBC_NEWS_LIST,
  note: "仅取最新一期报告中的社融存量、同比与 M2 作为“官方锚点”；历史序列由月度增量推算并单独标注。",
};
