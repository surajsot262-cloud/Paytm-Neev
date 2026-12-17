import React from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Shield,
  TrendingUp,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  RefreshCw,
  ArrowUpRight,
  PauseCircle,
  ShieldAlert,
  Calculator,
} from 'lucide-react';
import { AnimatedRupee, AnimatedSplitBar } from '../motion/MotionPrimitives';
import {
  MOTION_DURATIONS,
  MOTION_EASINGS,
  fadeUpCardVariants,
  staggerContainerVariants,
} from '../motion/tokens';
import { Button } from './ui/Button';
import { MarketRegime, PortfolioLevel } from '../types';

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
  todayNiftyImpactRs: number;
  todayGoldImpactRs: number;
  level: PortfolioLevel;
  onToggleMarketCrash: () => void;
  onOpenPanicShield: () => void;
  onOpenNudgeCheck?: () => void;
  onOpenFailureExplainer?: () => void;
  onOpenWhatIfSimulator?: () => void;
  weeklyOverspendRs?: number;
  issueTxCount?: number;
}

export const Screen2CalmDashboard: React.FC<Props> = ({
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
  todayNiftyImpactRs,
  todayGoldImpactRs,
  level,
  onToggleMarketCrash,
  onOpenPanicShield,
  onOpenNudgeCheck,
  onOpenFailureExplainer,
  onOpenWhatIfSimulator,
  weeklyOverspendRs = 0,
  issueTxCount = 0,
}) => {
  const prefersReduced = useReducedMotion();
  const isCrash = marketRegime === 'crash';
  const actualGoldShare =
    totalBalance > 0 ? Math.round((goldValue / totalBalance) * 100) : goldPct;
  const actualEquityShare = totalBalance > 0 ? 100 - actualGoldShare : equityPct;

  const neevCurve = isCrash
    ? 'M 0 74 C 45 66, 85 57, 130 48 C 175 40, 220 35, 260 32 C 280 30, 294 29, 304 28'
    : 'M 0 76 C 45 67, 85 56, 130 45 C 175 35, 220 25, 265 16 C 284 12, 296 10, 304 9';
  const neevArea = `${neevCurve} L 304 86 L 0 86 Z`;

  const fdCurve = 'M 0 76 C 75 69, 150 61, 225 52 C 265 47, 290 44, 304 42';
  const savingsCurve = 'M 0 76 C 80 73, 160 69, 240 65 C 275 63, 294 62, 304 61';

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-3 pb-14"
    >
      {/* Top Calm Wealth Balance Card */}
      <motion.div
        variants={fadeUpCardVariants}
        className="rounded-[20px] bg-gradient-to-br from-[#0F172A] via-[#00348d] to-[#004eb8] p-4 text-white shadow-md relative overflow-hidden"
      >
        <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-[#10B981]/20 blur-xl" />

        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold text-emerald-200 flex items-center gap-1">
              <Shield className="h-3.5 w-3.5 text-[#10B981]" />
              My Vault • Level {level}
            </p>
            <h2 className="text-3xl font-extrabold tracking-tight mt-0.5 tabular-nums">
              <AnimatedRupee value={totalBalance} />
            </h2>
          </div>

          <div className="text-right tabular-nums">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 border border-emerald-300/40 px-2.5 py-1 text-xs font-extrabold text-emerald-200">
              <ArrowUpRight className="h-3.5 w-3.5" />
              {isCrash ? (
                <>
                  <AnimatedRupee value={todayNetChange} prefix="+₹" durationMs={550} /> today
                </>
              ) : (
                <>
                  <AnimatedRupee value={monthlyGain} prefix="+₹" durationMs={650} /> net gain
                </>
              )}
            </span>
            <p className="text-[10px] text-emerald-100/90 mt-1">
              All-time profit:{' '}
              <span className="font-bold text-emerald-300">
                <AnimatedRupee value={profit} prefix="+₹" />
              </span>
            </p>
          </div>
        </div>

        {/* GPU ScaleX Split Bar */}
        <div className="mt-3 space-y-1">
          <div className="flex justify-between text-[10px] text-emerald-100 font-semibold tabular-nums">
            <span>🪙 Suraksha Vault ({actualGoldShare}%)</span>
            <span>📈 Vikas Engine ({actualEquityShare}%)</span>
          </div>
          <AnimatedSplitBar goldPct={actualGoldShare} trackClass="bg-white/15" />
        </div>

        {/* Peace-of-Mind Growth Curve (Draws itself with pathLength / stroke-dashoffset) */}
        <div className="mt-3 rounded-2xl bg-white/10 backdrop-blur-sm p-2.5 border border-white/15">
          <div className="flex items-center justify-between text-[10px] text-emerald-100 mb-1 gap-1">
            <span className="font-bold">Growth Trajectory (assumes 9.06% p.a.)</span>
            <span className="text-amber-200 font-bold shrink-0">
              {isCrash ? 'Cushioned Green' : 'Estimated, not guaranteed'}
            </span>
          </div>

          <svg viewBox="0 0 304 88" className="w-full h-16 overflow-visible">
            <defs>
              <linearGradient id="calmAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10B981" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#10B981" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            <motion.path
              d={neevArea}
              fill="url(#calmAreaGrad)"
              initial={prefersReduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6, delay: 0.25 }}
            />
            <motion.path
              d={savingsCurve}
              fill="none"
              stroke="rgba(226,232,240,0.45)"
              strokeWidth="1.5"
              strokeDasharray="3 3"
              initial={prefersReduced ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: MOTION_DURATIONS.hero, ease: MOTION_EASINGS.entrance }}
            />
            <motion.path
              d={fdCurve}
              fill="none"
              stroke="#F59E0B"
              strokeWidth="1.75"
              strokeDasharray="5 3"
              initial={prefersReduced ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{
                duration: MOTION_DURATIONS.hero,
                delay: 0.08,
                ease: MOTION_EASINGS.entrance,
              }}
            />
            <motion.path
              key={isCrash ? 'crash-curve' : 'calm-curve'}
              d={neevCurve}
              fill="none"
              stroke="#10B981"
              strokeWidth="3"
              strokeLinecap="round"
              initial={prefersReduced ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.85, ease: MOTION_EASINGS.entrance }}
            />
            <motion.circle
              cx="304"
              cy={isCrash ? 28 : 9}
              r="4.5"
              fill="#10B981"
              stroke="#ffffff"
              strokeWidth="2"
              initial={prefersReduced ? false : { scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.65, duration: 0.25 }}
            />
          </svg>

          <div className="flex items-center justify-between text-[9px] text-blue-100/90 mt-1">
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-3 rounded-full bg-[#10B981]" /> KoshWealth (assumes 9.06% p.a.)
            </span>
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-3 rounded-full bg-[#F59E0B]" /> 6.5% Bank FD
            </span>
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-3 rounded-full bg-slate-300/60" /> 3% Savings
            </span>
          </div>
          <p className="text-[9px] text-emerald-100/80 text-center mt-1">
            Illustrative simulation, not investment advice
          </p>
        </div>
      </motion.div>

      {/* Simulate -4% Market Dip Button */}
      <motion.div variants={fadeUpCardVariants}>
        <Button
          variant={isCrash ? 'primary' : 'danger'}
          size="lg"
          fullWidth
          onClick={onToggleMarketCrash}
          leftIcon={
            isCrash ? (
              <RefreshCw className="w-4 h-4" />
            ) : (
              <AlertTriangle className="w-4 h-4" />
            )
          }
        >
          {isCrash
            ? 'Market Cooled Down (Restore Calm Regime)'
            : 'Simulate -4% Market Dip'}
        </Button>
      </motion.div>

      {/* AI Volatility Shield Status (Special Moment: Shield scales in with expanding glow ring) */}
      <AnimatePresence mode="wait">
        {isCrash ? (
          <motion.div
            key="crash-shield"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35, ease: MOTION_EASINGS.entrance }}
            className="rounded-[20px] bg-emerald-50 border border-emerald-300 p-3.5 shadow-xs space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="relative flex h-8 w-8 items-center justify-center shrink-0">
                  {!prefersReduced && (
                    <motion.span
                      initial={{ scale: 0.85, opacity: 0.7 }}
                      animate={{ scale: 1.9, opacity: 0 }}
                      transition={{ duration: 0.9, ease: MOTION_EASINGS.entrance }}
                      className="absolute inset-0 rounded-xl bg-[#10B981]"
                    />
                  )}
                  <motion.div
                    initial={prefersReduced ? false : { scale: 0.5 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 0.35, ease: MOTION_EASINGS.entrance }}
                    className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-[#10B981] text-white"
                  >
                    <Sparkles className="h-4 w-4" />
                  </motion.div>
                </div>
                <div>
                  <p className="text-xs font-extrabold text-emerald-950">
                    AI Shield Absorbed the -4% Drop!
                  </p>
                  <p className="text-[10px] text-emerald-800 tabular-nums">
                    Total portfolio stays GREEN (+₹{Math.round(todayNetChange)})
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-[#10B981] px-2 py-0.5 text-[10px] font-bold text-white shrink-0">
                90:10 Active
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] bg-white rounded-xl p-2.5 border border-emerald-200/80 tabular-nums">
              <div>
                <span className="text-slate-500 block text-[10px]">Nifty 50 (-4.0%)</span>
                <span className="font-bold text-slate-700">
                  -₹{Math.abs(Math.round(todayNiftyImpactRs))} cushioned
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Gold/Liquid (+0.6% + yield)</span>
                <span className="font-bold text-emerald-700">
                  +₹{Math.round(todayGoldImpactRs)} shield gain
                </span>
              </div>
            </div>

            <p className="text-[11px] text-emerald-950 leading-relaxed">
              Future round-ups automatically shifted to{' '}
              <span className="font-bold">90% Safe : 10% Growth</span> until volatility cools down.
            </p>

            <Button
              variant="secondary"
              size="md"
              fullWidth
              onClick={onOpenPanicShield}
              className="mt-4"
            >
              Open Panic-Shield Co-Pilot →
            </Button>
          </motion.div>
        ) : (
          <motion.div
            key="calm-banner"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="rounded-2xl bg-white border border-emerald-200/80 p-2.5 flex items-center gap-2 shadow-2xs"
          >
            <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0" />
            <p className="text-[11px] text-[#0F172A] tabular-nums">
              <span className="font-bold">
                Principal <AnimatedRupee value={principal} />
              </span>{' '}
              • Active Split:{' '}
              <span className="font-extrabold">
                {goldPct}% Gold/Liquid : {equityPct}% Nifty 50
              </span>
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Vault Breakdown Cards */}
      <motion.div variants={fadeUpCardVariants} className="space-y-2.5">
        <div className="rounded-[20px] bg-white p-3.5 shadow-[0_4px_18px_-4px_rgba(0,41,112,0.08)] border border-slate-200/70">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-amber-100 flex items-center justify-center text-lg">
                🪙
              </div>
              <div>
                <h4 className="text-xs font-extrabold text-slate-900">
                  Suraksha Vault ({actualGoldShare}%)
                </h4>
                <p className="text-[10px] text-slate-500">
                  Digital Gold &amp; Liquid Funds • Safety Anchor
                </p>
              </div>
            </div>
            <div className="text-right tabular-nums">
              <p className="text-sm font-extrabold text-[#0F172A]">
                <AnimatedRupee value={goldValue} />
              </p>
              <p className="text-[10px] font-bold text-[#10B981]">
                {isCrash ? '+0.6% Safe Rally' : '+7.1% Steady'}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-[20px] bg-white p-3.5 shadow-[0_4px_18px_-4px_rgba(0,41,112,0.08)] border border-slate-200/70">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-cyan-100 flex items-center justify-center text-[#0F172A]">
                <TrendingUp className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-xs font-extrabold text-slate-900">
                  Vikas Engine ({actualEquityShare}%)
                </h4>
                <p className="text-[10px] text-slate-500">
                  Nifty 50 Index • Long-Term Growth
                </p>
              </div>
            </div>
            <div className="text-right tabular-nums">
              <p className="text-sm font-extrabold text-[#0F172A]">
                <AnimatedRupee value={equityValue} />
              </p>
              <p
                className={`text-[10px] font-bold ${
                  isCrash ? 'text-amber-700' : 'text-[#047857]'
                }`}
              >
                {isCrash
                  ? '-4.0% Dip (Cushioned)'
                  : 'Estimated, not guaranteed (assumes 9.06% p.a.)'}
              </p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* AI Insights Quick Hub (Feature 1, 2, 3) */}
      {(onOpenNudgeCheck || onOpenFailureExplainer || onOpenWhatIfSimulator) && (
        <motion.div
          variants={fadeUpCardVariants}
          className="rounded-[20px] bg-white p-3.5 shadow-[0_4px_18px_-4px_rgba(0,41,112,0.08)] border border-emerald-200/80 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[#10B981]" />
              AI Insights
            </h4>
            {weeklyOverspendRs > 0 && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-extrabold text-amber-800 tabular-nums">
                +₹{weeklyOverspendRs} vs avg
              </span>
            )}
          </div>

          <div className="space-y-2">
            {onOpenNudgeCheck && (
              <Button
                variant="secondary"
                size="sm"
                fullWidth
                onClick={onOpenNudgeCheck}
                leftIcon={<PauseCircle className="w-4 h-4 text-[#10B981]" />}
                className="!justify-between !text-left !h-auto !py-2 !bg-[#F6F5F0]"
              >
                <span className="text-xs font-bold text-[#0F172A]">
                  Pause Before Spend Nudge
                </span>
                <span className="text-[10px] font-extrabold text-[#059669]">Check →</span>
              </Button>
            )}

            {onOpenFailureExplainer && (
              <Button
                variant="secondary"
                size="sm"
                fullWidth
                onClick={onOpenFailureExplainer}
                leftIcon={<ShieldAlert className="w-4 h-4 text-amber-600" />}
                className="!justify-between !text-left !h-auto !py-2 !bg-[#F6F5F0]"
              >
                <span className="text-xs font-bold text-[#0F172A]">
                  Stuck / Failed Explainer ({issueTxCount})
                </span>
                <span className="text-[10px] font-extrabold text-amber-700">Explain →</span>
              </Button>
            )}

            {onOpenWhatIfSimulator && (
              <Button
                variant="primary"
                size="sm"
                fullWidth
                onClick={onOpenWhatIfSimulator}
                leftIcon={<Calculator className="w-4 h-4" />}
              >
                Open What-If Simulator
              </Button>
            )}
          </div>

          <p className="text-[9px] text-center text-slate-400">
            Educational guidance, not financial advice.
          </p>
        </motion.div>
      )}
    </motion.div>
  );
};
