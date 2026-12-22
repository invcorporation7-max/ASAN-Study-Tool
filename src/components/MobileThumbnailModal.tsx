import React, { useEffect, useState } from 'react';
import { Maximize2, X } from 'lucide-react';

interface MobileThumbnailModalProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  summaryText?: string;
  className?: string;
  id?: string;
  children: React.ReactNode;
}

/**
 * Desktop (`md+`): renders `children` inline without changing desktop layout.
 * Mobile (`< md`): collapses dense sections into a tappable thumbnail card that
 * opens the full interactive section inside a centered viewport modal.
 */
export const MobileThumbnailModal: React.FC<MobileThumbnailModalProps> = ({
  title,
  subtitle,
  icon,
  summaryText,
  className = '',
  id,
  children,
}) => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <div id={id} className={`hidden md:block scroll-mt-6 ${className}`}>
        {children}
      </div>

      <div className="md:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="w-full min-h-[72px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 text-left flex items-center justify-between gap-3 active:scale-[0.99] transition-transform hover:border-blue-500 dark:hover:border-cyan-400"
        >
          <div className="flex items-start gap-3 min-w-0">
            {icon && (
              <div className="h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center shrink-0 text-blue-600 dark:text-cyan-400">
                {icon}
              </div>
            )}
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                {title}
              </div>
              {subtitle && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                  {subtitle}
                </div>
              )}
              {summaryText && (
                <div className="text-[11px] font-mono text-blue-600 dark:text-cyan-400 tabular-nums truncate">
                  {summaryText}
                </div>
              )}
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-cyan-400 shrink-0 whitespace-nowrap">
            <Maximize2 className="h-3.5 w-3.5" />
            Open
          </span>
        </button>

        {open && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[135] flex items-center justify-center p-3 bg-slate-950/65 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg max-h-[86dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  {icon && (
                    <span className="text-blue-600 dark:text-cyan-400 shrink-0">{icon}</span>
                  )}
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                    {title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={`Close ${title}`}
                  className="min-h-[36px] min-w-[36px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
                {children}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export interface MobileThumbCardProps {
  title: string;
  subtitle?: string;
  metric?: string;
  icon?: React.ReactNode;
  onClick: () => void;
}

export const MobileThumbCard: React.FC<MobileThumbCardProps> = ({
  title,
  subtitle,
  metric,
  icon,
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full min-h-[96px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-left flex flex-col justify-between gap-2 active:scale-[0.98] transition-transform hover:border-blue-500 dark:hover:border-cyan-400"
  >
    <div className="flex items-center justify-between gap-2">
      <span className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-blue-600 dark:text-cyan-400 shrink-0">
        {icon}
      </span>
      <Maximize2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
    </div>
    <div className="min-w-0 space-y-0.5">
      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
        {title}
      </div>
      {metric ? (
        <div className="text-[11px] font-mono text-blue-600 dark:text-cyan-400 tabular-nums truncate">
          {metric}
        </div>
      ) : null}
      {subtitle ? (
        <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
          {subtitle}
        </div>
      ) : null}
    </div>
  </button>
);

export const CenteredMobileModal: React.FC<{
  open: boolean;
  title: string;
  icon?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ open, title, icon, onClose, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      className="fixed inset-0 z-[135] flex items-center justify-center p-3 bg-slate-950/65 backdrop-blur-xs md:hidden"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[86dvh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {icon && <span className="text-blue-600 dark:text-cyan-400 shrink-0">{icon}</span>}
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="min-h-[36px] min-w-[36px] rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3.5">{children}</div>
      </div>
    </div>
  );
};
