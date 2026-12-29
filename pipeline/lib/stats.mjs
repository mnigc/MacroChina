/** 统计工具：全部为纯函数，便于单元测试。 */

export function clamp(x, lo, hi) {
  return Math.min(hi, Math.max(lo, x));
}

export function round(x, digits = 2) {
  if (x === null || x === undefined || !Number.isFinite(x)) return null;
  const f = 10 ** digits;
  return Math.round(x * f) / f;
}

export function mean(arr) {
  const xs = arr.filter((x) => Number.isFinite(x));
  if (!xs.length) return null;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

export function std(arr) {
  const xs = arr.filter((x) => Number.isFinite(x));
  if (xs.length < 2) return null;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  const v = xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1);
  return Math.sqrt(v);
}

/**
 * 总体/样本标准分（默认样本标准差）。
 * 分母为 0 或样本不足时返回 null。
 */
export function zscore(value, arr, minSamples = 6) {
  const xs = arr.filter((x) => Number.isFinite(x));
  if (!Number.isFinite(value) || xs.length < minSamples) return null;
  const m = mean(xs);
  const s = std(xs);
  if (s === null || s === 0) return null;
  return (value - m) / s;
}

/** 百分位排名：历史样本中 <= value 的占比（0-100）。 */
export function percentileRank(value, arr) {
  const xs = arr.filter((x) => Number.isFinite(x));
  if (!Number.isFinite(value) || !xs.length) return null;
  const below = xs.filter((x) => x <= value).length;
  return (below / xs.length) * 100;
}

/**
 * 对序列每个位置计算滚动 Z 分数（只使用当期及之前数据，无前视）。
 * @param {Array<[string, number]>} series
 * @param {number} window 最大回看期数
 * @param {number} minSamples 最少样本数
 * @returns {Array<[string, number | null]>}
 */
export function rollingZ(series, window = 60, minSamples = 24) {
  const out = [];
  const values = [];
  for (const [date, value] of series) {
    if (!Number.isFinite(value)) {
      out.push([date, null]);
      continue;
    }
    values.push(value);
    const sample = values.slice(-window);
    if (sample.length < minSamples) {
      out.push([date, null]);
      continue;
    }
    const m = mean(sample);
    const s = std(sample);
    out.push([date, s && s > 0 ? (value - m) / s : null]);
  }
  return out;
}

/** 两个等长数值数组的皮尔逊相关系数。 */
export function correlation(xs, ys) {
  const pairs = xs
    .map((x, i) => [x, ys[i]])
    .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
  if (pairs.length < 4) return null;
  const xa = pairs.map((p) => p[0]);
  const ya = pairs.map((p) => p[1]);
  const mx = mean(xa);
  const my = mean(ya);
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < pairs.length; i++) {
    num += (xa[i] - mx) * (ya[i] - my);
    dx += (xa[i] - mx) ** 2;
    dy += (ya[i] - my) ** 2;
  }
  if (dx === 0 || dy === 0) return null;
  return num / Math.sqrt(dx * dy);
}

/** 按权重合成可用分项；缺失分项自动剔除并重新归一化权重。 */
export function weightedAverage(parts, minCoverage = 0.5) {
  let totalW = 0;
  let sum = 0;
  let availW = 0;
  for (const { value, weight } of parts) {
    totalW += weight;
    if (Number.isFinite(value)) {
      sum += value * weight;
      availW += weight;
    }
  }
  if (totalW === 0 || availW / totalW < minCoverage) return null;
  return sum / availW;
}
