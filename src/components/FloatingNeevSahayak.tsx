import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { Bot, Mic, MicOff, Send, Sparkles, Square, Volume2, VolumeX, X } from 'lucide-react';
import { QUICK_FEAR_PROMPTS } from '../data/presets';
import { SkeletonShimmer, StreamingText } from '../motion/MotionPrimitives';
import {
  speakChatMessage,
  startVoiceRecognition,
  stopSpeaking,
} from '../utils/voiceSpeech';
import {
  MOTION_DURATIONS,
  MOTION_EASINGS,
  MOTION_SPRING,
  buttonMotionProps,
  chipLeftVariants,
  chipStaggerContainer,
  modalBackdropVariants,
  sheetSlideVariants,
} from '../motion/tokens';
import { ChatActionChipId, ChatMessage, Language } from '../types';

interface Props {
  isOpen: boolean;
  onToggleOpen: (open: boolean) => void;
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  messages: ChatMessage[];
  isThinking: boolean;
  hasUnreadNudge: boolean;
  onSendQuestion: (question: string) => Promise<void>;
  onActionChipClick: (chipId: ChatActionChipId) => void;
}

const LANG_PILLS: { id: Language; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'hinglish', label: 'Hinglish' },
  { id: 'kn', label: 'ಕನ್ನಡ' },
];

export const FloatingNeevSahayak: React.FC<Props> = ({
  isOpen,
  onToggleOpen,
  language,
  onChangeLanguage,
  messages,
  isThinking,
  hasUnreadNudge,
  onSendQuestion,
  onActionChipClick,
}) => {
  const prefersReduced = useReducedMotion();
  const [draft, setDraft] = useState('');
  const [streamedId, setStreamedId] = useState<string | null>(null);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(true);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState<boolean>(false);
  const lastSpokenIdRef = useRef<string | null>('welcome-msg');
  const stopRecRef = useRef<(() => void) | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const last = messages[messages.length - 1];
    if (last?.role === 'assistant' && last.id !== 'welcome-msg') {
      setStreamedId(last.id);
      if (isOpen && voiceEnabled && lastSpokenIdRef.current !== last.id) {
        lastSpokenIdRef.current = last.id;
        speakChatMessage(last.text, language, {
          onStart: () => setSpeakingMsgId(last.id),
          onEnd: () => setSpeakingMsgId((prev) => (prev === last.id ? null : prev)),
        });
      }
    }
    if (isOpen) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, messages, isThinking, voiceEnabled, language]);

  useEffect(() => {
    if (!isOpen) {
      stopSpeaking();
      setSpeakingMsgId(null);
      stopRecRef.current?.();
      setIsListening(false);
    }
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = draft.trim();
    if (!q || isThinking) return;
    setDraft('');
    await onSendQuestion(q);
  };

  return (
    <>
      {/* Persistent Bottom-Right Floating Neev Sahayak Button (pulse ring every 4s, stops when opened) */}
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            key="sahayak-fab"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
            whileHover={prefersReduced ? undefined : { scale: 1.05, y: -1.5 }}
            whileTap={{ scale: 0.97 }}
            transition={MOTION_SPRING}
            type="button"
            onClick={() => onToggleOpen(true)}
            aria-label="Ask Neev AI"
            className="absolute bottom-[68px] right-3 z-30 flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#002970] to-[#0044a8] pl-2 pr-3 py-1.5 text-white shadow-[0_10px_25px_-5px_rgba(0,41,112,0.55)] border border-[#00BAF2]/60 cursor-pointer"
          >
            {/* Soft pulse ring every 4s */}
            {!prefersReduced && (
              <motion.span
                animate={{
                  scale: [1, 1.25],
                  opacity: [0.55, 0],
                }}
                transition={{
                  duration: 0.9,
                  repeat: Infinity,
                  repeatDelay: 3.1,
                  ease: MOTION_EASINGS.loop,
                }}
                className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-[#00BAF2]"
              />
            )}
            <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-[#00BAF2] text-[#001d52]">
              <Bot className="h-4 w-4" />
              <span
                className={`absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border border-white ${
                  hasUnreadNudge ? 'bg-amber-400' : 'bg-emerald-400'
                }`}
              />
            </span>
            <span className="text-[11px] font-extrabold tracking-tight">Ask Neev AI</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Sleek Bottom-Sheet Chat Drawer Inside Phone Frame */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="sahayak-backdrop"
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="absolute inset-0 z-40 flex flex-col justify-end bg-slate-950/45 backdrop-blur-[1px]"
          >
            <motion.div
              key="sahayak-sheet"
              variants={sheetSlideVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="rounded-t-[26px] bg-white shadow-2xl border-t border-cyan-200 flex flex-col max-h-[82%]"
            >
              {/* Drawer Header */}
              <div className="bg-gradient-to-r from-[#002970] to-[#003f9e] px-4 py-3 rounded-t-[26px] text-white flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-full bg-[#00BAF2] text-[#001d52] flex items-center justify-center shadow-xs">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-extrabold leading-tight">Neev Sahayak AI</h4>
                    <p className="text-[10px] text-cyan-200">Calm Helper • Zero Jargon</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (voiceEnabled) {
                        stopSpeaking();
                        setSpeakingMsgId(null);
                      }
                      setVoiceEnabled((v) => !v);
                    }}
                    title={voiceEnabled ? 'Mute AI Voice' : 'Enable AI Voice Reply'}
                    className={`rounded-lg px-1.5 py-1 text-[9px] font-extrabold border flex items-center gap-1 cursor-pointer transition ${
                      voiceEnabled
                        ? 'bg-[#00BAF2] text-[#001d52] border-cyan-300'
                        : 'bg-white/10 text-white/80 border-white/20'
                    }`}
                  >
                    {voiceEnabled ? (
                      <Volume2 className="h-3 w-3" />
                    ) : (
                      <VolumeX className="h-3 w-3" />
                    )}
                    <span>{voiceEnabled ? 'Voice' : 'Muted'}</span>
                  </button>
                  <div className="flex rounded-lg bg-white/15 p-0.5 border border-white/15">
                    {LANG_PILLS.map((pill) => (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => onChangeLanguage(pill.id)}
                        className={`relative rounded-md px-1.5 py-0.5 text-[9px] font-bold transition cursor-pointer ${
                          language === pill.id
                            ? 'text-[#001d52]'
                            : 'text-white/85 hover:text-white'
                        }`}
                      >
                        {language === pill.id && (
                          <motion.span
                            layoutId="sahayakLangPill"
                            transition={MOTION_SPRING}
                            className="absolute inset-0 rounded-md bg-[#00BAF2]"
                          />
                        )}
                        <span className="relative z-10">{pill.label}</span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleOpen(false)}
                    aria-label="Close Neev Sahayak"
                    className="rounded-full p-1 text-white/80 hover:bg-white/15 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* One-Tap Suggested Questions (stagger in from left) */}
              <div className="px-3 pt-2.5 pb-1.5 border-b border-slate-100 bg-[#F4F7FE]/70">
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Tap a common question
                </p>
                <motion.div
                  key={`sahayak-chips-${language}`}
                  variants={chipStaggerContainer}
                  initial="hidden"
                  animate="visible"
                  className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1"
                >
                  {QUICK_FEAR_PROMPTS[language].map((prompt) => (
                    <motion.button
                      key={prompt}
                      variants={chipLeftVariants}
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      disabled={isThinking}
                      onClick={() => onSendQuestion(prompt)}
                      className="shrink-0 rounded-full bg-white hover:bg-cyan-50 border border-cyan-200 px-2.5 py-1 text-[10px] font-bold text-[#002970] shadow-2xs transition cursor-pointer"
                    >
                      {prompt}
                    </motion.button>
                  ))}
                </motion.div>
              </div>

              {/* Messages Thread */}
              <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-2.5 bg-[#F4F7FE]/40">
                <AnimatePresence initial={false}>
                  {messages.map((msg) => (
                    <motion.div
                      key={msg.id}
                      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{ duration: MOTION_DURATIONS.micro }}
                      className={`flex flex-col ${
                        msg.role === 'user' ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={`max-w-[86%] rounded-2xl px-3 py-2 text-[11px] leading-relaxed shadow-xs ${
                          msg.role === 'user'
                            ? 'bg-[#002970] text-white rounded-br-xs'
                            : 'bg-white text-slate-800 border border-slate-200/90 rounded-bl-xs'
                        }`}
                      >
                        <StreamingText
                          text={msg.text}
                          animateStream={msg.role === 'assistant' && msg.id === streamedId}
                        />
                        {msg.role === 'assistant' && (
                          <div className="mt-1.5 flex items-center justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                if (speakingMsgId === msg.id) {
                                  stopSpeaking();
                                  setSpeakingMsgId(null);
                                } else {
                                  speakChatMessage(msg.text, language, {
                                    onStart: () => setSpeakingMsgId(msg.id),
                                    onEnd: () =>
                                      setSpeakingMsgId((prev) => (prev === msg.id ? null : prev)),
                                  });
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-md bg-slate-100 hover:bg-cyan-50 px-1.5 py-0.5 text-[9px] font-bold text-[#002970] cursor-pointer"
                            >
                              {speakingMsgId === msg.id ? (
                                <>
                                  <Square className="h-2.5 w-2.5 fill-current text-rose-500" />
                                  Stop
                                </>
                              ) : (
                                <>
                                  <Volume2 className="h-2.5 w-2.5 text-[#00BAF2]" />
                                  Listen
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>

                      {msg.role === 'assistant' && msg.chips && msg.chips.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {msg.chips.map((chip) => (
                            <motion.button
                              {...buttonMotionProps}
                              key={chip.id}
                              type="button"
                              onClick={() => onActionChipClick(chip.id)}
                              className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold border cursor-pointer ${
                                chip.id === 'keep-growing'
                                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                                  : 'bg-cyan-50 hover:bg-cyan-100 text-[#002970] border-cyan-300'
                              }`}
                            >
                              {chip.label}
                            </motion.button>
                          ))}
                        </div>
                      )}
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
                            className="h-1.5 w-1.5 rounded-full bg-[#00BAF2]"
                          />
                        ))}
                        <span className="text-[10px] text-slate-400 ml-1">
                          Neev Sahayak typing...
                        </span>
                      </div>
                      <SkeletonShimmer className="h-2 w-full rounded-full" />
                    </div>
                  </div>
                )}
                <div ref={endRef} />
              </div>

              {/* Chat Composer */}
              <form
                onSubmit={handleSubmit}
                className="p-2.5 bg-white border-t border-slate-200 flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={
                    language === 'hinglish'
                      ? 'Kuch bhi poochein (FD, Gold, Risk)...'
                      : language === 'kn'
                      ? 'ಯಾವುದೇ ಪ್ರಶ್ನೆ ಕೇಳಿ...'
                      : 'Ask Neev Sahayak anything...'
                  }
                  className="flex-1 rounded-xl border border-slate-200 bg-[#F4F7FE] px-3 py-2 text-xs text-slate-800 focus:border-[#00BAF2] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (isListening) {
                      stopRecRef.current?.();
                      setIsListening(false);
                      return;
                    }
                    stopSpeaking();
                    setIsListening(true);
                    const stopFn = startVoiceRecognition(language, {
                      onTranscript: (spoken) => {
                        setDraft(spoken);
                        void onSendQuestion(spoken);
                      },
                      onEnd: () => setIsListening(false),
                      onError: () => setIsListening(false),
                    });
                    if (!stopFn) {
                      setIsListening(false);
                    } else {
                      stopRecRef.current = stopFn;
                    }
                  }}
                  title={isListening ? 'Stop Voice Input' : 'Speak your question'}
                  className={`rounded-xl p-2 border cursor-pointer transition ${
                    isListening
                      ? 'bg-rose-500 text-white border-rose-500 animate-pulse'
                      : 'bg-[#F4F7FE] hover:bg-cyan-50 text-[#002970] border-slate-200'
                  }`}
                >
                  {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
                <motion.button
                  {...buttonMotionProps}
                  type="submit"
                  disabled={isThinking || !draft.trim()}
                  className="rounded-xl bg-[#00BAF2] hover:bg-[#00a6da] disabled:opacity-50 p-2 text-[#001d52] cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                </motion.button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
