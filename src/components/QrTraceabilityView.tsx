import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Download,
  Printer,
  QrCode,
  Search,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import { NATURAL_INPUT_OPTIONS } from '../data/farmData';
import {
  getSavedCertificates,
  openWhatsAppShare,
  saveCertificate,
  verifyBatchById,
} from '../services/api';
import { tBi } from '../services/i18n';
import type { IndiaLocation, Language, TraceStep, TrustCertificate } from '../types';
import { LocationSearchPicker } from './LocationSearchPicker';
import { QrCodeSvg, downloadQrSvgAsPng } from './QrCodeSvg';

function buildDefaultTimeline(cert: TrustCertificate): TraceStep[] {
  if (cert.timeline && cert.timeline.length > 0) return cert.timeline;
  return [
    {
      stage: { en: 'Farm Registered', te: 'పొలం నమోదు' },
      date: cert.harvestDate,
      detail: {
        en: `${cert.acres}-acre natural plot registered in ${cert.village}, ${cert.district}.`,
        te: `${cert.village}, ${cert.district} లో ${cert.acres} ఎకరాల సహజ పొలం నమోదైంది.`,
      },
      verified: true,
    },
    {
      stage: { en: 'Seed Check', te: 'విత్తన తనిఖీ' },
      date: cert.harvestDate,
      detail: {
        en: 'Untreated heirloom / non-GMO seeds verified with Beejamrutham.',
        te: 'బీజామృతంతో శుద్ధి చేసిన రసాయన రహిత విత్తనాలు.',
      },
      verified: true,
    },
    {
      stage: { en: 'Natural Care', te: 'సహజ పోషణ' },
      date: cert.harvestDate,
      detail: {
        en: `Inputs used: ${cert.naturalInputs.join(', ')}. Zero synthetic pesticides.`,
        te: `వాడినవి: ${cert.naturalInputs.join(', ')}. రసాయన మందులు వాడలేదు.`,
      },
      verified: true,
    },
    {
      stage: { en: 'Harvest', te: 'పంట కోత' },
      date: cert.harvestDate,
      detail: {
        en: `Harvested cleanly by ${cert.farmerName} with residue-free handling.`,
        te: `${cert.farmerName} గారు శుభ్రంగా కోత పూర్తి చేశారు.`,
      },
      verified: true,
    },
    {
      stage: { en: 'Zero-Chemical Verified', te: 'రసాయన రహిత ధృవీకరణ' },
      date: cert.issuedAt.slice(0, 10),
      detail: {
        en: `Batch ${cert.id} verified 0% chemical on Veylor Traceability Ledger.`,
        te: `బ్యాచ్ ${cert.id} 0% రసాయన రహితంగా ధృవీకరించబడింది.`,
      },
      verified: true,
    },
  ];
}

export function QrTraceabilityView({
  lang,
  location,
  initialBatchLookup,
}: {
  lang: Language;
  location: IndiaLocation;
  initialBatchLookup?: string;
}) {
  const [subTab, setSubTab] = useState<'generate' | 'scan'>(
    initialBatchLookup ? 'scan' : 'generate'
  );
  const [certs, setCerts] = useState<TrustCertificate[]>(() => getSavedCertificates());
  const [activeCert, setActiveCert] = useState<TrustCertificate>(
    () => getSavedCertificates()[0]
  );

  // Generator fields
  const [farmerName, setFarmerName] = useState('Ramesh Goud');
  const [cropName, setCropName] = useState('Guntur Teja Chilli');
  const [batchId, setBatchId] = useState(`VYL-2026-${Math.floor(1000 + Math.random() * 8999)}`);
  const [certLocation, setCertLocation] = useState<IndiaLocation>(location);
  const [acres, setAcres] = useState('2.5');
  const [harvestDate, setHarvestDate] = useState('2026-12-28');
  const [selectedInputs, setSelectedInputs] = useState<string[]>([
    'Jeevamrutham',
    'Cold-Pressed Neem Oil',
    'Panchagavya',
  ]);

  // Scanner & Verify state
  const [lookupInput, setLookupInput] = useState(initialBatchLookup || 'VYL-2026-8419');
  const [verifiedCert, setVerifiedCert] = useState<TrustCertificate | null>(() => {
    const found = initialBatchLookup
      ? getSavedCertificates().find((c) => c.id.toUpperCase() === initialBatchLookup.toUpperCase())
      : getSavedCertificates()[0];
    return found || null;
  });
  const [scanError, setScanError] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraNote, setCameraNote] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (initialBatchLookup) {
      setSubTab('scan');
      setLookupInput(initialBatchLookup);
      verifyBatchById(initialBatchLookup).then((res) => {
        if (res) setVerifiedCert(res);
      });
    }
  }, [initialBatchLookup]);

  const stopCamera = () => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    } catch {
      // ignore
    }
    streamRef.current = null;
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const handleLookup = async (rawValue: string) => {
    setScanError('');
    let candidate = rawValue.trim();
    if (!candidate) return;
    // Allow scanned JSON payloads from Veylor QR codes
    if (candidate.startsWith('{')) {
      try {
        const parsed = JSON.parse(candidate) as { id?: string };
        if (parsed.id) candidate = parsed.id;
      } catch {
        // treat as raw ID
      }
    }
    setLookupInput(candidate);
    const cert = await verifyBatchById(candidate);
    if (cert) {
      setVerifiedCert(cert);
    } else {
      setVerifiedCert(null);
      setScanError(
        lang === 'te'
          ? `బ్యాచ్ ID "${candidate}" దొరకలేదు. నమూనా IDలను ప్రయత్నించండి.`
          : `Batch ID "${candidate}" not found. Try one of the verified sample Batch IDs below.`
      );
    }
  };

  const startCameraScanner = async () => {
    setCameraNote('');
    setScanError('');
    try {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setCameraNote(
          lang === 'te'
            ? 'ఈ బ్రౌజర్‌లో కెమెరా అందుబాటులో లేదు. కింద బ్యాచ్ ID నమోదు చేసి తనిఖీ చేయండి.'
            : 'Camera access is not available in this browser preview. Use manual Batch ID lookup below.'
        );
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }

      // Use native BarcodeDetector if available (zero crash risk)
      const BD = (
        window as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => {
            detect: (el: HTMLVideoElement) => Promise<{ rawValue?: string }[]>;
          };
        }
      ).BarcodeDetector;

      if (typeof BD === 'function') {
        const detector = new BD({ formats: ['qr_code'] });
        scanTimerRef.current = window.setInterval(async () => {
          if (!videoRef.current || videoRef.current.readyState < 2) return;
          try {
            const codes = await detector.detect(videoRef.current);
            const raw = codes?.[0]?.rawValue;
            if (raw) {
              stopCamera();
              handleLookup(raw);
            }
          } catch {
            // ignore frame detection errors
          }
        }, 500);
      } else {
        setCameraNote(
          lang === 'te'
            ? 'కెమెరా తెరిచాము. ఆటో-స్కాన్ మద్దతు లేకపోతే కింద బ్యాచ్ IDని ఎంటర్ చేయండి.'
            : 'Camera live — if auto QR detection is unsupported on this device, enter the printed Batch ID below.'
        );
      }
    } catch {
      stopCamera();
      setCameraNote(
        lang === 'te'
          ? 'కెమెరా అనుమతి నిరాకరించబడింది. దయచేసి బ్యాచ్ ID ద్వారా తనిఖీ చేయండి.'
          : 'Camera permission unavailable in this preview. Use manual Batch ID lookup below.'
      );
    }
  };

  const toggleInput = (label: string) => {
    setSelectedInputs((prev) =>
      prev.includes(label) ? prev.filter((i) => i !== label) : [...prev, label]
    );
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cropName.trim() || !farmerName.trim()) return;
    const cleanId = (batchId.trim() || `VYL-2026-${Math.floor(1000 + Math.random() * 8999)}`).toUpperCase();
    const cert: TrustCertificate = {
      id: cleanId,
      farmerName: farmerName.trim(),
      cropName: cropName.trim(),
      village: certLocation.area || certLocation.name,
      district: certLocation.district,
      state: certLocation.state,
      pincode: certLocation.pincode,
      acres: Math.max(0.25, parseFloat(acres) || 1),
      harvestDate,
      naturalInputs: selectedInputs.length > 0 ? selectedInputs : ['Jeevamrutham'],
      issuedAt: new Date().toISOString(),
      carbonSavedKg: Math.round((parseFloat(acres) || 1) * 1400),
    };
    const saved = saveCertificate(cert);
    setCerts((prev) => [saved, ...prev.filter((c) => c.id !== saved.id)]);
    setActiveCert(saved);
    setBatchId(`VYL-2026-${Math.floor(1000 + Math.random() * 8999)}`);
  };

  const qrPayload = JSON.stringify({
    v: 1,
    id: activeCert.id,
    crop: activeCert.cropName,
    farmer: activeCert.farmerName,
    loc: `${activeCert.village}, ${activeCert.district}`,
    chem: '0%',
  });

  const handleShareCert = () => {
    openWhatsAppShare(
      `Veylor Verified Zero-Chemical Certificate\nBatch ID: ${activeCert.id}\nCrop: ${activeCert.cropName}\nFarmer: ${activeCert.farmerName} (${activeCert.village}, ${activeCert.district})\nHarvest: ${activeCert.harvestDate}\nInputs: ${activeCert.naturalInputs.join(', ')}\nSynthetic Chemicals: 0% Used`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-[#1C1917]">
            {lang === 'te' ? 'QR ట్రేసబిలిటీ & స్కానర్' : 'QR Traceability Suite'}
          </h1>
          <p className="text-sm text-[#57534E] mt-0.5">
            {lang === 'te'
              ? 'ఫామ్-టు-హోమ్ 0% రసాయన రహిత ధృవీకరణ సర్టిఫికెట్ & లైవ్ స్కానర్'
              : 'Generate real scannable Farm-to-Home certificates or verify any Batch ID'}
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-2xl bg-[#F3F1E8] self-start sm:self-auto">
          <button
            onClick={() => {
              stopCamera();
              setSubTab('generate');
            }}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold transition whitespace-nowrap cursor-pointer ${
              subTab === 'generate' ? 'bg-[#0F3D2E] text-[#FAF9F5]' : 'text-[#57534E]'
            }`}
          >
            <QrCode className="w-4 h-4" />
            {lang === 'te' ? 'QR సృష్టించు' : 'Generate QR'}
          </button>
          <button
            onClick={() => setSubTab('scan')}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold transition whitespace-nowrap cursor-pointer ${
              subTab === 'scan' ? 'bg-[#0F3D2E] text-[#FAF9F5]' : 'text-[#57534E]'
            }`}
          >
            <Camera className="w-4 h-4" />
            {lang === 'te' ? 'స్కాన్ & తనిఖీ' : 'Scan & Verify'}
          </button>
        </div>
      </div>

      {subTab === 'generate' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleGenerate}
            className="lg:col-span-6 rounded-3xl bg-white border border-[#E4DFD3] p-5 sm:p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-bold text-[#1C1917]">
              {lang === 'te' ? 'కొత్త బ్యాచ్ సర్టిఫికెట్' : 'Batch & Farm Details'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#57534E] mb-1">
                  {lang === 'te' ? 'పంట పేరు' : 'Crop Name'}
                </label>
                <input
                  value={cropName}
                  onChange={(e) => setCropName(e.target.value)}
                  required
                  className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#57534E] mb-1">
                  {lang === 'te' ? 'బ్యాచ్ ID' : 'Batch ID'}
                </label>
                <input
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value)}
                  required
                  className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] px-3.5 text-sm font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#57534E] mb-1">
                  {lang === 'te' ? 'రైతు పేరు' : 'Farmer Name'}
                </label>
                <input
                  value={farmerName}
                  onChange={(e) => setFarmerName(e.target.value)}
                  required
                  className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] px-3.5 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#57534E] mb-1">
                  {lang === 'te' ? 'గ్రామం / నగరం / జిల్లా / రాష్ట్రం / పిన్ కోడ్' : 'Farm Location (Village, City, District, State or PIN)'}
                </label>
                <LocationSearchPicker
                  lang={lang}
                  value={certLocation}
                  onSelect={setCertLocation}
                  variant="inline"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#57534E] mb-1">
                  {lang === 'te' ? 'కోత తేదీ' : 'Harvest Date'}
                </label>
                <input
                  type="date"
                  value={harvestDate}
                  onChange={(e) => setHarvestDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#57534E] mb-1">
                  {lang === 'te' ? 'విస్తీర్ణం (ఎకరాలు)' : 'Plot Size (Acres)'}
                </label>
                <input
                  type="number"
                  min="0.25"
                  step="0.25"
                  value={acres}
                  onChange={(e) => setAcres(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] px-3.5 text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#57534E] mb-2">
                {lang === 'te' ? 'వాడిన సహజ పోషకాలు' : 'Natural Inputs Used'}
              </p>
              <div className="flex flex-wrap gap-2">
                {NATURAL_INPUT_OPTIONS.map((opt) => {
                  const selected = selectedInputs.includes(opt.en);
                  return (
                    <button
                      type="button"
                      key={opt.id}
                      onClick={() => toggleInput(opt.en)}
                      className={`min-h-[36px] rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        selected ? 'bg-[#0F3D2E] text-[#84CC16]' : 'bg-[#F3F1E8] text-[#1C1917]'
                      }`}
                    >
                      {lang === 'te' ? opt.te : opt.en}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#84CC16] text-sm font-bold text-[#0F3D2E] hover:bg-[#99de2b] transition cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              {lang === 'te' ? 'QR సర్టిఫికెట్ సృష్టించండి' : 'Generate Verified QR Card'}
            </button>
          </form>

          {/* Verified Certificate Card */}
          <div className="lg:col-span-6 space-y-4">
            <div className="rounded-3xl bg-[#0F3D2E] p-6 sm:p-7 text-[#FAF9F5] space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-white/15 pb-4">
                <div>
                  <p className="text-xs font-semibold text-[#84CC16] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" />
                    Veylor Verified Zero-Chemical Certificate
                  </p>
                  <h3 className="font-display text-2xl font-extrabold mt-1">{activeCert.cropName}</h3>
                  <p className="text-sm text-[#FAF9F5]/80">
                    {activeCert.farmerName} · {activeCert.village}, {activeCert.district}
                  </p>
                </div>
                <span className="text-xs font-mono text-[#84CC16] tabular-nums shrink-0">
                  {activeCert.id}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-6">
                <div className="rounded-2xl bg-white p-3.5 shrink-0">
                  <QrCodeSvg id="veylor-qr-svg" value={qrPayload} size={156} fgColor="#0F3D2E" />
                </div>
                <div className="space-y-2 text-sm w-full">
                  <div className="flex justify-between border-b border-white/10 pb-1.5">
                    <span className="text-[#FAF9F5]/70">{lang === 'te' ? 'కోత తేదీ' : 'Harvest'}</span>
                    <span className="font-semibold tabular-nums">{activeCert.harvestDate}</span>
                  </div>
                  <div className="flex justify-between border-b border-white/10 pb-1.5">
                    <span className="text-[#FAF9F5]/70">{lang === 'te' ? 'రసాయనాలు' : 'Chemicals'}</span>
                    <span className="font-bold text-[#84CC16]">0% Used</span>
                  </div>
                  <div className="flex justify-between border-b border-white/10 pb-1.5">
                    <span className="text-[#FAF9F5]/70">{lang === 'te' ? 'స్థితి' : 'Status'}</span>
                    <span className="font-semibold text-white">
                      {activeCert.syncStatus === 'pending' ? 'Pending Sync' : 'Verified'}
                    </span>
                  </div>
                  <p className="text-xs text-[#FAF9F5]/80 pt-1">
                    {activeCert.naturalInputs.join(' · ')}
                  </p>
                </div>
              </div>

              <div className="no-print grid grid-cols-3 gap-2 pt-1">
                <button
                  onClick={() => downloadQrSvgAsPng('veylor-qr-svg', `${activeCert.id}.png`)}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#84CC16] px-3 text-xs font-bold text-[#0F3D2E] cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  PNG
                </button>
                <button
                  onClick={() => window.print()}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/25 px-3 text-xs font-semibold text-white cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  Print
                </button>
                <button
                  onClick={handleShareCert}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#115E59] px-3 text-xs font-bold text-white cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  WhatsApp
                </button>
              </div>
            </div>

            <div className="no-print rounded-2xl bg-white border border-[#E4DFD3] p-4 space-y-2">
              <p className="text-xs font-semibold text-[#57534E]">
                {lang === 'te' ? 'ధృవీకరించిన బ్యాచ్‌లు' : 'Saved Verified Batches'}
              </p>
              <div className="flex flex-wrap gap-2">
                {certs.slice(0, 6).map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setActiveCert(c)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      activeCert.id === c.id ? 'bg-[#0F3D2E] text-white' : 'bg-[#F3F1E8] text-[#1C1917]'
                    }`}
                  >
                    {c.id}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Tab 2: Safe Camera QR Scanner + Manual Batch ID Lookup */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 rounded-3xl bg-white border border-[#E4DFD3] p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#1C1917]">
              {lang === 'te' ? 'కెమెరా స్కానర్ / బ్యాచ్ ID' : 'Scan QR or Enter Batch ID'}
            </h2>

            <div className="relative overflow-hidden rounded-2xl bg-[#0F3D2E] aspect-square flex flex-col items-center justify-center text-white p-4">
              {cameraActive ? (
                <>
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                  <div className="relative z-10 w-48 h-48 border-2 border-[#84CC16] rounded-2xl" />
                  <button
                    onClick={stopCamera}
                    className="relative z-10 mt-4 inline-flex items-center gap-2 rounded-xl bg-[#EA580C] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    <CameraOff className="w-4 h-4" />
                    {lang === 'te' ? 'కెమెరా ఆపండి' : 'Stop Camera'}
                  </button>
                </>
              ) : (
                <div className="text-center space-y-3">
                  <QrCode className="w-16 h-16 mx-auto text-[#84CC16]" />
                  <p className="text-sm text-[#FAF9F5]/85">
                    {lang === 'te'
                      ? 'కెమెరాతో పంట బ్యాడ్జ్‌ను స్కాన్ చేయండి లేదా కింద బ్యాచ్ IDని ఎంటర్ చేయండి'
                      : 'Scan a Veylor QR badge with your camera or enter a Batch ID below'}
                  </p>
                  <button
                    onClick={startCameraScanner}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#84CC16] px-5 text-sm font-bold text-[#0F3D2E] hover:bg-[#99de2b] transition cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    {lang === 'te' ? 'కెమెరా స్కానర్ తెరవండి' : 'Open Camera Scanner'}
                  </button>
                </div>
              )}
            </div>

            {cameraNote && (
              <p className="text-xs text-[#EA580C] font-medium bg-[#EA580C]/10 rounded-xl p-3">
                {cameraNote}
              </p>
            )}

            <div className="flex gap-2">
              <input
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleLookup(lookupInput)}
                placeholder="VYL-2026-8419"
                className="flex-1 min-h-[46px] rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] px-4 text-sm font-mono uppercase"
              />
              <button
                onClick={() => handleLookup(lookupInput)}
                className="min-h-[46px] inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-4 text-sm font-bold text-white cursor-pointer"
              >
                <Search className="w-4 h-4 text-[#84CC16]" />
                {lang === 'te' ? 'తనిఖీ' : 'Verify'}
              </button>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-[#57534E]">
                {lang === 'te' ? 'నమూనా బ్యాచ్ IDలు:' : 'Verified sample Batch IDs:'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {certs.slice(0, 4).map((c) => (
                  <button
                    key={c.id}
                    onClick={() => handleLookup(c.id)}
                    className="rounded-lg bg-[#F3F1E8] px-2.5 py-1 text-xs font-mono font-semibold text-[#0F3D2E] hover:bg-[#E4DFD3] cursor-pointer"
                  >
                    {c.id}
                  </button>
                ))}
              </div>
            </div>

            {scanError && <p className="text-xs text-[#EA580C] font-semibold">{scanError}</p>}
          </div>

          {/* Full Farm-to-Home Traceability Timeline */}
          <div className="lg:col-span-7">
            {verifiedCert ? (
              <div className="rounded-3xl bg-white border border-[#E4DFD3] p-5 sm:p-7 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4DFD3] pb-4">
                  <div>
                    <p className="text-xs font-bold text-[#115E59] flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-[#84CC16]" />
                      {lang === 'te' ? '0% రసాయన రహిత ధృవీకరణ' : 'Verified Zero-Chemical Origin'}
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C1917] mt-1">
                      {verifiedCert.cropName}
                    </h2>
                    <p className="text-sm text-[#57534E]">
                      {verifiedCert.farmerName} · {verifiedCert.village}, {verifiedCert.district}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-xs font-bold text-[#0F3D2E]">{verifiedCert.id}</p>
                    <p className="text-xs text-[#57534E] tabular-nums">{verifiedCert.acres} acres</p>
                  </div>
                </div>

                <div>
                  <h3 className="font-display text-lg font-bold text-[#1C1917] mb-4">
                    {lang === 'te' ? 'ఫామ్-టు-హోమ్ ట్రేసబిలిటీ చరిత్ర' : 'Farm-to-Home Traceability Timeline'}
                  </h3>
                  <div className="space-y-4">
                    {buildDefaultTimeline(verifiedCert).map((step, i, arr) => (
                      <div key={step.stage.en} className="flex gap-4">
                        <div className="flex flex-col items-center">
                          <div className="w-8 h-8 rounded-full bg-[#0F3D2E] text-[#84CC16] flex items-center justify-center shrink-0">
                            <CheckCircle2 className="w-4 h-4" />
                          </div>
                          {i < arr.length - 1 && <div className="w-0.5 flex-1 bg-[#E4DFD3] my-1" />}
                        </div>
                        <div className="pb-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-display text-base font-bold text-[#1C1917]">
                              {tBi(step.stage, lang)}
                            </p>
                            <span className="text-xs text-[#57534E] tabular-nums">{step.date}</span>
                          </div>
                          <p className="text-sm text-[#57534E] mt-0.5">{tBi(step.detail, lang)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-3xl bg-white border border-[#E4DFD3] p-10 text-center text-sm text-[#57534E]">
                {lang === 'te'
                  ? 'పంట చరిత్ర చూడటానికి QR స్కాన్ చేయండి లేదా బ్యాచ్ ID నమోదు చేయండి.'
                  : 'Scan a QR code or select a sample Batch ID to inspect its full traceability timeline.'}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
