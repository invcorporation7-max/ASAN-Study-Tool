import React, { useEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom';

interface Props {
  label: string;
  description?: string;
  shortcut?: string;
  placement?: 'bottom' | 'right' | 'top';
  children: React.ReactElement;
}

export const FeatureTooltip: React.FC<Props> = ({
  label,
  description,
  shortcut,
  placement = 'bottom',
  children,
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const [visible, setVisible] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 });

  const open = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      const el = wrapRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (placement === 'right') {
        setPos({
          left: Math.min(window.innerWidth - 230, rect.right + 10),
          top: Math.max(12, Math.min(window.innerHeight - 60, rect.top + rect.height / 2)),
        });
      } else if (placement === 'top') {
        setPos({
          left: Math.max(10, Math.min(rect.left + rect.width / 2, window.innerWidth - 130)),
          top: Math.max(12, rect.top - 10),
        });
      } else {
        setPos({
          left: Math.max(10, Math.min(rect.left + rect.width / 2, window.innerWidth - 130)),
          top: Math.min(window.innerHeight - 60, rect.bottom + 8),
        });
      }
      setVisible(true);
    }, 160);
  };

  const close = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setVisible(false);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      onMouseEnter={open}
      onMouseLeave={close}
      onPointerDown={close}
      className="inline-flex"
    >
      {children}
      {visible &&
        typeof document !== 'undefined' &&
        ReactDOM.createPortal(
          <div
            style={{
              left: pos.left,
              top: pos.top,
              transform:
                placement === 'right'
                  ? 'translateY(-50%)'
                  : placement === 'top'
                    ? 'translate(-50%, -100%)'
                    : 'translateX(-50%)',
            }}
            className="fixed z-[1200] pointer-events-none max-w-[230px] px-2.5 py-1.5 rounded-lg bg-slate-900/95 text-white shadow-xl border border-slate-700/80 text-[11px] leading-snug"
          >
            <div className="flex items-center justify-between gap-2 font-semibold">
              <span>{label}</span>
              {shortcut && (
                <kbd className="px-1 py-0.5 rounded bg-slate-800 text-slate-200 text-[9px] asan-font-mono">
                  {shortcut}
                </kbd>
              )}
            </div>
            {description && <div className="text-[10px] text-slate-300 mt-0.5">{description}</div>}
          </div>,
          document.body
        )}
    </div>
  );
};
