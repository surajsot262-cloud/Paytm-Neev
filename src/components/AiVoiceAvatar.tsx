import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Mic, Sparkles, Volume2 } from 'lucide-react';
import { MOTION_SPRING } from '../motion/tokens';
import type { Language } from '../types';
import { getIndianVoiceBadge } from '../utils/voiceSpeech';

export type VoiceAvatarMode = 'idle' | 'listening' | 'thinking' | 'speaking';

interface Props {
  mode: VoiceAvatarMode;
  language?: Language;
  liveModeActive?: boolean;
  liveTranscript?: string;
  compact?: boolean;
  onStopSpeaking?: () => void;
}

const BAR_PHASES = [0.45, 0.95, 0.65, 1.0, 0.55];

export const AiVoiceAvatar: React.FC<Props> = ({
  mode,
  language = 'en',
  liveModeActive = false,
  liveTranscript = '',
  compact = false,
  onStopSpeaking,
}) => {
  const prefersReduced = useReducedMotion();

  const statusTitle =
    mode === 'listening'
      ? 'Listening... Talk naturally like a person'
      : mode === 'thinking'
      ? 'Gemini AI is thinking...'
      : mode === 'speaking'
      ? 'Neev AI is speaking aloud...'
      : liveModeActive
      ? 'Live Voice Chat Ready'
      : 'Voice + Text Assistant';

  const statusColor =
    mode === 'listening'
      ? 'from-rose-500/15 via-cyan-50 to-white border-rose-300'
      : mode === 'speaking'
      ? 'from-[#10B981]/20 via-cyan-50 to-emerald-50 border-[#10B981]'
      : mode === 'thinking'
      ? 'from-indigo-50 via-cyan-50 to-white border-emerald-300'
      : 'from-[#F6F5F0] to-white border-slate-200';

  return (
    <motion.div
      layout
      transition={MOTION_SPRING}
      className={`bg-gradient-to-r ${statusColor} border-b ${
        compact ? 'px-3 py-2' : 'px-4 py-2.5'
      } flex items-center justify-between gap-2.5`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {/* Animated AI Talking Character Orb */}
        <div className="relative flex h-10 w-10 shrink-0 items-center justify-center">
          {(mode === 'speaking' || mode === 'listening') && !prefersReduced && (
            <>
              <motion.span
                animate={{ scale: [1, 1.48], opacity: [0.55, 0] }}
                transition={{ duration: 1.15, repeat: Infinity, ease: 'easeOut' }}
                className={`absolute inset-0 rounded-full ${
                  mode === 'listening' ? 'bg-rose-400/50' : 'bg-[#10B981]/55'
                }`}
              />
              <motion.span
                animate={{ scale: [1, 1.28], opacity: [0.65, 0] }}
                transition={{
                  duration: 1.15,
                  delay: 0.35,
                  repeat: Infinity,
                  ease: 'easeOut',
                }}
                className={`absolute inset-0 rounded-full ${
                  mode === 'listening' ? 'bg-rose-500/40' : 'bg-emerald-400/45'
                }`}
              />
            </>
          )}

          {mode === 'thinking' && !prefersReduced && (
            <motion.span
              animate={{ rotate: 360 }}
              transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-0 rounded-full border-2 border-[#10B981]/30 border-t-[#0F172A]"
            />
          )}

          {/* Avatar Face */}
          <motion.div
            animate={
              prefersReduced
                ? undefined
                : mode === 'speaking'
                ? { scale: [1, 1.07, 0.98, 1.05, 1] }
                : mode === 'listening'
                ? { scale: [1, 1.06, 1] }
                : { scale: 1 }
            }
            transition={{ duration: 0.55, repeat: mode === 'speaking' || mode === 'listening' ? Infinity : 0 }}
            className={`relative z-10 flex h-9 w-9 flex-col items-center justify-center rounded-full shadow-sm ${
              mode === 'listening'
                ? 'bg-gradient-to-br from-rose-500 to-rose-600 text-white'
                : 'bg-gradient-to-br from-[#0F172A] to-[#0055c4] text-[#10B981]'
            }`}
          >
            {/* Eyes */}
            <div className="flex items-center gap-1.5">
              <motion.span
                animate={prefersReduced ? undefined : { scaleY: [1, 1, 0.15, 1] }}
                transition={{ duration: 3.4, repeat: Infinity, times: [0, 0.92, 0.96, 1] }}
                className="h-1.5 w-1.5 rounded-full bg-white"
              />
              <motion.span
                animate={prefersReduced ? undefined : { scaleY: [1, 1, 0.15, 1] }}
                transition={{ duration: 3.4, repeat: Infinity, times: [0, 0.92, 0.96, 1] }}
                className="h-1.5 w-1.5 rounded-full bg-white"
              />
            </div>

            {/* Animated Talking Mouth / Smile */}
            {mode === 'speaking' && !prefersReduced ? (
              <motion.span
                animate={{ scaleY: [0.4, 1.45, 0.55, 1.35, 0.45], scaleX: [1, 0.88, 1.08, 0.9, 1] }}
                transition={{ duration: 0.36, repeat: Infinity, ease: 'easeInOut' }}
                className="mt-1 h-1.5 w-3 rounded-full bg-[#10B981]"
              />
            ) : mode === 'listening' ? (
              <Mic className="mt-0.5 h-2.5 w-2.5 text-white" />
            ) : (
              <span className="mt-1 h-1 w-2.5 rounded-full bg-[#10B981]/85" />
            )}
          </motion.div>
        </div>

        {/* Live Status & Interim Transcript */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            {mode === 'speaking' ? (
              <Volume2 className="h-3 w-3 text-[#10B981] shrink-0" />
            ) : mode === 'listening' ? (
              <Mic className="h-3 w-3 text-rose-500 shrink-0" />
            ) : (
              <Sparkles className="h-3 w-3 text-[#10B981] shrink-0" />
            )}
            <p className="text-[11px] font-extrabold text-[#0F172A] truncate">{statusTitle}</p>
          </div>
          <p className="text-[10px] text-slate-500 truncate">
            {liveTranscript
              ? `"${liveTranscript}"`
              : mode === 'speaking'
              ? `${getIndianVoiceBadge(language)} • Speaking aloud`
              : liveModeActive
              ? `${getIndianVoiceBadge(language)} • Speak anytime`
              : `${getIndianVoiceBadge(language)} • Ask about app & investments`}
          </p>
        </div>
      </div>

      {/* Dancing Equalizer Soundwave Bars */}
      <div className="flex items-center gap-2 shrink-0">
        {(mode === 'speaking' || mode === 'listening') && (
          <div className="flex items-end gap-0.5 h-5" aria-hidden="true">
            {BAR_PHASES.map((peak, i) => (
              <motion.span
                key={i}
                animate={
                  prefersReduced
                    ? { scaleY: 0.6 }
                    : { scaleY: [0.3, peak, 0.35, peak * 0.8, 0.3] }
                }
                transition={{
                  duration: 0.55,
                  repeat: Infinity,
                  delay: i * 0.08,
                  ease: 'easeInOut',
                }}
                style={{ transformOrigin: 'bottom' }}
                className={`w-1 h-4 rounded-full ${
                  mode === 'listening' ? 'bg-rose-500' : 'bg-[#10B981]'
                }`}
              />
            ))}
          </div>
        )}

        {mode === 'speaking' && onStopSpeaking && (
          <button
            type="button"
            onClick={onStopSpeaking}
            className="rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 px-2 py-1 text-[10px] font-extrabold text-rose-700 cursor-pointer"
          >
            Stop
          </button>
        )}
      </div>
    </motion.div>
  );
};
