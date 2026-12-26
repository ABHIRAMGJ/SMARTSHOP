import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useStore } from '../store/useStore';

export function ToastHost() {
  const toasts = useStore((s) => s.toasts);
  const dismissToast = useStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-lg border shadow-md text-sm font-medium ${
            t.tone === 'success'
              ? 'bg-emerald-950 text-white border-emerald-800'
              : t.tone === 'error'
                ? 'bg-rose-950 text-white border-rose-800'
                : 'bg-[#122D2B] text-[#F8F6EF] border-[#C9A45D]/40'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {t.tone === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
            {t.tone === 'error' && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />}
            {t.tone === 'info' && <Info className="w-4 h-4 text-[#C9A45D] shrink-0" />}
            <span className="truncate">{t.text}</span>
          </div>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            className="p-1 text-slate-400 hover:text-white shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
