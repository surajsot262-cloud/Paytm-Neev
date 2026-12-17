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
  HelpCircle,
  Clock,
} from 'lucide-react';
import { computeAnxietyBreakdown } from '../ai/neevEngine';
import { QUICK_FEAR_PROMPTS } from '../data/presets';
import {
  AnimatedRupee,
  SkeletonShimmer,
  StreamingText,
} from '../motion/MotionPrimitives';
import {
  MOTION_DURATIONS,
  chipStaggerContainer,
  fadeUpCardVariants,
  modalBackdropVariants,
  modalPanelVariants,
  staggerContainerVariants,
} from '../motion/tokens';
import { Button } from './ui/Button';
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
  onStayInvested?: () => void;
  onWithdrawQuarter: () => void;
  onRemindLater: () => void;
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
  profit,
  marketRegime,
  telemetry,
  latestDecision,
  chatMessages,
  isThinking,
  onSimulateAppCheck,
  onTriggerWithdrawAll,
  onStayInvested,
  onWithdrawQuarter,
  onRemindLater,
  onConfirmFullWithdraw,
  onRestoreDemo,
  onSendChat,
  showInterventionModal,
  onCloseModal,
}) => {
  const prefersReduced = useReducedMotion();
  const [inputText, setInputText] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [showCalcInfo, setShowCalcInfo] = useState<boolean>(false);
  const [withdrawCountdown, setWithdrawCountdown] = useState<number>(10);
  const [streamedId, setStreamedId] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const last = chatMessages[chatMessages.length - 1];
    if (last?.role === 'assistant' && last.id !== 'welcome-msg') {
      setStreamedId(last.id);
    }
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, isThinking]);

  // 10-second friction countdown inside the Panic-Shield withdraw modal
  useEffect(() => {
    if (!showInterventionModal) {
      setWithdrawCountdown(10);
      return;
    }
    setWithdrawCountdown(10);
    const timer = window.setInterval(() => {
      setWithdrawCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [showInterventionModal]);

  const anxiety = latestDecision.anxiety_score;
  const anxietyBreakdown = computeAnxietyBreakdown(marketRegime, telemetry);
  const withdraw25Amount = Math.round(totalBalance * 0.25);

  // Estimated 5-yr opportunity loss vs 6.5% FD (assumes 9.06% p.a. blend, not guaranteed)
  const fiveYrKoshEst = Math.round(totalBalance * Math.pow(1.0906, 5));
  const fiveYrFdEst = Math.round(totalBalance * Math.pow(1.065, 5));
  const estLossVsFd = Math.max(0, fiveYrKoshEst - fiveYrFdEst);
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
          <div className="flex rounded-xl bg-white/10 p-1 border border-white/15 gap-1">
            {LANG_OPTIONS.map((opt) => (
              <Button
                key={opt.id}
                variant={language === opt.id ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => onChangeLanguage(opt.id)}
                className={language === opt.id ? '' : '!text-white hover:!bg-white/15'}
              >
                {opt.label}
              </Button>
            ))}
          </div>
        </div>

        {/* Live Behavioral Anxiety Telemetry Strip */}
        <div className="mt-3 rounded-xl bg-white/10 p-2.5 border border-white/15 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${anxietyBadgeClass}`}
                >
                  Anxiety: {anxiety}/100 ({anxietyLevel})
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowCalcInfo((v) => !v)}
                  leftIcon={<HelpCircle className="w-4 h-4" />}
                  className="!text-emerald-100 hover:!bg-white/15 !px-2 !text-[10px]"
                >
                  How is this calculated?
                </Button>
              </div>
              <p className="text-[10px] text-emerald-100 mt-1 flex items-center gap-1">
                <Eye className="h-3 w-3 text-[#10B981]" />
                Opened {telemetry.appOpensToday}x in 10 mins •{' '}
                {marketRegime === 'crash' ? 'Nifty Dip Active' : 'Calm Market'}
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={onSimulateAppCheck}
              className="shrink-0"
            >
              +1 App Check
            </Button>
          </div>

          {showCalcInfo && (
            <div className="rounded-xl bg-slate-950/60 border border-white/15 p-2.5 text-[10px] text-emerald-100 space-y-1">
              <p className="font-extrabold text-white">Anxiety Score Formula (0–100):</p>
              <p>
                • Market dip size: <strong>+{anxietyBreakdown.marketDipWeight} pts</strong> (42 in -4% dip, 14 calm)
              </p>
              <p>
                • App opens in 10 mins: <strong>+{anxietyBreakdown.appOpensWeight} pts</strong> (+9 per extra open, max 30)
              </p>
              <p>
                • Exit attempts: <strong>+{anxietyBreakdown.exitAttemptsWeight} pts</strong> (+18 per withdraw tap, max 28)
              </p>
              <p>
                • Time since last deposit: <strong>+{anxietyBreakdown.inactivityWeight} pts</strong> (+2/day, max 10) minus calm credit (<strong>-{anxietyBreakdown.calmDepositCredit} pts</strong>)
              </p>
            </div>
          )}
        </div>
      </motion.div>

      {/* Withdraw All Action Card (Neutral/Muted style, not bright red) */}
      <motion.div
        variants={fadeUpCardVariants}
        className="rounded-2xl bg-white p-3.5 shadow-sm border border-slate-200/80 space-y-2.5"
      >
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold text-slate-600">Available My Vault Value</p>
            <p className="text-lg font-extrabold text-[#0F172A] tabular-nums">
              <AnimatedRupee value={totalBalance} />{' '}
              <span className="text-xs font-semibold text-[#047857]">
                (Profit: <AnimatedRupee value={profit} />)
              </span>
            </p>
          </div>
          {totalBalance <= 0 && (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RotateCcw className="w-4 h-4" />}
              onClick={onRestoreDemo}
            >
              Restore Demo
            </Button>
          )}
        </div>

        <Button
          variant="secondary"
          size="lg"
          fullWidth
          disabled={totalBalance <= 0}
          leftIcon={<ShieldAlert className="w-4 h-4 text-slate-600" />}
          onClick={async () => {
            setFeedbackMsg(null);
            await onTriggerWithdrawAll();
          }}
          className="mt-4 !bg-stone-100 hover:!bg-stone-200 !text-slate-700 !border-stone-300 tabular-nums"
        >
          Withdraw All Money (₹{Math.round(totalBalance).toLocaleString('en-IN')})
        </Button>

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
            <HeartHandshake className="h-4 w-4 text-[#047857]" />
            Ask Neev
          </h4>
          <span className="text-[10px] font-semibold text-[#047857]">Zero Jargon</span>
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
            <Button
              key={prompt}
              variant="secondary"
              size="sm"
              disabled={isThinking}
              onClick={() => onSendChat(prompt)}
              className="!whitespace-normal !h-auto !min-h-[36px] !py-1.5 text-left"
            >
              {prompt}
            </Button>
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
                    <span className="block text-[9px] font-extrabold text-[#047857] uppercase mb-0.5">
                      Neev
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
          <Button
            type="submit"
            variant="primary"
            size="md"
            iconOnly
            disabled={isThinking || !inputText.trim()}
            aria-label="Send chat message"
          >
            <Send className="w-4 h-4" />
          </Button>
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
                      Neev Panic-Shield
                    </p>
                    <h3 className="text-sm font-extrabold">Take a Calm Pause Before Exiting</h3>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  iconOnly
                  onClick={onCloseModal}
                  aria-label="Close intervention modal"
                  className="text-white hover:!bg-white/15"
                >
                  <X className="w-4 h-4" />
                </Button>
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

                {/* (a) Kind AI Message in Selected Language */}
                <p className="text-xs leading-relaxed text-slate-700 bg-slate-50 rounded-xl p-3 border border-slate-200/80">
                  {latestDecision.nudge_message}
                </p>

                {/* (b) Estimated Gain vs Bank FD Given Up by Leaving Now */}
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 space-y-1">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                    What leaving early may cost (assumes 9.06% p.a. vs 6.5% FD)
                  </p>
                  <p className="text-xs font-extrabold text-emerald-950 tabular-nums">
                    Estimated 5-yr difference: ~₹{estLossVsFd.toLocaleString('en-IN')}
                  </p>
                  <p className="text-[10px] text-slate-600">
                    Estimated, not guaranteed. Illustrative simulation for 3+ year goals, not
                    investment advice.
                  </p>
                </div>

                {/* (c) 3 Calm Choices + (d) 10s Countdown Final Withdraw */}
                <div className="space-y-2.5 pt-1">
                  <Button
                    variant="primary"
                    size="lg"
                    fullWidth
                    onClick={() => {
                      onStayInvested?.();
                      onCloseModal();
                      setFeedbackMsg(
                        'You chose Stay invested — logged to AI Telemetry. Your shield keeps working!'
                      );
                    }}
                  >
                    Stay invested ({latestDecision.recommended_gold_pct}:
                    {latestDecision.recommended_equity_pct})
                  </Button>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <Button
                      variant="secondary"
                      size="md"
                      fullWidth
                      onClick={() => {
                        onWithdrawQuarter();
                        onCloseModal();
                        setFeedbackMsg(
                          `Withdrew only 25% (₹${withdraw25Amount.toLocaleString(
                            'en-IN'
                          )}) and kept 75% compounding. Choice logged!`
                        );
                      }}
                      className="tabular-nums"
                    >
                      Withdraw only 25% (₹{withdraw25Amount.toLocaleString('en-IN')})
                    </Button>

                    <Button
                      variant="secondary"
                      size="md"
                      fullWidth
                      leftIcon={<Clock className="w-4 h-4" />}
                      onClick={() => {
                        onRemindLater();
                        onCloseModal();
                        setFeedbackMsg(
                          'Paused for 24 hours — we will remind you calmly tomorrow before any withdrawal.'
                        );
                      }}
                    >
                      Remind me in 24 hours
                    </Button>
                  </div>

                  <Button
                    variant="ghost"
                    size="md"
                    fullWidth
                    disabled={withdrawCountdown > 0}
                    onClick={() => {
                      onConfirmFullWithdraw();
                      onCloseModal();
                      setFeedbackMsg(
                        'Full balance withdrawn. You can restore the demo portfolio anytime.'
                      );
                    }}
                    className="!text-slate-600 hover:!bg-stone-100 tabular-nums"
                  >
                    {withdrawCountdown > 0
                      ? `Withdraw anyway (wait ${withdrawCountdown}s)`
                      : 'Withdraw anyway'}
                  </Button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
