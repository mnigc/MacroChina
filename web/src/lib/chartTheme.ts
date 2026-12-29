export interface ChartPalette {
  red: string;
  redDeep: string;
  redSoft: string;
  gold: string;
  goldSoft: string;
  teal: string;
  tealSoft: string;
  green: string;
  greenSoft: string;
  purple: string;
  purpleSoft: string;
  blue: string;
  ink: string;
  ink2: string;
  muted: string;
  faint: string;
  line: string;
  grid: string;
  paper: string;
  paper2: string;
}

/** 浅色（纸本）图表色板。 */
const LIGHT: ChartPalette = {
  red: "#B53A2C",
  redDeep: "#8E2A20",
  redSoft: "#E9C7BF",
  gold: "#B07A22",
  goldSoft: "#EAD8B4",
  teal: "#1F5F6B",
  tealSoft: "#BCD5D8",
  green: "#2E6E58",
  greenSoft: "#BFD8CC",
  purple: "#7A4E8E",
  purpleSoft: "#DCCBE4",
  blue: "#3B6E8F",
  ink: "#24211C",
  ink2: "#4A443A",
  muted: "#7A7264",
  faint: "#A39A8A",
  line: "#D8CFBE",
  grid: "#E9E2D5",
  paper: "#FBF9F4",
  paper2: "#F4EFE5",
};

/** 深色（夜墨）图表色板：语义色提亮，底色压暗，保持与页面令牌一致的对比度。 */
const DARK: ChartPalette = {
  red: "#E26A55",
  redDeep: "#F2937F",
  redSoft: "#4A2A22",
  gold: "#D9A84E",
  goldSoft: "#3D3120",
  teal: "#62B7C4",
  tealSoft: "#1E3236",
  green: "#62B592",
  greenSoft: "#1E352C",
  purple: "#B58FCC",
  purpleSoft: "#33283D",
  blue: "#7FA8CC",
  ink: "#F0E9D8",
  ink2: "#D3CAB6",
  muted: "#A19883",
  faint: "#7E7665",
  line: "#342E24",
  grid: "#28231B",
  paper: "#1B1813",
  paper2: "#12100C",
};

export function paletteFor(theme: "light" | "dark"): ChartPalette {
  return theme === "dark" ? DARK : LIGHT;
}

/** 浅色色板（兼容旧引用；新代码请使用 useTheme() + paletteFor）。 */
export const C = LIGHT;

export const tooltipBase = {
  trigger: "axis" as const,
  backgroundColor: "rgba(24,22,18,0.95)",
  borderWidth: 0,
  padding: [10, 12],
  textStyle: { color: "#F8F4EA", fontSize: 12, fontFamily: "inherit" },
  extraCssText: "border-radius:4px;box-shadow:0 8px 24px rgba(0,0,0,.32);",
  axisPointer: {
    type: "line" as const,
    lineStyle: { color: "#8F8676", width: 1, type: "dashed" as const },
  },
};

export const categoryAxis = {
  axisLine: { lineStyle: { color: C.line } },
  axisTick: { show: false },
  axisLabel: { color: C.muted, fontSize: 11, fontFamily: "inherit" },
  splitLine: { show: false },
};

export const valueAxis = {
  axisLine: { show: false },
  axisTick: { show: false },
  axisLabel: { color: C.muted, fontSize: 11, fontFamily: "inherit" },
  splitLine: { lineStyle: { color: C.grid, type: "solid" as const } },
  nameTextStyle: { color: C.faint, fontSize: 11 },
};

/** 主题化的坐标轴基础样式（category / value）。 */
export function axesFor(theme: "light" | "dark") {
  const p = paletteFor(theme);
  return {
    category: {
      axisLine: { lineStyle: { color: p.line } },
      axisTick: { show: false },
      axisLabel: { color: p.muted, fontSize: 11, fontFamily: "inherit" },
      splitLine: { show: false },
    },
    value: {
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: p.muted, fontSize: 11, fontFamily: "inherit" },
      splitLine: { lineStyle: { color: p.grid, type: "solid" as const } },
      nameTextStyle: { color: p.faint, fontSize: 11 },
    },
  };
}

export function lineSeries(
  name: string,
  data: (number | null | [string, number])[],
  color: string,
  extra: Record<string, unknown> = {},
) {
  return {
    name,
    type: "line" as const,
    data,
    showSymbol: false,
    symbol: "circle",
    symbolSize: 6,
    smooth: 0.15,
    lineStyle: { width: 2, color },
    itemStyle: { color },
    emphasis: { focus: "series" as const, itemStyle: { borderColor: "#FBF9F4", borderWidth: 2 } },
    ...extra,
  };
}
