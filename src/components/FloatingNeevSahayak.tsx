import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Bot,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { QUICK_FEAR_PROMPTS } from '../data/presets';
import { SkeletonShimmer, StreamingText } from '../motion/MotionPrimitives';
import {
  playChatTone,
  speakChatMessage,
  startVoiceRecognition,
  stopSpeaking,
  unlockSpeechAndSound,
} from '../utils/voiceSpeech';
import { AiVoiceAvatar, type VoiceAvatarMode } from './AiVoiceAvatar';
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
  const [liveTalkMode, setLiveTalkMode] = useState<boolean>(false);
  const [liveTranscript, setLiveTranscript] = useState<string>('');
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const lastSpokenIdRef = useRef<string | null>('welcome-msg');
  const stopRecRef = useRef<(() => void) | null>(null);
  const liveTalkRef = useRef<boolean>(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    liveTalkRef.current = liveTalkMode;
  }, [liveTalkMode]);

  const beginVoiceListen = useCallback(() => {
    stopSpeaking();
    setSpeakingMsgId(null);
    setVoiceNotice(null);
    setLiveTranscript('');
    unlockSpeechAndSound();
    playChatTone('listen-start');
    setIsListening(true);

    const stopFn = startVoiceRecognition(language, {
      onInterim: (partial) => setLiveTranscript(partial),
      onTranscript: (spoken) => {
        setLiveTranscript('');
        setDraft('');
        void onSendQuestion(spoken);
      },
      onEnd: () => setIsListening(false),
      onError: (reason) => {
        setIsListening(false);
        setLiveTalkMode(false);
        setVoiceNotice(
          reason === 'not-allowed'
            ? 'Microphone permission denied — allow mic access or type below.'
            : 'Voice input unavailable on this browser — use text below (Voice reply still works!).'
        );
      },
    });
    if (!stopFn) {
      setIsListening(false);
      setLiveTalkMode(false);
      setVoiceNotice('Voice microphone unsupported here — type your question below.');
    } else {
      stopRecRef.current = stopFn;
    }
  }, [language, onSendQuestion]);

  useEffect(() => {
    const last = messages[messages.length - 1];
    if (last?.role === 'assistant' && last.id !== 'welcome-msg') {
      setStreamedId(last.id);
      if (isOpen && lastSpokenIdRef.current !== last.id) {
        lastSpokenIdRef.current = last.id;
        playChatTone('ai-reply');
        if (voiceEnabled) {
          speakChatMessage(last.text, language, {
            onStart: () => setSpeakingMsgId(last.id),
            onEnd: () => {
              setSpeakingMsgId((prev) => (prev === last.id ? null : prev));
              if (liveTalkRef.current && isOpen) {
                window.setTimeout(() => {
                  if (liveTalkRef.current) beginVoiceListen();
                }, 350);
              }
            },
          });
        }
      }
    }
    if (isOpen) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, messages, isThinking, voiceEnabled, language, beginVoiceListen]);

  useEffect(() => {
    if (!isOpen) {
      stopSpeaking();
      setSpeakingMsgId(null);
      stopRecRef.current?.();
      setIsListening(false);
      setLiveTalkMode(false);
      setLiveTranscript('');
    }
  }, [isOpen]);

  const avatarMode: VoiceAvatarMode = isListening
    ? 'listening'
    : isThinking
    ? 'thinking'
    : speakingMsgId
    ? 'speaking'
    : 'idle';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = draft.trim();
    if (!q || isThinking) return;
    unlockSpeechAndSound();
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
            className="absolute bottom-[68px] right-3 z-30 flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#0F172A] to-[#064E3B] pl-2 pr-3 py-1.5 text-white shadow-[0_10px_25px_-5px_rgba(0,41,112,0.55)] border border-[#10B981]/60 cursor-pointer"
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
                className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-[#10B981]"
              />
            )}
            <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-[#10B981] text-[#06231B]">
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
              className="rounded-t-[26px] bg-white shadow-2xl border-t border-emerald-200 flex flex-col max-h-[88%] sm:max-h-[84%]"
            >
              {/* Drawer Header */}
              <div className="bg-gradient-to-r from-[#0F172A] to-[#003f9e] px-3.5 py-2.5 rounded-t-[26px] text-white flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-2">
                  <div className="h-7 w-7 rounded-full bg-[#10B981] text-[#06231B] flex items-center justify-center shadow-xs">
                    <Sparkles className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-extrabold leading-tight">Neev Sahayak AI</h4>
                    <p className="text-[9px] text-emerald-200">Gemini Voice &amp; Text Chat</p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (liveTalkMode || isListening) {
                        setLiveTalkMode(false);
                        stopRecRef.current?.();
                        setIsListening(false);
                        playChatTone('mic-stop');
                      } else {
                        setVoiceEnabled(true);
                        setLiveTalkMode(true);
                        beginVoiceListen();
                      }
                    }}
                    className={`rounded-lg px-2 py-1 text-[9px] font-extrabold border flex items-center gap-1 cursor-pointer transition ${
                      liveTalkMode || isListening
                        ? 'bg-rose-500 text-white border-rose-300'
                        : 'bg-emerald-500 text-white border-emerald-300'
                    }`}
                  >
                    {liveTalkMode || isListening ? (
                      <>
                        <PhoneOff className="h-3 w-3" />
                        <span>End Talk</span>
                      </>
                    ) : (
                      <>
                        <PhoneCall className="h-3 w-3" />
                        <span>Talk Live</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      unlockSpeechAndSound();
                      if (voiceEnabled) {
                        stopSpeaking();
                        setSpeakingMsgId(null);
                      }
                      setVoiceEnabled((v) => !v);
                    }}
                    title={voiceEnabled ? 'Mute AI Voice' : 'Enable AI Voice Reply'}
                    className={`rounded-lg px-1.5 py-1 text-[9px] font-extrabold border flex items-center gap-1 cursor-pointer transition ${
                      voiceEnabled
                        ? 'bg-[#10B981] text-[#06231B] border-emerald-300'
                        : 'bg-white/10 text-white/80 border-white/20'
                    }`}
                  >
                    {voiceEnabled ? (
                      <Volume2 className="h-3 w-3" />
                    ) : (
                      <VolumeX className="h-3 w-3" />
                    )}
                    <span>{voiceEnabled ? 'Sound' : 'Muted'}</span>
                  </button>
                  <div className="flex rounded-lg bg-white/15 p-0.5 border border-white/15">
                    {LANG_PILLS.map((pill) => (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => onChangeLanguage(pill.id)}
                        className={`relative rounded-md px-1.5 py-0.5 text-[9px] font-bold transition cursor-pointer ${
                          language === pill.id
                            ? 'text-[#06231B]'
                            : 'text-white/85 hover:text-white'
                        }`}
                      >
                        {language === pill.id && (
                          <motion.span
                            layoutId="sahayakLangPill"
                            transition={MOTION_SPRING}
                            className="absolute inset-0 rounded-md bg-[#10B981]"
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

              {/* Animated Talking AI Voice Stage */}
              <AiVoiceAvatar
                compact
                mode={avatarMode}
                language={language}
                liveModeActive={liveTalkMode}
                liveTranscript={liveTranscript}
                onStopSpeaking={() => {
                  stopSpeaking();
                  setSpeakingMsgId(null);
                }}
              />

              {voiceNotice && (
                <div className="bg-amber-50 border-b border-amber-200 px-3 py-1.5 text-[10px] font-semibold text-amber-800 flex items-center justify-between gap-2">
                  <span>{voiceNotice}</span>
                  <button
                    type="button"
                    onClick={() => setVoiceNotice(null)}
                    className="font-extrabold cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              )}

              {/* One-Tap Suggested Questions (stagger in from left) */}
              <div className="px-3 pt-2.5 pb-1.5 border-b border-slate-100 bg-[#F6F5F0]/70">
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
                      className="shrink-0 rounded-full bg-white hover:bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[10px] font-bold text-[#0F172A] shadow-2xs transition cursor-pointer"
                    >
                      {prompt}
                    </motion.button>
                  ))}
                </motion.div>
              </div>

              {/* Messages Thread */}
              <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-2.5 bg-[#F6F5F0]/40">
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
                            ? 'bg-[#0F172A] text-white rounded-br-xs'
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
                              className="inline-flex items-center gap-1 rounded-md bg-slate-100 hover:bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold text-[#0F172A] cursor-pointer"
                            >
                              {speakingMsgId === msg.id ? (
                                <>
                                  <Square className="h-2.5 w-2.5 fill-current text-rose-500" />
                                  Stop
                                </>
                              ) : (
                                <>
                                  <Volume2 className="h-2.5 w-2.5 text-[#10B981]" />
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
                                  : 'bg-emerald-50 hover:bg-cyan-100 text-[#0F172A] border-emerald-300'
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
                            className="h-1.5 w-1.5 rounded-full bg-[#10B981]"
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
                className="p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] bg-white border-t border-slate-200 flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={
                    language === 'hinglish'
                      ? 'Kuch bhi poochein ya Mic dabayein...'
                      : language === 'kn'
                      ? 'ಯಾವುದೇ ಪ್ರಶ್ನೆ ಕೇಳಿ ಅಥವಾ ಮಾತಾಡಿ...'
                      : 'Ask anything or tap Mic to talk...'
                  }
                  className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-[#F6F5F0] px-3 py-2 text-xs text-slate-800 focus:border-[#10B981] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (isListening) {
                      setLiveTalkMode(false);
                      stopRecRef.current?.();
                      setIsListening(false);
                      playChatTone('mic-stop');
                      return;
                    }
                    beginVoiceListen();
                  }}
                  title={isListening ? 'Stop Voice Input' : 'Talk like a person'}
                  className={`rounded-xl p-2 border cursor-pointer transition shrink-0 ${
                    isListening
                      ? 'bg-rose-500 text-white border-rose-500 animate-pulse'
                      : 'bg-[#F6F5F0] hover:bg-emerald-50 text-[#0F172A] border-slate-200'
                  }`}
                >
                  {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
                <motion.button
                  {...buttonMotionProps}
                  type="submit"
                  disabled={isThinking || !draft.trim()}
                  className="rounded-xl bg-[#10B981] hover:bg-[#059669] disabled:opacity-50 p-2 text-[#06231B] cursor-pointer"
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
