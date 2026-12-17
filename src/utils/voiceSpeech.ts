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
 * Plays warm, studio-crafted dual-harmonic sound-effects for chat & mic cues.
 */
export function playChatTone(kind: 'listen-start' | 'ai-reply' | 'mic-stop'): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const playNote = (
      freq: number,
      startOffset: number,
      dur: number,
      peak: number,
      type: OscillatorType = 'sine'
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(peak, now + startOffset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + dur + 0.02);
    };

    if (kind === 'listen-start') {
      // Bright conversational wake chime (C6 -> E6)
      playNote(1046.5, 0, 0.11, 0.055, 'sine');
      playNote(1318.51, 0.055, 0.15, 0.06, 'triangle');
    } else if (kind === 'ai-reply') {
      // Subtle studio fifth chime (G5 -> D6) that leads gently into ElevenLabs speech
      playNote(783.99, 0, 0.12, 0.032, 'sine');
      playNote(1174.66, 0.05, 0.16, 0.028, 'sine');
    } else {
      // Soft settle down tone (E5 -> C5)
      playNote(659.25, 0, 0.09, 0.045, 'sine');
      playNote(523.25, 0.05, 0.12, 0.04, 'sine');
    }
  } catch {
    // ignore audio synth errors
  }
}

export function isPaymentSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem('paytm_neev_pay_sound') !== 'off';
  } catch {
    return true;
  }
}

/**
 * Plays a crisp metallic coin-spin initiation ping when payment processing starts.
 */
export function playPaymentProcessingSound(): void {
  if (!isPaymentSoundEnabled()) return;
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
 * Synthesizes a realistic metallic "coin feel" drop-and-bounce clink sound effect.
 * Combines authentic brass/gold coin ring partials (B5 -> E6 -> B6 + inharmonic coin shimmer),
 * a crisp percussive strike transient, and accelerating bounce intervals (clink... clink-clink-tick).
 */
export function playCoinGeneratedSound(coinCount = 3): void {
  if (!isPaymentSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const hits = Math.max(1, Math.min(5, Math.round(coinCount)));
    // Accelerating coin bounce offsets simulate physical coin drops onto a tray/vault
    const offsets = [0, 0.085, 0.148, 0.195, 0.232];

    for (let i = 0; i < hits; i += 1) {
      const start = now + (offsets[i] ?? i * 0.075);
      const decayScale = Math.max(0.45, 1 - i * 0.12);
      const pitchShift = 1 + i * 0.055;

      // Fundamental metallic coin body (B5 -> E6 jump on first coin, bright cling on bounces)
      const primary = ctx.createOscillator();
      const primaryGain = ctx.createGain();
      primary.type = 'sine';
      primary.frequency.setValueAtTime(1046.5 * pitchShift, start); // C6 / crisp coin strike
      primary.frequency.setValueAtTime(1318.51 * pitchShift, start + 0.036); // E6 classic coin ring
      primaryGain.gain.setValueAtTime(0.001, start);
      primaryGain.gain.exponentialRampToValueAtTime(0.14 * decayScale, start + 0.005);
      primaryGain.gain.exponentialRampToValueAtTime(0.001, start + 0.24 * decayScale + 0.04);
      primary.connect(primaryGain);
      primaryGain.connect(ctx.destination);
      primary.start(start);
      primary.stop(start + 0.3);

      // High metallic bell overtone (~2637 Hz E7 -> ~3951 Hz B7)
      const overtone = ctx.createOscillator();
      const overtoneGain = ctx.createGain();
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(2637.02 * pitchShift, start);
      overtone.frequency.exponentialRampToValueAtTime(3951.07 * pitchShift, start + 0.045);
      overtoneGain.gain.setValueAtTime(0.001, start);
      overtoneGain.gain.exponentialRampToValueAtTime(0.06 * decayScale, start + 0.004);
      overtoneGain.gain.exponentialRampToValueAtTime(0.001, start + 0.17 * decayScale);
      overtone.connect(overtoneGain);
      overtoneGain.connect(ctx.destination);
      overtone.start(start);
      overtone.stop(start + 0.2);

      // Crisp metallic contact transient (~4698 Hz D8 partial) for tactile "coin clink" feel
      const clink = ctx.createOscillator();
      const clinkGain = ctx.createGain();
      clink.type = 'sine';
      clink.frequency.setValueAtTime(4698.63 * pitchShift, start);
      clinkGain.gain.setValueAtTime(0.001, start);
      clinkGain.gain.exponentialRampToValueAtTime(0.042 * decayScale, start + 0.002);
      clinkGain.gain.exponentialRampToValueAtTime(0.001, start + 0.055);
      clink.connect(clinkGain);
      clinkGain.connect(ctx.destination);
      clink.start(start);
      clink.stop(start + 0.065);
    }
  } catch {
    // ignore audio synth errors
  }
}

/**
 * Plays a short UPI success chime followed by a crisp metallic coin-feel clink effect (no AI speech).
 */
export function playPaymentSuccessSound(opts?: {
  totalPaid?: number;
  sweptAmount?: number;
  merchant?: string;
  announceVoice?: boolean;
  language?: Language;
}): void {
  if (!isPaymentSoundEnabled()) return;
  const ctx = getAudioContext();
  if (ctx) {
    try {
      const now = ctx.currentTime;
      // Fast 2-note confirmation ding (G5 -> D6) before coin clinks drop in
      const confirmDing = [
        { freq: 783.99, offset: 0, dur: 0.11, peak: 0.085 },
        { freq: 1174.66, offset: 0.065, dur: 0.14, peak: 0.095 },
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

  // Follow right after the short confirmation ding (~115ms) with tactile metallic coin bounces
  const coinDrops = opts?.sweptAmount && opts.sweptAmount > 0 ? 4 : 3;
  if (typeof window !== 'undefined') {
    window.setTimeout(() => {
      playCoinGeneratedSound(coinDrops);
    }, 115);
  }
}

const ELEVENLABS_STORAGE_KEY = 'koshwealth_elevenlabs_key';
let activeAudioEl: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;
let speechRequestSeq = 0;

export function getSavedElevenLabsKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(ELEVENLABS_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveElevenLabsKey(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = key.trim();
    if (clean) {
      window.localStorage.setItem(ELEVENLABS_STORAGE_KEY, clean);
    } else {
      window.localStorage.removeItem(ELEVENLABS_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function stopSpeaking(): void {
  speechRequestSeq += 1;
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.src = '';
    } catch {
      // ignore pause errors
    }
    activeAudioEl = null;
  }
  if (activeAudioUrl) {
    try {
      URL.revokeObjectURL(activeAudioUrl);
    } catch {
      // ignore revoke errors
    }
    activeAudioUrl = null;
  }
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

function speakWithBrowserSpeech(
  clean: string,
  language: Language,
  callbacks?: {
    onStart?: () => void;
    onEnd?: () => void;
  }
): boolean {
  if (!isSpeechOutputSupported()) {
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

export function prepareNaturalSpeechText(clean: string, maxChars = 1050): string {
  const expanded = clean
    .replace(/(\d)\s*%/g, '$1 percent')
    .replace(/\s+/g, ' ')
    .trim();
  if (expanded.length <= maxChars) return expanded;
  const slice = expanded.slice(0, maxChars);
  const lastEnd = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('! '), slice.lastIndexOf('? '));
  if (lastEnd > maxChars * 0.45) {
    return slice.slice(0, lastEnd + 1).trim();
  }
  const lastSpace = slice.lastIndexOf(' ');
  return (lastSpace > 0 ? slice.slice(0, lastSpace) : slice).trim();
}

export function speakChatMessage(
  text: string,
  language: Language = 'en',
  callbacks?: {
    onStart?: () => void;
    onEnd?: () => void;
  }
): boolean {
  const clean = sanitizeTextForSpeech(text);
  if (!clean) {
    callbacks?.onEnd?.();
    return false;
  }
  if (typeof window === 'undefined') {
    callbacks?.onEnd?.();
    return false;
  }

  stopSpeaking();
  const seq = speechRequestSeq;
  const savedKey = getSavedElevenLabsKey();
  const naturalText = prepareNaturalSpeechText(clean, 1050);

  void (async () => {
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: naturalText,
          language,
          apiKey: savedKey || undefined,
        }),
      });
      if (seq !== speechRequestSeq) return;

      const ctype = res.headers.get('content-type') || '';
      if (res.ok && ctype.includes('audio/')) {
        const blob = await res.blob();
        if (seq !== speechRequestSeq) return;
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        activeAudioUrl = url;
        activeAudioEl = audio;

        let finished = false;
        const done = () => {
          if (finished) return;
          finished = true;
          if (activeAudioEl === audio) activeAudioEl = null;
          if (activeAudioUrl === url) activeAudioUrl = null;
          try {
            URL.revokeObjectURL(url);
          } catch {
            // ignore
          }
          callbacks?.onEnd?.();
        };

        audio.onplay = () => callbacks?.onStart?.();
        audio.onended = done;
        audio.onerror = () => {
          if (seq !== speechRequestSeq) {
            done();
            return;
          }
          done();
          speakWithBrowserSpeech(clean, language, callbacks);
        };

        await audio.play();
        return;
      }
    } catch {
      // Fall back cleanly to Indian browser voice
    }

    if (seq !== speechRequestSeq) return;
    speakWithBrowserSpeech(clean, language, callbacks);
  })();

  return true;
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
