import { useEffect, useState } from 'react';
import { Mic, Plus, Trash2 } from 'lucide-react';
import { useSpeechRecognition } from '../hooks/useVoice';
import {
  fetchDiaryEntries,
  parseVoiceKhataEntry,
  removeDiaryEntry,
  saveDiaryEntry,
} from '../services/api';
import { getCopy } from '../services/i18n';
import type { DiaryEntry, Language } from '../types';

export function KhataView({ lang }: { lang: Language }) {
  const copy = getCopy(lang);
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [draftText, setDraftText] = useState('');
  const [voiceFeedback, setVoiceFeedback] = useState('');
  const { isListening, start, stop } = useSpeechRecognition();

  useEffect(() => {
    fetchDiaryEntries().then(setEntries);
  }, []);

  const totalSpend = entries.filter((e) => e.type === 'expense').reduce((s, e) => s + e.amount, 0);
  const totalIncome = entries.filter((e) => e.type === 'income').reduce((s, e) => s + e.amount, 0);
  const netBalance = totalIncome - totalSpend;

  const handleSave = async (text: string) => {
    if (!text.trim()) return;
    const parsed = parseVoiceKhataEntry(text);
    const saved = await saveDiaryEntry(parsed);
    setEntries((prev) => [saved, ...prev]);
    setDraftText('');
    setVoiceFeedback(
      lang === 'te'
        ? `నమోదు అయింది: ${parsed.category} · ₹${parsed.amount.toLocaleString('en-IN')}`
        : `Saved (${saved.syncStatus === 'pending' ? 'Queued offline' : 'Synced'}): ${parsed.category} · ₹${parsed.amount.toLocaleString('en-IN')}`
    );
  };

  const handleVoice = () => {
    setVoiceFeedback('');
    if (isListening) {
      stop();
      return;
    }
    start(
      lang,
      (transcript) => {
        setDraftText(transcript);
        handleSave(transcript);
      },
      (msg) => setVoiceFeedback(msg)
    );
  };

  const handleDelete = async (id: string) => {
    await removeDiaryEntry(id);
    setEntries((prev) => prev.filter((e) => e.id !== id));
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-extrabold text-[#1C1917]">{copy.khataTitle}</h1>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-3xl bg-white border border-[#E4DFD3] p-5">
          <p className="text-xs font-medium text-[#57534E]">{copy.totalSpend}</p>
          <p className="mt-1 font-display text-3xl font-extrabold tabular-nums text-[#EA580C]">
            ₹{totalSpend.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-3xl bg-white border border-[#E4DFD3] p-5">
          <p className="text-xs font-medium text-[#57534E]">{copy.totalIncome}</p>
          <p className="mt-1 font-display text-3xl font-extrabold tabular-nums text-[#0F3D2E]">
            ₹{totalIncome.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-3xl bg-[#0F3D2E] p-5 text-[#FAF9F5]">
          <p className="text-xs font-medium text-[#84CC16]">{copy.netProfit}</p>
          <p className="mt-1 font-display text-3xl font-extrabold tabular-nums">
            {netBalance >= 0 ? '+' : '-'}₹{Math.abs(netBalance).toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      <div className="rounded-3xl bg-white border border-[#E4DFD3] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#1C1917]">
              {lang === 'te' ? 'మాట్లాడి ఖాతా రాయండి' : 'Voice Crop Diary'}
            </h2>
            <p className="text-sm text-[#57534E] mt-0.5">{copy.khataVoiceHint}</p>
          </div>
          <button
            onClick={handleVoice}
            className={`shrink-0 inline-flex min-h-[54px] items-center justify-center gap-3 rounded-2xl px-6 py-3 text-sm font-bold cursor-pointer whitespace-nowrap ${
              isListening ? 'bg-[#EA580C] text-white' : 'bg-[#0F3D2E] text-[#FAF9F5]'
            }`}
          >
            {isListening ? (
              <div className="flex items-center gap-1 h-5">
                {[0, 0.14, 0.28, 0.1].map((d, i) => (
                  <span key={i} className="w-1 h-5 rounded-full bg-white animate-voice-bar" style={{ animationDelay: `${d}s` }} />
                ))}
              </div>
            ) : (
              <Mic className="w-5 h-5 text-[#84CC16]" />
            )}
            <span>{isListening ? copy.listening : copy.speakEntry}</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSave(draftText)}
            placeholder={lang === 'te' ? 'ఉదా: 2 acres neem oil, 600 rupees' : 'Or type: 2 acres neem oil, 600 rupees'}
            className="flex-1 min-h-[46px] rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] px-4 text-sm"
          />
          <button
            onClick={() => handleSave(draftText)}
            className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#84CC16] px-5 text-sm font-bold text-[#0F3D2E] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            {copy.addEntry}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            '2 acres neem oil, 600 rupees',
            'Jeevamrutham jaggery & gram flour ₹450',
            'Sold 3 quintal organic paddy for ₹10200',
          ].map((s) => (
            <button key={s} onClick={() => handleSave(s)} className="rounded-xl bg-[#F3F1E8] px-3 py-1.5 text-xs font-medium text-[#1C1917] cursor-pointer">
              + {s}
            </button>
          ))}
        </div>

        {voiceFeedback && <p className="text-sm font-semibold text-[#115E59]">{voiceFeedback}</p>}
      </div>

      <div className="rounded-3xl bg-white border border-[#E4DFD3] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E4DFD3] flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-[#1C1917]">
            {lang === 'te' ? 'సీజన్ నమోదులు' : 'Season Ledger'}
          </h3>
          <span className="text-xs text-[#57534E] tabular-nums">{entries.length} entries</span>
        </div>
        <div className="divide-y divide-[#E4DFD3]">
          {entries.map((entry) => (
            <div key={entry.id} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-[#FAF9F5]">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#1C1917] truncate">{entry.description}</p>
                <p className="text-xs text-[#57534E] mt-0.5 tabular-nums">
                  {entry.date} · {entry.category}
                  {entry.syncStatus === 'pending' && ' · Pending Sync'}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className={`font-display text-base font-bold tabular-nums ${entry.type === 'income' ? 'text-[#0F3D2E]' : 'text-[#EA580C]'}`}>
                  {entry.type === 'income' ? '+' : '-'}₹{entry.amount.toLocaleString('en-IN')}
                </span>
                <button onClick={() => handleDelete(entry.id)} aria-label="Delete" className="h-9 w-9 rounded-xl text-[#57534E] hover:text-[#EA580C] flex items-center justify-center cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
