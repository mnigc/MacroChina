import { useMemo } from "react";
import { useAssets, useDataset, useResearch } from "../lib/data";
import { useLang } from "../lib/i18n";
import { indName, valueWithUnit, changeView, fmtDate, prevRefLabel } from "../lib/format";
import { directionClass, fmtPlain, fmtSigned, toneClass } from "../lib/research";
import type { Indicator, RoleKey, Signal } from "../lib/types";
import Sparkline from "./ui/Sparkline";
import StateBox from "./ui/StateBox";

interface Props {
  domainId: string;
}

const ROLE_ORDER: RoleKey[] = ["state", "driver", "validation", "signal"];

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
        {fmtDate(ind.latestDate, ind.frequency)} · {zh ? `较${prevRefLabel(ind, lang)}` : `vs ${prevRefLabel(ind, lang)}`}{" "}
        <span className={chg.dir === "up" ? "up" : chg.dir === "down" ? "down" : "flat"}>{chg.text}</span>
        {ind.zscore !== null && <> · Z {fmtPlain(ind.zscore, 2)}</>}
      </div>
      <div className="ic-foot">
        <span className="ic-sub">
          {zh ? "分位" : "Pct"} {ind.percentile === null ? "—" : `${fmtPlain(ind.percentile, 0)}%`}
        </span>
        <Sparkline data={ind.spark} width={64} height={18} color={ind.zscore !== null && ind.zscore > 0 ? "var(--red)" : "var(--teal)"} />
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
    const ordered = [...indicators].sort(
      (a, b) => ROLE_ORDER.indexOf((a.role ?? "state") as RoleKey) - ROLE_ORDER.indexOf((b.role ?? "state") as RoleKey),
    );
    const primary = domain.primary
      .map((id) => indicators.find((i) => i.id === id))
      .filter((i): i is Indicator => Boolean(i));
    // 优先按研究域配置的 signals 数组取信号（支持跨域关联，如通胀域/政策域关联周期象限）；
    // 配置为空时回退到 signal.domain 归属。
    const signals: Signal[] = domain.signals?.length
      ? domain.signals.map((id) => research.signals.find((s) => s.id === id)).filter((s): s is Signal => Boolean(s))
      : research.signals.filter((s) => s.domain === domainId);
    const assetIds = [...new Set(signals.flatMap((s) => s.primaryAssets))].filter((id) => research.assetStats[id]);
    return { domain, domains, indicators, ordered, primary, signals, assetIds };
  }, [data, research, domainId]);

  if (loading || rLoading) return <StateBox loading />;
  if (error || rError || !data || !research || !view) {
    return <StateBox error={error ?? rError ?? "未找到该研究域"} />;
  }

  const { domain, domains, indicators, ordered, primary, signals, assetIds } = view;
  const activeCount = signals.filter((s) => s.claim.status === "active" && !s.current?.stale).length;
  const assetName = (id: string) => {
    const a = assets?.assets.find((x) => x.id === id);
    return a ? (zh ? a.name : a.nameEn) : id;
  };

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <div className="page-hero-grid">
            <div>
              <h1>{zh ? domain.name : domain.nameEn}</h1>
              <p className="lead">{zh ? domain.description : domain.descriptionEn ?? domain.tagline}</p>
            </div>
            <div className="page-hero-stats">
              <div className="ph-stat">
                <b>{indicators.length}</b>
                <span>{zh ? "指标" : "indicators"}</span>
              </div>
              <div className="ph-stat">
                <b>{signals.length}</b>
                <span>{zh ? "信号" : "signals"}</span>
              </div>
              <div className="ph-stat">
                <b>{activeCount}</b>
                <span>{zh ? "有效判断" : "active"}</span>
              </div>
            </div>
          </div>
          <div className="domain-switch">
            {domains.map((d) => (
              <a key={d.id} href={`/domains/${d.id}`} className={d.id === domain.id ? "active" : ""}>
                <span className="domain-dot" style={{ background: d.color }} />
                {zh ? d.name : d.nameEn}
              </a>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div className="sh-main">
              <h2>{zh ? "主读指标" : "Key readings"}</h2>
              <span className="sh-note">{zh ? "点击卡片查看口径、公式与完整历史" : "Click a card for definitions, formulas and full history"}</span>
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
              <div className="sh-main">
                <h2>{zh ? "信号" : "Signals"}</h2>
                <span className="sh-note">
                  {zh
                    ? `条件中位 vs 全样本基线；方向与 t 基于均值差对比非本状态补集，样本少于 ${research.meta.minSamples} 个不出具方向结论`
                    : `Conditional median vs unconditional baseline; direction and t compare mean difference against the non-state complement; n < ${research.meta.minSamples} yields no call`}
                </span>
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
                              <span className={toneClass(s.current.tone)}>{zh ? s.current.stateLabel : s.current.stateLabelEn}</span>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td>{zh ? s.claim.assetName : s.claim.assetNameEn}</td>
                          <td>{s.claim.horizonMonths}M</td>
                          <td className={directionClass(ev ? ev.median : null)}>{ev ? fmtSigned(ev.median, 2) : "—"}</td>
                          <td>{ev ? fmtSigned(ev.baselineMedian, 2) : "—"}</td>
                          <td>{ev ? `${fmtPlain(ev.winRate, 1)}%` : "—"}</td>
                          <td>{ev ? ev.n : "—"}</td>
                          <td>
                            <span className={s.claim.status === "active" ? "tag tag-live" : "tag tag-stale"}>
                              {s.claim.status === "active" ? (zh ? "样本达标" : "n sufficient") : zh ? "样本不足" : "Thin sample"}
                            </span>
                            <div style={{ fontSize: 10.5, color: "var(--muted)", marginTop: 2 }}>
                              t = {ev?.t ?? "—"}{ev?.t !== null && ev?.t !== undefined && Math.abs(ev.t) >= 2 ? (zh ? " · |t|≥2" : " · |t|≥2") : ""}
                            </div>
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
            <div className="sh-main">
              <h2>{zh ? "全部指标" : "All indicators"}</h2>
              <span className="sh-note">
                {zh
                  ? "角色：状态 / 驱动 / 验证 / 资产信号"
                  : "Roles: state / driver / validation / asset signal"}
              </span>
            </div>
            <a className="section-link" href={`/indicators?domain=${domain.id}`}>
              {zh ? "指标字典 →" : "Data dictionary →"}
            </a>
          </div>
          <div className="panel">
            <div className="panel-body matrix-scroll">
              <table className="metric-table">
                <thead>
                  <tr>
                    <th>{zh ? "指标" : "Indicator"}</th>
                    <th>{zh ? "角色" : "Role"}</th>
                    <th>{zh ? "最新值" : "Latest"}</th>
                    <th>{zh ? "日期" : "Date"}</th>
                    <th>{zh ? "较上期" : "Δ prev"}</th>
                    <th>Z</th>
                    <th>{zh ? "分位" : "Pct"}</th>
                    <th>{zh ? "状态" : "Flag"}</th>
                  </tr>
                </thead>
                <tbody>
                  {ordered.map((ind) => {
                    const chg = changeView(ind, lang);
                    return (
                      <tr key={ind.id}>
                        <td>
                          <a href={`/indicators/${ind.id}`}>{indName(ind, lang)}</a>
                        </td>
                        <td>
                          <span className="tag tag-neutral">{zh ? ind.roleLabel : ind.roleLabelEn}</span>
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
      </section>

      {assetIds.length > 0 && (
        <section className="section">
          <div className="container">
            <div className="section-head">
              <div className="sh-main">
                <h2>{zh ? "相关资产" : "Related assets"}</h2>
                <span className="sh-note">{zh ? "本域信号覆盖的资产，区间自 2018 年起" : "Assets covered by this domain's signals, since 2018"}</span>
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
