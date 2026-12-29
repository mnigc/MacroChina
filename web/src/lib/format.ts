import type { Lang } from "./i18n";
import type { DatasetMeta, Indicator, QuadrantDef, RegimePoint } from "./types";

const PRECISION: Record<string, number> = {
  usdcnh: 4,
  cgb_10y: 4,
  term_spread: 4,
  rebar_futures: 0,
  iron_ore_futures: 1,
  copper_futures: 0,
  macro_prosperity: 1,
  growth_momentum: 1,
  credit_condition: 1,
  price_temperature: 1,
  external_environment: 1,
  policy_liquidity: 1,
  rmb_loan_new: 0,
  sf_increment: 0,
  trade_balance: 1,
  fx_reserves: 1,
  gold_reserves: 1,
  credit_impulse: 2,
  m1_m2_scissors: 2,
  sf_m2_scissors: 2,
  real_rate_10y: 2,
  gdp_deflator: 2,
  shibor_1w: 3,
  shibor_3m: 3,
  fiscal_relative_strength: 2,
  external_momentum: 2,
  house_price_diffusion: 1,
  house_price_yoy_avg: 2,
  cpi_yoy: 1,
  ppi_yoy: 1,
  gdp_yoy: 1,
  indus_va_yoy: 1,
  retail_yoy: 1,
  fai_yoy: 2,
  exports_yoy: 1,
  imports_yoy: 1,
  m2_yoy: 1,
  m1_yoy: 1,
  fiscal_revenue_yoy: 1,
};

export function precisionOf(ind: Pick<Indicator, "id" | "unit">): number {
  return PRECISION[ind.id] ?? 2;
}

export function fmtNumber(value: number | null | undefined, digits = 1, sign = false): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  const d = digits === 0 || abs >= 1000 ? 0 : digits;
  const s = abs.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const prefix = value < 0 ? "−" : sign ? "+" : "";
  return `${prefix}${s}`;
}

/** 指标读数（不带单位），自动处理精度。 */
export function fmtValue(ind: Indicator, value: number | null | undefined = ind.latest): string {
  return fmtNumber(value, precisionOf(ind), false);
}

/** 单位显示：中文直接使用原始单位；英文把中文量纲换成国际写法。 */
export function unitText(unit: string, lang: Lang = "zh"): string {
  if (!unit) return "";
  if (lang === "zh") return unit;
  const map: Record<string, string> = {
    "点": "pts",
    "分": "pts",
    "亿元": "CNY 100mn",
    "亿美元": "USD 100mn",
    "元/吨": "CNY/t",
    "%": "%",
    "pp": "pp",
  };
  return map[unit] ?? unit;
}

export function valueWithUnit(ind: Indicator, value: number | null | undefined = ind.latest, lang: Lang = "zh"): string {
  const v = fmtValue(ind, value);
  const unit = unitText(ind.unit, lang);
  if (!unit) return v;
  if (unit === "%") return `${v}%`;
  if (lang === "zh" && unit === "点") return `${v}`;
  return `${v} ${unit}`;
}

export interface ChangeView {
  text: string;
  dir: "up" | "down" | "flat" | "none";
  detail: string;
}

/**
 * 主变化读数：按指标口径选择“同比 / 百分点 / 点数 / 环比”。
 * 颜色遵循中国金融市场习惯：上行红、下行绿。
 */

/** “较${prevRefLabel(ind, lang)}”的实际比较基期：月度序列若跳过无值月（如工增/社零 3 月对比上年 12 月），显式标明基期月份。 */
export function prevRefLabel(ind: Pick<Indicator, "frequency" | "latestDate" | "prevDate">, lang: Lang = "zh"): string {
  const zh = lang === "zh";
  if (!ind.prevDate) return zh ? "前值" : "prior";
  if (ind.frequency === "monthly") {
    const [ly, lm] = ind.latestDate.slice(0, 7).split("-").map(Number);
    const [py, pm] = ind.prevDate.slice(0, 7).split("-").map(Number);
    if ((ly - py) * 12 + (lm - pm) > 1) return zh ? `上一有值月 ${ind.prevDate.slice(0, 7)}` : `prior available ${ind.prevDate.slice(0, 7)}`;
  }
  return zh ? "前值" : "prior";
}
export function changeView(ind: Indicator, lang: Lang = "zh"): ChangeView {
  const zh = lang === "zh";
  const delta = ind.delta;
  const sign = (n: number) => (n > 0 ? "up" : n < 0 ? "down" : "flat");
  const prior = prevRefLabel(ind, lang);
  const zhPrior = zh ? `较${prior}` : `vs ${prior}`;
  if (delta === null) return { text: "—", dir: "none", detail: zh ? "无前值" : "No prior value" };

  // 水平量（金额、价格、指数）优先显示同比（若 headline=yoy 且有同比）
  if (ind.headline === "yoy" && ind.yoyPct !== null) {
    const dir = sign(ind.yoyPct);
    return {
      text: `${zh ? "同比" : "YoY"} ${fmtNumber(ind.yoyPct, 1, true)}%`,
      dir,
      detail: `${zhPrior} ${fmtNumber(ind.deltaPct, 1, true)}%`,
    };
  }

  if (ind.changeUnit === "pp") {
    if (ind.frequency === "daily" && ind.unit === "%" && Math.abs(delta) < 0.05) {
      const bp = delta * 100;
      return {
        text: `${fmtNumber(bp, 1, true)} bp`,
        dir: sign(bp),
        detail: `${zhPrior} ${fmtNumber(delta, 4, true)}pp`,
      };
    }
    return {
      text: `${fmtNumber(delta, 2, true)} pp`,
      dir: sign(delta),
      detail: ind.yoyDelta !== null ? `${zh ? "较上年同期" : "vs year-ago"} ${fmtNumber(ind.yoyDelta, 2, true)}pp` : "",
    };
  }

  if (ind.changeUnit === "pts") {
    return {
      text: `${fmtNumber(delta, 1, true)} ${zh ? (ind.unit === "分" ? "分" : "点") : "pts"}`,
      dir: sign(delta),
      detail: ind.yoyDelta !== null ? `${zh ? "较上年同期" : "vs year-ago"} ${fmtNumber(ind.yoyDelta, 1, true)}` : "",
    };
  }

  if (ind.changeUnit === "pct") {
    if (ind.deltaPct !== null) {
      return {
        text: `${fmtNumber(ind.deltaPct, 2, true)}%`,
        dir: sign(ind.deltaPct),
        detail: `${zhPrior} ${fmtNumber(delta, precisionOf(ind), true)} ${unitText(ind.unit, lang)}`.trim(),
      };
    }
    return {
      text: `${fmtNumber(delta, precisionOf(ind), true)} ${unitText(ind.unit, lang)}`.trim(),
      dir: sign(delta),
      detail: zhPrior,
    };
  }

  return {
    text: `${fmtNumber(delta, precisionOf(ind), true)} ${unitText(ind.unit, lang)}`.trim(),
    dir: sign(delta),
    detail: zhPrior,
  };
}

export function fmtDate(date: string, frequency: Indicator["frequency"]): string {
  if (frequency === "quarterly") {
    const m = Number(date.slice(5, 7));
    return `${date.slice(0, 4)} Q${Math.ceil(m / 3)}`;
  }
  if (frequency === "monthly") return date.slice(0, 7);
  return date;
}

const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function fmtMonth(month: string, lang: Lang = "zh"): string {
  const [y, m] = month.split("-");
  if (lang === "en") return `${MONTHS_EN[Number(m) - 1]} ${y}`;
  return `${y} 年 ${Number(m)} 月`;
}

export function fmtGenerated(iso: string, lang: Lang = "zh"): string {
  const d = new Date(iso);
  return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

export function fmtShortDate(iso: string): string {
  return iso.slice(0, 10);
}

export function trendLabel(ind: Indicator, lang: Lang = "zh"): string {
  if (ind.percentile === null) return "—";
  const zh = lang === "zh";
  if (ind.percentile >= 80) return zh ? "高位" : "High";
  if (ind.percentile >= 60) return zh ? "偏高" : "Above mid";
  if (ind.percentile >= 40) return zh ? "中性" : "Neutral";
  if (ind.percentile >= 20) return zh ? "偏低" : "Below mid";
  return zh ? "低位" : "Low";
}

export function regimeTone(quadrant: string): "red" | "gold" | "green" | "purple" {
  if (quadrant === "reflation") return "red";
  if (quadrant === "recovery") return "gold";
  if (quadrant === "stagflation") return "purple";
  return "green";
}

export function scoreTone(score: number): "red" | "gold" | "teal" | "green" {
  if (score >= 55) return "red";
  if (score >= 50) return "gold";
  if (score >= 45) return "teal";
  return "green";
}

export function factorLabel(key: string, lang: Lang = "zh"): string {
  const zh: Record<string, string> = {
    growth: "增长",
    price: "价格",
    credit: "信用",
    external: "外部",
    liquidity: "政策流动性",
  };
  const en: Record<string, string> = {
    growth: "Growth",
    price: "Prices",
    credit: "Credit",
    external: "External",
    liquidity: "Policy liquidity",
  };
  return (lang === "zh" ? zh : en)[key] ?? key;
}

export function factorScore(point: RegimePoint, key: string): number {
  const map: Record<string, keyof RegimePoint> = {
    growth: "growthScore",
    price: "priceScore",
    credit: "creditScore",
    external: "externalScore",
    liquidity: "liquidityScore",
  };
  return point[map[key]] as number;
}

/** 按频率截取最近 N 期（N 为 null 表示全部）。 */
export function sliceRange(history: [string, number][], frequency: Indicator["frequency"], range: string): [string, number][] {
  if (range === "all") return history;
  const n = range === "1y" ? (frequency === "daily" ? 250 : frequency === "quarterly" ? 4 : 12) : range === "3y" ? (frequency === "daily" ? 750 : frequency === "quarterly" ? 12 : 36) : frequency === "daily" ? 1250 : frequency === "quarterly" ? 20 : 60;
  return history.slice(-n);
}

/* ── 语言感知的数据字段访问 ─────────────────────────────────────────── */

export function indName(ind: Indicator, lang: Lang = "zh"): string {
  return lang === "en" ? ind.nameEn ?? ind.name : ind.name;
}

export function indShort(ind: Indicator, lang: Lang = "zh"): string {
  return lang === "en" ? ind.shortNameEn ?? ind.shortName : ind.shortName;
}

export function indDesc(ind: Indicator, lang: Lang = "zh"): string {
  return lang === "en" ? ind.descriptionEn ?? ind.description : ind.description;
}

export function indMethod(ind: Indicator, lang: Lang = "zh"): string {
  return lang === "en" ? ind.methodologyEn ?? ind.methodology : ind.methodology;
}

export function staleText(ind: Indicator, lang: Lang = "zh"): string {
  return lang === "en" ? ind.staleReasonEn ?? ind.staleReason ?? "" : ind.staleReason ?? "";
}

export function labelOf(def: { label: string; labelEn?: string }, lang: Lang): string {
  return lang === "en" ? def.labelEn ?? def.label : def.label;
}

export function quadOf(meta: DatasetMeta, id: string, lang: Lang): QuadrantDef | undefined {
  return meta.quadrants[id];
}

export function quadLabel(meta: DatasetMeta, id: string, lang: Lang): string {
  const q = meta.quadrants[id];
  if (!q) return id;
  return lang === "en" ? q.labelEn ?? q.label : q.label;
}

export function quadShort(meta: DatasetMeta, id: string, lang: Lang): string {
  const q = meta.quadrants[id];
  if (!q) return "";
  return lang === "en" ? q.shortEn ?? q.short : q.short;
}

export function quadDesc(meta: DatasetMeta, id: string, lang: Lang): string {
  const q = meta.quadrants[id];
  if (!q) return "";
  return lang === "en" ? q.descEn ?? q.desc : q.desc;
}
