import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  ListChecks,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { Button, Segmented } from '@/atrium/core';
import { LabelInput } from '../../ui/LabelInput';
import { LabelSelect } from '../../ui/LabelSelect';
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
            className={`px-2.5 py-1.5 rounded-[8px] border text-[11px] font-semibold transition-colors ${
              activeTab === tab.id
                ? 'border-[var(--pri)] bg-[var(--atr-hl)] text-[var(--ink)]'
                : 'border-[var(--atr-divider)] bg-[var(--chip)] text-[var(--muted)] hover:text-[var(--ink)]'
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
                className="flex items-center justify-between gap-2 p-2.5 rounded-[10px] border border-[var(--atr-divider)] bg-[var(--panel)] text-[var(--ink)]"
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate">{p.title}</div>
                  <div className="text-[11px] text-[var(--muted)] tabular-nums">
                    {p.price} {p.currency || 'DZD'} / {s.monthlyLabel} ·{' '}
                    {p.yearlyPrice ?? Math.round(p.price * 0.8)} / {s.yearlyLabel}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    type="button"
                    tone={p.highlighted ? 'accent' : 'soft'}
                    size="sm"
                    shape="squircle"
                    iconOnly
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
                  >
                    <Star size={12} />
                  </Button>
                  <Button
                    type="button"
                    tone="soft"
                    size="sm"
                    shape="squircle"
                    iconOnly
                    disabled={idx === 0}
                    aria-label={s.studioMoveUp}
                    onClick={() => patchKey('plans', reorderList(plans, idx, -1))}
                  >
                    <ArrowUp size={12} />
                  </Button>
                  <Button
                    type="button"
                    tone="soft"
                    size="sm"
                    shape="squircle"
                    iconOnly
                    disabled={idx >= plans.length - 1}
                    aria-label={s.studioMoveDown}
                    onClick={() => patchKey('plans', reorderList(plans, idx, 1))}
                  >
                    <ArrowDown size={12} />
                  </Button>
                  <Button
                    type="button"
                    tone="soft"
                    size="sm"
                    shape="squircle"
                    iconOnly
                    aria-label={s.studioRemoveAvatar}
                    onClick={() =>
                      patchKey(
                        'plans',
                        plans.filter((_, i) => i !== idx)
                      )
                    }
                    className="text-rose-600 dark:text-rose-400"
                  >
                    <Trash2 size={12} />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {plans.length < 4 && (
            <div className="p-3 rounded-xl border border-[var(--atr-divider)] bg-[var(--chip)] space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <LabelInput
                  label="Plan title"
                  value={newPlanTitle}
                  onChange={setNewPlanTitle}
                  height={36}
                />
                <LabelInput
                  label={s.monthlyLabel}
                  type="number"
                  value={newPlanPrice}
                  onChange={setNewPlanPrice}
                  height={36}
                />
                <LabelInput
                  label={s.yearlyLabel}
                  type="number"
                  value={newPlanYearly}
                  onChange={setNewPlanYearly}
                  height={36}
                />
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <div className="flex-1 min-w-[180px]">
                  <LabelInput
                    label="Perks (comma-separated)"
                    value={newPlanPerks}
                    onChange={setNewPlanPerks}
                    height={36}
                  />
                </div>
                <Button
                  type="button"
                  tone="accent"
                  size="sm"
                  leading={<Plus size={12} />}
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
                >
                  Add
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Feature Cards Primary / Secondary CRUD */}
      {activeTab === 'featureCards' && (
        <div className="space-y-2.5 text-xs">
          <Segmented
            aria-label="Feature cards target"
            size="sm"
            value={featureTargetKey}
            onValueChange={(v) =>
              setFeatureTargetKey(v as 'featureCards' | 'featureCardsSecondary')
            }
            options={[
              { value: 'featureCards', label: 'Primary Cards' },
              { value: 'featureCardsSecondary', label: 'Secondary / Zones' },
            ]}
          />

          <div className="space-y-1.5">
            {featureCards.map((c, idx) => (
              <div
                key={c.id || idx}
                className="flex items-center justify-between gap-2 p-2.5 rounded-[10px] border border-[var(--atr-divider)] bg-[var(--panel)] text-[var(--ink)]"
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate">
                    {c.title} {c.tag ? `· [${c.tag}]` : ''}
                  </div>
                  <div className="text-[11px] text-[var(--muted)] truncate">{c.desc}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    type="button"
                    tone="soft"
                    size="sm"
                    shape="squircle"
                    iconOnly
                    disabled={idx === 0}
                    aria-label={s.studioMoveUp}
                    onClick={() =>
                      patchKey(featureTargetKey, reorderList(featureCards, idx, -1))
                    }
                  >
                    <ArrowUp size={12} />
                  </Button>
                  <Button
                    type="button"
                    tone="soft"
                    size="sm"
                    shape="squircle"
                    iconOnly
                    disabled={idx >= featureCards.length - 1}
                    aria-label={s.studioMoveDown}
                    onClick={() =>
                      patchKey(featureTargetKey, reorderList(featureCards, idx, 1))
                    }
                  >
                    <ArrowDown size={12} />
                  </Button>
                  <Button
                    type="button"
                    tone="soft"
                    size="sm"
                    shape="squircle"
                    iconOnly
                    aria-label={s.studioRemoveAvatar}
                    onClick={() =>
                      patchKey(
                        featureTargetKey,
                        featureCards.filter((_, i) => i !== idx)
                      )
                    }
                    className="text-rose-600 dark:text-rose-400"
                  >
                    <Trash2 size={12} />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="p-3 rounded-xl border border-[var(--atr-divider)] bg-[var(--chip)] space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <LabelInput
                label="Card title"
                value={newCardTitle}
                onChange={setNewCardTitle}
                height={36}
              />
              <LabelInput
                label="Badge / Tag"
                value={newCardTag}
                onChange={setNewCardTag}
                height={36}
              />
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex-1 min-w-[180px]">
                <LabelInput
                  label="Description"
                  value={newCardDesc}
                  onChange={setNewCardDesc}
                  height={36}
                />
              </div>
              <Button
                type="button"
                tone="accent"
                size="sm"
                leading={<Plus size={12} />}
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
              >
                Add
              </Button>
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
              className="flex items-center justify-between gap-2 p-2.5 rounded-[10px] border border-[var(--atr-divider)] bg-[var(--panel)] text-[var(--ink)]"
            >
              <span className="truncate font-medium">
                {sl.day} · {sl.time} — {sl.activity} {sl.coach ? `(${sl.coach})` : ''}
              </span>
              <Button
                type="button"
                tone="soft"
                size="sm"
                shape="squircle"
                iconOnly
                aria-label={s.studioRemoveAvatar}
                onClick={() =>
                  patchKey(
                    'scheduleSlots',
                    scheduleSlots.filter((_, i) => i !== idx)
                  )
                }
                className="text-rose-600 dark:text-rose-400 shrink-0"
              >
                <Trash2 size={12} />
              </Button>
            </div>
          ))}
          <div className="p-3 rounded-xl border border-[var(--atr-divider)] bg-[var(--chip)] space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <LabelInput
                label="Day (LUN)"
                value={newSlotDay}
                onChange={setNewSlotDay}
                height={36}
              />
              <LabelInput
                label="Time (09:00)"
                value={newSlotTime}
                onChange={setNewSlotTime}
                height={36}
              />
              <LabelInput
                label="Coach"
                value={newSlotCoach}
                onChange={setNewSlotCoach}
                height={36}
              />
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex-1 min-w-[160px]">
                <LabelInput
                  label="Activity"
                  value={newSlotActivity}
                  onChange={setNewSlotActivity}
                  height={36}
                />
              </div>
              <Button
                type="button"
                tone="accent"
                size="sm"
                leading={<Plus size={12} />}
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
              >
                Add
              </Button>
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
              className="flex items-center justify-between gap-2 p-2.5 rounded-[10px] border border-[var(--atr-divider)] bg-[var(--panel)] text-[var(--ink)]"
            >
              <span className="truncate font-medium">
                [{m.code || idx + 1}] {m.title} — {m.desc}
              </span>
              <Button
                type="button"
                tone="soft"
                size="sm"
                shape="squircle"
                iconOnly
                aria-label={s.studioRemoveAvatar}
                onClick={() =>
                  patchKey(
                    'milestones',
                    milestones.filter((_, i) => i !== idx)
                  )
                }
                className="text-rose-600 dark:text-rose-400 shrink-0"
              >
                <Trash2 size={12} />
              </Button>
            </div>
          ))}
          <div className="p-3 rounded-xl border border-[var(--atr-divider)] bg-[var(--chip)] space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <LabelInput
                label="Code (01)"
                value={newMileCode}
                onChange={setNewMileCode}
                height={36}
              />
              <LabelInput
                label="Title"
                value={newMileTitle}
                onChange={setNewMileTitle}
                height={36}
              />
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex-1 min-w-[160px]">
                <LabelInput
                  label="Description"
                  value={newMileDesc}
                  onChange={setNewMileDesc}
                  height={36}
                />
              </div>
              <Button
                type="button"
                tone="accent"
                size="sm"
                leading={<Plus size={12} />}
                onClick={() => {
                  if (!newMileTitle.trim()) return;
                  patchKey('milestones', [
                    ...milestones,
                    {
                      code:
                        newMileCode.trim() ||
                        String(milestones.length + 1).padStart(2, '0'),
                      title: newMileTitle.trim(),
                      desc: newMileDesc.trim(),
                    },
                  ]);
                  setNewMileTitle('');
                  setNewMileDesc('');
                }}
              >
                Add
              </Button>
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
              className="flex items-center justify-between gap-2 p-2.5 rounded-[10px] border border-[var(--atr-divider)] bg-[var(--panel)] text-[var(--ink)]"
            >
              <span className="truncate">
                “{t.quote}” — <strong>{t.author}</strong>
              </span>
              <Button
                type="button"
                tone="soft"
                size="sm"
                shape="squircle"
                iconOnly
                aria-label={s.studioRemoveAvatar}
                onClick={() =>
                  patchKey(
                    'testimonials',
                    testimonials.filter((_, i) => i !== idx)
                  )
                }
                className="text-rose-600 dark:text-rose-400 shrink-0"
              >
                <Trash2 size={12} />
              </Button>
            </div>
          ))}
          <div className="p-3 rounded-xl border border-[var(--atr-divider)] bg-[var(--chip)] flex flex-wrap items-end gap-2">
            <div className="flex-1 min-w-[160px]">
              <LabelInput
                label="Client quote"
                value={newTestiQuote}
                onChange={setNewTestiQuote}
                height={36}
              />
            </div>
            <div className="w-36">
              <LabelInput
                label="Author"
                value={newTestiAuthor}
                onChange={setNewTestiAuthor}
                height={36}
              />
            </div>
            <Button
              type="button"
              tone="accent"
              size="sm"
              leading={<Plus size={12} />}
              onClick={() => {
                if (!newTestiQuote.trim()) return;
                patchKey('testimonials', [
                  ...testimonials,
                  {
                    quote: newTestiQuote.trim(),
                    author: newTestiAuthor.trim() || 'Client',
                  },
                ]);
                setNewTestiQuote('');
                setNewTestiAuthor('');
              }}
            >
              Add
            </Button>
          </div>
        </div>
      )}

      {/* FAQs CRUD */}
      {activeTab === 'faqs' && (
        <div className="space-y-2 text-xs">
          {faqs.map((f, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-2 p-2.5 rounded-[10px] border border-[var(--atr-divider)] bg-[var(--panel)] text-[var(--ink)]"
            >
              <span className="truncate font-medium">
                Q: {f.q} — A: {f.a}
              </span>
              <Button
                type="button"
                tone="soft"
                size="sm"
                shape="squircle"
                iconOnly
                aria-label={s.studioRemoveAvatar}
                onClick={() =>
                  patchKey(
                    'faqs',
                    faqs.filter((_, i) => i !== idx)
                  )
                }
                className="text-rose-600 dark:text-rose-400 shrink-0"
              >
                <Trash2 size={12} />
              </Button>
            </div>
          ))}
          <div className="p-3 rounded-xl border border-[var(--atr-divider)] bg-[var(--chip)] flex flex-wrap items-end gap-2">
            <div className="flex-1 min-w-[140px]">
              <LabelInput
                label="Question"
                value={newFaqQ}
                onChange={setNewFaqQ}
                height={36}
              />
            </div>
            <div className="flex-1 min-w-[140px]">
              <LabelInput
                label="Answer"
                value={newFaqA}
                onChange={setNewFaqA}
                height={36}
              />
            </div>
            <Button
              type="button"
              tone="accent"
              size="sm"
              leading={<Plus size={12} />}
              onClick={() => {
                if (!newFaqQ.trim() || !newFaqA.trim()) return;
                patchKey('faqs', [...faqs, { q: newFaqQ.trim(), a: newFaqA.trim() }]);
                setNewFaqQ('');
                setNewFaqA('');
              }}
            >
              Add
            </Button>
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
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] border border-[var(--atr-divider)] bg-[var(--panel)] text-[var(--ink)] font-medium"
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
                  aria-label={s.studioRemoveAvatar}
                  className="text-rose-600 dark:text-rose-400 hover:opacity-80"
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="flex-1 min-w-[180px]">
              <LabelInput
                label="Partner / Brand label"
                value={newLogoName}
                onChange={setNewLogoName}
                height={36}
              />
            </div>
            <Button
              type="button"
              tone="accent"
              size="sm"
              leading={<Plus size={12} />}
              onClick={() => {
                if (!newLogoName.trim()) return;
                patchKey('logoStrip', [...logoStrip, newLogoName.trim()]);
                setNewLogoName('');
              }}
            >
              Add
            </Button>
          </div>
        </div>
      )}

      {/* Blocked Calendar Days Toggle Grid */}
      {activeTab === 'blockedDays' && (
        <div className="space-y-2 text-xs">
          <div className="flex items-center gap-1.5 text-[var(--muted)]">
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
                  className={`h-8 rounded-[8px] font-bold border text-[11px] tabular-nums transition-colors ${
                    isBlocked
                      ? 'bg-rose-500/15 border-rose-500/40 text-rose-600 dark:text-rose-300 line-through'
                      : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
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
              className="flex items-center justify-between gap-2 p-2.5 rounded-[10px] border border-[var(--atr-divider)] bg-[var(--panel)] text-[var(--ink)]"
            >
              <div className="min-w-0">
                <div className="font-semibold truncate">
                  [{pin.pinKind}] {pin.label}
                </div>
                <div className="text-[11px] font-mono text-[var(--muted)]">
                  {pin.lat.toFixed(4)}, {pin.lng.toFixed(4)}{' '}
                  {pin.address ? `· ${pin.address}` : ''}
                </div>
              </div>
              <Button
                type="button"
                tone="soft"
                size="sm"
                shape="squircle"
                iconOnly
                aria-label={s.studioRemoveAvatar}
                onClick={() =>
                  patchKey(
                    'mapPins',
                    mapPins.filter((_, i) => i !== idx)
                  )
                }
                className="text-rose-600 dark:text-rose-400 shrink-0"
              >
                <Trash2 size={12} />
              </Button>
            </div>
          ))}
          <div className="p-3 rounded-xl border border-[var(--atr-divider)] bg-[var(--chip)] space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <LabelSelect
                label="Pin Kind"
                value={newPinKind}
                onChange={(val) => setNewPinKind(val as MapPinEntry['pinKind'])}
                height={36}
                options={[
                  { value: 'property', label: 'Property' },
                  { value: 'neighborhood', label: 'Neighborhood' },
                  { value: 'hub', label: 'Hub' },
                  { value: 'relay', label: 'Relay Zone' },
                  { value: 'emergency', label: 'Emergency' },
                  { value: 'branch', label: 'Branch' },
                ]}
              />
              <LabelInput
                label="Pin label"
                value={newPinLabel}
                onChange={setNewPinLabel}
                height={36}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
              <LabelInput
                label="Address / Details"
                value={newPinAddr}
                onChange={setNewPinAddr}
                height={36}
              />
              <LabelInput
                label="Lat"
                type="number"
                step="0.0001"
                value={newPinLat}
                onChange={setNewPinLat}
                height={36}
              />
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <LabelInput
                    label="Lng"
                    type="number"
                    step="0.0001"
                    value={newPinLng}
                    onChange={setNewPinLng}
                    height={36}
                  />
                </div>
                <Button
                  type="button"
                  tone="accent"
                  size="sm"
                  iconOnly
                  shape="squircle"
                  aria-label="Add pin"
                  onClick={() => {
                    const lat = Number(newPinLat);
                    const lng = Number(newPinLng);
                    if (
                      !newPinLabel.trim() ||
                      !Number.isFinite(lat) ||
                      !Number.isFinite(lng)
                    ) {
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
                >
                  <Plus size={12} />
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
