import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Blocks,
  RotateCcw,
  ScanBarcode,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import type { BusinessCategory } from '../../../types/index';
import {
  selectCurrentBusinessConfigFromState,
  selectCurrentBusinessFromState,
  shallowEqualObjects,
  showToast,
  useAtriumActions,
  useAtriumSelector,
} from '../../../services/store';
import {
  CHANNEL_TO_MODULE_ID,
  getConfigurableModulesForCategory,
  resolveCategoryCapabilities,
  type CaptureCardPrintChannelKey,
} from '../../../utils/categoryCapabilities';
import { isExecutiveRole } from '../../../utils/businessConfig';
import { getStandardRolesForCategorySize, resolveBusinessSize } from '../../../utils/roleCatalog';
import { normalizeBusinessCategory } from '../../../utils/staffRules';
import { TERMINOLOGY_STORE } from '../../../utils/rules';
import { getAutoIdHardwareProfile, saveAutoIdHardwareProfile } from '../../../services/scanBus';
import { AtriumButton } from '../../ui/AtriumButton';
import { LabelSelect } from '../../ui/LabelSelect';
import { Modal } from '../../ui/Modal';
import { SettingsAccordionRow, useSettingsExpandGroup } from './SettingsAccordionRow';
import {
  CATEGORY_SECTOR_CONTEXT,
  evaluateDeactivationImpact,
  getModuleVisualAndContext,
  type DeactivationImpactReport,
} from './moduleCatalogContext';
import { ModuleShowcaseCard } from './ModuleShowcaseCard';

interface SettingsModulesTabProps {
  focusSection?: string | null;
  onClearFocus?: () => void;
}

interface PendingDisablePrompt {
  moduleId: string;
  label: string;
  channelKey?: CaptureCardPrintChannelKey;
  impact: DeactivationImpactReport;
  prevEnabled: string[];
  prevDisabled: string[];
  prevHidWedge: boolean;
  prevWebNfc: boolean;
}

export const SettingsModulesTab: React.FC<SettingsModulesTabProps> = ({
  focusSection = null,
  onClearFocus,
}) => {
  const { currentBusiness, currentBusinessConfig, currentUser, language } = useAtriumSelector(
    (s) => ({
      currentBusiness: selectCurrentBusinessFromState(s),
      currentBusinessConfig: selectCurrentBusinessConfigFromState(s),
      currentUser: s.currentUser,
      language: s.language,
    }),
    shallowEqualObjects
  );
  const { updateBusinessConfig } = useAtriumActions();

  const isAr = language === 'ar';
  const isEn = language === 'en';
  const L = (en: string, fr: string, ar: string) => (isAr ? ar : isEn ? en : fr);
  const langKey = isAr ? 'ar' : isEn ? 'en' : 'fr';

  const canEdit = isExecutiveRole(currentUser?.role, currentUser?.roleRank);
  const rawCategory = normalizeBusinessCategory(currentBusiness.category);
  const canonicalCategory: BusinessCategory =
    rawCategory in CATEGORY_SECTOR_CONTEXT
      ? (rawCategory as BusinessCategory)
      : 'membership_session';
  const businessSize = resolveBusinessSize(currentBusinessConfig, canonicalCategory);

  const sectorContext = CATEGORY_SECTOR_CONTEXT[canonicalCategory];
  const terms = TERMINOLOGY_STORE[canonicalCategory] || TERMINOLOGY_STORE.membership_session;

  const catalog = useMemo(
    () => getConfigurableModulesForCategory(canonicalCategory),
    [canonicalCategory]
  );

  const orgCapabilities = useMemo(
    () => resolveCategoryCapabilities(canonicalCategory, 'owner', currentBusinessConfig),
    [canonicalCategory, currentBusinessConfig]
  );

  const categoryRoles = useMemo(
    () =>
      getStandardRolesForCategorySize(canonicalCategory, businessSize).filter(
        (r) => !r.isExecutive
      ),
    [canonicalCategory, businessSize]
  );

  const [selectedRoleKey, setSelectedRoleKey] = useState<string>(
    () => categoryRoles[0]?.key || ''
  );
  const [openInfoCardId, setOpenInfoCardId] = useState<string | null>(null);
  const [lastToggledId, setLastToggledId] = useState<string | null>(null);
  const [pendingDisablePrompt, setPendingDisablePrompt] = useState<PendingDisablePrompt | null>(
    null
  );
  const pulseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(pulseTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!openInfoCardId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenInfoCardId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openInfoCardId]);

  const expandGroup = useSettingsExpandGroup({
    defaultExpandedId: 'cross_app_modules',
    focusSection,
    onClearFocus,
    allowMultiple: true,
  });

  const activeOverrideRole = useMemo(() => {
    if (categoryRoles.some((r) => r.key === selectedRoleKey)) return selectedRoleKey;
    return categoryRoles[0]?.key || '';
  }, [categoryRoles, selectedRoleKey]);

  const roleOverridesMap = currentBusinessConfig.categorySettings?.__roleModuleOverrides || {};
  const currentRoleOverrides = activeOverrideRole
    ? roleOverridesMap[activeOverrideRole] || {}
    : {};

  const triggerSquarePulse = (moduleId: string) => {
    setLastToggledId(moduleId);
    if (typeof window !== 'undefined') {
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
      pulseTimerRef.current = window.setTimeout(() => {
        setLastToggledId(null);
      }, 380);
    }
  };

  const commitModuleToggle = (params: {
    moduleId: string;
    label: string;
    nextValue: boolean;
    channelKey?: CaptureCardPrintChannelKey;
    prevEnabled: string[];
    prevDisabled: string[];
    prevHidWedge: boolean;
    prevWebNfc: boolean;
  }) => {
    if (!canEdit) return;
    const {
      moduleId,
      label,
      nextValue,
      channelKey,
      prevEnabled,
      prevDisabled,
      prevHidWedge,
      prevWebNfc,
    } = params;

    const enabledSet = new Set<string>(prevEnabled);
    const disabledSet = new Set<string>(prevDisabled);

    if (nextValue) {
      enabledSet.add(moduleId);
      disabledSet.delete(moduleId);
    } else {
      enabledSet.delete(moduleId);
      disabledSet.add(moduleId);
    }

    updateBusinessConfig({
      enabledModules: Array.from(enabledSet),
      disabledModules: Array.from(disabledSet),
    });

    if (channelKey === 'usbHid') {
      saveAutoIdHardwareProfile({ hidWedgeEnabled: nextValue });
    } else if (channelKey === 'webNfc') {
      saveAutoIdHardwareProfile({ webNfcEnabled: nextValue });
    }

    triggerSquarePulse(moduleId);

    showToast({
      type: 'success',
      title: nextValue
        ? L(`${label} activated`, `${label} activé`, `تم تفعيل ${label}`)
        : L(`${label} hidden`, `${label} masqué`, `تم إخفاء ${label}`),
      message: nextValue
        ? L('Visible across your workspace screens.', 'Disponible dans votre espace de travail.', 'متاح الآن عبر مساحة العمل.')
        : L('Hidden from navigation. All stored data stays intact.', 'Masqué de la navigation. Données conservées.', 'تم الإخفاء مع الحفاظ على جميع البيانات.'),
      hasUndo: true,
      undoLabel: L('Undo', 'Annuler', 'تراجع'),
      onUndo: () => {
        updateBusinessConfig({
          enabledModules: prevEnabled,
          disabledModules: prevDisabled,
        });
        if (channelKey === 'usbHid') {
          saveAutoIdHardwareProfile({ hidWedgeEnabled: prevHidWedge });
        } else if (channelKey === 'webNfc') {
          saveAutoIdHardwareProfile({ webNfcEnabled: prevWebNfc });
        }
        triggerSquarePulse(moduleId);
      },
    });
  };

  const handleRequestToggle = (
    moduleId: string,
    label: string,
    nextValue: boolean,
    channelKey?: CaptureCardPrintChannelKey
  ) => {
    if (!canEdit) return;
    const prevEnabled = Array.from(orgCapabilities.enabledModules);
    const prevDisabled = Array.from(orgCapabilities.disabledModules);
    const hw = getAutoIdHardwareProfile();

    if (!nextValue) {
      const impact = evaluateDeactivationImpact(
        moduleId,
        orgCapabilities,
        canonicalCategory,
        language
      );
      if (impact.requiresConfirm) {
        setPendingDisablePrompt({
          moduleId,
          label,
          channelKey,
          impact,
          prevEnabled,
          prevDisabled,
          prevHidWedge: hw.hidWedgeEnabled,
          prevWebNfc: hw.webNfcEnabled,
        });
        return;
      }
    }

    commitModuleToggle({
      moduleId,
      label,
      nextValue,
      channelKey,
      prevEnabled,
      prevDisabled,
      prevHidWedge: hw.hidWedgeEnabled,
      prevWebNfc: hw.webNfcEnabled,
    });
  };

  const toggleRoleOverride = (moduleId: string, label: string, nextVisible: boolean) => {
    if (!canEdit || !activeOverrideRole) return;
    const prevAll = currentBusinessConfig.categorySettings?.__roleModuleOverrides || {};
    const prevForRole = prevAll[activeOverrideRole] || {};
    const nextForRole: Record<string, boolean> = {
      ...prevForRole,
      [moduleId]: nextVisible,
    };

    updateBusinessConfig({
      categorySettings: {
        ...currentBusinessConfig.categorySettings,
        __roleModuleOverrides: {
          ...prevAll,
          [activeOverrideRole]: nextForRole,
        },
      },
    });

    showToast({
      type: 'info',
      title: L('Role visibility updated', 'Visibilité rôle mise à jour', 'تم تحديث صلاحية الدور'),
      message: `${label} · ${
        nextVisible
          ? L('Visible for role', 'Visible pour ce rôle', 'ظاهر للدور')
          : L('Hidden for role', 'Masqué pour ce rôle', 'مخفي عن الدور')
      }`,
      hasUndo: true,
      undoLabel: L('Undo', 'Annuler', 'تراجع'),
      onUndo: () => {
        updateBusinessConfig({
          categorySettings: {
            ...currentBusinessConfig.categorySettings,
            __roleModuleOverrides: prevAll,
          },
        });
      },
    });
  };

  const clearSingleRoleOverride = (moduleId: string, label: string) => {
    if (!canEdit || !activeOverrideRole) return;
    const prevAll = currentBusinessConfig.categorySettings?.__roleModuleOverrides || {};
    const prevForRole = { ...(prevAll[activeOverrideRole] || {}) };
    delete prevForRole[moduleId];

    const nextAll = { ...prevAll };
    if (Object.keys(prevForRole).length === 0) {
      delete nextAll[activeOverrideRole];
    } else {
      nextAll[activeOverrideRole] = prevForRole;
    }

    updateBusinessConfig({
      categorySettings: {
        ...currentBusinessConfig.categorySettings,
        __roleModuleOverrides: nextAll,
      },
    });

    showToast({
      type: 'info',
      title: L('Restored inherited state', 'État hérité restauré', 'تمت استعادة الإعداد الموروث'),
      message: label,
      hasUndo: true,
      undoLabel: L('Undo', 'Annuler', 'تراجع'),
      onUndo: () => {
        updateBusinessConfig({
          categorySettings: {
            ...currentBusinessConfig.categorySettings,
            __roleModuleOverrides: prevAll,
          },
        });
      },
    });
  };

  const resetRoleOverrides = () => {
    if (!canEdit || !activeOverrideRole) return;
    const prevAll = { ...(currentBusinessConfig.categorySettings?.__roleModuleOverrides || {}) };
    const nextAll = { ...prevAll };
    delete nextAll[activeOverrideRole];
    updateBusinessConfig({
      categorySettings: {
        ...currentBusinessConfig.categorySettings,
        __roleModuleOverrides: nextAll,
      },
    });
    showToast({
      type: 'info',
      title: L('Role overrides cleared', 'Surcharges réinitialisées', 'تمت استعادة الإعداد الافتراضي للدور'),
      message: activeOverrideRole,
      hasUndo: true,
      undoLabel: L('Undo', 'Annuler', 'تراجع'),
      onUndo: () => {
        updateBusinessConfig({
          categorySettings: {
            ...currentBusinessConfig.categorySettings,
            __roleModuleOverrides: prevAll,
          },
        });
      },
    });
  };

  const activeCrossCount = catalog.crossApp.filter((m) =>
    orgCapabilities.isModuleEnabled(m.id, false)
  ).length;
  const activeChannelsCount = catalog.channels.filter((c) => orgCapabilities.channels[c.channelKey]).length;
  const activeVerticalPacksCount = catalog.verticalPacks.filter((v) =>
    orgCapabilities.isModuleEnabled(v.id, false)
  ).length;

  // All configurable modules across Cross-App, Channels, and Vertical Packs for the live indicator strip
  const configurableIndicators = useMemo(
    () => [
      ...catalog.crossApp.map((m) => ({
        id: m.id,
        label: m.label[langKey] || m.label.en,
        active: orgCapabilities.isModuleEnabled(m.id, false),
      })),
      ...catalog.channels.map((c) => {
        const modId = CHANNEL_TO_MODULE_ID[c.channelKey];
        return {
          id: modId,
          label: c.label[langKey] || c.label.en,
          active: orgCapabilities.channels[c.channelKey],
        };
      }),
      ...catalog.verticalPacks.map((v) => ({
        id: v.id,
        label: v.label[langKey] || v.label.en,
        active: orgCapabilities.isModuleEnabled(v.id, false),
      })),
    ],
    [catalog, langKey, orgCapabilities]
  );

  const totalConfigurableCount = configurableIndicators.length;
  const activeConfigurableCount = configurableIndicators.filter((i) => i.active).length;

  const overrideConfigurableList = useMemo(
    () => [
      ...catalog.crossApp.map((m, idx) => ({
        id: m.id,
        group: 'cross_app' as const,
        indexInGroup: idx,
        label: m.label[langKey] || m.label.en,
        description: m.description[langKey] || m.description.en,
        orgActive: orgCapabilities.isModuleEnabled(m.id, false),
        channelKey: undefined,
        channelMode: undefined,
      })),
      ...catalog.verticalPacks.map((m, idx) => ({
        id: m.id,
        group: 'vertical_pack' as const,
        indexInGroup: idx,
        label: m.label[langKey] || m.label.en,
        description: m.description[langKey] || m.description.en,
        orgActive: orgCapabilities.isModuleEnabled(m.id, false),
        channelKey: undefined,
        channelMode: undefined,
      })),
      ...catalog.channels.map((c, idx) => ({
        id: CHANNEL_TO_MODULE_ID[c.channelKey],
        group: 'channel' as const,
        indexInGroup: idx,
        label: c.label[langKey] || c.label.en,
        description: c.description[langKey] || c.description.en,
        orgActive: orgCapabilities.channels[c.channelKey],
        channelKey: c.channelKey,
        channelMode: c.mode,
      })),
    ],
    [catalog, langKey, orgCapabilities]
  );

  const handleToggleCardInfo = (cardKey: string) => {
    setOpenInfoCardId((prev) => (prev === cardKey ? null : cardKey));
  };

  return (
    <div className="flex flex-col gap-[var(--card-gap,12px)]">
      {/* Category Context & Live Module Count Banner */}
      <section
        data-sq="card"
        data-sq-border="none"
        className="p-[var(--s4,16px)] sm:p-[var(--card-pad,20px)] bg-[var(--panel)] flex flex-col md:flex-row md:items-center justify-between gap-4"
      >
        <div className="flex flex-col gap-1 min-w-0 text-start">
          <p className="t-cap font-semibold uppercase tracking-[0.04em] text-[var(--muted)]">
            {sectorContext.title[langKey]} · {terms.facility[langKey]}
          </p>
          <h2 className="t-pod font-semibold text-[var(--ink)]">
            {L(
              'Workspace Screens, Hardware & Sector Packs',
              'Écrans, Périphériques & Packs du Secteur',
              'شاشات مساحة العمل، الأجهزة وحزم النشاط'
            )}
          </h2>
          <p className="t-small text-[var(--muted)] max-w-2xl">
            {sectorContext.contextLine[langKey]}
          </p>
          <p className="t-cap text-[var(--muted)] mt-0.5">
            {L(
              'Hover or tap Info on any card to inspect affected screens and modals. Deactivating never deletes stored records.',
              'Survolez ou touchez Info sur une carte pour voir les écrans impactés. La désactivation ne supprime aucune donnée.',
              'مرّر أو اضغط على زر المعلومات لعرض الشاشات المتأثرة. الإخفاء لا يحذف أي بيانات محفوظة.'
            )}
          </p>
          {!canEdit && (
            <p className="t-cap font-semibold text-[var(--warn-fg)] mt-1">
              {L(
                'Read-only preview: executive permissions are required to activate or hide modules.',
                'Aperçu en lecture seule : les droits dirigeant sont requis pour modifier les modules.',
                'معاينة للقراءة فقط: يلزم صلاحيات الإدارة لتعديل الوحدات.'
              )}
            </p>
          )}
        </div>

        {/* Live Tabular Counter & Square Status Indicator Strip */}
        <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
          <div className="flex items-baseline gap-2">
            <span className="t-kpi-m text-[var(--ink)] tabular-nums">
              {activeConfigurableCount}
              <span className="t-unit text-[var(--muted)]">/{totalConfigurableCount}</span>
            </span>
            <span className="t-cap font-medium text-[var(--muted)]">
              {L('modules active', 'modules actifs', 'وحدة مفعّلة')}
            </span>
          </div>

          <div
            aria-label={L('Active module indicator strip', 'Indicateurs visuels des modules', 'مؤشر الوحدات المفعّلة')}
            className="flex flex-wrap gap-1.5 md:justify-end max-w-[230px]"
          >
            {configurableIndicators.map((ind) => {
              const isPulsing = lastToggledId === ind.id;
              return (
                <span
                  key={ind.id}
                  title={`${ind.label}: ${
                    ind.active ? L('Active', 'Actif', 'مفعّل') : L('Hidden', 'Masqué', 'مخفي')
                  }`}
                  style={ind.active ? { backgroundColor: sectorContext.accentHex } : undefined}
                  className={`w-2.5 h-2.5 rounded-[3px] transition-transform duration-300 motion-reduce:transition-none ${
                    ind.active ? '' : 'bg-[var(--chip)] border border-[var(--dash)]/40'
                  } ${isPulsing ? 'scale-125 ring-2 ring-[var(--ink)]/35' : ''}`}
                />
              );
            })}
          </div>
        </div>
      </section>

      {/* 1. Core Trade Capabilities (Locked Active) */}
      <SettingsAccordionRow
        id="core_modules"
        icon={<ShieldCheck size={20} strokeWidth={1.8} aria-hidden="true" />}
        title={L(
          'Core Trade Capabilities (Always Active)',
          'Socle Métier Essentiel (Toujours Actif)',
          'القدرات الأساسية للنشاط (مفعّلة دائماً)'
        )}
        summary={
          <span className="tabular-nums">
            {catalog.core.length} {L('core modules locked on', 'modules cœur verrouillés', 'وحدات أساسية')}
          </span>
        }
        isExpanded={expandGroup.isExpanded('core_modules')}
        isHighlighted={expandGroup.highlightedId === 'core_modules'}
        onToggle={expandGroup.toggle}
      >
        <div className="grid grid-cols-[repeat(auto-fill,minmax(215px,1fr))] gap-2.5 sm:gap-3">
          {catalog.core.map((mod, idx) => {
            const cardKey = `core-${mod.id}`;
            const label = mod.label[langKey] || mod.label.en;
            const context = getModuleVisualAndContext({
              moduleId: mod.id,
              group: 'core',
              indexInGroup: idx,
              canonicalCategory,
              orgCapabilities,
              language,
              baseLabel: label,
              baseDescription: L(
                `Essential pillar for ${terms.facility[langKey]} operations.`,
                `Pilier indispensable pour votre ${terms.facility[langKey].toLowerCase()}.`,
                `ركيزة أساسية لتسيير ${terms.facility[langKey]}.`
              ),
            });
            return (
              <ModuleShowcaseCard
                key={cardKey}
                moduleId={mod.id}
                context={context}
                category={canonicalCategory}
                active={true}
                locked={true}
                infoOpen={openInfoCardId === cardKey}
                onToggleInfo={() => handleToggleCardInfo(cardKey)}
                language={language}
                statusText={L('Core · Locked', 'Socle · Verrouillé', 'أساسي · مقفل')}
              />
            );
          })}
        </div>
      </SettingsAccordionRow>

      {/* 2. Cross-App Optional Modules */}
      <SettingsAccordionRow
        id="cross_app_modules"
        icon={<Blocks size={20} strokeWidth={1.8} aria-hidden="true" />}
        title={L(
          'Cross-App Workspace Modules',
          'Modules Transverses & Extension',
          'وحدات مساحة العمل المشتركة'
        )}
        summary={
          <span className="tabular-nums">
            {activeCrossCount}/{catalog.crossApp.length} {L('enabled', 'activés', 'مفعّلة')}
          </span>
        }
        isExpanded={expandGroup.isExpanded('cross_app_modules')}
        isHighlighted={expandGroup.highlightedId === 'cross_app_modules'}
        onToggle={expandGroup.toggle}
      >
        <div className="grid grid-cols-[repeat(auto-fill,minmax(215px,1fr))] gap-2.5 sm:gap-3">
          {catalog.crossApp.map((mod, idx) => {
            const cardKey = `cross-${mod.id}`;
            const active = orgCapabilities.isModuleEnabled(mod.id, false);
            const label = mod.label[langKey] || mod.label.en;
            const context = getModuleVisualAndContext({
              moduleId: mod.id,
              group: 'cross_app',
              indexInGroup: idx,
              canonicalCategory,
              orgCapabilities,
              language,
              baseLabel: label,
              baseDescription: mod.description[langKey] || mod.description.en,
            });
            const screenCount = context.affectedTargets.filter((t) => t.kind === 'screen').length;
            return (
              <ModuleShowcaseCard
                key={cardKey}
                moduleId={mod.id}
                context={context}
                category={canonicalCategory}
                active={active}
                disabled={!canEdit}
                infoOpen={openInfoCardId === cardKey}
                onToggleInfo={() => handleToggleCardInfo(cardKey)}
                onToggleActive={(val) => handleRequestToggle(mod.id, label, val)}
                language={language}
                statusText={active ? L('Active', 'Actif', 'مفعّل') : L('Hidden', 'Masqué', 'مخفي')}
                extraMeta={
                  screenCount > 0
                    ? L(
                        `${screenCount} screen`,
                        `${screenCount} écran`,
                        `${screenCount} شاشة`
                      )
                    : undefined
                }
              />
            );
          })}
        </div>
      </SettingsAccordionRow>

      {/* 3. Hardware Capture, Cards CR80 & Print Channels */}
      <SettingsAccordionRow
        id="capture_channels"
        icon={<ScanBarcode size={20} strokeWidth={1.8} aria-hidden="true" />}
        title={L(
          'Capture Peripherals, Cards CR80 & Print Formats',
          'Capture Matérielle, Cartes CR80 & Formats Impression',
          'أجهزة المسح، بطاقات CR80 ومقاسات الطباعة'
        )}
        summary={
          <span className="tabular-nums">
            {activeChannelsCount}/{catalog.channels.length} {L('channels active', 'canaux actifs', 'قنوات مفعّلة')}
          </span>
        }
        isExpanded={expandGroup.isExpanded('capture_channels')}
        isHighlighted={expandGroup.highlightedId === 'capture_channels'}
        onToggle={expandGroup.toggle}
      >
        {catalog.channels.length === 0 ? (
          <div
            data-sq="card"
            className="p-[var(--s4,16px)] bg-[var(--card)] t-small text-[var(--muted)] text-start"
          >
            {L(
              'Document-centric category: A4 official printing is active and barcode/NFC/CR80 hardware peripherals are automatically suppressed.',
              'Secteur documentaire A4 : l’impression A4 standard est active et les lecteurs codes-barres / NFC / CR80 sont masqués.',
              'نشاط يعتمد على مستندات A4: الطباعة الرسمية A4 مفعّلة وأجهزة المسح والبطاقات مخفية تلقائياً.'
            )}
          </div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(215px,1fr))] gap-2.5 sm:gap-3">
            {catalog.channels.map((ch, idx) => {
              const modId = CHANNEL_TO_MODULE_ID[ch.channelKey];
              const cardKey = `channel-${ch.id}`;
              const active = orgCapabilities.channels[ch.channelKey];
              const label = ch.label[langKey] || ch.label.en;
              const context = getModuleVisualAndContext({
                moduleId: modId,
                group: 'channel',
                indexInGroup: idx,
                canonicalCategory,
                orgCapabilities,
                language,
                baseLabel: label,
                baseDescription: ch.description[langKey] || ch.description.en,
                channelKey: ch.channelKey,
                channelMode: ch.mode,
              });
              return (
                <ModuleShowcaseCard
                  key={cardKey}
                  moduleId={modId}
                  context={context}
                  category={canonicalCategory}
                  active={active}
                  disabled={!canEdit}
                  infoOpen={openInfoCardId === cardKey}
                  onToggleInfo={() => handleToggleCardInfo(cardKey)}
                  onToggleActive={(val) =>
                    handleRequestToggle(modId, label, val, ch.channelKey)
                  }
                  language={language}
                  statusText={active ? L('Active', 'Actif', 'مفعّل') : L('Hidden', 'Masqué', 'مخفي')}
                  extraMeta={
                    ch.mode === 'SHOW'
                      ? L('Standard', 'Standard', 'افتراضي')
                      : L('Optional', 'Optionnel', 'اختياري')
                  }
                />
              );
            })}
          </div>
        )}
      </SettingsAccordionRow>

      {/* 4. Category-Specific Optional Packs */}
      {catalog.verticalPacks.length > 0 && (
        <SettingsAccordionRow
          id="vertical_packs"
          icon={<Sparkles size={20} strokeWidth={1.8} aria-hidden="true" />}
          title={L(
            'Sector Operational Packs',
            'Packs Opérationnels du Secteur',
            'حزم العمليات التخصصية للنشاط'
          )}
          summary={
            <span className="tabular-nums">
              {activeVerticalPacksCount}/{catalog.verticalPacks.length} {L('active', 'actifs', 'مفعّلة')}
            </span>
          }
          isExpanded={expandGroup.isExpanded('vertical_packs')}
          isHighlighted={expandGroup.highlightedId === 'vertical_packs'}
          onToggle={expandGroup.toggle}
        >
          <div className="grid grid-cols-[repeat(auto-fill,minmax(215px,1fr))] gap-2.5 sm:gap-3">
            {catalog.verticalPacks.map((pack, idx) => {
              const cardKey = `pack-${pack.id}`;
              const active = orgCapabilities.isModuleEnabled(pack.id, false);
              const label = pack.label[langKey] || pack.label.en;
              const context = getModuleVisualAndContext({
                moduleId: pack.id,
                group: 'vertical_pack',
                indexInGroup: idx,
                canonicalCategory,
                orgCapabilities,
                language,
                baseLabel: label,
                baseDescription: pack.description[langKey] || pack.description.en,
              });
              return (
                <ModuleShowcaseCard
                  key={cardKey}
                  moduleId={pack.id}
                  context={context}
                  category={canonicalCategory}
                  active={active}
                  disabled={!canEdit}
                  infoOpen={openInfoCardId === cardKey}
                  onToggleInfo={() => handleToggleCardInfo(cardKey)}
                  onToggleActive={(val) => handleRequestToggle(pack.id, label, val)}
                  language={language}
                  statusText={
                    active ? L('Enabled', 'Activé', 'مفعّل') : L('Disabled', 'Désactivé', 'معطّل')
                  }
                />
              );
            })}
          </div>
        </SettingsAccordionRow>
      )}

      {/* 5. Per-Role Visibility Overrides */}
      {categoryRoles.length > 0 && (
        <SettingsAccordionRow
          id="role_overrides"
          icon={<Users size={20} strokeWidth={1.8} aria-hidden="true" />}
          title={L(
            'Per-Role Module Visibility Overrides',
            'Visibilité des Modules par Rôle',
            'تخصيص ظهور الوحدات حسب الدور الوظيفي'
          )}
          summary={
            <span className="tabular-nums">
              {Object.keys(currentRoleOverrides).length}{' '}
              {L('override(s) on selected role', 'surcharge(s) active(s)', 'تخصيص للدور المحدد')}
            </span>
          }
          isExpanded={expandGroup.isExpanded('role_overrides')}
          isHighlighted={expandGroup.highlightedId === 'role_overrides'}
          onToggle={expandGroup.toggle}
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="w-full sm:w-80">
                <LabelSelect
                  label={L('Select Operational Role', 'Sélectionner un rôle', 'اختر الدور الوظيفي')}
                  value={activeOverrideRole}
                  disabled={!canEdit}
                  onChange={setSelectedRoleKey}
                  options={categoryRoles.map((r) => ({
                    value: r.key,
                    label: `${r.label[langKey]} (${r.key})`,
                  }))}
                />
              </div>
              {canEdit && Object.keys(currentRoleOverrides).length > 0 && (
                <AtriumButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={<RotateCcw size={16} strokeWidth={2} aria-hidden="true" />}
                  onClick={resetRoleOverrides}
                >
                  {L('Reset Role Overrides', 'Réinitialiser ce rôle', 'استعادة الافتراضي')}
                </AtriumButton>
              )}
            </div>

            <div className="grid grid-cols-[repeat(auto-fill,minmax(215px,1fr))] gap-2.5 sm:gap-3">
              {overrideConfigurableList.map((item) => {
                const hasOverride = Object.prototype.hasOwnProperty.call(
                  currentRoleOverrides,
                  item.id
                );
                const effectiveForRole = hasOverride
                  ? Boolean(currentRoleOverrides[item.id])
                  : item.orgActive;
                const cardKey = `role-${activeOverrideRole}-${item.id}`;
                const context = getModuleVisualAndContext({
                  moduleId: item.id,
                  group: item.group,
                  indexInGroup: item.indexInGroup,
                  canonicalCategory,
                  orgCapabilities,
                  language,
                  baseLabel: item.label,
                  baseDescription: item.description,
                  channelKey: item.channelKey,
                  channelMode: item.channelMode,
                });

                return (
                  <ModuleShowcaseCard
                    key={cardKey}
                    moduleId={item.id}
                    context={context}
                    category={canonicalCategory}
                    active={effectiveForRole}
                    disabled={!canEdit}
                    infoOpen={openInfoCardId === cardKey}
                    onToggleInfo={() => handleToggleCardInfo(cardKey)}
                    onToggleActive={(val) =>
                      toggleRoleOverride(item.id, item.label, val)
                    }
                    language={language}
                    statusText={
                      effectiveForRole
                        ? L('Visible for role', 'Visible pour rôle', 'ظاهر للدور')
                        : L('Hidden for role', 'Masqué pour rôle', 'مخفي للدور')
                    }
                    extraMeta={
                      hasOverride
                        ? L('Custom override', 'Surcharge active', 'تخصيص مفعّل')
                        : item.orgActive
                        ? L('Inherited: Active', 'Hérité : Actif', 'موروث: مفعّل')
                        : L('Inherited: Hidden', 'Hérité : Masqué', 'موروث: مخفي')
                    }
                    actionSlot={
                      hasOverride && canEdit ? (
                        <button
                          type="button"
                          data-no-liquid="true"
                          onClick={() => clearSingleRoleOverride(item.id, item.label)}
                          aria-label={L(
                            `Restore inherited state for ${item.label}`,
                            `Restaurer l’état hérité pour ${item.label}`,
                            `استعادة الإعداد الموروث لـ ${item.label}`
                          )}
                          title={L(
                            'Restore inherited org state',
                            'Restaurer l’état hérité',
                            'استعادة الإعداد الموروث'
                          )}
                          className="relative w-8 h-8 rounded-[var(--r-ctl-sm,10px)] flex items-center justify-center bg-[var(--chip)]/75 hover:bg-[var(--chip)] text-[var(--ink)] transition-colors cursor-pointer shrink-0 before:content-[''] before:absolute before:-inset-1"
                        >
                          <RotateCcw size={16} strokeWidth={2} aria-hidden="true" />
                        </button>
                      ) : undefined
                    }
                  />
                );
              })}
            </div>
          </div>
        </SettingsAccordionRow>
      )}

      {/* Confirmation Modal for Screen-Gating / Hardware-Gating Deactivations */}
      <Modal
        isOpen={Boolean(pendingDisablePrompt)}
        onClose={() => setPendingDisablePrompt(null)}
        title={
          pendingDisablePrompt
            ? L(
                `Hide ${pendingDisablePrompt.label}?`,
                `Masquer ${pendingDisablePrompt.label} ?`,
                `إخفاء ${pendingDisablePrompt.label}؟`
              )
            : ''
        }
        maxWidth="md"
      >
        {pendingDisablePrompt && (
          <div className="flex flex-col gap-4 text-start">
            <div className="flex items-start gap-3">
              <div
                data-sq="tile"
                data-sq-border="none"
                className="w-10 h-10 flex items-center justify-center shrink-0 bg-[var(--warn-bg)] text-[var(--warn-fg)]"
              >
                <AlertTriangle size={20} strokeWidth={1.8} aria-hidden="true" />
              </div>
              <p className="t-body text-[var(--ink)]">
                {L(
                  'Deactivating this module hides the linked workspace interfaces for your team immediately.',
                  'La désactivation de ce module masque immédiatement les interfaces liées pour votre équipe.',
                  'سيؤدي تعطيل هذه الوحدة إلى إخفاء الواجهات المرتبطة بها فوراً لفريق العمل.'
                )}
              </p>
            </div>

            {pendingDisablePrompt.impact.affectedScreens.length > 0 && (
              <div
                data-sq="card"
                data-sq-border="solid"
                className="p-3 bg-[var(--panel)] flex flex-col gap-1.5"
              >
                <span className="t-small font-semibold text-[var(--ink)]">
                  {L('Screens & tabs that will be hidden:', 'Écrans et onglets masqués :', 'الشاشات والتبويبات التي ستُخفى:')}
                </span>
                <ul className="flex flex-col gap-1">
                  {pendingDisablePrompt.impact.affectedScreens.map((scr) => (
                    <li key={scr} className="flex items-center gap-2 t-small text-[var(--muted)]">
                      <span aria-hidden="true" className="w-1.5 h-1.5 bg-[var(--atr-danger)] shrink-0" />
                      <span>{scr}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {pendingDisablePrompt.impact.affectedFeatures.length > 0 && (
              <div
                data-sq="card"
                data-sq-border="solid"
                className="p-3 bg-[var(--panel)] flex flex-col gap-1.5"
              >
                <span className="t-small font-semibold text-[var(--ink)]">
                  {L('Tools & print capabilities hidden:', 'Outils et fonctions masqués :', 'الأدوات والميزات التي ستُخفى:')}
                </span>
                <ul className="flex flex-col gap-1">
                  {pendingDisablePrompt.impact.affectedFeatures.map((feat) => (
                    <li key={feat} className="flex items-center gap-2 t-small text-[var(--muted)]">
                      <span aria-hidden="true" className="w-1.5 h-1.5 bg-[var(--warn-fg)] shrink-0" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="t-cap text-[var(--muted)]">
              {L(
                'None of your historical records, transactions, or settings are deleted. You can reactivate this module anytime.',
                'Aucune donnée historique, transaction ou configuration n’est supprimée. Vous pouvez réactiver ce module à tout moment.',
                'لن يتم حذف أي سجل أو معاملة أو إعداد محفوظ، ويمكنك إعادة التفعيل في أي وقت.'
              )}
            </p>

            <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <AtriumButton
                type="button"
                variant="secondary"
                size="md"
                onClick={() => setPendingDisablePrompt(null)}
              >
                {L('Keep active', 'Garder actif', 'الإبقاء مفعّلاً')}
              </AtriumButton>
              <AtriumButton
                type="button"
                variant="danger"
                size="md"
                onClick={() => {
                  const prompt = pendingDisablePrompt;
                  setPendingDisablePrompt(null);
                  commitModuleToggle({
                    moduleId: prompt.moduleId,
                    label: prompt.label,
                    nextValue: false,
                    channelKey: prompt.channelKey,
                    prevEnabled: prompt.prevEnabled,
                    prevDisabled: prompt.prevDisabled,
                    prevHidWedge: prompt.prevHidWedge,
                    prevWebNfc: prompt.prevWebNfc,
                  });
                }}
              >
                {L('Hide module', 'Masquer le module', 'إخفاء الوحدة')}
              </AtriumButton>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
