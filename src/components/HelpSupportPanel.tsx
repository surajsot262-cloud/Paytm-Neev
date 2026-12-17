import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  LifeBuoy,
  Send,
  Sparkles,
  Ticket,
  CheckCircle2,
  Clock,
  KeyRound,
  ArrowRight,
  AlertCircle,
  Volume2,
  VolumeX,
  Square,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
} from 'lucide-react';
import { SkeletonShimmer, StreamingText } from '../motion/MotionPrimitives';
import {
  getSavedElevenLabsKey,
  playChatTone,
  saveElevenLabsKey,
  speakChatMessage,
  startVoiceRecognition,
  stopSpeaking,
  unlockSpeechAndSound,
} from '../utils/voiceSpeech';
import { AiVoiceAvatar, type VoiceAvatarMode } from './AiVoiceAvatar';
import {
  MOTION_DURATIONS,
  chipStaggerContainer,
  fadeUpCardVariants,
  staggerContainerVariants,
} from '../motion/tokens';
import { Button } from './ui/Button';
import { Language, SupportTicket } from '../types';
import { SidebarScreenId } from './SideNav';

export interface HelpChatMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source?: 'local-engine' | 'gemini-live';
  timestamp: string;
}

interface Props {
  language: Language;
  tickets: SupportTicket[];
  geminiApiKey: string;
  onChangeGeminiKey: (key: string) => void;
  onAskHelpChat: (
    question: string,
    history?: Array<{ role: 'user' | 'assistant'; text: string }>
  ) => Promise<{
    text: string;
    source: 'local-engine' | 'gemini-live';
  }>;
  onCreateTicket: (input: {
    category: string;
    subject: string;
    description: string;
    priority: 'Normal' | 'Urgent';
  }) => Promise<string>;
  onToggleTicketStatus: (ticketId: string, nextStatus: 'Open' | 'Resolved') => Promise<void>;
  onJumpToScreen: (screen: SidebarScreenId) => void;
  onOpenQrBankModal: () => void;
}

const HELP_SUGGESTIONS = [
  'How do black holes form?',
  'Explain quantum computing simply',
  'Top 5 places to visit in India',
  'How does ₹20 payment invest my ₹80 rest amount?',
  'How do I trade stocks in Trader mode?',
];

const TICKET_CATEGORIES = [
  'UPI Payment / Round-Up Issue',
  'QR Scanner / Bank Account Link',
  'Neev Vault & Gold Split',
  'Stocks Trading Order',
  'Daily Spends & Monthly Targets',
  'Other Question / Bug Report',
];

export const HelpSupportPanel: React.FC<Props> = ({
  language,
  tickets,
  geminiApiKey,
  onChangeGeminiKey,
  onAskHelpChat,
  onCreateTicket,
  onToggleTicketStatus,
  onJumpToScreen,
  onOpenQrBankModal,
}) => {
  const prefersReduced = useReducedMotion();
  const [hasEnvKey, setHasEnvKey] = useState(false);
  const [hasElevenLabsEnvKey, setHasElevenLabsEnvKey] = useState(false);
  const [elevenLabsKeyInput, setElevenLabsKeyInput] = useState(() => getSavedElevenLabsKey());
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(true);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [liveTalkMode, setLiveTalkMode] = useState<boolean>(false);
  const [liveTranscript, setLiveTranscript] = useState<string>('');
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const stopRecRef = useRef<(() => void) | null>(null);
  const liveTalkRef = useRef<boolean>(false);

  useEffect(() => {
    liveTalkRef.current = liveTalkMode;
  }, [liveTalkMode]);
  const [messages, setMessages] = useState<HelpChatMsg[]>([
    {
      id: 'help-welcome',
      role: 'assistant',
      text: 'Hi! I am KoshWealth Universal AI powered by Gemini. Ask me ANYTHING in the world — science, space, history, coding, cricket, recipes, math, world facts — or ask about KoshWealth UPI, stocks, splits & investing via Voice or Text!',
      source: geminiApiKey.trim() ? 'gemini-live' : 'local-engine',
      timestamp: 'Now',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [streamedId, setStreamedId] = useState<string | null>(null);
  const [showKeyInput, setShowKeyInput] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Ticket form state
  const [category, setCategory] = useState(TICKET_CATEGORIES[0]);
  const [priority, setPriority] = useState<'Normal' | 'Urgent'>('Normal');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [ticketError, setTicketError] = useState<string | null>(null);
  const [ticketSuccess, setTicketSuccess] = useState<string | null>(null);
  const [submittingTicket, setSubmittingTicket] = useState(false);

  useEffect(() => {
    fetch('/api/env-status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.hasGeminiEnvKey) setHasEnvKey(true);
        if (d?.hasElevenLabsEnvKey) setHasElevenLabsEnvKey(true);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    return () => {
      stopSpeaking();
      stopRecRef.current?.();
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking]);

  const sendQuestion = useCallback(
    async (qText: string) => {
      const trimmed = qText.trim();
      if (!trimmed || isThinking) return;

      const userMsg: HelpChatMsg = {
        id: `h-u-${Date.now()}`,
        role: 'user',
        text: trimmed,
        timestamp: new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      setMessages((prev) => [...prev, userMsg]);
      setIsThinking(true);

      const recentHistory = messages
        .filter((m) => m.id !== 'help-welcome')
        .slice(-8)
        .map((m) => ({ role: m.role, text: m.text }));
      const res = await onAskHelpChat(trimmed, recentHistory);
      const botId = `h-a-${Date.now()}`;
      const botMsg: HelpChatMsg = {
        id: botId,
        role: 'assistant',
        text: res.text,
        source: res.source,
        timestamp: new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      setStreamedId(botId);
      setMessages((prev) => [...prev, botMsg]);
      setIsThinking(false);
      playChatTone('ai-reply');
      if (voiceEnabled) {
        speakChatMessage(res.text, language, {
          onStart: () => setSpeakingMsgId(botId),
          onEnd: () => {
            setSpeakingMsgId((prev) => (prev === botId ? null : prev));
            if (liveTalkRef.current) {
              window.setTimeout(() => {
                if (liveTalkRef.current) beginVoiceListen();
              }, 350);
            }
          },
        });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isThinking, messages, onAskHelpChat, voiceEnabled, language]
  );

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
        setChatInput('');
        void sendQuestion(spoken);
      },
      onEnd: () => setIsListening(false),
      onError: (reason) => {
        setIsListening(false);
        setLiveTalkMode(false);
        setVoiceNotice(
          reason === 'not-allowed'
            ? 'Microphone permission denied — allow mic access or type your question.'
            : 'Voice input unavailable on this browser — type below (AI Voice reply still works!).'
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
  }, [language, sendQuestion]);

  const avatarMode: VoiceAvatarMode = isListening
    ? 'listening'
    : isThinking
    ? 'thinking'
    : speakingMsgId
    ? 'speaking'
    : 'idle';

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = chatInput;
    unlockSpeechAndSound();
    setChatInput('');
    await sendQuestion(q);
  };

  const handleTicketSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTicketError(null);
    setTicketSuccess(null);
    if (!subject.trim()) {
      setTicketError('Please enter a short subject for your problem or question.');
      return;
    }
    if (!description.trim()) {
      setTicketError('Please describe the problem or question in detail.');
      return;
    }
    setSubmittingTicket(true);
    try {
      const ticketId = await onCreateTicket({
        category,
        subject: subject.trim(),
        description: description.trim(),
        priority,
      });
      setSubject('');
      setDescription('');
      setTicketSuccess(`Ticket ${ticketId} raised and saved to database!`);
    } finally {
      setSubmittingTicket(false);
    }
  };

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-4"
    >
      {/* Top Banner */}
      <motion.div
        variants={fadeUpCardVariants}
        className="rounded-[24px] bg-gradient-to-r from-[#06231B] via-[#0F172A] to-[#0050b3] p-5 text-white shadow-lg flex flex-wrap items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-[#10B981]/20 border border-[#10B981]/40 flex items-center justify-center text-[#10B981]">
            <LifeBuoy className="h-6 w-6" />
          </div>
          <div>
            <h3 className="text-base font-extrabold">Help Center, Tickets &amp; Gemini AI</h3>
            <p className="text-xs text-emerald-100/85">
              Ask our AI chatbox anything about payments or this website, or raise a support ticket
            </p>
          </div>
        </div>

        {/* Quick "How to do this" Jumps */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
          {[
            { label: 'UPI & Scanner', action: () => onJumpToScreen('upi') },
            { label: 'QR & Bank', action: onOpenQrBankModal },
            { label: 'Daily Spends', action: () => onJumpToScreen('spends') },
            { label: 'Stocks Trading', action: () => onJumpToScreen('trader') },
          ].map((btn) => (
            <Button
              key={btn.label}
              variant="secondary"
              size="sm"
              rightIcon={<ArrowRight className="w-4 h-4" />}
              onClick={btn.action}
            >
              {btn.label}
            </Button>
          ))}
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Gemini-Style Help Chatbox */}
        <motion.div
          variants={fadeUpCardVariants}
          className="lg:col-span-6 rounded-[24px] bg-white border border-slate-200/90 shadow-sm overflow-hidden flex flex-col h-[76dvh] min-h-[500px] sm:h-[600px] lg:h-[660px]"
        >
          <div className="bg-[#F6F5F0] px-3.5 sm:px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-[#0F172A] to-[#10B981] text-white flex items-center justify-center shrink-0">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h4 className="text-xs font-extrabold text-[#0F172A] truncate">
                  KoshWealth Universal AI Assistant
                </h4>
                <p className="text-[10px] text-slate-500 truncate">
                  {geminiApiKey.trim() || hasEnvKey
                    ? 'Gemini Live Connected'
                    : 'World Knowledge AI'}{' '}
                  •{' '}
                  {elevenLabsKeyInput.trim() || hasElevenLabsEnvKey
                    ? 'ElevenLabs Voice ON'
                    : 'Indian Voice + Text'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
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
              >
                {voiceEnabled ? 'Sound ON' : 'Muted'}
              </Button>

              <Button
                variant="secondary"
                size="sm"
                leftIcon={<KeyRound className="w-4 h-4" />}
                onClick={() => setShowKeyInput((v) => !v)}
              >
                {geminiApiKey.trim() || hasEnvKey ? 'Gemini ON' : 'Gemini Key'}
              </Button>
            </div>
          </div>

          {/* Animated Talking AI Voice Avatar Stage */}
          <AiVoiceAvatar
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
            <div className="bg-amber-50 border-b border-amber-200 px-4 py-1.5 text-[11px] font-semibold text-amber-800 flex items-center justify-between gap-2">
              <span>{voiceNotice}</span>
              <Button
                variant="ghost"
                size="sm"
                iconOnly
                onClick={() => setVoiceNotice(null)}
                aria-label="Dismiss notice"
              >
                ×
              </Button>
            </div>
          )}

          <AnimatePresence>
            {showKeyInput && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="px-4 py-2.5 bg-emerald-50/80 border-b border-emerald-200 space-y-2"
              >
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="password"
                    value={geminiApiKey}
                    onChange={(e) => onChangeGeminiKey(e.target.value)}
                    placeholder="Paste GEMINI_API_KEY (optional if set in .env)"
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#10B981] focus:outline-none"
                  />
                  <input
                    type="password"
                    value={elevenLabsKeyInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setElevenLabsKeyInput(val);
                      saveElevenLabsKey(val);
                    }}
                    placeholder="Paste ELEVENLABS_API_KEY (optional if set in .env)"
                    className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#10B981] focus:outline-none"
                  />
                </div>
                <p className="text-[10px] text-emerald-900/80 font-semibold">
                  You can also paste <code className="font-mono">ELEVENLABS_API_KEY=</code> directly in{' '}
                  <code className="font-mono">.env</code> and hit Save — no restart required!
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Suggested Questions */}
          <div className="px-4 py-2.5 border-b border-slate-100 bg-white">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Ask anything in the world or about KoshWealth
            </p>
            <motion.div
              variants={chipStaggerContainer}
              initial="hidden"
              animate="visible"
              className="flex flex-wrap gap-1.5"
            >
              {HELP_SUGGESTIONS.map((q) => (
                <Button
                  key={q}
                  variant="secondary"
                  size="sm"
                  disabled={isThinking}
                  onClick={() => void sendQuestion(q)}
                  className="!whitespace-normal !h-auto !min-h-[36px] !py-1.5 text-left"
                >
                  {q}
                </Button>
              ))}
            </motion.div>
          </div>

          {/* Chat Thread */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F6F5F0]/50">
            <AnimatePresence initial={false}>
              {messages.map((m) => (
                <motion.div
                  key={m.id}
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: MOTION_DURATIONS.micro }}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-2xs ${
                      m.role === 'user'
                        ? 'bg-[#0F172A] text-white rounded-br-xs'
                        : 'bg-white text-slate-800 border border-slate-200 rounded-bl-xs'
                    }`}
                  >
                    {m.role === 'assistant' && (
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[9px] font-extrabold text-[#10B981] uppercase">
                          {m.source === 'gemini-live' ? 'Gemini Live AI' : 'Neev AI Help'}
                        </span>
                        <Button
                          variant={speakingMsgId === m.id ? 'danger' : 'secondary'}
                          size="sm"
                          leftIcon={
                            speakingMsgId === m.id ? (
                              <Square className="w-4 h-4 fill-current" />
                            ) : (
                              <Volume2 className="w-4 h-4" />
                            )
                          }
                          onClick={() => {
                            if (speakingMsgId === m.id) {
                              stopSpeaking();
                              setSpeakingMsgId(null);
                            } else {
                              speakChatMessage(m.text, language, {
                                onStart: () => setSpeakingMsgId(m.id),
                                onEnd: () =>
                                  setSpeakingMsgId((prev) => (prev === m.id ? null : prev)),
                              });
                            }
                          }}
                        >
                          {speakingMsgId === m.id ? 'Stop' : 'Voice'}
                        </Button>
                      </div>
                    )}
                    <StreamingText
                      text={m.text}
                      animateStream={m.role === 'assistant' && m.id === streamedId}
                    />
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {isThinking && (
              <div className="flex justify-start">
                <div className="rounded-2xl bg-white border border-slate-200 px-3.5 py-2.5 space-y-1.5 w-52">
                  <div className="flex items-center gap-1">
                    {[0, 1, 2].map((dot) => (
                      <motion.span
                        key={dot}
                        animate={prefersReduced ? {} : { y: [0, -3, 0] }}
                        transition={{ duration: 0.6, repeat: Infinity, delay: dot * 0.14 }}
                        className="h-1.5 w-1.5 rounded-full bg-[#10B981]"
                      />
                    ))}
                    <span className="text-[10px] text-slate-400 ml-1">AI is answering...</span>
                  </div>
                  <SkeletonShimmer className="h-2 w-full rounded-full" />
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Chat Input */}
          <form
            onSubmit={handleChatSubmit}
            className="p-2.5 sm:p-3 pb-[max(0.625rem,env(safe-area-inset-bottom))] bg-white border-t border-slate-200 flex items-center gap-1.5 sm:gap-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask anything in the world (science, history, coding, cricket, finance, UPI)..."
              className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-[#F6F5F0] px-3 py-2.5 text-xs text-slate-900 focus:border-[#10B981] focus:outline-none"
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
              title={isListening ? 'Stop Voice Mic' : 'Talk like a person'}
              aria-label={isListening ? 'Stop Voice Mic' : 'Talk like a person'}
              className={isListening ? 'animate-pulse' : ''}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              iconOnly
              disabled={isThinking || !chatInput.trim()}
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </Button>
          </form>
        </motion.div>

        {/* Right: Raise a Ticket Form + Raised Tickets List */}
        <motion.div
          variants={fadeUpCardVariants}
          className="lg:col-span-6 space-y-4"
        >
          {/* Raise a Support Ticket Card */}
          <form
            onSubmit={handleTicketSubmit}
            className="rounded-[24px] bg-white border border-slate-200/90 p-5 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-extrabold text-[#0F172A] flex items-center gap-1.5">
                <Ticket className="h-4 w-4 text-[#10B981]" />
                Raise a Support Ticket
              </h4>
              <span className="text-[10px] font-bold text-slate-400">Saved in SQLite</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">
                  Problem / Question Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F6F5F0] px-3 py-2 text-xs font-bold text-slate-800"
                >
                  {TICKET_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">
                  Priority
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Normal', 'Urgent'] as const).map((p) => (
                    <Button
                      key={p}
                      variant={
                        priority === p ? (p === 'Urgent' ? 'danger' : 'primary') : 'secondary'
                      }
                      size="sm"
                      fullWidth
                      onClick={() => setPriority(p)}
                    >
                      {p}
                    </Button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Unable to link HDFC bank account / Round-up question"
                className="w-full rounded-xl border border-slate-200 bg-[#F6F5F0] px-3 py-2 text-xs text-slate-900 focus:border-[#10B981] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                Describe Your Problem or Question
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explain what happened or what you want to know..."
                className="w-full rounded-xl border border-slate-200 bg-[#F6F5F0] px-3 py-2 text-xs text-slate-900 focus:border-[#10B981] focus:outline-none resize-none"
              />
            </div>

            {ticketError && (
              <p className="text-[11px] font-bold text-rose-600 flex items-center gap-1">
                <AlertCircle className="h-3.5 w-3.5" />
                {ticketError}
              </p>
            )}

            {ticketSuccess && (
              <p className="text-[11px] font-bold text-[#10B981] flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {ticketSuccess}
              </p>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={submittingTicket}
              className="mt-4"
            >
              {submittingTicket ? 'Submitting Ticket...' : 'Submit Support Ticket'}
            </Button>
          </form>

          {/* My Raised Tickets List */}
          <div className="rounded-[24px] bg-white border border-slate-200/90 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold text-[#0F172A]">
                Your Raised Tickets ({tickets.length})
              </h4>
              <span className="text-[10px] text-slate-400 font-semibold">
                {tickets.filter((t) => t.status === 'Open').length} open
              </span>
            </div>

            <div className="space-y-2.5 max-h-64 overflow-y-auto inspector-scroll pr-1">
              {tickets.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">
                  No tickets raised yet. Submit any problem or question above!
                </p>
              ) : (
                tickets.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-2xl bg-[#F6F5F0] border border-slate-200/80 p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="rounded-md bg-white border border-slate-200 px-1.5 py-0.5 text-[9px] font-mono font-extrabold text-[#0F172A]">
                          {t.id}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[9px] font-extrabold ${
                            t.status === 'Resolved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {t.status}
                        </span>
                        {t.priority === 'Urgent' && (
                          <span className="rounded-full bg-rose-100 text-rose-700 px-2 py-0.5 text-[9px] font-extrabold">
                            Urgent
                          </span>
                        )}
                      </div>
                      <Button
                        variant={t.status === 'Open' ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={() =>
                          void onToggleTicketStatus(
                            t.id,
                            t.status === 'Open' ? 'Resolved' : 'Open'
                          )
                        }
                        className="shrink-0"
                      >
                        {t.status === 'Open' ? 'Mark Resolved ✓' : 'Reopen'}
                      </Button>
                    </div>

                    <p className="text-xs font-extrabold text-slate-900">{t.subject}</p>
                    <p className="text-[11px] text-slate-600">{t.description}</p>
                    <div className="rounded-xl bg-white border border-slate-200/70 p-2 text-[10px] text-[#0F172A]">
                      <strong>AI Support Note:</strong> {t.aiReply}
                    </div>
                    <p className="text-[9px] text-slate-400 flex items-center gap-1">
                      <Clock className="h-2.5 w-2.5" /> {t.category} • {t.timestamp}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
};
