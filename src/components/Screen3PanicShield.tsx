import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  ShieldAlert,
  Sparkles,
  Send,
  Eye,
  HeartHandshake,
  X,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';
import { QUICK_FEAR_PROMPTS } from '../data/presets';
import {
  AnimatedRupee,
  SkeletonShimmer,
  StreamingText,
} from '../motion/MotionPrimitives';
import {
  MOTION_DURATIONS,
  MOTION_SPRING,
  buttonMotionProps,
  chipLeftVariants,
  chipStaggerContainer,
  fadeUpCardVariants,
  modalBackdropVariants,
  modalPanelVariants,
  staggerContainerVariants,
} from '../motion/tokens';
import {
  ChatMessage,
  Language,
  MarketRegime,
  NeevAIDecision,
  TelemetryState,
} from '../types';

interface Props {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  totalBalance: number;
  principal: number;
  profit: number;
  goldPct: number;
  equityPct: number;
  marketRegime: MarketRegime;
  telemetry: TelemetryState;
  latestDecision: NeevAIDecision;
  chatMessages: ChatMessage[];
  isThinking: boolean;
  onSimulateAppCheck: () => void;
  onTriggerWithdrawAll: () => Promise<void>;
  onWithdrawProfitOnly: () => void;
  onConfirmFullWithdraw: () => void;
  onRestoreDemo: () => void;
  onSendChat: (question: string) => Promise<void>;
  showInterventionModal: boolean;
  onCloseModal: () => void;
}

const LANG_OPTIONS: { id: Language; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'hinglish', label: 'Hinglish' },
  { id: 'kn', label: 'ಕನ್ನಡ' },
];

export const Screen3PanicShield: React.FC<Props> = ({
  language,
  onChangeLanguage,
  totalBalance,
  principal,
  profit,
  marketRegime,
  telemetry,
  latestDecision,
  chatMessages,
  isThinking,
  onSimulateAppCheck,
  onTriggerWithdrawAll,
  onWithdrawProfitOnly,
  onConfirmFullWithdraw,
  onRestoreDemo,
  onSendChat,
  showInterventionModal,
  onCloseModal,
}) => {
  const prefersReduced = useReducedMotion();
  const [inputText, setInputText] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [streamedId, setStreamedId] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const last = chatMessages[chatMessages.length - 1];
    if (last?.role === 'assistant' && last.id !== 'welcome-msg') {
      setStreamedId(last.id);
    }
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, isThinking]);

  const anxiety = latestDecision.anxiety_score;
  const anxietyLevel =
    anxiety >= 65 ? 'High' : anxiety >= 40 ? 'Moderate' : 'Calm';
  const anxietyBadgeClass =
    anxiety >= 65
      ? 'bg-rose-100 text-rose-800 border-rose-200'
      : anxiety >= 40
      ? 'bg-amber-100 text-amber-800 border-amber-200'
      : 'bg-emerald-100 text-emerald-800 border-emerald-200';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || isThinking) return;
    setInputText('');
    await onSendChat(trimmed);
  };

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-3 pb-14 relative"
    >
      {/* Vernacular Language Toggle */}
      <motion.div
        variants={fadeUpCardVariants}
        className="rounded-2xl bg-gradient-to-r from-[#0F172A] to-[#064E3B] p-3.5 text-white shadow-md"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-200">
              AI Panic-Shield Co-Pilot
            </p>
            <h3 className="text-sm font-extrabold">Calm Vernacular Support</h3>
          </div>
          <div className="flex rounded-xl bg-white/15 p-0.5 border border-white/15">
            {LANG_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeLanguage(opt.id)}
                className={`relative rounded-lg px-2 py-1 text-[10px] font-bold transition cursor-pointer ${
                  language === opt.id
                    ? 'text-[#06231B]'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                {language === opt.id && (
                  <motion.span
                    layoutId="screen3LangPill"
                    transition={MOTION_SPRING}
                    className="absolute inset-0 rounded-lg bg-[#10B981] shadow-sm"
                  />
                )}
                <span className="relative z-10">{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Live Behavioral Anxiety Telemetry Strip */}
        <div className="mt-3 rounded-xl bg-white/10 p-2.5 border border-white/15 flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${anxietyBadgeClass}`}
              >
                Anxiety: {anxiety}/100 ({anxietyLevel})
              </span>
            </div>
            <p className="text-[10px] text-emerald-100 mt-1 flex items-center gap-1">
              <Eye className="h-3 w-3 text-[#10B981]" />
              Checked app {telemetry.appOpensToday}x in 10 mins •{' '}
              {marketRegime === 'crash' ? 'Nifty Dip Active' : 'Calm Market'}
            </p>
          </div>
          <motion.button
            {...buttonMotionProps}
            type="button"
            onClick={onSimulateAppCheck}
            className="shrink-0 rounded-lg bg-white/15 hover:bg-white/25 px-2 py-1.5 text-[10px] font-bold text-white border border-white/20 cursor-pointer"
          >
            +1 App Check
          </motion.button>
        </div>
      </motion.div>

      {/* Withdraw All Action Card */}
      <motion.div
        variants={fadeUpCardVariants}
        className="rounded-2xl bg-white p-3.5 shadow-sm border border-slate-200/80 space-y-2.5"
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold text-slate-500">Available Vault Value</p>
            <p className="text-lg font-extrabold text-[#0F172A] tabular-nums">
              <AnimatedRupee value={totalBalance} />{' '}
              <span className="text-xs font-semibold text-emerald-600">
                (Profit: <AnimatedRupee value={profit} />)
              </span>
            </p>
          </div>
          {totalBalance <= 0 && (
            <motion.button
              {...buttonMotionProps}
              type="button"
              onClick={onRestoreDemo}
              className="rounded-lg bg-[#0F172A] px-2.5 py-1.5 text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" /> Restore Demo
            </motion.button>
          )}
        </div>

        <motion.button
          {...buttonMotionProps}
          type="button"
          disabled={totalBalance <= 0}
          onClick={async () => {
            setFeedbackMsg(null);
            await onTriggerWithdrawAll();
          }}
          className="w-full rounded-xl border-2 border-rose-200 bg-rose-50 hover:bg-rose-100 disabled:opacity-50 py-2.5 px-3 text-xs font-extrabold text-rose-700 flex items-center justify-center gap-1.5 cursor-pointer tabular-nums"
        >
          <ShieldAlert className="h-4 w-4" />
          Withdraw All Money (₹{Math.round(totalBalance).toLocaleString('en-IN')})
        </motion.button>

        <AnimatePresence>
          {feedbackMsg && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-[11px] text-emerald-800 flex items-center gap-1.5"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>{feedbackMsg}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Interactive Vernacular Fear Chat Box */}
      <motion.div
        variants={fadeUpCardVariants}
        className="rounded-2xl bg-white p-3.5 shadow-sm border border-slate-200/80 space-y-2.5"
      >
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
            <HeartHandshake className="h-4 w-4 text-[#10B981]" />
            Ask Neev AI Anything
          </h4>
          <span className="text-[10px] font-semibold text-emerald-600">Zero Jargon</span>
        </div>

        {/* Quick Beginner Fear Prompts (staggered from left) */}
        <motion.div
          key={`chips-${language}`}
          variants={chipStaggerContainer}
          initial="hidden"
          animate="visible"
          className="flex flex-wrap gap-1.5"
        >
          {QUICK_FEAR_PROMPTS[language].map((prompt) => (
            <motion.button
              key={prompt}
              variants={chipLeftVariants}
              whileTap={{ scale: 0.97 }}
              type="button"
              disabled={isThinking}
              onClick={() => onSendChat(prompt)}
              className="rounded-full bg-emerald-50 hover:bg-cyan-100 border border-emerald-200 px-2.5 py-1 text-[10px] font-semibold text-[#0F172A] text-left transition cursor-pointer"
            >
              {prompt}
            </motion.button>
          ))}
        </motion.div>

        {/* Chat History */}
        <div className="h-44 overflow-y-auto space-y-2 rounded-xl bg-slate-50 p-2.5 border border-slate-100">
          <AnimatePresence initial={false}>
            {chatMessages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: MOTION_DURATIONS.micro }}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-[11px] leading-relaxed shadow-xs ${
                    msg.role === 'user'
                      ? 'bg-[#0F172A] text-white rounded-br-xs'
                      : 'bg-white text-slate-800 border border-slate-200 rounded-bl-xs'
                  }`}
                >
                  {msg.role === 'assistant' && (
                    <span className="block text-[9px] font-extrabold text-[#10B981] uppercase mb-0.5">
                      Neev AI Co-Pilot
                    </span>
                  )}
                  <StreamingText
                    text={msg.text}
                    animateStream={msg.role === 'assistant' && msg.id === streamedId}
                  />
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {isThinking && (
            <div className="flex justify-start">
              <div className="rounded-2xl bg-white border border-slate-200 px-3 py-2 space-y-1.5 w-44">
                <div className="flex items-center gap-1">
                  {[0, 1, 2].map((dot) => (
                    <motion.span
                      key={dot}
                      animate={prefersReduced ? {} : { y: [0, -3, 0] }}
                      transition={{
                        duration: 0.6,
                        repeat: Infinity,
                        delay: dot * 0.14,
                      }}
                      className="h-1.5 w-1.5 rounded-full bg-[#10B981]"
                    />
                  ))}
                  <span className="text-[10px] text-slate-400 ml-1">Thinking...</span>
                </div>
                <SkeletonShimmer className="h-2 w-full rounded-full" />
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Input Form */}
        <form onSubmit={handleSubmit} className="flex gap-1.5">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={
              language === 'hinglish'
                ? 'Apna darr ya sawaal likhein...'
                : language === 'kn'
                ? 'ನಿಮ್ಮ ಪ್ರಶ್ನೆಯನ್ನು ಇಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ...'
                : 'Ask a beginner fear (e.g. FD vs Neev)...'
            }
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-[#10B981] focus:outline-none"
          />
          <motion.button
            {...buttonMotionProps}
            type="submit"
            disabled={isThinking || !inputText.trim()}
            className="rounded-xl bg-[#10B981] hover:bg-[#059669] disabled:opacity-50 px-3 py-2 text-[#06231B] font-bold cursor-pointer"
          >
            <Send className="h-4 w-4" />
          </motion.button>
        </form>
      </motion.div>

      {/* Interactive AI Panic-Shield Intervention Modal */}
      <AnimatePresence>
        {showInterventionModal && (
          <motion.div
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
          >
            <motion.div
              variants={modalPanelVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="w-full max-w-sm rounded-3xl bg-white shadow-2xl border border-emerald-200 overflow-hidden"
            >
              <div className="bg-gradient-to-r from-[#0F172A] to-[#064E3B] p-4 text-white flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-xl bg-[#10B981] text-[#06231B] flex items-center justify-center">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                      Neev AI Panic-Shield
                    </p>
                    <h3 className="text-sm font-extrabold">Wait — Let’s Protect Your Gains</h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onCloseModal}
                  className="rounded-full p-1 text-white/75 hover:bg-white/15 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-4 space-y-3">
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-amber-900">
                    Anxiety Score: {latestDecision.anxiety_score}/100 ({anxietyLevel})
                  </span>
                  <span className="text-[10px] font-semibold text-amber-700">
                    Checked {telemetry.appOpensToday}x in 10m
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-slate-700 bg-slate-50 rounded-xl p-3 border border-slate-200/80">
                  {latestDecision.nudge_message}
                </p>

                {profit > 0 ? (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-center">
                    <p className="text-xs font-extrabold text-emerald-950 tabular-nums">
                      Withdraw only your ₹{Math.round(profit).toLocaleString('en-IN')} profit, keep
                      ₹{Math.round(principal).toLocaleString('en-IN')} growing?
                    </p>
                  </div>
                ) : (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-center">
                    <p className="text-xs font-bold text-[#0F172A] tabular-nums">
                      Your ₹{Math.round(principal).toLocaleString('en-IN')} principal is protected in{' '}
                      {latestDecision.recommended_gold_pct}:
                      {latestDecision.recommended_equity_pct} shield mode.
                    </p>
                  </div>
                )}

                <div className="space-y-2">
                  <motion.button
                    {...buttonMotionProps}
                    type="button"
                    onClick={onCloseModal}
                    className="w-full rounded-xl bg-[#10B981] hover:bg-[#059669] py-2.5 px-3 text-xs font-extrabold text-[#06231B] shadow-sm cursor-pointer"
                  >
                    Keep Growing ({latestDecision.recommended_gold_pct}:
                    {latestDecision.recommended_equity_pct} Shield)
                  </motion.button>

                  {profit > 0 && (
                    <motion.button
                      {...buttonMotionProps}
                      type="button"
                      onClick={() => {
                        const withdrawn = Math.round(profit);
                        onWithdrawProfitOnly();
                        onCloseModal();
                        setFeedbackMsg(
                          `Smart move! ₹${withdrawn.toLocaleString(
                            'en-IN'
                          )} profit sent to UPI. Your ₹${Math.round(
                            principal
                          ).toLocaleString('en-IN')} principal stays growing!`
                        );
                      }}
                      className="w-full rounded-xl bg-[#10B981] hover:bg-emerald-600 py-2.5 px-3.5 text-xs font-extrabold text-white shadow-sm cursor-pointer tabular-nums"
                    >
                      Withdraw Profit Only (₹{Math.round(profit).toLocaleString('en-IN')})
                    </motion.button>
                  )}

                  <motion.button
                    {...buttonMotionProps}
                    type="button"
                    onClick={() => {
                      onConfirmFullWithdraw();
                      onCloseModal();
                      setFeedbackMsg(
                        'Full balance withdrawn to bank. You can restore the demo portfolio anytime.'
                      );
                    }}
                    className="w-full rounded-xl border border-slate-200 hover:border-rose-300 py-2 text-[11px] font-bold text-slate-500 hover:text-rose-600 cursor-pointer"
                  >
                    Withdraw All Anyway
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
