import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowUpRight,
  Landmark,
  Phone,
  Plus,
  Store,
  Users,
  X,
} from 'lucide-react';
import { findCatalogCrop, getCropDisplayName, toSelectedCrop } from '../data/cropsCatalog';
import { CROPS, GOVT_SCHEMES } from '../data/farmData';
import {
  createCommunityPost,
  fetchCommunityPosts,
  fetchMandiRates,
} from '../services/api';
import { getCopy, tBi } from '../services/i18n';
import type {
  CommunityPost,
  IndiaLocation,
  Language,
  MandiRateData,
  SelectedCrop,
} from '../types';
import { CropCatalogPicker } from './CropCatalogPicker';
import { LocationSearchPicker } from './LocationSearchPicker';
import { MandiProfitCalculator } from './MandiProfitCalculator';

export function MarketView({
  lang,
  location,
  onLocationChange,
  selectedCrop,
  onCropChange,
}: {
  lang: Language;
  location: IndiaLocation;
  onLocationChange: (loc: IndiaLocation) => void;
  selectedCrop: SelectedCrop;
  onCropChange: (crop: SelectedCrop) => void;
}) {
  const copy = getCopy(lang);
  const [subTab, setSubTab] = useState<'mandi' | 'connect' | 'schemes'>('mandi');
  const [mandi, setMandi] = useState<MandiRateData | null>(null);

  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [showPostForm, setShowPostForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priceLabel, setPriceLabel] = useState('');
  const [postLocation, setPostLocation] = useState<IndiaLocation>(location);
  const [sellerName, setSellerName] = useState('');
  const [phone, setPhone] = useState('');
  const [category, setCategory] = useState<CommunityPost['category']>('Seeds');
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    setPostLocation(location);
  }, [location]);

  useEffect(() => {
    const queryCrop = selectedCrop.isCustom ? selectedCrop.name : selectedCrop.id;
    fetchMandiRates(location.district || location.area, queryCrop, location.state).then(setMandi);
  }, [location.district, location.area, location.state, selectedCrop.id, selectedCrop.name, selectedCrop.isCustom]);

  useEffect(() => {
    fetchCommunityPosts().then(setPosts);
  }, []);

  const filteredPosts =
    categoryFilter === 'All' ? posts : posts.filter((p) => p.category === categoryFilter);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !sellerName.trim() || !phone.trim()) return;
    setPosting(true);
    const created = await createCommunityPost({
      category,
      title: title.trim(),
      description: description.trim(),
      priceLabel: priceLabel.trim() || (lang === 'te' ? 'ఫోన్ చేసి మాట్లాడండి' : 'Contact for price'),
      village: postLocation.area || postLocation.name,
      district: postLocation.district,
      state: postLocation.state,
      pincode: postLocation.pincode,
      sellerName: sellerName.trim(),
      phone: phone.trim(),
    });
    setPosts((prev) => [created, ...prev]);
    setTitle('');
    setDescription('');
    setPriceLabel('');
    setSellerName('');
    setPhone('');
    setPosting(false);
    setShowPostForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-extrabold text-[#1C1917]">{copy.marketTitle}</h1>
        <div className="inline-flex items-center p-1 rounded-2xl bg-[#F3F1E8] overflow-x-auto no-scrollbar">
          <button
            onClick={() => setSubTab('mandi')}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer ${
              subTab === 'mandi' ? 'bg-[#0F3D2E] text-[#FAF9F5]' : 'text-[#57534E]'
            }`}
          >
            <Store className="w-4 h-4" />
            {copy.tabMandi}
          </button>
          <button
            onClick={() => setSubTab('connect')}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer ${
              subTab === 'connect' ? 'bg-[#0F3D2E] text-[#FAF9F5]' : 'text-[#57534E]'
            }`}
          >
            <Users className="w-4 h-4" />
            {copy.tabConnect}
          </button>
          <button
            onClick={() => setSubTab('schemes')}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer ${
              subTab === 'schemes' ? 'bg-[#0F3D2E] text-[#FAF9F5]' : 'text-[#57534E]'
            }`}
          >
            <Landmark className="w-4 h-4" />
            {copy.tabSchemes}
          </button>
        </div>
      </div>

      {subTab === 'mandi' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {CROPS.map((c) => {
                const active = !selectedCrop.isCustom && selectedCrop.id === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => {
                      const cat = findCatalogCrop(c.id);
                      onCropChange(
                        cat
                          ? toSelectedCrop(cat, lang)
                          : { id: c.id, name: c.en, category: 'spices', isCustom: false, unit: '₹/qtl' }
                      );
                    }}
                    className={`min-h-[42px] rounded-xl px-4 text-sm font-bold cursor-pointer ${
                      active ? 'bg-[#0F3D2E] text-[#84CC16]' : 'bg-white border border-[#E4DFD3] text-[#1C1917]'
                    }`}
                  >
                    {tBi(c, lang)}
                  </button>
                );
              })}
              <CropCatalogPicker
                lang={lang}
                selectedCrop={selectedCrop}
                location={location}
                onSelectCrop={onCropChange}
                onSelectLocation={onLocationChange}
                variant="modal-trigger"
              />
            </div>
            <LocationSearchPicker
              lang={lang}
              value={location}
              onSelect={onLocationChange}
              variant="compact"
            />
          </div>

          <p className="text-xs font-semibold text-[#57534E]">
            {lang === 'te' ? 'ప్రస్తుత పంట:' : 'Showing rates for:'}{' '}
            <span className="text-[#0F3D2E] font-bold">{getCropDisplayName(selectedCrop, lang)}</span>
            {' · '}
            {location.area || location.district}
            {location.pincode ? ` (${location.pincode})` : ''}
          </p>

          {mandi && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-3xl bg-white border border-[#E4DFD3] p-5 sm:p-6">
                  <p className="text-xs text-[#57534E]">{copy.regularPrice}</p>
                  <p className="mt-1 font-display text-3xl sm:text-4xl font-extrabold tabular-nums text-[#1C1917]">
                    ₹{mandi.regularPrice.toLocaleString('en-IN')}
                  </p>
                  <p className="text-xs text-[#57534E] mt-1">{mandi.unit} · {lang === 'te' ? mandi.marketNameTe : mandi.marketNameEn}</p>
                </div>
                <div className="rounded-3xl bg-[#0F3D2E] p-5 sm:p-6 text-[#FAF9F5]">
                  <p className="text-xs text-[#84CC16]">{copy.organicPrice}</p>
                  <p className="mt-1 font-display text-3xl sm:text-4xl font-extrabold tabular-nums">
                    ₹{mandi.organicPrice.toLocaleString('en-IN')}
                  </p>
                  <p className="text-xs text-[#FAF9F5]/80 mt-1">+{mandi.premiumPercent}% premium</p>
                </div>
                <div className="rounded-3xl bg-white border border-[#E4DFD3] p-5 sm:p-6">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-[#57534E]">{copy.premiumGain}</p>
                    <span className={`inline-flex items-center gap-1 text-xs font-bold ${mandi.signal === 'Sell' ? 'text-[#0F3D2E]' : 'text-[#EA580C]'}`}>
                      {mandi.signal === 'Sell' ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                      {mandi.signal === 'Sell' ? copy.sellSignal : copy.holdSignal}
                    </span>
                  </div>
                  <p className="mt-1 font-display text-3xl font-extrabold tabular-nums text-[#EA580C]">
                    +₹{(mandi.organicPrice - mandi.regularPrice).toLocaleString('en-IN')}
                  </p>
                  <p className="text-xs text-[#57534E] mt-2">{lang === 'te' ? mandi.reasonTe : mandi.reasonEn}</p>
                </div>
              </div>

              <MandiProfitCalculator
                lang={lang}
                location={location}
                selectedCrop={selectedCrop}
                mandi={mandi}
              />

              <div className="rounded-3xl bg-white border border-[#E4DFD3] p-5 sm:p-6">
                <h2 className="font-display text-lg font-bold text-[#1C1917] mb-4">
                  {lang === 'te' ? '7 రోజుల ధరల పోలిక' : '7-Day Organic vs Regular Trend'}
                </h2>
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={mandi.trend} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="orgGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#84CC16" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#84CC16" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4DFD3" vertical={false} />
                      <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#57534E' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#57534E' }} axisLine={false} tickLine={false} width={56} domain={['dataMin - 200', 'dataMax + 200']} />
                      <Tooltip formatter={(value: unknown) => `₹${Number(value).toLocaleString('en-IN')}`} />
                      <Area type="monotone" dataKey="organic" name={copy.organicPrice} stroke="#0F3D2E" strokeWidth={2.5} fill="url(#orgGrad)" />
                      <Area type="monotone" dataKey="regular" name={copy.regularPrice} stroke="#EA580C" strokeWidth={2} fill="transparent" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          )}
          {!mandi && (
            <MandiProfitCalculator
              lang={lang}
              location={location}
              selectedCrop={selectedCrop}
              mandi={null}
            />
          )}
        </div>
      )}

      {subTab === 'connect' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {['All', 'Seeds', 'Desi Cow Products', 'Equipment Rental'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`min-h-[40px] rounded-xl px-3.5 text-xs sm:text-sm font-semibold cursor-pointer ${
                    categoryFilter === cat ? 'bg-[#0F3D2E] text-white' : 'bg-white border border-[#E4DFD3] text-[#1C1917]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <button
              onClick={() => setShowPostForm(true)}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#84CC16] px-4 text-sm font-bold text-[#0F3D2E] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {copy.postListing}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredPosts.map((post) => (
              <article key={post.id} className="rounded-3xl bg-white border border-[#E4DFD3] p-5 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-[#57534E]">
                    <span className="font-semibold text-[#115E59]">{post.category}</span>
                    <span>{post.village}, {post.district}</span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#1C1917]">{post.title}</h3>
                  <p className="text-sm text-[#57534E]">{post.description}</p>
                </div>
                <div className="pt-3 border-t border-[#E4DFD3] flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-[#EA580C]">{post.priceLabel}</p>
                    <p className="text-xs text-[#57534E]">{post.sellerName}</p>
                  </div>
                  <a href={`tel:${post.phone}`} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#0F3D2E] px-4 text-xs font-bold text-white">
                    <Phone className="w-4 h-4 text-[#84CC16]" />
                    {lang === 'te' ? 'కాల్' : 'Call'}
                  </a>
                </div>
              </article>
            ))}
          </div>

          {showPostForm && (
            <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1C1917]/60 p-4">
              <form onSubmit={handleCreatePost} className="w-full max-w-lg rounded-3xl bg-[#FAF9F5] border border-[#E4DFD3] p-6 space-y-3">
                <div className="flex justify-between items-center">
                  <h2 className="font-display text-xl font-bold">{copy.postListing}</h2>
                  <button type="button" onClick={() => setShowPostForm(false)} className="h-9 w-9 flex items-center justify-center cursor-pointer"><X className="w-5 h-5" /></button>
                </div>
                <select value={category} onChange={(e) => setCategory(e.target.value as CommunityPost['category'])} className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-white px-3 text-sm">
                  <option value="Seeds">Seeds</option>
                  <option value="Desi Cow Products">Desi Cow Products</option>
                  <option value="Equipment Rental">Equipment Rental</option>
                </select>
                <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Title" className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-white px-3 text-sm" />
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="Details..." className="w-full rounded-xl border border-[#E4DFD3] bg-white p-3 text-sm" />
                <div className="grid grid-cols-2 gap-3">
                  <input value={priceLabel} onChange={(e) => setPriceLabel(e.target.value)} placeholder="Price" className="min-h-[44px] rounded-xl border border-[#E4DFD3] bg-white px-3 text-sm" />
                  <input value={sellerName} onChange={(e) => setSellerName(e.target.value)} required placeholder="Your Name" className="min-h-[44px] rounded-xl border border-[#E4DFD3] bg-white px-3 text-sm" />
                </div>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} required type="tel" placeholder="Phone" className="w-full min-h-[44px] rounded-xl border border-[#E4DFD3] bg-white px-3 text-sm" />
                <LocationSearchPicker
                  lang={lang}
                  value={postLocation}
                  onSelect={setPostLocation}
                  variant="inline"
                />
                <button type="submit" disabled={posting} className="w-full min-h-[46px] rounded-xl bg-[#0F3D2E] text-sm font-bold text-white cursor-pointer">
                  {posting ? 'Posting…' : copy.postListing}
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {subTab === 'schemes' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {GOVT_SCHEMES.map((sch) => (
            <div
              key={sch.id}
              className={`rounded-3xl p-6 flex flex-col justify-between gap-4 border ${
                sch.helpline
                  ? 'bg-[#0F3D2E] text-[#FAF9F5] border-[#0F3D2E]'
                  : 'bg-white text-[#1C1917] border-[#E4DFD3]'
              }`}
            >
              <div className="space-y-2">
                <p className={`text-xs font-semibold ${sch.helpline ? 'text-[#84CC16]' : 'text-[#115E59]'}`}>
                  {sch.category}
                </p>
                <h3 className="font-display text-xl font-extrabold">
                  {lang === 'te' ? sch.nameTe : sch.nameEn}
                </h3>
                <p className={`text-sm leading-relaxed ${sch.helpline ? 'text-[#FAF9F5]/85' : 'text-[#57534E]'}`}>
                  {lang === 'te' ? sch.benefitTe : sch.benefitEn}
                </p>
                <p className={`text-xs ${sch.helpline ? 'text-[#FAF9F5]/70' : 'text-[#57534E]'}`}>
                  {lang === 'te' ? sch.eligibilityTe : sch.eligibilityEn}
                </p>
              </div>
              {sch.helpline && (
                <a
                  href={`tel:${sch.helpline}`}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#84CC16] px-5 text-sm font-extrabold text-[#0F3D2E]"
                >
                  <Phone className="w-4 h-4" />
                  {lang === 'te' ? `ఇప్పుడే కాల్ చేయండి: ${sch.helpline}` : `Call Toll-Free ${sch.helpline}`}
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
