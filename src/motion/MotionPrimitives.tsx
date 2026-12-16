import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { MOTION_DURATIONS, MOTION_EASINGS } from './tokens';

interface AnimatedRupeeProps {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  className?: string;
  durationMs?: number;
}

/**
 * Smoothly counts up/down rupee values using cubic-bezier(0.22, 1, 0.36, 1)
 * with tabular-nums so digits never jitter.
 */
export const AnimatedRupee: React.FC<AnimatedRupeeProps> = ({
  value,
  prefix = '₹',
  suffix = '',
  decimals = 0,
  className = '',
  durationMs = MOTION_DURATIONS.hero * 1000,
}) => {
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState<number>(value);
  const fromRef = useRef<number>(value);

  useEffect(() => {
    if (prefersReduced) {
      fromRef.current = value;
      setDisplay(value);
      return;
    }

    const startVal = fromRef.current;
    const delta = value - startVal;
    if (Math.abs(delta) < 0.01) {
      setDisplay(value);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    // Approximate cubic-bezier(0.22, 1, 0.36, 1) ease-out curve
    const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(1 - t, 3.4));

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = easeOutExpo(progress);
      const current = startVal + delta * eased;
      setDisplay(current);

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        fromRef.current = value;
        setDisplay(value);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      fromRef.current = value;
    };
  }, [value, durationMs, prefersReduced]);

  const formatted =
    decimals > 0
      ? display.toLocaleString('en-IN', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        })
      : Math.round(display).toLocaleString('en-IN');

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};

interface AnimatedSplitBarProps {
  goldPct: number;
  trackClass?: string;
  goldClass?: string;
  equityClass?: string;
  heightClass?: string;
}

/**
 * GPU-friendly split bar animating via transform: scaleX() instead of width/left.
 */
export const AnimatedSplitBar: React.FC<AnimatedSplitBarProps> = ({
  goldPct,
  trackClass = 'bg-slate-200',
  goldClass = 'bg-[#F59E0B]',
  equityClass = 'bg-[#00BAF2]',
  heightClass = 'h-2.5',
}) => {
  const safeGold = Math.max(0, Math.min(100, goldPct)) / 100;
  const safeEquity = Math.max(0, 1 - safeGold);

  return (
    <div className={`relative w-full overflow-hidden rounded-full ${trackClass} ${heightClass}`}>
      <motion.div
        className={`absolute inset-y-0 left-0 w-full origin-left ${goldClass}`}
        initial={false}
        animate={{ scaleX: safeGold }}
        transition={{ duration: 0.45, ease: MOTION_EASINGS.entrance }}
      />
      <motion.div
        className={`absolute inset-y-0 right-0 w-full origin-right ${equityClass}`}
        initial={false}
        animate={{ scaleX: safeEquity }}
        transition={{ duration: 0.45, ease: MOTION_EASINGS.entrance }}
      />
    </div>
  );
};

export const SkeletonShimmer: React.FC<{ className?: string }> = ({
  className = 'h-3 w-full rounded-lg',
}) => (
  <div
    className={`relative overflow-hidden bg-slate-200/80 skeleton-shimmer ${className}`}
  />
);

export const AnimatedCheckmark: React.FC<{ className?: string }> = ({
  className = 'h-5 w-5 text-[#10B981]',
}) => {
  const prefersReduced = useReducedMotion();
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <motion.circle
        cx="12"
        cy="12"
        r="10"
        initial={prefersReduced ? false : { pathLength: 0, opacity: 0.3 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.35, ease: MOTION_EASINGS.entrance }}
      />
      <motion.path
        d="M8 12.5l2.5 2.5L16 9.5"
        initial={prefersReduced ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.3, delay: 0.12, ease: MOTION_EASINGS.entrance }}
      />
    </svg>
  );
};

export const StreamingText: React.FC<{
  text: string;
  animateStream?: boolean;
}> = ({ text, animateStream = false }) => {
  const prefersReduced = useReducedMotion();
  const [visibleCount, setVisibleCount] = useState<number>(
    animateStream && !prefersReduced ? 0 : text.length
  );

  useEffect(() => {
    if (!animateStream || prefersReduced) {
      setVisibleCount(text.length);
      return;
    }

    setVisibleCount(0);
    const words = text.split(' ');
    const wordsPerTick = Math.max(2, Math.ceil(words.length / 42));
    let idx = 0;
    const timer = window.setInterval(() => {
      idx += wordsPerTick;
      if (idx >= words.length) {
        setVisibleCount(text.length);
        window.clearInterval(timer);
      } else {
        setVisibleCount(words.slice(0, idx).join(' ').length);
      }
    }, 24);

    return () => window.clearInterval(timer);
  }, [text, animateStream, prefersReduced]);

  return <span className="whitespace-pre-line">{text.slice(0, visibleCount)}</span>;
};
