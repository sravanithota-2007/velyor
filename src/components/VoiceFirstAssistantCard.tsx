import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  MapPin,
  Mic,
  RotateCcw,
  Sparkles,
  Sprout,
  Square,
  Thermometer,
  Volume2,
} from 'lucide-react';
import { getCropDisplayName } from '../data/cropsCatalog';
import { SPEECH_LOCALE, useSpeechRecognition, useSpeechSynthesis } from '../hooks/useVoice';
import { askVoiceAssistant } from '../services/api';
import { getPolishLabels, getVoiceAssistantLabels } from '../services/i18n';
import type {
  IndiaLocation,
  Language,
  SelectedCrop,
  VoiceAssistantResponse,
  WeatherData,
} from '../types';

interface VoiceFirstAssistantCardProps {
  lang: Language;
  location: IndiaLocation;
  selectedCrop: SelectedCrop;
  weather: WeatherData | null;
}

function buildOfflineFallback(
  question: string,
  lang: Language,
  location: IndiaLocation,
  cropName: string,
  weather: WeatherData | null
): VoiceAssistantResponse {
  const place = location.area || location.district || location.state || 'India';
  const windowText = weather
    ? lang === 'te'
      ? weather.sprayWindow.te
      : weather.sprayWindow.en
    : '4:30 PM – 6:30 PM';
  const rain = weather?.rainChance ?? 15;
  const temp = weather?.tempC ?? 29;
  const suitability = weather?.spraySuitability || weather?.sprayQuality || 'Optimal';

  if (lang === 'te') {
    const sprayOk = suitability === 'Safe' || suitability === 'Optimal';
    return {
      headline: sprayOk ? `${cropName}: పిచికారీకి అనుకూలం` : `${cropName}: వాతావరణ జాగ్రత్త`,
      answer: `${place} లో ఉష్ణోగ్రత ${temp}°C, వర్షం అవకాశం ${rain}%. ${
        sprayOk
          ? `ఈరోజు ${windowText} మధ్య లీటరు నీటికి 3 మి.లీ. వేప నూనె పిచికారీ చేయడం మంచిది.`
          : `గాలి లేదా వర్షం కారణంగా ప్రస్తుతం పిచికారీ ఆపి, వాతావరణం శాంతించాక ${windowText} సమయంలో చల్లండి.`
      }`,
      actionTips: [
        `ప్రస్తుత స్థితి: ${place} · ${temp}°C · వర్షం ${rain}%`,
        `ఉత్తమ సమయం: ${windowText}`,
        `మీ ప్రశ్న: ${question}`,
      ],
      language: lang,
      source: 'offline-fallback',
      answeredAt: new Date().toISOString(),
    };
  }

  const sprayOk = suitability === 'Safe' || suitability === 'Optimal';
  return {
    headline: sprayOk
      ? `${cropName}: Good Window Today`
      : `${cropName}: Hold Spraying for Now`,
    answer: `In ${place}, it is ${temp}°C with ${rain}% rain chance. ${
      sprayOk
        ? `You can safely spray cold-pressed neem oil (3 ml per liter) during ${windowText}.`
        : `Wait until wind or rain eases before spraying, and check again during ${windowText}.`
    }`,
    actionTips: [
      `Location & weather: ${place}, ${temp}°C, ${rain}% rain`,
      `Best spray window: ${windowText}`,
      'Check under leaves for pests during morning walks',
    ],
    language: lang,
    source: 'offline-fallback',
    answeredAt: new Date().toISOString(),
  };
}

export function VoiceFirstAssistantCard({
  lang,
  location,
  selectedCrop,
  weather,
}: VoiceFirstAssistantCardProps) {
  const labels = getVoiceAssistantLabels(lang);
  const polish = getPolishLabels(lang);
  const cropName = getCropDisplayName(selectedCrop, lang);
  const localeCode = SPEECH_LOCALE[lang] || 'en-IN';
  const placeName = location.area || location.district || location.state || 'India';

  const { isListening, start: startListening, stop: stopListening } = useSpeechRecognition();
  const { isSpeaking, speak, stop: stopSpeaking } = useSpeechSynthesis();

  const [liveTranscript, setLiveTranscript] = useState('');
  const [question, setQuestion] = useState('');
  const [response, setResponse] = useState<VoiceAssistantResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [isHolding, setIsHolding] = useState(false);

  const pressStartRef = useRef<number | null>(null);
  const skipNextClickRef = useRef(false);

  const submitQuestion = async (rawText: string) => {
    const cleaned = rawText.trim();
    if (!cleaned) return;
    setVoiceError('');
    setLiveTranscript('');
    setQuestion(cleaned);
    setLoading(true);
    setResponse(null);
    if (isSpeaking) stopSpeaking();

    try {
      const result = await askVoiceAssistant({
        question: cleaned,
        lang,
        location,
        crop: selectedCrop,
        weather,
      });
      setResponse(result);
      const spokenText = result.headline
        ? `${result.headline}. ${result.answer}`
        : result.answer;
      speak(spokenText, lang);
    } catch {
      const fallback = buildOfflineFallback(cleaned, lang, location, cropName, weather);
      setResponse(fallback);
      const spokenText = `${fallback.headline}. ${fallback.answer}`;
      speak(spokenText, lang);
    } finally {
      setLoading(false);
    }
  };

  const beginListening = () => {
    setVoiceError('');
    setLiveTranscript('');
    if (isSpeaking) stopSpeaking();
    startListening(
      lang,
      (finalText) => {
        setIsHolding(false);
        void submitQuestion(finalText);
      },
      (msg) => {
        setIsHolding(false);
        setVoiceError(msg);
      },
      (interimText) => {
        setLiveTranscript(interimText);
      }
    );
  };

  const handlePointerDown = () => {
    if (loading || isListening) return;
    pressStartRef.current = Date.now();
    setIsHolding(true);
    beginListening();
  };

  const handlePointerUpOrCancel = () => {
    if (pressStartRef.current === null) return;
    const heldMs = Date.now() - pressStartRef.current;
    pressStartRef.current = null;
    setIsHolding(false);

    // Hold-to-talk: if held >= 380ms, stop on release and let SpeechRecognition deliver final text
    if (heldMs >= 380) {
      skipNextClickRef.current = true;
      stopListening();
    }
  };

  const handleClick = () => {
    if (skipNextClickRef.current) {
      skipNextClickRef.current = false;
      return;
    }
    if (loading) return;
    if (isListening) {
      stopListening();
    } else {
      beginListening();
    }
  };

  const handleReadToggle = () => {
    if (!response) return;
    if (isSpeaking) {
      stopSpeaking();
      return;
    }
    const text = response.headline ? `${response.headline}. ${response.answer}` : response.answer;
    speak(text, lang);
  };

  const handleReset = () => {
    stopSpeaking();
    setResponse(null);
    setQuestion('');
    setLiveTranscript('');
    setVoiceError('');
  };

  return (
    <section className="lg:col-span-7 rounded-3xl bg-white border border-[#E4DFD3] p-5 sm:p-6 flex flex-col justify-between gap-5">
      {/* Header + Saved Context */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#115E59]">
            <Sparkles className="w-3.5 h-3.5 text-[#84CC16]" />
            {labels.badge}
          </span>
          <span className="text-[11px] font-bold text-[#57534E] tabular-nums">
            {localeCode} · {labels.autoSpeakOn}
          </span>
        </div>

        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] leading-tight">
          {labels.title}
        </h2>
        <p className="text-sm text-[#57534E] leading-relaxed">{labels.subtitle}</p>

        {/* Active Context Line */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-[#57534E] pt-0.5">
          <span className="inline-flex items-center gap-1 text-[#0F3D2E]">
            <Sprout className="w-3.5 h-3.5 text-[#115E59]" />
            {cropName}
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-[#115E59]" />
            {placeName}
          </span>
          {weather && (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Thermometer className="w-3.5 h-3.5 text-[#EA580C]" />
              {weather.tempC}°C · {weather.spraySuitability || weather.sprayQuality}
            </span>
          )}
        </div>
      </div>

      {/* Large Thumb-Friendly Hold-to-Talk / Tap-to-Speak Microphone Zone */}
      <div className="rounded-2xl bg-[#FAF9F5] border border-[#E4DFD3] p-5 flex flex-col items-center text-center gap-3">
        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUpOrCancel}
          onPointerLeave={handlePointerUpOrCancel}
          onPointerCancel={handlePointerUpOrCancel}
          onClick={handleClick}
          disabled={loading}
          aria-label={isListening ? labels.listeningNow : labels.holdOrTap}
          className={`relative h-24 w-24 sm:h-28 sm:w-28 rounded-full flex items-center justify-center transition-all touch-none select-none cursor-pointer active:scale-95 disabled:opacity-60 ${
            isListening
              ? 'bg-[#EA580C] text-white ring-8 ring-[#EA580C]/20'
              : loading
                ? 'bg-[#115E59] text-white ring-8 ring-[#115E59]/15'
                : 'bg-[#0F3D2E] text-[#84CC16] hover:bg-[#165440] ring-8 ring-[#84CC16]/25'
          }`}
        >
          {loading ? (
            <Loader2 className="w-10 h-10 animate-spin" />
          ) : isListening ? (
            <div className="flex items-center gap-1.5 h-9" aria-hidden="true">
              {[0, 0.14, 0.28, 0.1, 0.22].map((delay, i) => (
                <span
                  key={i}
                  className="w-1.5 h-9 rounded-full bg-white animate-voice-bar"
                  style={{ animationDelay: `${delay}s` }}
                />
              ))}
            </div>
          ) : (
            <Mic className="w-11 h-11" />
          )}
        </button>

        <div className="space-y-1">
          <p
            className={`font-display text-base sm:text-lg font-extrabold ${
              isListening ? 'text-[#EA580C]' : 'text-[#0F3D2E]'
            }`}
          >
            {loading
              ? labels.thinking
              : isListening
                ? isHolding
                  ? labels.releaseToSend
                  : labels.listeningNow
                : labels.holdOrTap}
          </p>
          {liveTranscript && (
            <p className="text-sm font-semibold text-[#1C1917] max-w-md">
              “{liveTranscript}”
            </p>
          )}
          {voiceError && (
            <div className="space-y-1 max-w-md rounded-xl bg-[#FFF7ED] border border-[#FDBA74] px-3 py-2 text-left">
              <p className="text-xs font-semibold text-[#C2410C]">{voiceError}</p>
              <p className="text-[11px] text-[#7C2D12] leading-snug">{polish.permMicSteps}</p>
            </div>
          )}
        </div>

        {/* One-tap spoken prompt chips */}
        <div className="flex flex-wrap justify-center gap-2 pt-1">
          {labels.quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={loading}
              onClick={() => void submitQuestion(prompt)}
              className="min-h-[38px] rounded-xl bg-white border border-[#E4DFD3] px-3.5 py-1.5 text-xs font-semibold text-[#1C1917] hover:border-[#0F3D2E] transition cursor-pointer disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Large Clean Spoken Answer Cards */}
      {response && (
        <div className="space-y-3">
          {question && (
            <div className="rounded-2xl bg-[#F3F1E8] px-4 py-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#57534E]">
                {labels.youAsked}
              </p>
              <p className="text-sm sm:text-base font-bold text-[#1C1917] mt-0.5">{question}</p>
            </div>
          )}

          <div className="rounded-2xl bg-[#0F3D2E] text-[#FAF9F5] p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#84CC16]">
                  {labels.answerLabel}
                </p>
                {response.headline && (
                  <h3 className="font-display text-xl sm:text-2xl font-extrabold text-white leading-snug">
                    {response.headline}
                  </h3>
                )}
              </div>
              <button
                type="button"
                onClick={handleReadToggle}
                className="shrink-0 min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#84CC16] px-4 text-xs sm:text-sm font-extrabold text-[#0F3D2E] cursor-pointer"
              >
                {isSpeaking ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    {labels.stopReading}
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" />
                    {labels.readAloud}
                  </>
                )}
              </button>
            </div>

            <p className="text-base sm:text-lg text-[#FAF9F5] leading-relaxed font-medium">
              {response.answer}
            </p>

            {response.source === 'offline-fallback' && (
              <p className="text-xs text-[#FEF08A] font-medium">{labels.offlineNote}</p>
            )}
          </div>

          {response.actionTips.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {response.actionTips.map((tip, idx) => (
                <div
                  key={`${tip}-${idx}`}
                  className="rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] p-3.5 flex items-start gap-2.5"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                  <p className="text-xs sm:text-sm font-bold text-[#14532D] leading-snug">{tip}</p>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleReset}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-[#E4DFD3] bg-white px-3.5 text-xs font-bold text-[#57534E] hover:text-[#1C1917] transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {labels.askAgain}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
