import React from 'react';
import type { ImageElement } from '../types/board';

export const ImageElementView: React.FC<{ element: ImageElement }> = ({ element }) => {
  const bStyle = element.borderStyle || 'none';
  const bWidth = bStyle === 'none' ? 0 : element.borderWidth || 1.5;
  const pad = element.imagePadding || 0;
  const capPos = element.captionPosition || 'off';
  const capH = capPos === 'off' ? 0 : element.captionHeight ?? 42;
  const crop = element.crop;

  const captionBlock =
    capPos !== 'off' ? (
      <div
        style={{
          height: capH,
          backgroundColor: element.captionBgColor || '#F8FAFC',
          color: element.captionTextColor || '#0F172A',
          fontSize: element.captionFontSize || 13,
          textAlign: element.captionAlign || 'center',
        }}
        className="w-full shrink-0 px-2.5 flex items-center justify-center border-t border-slate-200 overflow-hidden"
      >
        <span className="w-full truncate">
          {element.captionText || ''}
        </span>
      </div>
    ) : null;

  return (
    <div
      style={{
        borderStyle: bStyle,
        borderColor: element.borderColor || '#94A3B8',
        borderWidth: bWidth,
        borderRadius: element.borderRadius || 0,
        padding: pad,
        backgroundColor: pad > 0 ? '#FFFFFF' : 'transparent',
      }}
      className="w-full h-full overflow-hidden flex flex-col box-border"
    >
      {capPos === 'above' && captionBlock}
      <div className="relative flex-1 min-h-0 w-full overflow-hidden">
        {crop && (crop.x > 0 || crop.y > 0 || crop.width < 1 || crop.height < 1) ? (
          <img
            src={element.src}
            alt={element.name || 'Board Image'}
            draggable={false}
            style={{
              width: `${100 / Math.max(0.05, crop.width)}%`,
              height: `${100 / Math.max(0.05, crop.height)}%`,
              maxWidth: 'none',
              transform: `translate(-${crop.x * 100}%, -${crop.y * 100}%)`,
              objectFit: 'fill',
            }}
            className="block select-none pointer-events-none"
          />
        ) : (
          <img
            src={element.src}
            alt={element.name || 'Board Image'}
            draggable={false}
            className="w-full h-full object-fill block select-none pointer-events-none"
          />
        )}
      </div>
      {capPos === 'below' && captionBlock}
    </div>
  );
};
