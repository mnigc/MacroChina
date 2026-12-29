import { useSyncExternalStore } from "react";

/**
 * 语言状态：以 html[data-lang] 为唯一事实来源，localStorage.lang 持久化。
 * - 不依赖 React Context，因此每个 React 岛各自挂载也能同步；
 * - 切换时派发 window 事件 "mc:lang"，Astro 静态文案（[data-i18n-zh]）由 Layout 引导脚本同步替换；
 * - <em-stations> 的 lang 属性一并更新，跨站组件随语言切换重绘。
 */
export type Lang = "zh" | "en";

const LANG_KEY = "lang";

export function currentLang(): Lang {
  if (typeof document === "undefined") return "zh";
  return document.documentElement.dataset.lang === "en" ? "en" : "zh";
}

let swapTimer: ReturnType<typeof setTimeout> | undefined;

export function setLang(lang: Lang): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (root.dataset.lang === lang) return;
  root.dataset.lang = lang;
  root.lang = lang === "zh" ? "zh-CN" : "en";
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    root.classList.add("mc-lang-swap");
    if (swapTimer) clearTimeout(swapTimer);
    swapTimer = setTimeout(() => root.classList.remove("mc-lang-swap"), 280);
  }
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    /* 隐私模式下仅在当前会话生效 */
  }
  document.querySelectorAll("em-stations").forEach((el) => el.setAttribute("lang", lang));
  window.dispatchEvent(new CustomEvent("mc:lang", { detail: lang }));
}

function subscribe(cb: () => void): () => void {
  window.addEventListener("mc:lang", cb);
  return () => window.removeEventListener("mc:lang", cb);
}

export function useLang(): Lang {
  return useSyncExternalStore(subscribe, currentLang, () => "zh");
}

/** 二选一助手：pick(lang, "中文", "English")。 */
export function pick<T>(lang: Lang, zh: T, en: T): T {
  return lang === "zh" ? zh : en;
}
