import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  Award,
  CheckCircle2,
  Lock,
  Sparkles,
  TrendingUp,
  Zap,
  ShieldCheck,
} from 'lucide-react';
import { AnimatedRupee } from '../motion/MotionPrimitives';
import {
  MOTION_EASINGS,
  MOTION_SPRING,
  buttonMotionProps,
  fadeUpCardVariants,
  staggerContainerVariants,
} from '../motion/tokens';
import { PortfolioLevel } from '../types';

interface Props {
  trustDays: number;
  calmDepositsCount: number;
  level: PortfolioLevel;
  level2Unlocked: boolean;
  onQuickCalmDeposit: () => void;
  onActivateLevel: (lvl: PortfolioLevel) => void;
}

function projectFiveYearCorpus(
  dailyRupees: number,
  annualRate: number,
  initialPrincipal: number
): number {
  const monthlyContribution = dailyRupees * 30;
  const r = annualRate / 12;
  const months = 60;
  const sipFuture = monthlyContribution * ((Math.pow(1 + r, months) - 1) / r) * (1 + r);
  const lumpFuture = initialPrincipal * Math.pow(1 + r, months);
  return Math.round(sipFuture + lumpFuture);
}

export const Screen4GraduatePortfolio: React.FC<Props> = ({
  trustDays,
  calmDepositsCount,
  level,
  level2Unlocked,
  onQuickCalmDeposit,
  onActivateLevel,
}) => {
  const prefersReduced = useReducedMotion();
  const [dailySpareChange, setDailySpareChange] = useState<number>(35);
  const prevUnlockedRef = useRef<boolean>(level2Unlocked);

  // Special Moment: Confetti burst when Level 2 unlocks (respects prefers-reduced-motion)
  useEffect(() => {
    if (level2Unlocked && !prevUnlockedRef.current && !prefersReduced) {
      void confetti({
        particleCount: 55,
        spread: 65,
        origin: { y: 0.65 },
        colors: ['#0F172A', '#10B981', '#10B981', '#F59E0B'],
      });
    }
    prevUnlockedRef.current = level2Unlocked;
  }, [level2Unlocked, prefersReduced]);

  const clampedDeposits = Math.min(3, calmDepositsCount);
  const trustRatio = Math.min(1, trustDays / 90);

  const savingsCorpus = projectFiveYearCorpus(dailySpareChange, 0.03, 4850);
  const fdCorpus = projectFiveYearCorpus(dailySpareChange, 0.065, 4850);
  const level1Corpus = projectFiveYearCorpus(dailySpareChange, 0.092, 4850);
  const level2Corpus = projectFiveYearCorpus(dailySpareChange, 0.108, 4850);

  const extraOverFd = level2Corpus - fdCorpus;
  const extraOverSavings = level2Corpus - savingsCorpus;

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-3.5 pb-14"
    >
      {/* 90-Day Trust Meter Header */}
      <motion.div
        variants={fadeUpCardVariants}
        className="rounded-2xl bg-gradient-to-br from-[#0F172A] via-[#003b99] to-[#0055cc] p-4 text-white shadow-md"
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-200">
              AI Behavioral Graduation
            </p>
            <h3 className="text-base font-extrabold mt-0.5">90-Day Trust Meter</h3>
          </div>
          <div className="rounded-2xl bg-white/15 px-3 py-1.5 text-right border border-white/15 tabular-nums">
            <span className="text-lg font-extrabold text-[#10B981]">{trustDays}</span>
            <span className="text-xs text-blue-100"> / 90 days</span>
          </div>
        </div>

        {/* GPU ScaleX Progress Bar */}
        <div className="mt-3">
          <div className="h-3 w-full rounded-full bg-white/15 overflow-hidden p-0.5">
            <motion.div
              initial={prefersReduced ? false : { scaleX: 0 }}
              animate={{ scaleX: trustRatio }}
              transition={{ duration: 0.65, ease: MOTION_EASINGS.entrance }}
              style={{ transformOrigin: 'left' }}
              className="h-full w-full rounded-full bg-gradient-to-r from-[#10B981] to-emerald-400"
            />
          </div>
          <div className="flex justify-between text-[10px] text-emerald-100 mt-1.5">
            <span>Level 1: Gentle Shield (80:20)</span>
            <span className="font-bold text-emerald-300">
              {level2Unlocked
                ? 'Level 2 Unlocked!'
                : `${3 - clampedDeposits} calm deposits to unlock`}
            </span>
          </div>
        </div>
      </motion.div>

      {/* 3 Calm Deposits Milestone Card */}
      <motion.div
        variants={fadeUpCardVariants}
        className="rounded-2xl bg-white p-3.5 shadow-sm border border-slate-200/80 space-y-2.5"
      >
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
            <Award className="h-4 w-4 text-[#10B981]" />
            Calm Investor Streak ({clampedDeposits}/3 Deposits)
          </h4>
          {!level2Unlocked && (
            <motion.button
              {...buttonMotionProps}
              type="button"
              onClick={onQuickCalmDeposit}
              className="rounded-lg bg-[#10B981] hover:bg-[#059669] px-2.5 py-1 text-[10px] font-extrabold text-[#06231B] flex items-center gap-1 cursor-pointer"
            >
              <Zap className="h-3 w-3" /> Quick Deposit ₹25
            </motion.button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((step) => {
            const done = clampedDeposits >= step;
            return (
              <motion.div
                key={step}
                animate={{ scale: done ? [1, 1.04, 1] : 1 }}
                transition={{ duration: 0.35 }}
                className={`rounded-xl p-2 text-center border transition-colors ${
                  done
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-slate-50 border-slate-200 text-slate-400'
                }`}
              >
                <div className="flex justify-center mb-1">
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Lock className="h-4 w-4 text-slate-400" />
                  )}
                </div>
                <p className="text-[10px] font-bold">Deposit {step}</p>
                <p className="text-[9px]">{done ? 'No Panic' : 'Pending'}</p>
              </motion.div>
            );
          })}
        </div>

        {/* Level 2 Unlock Banner with Badge Flip-In */}
        <motion.div
          animate={
            level2Unlocked && !prefersReduced
              ? { rotateX: [12, 0], scale: [0.97, 1.02, 1] }
              : {}
          }
          transition={MOTION_SPRING}
          className={`rounded-xl p-3 border transition-colors ${
            level2Unlocked
              ? 'bg-gradient-to-r from-emerald-50 to-cyan-50 border-emerald-300'
              : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1">
                <motion.span
                  animate={
                    level2Unlocked && !prefersReduced
                      ? { rotateY: [0, 360] }
                      : {}
                  }
                  transition={{ duration: 0.65, ease: MOTION_EASINGS.entrance }}
                  className="inline-flex"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#10B981]" />
                </motion.span>
                Level 2: Balanced Builder (65:35)
              </p>
              <p className="text-[10px] text-slate-600 mt-0.5">
                {level2Unlocked
                  ? 'Unlocked! Ready to shift from 80% Gold / 20% Equity → 65% Gold / 35% Equity.'
                  : 'Complete 3 UPI round-up deposits without panic-withdrawing to graduate.'}
              </p>
            </div>
            {level2Unlocked ? (
              <motion.button
                {...buttonMotionProps}
                type="button"
                onClick={() => onActivateLevel(level === 2 ? 1 : 2)}
                className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[10px] font-extrabold cursor-pointer ${
                  level === 2
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#0F172A] text-white hover:bg-[#06231B]'
                }`}
              >
                {level === 2 ? 'Active ✓' : 'Activate 65:35'}
              </motion.button>
            ) : (
              <span className="shrink-0 rounded-lg bg-slate-200 px-2 py-1 text-[10px] font-bold text-slate-500">
                Locked
              </span>
            )}
          </div>
        </motion.div>
      </motion.div>

      {/* 5-Year Wealth Comparison Calculator */}
      <motion.div
        variants={fadeUpCardVariants}
        className="rounded-2xl bg-white p-3.5 shadow-sm border border-slate-200/80 space-y-3"
      >
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
            <TrendingUp className="h-4 w-4 text-emerald-600" />
            5-Year Wealth vs Bank FD (6.5%)
          </h4>
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800 tabular-nums">
            <AnimatedRupee value={extraOverFd} prefix="+₹" durationMs={550} /> Extra
          </span>
        </div>

        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-slate-500 font-medium">Your daily UPI round-up pace</span>
            <span className="font-extrabold text-[#0F172A] tabular-nums">
              ₹{dailySpareChange}/day
            </span>
          </div>
          <input
            type="range"
            min={15}
            max={100}
            step={5}
            value={dailySpareChange}
            onChange={(e) => setDailySpareChange(Number(e.target.value))}
            className="w-full accent-[#10B981] cursor-pointer"
          />
        </div>

        {/* Comparison Bars growing smoothly via scaleX */}
        <div className="space-y-2 text-[11px]">
          {[
            {
              label: 'Bank Savings Account (3.0%)',
              value: savingsCorpus,
              barClass: 'bg-slate-300',
            },
            {
              label: 'Standard Bank FD (6.5%)',
              value: fdCorpus,
              barClass: 'bg-amber-400',
            },
            {
              label: 'Neev Level 1 (80:20 Shield)',
              value: level1Corpus,
              barClass: 'bg-[#10B981]',
            },
            {
              label: 'Neev Level 2 (65:35 Builder)',
              value: level2Corpus,
              barClass: 'bg-emerald-500',
              highlight: true,
            },
          ].map((row) => {
            const widthRatio = row.value / level2Corpus;
            return (
              <div key={row.label} className="space-y-1">
                <div className="flex justify-between">
                  <span
                    className={
                      row.highlight
                        ? 'font-extrabold text-[#0F172A]'
                        : 'font-medium text-slate-600'
                    }
                  >
                    {row.label}
                  </span>
                  <span
                    className={
                      row.highlight
                        ? 'font-extrabold text-emerald-700'
                        : 'font-bold text-slate-800'
                    }
                  >
                    <AnimatedRupee value={row.value} durationMs={480} />
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <motion.div
                    initial={prefersReduced ? false : { scaleX: 0 }}
                    animate={{ scaleX: widthRatio }}
                    transition={{ duration: 0.5, ease: MOTION_EASINGS.entrance }}
                    style={{ transformOrigin: 'left' }}
                    className={`h-full w-full rounded-full ${row.barClass}`}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="rounded-xl bg-[#0F172A]/5 border border-[#0F172A]/15 p-2.5 flex items-start gap-2">
          <ShieldCheck className="h-4 w-4 text-[#0F172A] shrink-0 mt-0.5" />
          <p className="text-[11px] text-[#0F172A] leading-snug tabular-nums">
            Graduating to <span className="font-bold">Level 2 (65:35)</span> earns{' '}
            <span className="font-extrabold text-emerald-700">
              ₹{extraOverFd.toLocaleString('en-IN')} more than a 6.5% Bank FD
            </span>{' '}
            and{' '}
            <span className="font-bold">
              ₹{extraOverSavings.toLocaleString('en-IN')} more than a 3% savings account
            </span>{' '}
            in 5 years — purely from spare change!
          </p>
        </div>
      </motion.div>
    </motion.div>
  );
};
