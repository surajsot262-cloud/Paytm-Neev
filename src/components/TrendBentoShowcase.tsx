import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowUpRight,
  ShieldCheck,
  Sparkles,
  Wifi,
  Zap,
  MessageCircleHeart,
} from 'lucide-react';
import { UPI_PRESETS } from '../data/presets';
import { AnimatedRupee, AnimatedSplitBar } from '../motion/MotionPrimitives';
import {
  MOTION_EASINGS,
  MOTION_SPRING,
  buttonMotionProps,
  fadeUpCardVariants,
  staggerContainerVariants,
} from '../motion/tokens';
import {
  MarketRegime,
  NeevAIDecision,
  PortfolioLevel,
  SweepTransaction,
  UpiMerchantPreset,
} from '../types';

interface Props {
  totalBalance: number;
  principal: number;
  profit: number;
  monthlyGain: number;
  goldValue: number;
  equityValue: number;
  goldPct: number;
  equityPct: number;
  marketRegime: MarketRegime;
  todayNetChange: number;
  level: PortfolioLevel;
  decision: NeevAIDecision;
  recentSweeps: SweepTransaction[];
  onQuickPayPreset: (preset: UpiMerchantPreset) => void;
  onOpenSahayak: () => void;
  onJumpToScreen: (tab: 'upi' | 'dashboard' | 'copilot' | 'graduate') => void;
  onOpenHistory: () => void;
}

export const TrendBentoShowcase: React.FC<Props> = ({
  totalBalance,
  principal,
  profit,
  monthlyGain,
  goldValue,
  equityValue,
  goldPct,
  equityPct,
  marketRegime,
  todayNetChange,
  level,
  decision,
  recentSweeps,
  onQuickPayPreset,
  onOpenSahayak,
  onJumpToScreen,
  onOpenHistory,
}) => {
  const prefersReduced = useReducedMotion();
  const [selectedMerchantId, setSelectedMerchantId] = useState<string | null>(null);
  const isCrash = marketRegime === 'crash';

  return (
    <motion.section
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      className="mx-auto max-w-[1440px] mb-5 grid grid-cols-1 md:grid-cols-12 gap-4"
    >
      {/* 1. Virtual KoshWealth Smart Card */}
      <motion.div
        variants={fadeUpCardVariants}
        className="md:col-span-5 rounded-[24px] bg-gradient-to-br from-[#06231B] via-[#0F172A] to-[#0077c8] p-5 text-white shadow-[0_20px_50px_-15px_rgba(0,41,112,0.45)] relative overflow-hidden flex flex-col justify-between min-h-[218px]"
      >
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#10B981]/30 blur-2xl pointer-events-none" />
        <div className="absolute -left-10 -bottom-12 h-36 w-36 rounded-full bg-emerald-400/15 blur-2xl pointer-events-none" />

        <div className="flex items-start justify-between relative z-10">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-lg bg-white/15 backdrop-blur-md px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase text-emerald-200 border border-white/15">
                KoshWealth Smart Vault
              </span>
              <span className="rounded-full bg-emerald-400/20 border border-emerald-300/35 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                Level {level}
              </span>
            </div>
            <p className="text-[11px] text-blue-100/75 mt-2">Total Cushioned Wealth</p>
            <div className="flex items-baseline gap-2.5 mt-0.5">
              <h2 className="text-3xl font-extrabold tracking-tight tabular-nums">
                <AnimatedRupee value={totalBalance} />
              </h2>
              <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-400/20 px-2 py-0.5 text-[11px] font-extrabold text-emerald-300 tabular-nums">
                <ArrowUpRight className="h-3 w-3" />
                {isCrash ? (
                  <>
                    <AnimatedRupee value={todayNetChange} prefix="+₹" durationMs={550} /> today
                  </>
                ) : (
                  <AnimatedRupee value={monthlyGain} prefix="+₹" durationMs={650} />
                )}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1">
            <Wifi className="h-5 w-5 text-emerald-200 rotate-90" />
            <span className="text-[10px] font-mono text-emerald-100/70">UPI AUTO</span>
          </div>
        </div>

        {/* GPU ScaleX Split Bar & Card Footer */}
        <div className="relative z-10 space-y-2.5 mt-4">
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-semibold text-emerald-100 tabular-nums">
              <span>
                🪙 Gold/Liquid: <AnimatedRupee value={goldValue} /> ({goldPct}%)
              </span>
              <span>
                📈 Nifty 50: <AnimatedRupee value={equityValue} /> ({equityPct}%)
              </span>
            </div>
            <AnimatedSplitBar goldPct={goldPct} trackClass="bg-white/15" heightClass="h-2" />
          </div>

          <div className="flex items-center justify-between pt-1 border-t border-white/15 text-[11px]">
            <span className="font-mono text-emerald-100/85">neev.suraj@paytm</span>
            <span className="text-emerald-300 font-bold tabular-nums">
              Principal <AnimatedRupee value={principal} /> • Profit{' '}
              <AnimatedRupee value={profit} />
            </span>
          </div>
        </div>
      </motion.div>

      {/* 2. Quick-Pay UPI Round-Up Bento Card */}
      <motion.div
        variants={fadeUpCardVariants}
        className="md:col-span-4 rounded-[24px] bg-white/95 backdrop-blur-md p-5 border border-slate-200/80 shadow-[0_12px_36px_-12px_rgba(11,25,56,0.08)] flex flex-col justify-between"
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              One-Tap UPI Round-Up
            </p>
            <h3 className="text-sm font-extrabold text-[#0F172A]">
              Quick Send &amp; Auto-Sweep
            </h3>
          </div>
          <motion.button
            {...buttonMotionProps}
            type="button"
            onClick={onOpenHistory}
            className="rounded-full bg-[#F6F5F0] hover:bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-[#0F172A] border border-slate-200 cursor-pointer"
          >
            History ({recentSweeps.length}) →
          </motion.button>
        </div>

        {/* Circular Merchant Quick-Pay Row (ring pulse + scale 1.03) */}
        <div className="grid grid-cols-4 gap-2 my-3">
          {UPI_PRESETS.map((preset) => {
            const isSelected = selectedMerchantId === preset.id;
            return (
              <motion.button
                key={preset.id}
                type="button"
                animate={{ scale: isSelected ? 1.03 : 1 }}
                whileHover={prefersReduced ? undefined : { y: -2 }}
                whileTap={{ scale: 0.97 }}
                transition={MOTION_SPRING}
                onClick={() => {
                  setSelectedMerchantId(preset.id);
                  onQuickPayPreset(preset);
                  window.setTimeout(() => setSelectedMerchantId(null), 550);
                }}
                className={`relative group flex flex-col items-center text-center p-2 rounded-2xl border cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-emerald-50 border-[#10B981]'
                    : 'bg-[#F6F5F0] hover:bg-emerald-50 border-transparent hover:border-[#10B981]/50'
                }`}
              >
                {isSelected && !prefersReduced && (
                  <motion.span
                    initial={{ opacity: 0.85, scale: 0.95 }}
                    animate={{ opacity: 0, scale: 1.22 }}
                    transition={{ duration: 0.48, ease: MOTION_EASINGS.entrance }}
                    className="pointer-events-none absolute inset-0 rounded-2xl ring-2 ring-[#10B981]"
                  />
                )}
                <span className="h-10 w-10 rounded-full bg-white shadow-xs border border-slate-200/70 flex items-center justify-center text-lg">
                  {preset.emoji}
                </span>
                <span className="text-[10px] font-bold text-slate-800 mt-1.5 truncate w-full">
                  {preset.merchant.split(',')[0].split(' ')[0]}
                </span>
                <span className="text-[10px] font-extrabold text-[#10B981] tabular-nums">
                  +₹{preset.roundUpAmount}
                </span>
              </motion.button>
            );
          })}
        </div>

        {/* Latest Sweep Mini Strip */}
        <div className="rounded-2xl bg-[#F6F5F0] px-3 py-2 flex items-center justify-between text-[11px] border border-slate-200/60">
          <span className="flex items-center gap-1.5 text-slate-600 truncate">
            <Zap className="h-3.5 w-3.5 text-[#10B981] shrink-0" />
            <span className="truncate">
              Latest: <strong className="text-slate-900">{recentSweeps[0]?.merchant}</strong>
            </span>
          </span>
          <span className="font-extrabold text-[#10B981] tabular-nums shrink-0 ml-2">
            +₹{recentSweeps[0]?.sweptAmount ?? 17}
          </span>
        </div>
      </motion.div>

      {/* 3. AI Behavioral Pulse & Neev Sahayak Bento Card */}
      <motion.div
        variants={fadeUpCardVariants}
        className="md:col-span-3 rounded-[24px] bg-white/95 backdrop-blur-md p-5 border border-slate-200/80 shadow-[0_12px_36px_-12px_rgba(11,25,56,0.08)] flex flex-col justify-between"
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              AI Behavioral Shield
            </p>
            <h3 className="text-sm font-extrabold text-[#0F172A]">
              {isCrash ? 'Shock Absorbed' : 'Calm & Protected'}
            </h3>
          </div>
          <span
            className={`h-8 w-8 rounded-xl flex items-center justify-center ${
              isCrash ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-[#10B981]'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
          </span>
        </div>

        <div className="my-2 space-y-2 tabular-nums">
          <div className="flex items-baseline justify-between">
            <span className="text-xs text-slate-500 font-medium">Anxiety Score</span>
            <span
              className={`text-xl font-extrabold ${
                decision.anxiety_score >= 65
                  ? 'text-rose-600'
                  : decision.anxiety_score >= 40
                  ? 'text-amber-600'
                  : 'text-[#10B981]'
              }`}
            >
              {decision.anxiety_score}/100
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
            <motion.div
              initial={false}
              animate={{ scaleX: decision.anxiety_score / 100 }}
              transition={{ duration: 0.45, ease: MOTION_EASINGS.entrance }}
              style={{ transformOrigin: 'left' }}
              className={`h-full w-full rounded-full ${
                decision.anxiety_score >= 65
                  ? 'bg-rose-500'
                  : decision.anxiety_score >= 40
                  ? 'bg-[#F59E0B]'
                  : 'bg-[#10B981]'
              }`}
            />
          </div>
          <p className="text-[11px] text-slate-600 line-clamp-2 leading-snug">
            {decision.nudge_message}
          </p>
        </div>

        <div className="flex gap-2">
          <motion.button
            {...buttonMotionProps}
            type="button"
            onClick={onOpenSahayak}
            className="flex-1 rounded-xl bg-[#10B981] hover:bg-[#059669] py-2 px-2.5 text-[11px] font-extrabold text-[#06231B] flex items-center justify-center gap-1 cursor-pointer"
          >
            <MessageCircleHeart className="h-3.5 w-3.5" />
            Ask Sahayak
          </motion.button>
          <motion.button
            {...buttonMotionProps}
            type="button"
            onClick={() => onJumpToScreen('graduate')}
            className="rounded-xl bg-[#F6F5F0] hover:bg-slate-200/70 py-2 px-2.5 text-[11px] font-bold text-[#0F172A] flex items-center gap-1 cursor-pointer"
          >
            <Sparkles className="h-3 w-3 text-[#10B981]" />
            L{level}
          </motion.button>
        </div>
      </motion.div>
    </motion.section>
  );
};
