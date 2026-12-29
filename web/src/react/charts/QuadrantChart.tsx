import { useMemo } from "react";
import EChart from "./EChart";
import { paletteFor } from "../../lib/chartTheme";
import { useLang } from "../../lib/i18n";
import { useTheme } from "../../lib/theme";
import type { QuadrantDef, RegimePoint } from "../../lib/types";

interface Props {
  history: RegimePoint[];
  quadrants: Record<string, QuadrantDef>;
  height?: number;
  trailMonths?: number;
  compact?: boolean;
}

/** 增长—价格四象限散点：近 N 个月轨迹 + 当前点。随主题与语言切换。 */
export default function QuadrantChart({ history, quadrants, height = 360, trailMonths = 36, compact = false }: Props) {
  const theme = useTheme();
  const lang = useLang();
  const P = paletteFor(theme);
  const zh = lang === "zh";

  const option = useMemo(() => {
    const quadColor = (q: string) =>
      ({ reflation: P.red, recovery: P.gold, stagflation: P.purple, slowdown: P.green })[q] ?? P.muted;
    const quadLabel = (q: string) => (zh ? quadrants[q]?.label : quadrants[q]?.labelEn ?? quadrants[q]?.label) ?? q;
    const quadFill: Record<string, string> = {
      reflation: theme === "dark" ? "rgba(226,106,85,0.10)" : "rgba(181,58,44,0.075)",
      stagflation: theme === "dark" ? "rgba(181,143,204,0.10)" : "rgba(122,78,142,0.075)",
      recovery: theme === "dark" ? "rgba(217,168,78,0.10)" : "rgba(169,119,36,0.08)",
      slowdown: theme === "dark" ? "rgba(98,181,146,0.10)" : "rgba(46,110,88,0.075)",
    };

    const trail = history.slice(-trailMonths);
    const current = history[history.length - 1];
    const maxAbs = Math.max(1.6, ...trail.map((p) => Math.max(Math.abs(p.growthZ), Math.abs(p.priceZ))));
    const lim = Math.ceil((maxAbs + 0.25) * 2) / 2;

    const trailData = trail.map((p) => ({
      value: [p.growthZ, p.priceZ],
      month: p.month,
      quadrant: p.quadrant,
      compositeScore: p.compositeScore,
    }));
    const lineData = trail.map((p) => [p.growthZ, p.priceZ]);
    const labelBg = theme === "dark" ? "rgba(27,24,19,0.92)" : "rgba(251,249,244,0.9)";

    return {
      animationDuration: 700,
      grid: { left: compact ? 44 : 52, right: compact ? 18 : 26, top: 22, bottom: compact ? 34 : 42 },
      tooltip: {
        trigger: "item",
        backgroundColor: "rgba(24,22,18,0.95)",
        borderWidth: 0,
        padding: [9, 12],
        textStyle: { color: "#F8F4EA", fontSize: 12 },
        formatter: (params: any) => {
          const d = params.data;
          if (!d || !d.month) return "";
          const g = zh ? "增长 Z" : "Growth Z";
          const p = zh ? "价格 Z" : "Prices Z";
          const c = zh ? "综合景气" : "Composite";
          return `<div style="font-family:monospace;font-size:11px;opacity:.7;margin-bottom:4px">${d.month}</div>
            <div style="font-weight:700;margin-bottom:4px">${quadLabel(d.quadrant)}</div>
            <div>${g}${zh ? "：" : ": "}<b>${Number(d.value[0]).toFixed(2)}</b>　${p}${zh ? "：" : ": "}<b>${Number(d.value[1]).toFixed(2)}</b></div>
            <div>${c}${zh ? "：" : ": "}<b>${d.compositeScore}</b></div>`;
        },
      },
      xAxis: {
        type: "value",
        min: -lim,
        max: lim,
        name: compact ? "" : zh ? "增长 Z 分数 →" : "Growth Z →",
        nameLocation: "middle",
        nameGap: compact ? 0 : 28,
        nameTextStyle: { color: P.muted, fontSize: 11 },
        axisLine: { show: true, lineStyle: { color: P.line } },
        axisTick: { show: false },
        axisLabel: { color: P.faint, fontSize: 10, formatter: (v: number) => (v === 0 ? "0" : v.toFixed(1)) },
        splitLine: { show: false },
      },
      yAxis: {
        type: "value",
        min: -lim,
        max: lim,
        name: compact ? "" : zh ? "价格 Z 分数 →" : "Prices Z →",
        nameLocation: "middle",
        nameGap: compact ? 0 : 36,
        nameTextStyle: { color: P.muted, fontSize: 11 },
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: P.faint, fontSize: 10, formatter: (v: number) => (v === 0 ? "0" : v.toFixed(1)) },
        splitLine: { show: false },
      },
      graphic: compact
        ? []
        : [
            { type: "text", right: "8%", top: "9%", silent: true, style: { text: quadLabel("reflation"), fill: quadColor("reflation"), font: '600 12px "Noto Sans SC", sans-serif', opacity: theme === "dark" ? 0.95 : 0.8 } },
            { type: "text", left: "9%", top: "9%", silent: true, style: { text: quadLabel("stagflation"), fill: quadColor("stagflation"), font: '600 12px "Noto Sans SC", sans-serif', opacity: theme === "dark" ? 0.95 : 0.8 } },
            { type: "text", right: "8%", bottom: "14%", silent: true, style: { text: quadLabel("recovery"), fill: quadColor("recovery"), font: '600 12px "Noto Sans SC", sans-serif', opacity: theme === "dark" ? 0.95 : 0.8 } },
            { type: "text", left: "9%", bottom: "14%", silent: true, style: { text: quadLabel("slowdown"), fill: quadColor("slowdown"), font: '600 12px "Noto Sans SC", sans-serif', opacity: theme === "dark" ? 0.95 : 0.8 } },
          ],
      series: [
        {
          name: zh ? "象限底色" : "Quadrant shading",
          type: "scatter",
          data: [],
          silent: true,
          markArea: {
            silent: true,
            data: [
              [{ coord: [0, 0], itemStyle: { color: quadFill.reflation } }, { coord: [lim, lim] }],
              [{ coord: [-lim, 0], itemStyle: { color: quadFill.stagflation } }, { coord: [0, lim] }],
              [{ coord: [0, -lim], itemStyle: { color: quadFill.recovery } }, { coord: [lim, 0] }],
              [{ coord: [-lim, -lim], itemStyle: { color: quadFill.slowdown } }, { coord: [0, 0] }],
            ],
          },
          markLine: {
            silent: true,
            symbol: ["none", "none"],
            label: { show: false },
            lineStyle: { color: P.faint, width: 1, type: "dashed", opacity: 0.65 },
            data: [{ xAxis: 0 }, { yAxis: 0 }],
          },
        },
        {
          name: zh ? "轨迹" : "Trail",
          type: "line",
          data: lineData,
          showSymbol: false,
          silent: true,
          lineStyle: { color: theme === "dark" ? "rgba(211,202,182,0.32)" : "rgba(74,68,58,0.42)", width: 1.2 },
          z: 2,
        },
        {
          name: zh ? "历史月份" : "History",
          type: "scatter",
          data: trailData,
          symbolSize: compact ? 7 : 8,
          itemStyle: {
            color: (p: any) => quadColor(p.data?.quadrant ?? "slowdown"),
            opacity: 0.8,
            borderColor: P.paper,
            borderWidth: 1.2,
          },
          emphasis: { scale: 1.5 },
          z: 3,
        },
        {
          name: zh ? "当前" : "Current",
          type: "scatter",
          data: [
            {
              value: [current.growthZ, current.priceZ],
              month: current.month,
              quadrant: current.quadrant,
              compositeScore: current.compositeScore,
            },
          ],
          symbolSize: compact ? 14 : 17,
          itemStyle: {
            color: quadColor(current.quadrant),
            borderColor: P.paper,
            borderWidth: 3,
            shadowBlur: 12,
            shadowColor: "rgba(0,0,0,0.3)",
          },
          label: compact
            ? { show: false }
            : {
                show: true,
                position: current.priceZ >= 0 ? "bottom" : "top",
                distance: 10,
                formatter: `${zh ? "当前" : "Now"} ${current.month}`,
                color: P.ink,
                fontFamily: "var(--mono)",
                fontSize: 10.5,
                fontWeight: 600,
                backgroundColor: labelBg,
                borderColor: P.line,
                borderWidth: 1,
                padding: [4, 7],
                borderRadius: 2,
              },
          z: 5,
        },
      ],
    };
  }, [history, quadrants, trailMonths, compact, theme, lang, P, zh]);

  return <EChart option={option} height={height} ariaLabel={zh ? "增长—价格周期象限散点图" : "Growth–prices cycle quadrant scatter"} />;
}
