import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PIPELINE_DIR = path.resolve(HERE, "..");
export const ROOT_DIR = path.resolve(PIPELINE_DIR, "..");
export const CACHE_DIR = path.join(PIPELINE_DIR, ".cache");
export const DATA_DIR = path.join(ROOT_DIR, "data");

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

/** 北京时间（Asia/Shanghai）的 YYYY-MM-DD，用于截断夜间盘等“未来日期”。 */
export function todayShanghai() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function nowIso() {
  return new Date().toISOString();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 带超时与指数退避的 JSON 请求。
 * @param {string} url
 * @param {{method?: string, headers?: Record<string,string>, body?: string, timeoutMs?: number, retries?: number}} [opts]
 */
export async function requestJson(url, opts = {}) {
  const {
    method = "GET",
    headers = {},
    body,
    timeoutMs = 30_000,
    retries = 3,
  } = opts;
  let lastError;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        method,
        headers: {
          "User-Agent": UA,
          Accept: "application/json,text/plain,*/*",
          ...headers,
        },
        body,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      const text = await res.text();
      try {
        return JSON.parse(text);
      } catch {
        throw new Error(`响应不是合法 JSON（前 120 字符）：${text.slice(0, 120)}`);
      }
    } catch (error) {
      lastError = error;
      if (attempt < retries) await sleep(500 * 2 ** (attempt - 1));
    }
  }
  throw new Error(`请求失败 ${url}：${lastError?.message ?? lastError}`);
}

/** 带超时的文本请求（用于人民银行报告页面）。 */
export async function requestText(url, opts = {}) {
  const { headers = {}, timeoutMs = 30_000, retries = 3 } = opts;
  let lastError;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml,*/*", ...headers },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
      return await res.text();
    } catch (error) {
      lastError = error;
      if (attempt < retries) await sleep(500 * 2 ** (attempt - 1));
    }
  }
  throw new Error(`请求失败 ${url}：${lastError?.message ?? lastError}`);
}

/**
 * 原始响应缓存：网络成功时写缓存；网络失败但有旧缓存时降级使用旧缓存并显式标记。
 * @template T
 * @param {string} name
 * @param {() => Promise<T>} loader
 * @returns {Promise<{data: T, fromCache: boolean, cachedAt: string | null, error: string | null}>}
 */
export async function withCache(name, loader) {
  const file = path.join(CACHE_DIR, `${name}.json`);
  let cached = null;
  try {
    cached = JSON.parse(await fs.readFile(file, "utf8"));
  } catch {
    cached = null;
  }
  try {
    const data = await loader();
    await fs.mkdir(CACHE_DIR, { recursive: true });
    const payload = { savedAt: nowIso(), data };
    await fs.writeFile(file, JSON.stringify(payload), "utf8");
    return { data, fromCache: false, cachedAt: null, error: null };
  } catch (error) {
    if (cached) {
      return {
        data: cached.data,
        fromCache: true,
        cachedAt: cached.savedAt ?? null,
        error: String(error?.message ?? error),
      };
    }
    throw error;
  }
}

export function toNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

/** 标准化为 [[YYYY-MM-DD, number], ...]，按日期升序、去除空值。 */
export function normalizeSeries(points) {
  const map = new Map();
  for (const [date, value] of points) {
    const n = toNumber(value);
    if (n === null || !date) continue;
    map.set(String(date).slice(0, 10), n);
  }
  return [...map.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

export function formatBeijingDate(iso) {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}
