import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckSquare,
  Plus,
  Radio,
  Share2,
  ShieldCheck,
  Square,
  X,
} from 'lucide-react';
import { getCropDisplayName } from '../data/cropsCatalog';
import { addAnonymousPestAlert, getNearbyPestAlerts } from '../services/api';
import { getPestRadarLabels, getPolishLabels } from '../services/i18n';
import type { AnonymousPestAlert, IndiaLocation, Language, SelectedCrop } from '../types';

interface NeighborhoodPestRadarCardProps {
  lang: Language;
  location: IndiaLocation;
  selectedCrop: SelectedCrop;
}

function formatAgeLabel(timestamp: string, labels: ReturnType<typeof getPestRadarLabels>): string {
  const diffDays = Math.max(0, Math.floor((Date.now() - new Date(timestamp).getTime()) / 86400000));
  if (diffDays <= 0) return labels.reportedToday;
  if (diffDays === 1) return labels.dayAgo;
  return `${diffDays} ${labels.daysAgo}`;
}

export function NeighborhoodPestRadarCard({
  lang,
  location,
  selectedCrop,
}: NeighborhoodPestRadarCardProps) {
  const labels = getPestRadarLabels(lang);
  const polish = getPolishLabels(lang);
  const [alerts, setAlerts] = useState<AnonymousPestAlert[]>(() =>
    getNearbyPestAlerts(location.pincode, location.district)
  );
  const [showForm, setShowForm] = useState(false);
  const [cropName, setCropName] = useState(() => getCropDisplayName(selectedCrop, lang));
  const [pestName, setPestName] = useState('');
  const [severity, setSeverity] = useState<'Low' | 'Moderate' | 'High'>('Moderate');
  const [justSent, setJustSent] = useState(false);
  const [checkedItems, setCheckedItems] = useState<boolean[]>(() =>
    labels.checklistItems.map(() => false)
  );

  useEffect(() => {
    setCropName(getCropDisplayName(selectedCrop, lang));
  }, [selectedCrop, lang]);

  useEffect(() => {
    const refresh = () => setAlerts(getNearbyPestAlerts(location.pincode, location.district));
    refresh();
    window.addEventListener('veylor:pest-alerts-updated', refresh);
    return () => window.removeEventListener('veylor:pest-alerts-updated', refresh);
  }, [location.pincode, location.district]);

  const severityBadge = (sev: 'Low' | 'Moderate' | 'High') => {
    if (sev === 'High') {
      return {
        cls: 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]',
        text: labels.severityHigh,
      };
    }
    if (sev === 'Moderate') {
      return {
        cls: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]',
        text: labels.severityModerate,
      };
    }
    return {
      cls: 'bg-[#DCFCE7] text-[#14532D] border-[#86EFAC]',
      text: labels.severityLow,
    };
  };

  const formatAlertLine = (a: AnonymousPestAlert) => {
    const where = a.pincode || a.district || 'nearby';
    const age = formatAgeLabel(a.timestamp, labels);
    if (lang === 'en') {
      return `${labels.alertPrefix}: ${a.pestName} ${labels.reportedIn} ${a.cropName} ${labels.near} ${where} - ${age}`;
    }
    return `${labels.alertPrefix}: ${a.cropName} (${a.pestName}) · ${where} - ${age}`;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cropName.trim() || !pestName.trim()) return;
    addAnonymousPestAlert({
      pincode: location.pincode,
      district: location.district || location.area || 'India',
      cropName: cropName.trim(),
      pestName: pestName.trim(),
      severity,
    });
    setPestName('');
    setShowForm(false);
    setJustSent(true);
    window.setTimeout(() => setJustSent(false), 3500);
  };

  const toggleCheck = (index: number) => {
    setCheckedItems((prev) => prev.map((val, i) => (i === index ? !val : val)));
  };

  const shareSummaryText = useMemo(() => {
    const loc = location.pincode || location.district || location.area || 'our area';
    const lines = [`${labels.shareHeader} (${loc})`, ''];
    if (alerts.length > 0) {
      alerts.slice(0, 4).forEach((a) => {
        lines.push(`⚠️ ${formatAlertLine(a)} [${a.severity}]`);
      });
    } else {
      lines.push(labels.noNearbyAlerts);
    }
    lines.push('');
    lines.push(`✅ ${labels.checklistTitle}: ${labels.checklistItems[0]}`);
    return lines.join('\n');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alerts, location, labels, lang]);

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareSummaryText)}`;

  return (
    <section className="rounded-3xl bg-white border border-[#E4DFD3] p-5 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] border border-[#FCD34D] px-2.5 py-0.5 text-[11px] font-bold text-[#92400E]">
              <Radio className="w-3 h-3" />
              {labels.demoModeBadge}
            </span>
            <span className="text-[11px] font-semibold text-[#57534E]">
              {labels.last14Days} · {location.pincode || location.district}
            </span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#1C1917] flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-[#EA580C]" />
            {labels.title}
          </h2>
          <p className="text-xs sm:text-sm text-[#57534E]">{labels.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-4 text-xs font-bold text-[#84CC16] cursor-pointer whitespace-nowrap"
          >
            {showForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showForm ? labels.cancelBtn : labels.reportManuallyBtn}
          </button>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] hover:bg-[#1FB857] px-4 text-xs font-extrabold text-[#052E16] transition whitespace-nowrap"
          >
            <Share2 className="w-4 h-4" />
            {labels.shareWhatsApp}
          </a>
        </div>
      </div>

      {/* Confirmation Banner */}
      {justSent && (
        <div className="rounded-2xl bg-[#F0FDF4] border border-[#86EFAC] px-4 py-3 flex items-center gap-2 text-xs sm:text-sm font-bold text-[#14532D]">
          <Check className="w-4 h-4 text-[#16A34A]" />
          <span>{labels.alertSent}</span>
        </div>
      )}

      {/* Manual Anonymous Report Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-[#FAF9F5] border border-[#E4DFD3] p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#1C1917]">{labels.cropLabel}</label>
              <input
                type="text"
                required
                value={cropName}
                onChange={(e) => setCropName(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#E4DFD3] bg-white px-3 text-sm font-semibold text-[#1C1917]"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#1C1917]">{labels.pestLabel}</label>
              <input
                type="text"
                required
                value={pestName}
                onChange={(e) => setPestName(e.target.value)}
                placeholder={labels.pestPlaceholder}
                className="w-full min-h-[42px] rounded-xl border border-[#E4DFD3] bg-white px-3 text-sm text-[#1C1917]"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#1C1917]">
                {labels.severityLabel}
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['Low', 'Moderate', 'High'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSeverity(lvl)}
                    className={`min-h-[42px] rounded-xl text-xs font-bold border transition cursor-pointer ${
                      severity === lvl
                        ? 'bg-[#0F3D2E] border-[#0F3D2E] text-[#84CC16]'
                        : 'bg-white border-[#E4DFD3] text-[#1C1917]'
                    }`}
                  >
                    {lvl === 'High'
                      ? labels.severityHigh
                      : lvl === 'Moderate'
                        ? labels.severityModerate
                        : labels.severityLow}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-[11px] text-[#57534E] inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#115E59] shrink-0" />
              <span>{labels.privacyNote}</span>
            </p>
            <button
              type="submit"
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#EA580C] px-4 text-xs sm:text-sm font-extrabold text-white cursor-pointer"
            >
              <Radio className="w-4 h-4" />
              {labels.alertBtn}
            </button>
          </div>
        </form>
      )}

      {/* Nearby Alerts List + Check My Field Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Alerts feed */}
        <div className="lg:col-span-7 space-y-2.5">
          {alerts.length === 0 ? (
            <div className="rounded-2xl bg-[#FAF9F5] border border-[#E4DFD3] p-5 text-sm text-[#57534E] text-center">
              {labels.noNearbyAlerts}
            </div>
          ) : (
            alerts.map((alert) => {
              const badge = severityBadge(alert.severity);
              const singleHref = `https://wa.me/?text=${encodeURIComponent(
                `${labels.shareHeader}\n⚠️ ${formatAlertLine(alert)} [${badge.text}]`
              )}`;
              return (
                <article
                  key={alert.id}
                  className="rounded-2xl bg-[#FAF9F5] border border-[#E4DFD3] p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${badge.cls}`}
                      >
                        {badge.text}
                      </span>
                      <span className="text-[11px] font-semibold text-[#57534E]">
                        {alert.district}
                        {alert.pincode ? ` · ${alert.pincode}` : ''}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#1C1917] leading-snug">
                      {formatAlertLine(alert)}
                    </p>
                  </div>
                  <a
                    href={singleHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={labels.shareWhatsApp}
                    aria-label={labels.shareWhatsApp}
                    className="h-9 w-9 shrink-0 rounded-xl bg-white border border-[#E4DFD3] text-[#15803D] hover:bg-[#DCFCE7] flex items-center justify-center transition"
                  >
                    <Share2 className="w-4 h-4" />
                  </a>
                </article>
              );
            })
          )}
        </div>

        {/* Check My Field Checklist */}
        <div className="lg:col-span-5 rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] p-4 space-y-3">
          <h3 className="font-display text-sm sm:text-base font-extrabold text-[#14532D] flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-[#16A34A]" />
            {labels.checklistTitle}
          </h3>
          <div className="space-y-2">
            {labels.checklistItems.map((item, idx) => {
              const checked = Boolean(checkedItems[idx]);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => toggleCheck(idx)}
                  className="w-full text-left flex items-start gap-2.5 text-xs sm:text-sm cursor-pointer group"
                >
                  {checked ? (
                    <CheckSquare className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-4 h-4 text-[#166534]/60 group-hover:text-[#15803D] shrink-0 mt-0.5" />
                  )}
                  <span
                    className={`leading-snug ${
                      checked ? 'line-through text-[#166534]/60' : 'text-[#14532D] font-medium'
                    }`}
                  >
                    {item}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Privacy reminder & disclaimer */}
      <div className="space-y-1 pt-2 border-t border-[#E4DFD3]">
        <p className="text-[11px] text-[#57534E] flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#115E59]" />
          <span>{labels.privacyNote}</span>
        </p>
        <p className="text-[11px] text-[#78716C] leading-relaxed pl-5">
          {polish.pestRadarDisclaimer}
        </p>
      </div>
    </section>
  );
}
