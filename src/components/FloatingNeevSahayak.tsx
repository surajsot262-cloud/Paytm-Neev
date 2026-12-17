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
  MOTION_SPRING,
  chipStaggerContainer,
  modalBackdropVariants,
  sheetSlideVariants,
} from '../motion/tokens';
import { ChatActionChipId, ChatMessage, Language } from '../types';
import { Button } from './ui/Button';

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
          <motion.div
            key="sahayak-fab"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
            transition={MOTION_SPRING}
            className="absolute bottom-[74px] right-3 z-30"
          >
            <Button
              variant="primary"
              size="md"
              onClick={() => onToggleOpen(true)}
              aria-label="Ask Neev AI"
              leftIcon={<Bot className="w-4 h-4" />}
              className="rounded-full shadow-lg relative"
            >
              Ask Neev AI
              {hasUnreadNudge && (
                <span className="h-2 w-2 rounded-full bg-amber-400 ring-2 ring-white shrink-0" />
              )}
            </Button>
          </motion.div>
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
              <div className="bg-gradient-to-r from-[#0F172A] to-[#064E3B] px-3.5 py-2.5 rounded-t-[26px] text-white flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-2">
                  <div className="h-7 w-7 rounded-full bg-[#10B981] text-[#06231B] flex items-center justify-center shadow-xs">
                    <Sparkles className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-extrabold leading-tight">Neev Sahayak Universal AI</h4>
                    <p className="text-[9px] text-emerald-200">Ask Anything in the World • Voice &amp; Text</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <Button
                    variant={liveTalkMode || isListening ? 'danger' : 'primary'}
                    size="sm"
                    leftIcon={
                      liveTalkMode || isListening ? (
                        <PhoneOff className="w-4 h-4" />
                      ) : (
                        <PhoneCall className="w-4 h-4" />
                      )
                    }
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
                  >
                    {liveTalkMode || isListening ? 'End Talk' : 'Talk Live'}
                  </Button>

                  <Button
                    variant={voiceEnabled ? 'primary' : 'secondary'}
                    size="sm"
                    leftIcon={
                      voiceEnabled ? (
                        <Volume2 className="w-4 h-4" />
                      ) : (
                        <VolumeX className="w-4 h-4" />
                      )
                    }
                    onClick={() => {
                      unlockSpeechAndSound();
                      if (voiceEnabled) {
                        stopSpeaking();
                        setSpeakingMsgId(null);
                      }
                      setVoiceEnabled((v) => !v);
                    }}
                    title={voiceEnabled ? 'Mute AI Voice' : 'Enable AI Voice Reply'}
                  >
                    {voiceEnabled ? 'Sound' : 'Muted'}
                  </Button>
                  <div className="flex rounded-xl bg-white/15 p-0.5 border border-white/15 gap-0.5">
                    {LANG_PILLS.map((pill) => (
                      <Button
                        key={pill.id}
                        variant={language === pill.id ? 'primary' : 'ghost'}
                        size="sm"
                        onClick={() => onChangeLanguage(pill.id)}
                        className={language === pill.id ? '' : '!text-white hover:!bg-white/15'}
                      >
                        {pill.label}
                      </Button>
                    ))}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    iconOnly
                    onClick={() => onToggleOpen(false)}
                    aria-label="Close Neev Sahayak"
                    className="!text-white hover:!bg-white/15"
                  >
                    <X className="w-4 h-4" />
                  </Button>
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
                  <Button
                    variant="ghost"
                    size="sm"
                    iconOnly
                    onClick={() => setVoiceNotice(null)}
                    aria-label="Dismiss notice"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              )}

              {/* One-Tap Suggested Questions (stagger in from left) */}
              <div className="px-3 pt-2.5 pb-1.5 border-b border-slate-100 bg-[#F6F5F0]/70">
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Ask anything in the world or tap a quick prompt
                </p>
                <motion.div
                  key={`sahayak-chips-${language}`}
                  variants={chipStaggerContainer}
                  initial="hidden"
                  animate="visible"
                  className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1"
                >
                  {[
                    ...QUICK_FEAR_PROMPTS[language],
                    ...(language === 'en'
                      ? ['How do black holes form?', 'Explain AI in simple words', 'Who won the 2011 World Cup?']
                      : []),
                  ].map((prompt) => (
                    <Button
                      key={prompt}
                      variant="secondary"
                      size="sm"
                      disabled={isThinking}
                      onClick={() => onSendQuestion(prompt)}
                      className="shrink-0"
                    >
                      {prompt}
                    </Button>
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
                          <div className="mt-2 flex items-center justify-end">
                            <Button
                              variant={speakingMsgId === msg.id ? 'danger' : 'secondary'}
                              size="sm"
                              leftIcon={
                                speakingMsgId === msg.id ? (
                                  <Square className="w-4 h-4 fill-current" />
                                ) : (
                                  <Volume2 className="w-4 h-4" />
                                )
                              }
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
                            >
                              {speakingMsgId === msg.id ? 'Stop' : 'Listen'}
                            </Button>
                          </div>
                        )}
                      </div>

                      {msg.role === 'assistant' && msg.chips && msg.chips.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {msg.chips.map((chip) => (
                            <Button
                              key={chip.id}
                              variant={chip.id === 'keep-growing' ? 'primary' : 'secondary'}
                              size="sm"
                              onClick={() => onActionChipClick(chip.id)}
                            >
                              {chip.label}
                            </Button>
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
                      ? 'Duniya ka koi bhi sawaal poochein ya Mic dabayein...'
                      : language === 'kn'
                      ? 'ಜಗತ್ತಿನ ಯಾವುದೇ ವಿಷಯ ಕೇಳಿ ಅಥವಾ ಮಾತಾಡಿ...'
                      : 'Ask anything in the world or tap Mic to talk...'
                  }
                  className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-[#F6F5F0] px-3 py-2 text-xs text-slate-800 focus:border-[#10B981] focus:outline-none"
                />
                <Button
                  variant={isListening ? 'danger' : 'secondary'}
                  size="md"
                  iconOnly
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
                  aria-label={isListening ? 'Stop Voice Input' : 'Talk like a person'}
                  className={isListening ? 'animate-pulse' : ''}
                >
                  {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  iconOnly
                  disabled={isThinking || !draft.trim()}
                  aria-label="Send message"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
