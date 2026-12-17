import React from 'react';
import type { PaperTemplate, PenType } from '../types/board';

export const PaperTemplateThumbnail: React.FC<{ template: PaperTemplate }> = ({ template }) => {
  return (
    <svg viewBox="0 0 44 32" className="w-11 h-8 rounded border border-slate-300 bg-white shrink-0">
      {template === 'ruled' && (
        <>
          <line x1={8} y1={0} x2={8} y2={32} stroke="#FCA5A5" strokeWidth={1} />
          {[7, 13, 19, 25].map((y) => (
            <line key={y} x1={0} y1={y} x2={44} y2={y} stroke="#CBD5E1" strokeWidth={0.9} />
          ))}
        </>
      )}
      {template === 'wide-ruled' && (
        <>
          <line x1={8} y1={0} x2={8} y2={32} stroke="#F87171" strokeWidth={1.1} />
          {[9, 18, 27].map((y) => (
            <line key={y} x1={0} y1={y} x2={44} y2={y} stroke="#CBD5E1" strokeWidth={1.1} />
          ))}
        </>
      )}
      {template === 'graph' && (
        <>
          {[6, 12, 18, 24, 30, 36].map((x) => (
            <line key={x} x1={x} y1={0} x2={x} y2={32} stroke={x % 12 === 0 ? '#93C5FD' : '#E2E8F0'} strokeWidth={0.7} />
          ))}
          {[6, 12, 18, 24].map((y) => (
            <line key={y} x1={0} y1={y} x2={44} y2={y} stroke={y % 12 === 0 ? '#93C5FD' : '#E2E8F0'} strokeWidth={0.7} />
          ))}
        </>
      )}
      {template === 'isometric' && (
        <>
          {[6, 14, 22, 30, 38].map((x) =>
            [6, 14, 22, 28].map((y, idx) => (
              <circle
                key={`${x}-${y}`}
                cx={x + (idx % 2 === 1 ? 4 : 0)}
                cy={y}
                r={1}
                fill="#64748B"
              />
            ))
          )}
        </>
      )}
      {template === 'rectangular-dots' && (
        <>
          {[7, 15, 23, 31, 39].map((x) =>
            [6, 13, 20, 27].map((y) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r={1} fill="#64748B" />
            ))
          )}
        </>
      )}
      {template === 'blank' && (
        <rect x={4} y={4} width={36} height={24} fill="none" stroke="#CBD5E1" strokeWidth={0.9} strokeDasharray="3 2" />
      )}
    </svg>
  );
};

export const PenStylePreviewSvg: React.FC<{ penType: PenType; color: string }> = ({
  penType,
  color,
}) => {
  const c = penType === 'laser' ? '#EF4444' : color || '#1D4ED8';
  return (
    <svg viewBox="0 0 64 20" className="w-16 h-5 shrink-0">
      {penType === 'rainbow' ? (
        <defs>
          <linearGradient id="asan-rb" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#EF4444" />
            <stop offset="25%" stopColor="#F59E0B" />
            <stop offset="50%" stopColor="#10B981" />
            <stop offset="75%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#8B5CF6" />
          </linearGradient>
        </defs>
      ) : null}
      <path
        d="M 4 14 Q 18 4, 32 10 T 60 7"
        fill="none"
        stroke={penType === 'rainbow' ? 'url(#asan-rb)' : c}
        strokeWidth={penType === 'highlighter' ? 8 : penType === 'fountain' ? 3.5 : 2.4}
        strokeOpacity={penType === 'highlighter' ? 0.35 : penType === 'pencil' ? 0.72 : 1}
        strokeDasharray={penType === 'pencil' ? '2 1' : undefined}
        strokeLinecap="round"
      />
    </svg>
  );
};
