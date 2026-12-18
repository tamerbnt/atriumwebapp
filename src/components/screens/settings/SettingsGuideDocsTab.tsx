import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Compass,
  Keyboard,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  WifiOff,
  Wrench,
} from 'lucide-react';
import { Toggle } from '@/atrium/core';
import {
  selectCurrentBusinessFromState,
  selectCurrentBusinessConfigFromState,
  shallowEqualObjects,
  useAtriumActions,
  useAtriumSelector,
} from '../../../services/store';
import type { BusinessCategory } from '../../../types/index';
import {
  getScreenAccessMode,
  type RolePermissionState,
} from '../../../utils/routePermissions';
import { resolveCategoryCapabilities } from '../../../utils/categoryCapabilities';
import { getEffectiveUserRole, normalizeBusinessCategory } from '../../../utils/staffRules';
import { AtriumButton } from '../../ui/AtriumButton';
import {
  filterMissionsForRole,
  getVisibleTourSteps,
  guideController,
  useGuideSnapshot,
} from '../../../guide/guideStore';
import {
  ALL_16_GUIDE_CATEGORIES,
  loadCategoryGuidePack,
} from '../../../guide/categories';
import type { CategoryGuidePack } from '../../../guide/guideTypes';
import { getGuideUiStrings, SHARED_TOUR_STEPS } from '../../../guide/tour/sharedTour';
import { V7NativeEmblem } from '../../../guide/emblems/V7NativeEmblem';
import { GuideAtriumMark, type GuideAtriumMarkHandle } from '../../../guide/components/GuideAtriumMark';
import {
  SettingsAccordionRow,
  useSettingsExpandGroup,
} from './SettingsAccordionRow';

const DOC_CARDS = {
  fr: [
    {
      id: 'quickstart',
      icon: Compass,
      title: 'Démarrage rapide',
      summary:
        'Configurez votre entité fiscale, votre devise et vos premiers rôles avant d’ouvrir votre guichet quotidien.',
      detail: 'Paramètres → Entreprise & Fiscalité, puis Sites & Terminaux.',
    },
    {
      id: 'shortcuts',
      icon: Keyboard,
      title: 'Raccourcis clavier',
      summary:
        'Appuyez sur ⌘K ou Ctrl+K pour ouvrir la recherche globale et accéder à tout dossier en deux frappes.',
      detail: '⌘⇧F active le mode concentration sans barres latérales.',
    },
    {
      id: 'offline',
      icon: WifiOff,
      title: 'Mode hors-ligne & synchro',
      summary:
        'Vos saisies restent enregistrées localement en cas de coupure puis se synchronisent dès le retour du réseau.',
      detail: 'Indicateur de synchronisation temps réel dans la barre supérieure.',
    },
    {
      id: 'governance',
      icon: ShieldCheck,
      title: 'Rôles & conformité',
      summary:
        'Chaque poste ne voit que ses écrans autorisés grâce aux règles d’accès par rôle Atrium.',
      detail: 'Consultez Paramètres → Rôles & Accès pour ajuster les accès.',
    },
  ],
  en: [
    {
      id: 'quickstart',
      icon: Compass,
      title: 'Quick start workflow',
      summary:
        'Configure your tax entity, currency, and team roles before opening your daily operations counter.',
      detail: 'Settings → Business & Fiscal, then Branches & Terminals.',
    },
    {
      id: 'shortcuts',
      icon: Keyboard,
      title: 'Keyboard shortcuts',
      summary:
        'Press ⌘K or Ctrl+K anytime to launch global search and jump directly to any client or screen.',
      detail: '⌘⇧F toggles Focus Mode for uninterrupted execution.',
    },
    {
      id: 'offline',
      icon: WifiOff,
      title: 'Offline mode & sync',
      summary:
        'Local storage protects every entry during network drops and reconciles automatically once online.',
      detail: 'Live sync status stays monitored cleanly from the top header.',
    },
    {
      id: 'governance',
      icon: ShieldCheck,
      title: 'Roles & compliance',
      summary:
        'Each operator only sees screens allowed by your workspace screen-access policy.',
      detail: 'Open Settings → Roles & Access to configure screen access.',
    },
  ],
  ar: [
    {
      id: 'quickstart',
      icon: Compass,
      title: 'البدء السريع والإعداد',
      summary:
        'اضبطوا بيانات المنشأة الضريبية، العملة، وأدوار الفريق قبل بدء العمل اليومي.',
      detail: 'الإعدادات ← المنشأة والضرائب، ثم الفروع والأجهزة.',
    },
    {
      id: 'shortcuts',
      icon: Keyboard,
      title: 'اختصارات لوحة المفاتيح',
      summary:
        'استخدموا ⌘K أو Ctrl+K لفتح البحث السريع والانتقال الفوري لأي شاشة أو ملف.',
      detail: '⌘⇧F يفعّل وضع التركيز لإخفاء الأشرطة أثناء العمل.',
    },
    {
      id: 'offline',
      icon: WifiOff,
      title: 'العمل دون إنترنت والمزامنة',
      summary:
        'تُحفظ جميع عملياتكم محلياً عند انقطاع الشبكة وتُزامن تلقائياً فور عودة الاتصال.',
      detail: 'حالة المزامنة الحية متوفرة في الشريط العلوي.',
    },
    {
      id: 'governance',
      icon: ShieldCheck,
      title: 'الصلاحيات والامتثال',
      summary:
        'يعرض النظام لكل موظف الشاشات المسموح بها فقط حسب إعدادات الأدوار والصلاحيات.',
      detail: 'راجعوا الإعدادات ← الأدوار والصلاحيات لضبط الوصول.',
    },
  ],
} as const;

export interface SettingsGuideDocsTabProps {
  focusSection?: string | null;
  onClearFocus?: () => void;
}

export const SettingsGuideDocsTab: React.FC<SettingsGuideDocsTabProps> = ({
  focusSection,
  onClearFocus,
}) => {
  const snap = useGuideSnapshot();
  const { isCurrentSessionOwner } = useAtriumActions();
  const isOwnerSession = isCurrentSessionOwner();
  const markRef = useRef<GuideAtriumMarkHandle | null>(null);

  const { highlightedId, isExpanded, toggle } = useSettingsExpandGroup({
    defaultExpandedId: null,
    focusSection,
    onClearFocus,
    allowMultiple: true,
  });

  const {
    accountId,
    currentBusiness,
    currentUser,
    language,
    activePmRole,
    activeGarageRole,
    activeRealEstateRole,
    activeManufacturingRole,
    activeLegalRole,
    activeLogisticsRole,
    activeContractorRole,
    activeAgriRole,
    activeMembershipRole,
    activeAppointmentRole,
    activePosRole,
    activeEducationRole,
    activeTradingRole,
    activeMedicalRole,
    activeRentalRole,
    activeFreelanceRole,
    businessConfig,
  } = useAtriumSelector(
    (s) => ({
      accountId: s.account?.id || null,
      currentBusiness: selectCurrentBusinessFromState(s),
      currentUser: s.currentUser,
      language: s.language || 'fr',
      activePmRole: s.activePmRole || 'direction',
      activeGarageRole: s.activeGarageRole || 'gerant',
      activeRealEstateRole: s.activeRealEstateRole || 'direction',
      activeManufacturingRole: s.activeManufacturingRole || 'gerant',
      activeLegalRole: s.activeLegalRole || 'avocat_associe',
      activeLogisticsRole: s.activeLogisticsRole || 'gerant',
      activeContractorRole: s.activeContractorRole || 'gerant',
      activeAgriRole: s.activeAgriRole || 'gerant',
      activeMembershipRole: s.activeMembershipRole || 'owner',
      activeAppointmentRole: s.activeAppointmentRole || 'owner',
      activePosRole: s.activePosRole || 'owner',
      activeEducationRole: s.activeEducationRole || 'owner',
      activeTradingRole: s.activeTradingRole || 'gerant',
      activeMedicalRole: s.activeMedicalRole || 'medecin_chef',
      activeRentalRole: s.activeRentalRole || 'owner',
      activeFreelanceRole: s.activeFreelanceRole || 'owner',
      businessConfig: selectCurrentBusinessConfigFromState(s),
    }),
    shallowEqualObjects
  );

  const canonicalCategory = normalizeBusinessCategory(
    currentBusiness?.category
  ) as BusinessCategory;
  const permState: RolePermissionState = useMemo(
    () => ({
      currentUser,
      accountId,
      businessId: currentBusiness?.id,
      activePmRole,
      activeGarageRole,
      activeRealEstateRole,
      activeManufacturingRole,
      activeLegalRole,
      activeLogisticsRole,
      activeContractorRole,
      activeAgriRole,
      activeMembershipRole,
      activeAppointmentRole,
      activePosRole,
      activeEducationRole,
      activeTradingRole,
      activeMedicalRole,
      activeRentalRole,
      activeFreelanceRole,
      businessConfig,
    }),
    [
      currentUser,
      accountId,
      currentBusiness?.id,
      activePmRole,
      activeGarageRole,
      activeRealEstateRole,
      activeManufacturingRole,
      activeLegalRole,
      activeLogisticsRole,
      activeContractorRole,
      activeAgriRole,
      activeMembershipRole,
      activeAppointmentRole,
      activePosRole,
      activeEducationRole,
      activeTradingRole,
      activeMedicalRole,
      activeRentalRole,
      activeFreelanceRole,
      businessConfig,
    ]
  );

  const effectiveRole = getEffectiveUserRole(canonicalCategory, permState);
  const [pack, setPack] = useState<CategoryGuidePack | null>(null);
  const [devPreviewCategory, setDevPreviewCategory] =
    useState<BusinessCategory>(canonicalCategory);
  const [devPreviewPack, setDevPreviewPack] = useState<CategoryGuidePack | null>(null);

  useEffect(() => {
    let alive = true;
    loadCategoryGuidePack(canonicalCategory).then((p) => {
      if (alive) setPack(p);
    });
    return () => {
      alive = false;
    };
  }, [canonicalCategory]);

  useEffect(() => {
    setDevPreviewCategory(canonicalCategory);
  }, [canonicalCategory]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let alive = true;
    loadCategoryGuidePack(devPreviewCategory).then((p) => {
      if (alive) setDevPreviewPack(p);
    });
    return () => {
      alive = false;
    };
  }, [devPreviewCategory]);

  const roleMissions = useMemo(() => {
    if (!pack) return [];
    return filterMissionsForRole(pack.missions, canonicalCategory, permState);
  }, [pack, canonicalCategory, permState]);

  const categoryCapabilities = useMemo(
    () => resolveCategoryCapabilities(canonicalCategory, effectiveRole, businessConfig),
    [canonicalCategory, effectiveRole, businessConfig]
  );

  const visibleTourSteps = useMemo(
    () =>
      getVisibleTourSteps(canonicalCategory, permState, {
        accountId,
        businessSize: businessConfig?.businessSize ?? null,
        isOwner: isOwnerSession,
        preferencesOnly:
          getScreenAccessMode(canonicalCategory, permState, 'settings') === 'none',
        capabilities: categoryCapabilities,
      }),
    [canonicalCategory, permState, accountId, businessConfig?.businessSize, isOwnerSession, categoryCapabilities]
  );

  const doneCount = useMemo(
    () => roleMissions.filter((m) => Boolean(snap.completedModules[m.moduleId])).length,
    [roleMissions, snap.completedModules]
  );

  const overallRatio = useMemo(() => {
    const tourWeight = snap.hasCompletedTour ? 0.5 : 0;
    const missionWeight =
      roleMissions.length > 0 ? (doneCount / roleMissions.length) * 0.5 : 0.5;
    return tourWeight + missionWeight;
  }, [snap.hasCompletedTour, doneCount, roleMissions.length]);

  useEffect(() => {
    markRef.current?.updateProgress(overallRatio);
  }, [overallRatio]);

  const ui = getGuideUiStrings(language);
  const docs = DOC_CARDS[language] || DOC_CARDS.fr;

  const headingCopy =
    language === 'ar'
      ? {
          title: 'الدليل والوثائق',
          subtitle: 'جولة الواجهة، المهام التفاعلية لوحداتك، والوثائق العملية',
          replay: 'إعادة الجولة التفاعلية',
          resume: 'متابعة من الخطوة الحالية',
          dotsLabel: 'نقاط المهام البرتقالية على القائمة',
          dotsDesc: 'اعرضوا مؤشراً على الأقسام التي لم تُستكمل مهمتها بعد',
          missionsTitle: 'مهام التهيئة النشطة',
          missionsSub: `${doneCount} من ${roleMissions.length} مكتملة · الدور: ${effectiveRole}`,
          startMission: 'بدء المهمة',
          completedBadge: 'مكتمل',
          pendingBadge: 'جاهز',
          docsTitle: 'الوثائق والأدلة المرجعية',
          docsSub: 'بطاقات مرجعية سريعة لمساحة عملك',
          tourStepsTitle: `مسار الجولة المتاح (${visibleTourSteps.length} خطوات)`,
        }
      : language === 'en'
      ? {
          title: 'Guide & Documentation',
          subtitle: 'Shell tour, interactive category missions, and workspace reference',
          replay: 'Replay guided tour',
          resume: 'Start tour at step 1',
          dotsLabel: 'Orange mission dots on sidebar',
          dotsDesc: 'Show a subtle indicator on modules with an available first action',
          missionsTitle: 'Active category missions',
          missionsSub: `${doneCount} of ${roleMissions.length} completed · Role: ${effectiveRole}`,
          startMission: 'Start mission',
          completedBadge: 'Done',
          pendingBadge: 'Ready',
          docsTitle: 'Workspace documentation',
          docsSub: 'Operational reference guides for daily teams',
          tourStepsTitle: `Guided tour (${visibleTourSteps.length} steps)`,
        }
      : {
          title: 'Guide & Documentation',
          subtitle: 'Visite guidée de l’interface, missions métier et documentation pratique',
          replay: 'Rejouer la visite complète',
          resume: 'Lancer la visite guidée',
          dotsLabel: 'Points orange sur la barre latérale',
          dotsDesc: 'Signale chaque module disposant encore d’une première action guidée',
          missionsTitle: 'Missions de prise en main',
          missionsSub: `${doneCount} sur ${roleMissions.length} terminées · Rôle : ${effectiveRole}`,
          startMission: 'Lancer la mission',
          completedBadge: 'Validé',
          pendingBadge: 'À faire',
          docsTitle: 'Documentation & repères',
          docsSub: 'Guides synthétiques pour vos équipes au quotidien',
          tourStepsTitle: `Parcours guidé (${visibleTourSteps.length} étapes)`,
        };

  return (
    <div data-guide-target="settings-guide-docs" className="flex flex-col gap-[var(--card-gap,12px)]">
      {/* Compact Guide Header + Progress + Replay CTA + Mission Dots Switch */}
      <div
        data-sq="panel"
        className="bg-[var(--panel)] p-[var(--pod-pad,14px)] flex flex-col gap-[var(--s3,12px)]"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-[var(--s3,12px)]">
          <div className="flex items-center gap-[var(--s3,12px)] min-w-0">
            <div className="w-12 h-12 rounded-[12px] bg-[var(--hero)] text-[var(--hero-t)] p-1.5 flex items-center justify-center shrink-0">
              <V7NativeEmblem
                emblemKey={pack?.emblemKey || `cat_${canonicalCategory}`}
                category={canonicalCategory}
              />
            </div>
            <h2 className="t-pod text-[var(--ink)] truncate">
              {pack?.overviewTitle[language] || headingCopy.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-[var(--s2,8px)] shrink-0">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-[10px] bg-[var(--card)]">
              <GuideAtriumMark markRef={markRef} size={28} />
              <span className="t-small font-semibold tabular-nums text-[var(--ink)]">
                {Math.round(overallRatio * 100)}%
              </span>
            </div>

            <AtriumButton
              variant="primary"
              size="sm"
              icon={<RotateCcw size={16} strokeWidth={2} aria-hidden="true" />}
              onClick={() => guideController.replayTourFull()}
            >
              {snap.hasCompletedTour ? headingCopy.replay : headingCopy.resume}
            </AtriumButton>
          </div>
        </div>

        <div
          data-sq="card"
          className="bg-[var(--card)] px-[var(--s4,14px)] py-[var(--s2,10px)] flex items-center justify-between gap-[var(--s3,12px)]"
        >
          <div className="min-w-0">
            <div className="t-small font-semibold text-[var(--ink)] truncate">
              {headingCopy.dotsLabel}
            </div>
            <div className="t-cap text-[var(--muted)] truncate">{headingCopy.dotsDesc}</div>
          </div>
          <Toggle
            checked={snap.missionDotsEnabled}
            onCheckedChange={(checked) => guideController.setMissionDotsEnabled(checked)}
            aria-label={headingCopy.dotsLabel}
          />
        </div>
      </div>

      {/* Row 1: Role-Permitted Category Missions */}
      <SettingsAccordionRow
        id="guide_missions"
        icon={<Compass size={20} strokeWidth={1.8} aria-hidden="true" />}
        title={headingCopy.missionsTitle}
        summary={headingCopy.missionsSub}
        meta={`${doneCount}/${roleMissions.length}`}
        isExpanded={isExpanded('guide_missions')}
        onToggle={toggle}
        isHighlighted={highlightedId === 'guide_missions'}
        keepMounted
      >
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-[var(--card-gap,12px)]">
          {roleMissions.map((mission) => {
            const isDone = Boolean(snap.completedModules[mission.moduleId]);
            return (
              <div
                key={mission.moduleId}
                data-sq="card"
                className="bg-[var(--card)] p-[var(--card-pad,18px)] flex flex-col justify-between gap-[var(--s3,12px)]"
              >
                <div className="flex flex-col gap-[var(--s2,8px)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="t-small font-semibold text-[var(--brand-text)] dark:text-[var(--brand-on-dark)] uppercase tracking-wide">
                      {mission.moduleLabel[language] || mission.moduleLabel.fr}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full t-small font-semibold ${
                        isDone
                          ? 'bg-[var(--ok-bg)] text-[var(--ok-fg)]'
                          : 'bg-[var(--atr-hl)] text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]'
                      }`}
                    >
                      {isDone ? <CheckCircle2 size={16} strokeWidth={2.2} data-icon-role="status-check" aria-hidden="true" /> : <span className="w-1.5 h-1.5 rounded-full bg-current" />}
                      <span>{isDone ? headingCopy.completedBadge : headingCopy.pendingBadge}</span>
                    </span>
                  </div>

                  <div className="t-card text-[var(--ink)]">
                    {mission.title[language] || mission.title.fr}
                  </div>
                  <p className="t-cap text-[var(--muted)]">
                    {mission.body[language] || mission.body.fr}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--atr-divider)]">
                  <span className="t-cap text-[var(--muted)]">
                    {mission.effortLabel[language] || mission.effortLabel.fr}
                  </span>
                  <AtriumButton
                    variant={isDone ? 'outline' : 'secondary'}
                    size="sm"
                    icon={<Play size={16} strokeWidth={2} aria-hidden="true" />}
                    onClick={() => guideController.startMission(mission.moduleId)}
                  >
                    {headingCopy.startMission}
                  </AtriumButton>
                </div>
              </div>
            );
          })}
        </div>
      </SettingsAccordionRow>

      {/* Row 2: Workspace Documentation & Tour Steps Reference (collapsed by default) */}
      <SettingsAccordionRow
        id="guide_docs"
        icon={<BookOpen size={20} strokeWidth={1.8} aria-hidden="true" />}
        title={headingCopy.docsTitle}
        summary={headingCopy.docsSub}
        meta={`${docs.length} · ${visibleTourSteps.length}`}
        isExpanded={isExpanded('guide_docs')}
        onToggle={toggle}
        isHighlighted={highlightedId === 'guide_docs'}
        keepMounted
      >
        <div className="flex flex-col gap-[var(--card-gap,12px)]">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-[var(--card-gap,12px)]">
            {docs.map((doc) => {
              const Icon = doc.icon;
              return (
                <div
                  key={doc.id}
                  data-sq="card"
                  className="bg-[var(--card)] p-[var(--card-pad,18px)] flex items-start gap-[var(--s3,12px)]"
                >
                  <div
                    data-sq="tile"
                    data-sq-border="none"
                    style={{ backgroundColor: 'var(--atr-hl)', color: 'var(--brand-text)' }}
                    className="w-[var(--tile,40px)] h-[var(--tile,40px)] flex items-center justify-center shrink-0"
                  >
                    <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
                  </div>
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="t-card text-[var(--ink)]">{doc.title}</div>
                    <p className="t-cap text-[var(--muted)]">{doc.summary}</p>
                    <p className="t-small text-[var(--brand-text)] dark:text-[var(--brand-on-dark)] pt-1">
                      {doc.detail}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div
            data-sq="card"
            className="bg-[var(--card)] p-[var(--card-pad,18px)] flex flex-col gap-[var(--s2,8px)]"
          >
            <div className="t-small font-semibold text-[var(--ink)]">
              {headingCopy.tourStepsTitle}
            </div>
            <div className="flex flex-wrap gap-2">
              {visibleTourSteps.map((st, idx) => {
                const rawIdx = SHARED_TOUR_STEPS.findIndex((s) => s.id === st.id);
                return (
                  <button
                    key={st.id}
                    type="button"
                    data-sq="ctl-sm"
                    onClick={() => guideController.startTour(rawIdx >= 0 ? rawIdx : 0)}
                    className="px-3 py-1.5 rounded-[8px] bg-[var(--chip)] hover:bg-[var(--hover)] t-small text-[var(--ink)] cursor-pointer transition-colors"
                  >
                    {idx + 1}. {st.title[language] || st.title.fr}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </SettingsAccordionRow>

      {/* Row 3: Developer Mode Controls & 16-Category Emblem Inspector (DEV only, collapsed by default) */}
      {import.meta.env.DEV && (
        <SettingsAccordionRow
          id="guide_dev"
          icon={<Wrench size={20} strokeWidth={1.8} aria-hidden="true" />}
          title="Guide Developer Inspector (DEV)"
          summary="Replay tour state, preview end modal & inspect v7 Native Emblems"
          inlineControl={
            <div className="flex items-center gap-1.5">
              <AtriumButton
                variant="outline"
                size="sm"
                icon={<RotateCcw size={16} strokeWidth={2} aria-hidden="true" />}
                onClick={() => guideController.replayTourFull()}
              >
                Reset Tour
              </AtriumButton>
              <AtriumButton
                variant="outline"
                size="sm"
                icon={<Sparkles size={16} strokeWidth={2} aria-hidden="true" />}
                onClick={() => guideController.completeAllMissionsDemo()}
              >
                {ui.endLabel}
              </AtriumButton>
            </div>
          }
          isExpanded={isExpanded('guide_dev')}
          onToggle={toggle}
          isHighlighted={highlightedId === 'guide_dev'}
          keepMounted={false}
        >
          <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-[var(--card-gap,12px)]">
            <div
              data-sq="card"
              className="bg-[var(--hero)] text-[var(--hero-t)] p-3 flex flex-col items-center justify-center gap-2 min-h-[180px]"
            >
              <div className="w-[132px] h-[132px]">
                <V7NativeEmblem
                  emblemKey={devPreviewPack?.emblemKey || `cat_${devPreviewCategory}`}
                  category={devPreviewCategory}
                />
              </div>
              <span className="t-cap text-[var(--hero-b)]">
                {devPreviewPack?.emblemFamily} · {devPreviewPack?.emblemGenerator}
              </span>
            </div>

            <div
              data-sq="card"
              className="bg-[var(--card)] p-[var(--card-pad,20px)] flex flex-col gap-3"
            >
              <div className="flex flex-wrap gap-1.5">
                {ALL_16_GUIDE_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setDevPreviewCategory(cat)}
                    className={`px-2.5 py-1 rounded-[8px] t-small cursor-pointer transition-colors ${
                      devPreviewCategory === cat
                        ? 'bg-[var(--pri)] text-[var(--on-pri)]'
                        : 'bg-[var(--chip)] text-[var(--ink)]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              {devPreviewPack && (
                <div className="t-cap text-[var(--muted)] pt-1 border-t border-[var(--atr-divider)]">
                  <strong>{devPreviewPack.overviewTitle[language]}:</strong>{' '}
                  {devPreviewPack.overviewSummary[language]} ({devPreviewPack.missions.length} missions)
                </div>
              )}
            </div>
          </div>
        </SettingsAccordionRow>
      )}
    </div>
  );
};
