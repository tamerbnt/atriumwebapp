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
  shallowEqualObjects,
  useAtriumSelector,
} from '../../../services/store';
import type { BusinessCategory } from '../../../types/index';
import type { RolePermissionState } from '../../../utils/routePermissions';
import { getEffectiveUserRole, normalizeBusinessCategory } from '../../../utils/staffRules';
import { AtriumButton } from '../../ui/AtriumButton';
import {
  filterMissionsForRole,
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
        'Chaque poste ne voit que ses écrans et actions autorisés grâce à la matrice des permissions Atrium.',
      detail: 'Consultez Paramètres → Sécurité & RBAC pour ajuster les accès.',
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
        'Each operator only sees screens and primary actions permitted by your workspace permission policy.',
      detail: 'Open Settings → Security & RBAC to audit role visibility.',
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
        'يعرض النظام لكل موظف الشاشات والإجراءات المسموح بها فقط حسب مصفوفة الصلاحيات.',
      detail: 'راجعوا الإعدادات ← الأمان والصلاحيات لضبط الوصول.',
    },
  ],
} as const;

export const SettingsGuideDocsTab: React.FC = () => {
  const snap = useGuideSnapshot();
  const markRef = useRef<GuideAtriumMarkHandle | null>(null);

  const {
    accountId,
    currentBusiness,
    currentUser,
    language,
    rbacPermissions,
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
  } = useAtriumSelector(
    (s) => ({
      accountId: s.account?.id || null,
      currentBusiness: selectCurrentBusinessFromState(s),
      currentUser: s.currentUser,
      language: s.language || 'fr',
      rbacPermissions: s.rbacPermissions,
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
      rbacMatrix: (rbacPermissions || []).filter(
        (r) => r.businessId === currentBusiness?.id && !r.deletedAt
      ),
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
      rbacPermissions,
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
          tourStepsTitle: `مسار الجولة المشتركة (${SHARED_TOUR_STEPS.length} خطوات)`,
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
          tourStepsTitle: `Shared shell tour (${SHARED_TOUR_STEPS.length} steps)`,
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
          tourStepsTitle: `Parcours partagé (${SHARED_TOUR_STEPS.length} étapes)`,
        };

  return (
    <div className="flex flex-col gap-[var(--pod-gap,16px)]">
      {/* Pod 1: Category Guide Overview & Interactive Tour Controls */}
      <div className="sq-elev-card">
        <div
          data-sq="panel"
          className="bg-[#F3EDE7] dark:bg-[#191716] p-[var(--pod-pad,12px)] flex flex-col gap-[var(--card-gap,12px)]"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-[var(--s4,16px)] pt-[var(--s1,4px)] px-[var(--s3,12px)] pb-[var(--s2,8px)]">
            <div className="flex items-center gap-[var(--card-head-gap,12px)]">
              <div
                data-sq="tile"
                data-sq-border="none"
                style={{ backgroundColor: 'var(--color-accent-dim)', color: 'var(--brand-text)' }}
                className="w-[var(--tile,40px)] h-[var(--tile,40px)] flex items-center justify-center shrink-0"
              >
                <BookOpen size={20} strokeWidth={1.6} />
              </div>
              <div>
                <h2 className="t-pod text-[var(--text-1)] dark:text-white">{headingCopy.title}</h2>
                <p className="t-cap text-[var(--text-2)]">{headingCopy.subtitle}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-[var(--s2,8px)]">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-[10px] bg-white/80 dark:bg-[#22201E]">
                <GuideAtriumMark markRef={markRef} size={32} />
                <span className="t-small font-semibold tabular-nums text-[var(--text-1)] dark:text-white">
                  {Math.round(overallRatio * 100)}%
                </span>
              </div>

              <AtriumButton
                variant="primary"
                size="md"
                icon={<RotateCcw size={15} strokeWidth={1.7} />}
                onClick={() => guideController.replayTourFull()}
              >
                {snap.hasCompletedTour ? headingCopy.replay : headingCopy.resume}
              </AtriumButton>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-[var(--card-gap,12px)]">
            {/* Static v7 Native Emblem Showcase Card */}
            <div
              data-sq="card"
              className="bg-[#0E0B0A] text-white p-4 flex flex-col items-center justify-center gap-2 min-h-[190px]"
            >
              <div className="w-[144px] h-[144px] flex items-center justify-center">
                <V7NativeEmblem
                  emblemKey={pack?.emblemKey || `cat_${canonicalCategory}`}
                  category={canonicalCategory}
                />
              </div>
              <span className="t-cap text-white/70 text-center">
                {pack?.overviewTitle[language] || canonicalCategory}
              </span>
            </div>

            {/* Category Context + Mission Dots Preference */}
            <div
              data-sq="card"
              className="bg-white dark:bg-[#22201E] p-[var(--card-pad,20px)] flex flex-col justify-between gap-[var(--s4,16px)]"
            >
              <div className="flex flex-col gap-[var(--s2,8px)]">
                <h3 className="t-card text-[var(--text-1)] dark:text-white">
                  {pack?.overviewTitle[language] || canonicalCategory}
                </h3>
                <p className="t-body text-[var(--text-2)]">
                  {pack?.overviewSummary[language] || ''}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-[var(--s3,12px)] pt-[var(--s3,12px)] border-t border-[var(--atr-divider)]">
                <div className="min-w-0">
                  <div className="t-small font-semibold text-[var(--text-1)] dark:text-white">
                    {headingCopy.dotsLabel}
                  </div>
                  <div className="t-cap text-[var(--text-2)]">{headingCopy.dotsDesc}</div>
                </div>
                <Toggle
                  checked={snap.missionDotsEnabled}
                  onCheckedChange={(checked) => guideController.setMissionDotsEnabled(checked)}
                  aria-label={headingCopy.dotsLabel}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Pod 2: Role-Permitted Category Missions */}
      <div className="sq-elev-card">
        <div
          data-sq="panel"
          className="bg-[#F3EDE7] dark:bg-[#191716] p-[var(--pod-pad,12px)] flex flex-col gap-[var(--card-gap,12px)]"
        >
          <div className="flex items-center justify-between px-[var(--s3,12px)] pt-[var(--s1,4px)]">
            <div>
              <h3 className="t-pod text-[var(--text-1)] dark:text-white">
                {headingCopy.missionsTitle}
              </h3>
              <p className="t-cap text-[var(--text-2)]">{headingCopy.missionsSub}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-[var(--card-gap,12px)]">
            {roleMissions.map((mission) => {
              const isDone = Boolean(snap.completedModules[mission.moduleId]);
              return (
                <div
                  key={mission.moduleId}
                  data-sq="card"
                  className="bg-white dark:bg-[#22201E] p-[var(--card-pad,20px)] flex flex-col justify-between gap-[var(--s3,12px)]"
                >
                  <div className="flex flex-col gap-[var(--s2,8px)]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="t-small font-semibold text-[var(--brand-text)] dark:text-[var(--brand-on-dark)] uppercase tracking-wide">
                        {mission.moduleLabel[language] || mission.moduleLabel.fr}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full t-small font-semibold ${
                          isDone
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-[#FCEEE9] text-[#B83B1B] dark:bg-[#2E1E19] dark:text-[#FF8F63]'
                        }`}
                      >
                        {isDone ? <CheckCircle2 size={12} /> : <span className="w-1.5 h-1.5 rounded-full bg-current" />}
                        <span>{isDone ? headingCopy.completedBadge : headingCopy.pendingBadge}</span>
                      </span>
                    </div>

                    <div className="t-card text-[var(--text-1)] dark:text-white">
                      {mission.title[language] || mission.title.fr}
                    </div>
                    <p className="t-cap text-[var(--text-2)]">
                      {mission.body[language] || mission.body.fr}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--atr-divider)]">
                    <span className="t-cap text-[var(--text-3)]">
                      {mission.effortLabel[language] || mission.effortLabel.fr}
                    </span>
                    <AtriumButton
                      variant={isDone ? 'outline' : 'secondary'}
                      size="sm"
                      icon={<Play size={13} strokeWidth={1.8} />}
                      onClick={() => guideController.startMission(mission.moduleId)}
                    >
                      {headingCopy.startMission}
                    </AtriumButton>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Pod 3: Workspace Documentation & Tour Steps Reference */}
      <div className="sq-elev-card">
        <div
          data-sq="panel"
          className="bg-[#F3EDE7] dark:bg-[#191716] p-[var(--pod-pad,12px)] flex flex-col gap-[var(--card-gap,12px)]"
        >
          <div className="px-[var(--s3,12px)] pt-[var(--s1,4px)]">
            <h3 className="t-pod text-[var(--text-1)] dark:text-white">{headingCopy.docsTitle}</h3>
            <p className="t-cap text-[var(--text-2)]">{headingCopy.docsSub}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-[var(--card-gap,12px)]">
            {docs.map((doc) => {
              const Icon = doc.icon;
              return (
                <div
                  key={doc.id}
                  data-sq="card"
                  className="bg-white dark:bg-[#22201E] p-[var(--card-pad,20px)] flex items-start gap-[var(--s3,12px)]"
                >
                  <div
                    data-sq="tile"
                    data-sq-border="none"
                    style={{ backgroundColor: 'var(--color-accent-dim)', color: 'var(--brand-text)' }}
                    className="w-[var(--tile,40px)] h-[var(--tile,40px)] flex items-center justify-center shrink-0"
                  >
                    <Icon size={18} strokeWidth={1.6} />
                  </div>
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="t-card text-[var(--text-1)] dark:text-white">{doc.title}</div>
                    <p className="t-cap text-[var(--text-2)]">{doc.summary}</p>
                    <p className="t-small text-[var(--brand-text)] dark:text-[var(--brand-on-dark)] pt-1">
                      {doc.detail}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Compact Shared Shell Tour Jump Pills */}
          <div
            data-sq="card"
            className="bg-white dark:bg-[#22201E] p-[var(--card-pad,20px)] flex flex-col gap-[var(--s2,8px)]"
          >
            <div className="t-small font-semibold text-[var(--text-1)] dark:text-white">
              {headingCopy.tourStepsTitle}
            </div>
            <div className="flex flex-wrap gap-2">
              {SHARED_TOUR_STEPS.map((st, idx) => (
                <button
                  key={st.id}
                  type="button"
                  data-sq="ctl-sm"
                  onClick={() => guideController.startTour(idx)}
                  className="px-3 py-1.5 rounded-[8px] bg-[#F3EDE7] dark:bg-[#2B2825] hover:bg-[#EAE1D8] dark:hover:bg-[#332F2B] t-small text-[var(--text-1)] dark:text-white cursor-pointer transition-colors"
                >
                  {idx + 1}. {st.title[language] || st.title.fr}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Developer Mode Controls & 16-Category Emblem Inspector */}
      {import.meta.env.DEV && (
        <div className="sq-elev-card">
          <div
            data-sq="panel"
            className="bg-[#EFEBF7] dark:bg-[#1D1924] p-[var(--pod-pad,12px)] flex flex-col gap-[var(--card-gap,12px)]"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-[var(--s3,12px)] px-[var(--s3,12px)] pt-[var(--s1,4px)]">
              <div className="flex items-center gap-[var(--s2,8px)]">
                <Wrench size={17} className="text-[#5B41A1] dark:text-[#C4B5FD]" />
                <div>
                  <div className="t-pod text-[#241B38] dark:text-white">
                    Guide Developer Inspector (DEV)
                  </div>
                  <div className="t-cap text-[#5A5047] dark:text-white/70">
                    Replay tour state, preview end modal, and inspect v7 Native Emblems across all 16 categories
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <AtriumButton
                  variant="outline"
                  size="sm"
                  icon={<RotateCcw size={14} />}
                  onClick={() => guideController.replayTourFull()}
                >
                  Reset & Replay Tour
                </AtriumButton>
                <AtriumButton
                  variant="outline"
                  size="sm"
                  icon={<Sparkles size={14} />}
                  onClick={() => guideController.completeAllMissionsDemo()}
                >
                  Preview Finale ({ui.endLabel})
                </AtriumButton>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-[var(--card-gap,12px)]">
              <div
                data-sq="card"
                className="bg-[#0E0B0A] p-3 flex flex-col items-center justify-center gap-2 min-h-[180px]"
              >
                <div className="w-[132px] h-[132px]">
                  <V7NativeEmblem
                    emblemKey={devPreviewPack?.emblemKey || `cat_${devPreviewCategory}`}
                    category={devPreviewCategory}
                  />
                </div>
                <span className="t-cap text-white/70">
                  {devPreviewPack?.emblemFamily} · {devPreviewPack?.emblemGenerator}
                </span>
              </div>

              <div
                data-sq="card"
                className="bg-white dark:bg-[#22201E] p-[var(--card-pad,20px)] flex flex-col gap-3"
              >
                <div className="flex flex-wrap gap-1.5">
                  {ALL_16_GUIDE_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setDevPreviewCategory(cat)}
                      className={`px-2.5 py-1 rounded-[8px] t-small cursor-pointer transition-colors ${
                        devPreviewCategory === cat
                          ? 'bg-[#C9461F] text-white'
                          : 'bg-[#F3EDE7] dark:bg-[#2B2825] text-[var(--text-1)] dark:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                {devPreviewPack && (
                  <div className="t-cap text-[var(--text-2)] pt-1 border-t border-[var(--atr-divider)]">
                    <strong>{devPreviewPack.overviewTitle[language]}:</strong>{' '}
                    {devPreviewPack.overviewSummary[language]} ({devPreviewPack.missions.length} missions)
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
