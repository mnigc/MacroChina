import { useEffect, useState } from "react";
import type { AssetsFile, Dataset, Research } from "./types";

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

export interface DatasetState<T = Dataset> {
  data: T | null;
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


function createLoader<T>(url: string): { load: () => Promise<T>; use: () => DatasetState<T> } {
  let promise: Promise<T> | null = null;
  const load = () => {
    if (!promise) {
      promise = fetch(url, { cache: "no-store" }).then((res) => {
        if (!res.ok) throw new Error(`数据加载失败：HTTP ${res.status}`);
        return res.json() as Promise<T>;
      });
    }
    return promise;
  };
  const use = (): DatasetState<T> => {
    const [state, setState] = useState<DatasetState<T>>({ data: null, error: null, loading: true });
    useEffect(() => {
      let alive = true;
      load()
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
  };
  return { load, use };
}

const researchLoader = createLoader<Research>("/data/research.json");
const assetsLoader = createLoader<AssetsFile>("/data/assets.json");

export const loadResearch = researchLoader.load;
export const useResearch = researchLoader.use;
export const loadAssets = assetsLoader.load;
export const useAssets = assetsLoader.use;
