import type { Language } from '../types';

export function isSpeechOutputSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function'
  );
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const Ctor = w.AudioContext || w.webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

/**
 * Unlocks Web Audio & iOS Safari/Android Chrome speechSynthesis inside a user click gesture
 * so async AI responses can speak immediately when returned.
 */
export function unlockSpeechAndSound(): void {
  const ctx = getAudioContext();
  if (ctx) {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.02);
    } catch {
      // ignore unlock errors
    }
  }
  if (isSpeechOutputSupported()) {
    try {
      window.speechSynthesis.resume();
    } catch {
      // ignore resume errors
    }
  }
}

/**
 * Plays crisp synthesized sound-effects (zero external audio files needed)
 */
export function playChatTone(kind: 'listen-start' | 'ai-reply' | 'mic-stop'): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';

    if (kind === 'listen-start') {
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(780, now + 0.11);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (kind === 'ai-reply') {
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    } else {
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.1);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    }
  } catch {
    // ignore audio synth errors
  }
}

/**
 * Plays a crisp metallic coin-spin initiation ping when payment processing starts.
 */
export function playPaymentProcessingSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();
    const overGain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1174.66, now); // D6
    osc.frequency.exponentialRampToValueAtTime(1567.98, now + 0.06); // G6

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(2349.32, now); // D7 metallic shimmer
    overtone.frequency.exponentialRampToValueAtTime(3135.96, now + 0.06);

    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    overGain.gain.setValueAtTime(0.02, now);
    overGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    overtone.connect(overGain);
    gain.connect(ctx.destination);
    overGain.connect(ctx.destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.12);
    overtone.stop(now + 0.1);
  } catch {
    // ignore audio synth errors
  }
}

/**
 * Synthesizes a realistic metallic coin-drop / coin-generated "ting-clink" sound effect.
 * Uses classic dual-tone metallic partials (B5/E6/B6 + subtle bounce harmonic) without any voice speech.
 */
export function playCoinGeneratedSound(coinCount = 2): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const hits = Math.max(1, Math.min(4, Math.round(coinCount)));

    for (let i = 0; i < hits; i += 1) {
      const start = now + i * 0.085;
      // Slight upward pitch variation per coin so multiple coins feel alive
      const pitchShift = 1 + i * 0.06;

      // Primary coin strike partial (~1975 Hz B6)
      const primary = ctx.createOscillator();
      const primaryGain = ctx.createGain();
      primary.type = 'sine';
      primary.frequency.setValueAtTime(987.77 * pitchShift, start); // B5
      primary.frequency.setValueAtTime(1318.51 * pitchShift, start + 0.045); // E6 classic coin leap
      primaryGain.gain.setValueAtTime(0.001, start);
      primaryGain.gain.exponentialRampToValueAtTime(0.11, start + 0.008);
      primaryGain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      primary.connect(primaryGain);
      primaryGain.connect(ctx.destination);
      primary.start(start);
      primary.stop(start + 0.26);

      // Metallic bell overtone (~2637 Hz E7 -> ~3951 Hz B7)
      const shimmer = ctx.createOscillator();
      const shimmerGain = ctx.createGain();
      shimmer.type = 'triangle';
      shimmer.frequency.setValueAtTime(2637.02 * pitchShift, start);
      shimmer.frequency.exponentialRampToValueAtTime(3135.96 * pitchShift, start + 0.05);
      shimmerGain.gain.setValueAtTime(0.001, start);
      shimmerGain.gain.exponentialRampToValueAtTime(0.045, start + 0.006);
      shimmerGain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
      shimmer.connect(shimmerGain);
      shimmerGain.connect(ctx.destination);
      shimmer.start(start);
      shimmer.stop(start + 0.18);
    }
  } catch {
    // ignore audio synth errors
  }
}

/**
 * Plays a short UPI success chime followed by a crisp coin-generated clink effect (no AI speech).
 */
export function playPaymentSuccessSound(opts?: {
  totalPaid?: number;
  sweptAmount?: number;
  merchant?: string;
  announceVoice?: boolean;
  language?: Language;
}): void {
  const ctx = getAudioContext();
  if (ctx) {
    try {
      const now = ctx.currentTime;
      // Fast 2-note confirmation ding (G5 -> D6) before coin clinks drop in
      const confirmDing = [
        { freq: 783.99, offset: 0, dur: 0.11, peak: 0.085 },
        { freq: 1174.66, offset: 0.07, dur: 0.14, peak: 0.095 },
      ];
      confirmDing.forEach(({ freq, offset, dur, peak }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + offset);
        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.exponentialRampToValueAtTime(peak, now + offset + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + dur + 0.02);
      });
    } catch {
      // ignore synth errors
    }
  }

  // Follow right after the short confirmation ding (~140ms) with crisp metallic coin-generated clinks
  const coinDrops = opts?.sweptAmount && opts.sweptAmount > 0 ? 3 : 2;
  if (typeof window !== 'undefined') {
    window.setTimeout(() => {
      playCoinGeneratedSound(coinDrops);
    }, 135);
  }
}

export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore speech cancel errors
  }
}

export function sanitizeTextForSpeech(raw: string): string {
  return raw
    .replace(/₹/g, 'rupees ')
    .replace(/---+/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$|\$[^$]*\$/g, ' ')
    .replace(/[→•●▪]/g, ', ')
    .replace(/[*_`#>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const INDIAN_VOICE_NAME_HINTS = [
  'rishi',
  'veena',
  'lekha',
  'neerja',
  'prabhat',
  'ravi',
  'heera',
  'sangeeta',
  'isha',
  'kavya',
  'india',
  'indian',
  'हिन्दी',
  'hindi',
  'kannada',
  'ಕನ್ನಡ',
];

export interface VoiceLike {
  name: string;
  lang: string;
}

/**
 * Strictly prioritizes Indian voices (en-IN / hi-IN / kn-IN / *-IN) before any fallback
 * so the assistant always speaks with an authentic Indian accent when available on OS/browser.
 */
export function pickBestIndianVoice<T extends VoiceLike>(
  voices: T[],
  language: Language = 'en'
): T | undefined {
  if (!voices || voices.length === 0) return undefined;
  const norm = (v: T) => ({
    voice: v,
    lang: (v.lang || '').toLowerCase().replace('_', '-'),
    name: (v.name || '').toLowerCase(),
  });
  const list = voices.map(norm);

  const isIndianLocale = (item: ReturnType<typeof norm>) =>
    item.lang.endsWith('-in') ||
    item.lang === 'en-in' ||
    item.lang === 'hi-in' ||
    item.lang === 'kn-in' ||
    INDIAN_VOICE_NAME_HINTS.some((hint) => item.name.includes(hint));

  if (language === 'kn') {
    const kn =
      list.find((v) => v.lang.startsWith('kn-in') || v.lang === 'kn') ||
      list.find((v) => v.lang === 'en-in') ||
      list.find(isIndianLocale);
    if (kn) return kn.voice;
  }

  if (language === 'hinglish') {
    const hiOrEnIn =
      list.find((v) => v.lang === 'hi-in' && v.name.includes('google')) ||
      list.find((v) => v.lang === 'en-in' && v.name.includes('google')) ||
      list.find((v) => v.lang === 'hi-in') ||
      list.find((v) => v.lang === 'en-in') ||
      list.find(isIndianLocale);
    if (hiOrEnIn) return hiOrEnIn.voice;
  }

  // English -> strictly Indian English (en-IN) first, then any *-IN voice
  const enIn =
    list.find((v) => v.lang === 'en-in' && (v.name.includes('rishi') || v.name.includes('veena'))) ||
    list.find((v) => v.lang === 'en-in' && v.name.includes('google')) ||
    list.find((v) => v.lang === 'en-in') ||
    list.find((v) => v.lang.startsWith('en') && isIndianLocale(v)) ||
    list.find(isIndianLocale);
  if (enIn) return enIn.voice;

  return list.find((v) => v.lang.startsWith('en'))?.voice || voices[0];
}

export function getIndianVoiceBadge(language: Language = 'en'): string {
  if (!isSpeechOutputSupported()) {
    return language === 'kn' ? 'Indian (kn-IN)' : 'Indian (en-IN)';
  }
  const voices = window.speechSynthesis.getVoices();
  const picked = pickBestIndianVoice(voices, language);
  if (picked) {
    const shortName = picked.name.split(' ')[0].replace(/[^a-zA-Z0-9\u0900-\u097F\u0C80-\u0CFF]/g, '');
    return `Indian Voice • ${shortName || picked.lang}`;
  }
  return language === 'kn' ? 'Indian Voice (kn-IN)' : 'Indian Voice (en-IN)';
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', () => {
      window.speechSynthesis.getVoices();
    });
  } catch {
    // ignore preload errors
  }
}

export function speakChatMessage(
  text: string,
  language: Language = 'en',
  callbacks?: {
    onStart?: () => void;
    onEnd?: () => void;
  }
): boolean {
  if (!isSpeechOutputSupported()) {
    callbacks?.onEnd?.();
    return false;
  }
  const clean = sanitizeTextForSpeech(text);
  if (!clean) {
    callbacks?.onEnd?.();
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(clean);
    const voices = window.speechSynthesis.getVoices();
    const preferred = pickBestIndianVoice(voices, language);

    if (preferred) {
      utterance.voice = preferred;
      utterance.lang = preferred.lang || (language === 'kn' ? 'kn-IN' : 'en-IN');
    } else {
      utterance.lang =
        language === 'kn' ? 'kn-IN' : language === 'hinglish' ? 'hi-IN' : 'en-IN';
    }
    utterance.rate = 0.98;
    utterance.pitch = 1.03;

    let ended = false;
    const finish = () => {
      if (ended) return;
      ended = true;
      callbacks?.onEnd?.();
    };

    utterance.onstart = () => callbacks?.onStart?.();
    utterance.onend = finish;
    utterance.onerror = finish;

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    callbacks?.onEnd?.();
    return false;
  }
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal?: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev?: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function isVoiceInputSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function startVoiceRecognition(
  language: Language,
  handlers: {
    onInterim?: (text: string) => void;
    onTranscript: (text: string) => void;
    onEnd?: () => void;
    onError?: (reason?: string) => void;
  }
): (() => void) | null {
  if (!isVoiceInputSupported()) return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return null;

  try {
    const rec = new Ctor();
    rec.lang = language === 'kn' ? 'kn-IN' : 'en-IN';
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    let finalSpoken = '';
    let submitted = false;

    rec.onresult = (event) => {
      let interim = '';
      let complete = '';
      for (let i = 0; i < event.results.length; i += 1) {
        const res = event.results[i];
        const part = res?.[0]?.transcript || '';
        if (res.isFinal) {
          complete += `${part} `;
        } else {
          interim += part;
        }
      }
      const trimmedComplete = complete.trim();
      const preview = (trimmedComplete || interim).trim();
      if (preview) {
        finalSpoken = preview;
        handlers.onInterim?.(preview);
      }
      if (trimmedComplete && !submitted) {
        submitted = true;
        handlers.onTranscript(trimmedComplete);
      }
    };

    rec.onerror = (ev) => {
      handlers.onError?.(ev?.error || 'mic-error');
      handlers.onEnd?.();
    };

    rec.onend = () => {
      if (finalSpoken && !submitted) {
        submitted = true;
        handlers.onTranscript(finalSpoken);
      }
      handlers.onEnd?.();
    };

    rec.start();
    return () => {
      try {
        rec.stop();
      } catch {
        // ignore stop errors
      }
    };
  } catch {
    handlers.onError?.('mic-start-failed');
    handlers.onEnd?.();
    return null;
  }
}
