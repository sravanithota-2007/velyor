import { useEffect, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Droplets,
  FlaskConical,
  Leaf,
  Moon,
  Plane,
  Route,
  Sprout,
  Square,
  Volume2,
} from 'lucide-react';
import {
  COMPANION_GUIDES,
  CROPS,
  REMEDY_RECIPES,
  TRANSITION_ROADMAP,
  buildMandiData,
  getLunarFarmingGuidance,
} from '../data/farmData';
import { useSpeechSynthesis } from '../hooks/useVoice';
import { createDroneBooking, getDroneBookings } from '../services/api';
import { getCopy, getSprayTimerLabels, tBi } from '../services/i18n';
import type {
  CompanionCropId,
  CropId,
  DroneBooking,
  IndiaLocation,
  Language,
  RemedyId,
  ToolSubTab,
} from '../types';
import { SprayDoseHarvestTimer } from './SprayDoseHarvestTimer';

export function ToolsView({
  lang,
  location,
  initialSubTab = 'kashayam',
  onSavingsUpdate,
}: {
  lang: Language;
  location: IndiaLocation;
  initialSubTab?: ToolSubTab;
  onSavingsUpdate: (annualSavings: number) => void;
}) {
  const copy = getCopy(lang);
  const [subTab, setSubTab] = useState<ToolSubTab>(initialSubTab);
  const { isSpeaking, speak, stop } = useSpeechSynthesis();

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  // 1. Kashayam & Yield Estimator
  const [acres, setAcres] = useState(2);
  const [remedy, setRemedy] = useState<RemedyId>('Jeevamrutham');
  const [yieldCrop, setYieldCrop] = useState<CropId>('Chilli');
  const activeRecipe = REMEDY_RECIPES[remedy];
  const cropSpec = CROPS.find((c) => c.id === yieldCrop) || CROPS[0];
  const mandiRef = buildMandiData(location.district || location.area, yieldCrop, location.state);
  const expectedQtl = Number((acres * cropSpec.yieldPerAcreQtl * 0.96).toFixed(1));
  const expectedOrganicRev = Math.round(expectedQtl * mandiRef.organicPrice);
  const expectedChemRev = Math.round(expectedQtl * mandiRef.regularPrice);

  // 2. Carbon Credits Estimator
  const [carbonAcres, setCarbonAcres] = useState(3);
  const [carbonCrop, setCarbonCrop] = useState<CropId>('Paddy');
  const [organicYears, setOrganicYears] = useState(2);
  const cSpec = CROPS.find((c) => c.id === carbonCrop) || CROPS[1];
  const maturityBonus = Math.min(1.45, 0.85 + organicYears * 0.15);
  const co2SavedTonnes = Number((carbonAcres * cSpec.carbonFactorTonnes * maturityBonus).toFixed(2));
  const carbonIncomeInr = Math.round(co2SavedTonnes * 1650);
  const inputSavingsInr = Math.round(carbonAcres * 6200);

  useEffect(() => {
    if (subTab === 'carbon') {
      onSavingsUpdate(inputSavingsInr);
    }
  }, [inputSavingsInr, subTab, onSavingsUpdate]);

  // 3. Drone Booking Hub
  const [bookings, setBookings] = useState<DroneBooking[]>(() => getDroneBookings());
  const [droneFarmer, setDroneFarmer] = useState('');
  const [droneVillage, setDroneVillage] = useState(location.area || location.name);
  const [dronePhone, setDronePhone] = useState('');
  const [droneAcres, setDroneAcres] = useState(2);
  const [bioInput, setBioInput] = useState<DroneBooking['bioInput']>('Neem Oil');
  const [droneDate, setDroneDate] = useState('2026-12-27');
  const [droneSlot, setDroneSlot] = useState('6:00 AM – 8:00 AM');
  const [bookingMsg, setBookingMsg] = useState('');

  useEffect(() => {
    setDroneVillage(location.area || location.name);
  }, [location.area, location.name]);

  const handleBookDrone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!droneFarmer.trim() || !droneVillage.trim() || !dronePhone.trim()) return;
    const saved = await createDroneBooking({
      farmerName: droneFarmer.trim(),
      village: droneVillage.trim(),
      district: location.district || location.area,
      state: location.state,
      pincode: location.pincode,
      acres: droneAcres,
      bioInput,
      date: droneDate,
      slot: droneSlot,
      phone: dronePhone.trim(),
      estimatedCost: Math.round(droneAcres * 450),
    });
    setBookings((prev) => [saved, ...prev]);
    setDroneFarmer('');
    setDroneVillage('');
    setDronePhone('');
    setBookingMsg(
      lang === 'te'
        ? `డ్రోన్ స్లాట్ బుక్ అయింది (${saved.status})`
        : `Drone spraying slot ${saved.status === 'Pending Sync' ? 'saved offline (Pending Sync)' : 'confirmed'}!`
    );
  };

  // 4. Transition Planner
  const [activeYear, setActiveYear] = useState(1);

  // 5. Companion Planting & 6. Moon Cycle
  const [companionCrop, setCompanionCrop] = useState<CompanionCropId>('Chilli');
  const guide = COMPANION_GUIDES[companionCrop];
  const [dayOffset, setDayOffset] = useState(0);
  const selectedDate = new Date(Date.now() + dayOffset * 86400000);
  const lunar = getLunarFarmingGuidance(selectedDate);

  const sprayTimerLabels = getSprayTimerLabels(lang);

  const tabs: { id: ToolSubTab; label: string; icon: typeof FlaskConical }[] = [
    { id: 'kashayam', label: lang === 'te' ? 'కషాయం & దిగుబడి' : 'Kashayam & Yield', icon: FlaskConical },
    { id: 'spray-timer', label: sprayTimerLabels.tabLabel, icon: Droplets },
    { id: 'carbon', label: lang === 'te' ? 'కార్బన్ క్రెడిట్' : 'Carbon Credits', icon: Leaf },
    { id: 'drone', label: lang === 'te' ? 'డ్రోన్ బుకింగ్' : 'Drone Booking', icon: Plane },
    { id: 'transition', label: lang === 'te' ? 'సేంద్రీయ ప్లానర్' : 'Transition Plan', icon: Route },
    { id: 'companion', label: lang === 'te' ? 'పంట జతలు' : 'Panta Jathalu', icon: Sprout },
    { id: 'moon', label: lang === 'te' ? 'తిథి క్యాలెండర్' : 'Thithi Cycle', icon: CalendarDays },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <h1 className="font-display text-3xl font-extrabold text-[#1C1917]">{copy.toolsTitle}</h1>
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-[#F3F1E8] overflow-x-auto no-scrollbar">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => {
                  stop();
                  setSubTab(t.id);
                }}
                className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
                  subTab === t.id ? 'bg-[#0F3D2E] text-[#FAF9F5]' : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. Kashayam Recipe + Yield/Revenue Estimator */}
      {subTab === 'kashayam' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 rounded-3xl bg-white border border-[#E4DFD3] p-5 sm:p-6 space-y-5">
              <div className="grid grid-cols-2 gap-2.5">
                {(Object.keys(REMEDY_RECIPES) as RemedyId[]).map((id) => (
                  <button
                    key={id}
                    onClick={() => setRemedy(id)}
                    className={`min-h-[46px] rounded-xl px-3 text-sm font-bold text-left cursor-pointer ${
                      remedy === id ? 'bg-[#0F3D2E] text-[#84CC16]' : 'bg-[#F3F1E8] text-[#1C1917]'
                    }`}
                  >
                    {lang === 'te' ? REMEDY_RECIPES[id].nameTe : REMEDY_RECIPES[id].nameEn}
                  </button>
                ))}
              </div>
              <div>
                <div className="flex justify-between mb-1.5">
                  <span className="text-xs font-semibold text-[#57534E]">Land Area (Acres)</span>
                  <span className="font-display text-2xl font-extrabold tabular-nums text-[#0F3D2E]">{acres} ac</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="10"
                  step="0.5"
                  value={acres}
                  onChange={(e) => setAcres(parseFloat(e.target.value))}
                  className="w-full accent-[#0F3D2E]"
                />
              </div>
              <p className="text-sm text-[#57534E] rounded-2xl bg-[#FAF9F5] p-4 border border-[#E4DFD3]">
                {lang === 'te' ? activeRecipe.purposeTe : activeRecipe.purposeEn}
              </p>
            </div>

            <div className="lg:col-span-7 rounded-3xl bg-white border border-[#E4DFD3] p-5 sm:p-6 space-y-5">
              <div className="flex items-start justify-between gap-3 border-b border-[#E4DFD3] pb-3">
                <div>
                  <h2 className="font-display text-2xl font-extrabold text-[#1C1917]">
                    {lang === 'te' ? activeRecipe.nameTe : activeRecipe.nameEn}
                  </h2>
                  <p className="text-xs text-[#57534E]">
                    {lang === 'te' ? activeRecipe.fermentDaysTe : activeRecipe.fermentDays}
                  </p>
                </div>
                <button
                  onClick={() => {
                    if (isSpeaking) stop();
                    else {
                      const txt =
                        lang === 'te'
                          ? `${acres} ఎకరాలకు ${activeRecipe.nameTe}. ${activeRecipe.stepsTe.join('. ')}`
                          : `For ${acres} acres of ${activeRecipe.nameEn}. ${activeRecipe.stepsEn.join(' ')}`;
                      speak(txt, lang);
                    }
                  }}
                  className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-4 text-xs font-bold text-white cursor-pointer"
                >
                  {isSpeaking ? <Square className="w-3.5 h-3.5 fill-current" /> : <Volume2 className="w-4 h-4 text-[#84CC16]" />}
                  {lang === 'te' ? 'వినండి' : 'Listen'}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {activeRecipe.ingredients.map((item) => {
                  const qty = item.perAcre * acres;
                  return (
                    <div key={item.nameEn} className="rounded-2xl bg-[#FAF9F5] border border-[#E4DFD3] p-3.5">
                      <p className="font-display text-xl font-extrabold tabular-nums text-[#0F3D2E]">
                        {Number.isInteger(qty) ? qty : qty.toFixed(1)}{' '}
                        <span className="text-xs font-semibold text-[#57534E]">{lang === 'te' ? item.unitTe : item.unitEn}</span>
                      </p>
                      <p className="text-xs font-medium text-[#1C1917] mt-0.5">{lang === 'te' ? item.nameTe : item.nameEn}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Expected Yield & Revenue Estimator */}
          <div className="rounded-3xl bg-[#0F3D2E] p-6 text-[#FAF9F5] grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-5 space-y-2">
              <p className="text-xs font-semibold text-[#84CC16]">Yield & Organic Revenue Estimator</p>
              <h3 className="font-display text-xl font-bold">
                {lang === 'te' ? `${acres} ఎకరాలకు అంచనా దిగుబడి` : `Estimated Revenue for ${acres} Acres`}
              </h3>
              <select
                value={yieldCrop}
                onChange={(e) => setYieldCrop(e.target.value as CropId)}
                className="min-h-[42px] rounded-xl bg-white/10 border border-white/20 px-3.5 text-sm font-semibold text-white cursor-pointer"
              >
                {CROPS.map((c) => (
                  <option key={c.id} value={c.id} className="text-[#1C1917]">
                    {tBi(c, lang)}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl bg-white/10 p-4">
                <p className="text-xs text-[#FAF9F5]/75">Expected Yield</p>
                <p className="font-display text-2xl font-extrabold tabular-nums mt-1">{expectedQtl} qtl</p>
              </div>
              <div className="rounded-2xl bg-white/10 p-4">
                <p className="text-xs text-[#FAF9F5]/75">Regular Revenue</p>
                <p className="font-display text-2xl font-extrabold tabular-nums mt-1">
                  ₹{expectedChemRev.toLocaleString('en-IN')}
                </p>
              </div>
              <div className="rounded-2xl bg-[#84CC16] p-4 text-[#0F3D2E]">
                <p className="text-xs font-bold">Organic Revenue</p>
                <p className="font-display text-2xl font-extrabold tabular-nums mt-1">
                  ₹{expectedOrganicRev.toLocaleString('en-IN')}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Carbon Credit & Green Income Estimator */}
      {subTab === 'carbon' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 rounded-3xl bg-white border border-[#E4DFD3] p-6 space-y-5">
            <h2 className="font-display text-xl font-bold text-[#1C1917]">
              {lang === 'te' ? 'కార్బన్ క్రెడిట్ ఆదాయ గణన' : 'Carbon Credit Estimator'}
            </h2>
            <div>
              <label className="block text-xs font-semibold text-[#57534E] mb-1.5">Crop</label>
              <div className="grid grid-cols-2 gap-2">
                {CROPS.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setCarbonCrop(c.id)}
                    className={`min-h-[42px] rounded-xl text-sm font-bold cursor-pointer ${
                      carbonCrop === c.id ? 'bg-[#115E59] text-white' : 'bg-[#F3F1E8] text-[#1C1917]'
                    }`}
                  >
                    {tBi(c, lang)}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="flex justify-between mb-1.5">
                <span className="text-xs font-semibold text-[#57534E]">Zero-Chemical Acres</span>
                <span className="font-display text-xl font-bold tabular-nums text-[#0F3D2E]">{carbonAcres} ac</span>
              </div>
              <input type="range" min="1" max="20" value={carbonAcres} onChange={(e) => setCarbonAcres(Number(e.target.value))} className="w-full accent-[#115E59]" />
            </div>
            <div>
              <div className="flex justify-between mb-1.5">
                <span className="text-xs font-semibold text-[#57534E]">Organic Years</span>
                <span className="font-display text-xl font-bold tabular-nums text-[#0F3D2E]">{organicYears} yr</span>
              </div>
              <input type="range" min="1" max="5" value={organicYears} onChange={(e) => setOrganicYears(Number(e.target.value))} className="w-full accent-[#0F3D2E]" />
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-3xl bg-[#115E59] p-6 text-[#FAF9F5]">
              <p className="text-xs font-semibold text-[#84CC16]">CO₂ Sequestered / Year</p>
              <p className="mt-2 font-display text-5xl font-extrabold tabular-nums">
                {co2SavedTonnes}
                <span className="text-lg font-semibold ml-1">tCO₂e</span>
              </p>
              <p className="text-xs text-[#FAF9F5]/80 mt-2">
                Indicative rate: ₹1,650 / verified carbon credit tonne
              </p>
            </div>
            <div className="rounded-3xl bg-[#0F3D2E] p-6 text-[#FAF9F5]">
              <p className="text-xs font-semibold text-[#84CC16]">Extra Green Income / Year</p>
              <p className="mt-2 font-display text-5xl font-extrabold tabular-nums">
                ₹{carbonIncomeInr.toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-[#FAF9F5]/80 mt-2">
                Plus ₹{inputSavingsInr.toLocaleString('en-IN')} saved on chemical sprays
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 3. Agri-Drone Natural Spraying Booking Hub */}
      {subTab === 'drone' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleBookDrone}
            className="lg:col-span-6 rounded-3xl bg-white border border-[#E4DFD3] p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center gap-2 text-[#115E59]">
              <Plane className="w-5 h-5" />
              <h2 className="font-display text-xl font-bold text-[#1C1917]">
                {lang === 'te' ? 'సహజ డ్రోన్ పిచికారీ బుకింగ్' : 'Book Agri-Drone Bio-Spray Slot'}
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input value={droneFarmer} onChange={(e) => setDroneFarmer(e.target.value)} required placeholder={lang === 'te' ? 'రైతు పేరు' : 'Farmer Name'} className="min-h-[44px] rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] px-3.5 text-sm" />
              <input value={dronePhone} onChange={(e) => setDronePhone(e.target.value)} required type="tel" placeholder={lang === 'te' ? 'ఫోన్ నంబర్' : 'Phone Number'} className="min-h-[44px] rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] px-3.5 text-sm tabular-nums" />
              <input value={droneVillage} onChange={(e) => setDroneVillage(e.target.value)} required placeholder={lang === 'te' ? 'గ్రామం' : 'Village'} className="min-h-[44px] rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] px-3.5 text-sm" />
              <select value={bioInput} onChange={(e) => setBioInput(e.target.value as DroneBooking['bioInput'])} className="min-h-[44px] rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] px-3.5 text-sm font-medium">
                <option value="Neem Oil">Neem Oil Bio-Spray</option>
                <option value="Jeevamrutham">Jeevamrutham Foliar</option>
                <option value="Panchagavya">Panchagavya Tonic</option>
                <option value="Agniastram">Agniastram Extract</option>
              </select>
              <input type="date" value={droneDate} onChange={(e) => setDroneDate(e.target.value)} className="min-h-[44px] rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] px-3.5 text-sm" />
              <select value={droneSlot} onChange={(e) => setDroneSlot(e.target.value)} className="min-h-[44px] rounded-xl border border-[#E4DFD3] bg-[#FAF9F5] px-3.5 text-sm font-medium">
                <option value="6:00 AM – 8:00 AM">6:00 AM – 8:00 AM</option>
                <option value="8:00 AM – 10:00 AM">8:00 AM – 10:00 AM</option>
                <option value="4:30 PM – 6:30 PM">4:30 PM – 6:30 PM</option>
              </select>
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-xs font-semibold text-[#57534E]">
                  Acres ({location.district}, {location.state})
                </span>
                <span className="font-display font-bold text-[#0F3D2E] tabular-nums">{droneAcres} ac · ₹{Math.round(droneAcres * 450)}</span>
              </div>
              <input type="range" min="1" max="15" value={droneAcres} onChange={(e) => setDroneAcres(Number(e.target.value))} className="w-full accent-[#0F3D2E]" />
            </div>
            <button type="submit" className="w-full min-h-[48px] rounded-xl bg-[#0F3D2E] text-sm font-bold text-[#FAF9F5] hover:bg-[#165440] cursor-pointer">
              {lang === 'te' ? 'డ్రోన్ స్లాట్ బుక్ చేయండి' : 'Confirm Drone Slot'}
            </button>
            {bookingMsg && <p className="text-xs font-bold text-[#115E59]">{bookingMsg}</p>}
          </form>

          <div className="lg:col-span-6 rounded-3xl bg-white border border-[#E4DFD3] p-5 sm:p-6 space-y-4">
            <div className="overflow-hidden rounded-2xl aspect-[16/9]">
              <img
                src="/src/assets/images/hero_agri_drone_1798204189900.jpg"
                alt="Agri drone spraying organic Neem oil mist"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <p className="text-sm text-[#57534E]">
              ₹450 / acre · Zero synthetic chemicals allowed in Veylor bio-drone tanks.
            </p>
            {bookings.length > 0 && (
              <div className="divide-y divide-[#E4DFD3] border-t border-[#E4DFD3]">
                {bookings.map((b) => (
                  <div key={b.id} className="py-3 flex items-center justify-between gap-2 text-sm">
                    <div>
                      <p className="font-bold text-[#1C1917]">{b.bioInput} · {b.acres} ac</p>
                      <p className="text-xs text-[#57534E]">{b.village} · {b.date} · {b.slot}</p>
                    </div>
                    <span className={`text-xs font-bold ${b.status === 'Pending Sync' ? 'text-[#EA580C]' : 'text-[#115E59]'}`}>
                      {b.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. 1-to-3 Year Chemical-to-Organic Transition Planner */}
      {subTab === 'transition' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {TRANSITION_ROADMAP.map((stage) => (
              <button
                key={stage.year}
                onClick={() => setActiveYear(stage.year)}
                className={`min-h-[44px] rounded-xl px-5 text-sm font-bold cursor-pointer ${
                  activeYear === stage.year ? 'bg-[#0F3D2E] text-[#84CC16]' : 'bg-white border border-[#E4DFD3] text-[#1C1917]'
                }`}
              >
                {lang === 'te' ? `సంవత్సరం ${stage.year}` : `Year ${stage.year}`}
              </button>
            ))}
          </div>
          {TRANSITION_ROADMAP.filter((s) => s.year === activeYear).map((stage) => (
            <div key={stage.year} className="rounded-3xl bg-white border border-[#E4DFD3] p-6 space-y-4">
              <div>
                <p className="text-xs font-bold text-[#115E59]">
                  {lang === 'te' ? stage.yieldSafetyTe : stage.yieldSafetyEn}
                </p>
                <h2 className="font-display text-2xl font-extrabold text-[#1C1917] mt-1">
                  {lang === 'te' ? stage.titleTe : stage.titleEn}
                </h2>
              </div>
              <div className="space-y-2.5">
                {(lang === 'te' ? stage.actionsTe : stage.actionsEn).map((act, i) => (
                  <div key={i} className="flex items-start gap-3 text-sm text-[#1C1917]">
                    <CheckCircle2 className="w-5 h-5 text-[#84CC16] shrink-0 mt-0.5" />
                    <span>{act}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 5. Companion Planting (Panta Jathalu) */}
      {subTab === 'companion' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(['Chilli', 'Paddy', 'Cotton', 'Tomato'] as CompanionCropId[]).map((c) => (
              <button
                key={c}
                onClick={() => {
                  stop();
                  setCompanionCrop(c);
                }}
                className={`min-h-[42px] rounded-xl px-4 text-sm font-bold cursor-pointer ${
                  companionCrop === c ? 'bg-[#0F3D2E] text-[#84CC16]' : 'bg-white border border-[#E4DFD3] text-[#1C1917]'
                }`}
              >
                {lang === 'te' ? COMPANION_GUIDES[c].nameTe : COMPANION_GUIDES[c].nameEn}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 rounded-3xl bg-[#0F3D2E] p-6 text-white space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-extrabold">{lang === 'te' ? guide.nameTe : guide.nameEn}</h2>
                <button
                  onClick={() =>
                    isSpeaking ? stop() : speak(lang === 'te' ? guide.voiceSummaryTe : guide.voiceSummaryEn, lang)
                  }
                  className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#84CC16] px-3 text-xs font-bold text-[#0F3D2E] cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  Listen
                </button>
              </div>
              <p className="text-sm text-[#FAF9F5]/85">{lang === 'te' ? guide.layoutHintTe : guide.layoutHintEn}</p>
            </div>
            <div className="lg:col-span-7 space-y-3">
              {guide.companions.map((comp) => (
                <div key={comp.nameEn} className="rounded-2xl bg-white border border-[#E4DFD3] p-4 flex items-start gap-3">
                  <div className="w-3.5 h-10 rounded-full shrink-0 mt-0.5" style={{ backgroundColor: comp.color }} />
                  <div>
                    <p className="font-display font-bold text-[#1C1917]">{lang === 'te' ? comp.nameTe : comp.nameEn} · <span className="text-xs text-[#115E59]">{comp.ratio}</span></p>
                    <p className="text-sm text-[#57534E]">{lang === 'te' ? comp.roleTe : comp.roleEn}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6. Moon Cycle (Thithi) Calendar */}
      {subTab === 'moon' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 rounded-3xl bg-[#0F3D2E] p-6 text-white space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-[#84CC16]">{selectedDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>
                <h2 className="font-display text-2xl font-extrabold">{lang === 'te' ? lunar.thithiTe : lunar.thithiEn}</h2>
                <p className="text-xs text-[#FAF9F5]/80">{lang === 'te' ? lunar.pakshaTe : lunar.pakshaEn}</p>
              </div>
              <div className="w-14 h-14 rounded-full bg-[#1C1917] border border-[#84CC16]/40 overflow-hidden flex items-center justify-center relative">
                <div className="absolute inset-y-0 left-0 bg-[#FAF9F5]" style={{ width: `${lunar.illuminationPct}%` }} />
                <Moon className="w-5 h-5 opacity-0" />
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setDayOffset((d) => d - 1)} className="flex-1 min-h-[40px] rounded-xl bg-white/10 text-xs font-bold cursor-pointer">← Prev</button>
              <button onClick={() => setDayOffset(0)} className="px-3 min-h-[40px] rounded-xl bg-[#84CC16] text-[#0F3D2E] text-xs font-bold cursor-pointer">Today</button>
              <button onClick={() => setDayOffset((d) => d + 1)} className="flex-1 min-h-[40px] rounded-xl bg-white/10 text-xs font-bold cursor-pointer">Next →</button>
            </div>
          </div>
          <div className="lg:col-span-7 rounded-3xl bg-white border border-[#E4DFD3] p-5 space-y-3">
            {(lang === 'te' ? lunar.tasksTe : lunar.tasksEn).map((task) => (
              <div key={task.title} className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[#84CC16] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-sm text-[#1C1917]">{task.title} <span className="text-xs text-[#115E59]">· {task.category}</span></p>
                  <p className="text-xs sm:text-sm text-[#57534E]">{task.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {/* 7. Smart Spray Dose & Safe Harvest Timer */}
      {subTab === 'spray-timer' && <SprayDoseHarvestTimer lang={lang} />}
    </div>
  );
}
