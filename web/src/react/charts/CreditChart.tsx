import { useMemo } from "react";
import EChart from "./EChart";
import { axesFor, lineSeries, paletteFor, tooltipBase } from "../../lib/chartTheme";
import { useLang } from "../../lib/i18n";
import { useTheme } from "../../lib/theme";
import type { Indicator } from "../../lib/types";

interface Props {
  impulse: Indicator;
  scissors: Indicator;
  months?: number;
  height?: number;
}

/** 信用脉冲（社融增量/GDP）与 M1-M2 剪刀差，同为百分点，可同轴比较。 */
export default function CreditChart({ impulse, scissors, months = 42, height = 280 }: Props) {
  const theme = useTheme();
  const lang = useLang();
  const P = paletteFor(theme);
  const zh = lang === "zh";
  const ax = axesFor(theme);

  const option = useMemo(() => {
    const keys = Array.from(new Set([...impulse.history.map(([d]) => d.slice(0, 7)), ...scissors.history.map(([d]) => d.slice(0, 7))]))
      .sort()
      .slice(-months);
    const impMap = new Map(impulse.history.map(([d, v]) => [d.slice(0, 7), v]));
    const sciMap = new Map(scissors.history.map(([d, v]) => [d.slice(0, 7), v]));
    const impData = keys.map((k) => (impMap.has(k) ? impMap.get(k)! : null));
    const sciData = keys.map((k) => (sciMap.has(k) ? sciMap.get(k)! : null));
    const nameImp = zh ? "信用脉冲" : "Credit impulse";
    const nameSci = zh ? "M1-M2 剪刀差" : "M1-M2 spread";

    return {
      animationDuration: 650,
      grid: { left: 42, right: 18, top: 34, bottom: 26 },
      tooltip: {
        ...tooltipBase,
        valueFormatter: (v: any) => (v === null || v === undefined ? "—" : `${Number(v).toFixed(2)} pp`),
      },
      legend: {
        top: 2,
        right: 4,
        itemWidth: 16,
        itemHeight: 3,
        icon: "rect",
        textStyle: { color: P.ink2, fontSize: 11 },
        data: [nameImp, nameSci],
      },
      xAxis: {
        type: "category",
        data: keys,
        boundaryGap: false,
        ...ax.category,
        axisLabel: { ...ax.category.axisLabel, interval: Math.max(0, Math.ceil(keys.length / 6) - 1), formatter: (v: string) => v.slice(2).replace("-", ".") },
      },
      yAxis: { type: "value", ...ax.value, axisLabel: { ...ax.value.axisLabel, formatter: "{value}" } },
      series: [
        lineSeries(nameImp, impData, P.red, {
          connectNulls: false,
          lineStyle: { width: 2.2, color: P.red },
          areaStyle: { color: theme === "dark" ? "rgba(226,106,85,0.10)" : "rgba(181,58,44,0.06)" },
          markLine: {
            silent: true,
            symbol: ["none", "none"],
            label: { show: false },
            lineStyle: { color: P.faint, type: "dashed", width: 1 },
            data: [{ yAxis: 0 }],
          },
        }),
        lineSeries(nameSci, sciData, P.teal, {
          connectNulls: false,
          lineStyle: { width: 2, color: P.teal, type: "solid" },
        }),
      ],
    };
  }, [impulse, scissors, months, theme, lang, P, zh, ax]);

  return <EChart option={option} height={height} ariaLabel={zh ? "信用脉冲与M1-M2剪刀差走势图" : "Credit impulse and M1-M2 spread"} />;
}
