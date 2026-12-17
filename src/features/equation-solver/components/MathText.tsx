import React from 'react';
import { getGreekSymbolDef, splitGreekDisplay } from '../engine/greekSymbols';

export const MathSymbol: React.FC<{ symbol: string; className?: string }> = ({
  symbol,
  className = '',
}) => {
  if (!symbol) return null;
  if (symbol.includes('.')) {
    const [ctx, sym] = symbol.split('.', 2);
    return (
      <span className={`inline-flex items-baseline ${className}`}>
        <span className="text-slate-500 text-[0.82em] mr-0.5">{ctx}.</span>
        <MathSymbol symbol={sym} />
      </span>
    );
  }

  const def = getGreekSymbolDef(symbol);
  const titleText = def ? `${def.symbol} (${def.ascii}) — ${def.shortMeaning}` : undefined;
  const split = splitGreekDisplay(symbol);

  if (split && split.isGreek) {
    return (
      <span title={titleText} className={`inline-flex items-baseline font-mono ${className}`}>
        <span>{split.base}</span>
        {split.sub && (
          <sub className="text-[0.72em] leading-none font-normal opacity-90 ml-[1px]">
            {split.sub}
          </sub>
        )}
      </span>
    );
  }

  const uIdx = symbol.indexOf('_');
  if (uIdx > 0 && uIdx < symbol.length - 1) {
    const base = symbol.slice(0, uIdx);
    const sub = symbol.slice(uIdx + 1);
    const gBase = getGreekSymbolDef(base);
    return (
      <span
        title={gBase ? `${gBase.symbol} (${gBase.ascii}) — ${gBase.shortMeaning}` : undefined}
        className={`inline-flex items-baseline font-mono ${className}`}
      >
        <span>{gBase ? gBase.symbol : base}</span>
        <sub className="text-[0.72em] leading-none font-normal opacity-90 ml-[1px]">{sub}</sub>
      </span>
    );
  }

  return (
    <span title={titleText} className={`font-mono ${className}`}>
      {symbol}
    </span>
  );
};

export const MathExpr: React.FC<{ text: string; className?: string }> = ({
  text,
  className = '',
}) => {
  if (!text) return null;
  const parts = text.split(/([a-zA-Z][a-zA-Z0-9_.]*)/g);
  return (
    <span className={`font-mono ${className}`}>
      {parts.map((part, idx) => {
        if (idx % 2 === 1 && (part.includes('_') || splitGreekDisplay(part))) {
          return <MathSymbol key={`${idx}-${part}`} symbol={part} />;
        }
        return <React.Fragment key={`${idx}-${part}`}>{part}</React.Fragment>;
      })}
    </span>
  );
};
