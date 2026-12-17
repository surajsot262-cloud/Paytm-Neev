import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BrainCircuit,
  Cpu,
  KeyRound,
  Activity,
  ChevronDown,
  ChevronUp,
  Terminal,
  Sparkles,
  ShieldCheck,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react';
import { NEEV_AI_SYSTEM_PROMPT } from '../ai/neevEngine';
import { SkeletonShimmer } from '../motion/MotionPrimitives';
import {
  MOTION_EASINGS,
  MOTION_SPRING,
  buttonMotionProps,
  fadeUpCardVariants,
} from '../motion/tokens';
import {
  AiLogEntry,
  Language,
  MarketRegime,
  NeevAIDecision,
  PortfolioLevel,
  TelemetryState,
} from '../types';

interface Props {
  decision: NeevAIDecision;
  telemetry: TelemetryState;
  marketRegime: MarketRegime;
  goldPct: number;
  equityPct: number;
  level: PortfolioLevel;
  language: Language;
  logs: AiLogEntry[];
  geminiApiKey: string;
  onChangeGeminiKey: (key: string) => void;
  onRefreshAiNow: () => Promise<void>;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isEvaluating?: boolean;
}

export const AiBrainInspector: React.FC<Props> = ({
  decision,
  telemetry,
  marketRegime,
  goldPct,
  equityPct,
  level,
  language,
  logs,
  geminiApiKey,
  onChangeGeminiKey,
  onRefreshAiNow,
  isCollapsed,
  onToggleCollapse,
  isEvaluating = false,
}) => {
  const [showPrompt, setShowPrompt] = useState(false);
  const [showApiConfig, setShowApiConfig] = useState(false);
  const [payloadTab, setPayloadTab] = useState<'response' | 'request'>('response');
  const [hasEnvKey, setHasEnvKey] = useState(false);

  useEffect(() => {
    fetch('/api/env-status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.hasGeminiEnvKey) setHasEnvKey(true);
      })
      .catch(() => {});
  }, []);

  const jsonResponsePreview = JSON.stringify(
    {
      anxiety_score: decision.anxiety_score,
      recommended_gold_pct: decision.recommended_gold_pct,
      recommended_equity_pct: decision.recommended_equity_pct,
      nudge_message: decision.nudge_message,
      action_button_text: decision.action_button_text,
    },
    null,
    2
  );

  const jsonRequestPreview = JSON.stringify(decision.rawRequest ?? {}, null, 2);

  const anxietyColor =
    decision.anxiety_score >= 65
      ? 'text-rose-600'
      : decision.anxiety_score >= 40
      ? 'text-amber-600'
      : 'text-[#10B981]';

  const anxietyBarColor =
    decision.anxiety_score >= 65
      ? 'bg-rose-500'
      : decision.anxiety_score >= 40
      ? 'bg-[#F59E0B]'
      : 'bg-[#10B981]';

  if (isCollapsed) {
    return (
      <motion.aside
        variants={fadeUpCardVariants}
        initial="hidden"
        animate="visible"
        className="rounded-[24px] bg-white/90 backdrop-blur-xl border border-slate-200/80 text-slate-900 shadow-[0_12px_36px_-12px_rgba(11,25,56,0.08)] p-4 flex items-center justify-between gap-3"
      >
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-[#0F172A]/10 border border-[#0F172A]/15 flex items-center justify-center text-[#0F172A]">
            <BrainCircuit className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-extrabold text-[#0F172A]">Neev AI Engine Telemetry</p>
            <p className="text-[11px] text-slate-500 tabular-nums">
              Anxiety: {decision.anxiety_score}/100 • Split: {goldPct}:{equityPct}
            </p>
          </div>
        </div>
        <motion.button
          {...buttonMotionProps}
          type="button"
          onClick={onToggleCollapse}
          className="rounded-xl bg-[#10B981] hover:bg-[#059669] px-3 py-1.5 text-xs font-extrabold text-[#06231B] flex items-center gap-1.5 cursor-pointer"
        >
          <PanelRightOpen className="h-4 w-4" />
          Expand
        </motion.button>
      </motion.aside>
    );
  }

  return (
    <motion.aside
      variants={fadeUpCardVariants}
      initial="hidden"
      animate="visible"
      className="rounded-[24px] bg-white/95 backdrop-blur-xl border border-slate-200/90 text-slate-900 shadow-[0_20px_50px_-15px_rgba(11,25,56,0.1)] overflow-hidden flex flex-col lg:max-h-[820px]"
    >
      {/* Inspector Header */}
      <div className="bg-gradient-to-r from-[#0F172A] via-[#132A23] to-[#0050b3] px-5 py-4 flex items-center justify-between gap-3 text-white">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-[#10B981]/20 border border-[#10B981]/40 flex items-center justify-center text-[#10B981]">
            <BrainCircuit className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-extrabold tracking-tight text-white">
                Neev AI Engine Telemetry
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 border border-emerald-300/35 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                LIVE
              </span>
            </div>
            <p className="text-[11px] text-emerald-100/80">
              Live inputs, anxiety score, recommended split &amp; raw request/response JSON
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <motion.button
            {...buttonMotionProps}
            type="button"
            onClick={() => setShowApiConfig((v) => !v)}
            className="rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 px-3 py-1.5 text-[11px] font-bold text-emerald-100 flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <KeyRound className="h-3.5 w-3.5 text-[#10B981]" />
            {geminiApiKey.trim() ? 'Gemini Live ON' : 'Gemini Hook'}
          </motion.button>

          <button
            type="button"
            onClick={onToggleCollapse}
            title="Collapse Telemetry Panel"
            className="rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 p-1.5 text-emerald-100 cursor-pointer transition"
          >
            <PanelRightClose className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Optional Live Gemini API Hook Drawer */}
      <AnimatePresence>
        {showApiConfig && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="bg-[#F6F5F0] px-5 py-3 border-b border-slate-200 space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#0F172A] flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[#10B981]" />
                Backend /api/neev-ai Hook (Gemini 2.5 Flash)
                {hasEnvKey && (
                  <span className="rounded-full bg-emerald-100 text-emerald-700 px-2 py-0.5 text-[9px] font-extrabold">
                    .env Key Loaded ✓
                  </span>
                )}
              </span>
              <button
                type="button"
                onClick={() => setShowPrompt((v) => !v)}
                className="text-[10px] font-semibold text-slate-500 hover:text-[#0F172A] flex items-center gap-0.5 cursor-pointer"
              >
                {showPrompt ? 'Hide' : 'View'} System Prompt
                {showPrompt ? (
                  <ChevronUp className="h-3 w-3" />
                ) : (
                  <ChevronDown className="h-3 w-3" />
                )}
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="password"
                value={geminiApiKey}
                onChange={(e) => onChangeGeminiKey(e.target.value)}
                placeholder={
                  hasEnvKey
                    ? 'Using GEMINI_API_KEY from .env (or override here)'
                    : 'Paste key here or set GEMINI_API_KEY in .env'
                }
                className="flex-1 rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#10B981] focus:outline-none"
              />
              <motion.button
                {...buttonMotionProps}
                type="button"
                onClick={onRefreshAiNow}
                className="rounded-xl bg-[#10B981] hover:bg-[#059669] px-3 py-1.5 text-xs font-extrabold text-[#06231B] cursor-pointer"
              >
                Run AI
              </motion.button>
            </div>

            {showPrompt && (
              <pre className="rounded-xl bg-slate-900 border border-slate-800 p-3 text-[10px] text-slate-200 whitespace-pre-wrap max-h-36 overflow-y-auto inspector-scroll">
                {NEEV_AI_SYSTEM_PROMPT}
              </pre>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Inspector Body */}
      <div className="p-5 space-y-4 overflow-y-auto inspector-scroll flex-1">
        {/* Top Metrics Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 tabular-nums">
          <div className="rounded-2xl bg-[#F6F5F0] border border-slate-200/80 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Anxiety Score
            </p>
            <div className="flex items-baseline gap-1 mt-1">
              <span className={`text-2xl font-extrabold ${anxietyColor}`}>
                {decision.anxiety_score}
              </span>
              <span className="text-[11px] text-slate-400">/ 100</span>
            </div>
            <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
              <motion.div
                initial={false}
                animate={{ scaleX: decision.anxiety_score / 100 }}
                transition={{ duration: 0.45, ease: MOTION_EASINGS.entrance }}
                style={{ transformOrigin: 'left' }}
                className={`h-full w-full rounded-full ${anxietyBarColor}`}
              />
            </div>
          </div>

          <div className="rounded-2xl bg-[#F6F5F0] border border-slate-200/80 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Recommended Split
            </p>
            <p className="text-xl font-extrabold text-[#0F172A] mt-1">
              {decision.recommended_gold_pct}:{decision.recommended_equity_pct}
            </p>
            <p className="text-[10px] text-slate-500 mt-1">
              {marketRegime === 'crash'
                ? 'Volatility Shield 90:10'
                : level === 2
                ? 'Level 2 Balanced'
                : 'Level 1 Safe Starter'}
            </p>
          </div>

          <div className="rounded-2xl bg-[#F6F5F0] border border-slate-200/80 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Live Telemetry
            </p>
            <p className="text-sm font-extrabold text-slate-800 mt-1.5">
              {telemetry.appOpensToday} opens • {telemetry.withdrawClicks} exits
            </p>
            <p className="text-[10px] font-bold text-[#10B981] mt-1">
              {telemetry.calmDepositsCount} calm deposits • {language.toUpperCase()}
            </p>
          </div>
        </div>

        {/* Raw Request & JSON Response Viewer with Skeleton Shimmer while loading */}
        <div className="rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden shadow-inner">
          <div className="px-3.5 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Terminal className="h-3.5 w-3.5 text-[#10B981]" />
              <div className="flex rounded-lg bg-slate-800 p-0.5">
                {(['response', 'request'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setPayloadTab(tab)}
                    className={`relative rounded-md px-2 py-0.5 text-[10px] font-bold cursor-pointer transition ${
                      payloadTab === tab ? 'text-[#06231B]' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {payloadTab === tab && (
                      <motion.span
                        layoutId="telemetryPayloadPill"
                        transition={MOTION_SPRING}
                        className="absolute inset-0 rounded-md bg-[#10B981]"
                      />
                    )}
                    <span className="relative z-10">
                      {tab === 'response' ? 'JSON Response' : 'Raw Request'}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <span className="text-[10px] font-semibold text-slate-400 flex items-center gap-1.5 tabular-nums">
              <Cpu className="h-3 w-3 text-emerald-400" />
              {decision.source === 'gemini-live' ? 'Gemini 2.5 Flash' : 'Behavioral Engine'} •{' '}
              {decision.latencyMs}ms
            </span>
          </div>
          {isEvaluating ? (
            <div className="p-4 space-y-2.5">
              <SkeletonShimmer className="h-3 w-3/4 rounded-md bg-slate-800" />
              <SkeletonShimmer className="h-3 w-full rounded-md bg-slate-800" />
              <SkeletonShimmer className="h-3 w-2/3 rounded-md bg-slate-800" />
            </div>
          ) : (
            <pre className="p-3.5 text-[11px] leading-relaxed text-emerald-100 overflow-x-auto font-mono max-h-48 overflow-y-auto inspector-scroll">
              {payloadTab === 'response' ? jsonResponsePreview : jsonRequestPreview}
            </pre>
          )}
        </div>

        {/* Real-time AI Event Log */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5 text-[#10B981]" />
              AI Decision Audit Stream
            </h3>
            <span className="text-[10px] font-bold text-slate-400 tabular-nums">
              {logs.length} events
            </span>
          </div>

          <div className="space-y-2 max-h-44 overflow-y-auto inspector-scroll pr-1">
            <AnimatePresence initial={false}>
              {logs.map((log) => (
                <motion.div
                  key={log.id}
                  layout
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, ease: MOTION_EASINGS.entrance }}
                  className="rounded-xl bg-[#F6F5F0] border border-slate-200/80 px-3 py-2.5 text-[11px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[#0F172A]">{log.trigger}</span>
                    <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
                      {log.time} • Anxiety {log.anxietyScore} • Split {log.splitLabel}
                    </span>
                  </div>
                  <p className="text-slate-600 mt-1 leading-snug">{log.summary}</p>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>

        {/* Disclaimer Footer */}
        <div className="rounded-xl bg-[#F6F5F0] border border-slate-200 px-3 py-2 flex items-center justify-between gap-2 text-[11px] text-[#0F172A]">
          <span className="flex items-center gap-1.5 font-semibold">
            <ShieldCheck className="h-4 w-4 text-[#10B981] shrink-0" />
            <span>getNeevAI() live via /api/neev-ai</span>
          </span>
          <span className="text-[10px] text-slate-400 italic">
            Illustrative simulation, not investment advice.
          </span>
        </div>
      </div>
    </motion.aside>
  );
};
