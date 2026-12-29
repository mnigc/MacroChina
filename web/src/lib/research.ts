import type { Research, Signal } from "./types";

export function fmtSigned(value: number | null | undefined, digits = 2, suffix = "%"): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(digits)}${suffix}`;
}

export function fmtPlain(value: number | null | undefined, digits = 2, suffix = ""): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return `${value.toFixed(digits)}${suffix}`;
}

export function toneClass(tone: string | undefined): string {
  switch (tone) {
    case "red":
      return "pill pill-red";
    case "green":
      return "pill pill-green";
    case "gold":
      return "pill pill-gold";
    case "purple":
      return "pill pill-purple";
    case "teal":
      return "pill pill-teal";
    default:
      return "pill pill-neutral";
  }
}

export function directionClass(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "flat";
  return value > 0 ? "up" : value < 0 ? "down" : "flat";
}

export function signalById(research: Research | null, id: string): Signal | undefined {
  return research?.signals.find((s) => s.id === id);
}

/** 信号在“当前状态”下的条件指标（指定资产与持有期）。 */
export function currentStateMetrics(signal: Signal, assetId: string, horizon: number) {
  if (!signal.current) return null;
  const cell = signal.backtests?.[assetId]?.[String(horizon)];
  if (!cell) return null;
  const cond = cell.states?.[signal.current.state] ?? null;
  return { cell, cond, baseline: cell.baseline };
}

export function hitRate(ledger: { resolved: boolean; hit: boolean | null }[]): { n: number; hits: number; rate: number | null } {
  const resolved = ledger.filter((e) => e.resolved);
  const hits = resolved.filter((e) => e.hit === true).length;
  return { n: resolved.length, hits, rate: resolved.length ? (hits / resolved.length) * 100 : null };
}
