import { useId } from "react";

interface Props {
  data: [string, number][];
  color?: string;
  width?: number;
  height?: number;
  strokeWidth?: number;
  fill?: boolean;
  className?: string;
  ariaLabel?: string;
}

/** 轻量 SVG 迷你走势线，用于 KPI 卡片、表格与报告。 */
export default function Sparkline({
  data,
  color = "#B53A2C",
  width = 96,
  height = 32,
  strokeWidth = 1.6,
  fill = true,
  className,
  ariaLabel,
}: Props) {
  const rawId = useId();
  const gid = `spark-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const pts = data.filter(([, v]) => Number.isFinite(v));
  if (pts.length < 2) {
    return <svg className={className} width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" />;
  }
  const values = pts.map(([, v]) => v);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const padX = 2;
  const padY = 3.5;
  const w = width - padX * 2;
  const h = height - padY * 2;
  const coords = pts.map(([, v], i) => {
    const x = padX + (i / (pts.length - 1)) * w;
    const y = padY + (1 - (v - min) / span) * h;
    return [x, y] as const;
  });
  const line = coords.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
  const area = `${line} L${(padX + w).toFixed(2)},${height - 1} L${padX.toFixed(2)},${height - 1} Z`;
  const last = coords[coords.length - 1];

  return (
    <svg
      className={className}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ariaLabel}
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {fill && <path d={area} fill={`url(#${gid})`} />}
      <path className="spark-line" pathLength={100} d={line} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <circle cx={last[0]} cy={last[1]} r={1.8} fill={color} />
    </svg>
  );
}
