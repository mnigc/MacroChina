import test from "node:test";
import assert from "node:assert/strict";
import {
  clamp,
  correlation,
  mean,
  percentileRank,
  rollingZ,
  std,
  weightedAverage,
  zscore,
} from "../lib/stats.mjs";

test("zscore / percentileRank 基础统计", () => {
  const xs = [1, 2, 3, 4, 5];
  assert.equal(mean(xs), 3);
  assert.ok(Math.abs(std(xs) - Math.sqrt(2.5)) < 1e-9);
  assert.ok(Math.abs(zscore(5, xs, 3) - 2 / Math.sqrt(2.5)) < 1e-9);
  assert.equal(percentileRank(3, xs), 60);
  assert.equal(zscore(3, [1, 2], 6), null);
  assert.equal(clamp(7, 0, 5), 5);
});

test("rollingZ 只使用当期及之前的数据（无前视）", () => {
  const series = [1, 2, 3, 4, 5, 100].map((v, i) => [`2020-0${i + 1}-01`, v]);
  const z = rollingZ(series, 4, 3);
  assert.equal(z[1][1], null); // 样本不足
  assert.ok(z[2][1] !== null);
  // 第 3 期（值 3）的 Z 不应受到后面 100 的影响
  const base = rollingZ([1, 2, 3].map((v, i) => [`2020-0${i + 1}-01`, v]), 4, 3);
  assert.ok(Math.abs(z[2][1] - base[2][1]) < 1e-12);
});

test("weightedAverage 自动剔除缺失分项并重新归一化", () => {
  const v = weightedAverage(
    [
      { value: 1, weight: 0.5 },
      { value: null, weight: 0.3 },
      { value: 3, weight: 0.5 },
    ],
    0.5,
  );
  assert.equal(v, 2);
  assert.equal(weightedAverage([{ value: null, weight: 1 }], 0.5), null);
});

test("correlation 对完全正相关返回 1", () => {
  assert.ok(Math.abs(correlation([1, 2, 3, 4], [2, 4, 6, 8]) - 1) < 1e-12);
  assert.equal(correlation([1, 2, 3], [1, 2, 3, 4]), null);
});
