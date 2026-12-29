import { useMemo } from "react";
import { useAssets, useDataset, useResearch } from "../lib/data";
import { useLang } from "../lib/i18n";
import { indName, valueWithUnit, changeView, fmtDate } from "../lib/format";
import { directionClass, fmtPlain, fmtSigned, toneClass } from "../lib/research";
import type { Indicator, RoleKey } from "../lib/types";
import Sparkline from "./ui/Sparkline";
import StateBox from "./ui/StateBox";

interface Props {
  domainId: string;
}

const ROLE_ORDER: RoleKey[] = ["state", "driver", "validation", "signal"];
const ROLE_NAMES: Record<RoleKey, { zh: string; en: string; hint: string }> = {
  state: { zh: "状态", en: "State", hint: "现在在哪" },
  driver: { zh: "驱动", en: "Driver", hint: "为什么变化" },
  validation: { zh: "验证", en: "Validation", hint: "交叉核对" },
  signal: { zh: "资产信号", en: "Asset signal", hint: "映射到资产" },
};

function IndicatorCard({ ind }: { ind: Indicator }) {
  const lang = useLang();
  const zh = lang === "zh";
  const chg = changeView(ind, lang);
  return (
    <a className="indicator-card" href={`/indicators/${ind.id}`}>
      <div className="ic-head">
        <span className="ic-name">{indName(ind, lang)}</span>
        <span className="tag tag-neutral">{zh ? ind.roleLabel : ind.roleLabelEn}</span>
      </div>
      <div className="ic-value">{valueWithUnit(ind, ind.latest, lang)}</div>
      <div className="ic-sub">
        {fmtDate(ind.latestDate, ind.frequency)} · {zh ? "较上期" : "vs prev"}{" "}
        <span className={chg.dir === "up" ? "up" : chg.dir === "down" ? "down" : "flat"}>{chg.text}</span>
        {ind.zscore !== null && (
          <>
            {" "}· Z {fmtPlain(ind.zscore, 2)}
          </>
        )}
      </div>
      <div className="ic-foot">
        <span className="ic-sub">
          {zh ? "分位" : "Pct"} {ind.percentile === null ? "—" : `${fmtPlain(ind.percentile, 0)}%`}
        </span>
        <Sparkline data={ind.spark} width={92} height={28} color={ind.zscore !== null && ind.zscore > 0 ? "var(--red)" : "var(--teal)"} />
      </div>
    </a>
  );
}

export default function DomainPage({ domainId }: Props) {
  const { data, error, loading } = useDataset();
  const { data: research, error: rError, loading: rLoading } = useResearch();
  const { data: assets } = useAssets();
  const lang = useLang();
  const zh = lang === "zh";

  const view = useMemo(() => {
    if (!data || !research) return null;
    const domains = data.meta.domains ?? research.meta.domains;
    const domain = domains.find((d) => d.id === domainId);
    if (!domain) return null;
    const indicators = data.indicators.filter((i) => i.domain === domainId);
    const groups = ROLE_ORDER.map((role) => ({
      role,
      items: indicators.filter((i) => i.role === role),
    })).filter((g) => g.items.length);
    const primary = domain.primary
      .map((id) => indicators.find((i) => i.id === id))
      .filter((i): i is Indicator => Boolean(i));
    const signals = research.signals.filter((s) => s.domain === domainId);
    const assetIds = [...new Set(signals.flatMap((s) => s.primaryAssets))].filter((id) => research.assetStats[id]);
    return { domain, domains, indicators, groups, primary, signals, assetIds };
  }, [data, research, domainId]);

  if (loading || rLoading) return <StateBox loading />;
  if (error || rError || !data || !research || !view) {
    return <StateBox error={error ?? rError ?? "未找到该研究域"} />;
  }

  const { domain, domains, indicators, groups, primary, signals, assetIds } = view;
  const assetName = (id: string) => {
    const a = assets?.assets.find((x) => x.id === id);
    return a ? (zh ? a.name : a.nameEn) : id;
  };

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <span className="eyebrow">{zh ? "研究域" : "RESEARCH DOMAIN"}</span>
          <h1>{zh ? domain.name : domain.nameEn}</h1>
          <p className="lead">{domain.description}</p>
          <div className="domain-switch">
            {domains.map((d) => (
              <a key={d.id} href={`/domains/${d.id}`} className={d.id === domain.id ? "active" : ""}>
                <span className="domain-dot" style={{ background: d.color }} />
                {zh ? d.name : d.nameEn}
              </a>
            ))}
          </div>
          <div className="hero-kpis" style={{ marginTop: 18 }}>
            <div className="hero-kpi">
              <b>{indicators.length}</b>
              <span>{zh ? "指标" : "indicators"}</span>
            </div>
            <div className="hero-kpi">
              <b>{signals.length}</b>
              <span>{zh ? "信号" : "signals"}</span>
            </div>
            <div className="hero-kpi">
              <b>{signals.filter((s) => s.claim.status === "active").length}</b>
              <span>{zh ? "有效判断" : "active claims"}</span>
            </div>
            <div className="hero-kpi">
              <b>{primary.length}</b>
              <span>{zh ? "主读指标" : "primary readings"}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">{zh ? "本域要回答" : "QUESTIONS"}</span>
              <h2>{zh ? "研究问题" : "Research questions"}</h2>
            </div>
          </div>
          <div className="mapping-grid">
            {domain.questions.map((q, i) => (
              <div className="mapping-cell" key={i}>
                <div className="m-label">Q{i + 1}</div>
                <div style={{ marginTop: 4, fontSize: 13, lineHeight: 1.6 }}>{q}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">{zh ? "主读指标" : "PRIMARY READINGS"}</span>
              <h2>{zh ? "先看这四个读数" : "Start with these readings"}</h2>
              <p className="sub">{zh ? "点击卡片查看口径、公式与完整历史。" : "Click a card for definitions, formulas and full history."}</p>
            </div>
          </div>
          <div className="indicator-card-grid">
            {primary.map((ind) => (
              <IndicatorCard key={ind.id} ind={ind} />
            ))}
          </div>
        </div>
      </section>

      {signals.length > 0 && (
        <section className="section">
          <div className="container">
            <div className="section-head">
              <div>
                <span className="eyebrow">{zh ? "信号与资产证据" : "SIGNAL EVIDENCE"}</span>
                <h2>{zh ? "本域信号当前判断" : "Current claims from this domain"}</h2>
                <p className="sub">
                  {zh
                    ? "条件收益为信号当前状态下、主资产在声明的持有期内的中位收益；基线为同一样本期的无条件中位收益。"
                    : "Conditional returns are the median for the current state and primary asset at the stated horizon; the baseline is the unconditional median over the same months."}
                </p>
              </div>
              <a className="section-link" href="/mapping">
                {zh ? "资产映射 →" : "Asset mapping →"}
              </a>
            </div>
            <div className="panel">
              <div className="panel-body matrix-scroll">
                <table className="metric-table">
                  <thead>
                    <tr>
                      <th>{zh ? "信号" : "Signal"}</th>
                      <th>{zh ? "当前状态" : "State"}</th>
                      <th>{zh ? "主资产" : "Asset"}</th>
                      <th>{zh ? "持有期" : "Horizon"}</th>
                      <th>{zh ? "条件中位" : "Cond. median"}</th>
                      <th>{zh ? "基线中位" : "Baseline"}</th>
                      <th>{zh ? "胜率" : "Win rate"}</th>
                      <th>{zh ? "样本" : "n"}</th>
                      <th>{zh ? "结论" : "Status"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {signals.map((s) => {
                      const ev = s.claim.evidence;
                      return (
                        <tr key={s.id}>
                          <td>
                            <a href={`/scorecard#${s.id}`}>{zh ? s.name : s.nameEn}</a>
                          </td>
                          <td>
                            {s.current ? (
                              <span className={toneClass(s.current.tone)}>
                                {zh ? s.current.stateLabel : s.current.stateLabelEn}
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td>{s.claim.assetName}</td>
                          <td>{s.claim.horizonMonths}M</td>
                          <td className={directionClass(ev ? ev.median : null)}>{ev ? fmtSigned(ev.median, 2) : "—"}</td>
                          <td>{ev ? fmtSigned(ev.baselineMedian, 2) : "—"}</td>
                          <td>{ev ? `${fmtPlain(ev.winRate, 1)}%` : "—"}</td>
                          <td>{ev ? ev.n : "—"}</td>
                          <td>
                            <span className={s.claim.status === "active" ? "tag tag-live" : "tag tag-stale"}>
                              {s.claim.status === "active" ? (zh ? "有效" : "Active") : zh ? "样本不足" : "Thin sample"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">{zh ? "指标清单" : "INDICATOR SET"}</span>
              <h2>{zh ? "按角色分组的全部指标" : "All indicators grouped by role"}</h2>
              <p className="sub">
                {zh
                  ? "状态 = 现在在哪；驱动 = 为什么变化；验证 = 交叉核对；资产信号 = 直接进入回测与记分卡。"
                  : "State locates the present; drivers explain change; validation cross-checks; asset signals enter backtests and the scorecard."}
              </p>
            </div>
          </div>
          {groups.map((g) => (
            <div className="role-group" key={g.role}>
              <div className="role-title">
                <span>{zh ? ROLE_NAMES[g.role].zh : ROLE_NAMES[g.role].en}</span>
                <span>· {zh ? ROLE_NAMES[g.role].hint : g.role}</span>
              </div>
              <div className="panel">
                <div className="panel-body matrix-scroll">
                  <table className="metric-table">
                    <thead>
                      <tr>
                        <th>{zh ? "指标" : "Indicator"}</th>
                        <th>{zh ? "最新值" : "Latest"}</th>
                        <th>{zh ? "日期" : "Date"}</th>
                        <th>{zh ? "较上期" : "Δ prev"}</th>
                        <th>Z</th>
                        <th>{zh ? "分位" : "Pct"}</th>
                        <th>{zh ? "状态" : "Flag"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {g.items.map((ind) => {
                        const chg = changeView(ind, lang);
                        return (
                          <tr key={ind.id}>
                            <td>
                              <a href={`/indicators/${ind.id}`}>{indName(ind, lang)}</a>
                            </td>
                            <td>{valueWithUnit(ind, ind.latest, lang)}</td>
                            <td>{fmtDate(ind.latestDate, ind.frequency)}</td>
                            <td className={chg.dir === "up" ? "up" : chg.dir === "down" ? "down" : "flat"}>{chg.text}</td>
                            <td>{ind.zscore === null ? "—" : fmtPlain(ind.zscore, 2)}</td>
                            <td>{ind.percentile === null ? "—" : `${fmtPlain(ind.percentile, 0)}%`}</td>
                            <td>
                              {ind.stale ? (
                                <span className="tag tag-stale">{zh ? "滞后" : "Stale"}</span>
                              ) : (
                                <span className="tag tag-live">{zh ? "正常" : "Live"}</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {assetIds.length > 0 && (
        <section className="section">
          <div className="container">
            <div className="section-head">
              <div>
                <span className="eyebrow">{zh ? "相关资产" : "RELATED ASSETS"}</span>
                <h2>{zh ? "本域信号覆盖的资产表现" : "Asset performance covered by this domain"}</h2>
              </div>
              <a className="section-link" href="/mapping">
                {zh ? "完整矩阵 →" : "Full matrix →"}
              </a>
            </div>
            <div className="panel">
              <div className="panel-body matrix-scroll">
                <table className="metric-table">
                  <thead>
                    <tr>
                      <th>{zh ? "资产" : "Asset"}</th>
                      <th>{zh ? "年化收益" : "Ann. return"}</th>
                      <th>{zh ? "年化波动" : "Ann. vol"}</th>
                      <th>{zh ? "最大回撤" : "Max DD"}</th>
                      <th>{zh ? "区间" : "Window"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {assetIds.map((id) => {
                      const st = research.assetStats[id];
                      return (
                        <tr key={id}>
                          <td>{assetName(id)}</td>
                          <td className={directionClass(st.annualReturn)}>{fmtSigned(st.annualReturn, 2)}</td>
                          <td>{fmtPlain(st.annualVol, 1)}%</td>
                          <td>{fmtPlain(st.maxDrawdown, 1)}%</td>
                          <td>
                            {st.startDate} ~ {st.endDate}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
