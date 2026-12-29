/**
 * 官方校准锚点（人工维护，低频更新）。
 *
 * 用途：商务部社融增量源存在滞后，且只提供“增量”。为了得到可比的存量同比序列，
 * 我们用人民银行官方报告的“存量余额”作为锚点，配合月度增量向前回溯、向后延伸，
 * 构造一条连续的社融存量余额序列。锚点仅用于历史校准，不改变最新官方值的独立展示。
 *
 * 更新方式：每年初或口径调整时，从人民银行《金融统计数据报告》补录一个新的锚点即可。
 */
export const SF_STOCK_ANCHORS = [
  {
    date: "2026-04-01",
    stock: 456.89, // 万亿元
    yoy: 7.8, // 官方同比，%
    title: "2026年4月金融统计数据报告",
    url: "https://www.pbc.gov.cn/goutongjiaoliu/113456/113469/2026051414253144700/index.html",
  },
];

/** 取不晚于指定月份的最新锚点。 */
export function pickAnchor(asOfMonth) {
  const usable = SF_STOCK_ANCHORS.filter((a) => a.date.slice(0, 7) <= asOfMonth).sort((a, b) =>
    a.date < b.date ? 1 : -1,
  );
  return usable[0] ?? null;
}
