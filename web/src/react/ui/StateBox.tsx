import { useLang } from "../../lib/i18n";

interface Props {
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export default function StateBox({ loading, error, onRetry }: Props) {
  const lang = useLang();
  const zh = lang === "zh";
  if (error) {
    return (
      <div className="state-box error">
        <div className="state-title">{zh ? "数据暂时无法读取" : "Data is temporarily unavailable"}</div>
        <p>{error}</p>
        <p className="muted" style={{ fontSize: 12 }}>
          {zh ? (
            <>
              请确认已运行 <code>npm run sync</code> 生成 <code>data/macro-china.json</code>，然后刷新页面。
            </>
          ) : (
            <>
              Make sure <code>npm run sync</code> has generated <code>data/macro-china.json</code>, then reload the page.
            </>
          )}
        </p>
        {onRetry && (
          <button className="btn btn-sm" onClick={onRetry}>
            {zh ? "重新加载" : "Reload"}
          </button>
        )}
      </div>
    );
  }
  return (
    <div className="state-box" aria-live="polite">
      <div className="spinner" />
      <p>{loading ? (zh ? "正在读取宏观数据快照…" : "Loading the macro snapshot…") : zh ? "暂无数据" : "No data yet"}</p>
    </div>
  );
}
