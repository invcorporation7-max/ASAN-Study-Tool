import React, { useEffect, useState } from 'react';

interface TypewriterGreetingOverlayProps {
  prefix: string;
  username: string;
  onComplete: () => void;
}

export const TypewriterGreetingOverlay: React.FC<TypewriterGreetingOverlayProps> = ({
  prefix,
  username,
  onComplete,
}) => {
  const fullText = `${prefix}${username}`;
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const [typedCount, setTypedCount] = useState<number>(() =>
    prefersReducedMotion ? fullText.length : 0
  );
  const [fadingOut, setFadingOut] = useState(false);
  const completedRef = React.useRef(false);

  const finishOnce = React.useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  }, [onComplete]);

  useEffect(() => {
    let cancelled = false;
    const timers: number[] = [];

    if (prefersReducedMotion) {
      setTypedCount(fullText.length);
      const tHold = window.setTimeout(() => {
        if (!cancelled) setFadingOut(true);
      }, 900);
      const tDone = window.setTimeout(() => {
        if (!cancelled) finishOnce();
      }, 1220);
      timers.push(tHold, tDone);
      return () => {
        cancelled = true;
        timers.forEach((id) => window.clearTimeout(id));
      };
    }

    let current = 0;
    const stepNext = () => {
      if (cancelled) return;
      if (current < fullText.length) {
        current += 1;
        setTypedCount(current);
        const justTypedChar = fullText[current - 1];
        // Natural typewriter rhythm: slight pause after comma before typing the username
        const delay =
          current === prefix.length
            ? 240
            : justTypedChar === ','
              ? 160
              : 58 + Math.round(Math.random() * 24);
        timers.push(window.setTimeout(stepNext, delay));
      } else {
        timers.push(
          window.setTimeout(() => {
            if (!cancelled) setFadingOut(true);
          }, 950)
        );
        timers.push(
          window.setTimeout(() => {
            if (!cancelled) finishOnce();
          }, 1300)
        );
      }
    };

    timers.push(window.setTimeout(stepNext, 260));

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [fullText, prefix.length, prefersReducedMotion, finishOnce]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setFadingOut(true);
        window.setTimeout(finishOnce, 180);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [finishOnce]);

  const visibleText = fullText.slice(0, typedCount);

  return (
    <div
      role="status"
      aria-live="polite"
      onClick={() => {
        setFadingOut(true);
        window.setTimeout(finishOnce, 180);
      }}
      className={`fixed inset-0 z-[100] flex min-h-screen w-full items-center justify-center bg-black px-6 text-white select-none transition-opacity duration-300 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="flex max-w-4xl items-center justify-center text-center">
        <h1 className="font-display text-2xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-white text-balance leading-tight">
          <span>{visibleText}</span>
          {!prefersReducedMotion && (
            <span
              aria-hidden="true"
              className="ml-1 inline-block h-[0.9em] w-[2.5px] translate-y-[0.08em] bg-white animate-pulse"
            />
          )}
        </h1>
      </div>
    </div>
  );
};
