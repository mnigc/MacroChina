import fs from "node:fs";
import path from "node:path";
import type { Dataset, Manifest } from "./types";

/** 依次尝试 web/../data 与 web/data（兼容从仓库根目录或 web 目录启动）。 */
export function resolveDataFile(name: string): string | null {
  const candidates = [
    path.resolve(process.cwd(), "..", "data", name),
    path.resolve(process.cwd(), "data", name),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

export function readDatasetSync(): Dataset | null {
  const file = resolveDataFile("macro-china.json");
  if (!file) return null;
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as Dataset;
  } catch {
    return null;
  }
}

export function readManifestSync(): Manifest | null {
  const file = resolveDataFile("manifest.json");
  if (!file) return null;
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as Manifest;
  } catch {
    return null;
  }
}
