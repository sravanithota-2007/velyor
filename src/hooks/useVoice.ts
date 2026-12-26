import { useCallback, useEffect, useRef, useState } from 'react';
import type { Language } from '../types';

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResult {
  readonly length: number;
  readonly isFinal?: boolean;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionEventLike {
  readonly resultIndex?: number;
  results: {
    readonly length: number;
    [index: number]: SpeechRecognitionResult;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function canUseSpeechSynthesis(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof window.SpeechSynthesisUtterance === 'function'
    );
  } catch {
    return false;
  }
}

function getRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  try {
    if (typeof window === 'undefined') return null;
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    return typeof ctor === 'function' ? ctor : null;
  } catch {
    return null;
  }
}

export const SPEECH_LOCALE: Record<Language, string> = {
  en: 'en-IN',
  te: 'te-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
  kn: 'kn-IN',
  ml: 'ml-IN',
  mr: 'mr-IN',
  bn: 'bn-IN',
  gu: 'gu-IN',
};

export function useSpeechSynthesis() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [supported] = useState(() => canUseSpeechSynthesis());

  const stop = useCallback(() => {
    try {
      if (canUseSpeechSynthesis()) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // safely ignore in sandboxed browsers
    }
    setIsSpeaking(false);
  }, []);

  const speak = useCallback((text: string, lang: Language) => {
    if (!canUseSpeechSynthesis() || !text) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const targetLang = SPEECH_LOCALE[lang] || 'en-IN';
      utter.lang = targetLang;
      utter.rate = lang === 'en' ? 0.98 : 0.92;

      const voices =
        typeof window.speechSynthesis.getVoices === 'function'
          ? window.speechSynthesis.getVoices()
          : [];
      const exactMatch = voices.find(
        (v) => v.lang && v.lang.toLowerCase() === targetLang.toLowerCase()
      );
      const prefixMatch = voices.find(
        (v) => v.lang && v.lang.toLowerCase().startsWith(lang)
      );
      if (exactMatch) utter.voice = exactMatch;
      else if (prefixMatch) utter.voice = prefixMatch;

      utter.onstart = () => setIsSpeaking(true);
      utter.onend = () => setIsSpeaking(false);
      utter.onerror = () => setIsSpeaking(false);

      window.speechSynthesis.speak(utter);
    } catch {
      setIsSpeaking(false);
    }
  }, []);

  useEffect(() => {
    return () => {
      try {
        if (canUseSpeechSynthesis()) {
          window.speechSynthesis.cancel();
        }
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

  return { isSpeaking, supported, speak, stop };
}

export function useSpeechRecognition() {
  const [isListening, setIsListening] = useState(false);
  const [supported] = useState(() => Boolean(getRecognitionCtor()));
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const deliveredRef = useRef(false);
  const lastTextRef = useRef('');

  const stop = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore stop errors
    }
    setIsListening(false);
  }, []);

  const start = useCallback(
    (
      lang: Language,
      onTranscript: (text: string) => void,
      onError?: (msg: string) => void,
      onInterim?: (text: string) => void
    ) => {
      const Ctor = getRecognitionCtor();
      if (!Ctor) {
        onError?.(
          lang === 'te'
            ? 'ఈ బ్రౌజర్‌లో వాయిస్ ఇన్‌పుట్ అందుబాటులో లేదు. కింది ప్రశ్నలను నొక్కండి.'
            : 'Voice input is not supported in this browser. Tap a quick question below.'
        );
        return;
      }

      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }

      deliveredRef.current = false;
      lastTextRef.current = '';

      try {
        const rec = new Ctor();
        rec.lang = SPEECH_LOCALE[lang] || 'en-IN';
        rec.interimResults = Boolean(onInterim);
        rec.maxAlternatives = 1;

        rec.onresult = (e) => {
          let finalText = '';
          let interimText = '';
          for (let i = 0; i < e.results.length; i++) {
            const res = e.results[i];
            const piece = res?.[0]?.transcript || '';
            if (res?.isFinal) finalText += piece;
            else interimText += piece;
          }
          const combined = (finalText || interimText).trim();
          if (combined) lastTextRef.current = combined;
          if (onInterim && combined) onInterim(combined);
          if (finalText.trim() && !deliveredRef.current) {
            deliveredRef.current = true;
            onTranscript(finalText.trim());
          }
        };
        rec.onerror = (e) => {
          setIsListening(false);
          if (e?.error !== 'aborted') {
            onError?.(
              lang === 'te'
                ? 'మైక్ వినలేకపోయింది. మళ్లీ ప్రయత్నించండి లేదా కింది ప్రశ్నను నొక్కండి.'
                : 'Could not hear clearly. Please try again or tap a quick question.'
            );
          }
        };
        rec.onend = () => {
          setIsListening(false);
          if (!deliveredRef.current && lastTextRef.current.trim()) {
            deliveredRef.current = true;
            onTranscript(lastTextRef.current.trim());
          }
        };

        recognitionRef.current = rec;
        setIsListening(true);
        rec.start();
      } catch {
        setIsListening(false);
        onError?.(
          lang === 'te'
            ? 'మైక్ అనుమతి లేదు లేదా బ్లాక్ చేయబడింది. కింది ప్రశ్నలను నొక్కండి.'
            : 'Microphone unavailable in this preview. Tap a quick question instead.'
        );
      }
    },
    []
  );

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  return { isListening, supported, start, stop };
}

