import React, { useEffect, useRef, useState } from 'react';
import { Download, Maximize2, Minimize2, X } from 'lucide-react';

export interface VisualizationFrameProps {
  title: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  toolbar?: React.ReactNode;
  footer?: React.ReactNode;
  exportName?: string;
  allowExpand?: boolean;
  className?: string;
  showBackdropGrid?: boolean;
  children: React.ReactNode;
}

export const VisualizationFrame: React.FC<VisualizationFrameProps> = ({
  title,
  subtitle,
  headerRight,
  toolbar,
  footer,
  exportName = 'visualization',
  allowExpand = true,
  className = '',
  showBackdropGrid = true,
  children,
}) => {
  const [expanded, setExpanded] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [expanded]);

  const handleDownload = () => {
    const safeName =
      exportName.toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-|-$/g, '') ||
      'visualization';
    const stage = stageRef.current;
    if (!stage) return;

    const canvas = stage.querySelector('canvas');
    if (canvas) {
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `${safeName}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }

    const svg = stage.querySelector('svg');
    if (svg) {
      const clone = svg.cloneNode(true) as SVGSVGElement;
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      const xml = new XMLSerializer().serializeToString(clone);
      const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeName}.svg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
  };

  const frameBody = (
    <div
      className={`rounded-xl border border-slate-700/80 bg-[#070B13] overflow-hidden flex flex-col shadow-[0_8px_30px_rgba(0,0,0,0.35)] ${
        expanded ? 'w-full max-w-6xl max-h-[92vh]' : className
      }`}
    >
      <div className="bg-[#0D1320] border-b border-slate-800/90 px-3.5 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold text-slate-100 whitespace-nowrap">{title}</span>
          {subtitle && (
            <>
              <span className="text-slate-600">·</span>
              <span className="text-[11px] text-slate-400 truncate max-w-[420px]">{subtitle}</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {headerRight}
          <div className="inline-flex items-center border border-slate-700/80 bg-[#080C15] rounded-md overflow-hidden">
            <button
              type="button"
              onClick={handleDownload}
              title="Download snapshot"
              className="p-1.5 text-slate-300 hover:text-cyan-300 hover:bg-slate-800/70 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            {allowExpand && (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                title={expanded ? 'Minimize' : 'Expand view'}
                className="p-1.5 text-slate-300 hover:text-cyan-300 hover:bg-slate-800/70 border-l border-slate-700/80 transition-colors"
              >
                {expanded ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {toolbar && (
        <div className="bg-[#0A0F1A] border-b border-slate-800/80 px-3.5 py-2">{toolbar}</div>
      )}

      <div
        ref={stageRef}
        className="bg-[#060A12] relative w-full overflow-hidden flex-1 flex items-center justify-center"
        style={
          showBackdropGrid
            ? {
                backgroundImage:
                  'radial-gradient(circle at 1px 1px, rgba(51,65,85,0.35) 1px, transparent 0)',
                backgroundSize: '20px 20px',
              }
            : undefined
        }
      >
        <span className="pointer-events-none absolute top-2 left-2 w-2.5 h-2.5 border-t border-l border-cyan-500/35" />
        <span className="pointer-events-none absolute top-2 right-2 w-2.5 h-2.5 border-t border-r border-cyan-500/35" />
        <span className="pointer-events-none absolute bottom-2 left-2 w-2.5 h-2.5 border-b border-l border-cyan-500/35" />
        <span className="pointer-events-none absolute bottom-2 right-2 w-2.5 h-2.5 border-b border-r border-cyan-500/35" />
        {children}
      </div>

      {footer && (
        <div className="bg-[#0C121E] border-t border-slate-800/90 px-3.5 py-2 text-xs text-slate-400">
          {footer}
        </div>
      )}
    </div>
  );

  if (!expanded) return frameBody;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => setExpanded(false)}
    >
      <div className="relative w-full max-w-6xl" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={() => setExpanded(false)}
          aria-label="Close expanded visualization"
          className="absolute -top-3 -right-3 z-10 w-8 h-8 rounded-full bg-slate-900 border border-slate-700 text-slate-200 hover:text-cyan-300 flex items-center justify-center shadow-lg"
        >
          <X className="w-4 h-4" />
        </button>
        {frameBody}
      </div>
    </div>
  );
};
