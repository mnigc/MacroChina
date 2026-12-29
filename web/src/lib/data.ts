import { useEffect, useState } from "react";
import type { Dataset } from "./types";

let datasetPromise: Promise<Dataset> | null = null;

/** 同一页面内多个 island 共享一次数据请求（模块级缓存）。 */
export function loadDataset(): Promise<Dataset> {
  if (!datasetPromise) {
    datasetPromise = fetch("/data/macro-china.json", { cache: "no-store" }).then((res) => {
      if (!res.ok) throw new Error(`数据加载失败：HTTP ${res.status}`);
      return res.json() as Promise<Dataset>;
    });
  }
  return datasetPromise;
}

export interface DatasetState {
  data: Dataset | null;
  error: string | null;
  loading: boolean;
}

export function useDataset(): DatasetState {
  const [state, setState] = useState<DatasetState>({ data: null, error: null, loading: true });
  useEffect(() => {
    let alive = true;
    loadDataset()
      .then((data) => {
        if (alive) setState({ data, error: null, loading: false });
      })
      .catch((error: unknown) => {
        if (alive) {
          setState({
            data: null,
            error: error instanceof Error ? error.message : "数据加载失败",
            loading: false,
          });
        }
      });
    return () => {
      alive = false;
    };
  }, []);
  return state;
}
