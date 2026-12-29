import { paletteFor } from "./chartTheme";
import type { Theme } from "./theme";
import type { Lang } from "./i18n";
import {
  changeView,
  fmtDate,
  fmtNumber,
  indName,
  quadDesc,
  quadLabel,
  quadShort,
  valueWithUnit,
} from "./format";
import type { Dataset, Indicator } from "./types";

export type TemplateId = "monthly" | "credit" | "special";

export interface TemplateDef {
  id: TemplateId;
  name: string;
  nameEn: string;
  en: string;
  desc: string;
  descEn: string;
  baseTitle: string;
  baseTitleEn: string;
  defaultSections: string[];
}

export const TEMPLATES: TemplateDef[] = [
  {
    id: "monthly",
    name: "中国宏观全景月报",
    nameEn: "China Macro Monthly Outlook",
    en: "MONTHLY OUTLOOK",
    desc: "增长、价格、信用、外部、周期定位与特别观察的完整月度复盘，适合作为研究底稿。",
    descEn: "A full monthly review of growth, prices, credit, external sector, cycle position and special watch — a solid research base.",
    baseTitle: "中国宏观全景月报",
    baseTitleEn: "China Macro Monthly Outlook",
    defaultSections: ["summary", "growth", "price", "credit", "external", "regime", "special", "risk"],
  },
  {
    id: "credit",
    name: "信用与流动性观察",
    nameEn: "Credit & Liquidity Monitor",
    en: "CREDIT & LIQUIDITY",
    desc: "聚焦社融、M1/M2、信用脉冲、实际利率与政策流动性，适合跟踪信用周期拐点。",
    descEn: "Focused on TSF, M1/M2, credit impulse, real rates and policy liquidity for tracking credit-cycle turning points.",
    baseTitle: "中国信用与流动性观察",
    baseTitleEn: "China Credit & Liquidity Monitor",
    defaultSections: ["summary", "credit", "regime", "risk"],
  },
  {
    id: "special",
    name: "特别指标高频跟踪",
    nameEn: "Special Watch High-Frequency Tracker",
    en: "SPECIAL WATCH",
    desc: "以商品、利率曲线、离岸人民币与房价扩散指数交叉验证官方读数，捕捉“温差”。",
    descEn: "Cross-checks official readings with commodities, the rate curve, offshore CNH and property diffusion to capture the gap.",
    baseTitle: "特别指标高频跟踪",
    baseTitleEn: "Special Watch High-Frequency Tracker",
    defaultSections: ["summary", "special", "price", "regime", "risk"],
  },
];

export const SECTION_DEFS: { id: string; label: string; labelEn: string; hint: string; hintEn: string }[] = [
  { id: "summary", label: "核心结论", labelEn: "Key takeaways", hint: "本月主线与五条判断", hintEn: "The month's main thread and five calls" },
  { id: "growth", label: "增长", labelEn: "Growth", hint: "PMI、生产、消费、投资", hintEn: "PMI, output, consumption, investment" },
  { id: "price", label: "价格", labelEn: "Prices", hint: "CPI、PPI、平减指数、房价", hintEn: "CPI, PPI, deflator, property prices" },
  { id: "credit", label: "信用", labelEn: "Credit", hint: "社融、货币、信用脉冲", hintEn: "TSF, money, credit impulse" },
  { id: "external", label: "外部与利率", labelEn: "External & rates", hint: "进出口、汇率、国债曲线", hintEn: "Trade, FX, sovereign curve" },
  { id: "regime", label: "周期定位", labelEn: "Cycle position", hint: "五因子、象限与模型含义", hintEn: "Five factors, quadrants, model meaning" },
  { id: "special", label: "特别观察", labelEn: "Special watch", hint: "商品、房价扩散与交叉验证", hintEn: "Commodities, property diffusion, cross-checks" },
  { id: "risk", label: "风险与口径", labelEn: "Risks & definitions", hint: "数据滞后、模型局限", hintEn: "Data lags, model limits" },
];

const SECTION_ORDER = SECTION_DEFS.map((s) => s.id);

export interface ReportTable {
  columns: string[];
  rows: { cells: string[]; cellClasses?: string[]; spark?: { data: [string, number][]; color: string } }[];
  hasSparkColumn?: boolean;
  numericCols?: number[];
}

export interface ReportSection {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
  callout?: string;
  table?: ReportTable;
}

export interface ReportModel {
  template: TemplateId;
  lang: Lang;
  kicker: string;
  title: string;
  subtitle: string;
  meta: { label: string; value: string }[];
  sections: ReportSection[];
  footer: string;
  generatedAt: string;
}

export interface ReportConfig {
  template: TemplateId;
  sections: string[];
  includeTables: boolean;
  includeSparklines: boolean;
  customTitle?: string;
  lang?: Lang;
  theme?: Theme;
}

function getInd(ds: Dataset, id: string): Indicator {
  const ind = ds.indicators.find((i) => i.id === id);
  if (!ind) throw new Error(`Missing indicator: ${id}`);
  return ind;
}

function indicatorTable(ds: Dataset, ids: string[], lang: Lang, theme: Theme): ReportTable {
  const zh = lang === "zh";
  const P = paletteFor(theme);
  const rows = ids.map((id) => {
    const ind = getInd(ds, id);
    const chg = changeView(ind, lang);
    return {
      cells: [
        indName(ind, lang),
        valueWithUnit(ind, ind.latest, lang),
        chg.text,
        fmtDate(ind.latestDate, ind.frequency),
        ind.percentile === null ? "—" : `${fmtNumber(ind.percentile, 0)}%`,
      ],
      cellClasses: ["", "", chg.dir, "", ""],
      spark: { data: ind.spark, color: chg.dir === "up" ? P.red : chg.dir === "down" ? P.green : P.muted },
    };
  });
  return {
    columns: zh ? ["指标", "最新值", "最新变化", "数据日期", "5年分位"] : ["Indicator", "Latest", "Change", "Data date", "5Y pct"],
    rows,
    hasSparkColumn: true,
    numericCols: [1, 2, 3, 4],
  };
}

/** 从数据集与配置生成结构化报告模型（预览、Markdown 导出共用）。 */
export function buildReportModel(ds: Dataset, config: ReportConfig): ReportModel {
  const lang: Lang = config.lang ?? "zh";
  const theme: Theme = config.theme ?? "light";
  const zh = lang === "zh";
  const tpl = TEMPLATES.find((t) => t.id === config.template) ?? TEMPLATES[0];
  const selected = new Set(config.sections.filter((s) => SECTION_ORDER.includes(s)));
  const ordered = SECTION_ORDER.filter((id) => selected.has(id));
  const n = (zh ? ds.narratives : ds.narrativesEn ?? ds.narratives);
  const s = n.sections;
  const cur = ds.regime.current;
  const qLabel = quadLabel(ds.meta, cur.quadrant, lang);
  const qShort = quadShort(ds.meta, cur.quadrant, lang);
  const qDesc = quadDesc(ds.meta, cur.quadrant, lang);
  const meta = ds.meta;

  const buildSection = (id: string): ReportSection | null => {
    switch (id) {
      case "summary":
        return {
          id,
          title: zh ? "核心结论" : "Key takeaways",
          paragraphs: [n.headline],
          bullets: n.bullets.map((b) => (zh ? `【${b.topic}】${b.text}` : `${b.topic}: ${b.text}`)),
          callout: zh
            ? `周期定位：${qLabel}（${qShort}）；综合景气 ${fmtNumber(cur.compositeScore, 1)} 分，前值 ${fmtNumber(ds.regime.prev?.compositeScore, 1)} 分。`
            : `Cycle position: ${qLabel} (${qShort}); composite score ${fmtNumber(cur.compositeScore, 1)}, prior ${fmtNumber(ds.regime.prev?.compositeScore, 1)}.`,
        };
      case "growth":
        return {
          id,
          title: s.growth.title,
          paragraphs: [s.growth.text],
          table: indicatorTable(ds, ["gdp_yoy", "pmi_mfg", "pmi_nonmfg", "indus_va_yoy", "retail_yoy", "fai_yoy"], lang, theme),
        };
      case "price":
        return {
          id,
          title: s.price.title,
          paragraphs: [s.price.text],
          table: indicatorTable(ds, ["cpi_yoy", "ppi_yoy", "gdp_deflator", "house_price_yoy_avg", "house_price_diffusion"], lang, theme),
        };
      case "credit":
        return {
          id,
          title: s.credit.title,
          paragraphs: [s.credit.text],
          table: indicatorTable(ds, ["m2_yoy", "m1_yoy", "m1_m2_scissors", "rmb_loan_new", "sf_increment", "credit_impulse", "sf_m2_scissors"], lang, theme),
        };
      case "external":
        return {
          id,
          title: s.external.title,
          paragraphs: [s.external.text],
          table: indicatorTable(ds, ["exports_yoy", "imports_yoy", "trade_balance", "fx_reserves", "usdcnh", "cgb_10y", "term_spread", "real_rate_10y"], lang, theme),
        };
      case "regime": {
        const factors: { label: string; score: number; z: number; note: string }[] = zh
          ? [
              { label: "增长动能", score: cur.growthScore, z: cur.growthZ, note: "PMI、工业增加值、社零、固投、出口" },
              { label: "价格温度", score: cur.priceScore, z: cur.priceZ, note: "CPI、PPI、平减指数代理、70 城房价同比" },
              { label: "信用条件", score: cur.creditScore, z: cur.creditZ, note: "M2、M1、新增贷款、信用脉冲、社融-M2" },
              { label: "外部环境", score: cur.externalScore, z: cur.externalZ, note: "出口、进口、外储、汇率、沪铜" },
              { label: "政策流动性", score: cur.liquidityScore, z: cur.liquidityZ, note: "10Y 国债、实际利率、M2、财政相对力度" },
              { label: "综合景气", score: cur.compositeScore, z: cur.compositeZ, note: "增长 35% + 信用 30% + 外部 20% + 流动性 15%" },
            ]
          : [
              { label: "Growth", score: cur.growthScore, z: cur.growthZ, note: "PMI, industrial value added, retail sales, FAI, exports" },
              { label: "Prices", score: cur.priceScore, z: cur.priceZ, note: "CPI, PPI, GDP deflator proxy, 70-city price YoY" },
              { label: "Credit", score: cur.creditScore, z: cur.creditZ, note: "M2, M1, new loans, credit impulse, TSF-M2" },
              { label: "External", score: cur.externalScore, z: cur.externalZ, note: "Exports, imports, FX reserves, FX, copper" },
              { label: "Policy liquidity", score: cur.liquidityScore, z: cur.liquidityZ, note: "10Y CGB, real rate, M2, fiscal stance" },
              { label: "Composite", score: cur.compositeScore, z: cur.compositeZ, note: "Growth 35% + Credit 30% + External 20% + Liquidity 15%" },
            ];
        return {
          id,
          title: s.regime.title,
          paragraphs: [s.regime.text],
          table: {
            columns: zh ? ["因子", "得分", "Z 分数", "构成"] : ["Factor", "Score", "Z-score", "Components"],
            rows: factors.map((f) => ({
              cells: [f.label, fmtNumber(f.score, 1), fmtNumber(f.z, 2, true), f.note],
              cellClasses: ["", f.score >= 50 ? "up" : "down", f.z >= 0 ? "up" : "down", ""],
            })),
            numericCols: [1, 2],
          },
          callout: zh
            ? `象限判定：增长 Z ${fmtNumber(cur.growthZ, 2, true)} / 价格 Z ${fmtNumber(cur.priceZ, 2, true)} → ${qLabel}。${qDesc}`
            : `Quadrant: growth Z ${fmtNumber(cur.growthZ, 2, true)} / price Z ${fmtNumber(cur.priceZ, 2, true)} → ${qLabel}. ${qDesc}`,
        };
      }
      case "special":
        return {
          id,
          title: s.special.title,
          paragraphs: [s.special.text],
          table: indicatorTable(ds, ["rebar_futures", "iron_ore_futures", "copper_futures", "cgb_10y", "usdcnh", "house_price_diffusion"], lang, theme),
        };
      case "risk": {
        const notes = (zh ? meta.notes : meta.notesEn ?? meta.notes) ?? [];
        const warnings = (meta.validation?.warnings ?? []).map((w) => (zh ? `数据校验警告：${w}` : `Data validation warning: ${w}`));
        return {
          id,
          title: s.risk.title,
          paragraphs: [s.risk.text],
          bullets: [...notes, ...warnings],
        };
      }
      default:
        return null;
    }
  };

  const sections = ordered.map(buildSection).filter((x): x is ReportSection => Boolean(x));
  const title = (config.customTitle?.trim() || `${zh ? tpl.baseTitle : tpl.baseTitleEn} · ${n.monthLabel}`).trim();

  return {
    template: tpl.id,
    lang,
    kicker: `MacroChina Research / ${tpl.en}`,
    title,
    subtitle: n.headline,
    meta: [
      { label: zh ? "数据截止" : "Data as of", value: meta.asOfDate },
      { label: zh ? "月度评分" : "Score month", value: meta.asOfMonth },
      { label: zh ? "指标数量" : "Indicators", value: zh ? `${meta.indicatorCount} 个` : `${meta.indicatorCount}` },
      { label: zh ? "模板" : "Template", value: zh ? tpl.name : tpl.nameEn },
    ],
    sections,
    footer: zh
      ? "本报告由 MacroChina 规则引擎基于公开数据自动生成，仅供个人研究参考，不构成任何投资建议。数据口径、合成方法与局限性详见平台「方法论」页面。"
      : "This report was generated automatically by the MacroChina rules engine from public data. It is for personal research only and is not investment advice. Definitions, aggregation methods and limitations are documented on the Methodology page.",
    generatedAt: new Date().toISOString(),
  };
}

function mdEscape(s: string): string {
  return s.replace(/\|/g, "\\|").replace(/\n/g, " ");
}

/** 导出为 Markdown（便于粘贴到笔记软件或二次编辑）。 */
export function buildMarkdown(model: ReportModel): string {
  const zh = (model.lang ?? "zh") === "zh";
  const lines: string[] = [];
  lines.push(`# ${model.title}`);
  lines.push("");
  lines.push(`> ${model.subtitle}`);
  lines.push("");
  lines.push(model.meta.map((m) => `**${m.label}**${zh ? "：" : ": "}${m.value}`).join(" · "));
  lines.push("");
  lines.push("---");
  lines.push("");
  model.sections.forEach((sec, i) => {
    lines.push(`## ${String(i + 1).padStart(2, "0")} ${sec.title}`);
    lines.push("");
    for (const p of sec.paragraphs) {
      lines.push(p);
      lines.push("");
    }
    if (sec.bullets?.length) {
      for (const b of sec.bullets) lines.push(`- ${b}`);
      lines.push("");
    }
    if (sec.callout) {
      lines.push(`> **${zh ? "提示：" : "Note: "}** ${sec.callout}`);
      lines.push("");
    }
    if (sec.table && sec.table.rows.length) {
      lines.push(`| ${sec.table.columns.map(mdEscape).join(" | ")} |`);
      lines.push(`| ${sec.table.columns.map(() => "---").join(" | ")} |`);
      for (const row of sec.table.rows) {
        lines.push(`| ${row.cells.map(mdEscape).join(" | ")} |`);
      }
      lines.push("");
    }
  });
  lines.push("---");
  lines.push("");
  lines.push(model.footer);
  lines.push("");
  return lines.join("\n");
}

/** 报告模板/章节的双语名称助手。 */
export function templateName(tpl: TemplateDef, lang: Lang): string {
  return lang === "zh" ? tpl.name : tpl.nameEn;
}

export function templateDesc(tpl: TemplateDef, lang: Lang): string {
  return lang === "zh" ? tpl.desc : tpl.descEn;
}

export function sectionLabel(def: { label: string; labelEn: string }, lang: Lang): string {
  return lang === "zh" ? def.label : def.labelEn;
}

export function sectionHint(def: { hint: string; hintEn: string }, lang: Lang): string {
  return lang === "zh" ? def.hint : def.hintEn;
}
