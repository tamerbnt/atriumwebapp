import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  ListChecks,
  Plus,
  Trash2,
} from 'lucide-react';
import type { BusinessCategory, WebsiteLanguage } from '../../../types';
import { getWebsiteStrings } from '../../../website/resources/i18n';

interface CustomSectionsCrudPanelProps {
  customSections: Record<string, unknown>;
  category: BusinessCategory;
  lang: WebsiteLanguage;
  onUpdateCustomSections: (next: Record<string, unknown>) => void;
}

type CrudTab =
  | 'plans'
  | 'scheduleSlots'
  | 'featureCards'
  | 'milestones'
  | 'testimonials'
  | 'faqs'
  | 'logoStrip'
  | 'blockedDays'
  | 'mapPins';

interface PlanEntry {
  id?: string;
  title: string;
  price: number;
  yearlyPrice?: number;
  currency?: string;
  perks?: string[];
  highlighted?: boolean;
}

interface FeatureCardEntry {
  id?: string;
  title: string;
  desc: string;
  tag?: string;
}

interface ScheduleSlotEntry {
  day: string;
  time: string;
  activity: string;
  coach?: string;
}

interface MilestoneEntry {
  code?: string;
  title: string;
  desc: string;
}

interface TestimonialEntry {
  quote: string;
  author: string;
}

interface FaqEntry {
  q: string;
  a: string;
}

interface MapPinEntry {
  id: string;
  label: string;
  subLabel?: string;
  address?: string;
  lat: number;
  lng: number;
  pinKind: 'branch' | 'property' | 'neighborhood' | 'hub' | 'relay' | 'emergency';
}

function reorderList<T>(arr: T[], idx: number, delta: -1 | 1): T[] {
  const target = idx + delta;
  if (target < 0 || target >= arr.length) return arr;
  const copy = [...arr];
  const [picked] = copy.splice(idx, 1);
  copy.splice(target, 0, picked);
  return copy;
}

export const CustomSectionsCrudPanel: React.FC<CustomSectionsCrudPanelProps> = ({
  customSections,
  category,
  lang,
  onUpdateCustomSections,
}) => {
  const s = getWebsiteStrings(lang);
  const [activeTab, setActiveTab] = useState<CrudTab>('plans');
  const [featureTargetKey, setFeatureTargetKey] = useState<
    'featureCards' | 'featureCardsSecondary'
  >('featureCards');

  // Local creation inputs
  const [newPlanTitle, setNewPlanTitle] = useState('');
  const [newPlanPrice, setNewPlanPrice] = useState('4500');
  const [newPlanYearly, setNewPlanYearly] = useState('3600');
  const [newPlanPerks, setNewPlanPerks] = useState('');

  const [newCardTitle, setNewCardTitle] = useState('');
  const [newCardDesc, setNewCardDesc] = useState('');
  const [newCardTag, setNewCardTag] = useState('');

  const [newSlotDay, setNewSlotDay] = useState('LUN');
  const [newSlotTime, setNewSlotTime] = useState('09:00');
  const [newSlotActivity, setNewSlotActivity] = useState('');
  const [newSlotCoach, setNewSlotCoach] = useState('');

  const [newMileCode, setNewMileCode] = useState('01');
  const [newMileTitle, setNewMileTitle] = useState('');
  const [newMileDesc, setNewMileDesc] = useState('');

  const [newTestiQuote, setNewTestiQuote] = useState('');
  const [newTestiAuthor, setNewTestiAuthor] = useState('');

  const [newFaqQ, setNewFaqQ] = useState('');
  const [newFaqA, setNewFaqA] = useState('');

  const [newLogoName, setNewLogoName] = useState('');

  const [newPinLabel, setNewPinLabel] = useState('');
  const [newPinAddr, setNewPinAddr] = useState('');
  const [newPinLat, setNewPinLat] = useState('36.7538');
  const [newPinLng, setNewPinLng] = useState('3.0588');
  const [newPinKind, setNewPinKind] = useState<MapPinEntry['pinKind']>(
    category === 'real_estate'
      ? 'property'
      : category === 'logistics_delivery'
        ? 'relay'
        : category === 'medical_clinic'
          ? 'emergency'
          : 'branch'
  );

  const patchKey = (key: string, val: unknown) => {
    onUpdateCustomSections({
      ...customSections,
      [key]: val,
    });
  };

  const plans = (Array.isArray(customSections.plans)
    ? customSections.plans
    : []) as PlanEntry[];
  const featureCards = (Array.isArray(customSections[featureTargetKey])
    ? customSections[featureTargetKey]
    : []) as FeatureCardEntry[];
  const scheduleSlots = (Array.isArray(customSections.scheduleSlots)
    ? customSections.scheduleSlots
    : []) as ScheduleSlotEntry[];
  const milestones = (Array.isArray(customSections.milestones)
    ? customSections.milestones
    : []) as MilestoneEntry[];
  const testimonials = (Array.isArray(customSections.testimonials)
    ? customSections.testimonials
    : []) as TestimonialEntry[];
  const faqs = (Array.isArray(customSections.faqs)
    ? customSections.faqs
    : []) as FaqEntry[];
  const logoStrip = (Array.isArray(customSections.logoStrip)
    ? customSections.logoStrip
    : []) as string[];
  const blockedDays = new Set<number>(
    Array.isArray(customSections.blockedDays)
      ? (customSections.blockedDays as number[])
      : []
  );
  const mapPins = (Array.isArray(customSections.mapPins)
    ? customSections.mapPins
    : []) as MapPinEntry[];

  const tabOptions: Array<{ id: CrudTab; label: string }> = [
    { id: 'plans', label: lang === 'ar' ? 'الخطط (4 كحد أقصى)' : lang === 'en' ? 'Plans (max 4)' : 'Formules (max 4)' },
    { id: 'featureCards', label: lang === 'ar' ? 'البطاقات والمناطق' : lang === 'en' ? 'Feature Cards' : 'Cartes & Zones' },
    { id: 'scheduleSlots', label: lang === 'ar' ? 'الجدول' : lang === 'en' ? 'Schedule' : 'Planning' },
    { id: 'milestones', label: lang === 'ar' ? 'المراحل' : lang === 'en' ? 'Milestones' : 'Jalons' },
    { id: 'testimonials', label: lang === 'ar' ? 'الشهادات' : lang === 'en' ? 'Testimonials' : 'Témoignages' },
    { id: 'faqs', label: 'FAQ' },
    { id: 'logoStrip', label: lang === 'ar' ? 'الشركاء' : lang === 'en' ? 'Partners' : 'Partenaires' },
    { id: 'blockedDays', label: lang === 'ar' ? 'التوفر' : lang === 'en' ? 'Calendar' : 'Calendrier' },
    { id: 'mapPins', label: lang === 'ar' ? 'نقاط الخريطة' : lang === 'en' ? 'Map Pins' : 'Points Carte' },
  ];

  return (
    <div
      data-sq="card"
      data-sq-border="solid"
      className="p-4 bg-[var(--card)] space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ListChecks size={15} className="text-[var(--brand-text)]" />
          <h3 className="t-small font-semibold text-[var(--ink)]">
            {lang === 'ar'
              ? 'محتوى الأقسام المخصصة'
              : lang === 'en'
                ? 'Section Collections Content'
                : 'Contenu des sections modulaires'}
          </h3>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {tabOptions.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
              activeTab === tab.id
                ? 'border-[var(--pri,#E8643F)] bg-[var(--pri,#E8643F)]/10 text-[var(--ink)]'
                : 'border-black/10 opacity-75 hover:opacity-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Plans CRUD (max 4) */}
      {activeTab === 'plans' && (
        <div className="space-y-2.5 text-xs">
          <div className="space-y-1.5">
            {plans.map((p, idx) => (
              <div
                key={p.id || idx}
                className="flex items-center justify-between gap-2 p-2 rounded-lg border border-black/10 bg-white text-[#14110F]/90 text-[#14110F]"
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate">{p.title}</div>
                  <div className="text-[11px] opacity-70 tabular-nums">
                    {p.price} {p.currency || 'DZD'} / {s.monthlyLabel} ·{' '}
                    {p.yearlyPrice ?? Math.round(p.price * 0.8)} / {s.yearlyLabel}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    aria-label="Highlight"
                    onClick={() =>
                      patchKey(
                        'plans',
                        plans.map((item, i) => ({
                          ...item,
                          highlighted: i === idx ? !item.highlighted : false,
                        }))
                      )
                    }
                    className={`px-2 py-1 rounded border text-[10px] font-bold ${
                      p.highlighted ? 'bg-amber-100 border-amber-400 text-[#14110F]' : 'bg-white text-[#14110F] border-black/10'
                    }`}
                  >
                    ★
                  </button>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => patchKey('plans', reorderList(plans, idx, -1))}
                    className="w-7 h-7 rounded border border-black/10 bg-white text-[#14110F] flex items-center justify-center disabled:opacity-30"
                  >
                    <ArrowUp size={12} />
                  </button>
                  <button
                    type="button"
                    disabled={idx >= plans.length - 1}
                    onClick={() => patchKey('plans', reorderList(plans, idx, 1))}
                    className="w-7 h-7 rounded border border-black/10 bg-white text-[#14110F] flex items-center justify-center disabled:opacity-30"
                  >
                    <ArrowDown size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      patchKey(
                        'plans',
                        plans.filter((_, i) => i !== idx)
                      )
                    }
                    className="w-7 h-7 rounded border border-red-200 bg-red-50 text-red-600 flex items-center justify-center"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {plans.length < 4 && (
            <div className="p-2.5 rounded-xl border border-black/10 bg-black/[0.02] space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={newPlanTitle}
                  onChange={(e) => setNewPlanTitle(e.target.value)}
                  placeholder="Plan title"
                  className="h-8 px-2.5 rounded-lg border border-black/15 bg-white text-[#14110F]"
                />
                <input
                  type="number"
                  value={newPlanPrice}
                  onChange={(e) => setNewPlanPrice(e.target.value)}
                  placeholder={s.monthlyLabel}
                  className="h-8 px-2.5 rounded-lg border border-black/15 bg-white"
                />
                <input
                  type="number"
                  value={newPlanYearly}
                  onChange={(e) => setNewPlanYearly(e.target.value)}
                  placeholder={s.yearlyLabel}
                  className="h-8 px-2.5 rounded-lg border border-black/15 bg-white"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newPlanPerks}
                  onChange={(e) => setNewPlanPerks(e.target.value)}
                  placeholder="Perks separated by commas"
                  className="flex-1 h-8 px-2.5 rounded-lg border border-black/15 bg-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newPlanTitle.trim()) return;
                    const priceNum = Number(newPlanPrice) || 0;
                    const yearlyNum = Number(newPlanYearly) || Math.round(priceNum * 0.8);
                    const next: PlanEntry[] = [
                      ...plans,
                      {
                        id: `plan-${Date.now()}`,
                        title: newPlanTitle.trim(),
                        price: priceNum,
                        yearlyPrice: yearlyNum,
                        currency: 'DZD',
                        perks: newPlanPerks
                          .split(',')
                          .map((x) => x.trim())
                          .filter(Boolean),
                      },
                    ].slice(0, 4);
                    patchKey('plans', next);
                    setNewPlanTitle('');
                    setNewPlanPerks('');
                  }}
                  className="px-3 h-8 rounded-lg bg-[#14110F] text-white font-semibold inline-flex items-center gap-1"
                >
                  <Plus size={12} />
                  <span>Add</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Feature Cards Primary / Secondary CRUD */}
      {activeTab === 'featureCards' && (
        <div className="space-y-2.5 text-xs">
          <div className="flex gap-2">
            {(
              [
                { k: 'featureCards' as const, label: 'Primary Cards' },
                { k: 'featureCardsSecondary' as const, label: 'Secondary / Zones' },
              ]
            ).map((opt) => (
              <button
                key={opt.k}
                type="button"
                onClick={() => setFeatureTargetKey(opt.k)}
                className={`px-2.5 py-1 rounded border text-[11px] font-semibold ${
                  featureTargetKey === opt.k
                    ? 'border-[#14110F] bg-[#14110F] text-white'
                    : 'border-black/15 bg-white text-[#14110F]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            {featureCards.map((c, idx) => (
              <div
                key={c.id || idx}
                className="flex items-center justify-between gap-2 p-2 rounded-lg border border-black/10 bg-white/80"
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate">
                    {c.title} {c.tag ? `· [${c.tag}]` : ''}
                  </div>
                  <div className="text-[11px] opacity-70 truncate">{c.desc}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() =>
                      patchKey(featureTargetKey, reorderList(featureCards, idx, -1))
                    }
                    className="w-7 h-7 rounded border border-black/10 bg-white text-[#14110F] flex items-center justify-center disabled:opacity-30"
                  >
                    <ArrowUp size={12} />
                  </button>
                  <button
                    type="button"
                    disabled={idx >= featureCards.length - 1}
                    onClick={() =>
                      patchKey(featureTargetKey, reorderList(featureCards, idx, 1))
                    }
                    className="w-7 h-7 rounded border border-black/10 bg-white text-[#14110F] flex items-center justify-center disabled:opacity-30"
                  >
                    <ArrowDown size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      patchKey(
                        featureTargetKey,
                        featureCards.filter((_, i) => i !== idx)
                      )
                    }
                    className="w-7 h-7 rounded border border-red-200 bg-red-50 text-red-600 flex items-center justify-center"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="p-2.5 rounded-xl border border-black/10 bg-black/[0.02] grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={newCardTitle}
              onChange={(e) => setNewCardTitle(e.target.value)}
              placeholder="Card title"
              className="h-8 px-2.5 rounded-lg border border-black/15 bg-white"
            />
            <input
              type="text"
              value={newCardTag}
              onChange={(e) => setNewCardTag(e.target.value)}
              placeholder="Badge / Tag"
              className="h-8 px-2.5 rounded-lg border border-black/15 bg-white"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newCardDesc}
                onChange={(e) => setNewCardDesc(e.target.value)}
                placeholder="Description"
                className="flex-1 h-8 px-2.5 rounded-lg border border-black/15 bg-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newCardTitle.trim()) return;
                  patchKey(featureTargetKey, [
                    ...featureCards,
                    {
                      id: `fc-${Date.now()}`,
                      title: newCardTitle.trim(),
                      desc: newCardDesc.trim(),
                      tag: newCardTag.trim() || undefined,
                    },
                  ]);
                  setNewCardTitle('');
                  setNewCardDesc('');
                  setNewCardTag('');
                }}
                className="px-3 h-8 rounded-lg bg-[#14110F] text-white font-semibold"
              >
                <Plus size={12} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Schedule Slots CRUD */}
      {activeTab === 'scheduleSlots' && (
        <div className="space-y-2 text-xs">
          {scheduleSlots.map((sl, idx) => (
            <div
              key={`${sl.day}-${idx}`}
              className="flex items-center justify-between gap-2 p-2 rounded-lg border border-black/10 bg-white/80"
            >
              <span className="truncate font-medium">
                {sl.day} · {sl.time} — {sl.activity} {sl.coach ? `(${sl.coach})` : ''}
              </span>
              <button
                type="button"
                onClick={() =>
                  patchKey(
                    'scheduleSlots',
                    scheduleSlots.filter((_, i) => i !== idx)
                  )
                }
                className="w-7 h-7 rounded border border-red-200 bg-red-50 text-red-600 flex items-center justify-center shrink-0"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
          <div className="p-2.5 rounded-xl border border-black/10 bg-black/[0.02] grid grid-cols-2 sm:grid-cols-4 gap-2">
            <input
              type="text"
              value={newSlotDay}
              onChange={(e) => setNewSlotDay(e.target.value)}
              placeholder="Day (LUN)"
              className="h-8 px-2 rounded-lg border border-black/15 bg-white"
            />
            <input
              type="text"
              value={newSlotTime}
              onChange={(e) => setNewSlotTime(e.target.value)}
              placeholder="09:00"
              className="h-8 px-2 rounded-lg border border-black/15 bg-white"
            />
            <input
              type="text"
              value={newSlotActivity}
              onChange={(e) => setNewSlotActivity(e.target.value)}
              placeholder="Activity"
              className="h-8 px-2 rounded-lg border border-black/15 bg-white"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newSlotCoach}
                onChange={(e) => setNewSlotCoach(e.target.value)}
                placeholder="Coach"
                className="flex-1 h-8 px-2 rounded-lg border border-black/15 bg-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newSlotActivity.trim()) return;
                  patchKey('scheduleSlots', [
                    ...scheduleSlots,
                    {
                      day: newSlotDay.trim() || 'LUN',
                      time: newSlotTime.trim() || '09:00',
                      activity: newSlotActivity.trim(),
                      coach: newSlotCoach.trim() || undefined,
                    },
                  ]);
                  setNewSlotActivity('');
                  setNewSlotCoach('');
                }}
                className="px-2.5 h-8 rounded-lg bg-[#14110F] text-white font-semibold"
              >
                <Plus size={12} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Milestones CRUD */}
      {activeTab === 'milestones' && (
        <div className="space-y-2 text-xs">
          {milestones.map((m, idx) => (
            <div
              key={`${m.title}-${idx}`}
              className="flex items-center justify-between gap-2 p-2 rounded-lg border border-black/10 bg-white/80"
            >
              <span className="truncate font-medium">
                [{m.code || idx + 1}] {m.title} — {m.desc}
              </span>
              <button
                type="button"
                onClick={() =>
                  patchKey(
                    'milestones',
                    milestones.filter((_, i) => i !== idx)
                  )
                }
                className="w-7 h-7 rounded border border-red-200 bg-red-50 text-red-600 flex items-center justify-center shrink-0"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
          <div className="p-2.5 rounded-xl border border-black/10 bg-black/[0.02] grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={newMileCode}
              onChange={(e) => setNewMileCode(e.target.value)}
              placeholder="Code (01)"
              className="h-8 px-2 rounded-lg border border-black/15 bg-white"
            />
            <input
              type="text"
              value={newMileTitle}
              onChange={(e) => setNewMileTitle(e.target.value)}
              placeholder="Title"
              className="h-8 px-2 rounded-lg border border-black/15 bg-white"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newMileDesc}
                onChange={(e) => setNewMileDesc(e.target.value)}
                placeholder="Description"
                className="flex-1 h-8 px-2 rounded-lg border border-black/15 bg-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newMileTitle.trim()) return;
                  patchKey('milestones', [
                    ...milestones,
                    {
                      code: newMileCode.trim() || String(milestones.length + 1).padStart(2, '0'),
                      title: newMileTitle.trim(),
                      desc: newMileDesc.trim(),
                    },
                  ]);
                  setNewMileTitle('');
                  setNewMileDesc('');
                }}
                className="px-2.5 h-8 rounded-lg bg-[#14110F] text-white font-semibold"
              >
                <Plus size={12} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Testimonials CRUD */}
      {activeTab === 'testimonials' && (
        <div className="space-y-2 text-xs">
          {testimonials.map((t, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-2 p-2 rounded-lg border border-black/10 bg-white/80"
            >
              <span className="truncate">
                “{t.quote}” — <strong>{t.author}</strong>
              </span>
              <button
                type="button"
                onClick={() =>
                  patchKey(
                    'testimonials',
                    testimonials.filter((_, i) => i !== idx)
                  )
                }
                className="w-7 h-7 rounded border border-red-200 bg-red-50 text-red-600 flex items-center justify-center shrink-0"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
          <div className="p-2.5 rounded-xl border border-black/10 bg-black/[0.02] flex flex-wrap gap-2">
            <input
              type="text"
              value={newTestiQuote}
              onChange={(e) => setNewTestiQuote(e.target.value)}
              placeholder="Client quote"
              className="flex-1 min-w-[160px] h-8 px-2 rounded-lg border border-black/15 bg-white"
            />
            <input
              type="text"
              value={newTestiAuthor}
              onChange={(e) => setNewTestiAuthor(e.target.value)}
              placeholder="Author"
              className="w-36 h-8 px-2 rounded-lg border border-black/15 bg-white"
            />
            <button
              type="button"
              onClick={() => {
                if (!newTestiQuote.trim()) return;
                patchKey('testimonials', [
                  ...testimonials,
                  { quote: newTestiQuote.trim(), author: newTestiAuthor.trim() || 'Client' },
                ]);
                setNewTestiQuote('');
                setNewTestiAuthor('');
              }}
              className="px-3 h-8 rounded-lg bg-[#14110F] text-white font-semibold"
            >
              <Plus size={12} />
            </button>
          </div>
        </div>
      )}

      {/* FAQs CRUD */}
      {activeTab === 'faqs' && (
        <div className="space-y-2 text-xs">
          {faqs.map((f, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-2 p-2 rounded-lg border border-black/10 bg-white/80"
            >
              <span className="truncate font-medium">
                Q: {f.q} — A: {f.a}
              </span>
              <button
                type="button"
                onClick={() =>
                  patchKey(
                    'faqs',
                    faqs.filter((_, i) => i !== idx)
                  )
                }
                className="w-7 h-7 rounded border border-red-200 bg-red-50 text-red-600 flex items-center justify-center shrink-0"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
          <div className="p-2.5 rounded-xl border border-black/10 bg-black/[0.02] flex flex-wrap gap-2">
            <input
              type="text"
              value={newFaqQ}
              onChange={(e) => setNewFaqQ(e.target.value)}
              placeholder="Question"
              className="flex-1 min-w-[140px] h-8 px-2 rounded-lg border border-black/15 bg-white"
            />
            <input
              type="text"
              value={newFaqA}
              onChange={(e) => setNewFaqA(e.target.value)}
              placeholder="Answer"
              className="flex-1 min-w-[140px] h-8 px-2 rounded-lg border border-black/15 bg-white"
            />
            <button
              type="button"
              onClick={() => {
                if (!newFaqQ.trim() || !newFaqA.trim()) return;
                patchKey('faqs', [...faqs, { q: newFaqQ.trim(), a: newFaqA.trim() }]);
                setNewFaqQ('');
                setNewFaqA('');
              }}
              className="px-3 h-8 rounded-lg bg-[#14110F] text-white font-semibold"
            >
              <Plus size={12} />
            </button>
          </div>
        </div>
      )}

      {/* Logo Strip CRUD */}
      {activeTab === 'logoStrip' && (
        <div className="space-y-2 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {logoStrip.map((lbl, idx) => (
              <span
                key={`${lbl}-${idx}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-black/15 bg-white text-[#14110F] font-medium"
              >
                <span>{lbl}</span>
                <button
                  type="button"
                  onClick={() =>
                    patchKey(
                      'logoStrip',
                      logoStrip.filter((_, i) => i !== idx)
                    )
                  }
                  className="text-red-600"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newLogoName}
              onChange={(e) => setNewLogoName(e.target.value)}
              placeholder="Partner / Brand label"
              className="flex-1 h-8 px-2.5 rounded-lg border border-black/15 bg-white"
            />
            <button
              type="button"
              onClick={() => {
                if (!newLogoName.trim()) return;
                patchKey('logoStrip', [...logoStrip, newLogoName.trim()]);
                setNewLogoName('');
              }}
              className="px-3 h-8 rounded-lg bg-[#14110F] text-white font-semibold"
            >
              <Plus size={12} />
            </button>
          </div>
        </div>
      )}

      {/* Blocked Calendar Days Toggle Grid */}
      {activeTab === 'blockedDays' && (
        <div className="space-y-2 text-xs">
          <div className="flex items-center gap-1.5 opacity-75">
            <Calendar size={13} />
            <span>Click days to block/unblock availability</span>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => {
              const isBlocked = blockedDays.has(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => {
                    const next = new Set(blockedDays);
                    if (isBlocked) next.delete(day);
                    else next.add(day);
                    patchKey(
                      'blockedDays',
                      Array.from(next).sort((a, b) => a - b)
                    );
                  }}
                  className={`h-8 rounded-md font-bold border text-[11px] ${
                    isBlocked
                      ? 'bg-red-50 border-red-300 text-red-700 line-through'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Vertical Map Pins CRUD (Properties, Neighborhoods, Hubs, Relay Zones, Emergency) */}
      {activeTab === 'mapPins' && (
        <div className="space-y-2 text-xs">
          {mapPins.map((pin, idx) => (
            <div
              key={pin.id || idx}
              className="flex items-center justify-between gap-2 p-2 rounded-lg border border-black/10 bg-white/80"
            >
              <div className="min-w-0">
                <div className="font-semibold truncate">
                  [{pin.pinKind}] {pin.label}
                </div>
                <div className="text-[11px] font-mono opacity-70">
                  {pin.lat.toFixed(4)}, {pin.lng.toFixed(4)}{' '}
                  {pin.address ? `· ${pin.address}` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  patchKey(
                    'mapPins',
                    mapPins.filter((_, i) => i !== idx)
                  )
                }
                className="w-7 h-7 rounded border border-red-200 bg-red-50 text-red-600 flex items-center justify-center shrink-0"
              >
                <Trash2 size={12} />
              </button>
            </div>
          ))}
          <div className="p-2.5 rounded-xl border border-black/10 bg-black/[0.02] grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              value={newPinKind}
              onChange={(e) =>
                setNewPinKind(e.target.value as MapPinEntry['pinKind'])
              }
              className="h-8 px-2 rounded-lg border border-black/15 bg-white"
            >
              <option value="property">Property</option>
              <option value="neighborhood">Neighborhood</option>
              <option value="hub">Hub</option>
              <option value="relay">Relay Zone</option>
              <option value="emergency">Emergency</option>
              <option value="branch">Branch</option>
            </select>
            <input
              type="text"
              value={newPinLabel}
              onChange={(e) => setNewPinLabel(e.target.value)}
              placeholder="Pin label"
              className="h-8 px-2 rounded-lg border border-black/15 bg-white"
            />
            <input
              type="text"
              value={newPinAddr}
              onChange={(e) => setNewPinAddr(e.target.value)}
              placeholder="Address / Details"
              className="h-8 px-2 rounded-lg border border-black/15 bg-white"
            />
            <div className="flex gap-1.5">
              <input
                type="number"
                step="0.0001"
                value={newPinLat}
                onChange={(e) => setNewPinLat(e.target.value)}
                placeholder="Lat"
                className="w-24 h-8 px-2 rounded-lg border border-black/15 bg-white text-[#14110F] font-mono"
              />
              <input
                type="number"
                step="0.0001"
                value={newPinLng}
                onChange={(e) => setNewPinLng(e.target.value)}
                placeholder="Lng"
                className="w-24 h-8 px-2 rounded-lg border border-black/15 bg-white text-[#14110F] font-mono"
              />
              <button
                type="button"
                onClick={() => {
                  const lat = Number(newPinLat);
                  const lng = Number(newPinLng);
                  if (!newPinLabel.trim() || !Number.isFinite(lat) || !Number.isFinite(lng)) {
                    return;
                  }
                  patchKey('mapPins', [
                    ...mapPins,
                    {
                      id: `pin-${Date.now()}`,
                      label: newPinLabel.trim(),
                      address: newPinAddr.trim() || undefined,
                      lat,
                      lng,
                      pinKind: newPinKind,
                    },
                  ]);
                  setNewPinLabel('');
                  setNewPinAddr('');
                }}
                className="px-2.5 h-8 rounded-lg bg-[#14110F] text-white font-semibold"
              >
                <Plus size={12} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
