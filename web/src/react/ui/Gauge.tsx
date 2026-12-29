import { paletteFor } from "../../lib/chartTheme";
import { useLang } from "../../lib/i18n";
import { useTheme } from "../../lib/theme";

interface Props {
  value: number;
  label?: string;
  color?: string;
  size?: "md" | "lg";
}

function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
  const rad = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function arcPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const [x1, y1] = polar(cx, cy, r, startDeg);
  const [x2, y2] = polar(cx, cy, r, endDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

/** 半圆仪表盘：0—100 分，50 为历史均值。随主题切换配色。 */
export default function Gauge({ value, label = "综合景气得分", color, size = "md" }: Props) {
  const theme = useTheme();
  const lang = useLang();
  const P = paletteFor(theme);
  const accent = color ?? P.red;
  const v = Math.max(0, Math.min(100, value));
  const cx = 150;
  const cy = 132;
  const r = 104;
  const start = 180;
  const end = 180 + (v / 100) * 180;
  const [dotX, dotY] = polar(cx, cy, r, end);
  const ticks = Array.from({ length: 21 }, (_, i) => i * 5);

  return (
    <svg
      className="gauge-svg"
      viewBox="0 0 300 164"
      style={{ maxWidth: size === "lg" ? 360 : 310, height: "auto" }}
      role="img"
      aria-label={`${label} ${v.toFixed(1)}`}
    >
      {/* 刻度 */}
      {ticks.map((t) => {
        const deg = 180 + (t / 100) * 180;
        const major = t % 25 === 0;
        const [x1, y1] = polar(cx, cy, r + (major ? 15 : 13), deg);
        const [x2, y2] = polar(cx, cy, r + (major ? 22 : 17), deg);
        return (
          <line
            key={t}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={P.muted}
            strokeWidth={major ? 1.3 : 0.8}
            opacity={major ? 0.7 : 0.35}
          />
        );
      })}
      {/* 背景弧 */}
      <path d={arcPath(cx, cy, r, start, 360)} fill="none" stroke={P.grid} strokeWidth="10" strokeLinecap="round" />
      {/* 内圈细线 */}
      <path d={arcPath(cx, cy, r - 13, start, 360)} fill="none" stroke={P.line} strokeWidth="1" strokeDasharray="1 5" opacity="0.9" />
      {/* 数值弧 */}
      {v > 0.5 && (
        <path
          className="gauge-arc"
          pathLength={100}
          d={arcPath(cx, cy, r, start, Math.max(start + 0.8, end))}
          fill="none"
          stroke={accent}
          strokeWidth="10"
          strokeLinecap="round"
        />
      )}
      {/* 端点 */}
      <circle className="gauge-dot" cx={dotX} cy={dotY} r="6.5" fill={P.paper} stroke={accent} strokeWidth="2.5" />
      {/* 0 / 50 / 100 标注 */}
      <text x="24" y="158" textAnchor="middle" fontFamily="var(--mono)" fontSize="10" fill={P.muted}>0</text>
      <text x="150" y="12" textAnchor="middle" fontFamily="var(--mono)" fontSize="10" fill={P.muted}>50</text>
      <text x="276" y="158" textAnchor="middle" fontFamily="var(--mono)" fontSize="10" fill={P.muted}>100</text>
      {/* 分数 */}
      <text x="150" y="112" textAnchor="middle" fontFamily="var(--mono)" fontSize="46" fontWeight="600" letterSpacing="-2" fill={P.ink}>
        {v.toFixed(1)}
      </text>
      <text x="150" y="133" textAnchor="middle" fontFamily="var(--sans)" fontSize="11" fill={P.muted} letterSpacing="0.5">
        {label}
      </text>
      <text x="150" y="150" textAnchor="middle" fontFamily="var(--mono)" fontSize="9.5" fill={P.faint} letterSpacing="0.5">
        {lang === "zh" ? "50 = 历史均值" : "50 = historical mean"}
      </text>
    </svg>
  );
}
