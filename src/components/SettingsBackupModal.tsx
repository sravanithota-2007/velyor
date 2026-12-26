import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  Copy,
  Download,
  HardDrive,
  MapPin,
  Mic,
  Settings,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { getPolishLabels, getSetupRestoreLabels } from '../services/i18n';
import type { Language } from '../types';

interface SettingsBackupModalProps {
  lang: Language;
  open: boolean;
  onClose: () => void;
  onOpenOnboarding?: () => void;
}

const KNOWN_EXTRA_KEYS = ['saved_india_locations_v1'];

function getSavedVeylorKeys(): string[] {
  if (typeof window === 'undefined') return [];
  const keys: string[] = [];
  for (let i = 0; i < window.localStorage.length; i++) {
    const key = window.localStorage.key(i);
    if (!key) continue;
    if (key.startsWith('veylor_') || KNOWN_EXTRA_KEYS.includes(key)) {
      keys.push(key);
    }
  }
  return keys.sort();
}

function buildBackupPayload(): { json: string; count: number } {
  const keys = getSavedVeylorKeys();
  const data: Record<string, unknown> = {};
  for (const key of keys) {
    const raw = window.localStorage.getItem(key);
    if (raw === null) continue;
    try {
      data[key] = JSON.parse(raw);
    } catch {
      data[key] = raw;
    }
  }
  const payload = {
    app: 'Veylor',
    exportedAt: new Date().toISOString(),
    recordCount: keys.length,
    data,
  };
  return {
    json: JSON.stringify(payload, null, 2),
    count: keys.length,
  };
}

export function SettingsBackupModal({
  lang,
  open,
  onClose,
  onOpenOnboarding,
}: SettingsBackupModalProps) {
  const labels = getPolishLabels(lang);
  const setupLabels = getSetupRestoreLabels(lang);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [pasteJson, setPasteJson] = useState('');
  const [restoreStatus, setRestoreStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const backup = useMemo(() => {
    if (!open) return { json: '{}', count: 0 };
    return buildBackupPayload();
  }, [open]);

  useEffect(() => {
    if (!open) {
      setCopied(false);
      setConfirmReset(false);
      setCopyError(false);
      setPasteJson('');
      setRestoreStatus(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopyJson = async () => {
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(backup.json);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = backup.json;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2200);
        } else {
          setCopyError(true);
        }
      } catch {
        setCopyError(true);
      }
    }
  };

  const handleDownloadJson = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    const blob = new Blob([backup.json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `veylor-backup-${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleConfirmReset = () => {
    const keys = getSavedVeylorKeys();
    for (const key of keys) {
      window.localStorage.removeItem(key);
    }
    window.location.reload();
  };

  const applyBackupJson = (rawText: string) => {
    setRestoreStatus(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      setRestoreStatus({ type: 'error', text: setupLabels.restoreInvalid });
      return;
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      setRestoreStatus({ type: 'error', text: setupLabels.restoreInvalid });
      return;
    }

    const record = parsed as Record<string, unknown>;
    const source =
      record.data && typeof record.data === 'object' && !Array.isArray(record.data)
        ? (record.data as Record<string, unknown>)
        : record;

    let restoredCount = 0;
    for (const [key, value] of Object.entries(source)) {
      if (!key.startsWith('veylor_') && !KNOWN_EXTRA_KEYS.includes(key)) continue;
      if (value === undefined) continue;
      const serialized = typeof value === 'string' ? value : JSON.stringify(value);
      window.localStorage.setItem(key, serialized);
      restoredCount += 1;
    }

    if (restoredCount === 0) {
      setRestoreStatus({ type: 'error', text: setupLabels.restoreNoKeys });
      return;
    }

    setRestoreStatus({
      type: 'success',
      text: `${setupLabels.restoreSuccess} (${restoredCount})`,
    });
    window.setTimeout(() => {
      window.location.reload();
    }, 900);
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      applyBackupJson(content);
    };
    reader.onerror = () => {
      setRestoreStatus({ type: 'error', text: setupLabels.restoreInvalid });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1C1917]/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-backup-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#FAF9F5] border border-[#E4DFD3] shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[#E4DFD3] bg-[#FAF9F5]/95 backdrop-blur-sm px-5 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-[#0F3D2E] text-[#84CC16] flex items-center justify-center shrink-0">
              <Settings className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="settings-backup-title"
                className="font-display text-base sm:text-lg font-extrabold text-[#1C1917] truncate"
              >
                {labels.settingsTitle}
              </h2>
              <p className="text-[11px] text-[#57534E] truncate">{labels.backupSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={labels.cancelBtn}
            className="h-9 w-9 rounded-xl flex items-center justify-center text-[#57534E] hover:bg-[#EAE6DA] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Backup Actions Card */}
          <section className="rounded-2xl bg-white border border-[#E4DFD3] p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-[#1C1917]">
                <HardDrive className="w-4 h-4 text-[#115E59]" />
                <span>{labels.storedKeysLabel}</span>
              </div>
              <span className="rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] px-2.5 py-0.5 text-xs font-extrabold text-[#15803D] tabular-nums">
                {backup.count}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleCopyJson}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F3D2E] px-4 text-xs sm:text-sm font-bold text-[#84CC16] hover:bg-[#165440] transition cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? labels.copiedJson : labels.copyJsonBtn}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#0F3D2E] bg-white px-4 text-xs sm:text-sm font-bold text-[#0F3D2E] hover:bg-[#F3F1E8] transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{labels.downloadJsonBtn}</span>
              </button>
            </div>

            {copyError && (
              <p className="text-[11px] font-semibold text-[#C2410C]">
                {labels.downloadJsonBtn}
              </p>
            )}

            <p className="text-[11px] text-[#57534E]">{labels.localStorageNote}</p>

            {/* Restore / Import JSON Backup */}
            <div className="space-y-2.5 pt-3 border-t border-[#E4DFD3]">
              <p className="text-xs font-extrabold text-[#1C1917]">{setupLabels.restoreTitle}</p>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileImport}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#115E59]/60 bg-[#FAF9F5] px-4 text-xs font-bold text-[#115E59] hover:bg-[#F0FDF4] transition cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>{setupLabels.restoreUploadBtn}</span>
              </button>
              <textarea
                value={pasteJson}
                onChange={(e) => setPasteJson(e.target.value)}
                rows={2}
                placeholder={setupLabels.restorePastePlaceholder}
                className="w-full rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] px-3 py-2 text-xs text-[#1C1917] placeholder:text-[#78716C] focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]"
              />
              {pasteJson.trim() && (
                <button
                  type="button"
                  onClick={() => applyBackupJson(pasteJson)}
                  className="w-full min-h-[40px] rounded-xl bg-[#115E59] px-4 text-xs font-bold text-white hover:bg-[#0F4C48] transition cursor-pointer"
                >
                  {setupLabels.restorePasteBtn}
                </button>
              )}
              {restoreStatus && (
                <p
                  className={`rounded-xl px-3 py-2 text-xs font-bold ${
                    restoreStatus.type === 'success'
                      ? 'bg-[#F0FDF4] text-[#15803D] border border-[#86EFAC]'
                      : 'bg-[#FFF7ED] text-[#C2410C] border border-[#FDBA74]'
                  }`}
                >
                  {restoreStatus.text}
                </p>
              )}
            </div>

            {onOpenOnboarding && (
              <div className="pt-3 border-t border-[#E4DFD3]">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenOnboarding();
                  }}
                  className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#F3F1E8] px-4 text-xs font-bold text-[#0F3D2E] hover:bg-[#E4DFD3] transition cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#84CC16]" />
                  <span>{setupLabels.reopenSetupBtn}</span>
                </button>
              </div>
            )}
          </section>

          {/* Reset Local Data with Inline Confirmation */}
          <section className="rounded-2xl bg-white border border-[#E4DFD3] p-4 space-y-3">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 text-xs sm:text-sm font-bold text-[#B91C1C] hover:bg-[#FEE2E2] transition cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>{labels.resetBtn}</span>
              </button>
            ) : (
              <div className="rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] p-3.5 space-y-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-sm font-extrabold text-[#991B1B]">
                      {labels.resetConfirmTitle}
                    </p>
                    <p className="text-xs text-[#7F1D1D] leading-relaxed">
                      {labels.resetConfirmDesc}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[40px] rounded-xl border border-[#E4DFD3] bg-white px-3 text-xs font-bold text-[#1C1917] cursor-pointer"
                  >
                    {labels.cancelBtn}
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmReset}
                    className="min-h-[40px] rounded-xl bg-[#DC2626] px-3 text-xs font-extrabold text-white hover:bg-[#B91C1C] cursor-pointer"
                  >
                    {labels.resetConfirmBtn}
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Permission-Denied Help Guide */}
          <section className="rounded-2xl bg-white border border-[#E4DFD3] p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#1C1917]">
              <ShieldAlert className="w-4 h-4 text-[#EA580C]" />
              <span>{labels.permTitle}</span>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-start gap-2.5 rounded-xl bg-[#FAF9F5] p-3">
                <Mic className="w-4 h-4 text-[#0F3D2E] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-[#1C1917]">{labels.permMicTitle}</p>
                  <p className="text-[11px] text-[#57534E] leading-relaxed">
                    {labels.permMicSteps}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl bg-[#FAF9F5] p-3">
                <Camera className="w-4 h-4 text-[#0F3D2E] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-[#1C1917]">{labels.permCameraTitle}</p>
                  <p className="text-[11px] text-[#57534E] leading-relaxed">
                    {labels.permCameraSteps}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl bg-[#FAF9F5] p-3">
                <MapPin className="w-4 h-4 text-[#0F3D2E] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-[#1C1917]">{labels.permLocationTitle}</p>
                  <p className="text-[11px] text-[#57534E] leading-relaxed">
                    {labels.permLocationSteps}
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
