import React, { useEffect, useState } from 'react';

interface TypewriterGreetingOverlayProps {
  prefix: string;
  username: string;
  onComplete: () => void;
}

const MIN_POST_TYPE_GLOW_MS = 2000;
const FADE_OUT_MS = 340;

export const TypewriterGreetingOverlay: React.FC<TypewriterGreetingOverlayProps> = ({
  prefix,
  username,
  onComplete,
}) => {
  // Freeze the greeting text at mount so async auth refreshes or profile updates
  // never restart or mutate the typewriter mid-sentence.
  const [{ frozenPrefix, frozenFullText }] = useState(() => {
    const cleanPrefix = prefix || 'Hello, ';
    const cleanUser = (username || 'Student').trim() || 'Student';
    return {
      frozenPrefix: cleanPrefix,
      frozenFullText: `${cleanPrefix}${cleanUser}`,
    };
  });

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const [typedCount, setTypedCount] = useState<number>(() =>
    prefersReducedMotion ? frozenFullText.length : 0
  );
  const [isGlowing, setIsGlowing] = useState<boolean>(() => Boolean(prefersReducedMotion));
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
      setTypedCount(frozenFullText.length);
      setIsGlowing(true);
      const tHold = window.setTimeout(() => {
        if (!cancelled) setFadingOut(true);
      }, MIN_POST_TYPE_GLOW_MS);
      const tDone = window.setTimeout(() => {
        if (!cancelled) finishOnce();
      }, MIN_POST_TYPE_GLOW_MS + FADE_OUT_MS);
      timers.push(tHold, tDone);
      return () => {
        cancelled = true;
        timers.forEach((id) => window.clearTimeout(id));
      };
    }

    let current = 0;
    const stepNext = () => {
      if (cancelled) return;
      if (current < frozenFullText.length) {
        current += 1;
        setTypedCount(current);
        const justTypedChar = frozenFullText[current - 1];
        // Natural typewriter rhythm: slight pause after comma before typing the username
        const delay =
          current === frozenPrefix.length
            ? 220
            : justTypedChar === ','
              ? 150
              : 54 + Math.round(Math.random() * 22);
        timers.push(window.setTimeout(stepNext, delay));
      } else {
        // Greeting is completely typed: trigger luminous glow and wait at least 2 seconds before exiting.
        setIsGlowing(true);
        timers.push(
          window.setTimeout(() => {
            if (!cancelled) setFadingOut(true);
          }, MIN_POST_TYPE_GLOW_MS)
        );
        timers.push(
          window.setTimeout(() => {
            if (!cancelled) finishOnce();
          }, MIN_POST_TYPE_GLOW_MS + FADE_OUT_MS)
        );
      }
    };

    timers.push(window.setTimeout(stepNext, 220));

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [frozenFullText, frozenPrefix.length, prefersReducedMotion, finishOnce]);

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

  const visibleText = frozenFullText.slice(0, typedCount);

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
      <div className="flex max-w-4xl flex-col items-center justify-center text-center gap-3">
        <h1
          className={`font-display text-2xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-white text-balance leading-tight ${
            isGlowing ? 'asan-greeting-glow' : ''
          }`}
        >
          <span>{visibleText}</span>
          {!prefersReducedMotion && (
            <span
              aria-hidden="true"
              className={`ml-1 inline-block h-[0.9em] w-[2.5px] translate-y-[0.08em] bg-white transition-opacity duration-300 ${
                isGlowing ? 'opacity-0' : 'animate-pulse'
              }`}
            />
          )}
        </h1>
      </div>
    </div>
  );
};
