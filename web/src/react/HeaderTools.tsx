import { applyTheme, nextPref, useThemePref, type ThemePref } from "../lib/theme";
import { setLang, useLang } from "../lib/i18n";

const THEME_LABELS: Record<ThemePref, { zh: string; en: string; short: string }> = {
  auto: { zh: "主题：跟随系统", en: "Theme: follow system", short: "AUTO" },
  light: { zh: "主题：浅色", en: "Theme: light", short: "LIGHT" },
  dark: { zh: "主题：深色", en: "Theme: dark", short: "DARK" },
};

function ThemeIcon({ pref }: { pref: ThemePref }) {
  if (pref === "light") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4.5" />
        <path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" />
      </svg>
    );
  }
  if (pref === "dark") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.6 6.6 0 0 0 9.8 9.8Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" opacity="0.4" />
      <path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** 顶栏右侧工具：三档主题切换 + 中英文切换。状态由 html[data-theme]/[data-lang] 统一驱动。 */
export default function HeaderTools() {
  const pref = useThemePref();
  const lang = useLang();
  const zh = lang === "zh";
  const themeLabel = THEME_LABELS[pref][lang];

  return (
    <div className="header-tools">
      <button
        type="button"
        className="util-btn"
        onClick={() => applyTheme(nextPref(pref))}
        title={`${themeLabel}（${zh ? "点击切换" : "click to change"}）`}
        aria-label={themeLabel}
      >
        <ThemeIcon pref={pref} />
        <span className="util-label">{THEME_LABELS[pref].short}</span>
      </button>
      <button
        type="button"
        className="util-btn"
        onClick={() => setLang(zh ? "en" : "zh")}
        title={zh ? "Switch to English" : "切换到中文"}
        aria-label={zh ? "Switch to English" : "切换到中文"}
        lang={zh ? "en" : "zh-CN"}
      >
        {zh ? "EN" : "中文"}
      </button>
    </div>
  );
}
