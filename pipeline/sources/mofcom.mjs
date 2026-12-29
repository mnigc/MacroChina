import { requestJson, withCache } from "../lib/http.mjs";

const MOFCOM_URL = "https://data.mofcom.gov.cn/datamofcom/front/gnmy/shrzgmQuery";

/**
 * 商务部数据：社会融资规模增量统计（月度，单位：亿元）。
 * 字段 tiosfs = 社会融资规模增量；rmblaon = 其中人民币贷款；ndbab = 未贴现银行承兑汇票 等。
 */
export async function fetchSocialFinancing() {
  return withCache("mofcom-social-financing", async () => {
    const json = await requestJson(MOFCOM_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
      timeoutMs: 30_000,
    });
    if (!Array.isArray(json) || !json.length) {
      throw new Error("商务部社融接口返回为空或格式异常");
    }
    return json;
  });
}

export const MOFCOM_SOURCE = {
  id: "mofcom",
  name: "商务部数据 · 社会融资规模增量（历史段）",
  publisher: "商务部数据中心（转载中国人民银行口径）",
  url: "https://data.mofcom.gov.cn/gnmy/shrzgm.shtml",
  note: "提供精确到亿元的历史月度增量（更新滞后数月）；其截止月之后的连续月份由人民银行《金融统计数据报告》累计增量逐月差分续接，不再存在断月。",
};
