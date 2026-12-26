import { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Package,
  QrCode,
  Send,
  X,
} from 'lucide-react';
import { CROPS } from '../data/farmData';
import { fetchB2BLots, getSavedBids, submitB2BBid } from '../services/api';
import { tBi } from '../services/i18n';
import type { B2BBid, B2BLot, CropId, Language } from '../types';

export function B2BPortalView({
  lang,
  onInspectBatch,
}: {
  lang: Language;
  onInspectBatch: (batchId: string) => void;
}) {
  const [lots, setLots] = useState<B2BLot[]>([]);
  const [bids, setBids] = useState<B2BBid[]>(() => getSavedBids());
  const [cropFilter, setCropFilter] = useState<'All' | CropId>('All');
  const [locationQuery, setLocationQuery] = useState('');
  const [minQty, setMinQty] = useState(0);

  const [bidLot, setBidLot] = useState<B2BLot | null>(null);
  const [companyName, setCompanyName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [qty, setQty] = useState('25');
  const [bidPrice, setBidPrice] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchB2BLots().then(setLots);
  }, []);

  const filtered = lots.filter((l) => {
    if (cropFilter !== 'All' && l.crop !== cropFilter) return false;
    if (locationQuery.trim()) {
      const q = locationQuery.trim().toLowerCase();
      const hay = `${l.village} ${l.district} ${l.state || ''} ${l.pincode || ''} ${l.farmerOrFpo}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (l.quantityQuintals < minQty) return false;
    return true;
  });

  const openBidModal = (lot: B2BLot) => {
    setBidLot(lot);
    setQty(String(Math.min(lot.quantityQuintals, 25)));
    setBidPrice(String(lot.expectedPricePerQtl));
    setNote('');
  };

  const handleSubmitBid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bidLot || !companyName.trim() || !contactPhone.trim()) return;
    setSubmitting(true);
    const created = await submitB2BBid({
      lotId: bidLot.id,
      batchId: bidLot.batchId,
      cropLabel: `${bidLot.crop} — ${bidLot.variety}`,
      companyName: companyName.trim(),
      contactPhone: contactPhone.trim(),
      quantityQuintals: Math.max(1, Number(qty) || 1),
      bidPricePerQtl: Math.max(100, Number(bidPrice) || bidLot.expectedPricePerQtl),
      note: note.trim(),
    });
    setBids((prev) => [created, ...prev]);
    setSubmitting(false);
    setBidLot(null);
    setCompanyName('');
    setContactPhone('');
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-[#115E59] p-6 sm:p-8 text-[#FAF9F5] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-semibold text-[#84CC16] flex items-center gap-1.5">
            <Building2 className="w-4 h-4" />
            {lang === 'te' ? 'డైరెక్ట్ B2B కంపెనీ వేదిక' : 'Direct Organic Buyer & Exporter Portal'}
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold leading-tight">
            {lang === 'te'
              ? 'ధృవీకరించిన రసాయన రహిత బల్క్ పంటలు'
              : 'Source Verified Zero-Chemical Bulk Lots'}
          </h1>
          <p className="text-sm text-[#FAF9F5]/85">
            {lang === 'te'
              ? 'QR సర్టిఫికెట్ ఉన్న ఎఫ్‌పీఓ పంటలను మధ్యవర్తులు లేకుండా నేరుగా బిడ్ చేసి కొనుగోలు చేయండి.'
              : 'Every lot links directly to a scannable Veylor QR certificate. Submit direct bulk bids with zero middlemen.'}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 shrink-0">
          <div className="rounded-2xl bg-white/10 p-3.5 text-center">
            <p className="font-display text-2xl font-extrabold tabular-nums">{lots.length}</p>
            <p className="text-[11px] text-[#FAF9F5]/80">Verified Lots</p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3.5 text-center">
            <p className="font-display text-2xl font-extrabold tabular-nums">
              {lots.reduce((s, l) => s + l.quantityQuintals, 0)}
            </p>
            <p className="text-[11px] text-[#FAF9F5]/80">Quintals Open</p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={cropFilter}
          onChange={(e) => setCropFilter(e.target.value as 'All' | CropId)}
          className="min-h-[44px] rounded-xl border border-[#E4DFD3] bg-white px-4 text-sm font-semibold"
        >
          <option value="All">{lang === 'te' ? 'అన్ని పంటలు' : 'All Crops'}</option>
          {CROPS.map((c) => (
            <option key={c.id} value={c.id}>
              {tBi(c, lang)}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={locationQuery}
          onChange={(e) => setLocationQuery(e.target.value)}
          placeholder={
            lang === 'te'
              ? 'ఏదైనా గ్రామం, జిల్లా, రాష్ట్రం లేదా పిన్ కోడ్'
              : 'Filter by any village, district, state or PIN'
          }
          aria-label="Filter lots by location"
          className="min-h-[44px] min-w-[210px] rounded-xl border border-[#E4DFD3] bg-white px-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#0F3D2E]"
        />
        <select
          value={minQty}
          onChange={(e) => setMinQty(Number(e.target.value))}
          className="min-h-[44px] rounded-xl border border-[#E4DFD3] bg-white px-4 text-sm font-semibold"
        >
          <option value={0}>Any quantity</option>
          <option value={30}>30+ Quintals</option>
          <option value={50}>50+ Quintals</option>
          <option value={100}>100+ Quintals</option>
        </select>
      </div>

      {/* Verified Harvest Lots */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((lot) => (
          <article
            key={lot.id}
            className="rounded-3xl bg-white border border-[#E4DFD3] p-5 sm:p-6 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
                <span className="font-bold text-[#115E59] inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#84CC16]" />
                  0% Chemical · Grade {lot.grade}
                </span>
                <span className="font-mono">{lot.batchId}</span>
              </div>
              <h2 className="font-display text-xl font-extrabold text-[#1C1917]">
                {lot.crop} — {lot.variety}
              </h2>
              <p className="text-sm text-[#57534E]">
                {lot.farmerOrFpo} · {lot.village}, {lot.district}
              </p>

              <div className="grid grid-cols-3 gap-2 pt-2">
                <div className="rounded-xl bg-[#FAF9F5] p-3">
                  <p className="text-[11px] text-[#57534E]">Available</p>
                  <p className="font-display text-base font-extrabold tabular-nums text-[#1C1917]">
                    {lot.quantityQuintals} qtl
                  </p>
                </div>
                <div className="rounded-xl bg-[#FAF9F5] p-3">
                  <p className="text-[11px] text-[#57534E]">Target Price</p>
                  <p className="font-display text-base font-extrabold tabular-nums text-[#0F3D2E]">
                    ₹{lot.expectedPricePerQtl.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="rounded-xl bg-[#FAF9F5] p-3">
                  <p className="text-[11px] text-[#57534E]">Moisture</p>
                  <p className="font-display text-base font-extrabold tabular-nums text-[#1C1917]">
                    {lot.moisturePct}%
                  </p>
                </div>
              </div>
              <p className="text-xs text-[#57534E]">
                Natural inputs: {lot.naturalInputs.join(' · ')}
              </p>
            </div>

            <div className="pt-3 border-t border-[#E4DFD3] flex flex-wrap gap-2">
              <button
                onClick={() => onInspectBatch(lot.batchId)}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F3F1E8] px-4 text-xs sm:text-sm font-bold text-[#1C1917] hover:bg-[#E4DFD3] cursor-pointer whitespace-nowrap"
              >
                <QrCode className="w-4 h-4 text-[#0F3D2E]" />
                {lang === 'te' ? 'QR తనిఖీ' : 'View QR Proof'}
              </button>
              <button
                onClick={() => openBidModal(lot)}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F3D2E] px-4 text-xs sm:text-sm font-bold text-[#FAF9F5] hover:bg-[#165440] cursor-pointer whitespace-nowrap"
              >
                <Package className="w-4 h-4 text-[#84CC16]" />
                {lang === 'te' ? 'బల్క్ బిడ్ వేయండి' : 'Send Bulk Bid'}
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Submitted Buyer Bids */}
      {bids.length > 0 && (
        <div className="rounded-3xl bg-white border border-[#E4DFD3] p-5 sm:p-6 space-y-3">
          <h3 className="font-display text-lg font-bold text-[#1C1917]">
            {lang === 'te' ? 'మీరు పంపిన కొనుగోలు బిడ్‌లు' : 'Submitted Bulk Buy Requests'}
          </h3>
          <div className="divide-y divide-[#E4DFD3]">
            {bids.map((b) => (
              <div key={b.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                <div>
                  <p className="font-bold text-[#1C1917]">{b.companyName} · {b.cropLabel}</p>
                  <p className="text-xs text-[#57534E] tabular-nums">
                    {b.batchId} · {b.quantityQuintals} qtl @ ₹{b.bidPricePerQtl.toLocaleString('en-IN')}/qtl
                  </p>
                </div>
                <span className={`text-xs font-bold ${b.status === 'Pending Sync' ? 'text-[#EA580C]' : 'text-[#115E59]'}`}>
                  {b.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bulk Bid Modal */}
      {bidLot && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1C1917]/65 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSubmitBid}
            className="w-full max-w-md rounded-3xl bg-[#FAF9F5] border border-[#E4DFD3] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-[#1C1917]">
                Bulk Buy Request · {bidLot.batchId}
              </h2>
              <button
                type="button"
                onClick={() => setBidLot(null)}
                className="h-9 w-9 rounded-xl flex items-center justify-center hover:bg-[#F3F1E8] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#57534E]">
              {bidLot.crop} — {bidLot.variety} ({bidLot.farmerOrFpo})
            </p>
            <div className="space-y-3">
              <input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                required
                placeholder="Company / Supermarket Name"
                className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-white px-3.5 text-sm"
              />
              <input
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                required
                type="tel"
                placeholder="Procurement Contact Phone"
                className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-white px-3.5 text-sm tabular-nums"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  type="number"
                  min="1"
                  max={bidLot.quantityQuintals}
                  required
                  placeholder="Quintals"
                  className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-white px-3.5 text-sm tabular-nums"
                />
                <input
                  value={bidPrice}
                  onChange={(e) => setBidPrice(e.target.value)}
                  type="number"
                  min="100"
                  required
                  placeholder="Bid ₹/qtl"
                  className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-white px-3.5 text-sm tabular-nums"
                />
              </div>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                placeholder="Pickup schedule or packaging requirements..."
                className="w-full rounded-xl border border-[#E4DFD3] bg-white p-3 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F3D2E] text-sm font-bold text-white cursor-pointer"
            >
              <Send className="w-4 h-4 text-[#84CC16]" />
              {submitting ? 'Sending…' : 'Submit Direct Bid'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
