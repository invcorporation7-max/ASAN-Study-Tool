import React from 'react';
import type { ConnectorKind, DiagramStyleMode, PaperTemplate, PenType } from '../types/board';

export const PaperTemplateThumbnail: React.FC<{ template: PaperTemplate; compact?: boolean }> = ({
  template,
  compact = false,
}) => {
  return (
    <svg
      viewBox="0 0 44 32"
      className={`${compact ? 'w-9 h-[26px]' : 'w-11 h-8'} rounded border border-slate-300 bg-white shrink-0 shadow-2xs`}
    >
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
            <line
              key={x}
              x1={x}
              y1={0}
              x2={x}
              y2={32}
              stroke={x % 12 === 0 ? '#93C5FD' : '#E2E8F0'}
              strokeWidth={0.7}
            />
          ))}
          {[6, 12, 18, 24].map((y) => (
            <line
              key={y}
              x1={0}
              y1={y}
              x2={44}
              y2={y}
              stroke={y % 12 === 0 ? '#93C5FD' : '#E2E8F0'}
              strokeWidth={0.7}
            />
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
        <rect
          x={4}
          y={4}
          width={36}
          height={24}
          fill="none"
          stroke="#CBD5E1"
          strokeWidth={0.9}
          strokeDasharray="3 2"
        />
      )}
    </svg>
  );
};

export const PenStylePreviewSvg: React.FC<{
  penType: PenType;
  color: string;
  compact?: boolean;
}> = ({ penType, color, compact = false }) => {
  const c = penType === 'laser' ? '#EF4444' : color || '#1D4ED8';
  const gradId = compact ? 'asan-rb-sm' : 'asan-rb';
  return (
    <svg viewBox="0 0 64 20" className={compact ? 'w-11 h-4 shrink-0' : 'w-16 h-5 shrink-0'}>
      {penType === 'rainbow' ? (
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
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
        stroke={penType === 'rainbow' ? `url(#${gradId})` : c}
        strokeWidth={penType === 'highlighter' ? 8 : penType === 'fountain' ? 3.5 : 2.4}
        strokeOpacity={penType === 'highlighter' ? 0.38 : penType === 'pencil' ? 0.72 : 1}
        strokeDasharray={penType === 'pencil' ? '2 1.2' : undefined}
        strokeLinecap="round"
      />
    </svg>
  );
};

export const GeometryInstrumentThumbnail: React.FC<{
  kind: 'ruler' | 'protractor' | 'set45' | 'set3060' | 'compass';
  active?: boolean;
}> = ({ kind, active }) => {
  const stroke = active ? '#1D4ED8' : '#334155';
  const fill = active ? 'rgba(59,130,246,0.16)' : 'rgba(148,163,184,0.12)';
  return (
    <svg viewBox="0 0 36 24" className="w-9 h-6 shrink-0">
      {kind === 'ruler' && (
        <g>
          <rect x="3" y="6" width="30" height="12" rx="1.5" fill={fill} stroke={stroke} strokeWidth="1.3" />
          {[7, 11, 15, 19, 23, 27, 30].map((x, idx) => (
            <line
              key={x}
              x1={x}
              y1="6"
              x2={x}
              y2={idx % 2 === 0 ? 11.5 : 9.5}
              stroke={stroke}
              strokeWidth="1"
            />
          ))}
        </g>
      )}
      {kind === 'protractor' && (
        <g>
          <path d="M5,19 A13,13 0 0 1 31,19 Z" fill={fill} stroke={stroke} strokeWidth="1.3" />
          <path d="M10,19 A8,8 0 0 1 26,19" fill="none" stroke={stroke} strokeWidth="0.9" strokeDasharray="2 1.5" />
          <line x1="18" y1="6" x2="18" y2="10" stroke={stroke} strokeWidth="1" />
        </g>
      )}
      {kind === 'set45' && (
        <g>
          <polygon points="6,20 30,20 6,4" fill={fill} stroke={stroke} strokeWidth="1.3" strokeLinejoin="round" />
          <polygon points="10,16 19,16 10,9.5" fill="#FFFFFF" stroke={stroke} strokeWidth="0.9" />
        </g>
      )}
      {kind === 'set3060' && (
        <g>
          <polygon points="8,20 31,20 8,3" fill={fill} stroke={stroke} strokeWidth="1.3" strokeLinejoin="round" />
          <polygon points="11.5,17 20,17 11.5,9" fill="#FFFFFF" stroke={stroke} strokeWidth="0.9" />
        </g>
      )}
      {kind === 'compass' && (
        <g fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round">
          <circle cx="18" cy="5.5" r="2.2" fill={fill} />
          <line x1="17" y1="7.5" x2="11" y2="21" />
          <line x1="19" y1="7.5" x2="25" y2="21" />
          <path d="M9,18 A11,4.5 0 0 0 27,18" strokeDasharray="2 1.5" strokeWidth="1" />
        </g>
      )}
    </svg>
  );
};

export const DiagramModeThumbnail: React.FC<{
  mode: DiagramStyleMode;
  stroke: string;
  fill: string;
}> = ({ mode, stroke, fill }) => (
  <svg viewBox="0 0 32 22" className="w-8 h-[22px] shrink-0">
    {mode === 'solid' && (
      <rect x="6" y="4" width="20" height="14" rx="2" fill={fill || '#DBEAFE'} stroke={stroke || '#0F172A'} strokeWidth="1.5" />
    )}
    {mode === 'hollow' && (
      <rect x="6" y="4" width="20" height="14" rx="2" fill="none" stroke={stroke || '#0F172A'} strokeWidth="1.6" />
    )}
    {mode === 'margin' && (
      <g>
        <rect x="6" y="4" width="20" height="14" rx="2" fill="none" stroke={stroke || '#0F172A'} strokeWidth="1.3" strokeDasharray="3 1.5" />
        <rect x="9" y="7" width="14" height="8" rx="1" fill={fill || '#DBEAFE'} opacity="0.55" />
      </g>
    )}
  </svg>
);

export const ConnectorThumbnail: React.FC<{ kind: ConnectorKind }> = ({ kind }) => (
  <svg viewBox="0 0 34 20" className="w-[34px] h-5 shrink-0">
    {kind === 'wire' && (
      <g fill="none" stroke="#1D4ED8" strokeWidth="1.6" strokeLinecap="round">
        <path d="M4,10 H12 V5 H22 V15 H30" />
        <circle cx="4" cy="10" r="2" fill="#1D4ED8" />
        <circle cx="30" cy="15" r="2" fill="#1D4ED8" />
      </g>
    )}
    {kind === 'string' && (
      <g fill="none" stroke="#0F172A" strokeWidth="1.4" strokeLinecap="round">
        <line x1="4" y1="15" x2="30" y2="5" strokeDasharray="3 2" />
        <circle cx="4" cy="15" r="2" fill="#0F172A" />
        <circle cx="30" cy="5" r="2" fill="#0F172A" />
      </g>
    )}
    {kind === 'spring' && (
      <path
        d="M3,10 H8 L10.5,4 L14,16 L17.5,4 L21,16 L24.5,4 L27,10 H31"
        fill="none"
        stroke="#059669"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    )}
    {kind === 'tube' && (
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4,14 H14 V6 H30" stroke="#334155" strokeWidth="4.4" />
        <path d="M4,14 H14 V6 H30" stroke="#E0F2FE" strokeWidth="1.8" />
        <circle cx="4" cy="14" r="1.8" fill="#0D9488" />
        <circle cx="30" cy="6" r="1.8" fill="#0D9488" />
      </g>
    )}
  </svg>
);

export const GraphPresetThumbnail: React.FC<{ is3D?: boolean; kind?: 'curve' | 'scatter' | 'wave' | 'surface' | 'helix' }> = ({
  is3D,
  kind = 'curve',
}) => (
  <svg viewBox="0 0 34 22" className="w-[34px] h-[22px] shrink-0">
    <line x1="4" y1="18" x2="30" y2="18" stroke="#94A3B8" strokeWidth="1" />
    <line x1="6" y1="3" x2="6" y2="20" stroke="#94A3B8" strokeWidth="1" />
    {kind === 'curve' && (
      <>
        <path d="M8,16 Q17,3 28,15" fill="none" stroke="#1D4ED8" strokeWidth="1.5" />
        <line x1="8" y1="14" x2="29" y2="6" stroke="#DC2626" strokeWidth="1.1" />
      </>
    )}
    {kind === 'scatter' && (
      <>
        <line x1="7" y1="16" x2="29" y2="5" stroke="#059669" strokeWidth="1.3" />
        <circle cx="10" cy="14" r="1.4" fill="#1D4ED8" />
        <circle cx="16" cy="11.5" r="1.4" fill="#1D4ED8" />
        <circle cx="22" cy="8.5" r="1.4" fill="#1D4ED8" />
        <circle cx="27" cy="6" r="1.4" fill="#1D4ED8" />
      </>
    )}
    {kind === 'wave' && (
      <path d="M7,11 Q12,3 17,11 T29,11" fill="none" stroke="#7C3AED" strokeWidth="1.5" />
    )}
    {(is3D || kind === 'surface') && kind !== 'helix' && (
      <g fill="rgba(2,132,199,0.22)" stroke="#0284C7" strokeWidth="1.2">
        <path d="M6,14 Q14,4 22,10 T31,8 L27,16 Q19,11 11,17 Z" />
      </g>
    )}
    {kind === 'helix' && (
      <path d="M8,17 C16,17 10,7 19,8 C27,9 21,3 29,4" fill="none" stroke="#059669" strokeWidth="1.5" />
    )}
  </svg>
);

export const TablePresetThumbnail: React.FC<{ headerBg: string }> = ({ headerBg }) => (
  <svg viewBox="0 0 32 22" className="w-8 h-[22px] shrink-0">
    <rect x="3" y="3" width="26" height="16" rx="1.5" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1" />
    <rect x="3" y="3" width="26" height="5" rx="1" fill={headerBg} />
    <line x1="3" y1="12" x2="29" y2="12" stroke="#CBD5E1" strokeWidth="0.9" />
    <line x1="3" y1="15.5" x2="29" y2="15.5" stroke="#CBD5E1" strokeWidth="0.9" />
    <line x1="12" y1="8" x2="12" y2="19" stroke="#CBD5E1" strokeWidth="0.9" />
    <line x1="21" y1="8" x2="21" y2="19" stroke="#CBD5E1" strokeWidth="0.9" />
  </svg>
);
