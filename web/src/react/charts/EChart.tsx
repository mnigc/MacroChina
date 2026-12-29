import { useEffect, useRef } from "react";
import * as echarts from "echarts";

interface Props {
  option: any;
  height?: number | string;
  className?: string;
  ariaLabel?: string;
}

/** ECharts 轻量封装：自动初始化、随容器缩放、卸载时销毁。 */
export default function EChart({ option, height = 320, className, ariaLabel }: Props) {
  const ref = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    const chart = echarts.init(ref.current, undefined, { renderer: "canvas" });
    chartRef.current = chart;
    const ro = new ResizeObserver(() => {
      chart.resize();
    });
    ro.observe(ref.current);
    return () => {
      ro.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!chartRef.current) return;
    // 统一图表动效节奏：首次绘制 620ms，切换/主题更新 360ms；option 可显式覆盖
    chartRef.current.setOption(
      {
        animationDuration: 620,
        animationDurationUpdate: 360,
        animationEasing: "cubicOut",
        animationEasingUpdate: "cubicOut",
        ...option,
      },
      { notMerge: true, lazyUpdate: true },
    );
  }, [option]);

  return (
    <div
      ref={ref}
      className={className ? `mc-chart-fade ${className}` : "mc-chart-fade"}
      role="img"
      aria-label={ariaLabel}
      style={{ width: "100%", height: typeof height === "number" ? `${height}px` : height }}
    />
  );
}
