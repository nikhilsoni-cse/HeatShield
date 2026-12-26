import type { Language } from '../types';

export type VoiceIntent = 'start_rest' | 'end_rest' | 'unknown';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isVoiceSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

const STOP_WORDS = [
  'back to work',
  'back',
  'work',
  'resume',
  'finish',
  'done',
  'end break',
  'stop rest',
  'stop break',
  'काम पर वापस',
  'काम वापस',
  'वापस काम',
  'काम शुरू',
  'ब्रेक खत्म',
  'ब्रेक बंद',
  'आराम खत्म',
  'वापस',
  'काम',
  'kaam',
  'vapas',
  'wapas',
  'khatam',
];

const START_WORDS = [
  "i'm resting",
  'im resting',
  'resting',
  'rest',
  'break',
  'pause',
  'shade',
  'मैं आराम',
  'आराम कर',
  'आराम',
  'ब्रेक',
  'रुक रहा',
  'छाया',
  'aaram',
  'aram',
  'break le',
];

export function classifyVoiceTranscript(rawTranscript: string): VoiceIntent {
  const text = rawTranscript.trim().toLowerCase();
  if (!text) return 'unknown';

  // Check end/back-to-work first so "आराम खत्म" isn't misclassified as "आराम"
  if (STOP_WORDS.some((phrase) => text.includes(phrase))) {
    return 'end_rest';
  }
  if (START_WORDS.some((phrase) => text.includes(phrase))) {
    return 'start_rest';
  }
  return 'unknown';
}

export interface VoiceListenResult {
  transcript: string;
  intent: VoiceIntent;
}

export function listenOnce(lang: Language): Promise<VoiceListenResult> {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    return Promise.reject(new Error('unsupported'));
  }

  return new Promise((resolve, reject) => {
    const recognition = new Ctor();
    let settled = false;

    recognition.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 3;
    recognition.continuous = false;

    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        try {
          recognition.abort();
        } catch {
          // ignore
        }
        reject(new Error('timeout'));
      }
    }, 9000);

    recognition.onresult = (event) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      const transcript = event.results?.[0]?.[0]?.transcript ?? '';
      resolve({
        transcript,
        intent: classifyVoiceTranscript(transcript),
      });
    };

    recognition.onerror = (event) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      reject(new Error(event.error || 'speech_error'));
    };

    recognition.onend = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      reject(new Error('no_speech'));
    };

    try {
      recognition.start();
    } catch (err) {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        reject(err instanceof Error ? err : new Error('start_failed'));
      }
    }
  });
}
