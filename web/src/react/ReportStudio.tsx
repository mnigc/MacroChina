import { useMemo, useState } from "react";
import { useDataset } from "../lib/data";
import { fmtGenerated } from "../lib/format";
import { useLang } from "../lib/i18n";
import { useTheme } from "../lib/theme";
import {
  buildMarkdown,
  buildReportModel,
  SECTION_DEFS,
  sectionHint,
  sectionLabel,
  TEMPLATES,
  templateDesc,
  templateName,
} from "../lib/report";
import type { TemplateId } from "../lib/report";
import Sparkline from "./ui/Sparkline";
import StateBox from "./ui/StateBox";

export default function ReportStudio() {
  const { data, error, loading } = useDataset();
  const lang = useLang();
  const theme = useTheme();
  const zh = lang === "zh";
  const [template, setTemplate] = useState<TemplateId>("monthly");
  const [sections, setSections] = useState<string[]>(TEMPLATES[0].defaultSections);
  const [includeTables, setIncludeTables] = useState(true);
  const [includeSparklines, setIncludeSparklines] = useState(true);
  const [customTitle, setCustomTitle] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2200);
  };

  const chooseTemplate = (id: TemplateId) => {
    setTemplate(id);
    const tpl = TEMPLATES.find((t) => t.id === id);
    if (tpl) setSections(tpl.defaultSections);
  };

  const toggleSection = (id: string) => {
    setSections((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));
  };

  const model = useMemo(() => {
    if (!data) return null;
    return buildReportModel(data, { template, sections, includeTables, includeSparklines, customTitle, lang, theme });
  }, [data, template, sections, includeTables, includeSparklines, customTitle, lang, theme]);

  if (loading || error || !data || !model) {
    return (
      <div className="container">
        <StateBox loading={loading} error={error} />
      </div>
    );
  }

  const tpl = TEMPLATES.find((t) => t.id === template) ?? TEMPLATES[0];
  const narratives = zh ? data.narratives : data.narrativesEn ?? data.narratives;

  const downloadMarkdown = () => {
    const md = buildMarkdown(model);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `macrochina-${template}${zh ? "" : "-en"}-${data.meta.asOfDate}.md`;
    a.click();
    URL.revokeObjectURL(url);
    flash(zh ? "已下载 Markdown 报告" : "Markdown report downloaded");
  };

  const copyMarkdown = async () => {
    const md = buildMarkdown(model);
    try {
      await navigator.clipboard.writeText(md);
      flash(zh ? "已复制 Markdown 到剪贴板" : "Markdown copied to clipboard");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = md;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      flash(zh ? "已复制 Markdown 到剪贴板" : "Markdown copied to clipboard");
    }
  };

  const printPdf = () => {
    flash(zh ? "在打印窗口中选择“另存为 PDF”" : "Choose “Save as PDF” in the print dialog");
    window.setTimeout(() => window.print(), 180);
  };

  const reset = () => {
    chooseTemplate(template);
    setIncludeTables(true);
    setIncludeSparklines(true);
    setCustomTitle("");
  };

  return (
    <div className="container">
      <div className="page-hero" style={{ borderBottom: 0, paddingBottom: 0 }}>
        <div className="page-hero-grid">
          <div>
            <span className="eyebrow">Report Studio</span>
            <h1>{zh ? "报告工坊" : "Report Studio"}</h1>
            <p className="lead">
              {zh
                ? "把数据、图表与模型判断整理成一份可交付的研究报告。选择模板与章节，右侧实时排版；支持 Markdown 下载、复制与打印 / 另存为 PDF，全部在浏览器本地完成。"
                : "Turn data, charts and model judgements into a deliverable research report. Pick a template and sections and the preview typesets live on the right; Markdown download, copy and print / save as PDF all happen locally in your browser."}
            </p>
          </div>
          <div className="page-hero-stats">
            <div className="ph-stat">
              <b>{TEMPLATES.length}</b>
              <span>{zh ? "报告模板" : "Templates"}</span>
            </div>
            <div className="ph-stat">
              <b>{model.sections.length}</b>
              <span>{zh ? "当前章节" : "Sections"}</span>
            </div>
            <div className="ph-stat">
              <b>{data.meta.asOfDate.slice(5)}</b>
              <span>{zh ? "数据截止" : "Data as of"}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="studio">
        {/* 控制面板 */}
        <aside className="panel studio-controls no-print" aria-label={zh ? "报告设置" : "Report settings"}>
          <div className="ctrl-block">
            <div className="ctrl-title">01 / {zh ? "选择模板" : "Template"}</div>
            <div className="template-list">
              {TEMPLATES.map((t) => (
                <label key={t.id} className={`template-option ${template === t.id ? "active" : ""}`}>
                  <input type="radio" name="report-template" checked={template === t.id} onChange={() => chooseTemplate(t.id)} />
                  <span>
                    <span className="t-name">{templateName(t, lang)}</span>
                    <span className="t-desc" style={{ display: "block" }}>{templateDesc(t, lang)}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="ctrl-block">
            <div className="flex-between" style={{ marginBottom: 10 }}>
              <div className="ctrl-title" style={{ marginBottom: 0 }}>02 / {zh ? "章节" : "Sections"}</div>
              <div style={{ display: "flex", gap: 10, fontSize: 11 }}>
                <button type="button" onClick={() => setSections(SECTION_DEFS.map((s) => s.id))} style={{ border: 0, background: "none", color: "var(--red)", padding: 0, fontWeight: 600 }}>{zh ? "全选" : "All"}</button>
                <button type="button" onClick={() => setSections(tpl.defaultSections)} style={{ border: 0, background: "none", color: "var(--muted)", padding: 0 }}>{zh ? "模板默认" : "Template default"}</button>
              </div>
            </div>
            <div className="check-list">
              {SECTION_DEFS.map((s) => (
                <label className="check-item" key={s.id} title={sectionHint(s, lang)}>
                  <input type="checkbox" checked={sections.includes(s.id)} onChange={() => toggleSection(s.id)} />
                  {sectionLabel(s, lang)}
                </label>
              ))}
            </div>
          </div>

          <div className="ctrl-block">
            <div className="ctrl-title">03 / {zh ? "版式选项" : "Layout options"}</div>
            <div style={{ display: "grid", gap: 8 }}>
              <label className="check-item">
                <input type="checkbox" checked={includeTables} onChange={(e) => setIncludeTables(e.target.checked)} />
                {zh ? "嵌入数据表" : "Embed data tables"}
              </label>
              <label className="check-item">
                <input type="checkbox" checked={includeSparklines} onChange={(e) => setIncludeSparklines(e.target.checked)} />
                {zh ? "嵌入迷你走势（打印与预览可见，Markdown 不含图）" : "Embed sparklines (visible in preview and print, not in Markdown)"}
              </label>
              <label className="check-item" style={{ display: "block", marginTop: 4 }}>
                <span style={{ display: "block", fontSize: 11, color: "var(--muted)", marginBottom: 5 }}>{zh ? "自定义标题（可选）" : "Custom title (optional)"}</span>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder={`${zh ? tpl.baseTitle : tpl.baseTitleEn} · ${narratives.monthLabel}`}
                  style={{ width: "100%", height: 34, border: "1px solid var(--line)", background: "var(--surface)", borderRadius: 3, padding: "0 9px", fontSize: 12 }}
                />
              </label>
            </div>
          </div>

          <div className="ctrl-block">
            <div className="ctrl-actions">
              <button type="button" className="btn btn-primary full" onClick={printPdf}>{zh ? "打印 / 另存为 PDF" : "Print / Save as PDF"}</button>
              <button type="button" className="btn" onClick={downloadMarkdown}>{zh ? "下载 Markdown" : "Download Markdown"}</button>
              <button type="button" className="btn" onClick={copyMarkdown}>{zh ? "复制 Markdown" : "Copy Markdown"}</button>
              <button type="button" className="btn full" onClick={reset}>{zh ? "恢复默认设置" : "Reset to defaults"}</button>
            </div>
            <p className="muted" style={{ fontSize: 11, lineHeight: 1.7, marginTop: 12 }}>
              {zh
                ? `数据快照 ${data.meta.asOfDate} · 报告生成 ${fmtGenerated(model.generatedAt, lang)}。所有内容在本地浏览器生成，不上传任何数据。`
                : `Data snapshot ${data.meta.asOfDate} · report generated ${fmtGenerated(model.generatedAt, lang)}. Everything is produced locally in the browser; no data is uploaded.`}
            </p>
          </div>
        </aside>

        {/* 预览 */}
        <section className="studio-preview" aria-label={zh ? "报告预览" : "Report preview"}>
          {model.sections.length === 0 ? (
            <div className="paper">
              <div className="state-box">
                <div className="state-title">{zh ? "还没有选择章节" : "No sections selected yet"}</div>
                <p>{zh ? "请在左侧至少勾选一个章节，报告会实时排版在这里。" : "Tick at least one section on the left and the report will typeset here live."}</p>
              </div>
            </div>
          ) : (
            <article className="paper" key={`${template}-${lang}`}>
              <div className="report-kicker">
                <span>{model.kicker}</span>
                <span>NO. {data.meta.asOfMonth.replace("-", " / ")}</span>
              </div>
              <h1 className="report-title">{model.title}</h1>
              <p className="report-subtitle">{model.subtitle}</p>
              <div className="report-meta-row">
                {model.meta.map((m) => (
                  <span key={m.label}>{m.label}{zh ? "：" : ": "}{m.value}</span>
                ))}
              </div>

              {model.sections.map((sec, i) => (
                <section className="report-section" key={sec.id}>
                  <h2>
                    <span className="sec-no">{String(i + 1).padStart(2, "0")}</span>
                    {sec.title}
                  </h2>
                  {sec.paragraphs.map((p, pi) => (
                    <p key={pi}>{p}</p>
                  ))}
                  {sec.callout && <div className="report-callout">{sec.callout}</div>}
                  {sec.bullets && (
                    <ul className="report-bullets">
                      {sec.bullets.map((b, bi) => (
                        <li key={bi}>{b}</li>
                      ))}
                    </ul>
                  )}
                  {includeTables && sec.table && sec.table.rows.length > 0 && (
                    <table className="report-table">
                      <thead>
                        <tr>
                          {sec.table.columns.map((c, ci) => (
                            <th key={ci} className={sec.table!.numericCols?.includes(ci) ? "num" : ""}>{c}</th>
                          ))}
                          {sec.table.hasSparkColumn && includeSparklines && <th className="num">{zh ? "走势" : "Trend"}</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {sec.table.rows.map((row, ri) => (
                          <tr key={ri}>
                            {row.cells.map((cell, ci) => (
                              <td key={ci} className={`${sec.table!.numericCols?.includes(ci) ? "num" : ""} ${row.cellClasses?.[ci] ?? ""}`}>
                                {cell}
                              </td>
                            ))}
                            {sec.table!.hasSparkColumn && includeSparklines && (
                              <td className="num">
                                {row.spark && <Sparkline data={row.spark.data} color={row.spark.color} width={64} height={22} fill={false} strokeWidth={1.4} />}
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </section>
              ))}

              <div className="report-footer">
                {model.footer}
                <br />
                {zh
                  ? `数据截止 ${data.meta.asOfDate} · 生成时间 ${fmtGenerated(model.generatedAt, lang)}（北京时间）· MacroChina v${data.meta.version}`
                  : `Data as of ${data.meta.asOfDate} · generated ${fmtGenerated(model.generatedAt, lang)} (Beijing time) · MacroChina v${data.meta.version}`}
              </div>
            </article>
          )}
        </section>
      </div>

      {toast && <div className="toast no-print">{toast}</div>}
    </div>
  );
}
