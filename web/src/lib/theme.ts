import { useSyncExternalStore } from "react";

/**
 * 主题状态：与 MacroEdge / 主站保持一致的三档偏好（auto / light / dark）。
 * - 持久化：localStorage.theme；
 * - DOM 约定：html[data-theme="light|dark"] 与 html[data-theme-pref="auto|light|dark"]；
 * - 防闪烁引导脚本在 Layout.astro <head> 内，首帧前写入上述属性；
 * - 切换时派发 "mc:theme"：ECharts（useTheme）与 <em-stations>（MutationObserver）自动跟随。
 */
export type ThemePref = "auto" | "light" | "dark";
export type Theme = "light" | "dark";

export const THEME_COLORS: Record<Theme, string> = { light: "#f2eee5", dark: "#12100c" };

export function currentPref(): ThemePref {
  if (typeof document === "undefined") return "auto";
  const p = document.documentElement.dataset.themePref;
  return p === "light" || p === "dark" ? p : "auto";
}

export function currentTheme(): Theme {
  if (typeof document === "undefined") return "light";
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function resolve(pref: ThemePref): Theme {
  if (pref !== "auto") return pref;
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

let switchTimer: ReturnType<typeof setTimeout> | undefined;

export function applyTheme(pref: ThemePref): void {
  if (typeof document === "undefined") return;
  const theme = resolve(pref);
  const root = document.documentElement;
  const changed = root.dataset.theme !== theme;
  root.dataset.themePref = pref;
  root.dataset.theme = theme;
  if (changed && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    // 仅在切换瞬间开启颜色过渡，避免常驻全局 transition 影响交互性能
    root.classList.add("mc-theme-switch");
    if (switchTimer) clearTimeout(switchTimer);
    switchTimer = setTimeout(() => root.classList.remove("mc-theme-switch"), 320);
  }
  try {
    localStorage.setItem("theme", pref);
  } catch {
    /* 隐私模式 */
  }
  document.querySelector("meta[name='theme-color']")?.setAttribute("content", THEME_COLORS[theme]);
  window.dispatchEvent(new CustomEvent("mc:theme", { detail: theme }));
}

/** 三档循环：auto → light → dark → auto。 */
export function nextPref(pref: ThemePref): ThemePref {
  return pref === "auto" ? "light" : pref === "light" ? "dark" : "auto";
}

function subscribe(cb: () => void): () => void {
  const onTheme = () => cb();
  const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
  const onSystem = () => {
    if (currentPref() === "auto") {
      const theme = resolve("auto");
      document.documentElement.dataset.theme = theme;
      document.querySelector("meta[name='theme-color']")?.setAttribute("content", THEME_COLORS[theme]);
    }
    cb();
  };
  window.addEventListener("mc:theme", onTheme);
  mq?.addEventListener?.("change", onSystem);
  return () => {
    window.removeEventListener("mc:theme", onTheme);
    mq?.removeEventListener?.("change", onSystem);
  };
}

export function useThemePref(): ThemePref {
  return useSyncExternalStore(subscribe, currentPref, () => "auto");
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, currentTheme, () => "light");
}
