import React, { useMemo, useState } from 'react';
import {
  Blocks,
  Lock,
  RotateCcw,
  ScanBarcode,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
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
import { saveAutoIdHardwareProfile } from '../../../services/scanBus';
import { AtriumButton } from '../../ui/AtriumButton';
import { LabelSelect } from '../../ui/LabelSelect';
import { LiveSwitch } from '../../ui/live/LiveSwitch';
import { SettingsAccordionRow, useSettingsExpandGroup } from './SettingsAccordionRow';

interface SettingsModulesTabProps {
  focusSection?: string | null;
  onClearFocus?: () => void;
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
  const canonicalCategory = normalizeBusinessCategory(currentBusiness.category);
  const businessSize = resolveBusinessSize(currentBusinessConfig, canonicalCategory);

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

  const toggleWorkspaceModule = (moduleId: string, nextValue: boolean, channelKey?: CaptureCardPrintChannelKey) => {
    if (!canEdit) return;
    const enabledSet = new Set<string>(Array.from(orgCapabilities.enabledModules));
    const disabledSet = new Set<string>(Array.from(orgCapabilities.disabledModules));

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

    showToast({
      type: 'success',
      title: L('Module updated', 'Module mis à jour', 'تم تحديث الوحدة'),
      message: nextValue
        ? L('Capability activated across workspace', 'Activé sur l’espace de travail', 'تم تفعيل الميزة في مساحة العمل')
        : L('Capability hidden across workspace', 'Masqué sur l’espace de travail', 'تم إخفاء الميزة في مساحة العمل'),
    });
  };

  const toggleRoleOverride = (moduleId: string, nextVisible: boolean) => {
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
  };

  const resetRoleOverrides = () => {
    if (!canEdit || !activeOverrideRole) return;
    const prevAll = { ...(currentBusinessConfig.categorySettings?.__roleModuleOverrides || {}) };
    delete prevAll[activeOverrideRole];
    updateBusinessConfig({
      categorySettings: {
        ...currentBusinessConfig.categorySettings,
        __roleModuleOverrides: prevAll,
      },
    });
    showToast({
      type: 'info',
      title: L('Role overrides cleared', 'Surcharges réinitialisées', 'تمت استعادة الإعداد الافتراضي للدور'),
      message: activeOverrideRole,
    });
  };

  const activeCrossCount = catalog.crossApp.filter((m) =>
    orgCapabilities.isModuleEnabled(m.id, false)
  ).length;
  const activeChannelsCount = catalog.channels.filter((c) => orgCapabilities.channels[c.channelKey]).length;
  const activeVerticalPacksCount = catalog.verticalPacks.filter((v) =>
    orgCapabilities.isModuleEnabled(v.id, false)
  ).length;

  const overrideConfigurableList = useMemo(
    () => [
      ...catalog.crossApp.map((m) => ({
        id: m.id,
        label: m.label[langKey] || m.label.en,
        orgActive: orgCapabilities.isModuleEnabled(m.id, false),
      })),
      ...catalog.verticalPacks.map((m) => ({
        id: m.id,
        label: m.label[langKey] || m.label.en,
        orgActive: orgCapabilities.isModuleEnabled(m.id, false),
      })),
      ...catalog.channels.map((c) => ({
        id: CHANNEL_TO_MODULE_ID[c.channelKey],
        label: c.label[langKey] || c.label.en,
        orgActive: orgCapabilities.channels[c.channelKey],
      })),
    ],
    [catalog, langKey, orgCapabilities]
  );

  return (
    <div className="flex flex-col gap-[var(--card-gap,12px)]">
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[var(--card-gap,12px)]">
          {catalog.core.map((mod) => (
            <div
              key={mod.id}
              data-sq="card"
              className="p-[var(--s3,12px)] bg-[var(--card)] flex items-center justify-between gap-3"
            >
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="t-small font-semibold text-[var(--ink)] truncate">
                  {mod.label[langKey] || mod.label.en}
                </span>
                <span className="t-cap text-[var(--muted)]">
                  {L('Required for sector', 'Requis par le secteur', 'مطلوب للنشاط')}
                </span>
              </div>
              <span className="inline-flex items-center justify-center shrink-0 text-[var(--muted)]"><Lock size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0" /></span>
            </div>
          ))}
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-[var(--card-gap,12px)]">
          {catalog.crossApp.map((mod) => {
            const active = orgCapabilities.isModuleEnabled(mod.id, false);
            return (
              <div
                key={mod.id}
                data-sq="card"
                className="p-[var(--s3,12px)] bg-[var(--card)] flex items-center justify-between gap-3 min-h-[60px]"
              >
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="t-small font-semibold text-[var(--ink)]">
                      {mod.label[langKey] || mod.label.en}
                    </span>
                    <span className="t-cap text-[var(--muted)]">
                      · {active ? L('Active', 'Actif', 'مفعّل') : L('Hidden', 'Masqué', 'مخفي')}
                    </span>
                  </div>
                  <p className="t-cap text-[var(--muted)] line-clamp-2">
                    {mod.description[langKey] || mod.description.en}
                  </p>
                </div>
                <LiveSwitch
                  checked={active}
                  disabled={!canEdit}
                  aria-label={mod.label[langKey] || mod.label.en}
                  onCheckedChange={(val) => toggleWorkspaceModule(mod.id, val)}
                />
              </div>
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
            className="p-[var(--s4,16px)] bg-[var(--card)] t-small text-[var(--muted)]"
          >
            {L(
              'Document-centric category: A4 official printing is active and barcode/NFC/CR80 hardware peripherals are automatically suppressed.',
              'Secteur documentaire A4 : l’impression A4 standard est active et les lecteurs codes-barres / NFC / CR80 sont masqués.',
              'نشاط يعتمد على مستندات A4: الطباعة الرسمية A4 مفعّلة وأجهزة المسح والبطاقات مخفية تلقائياً.'
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-[var(--card-gap,12px)]">
            {catalog.channels.map((ch) => {
              const modId = CHANNEL_TO_MODULE_ID[ch.channelKey];
              const active = orgCapabilities.channels[ch.channelKey];
              return (
                <div
                  key={ch.id}
                  data-sq="card"
                  className="p-[var(--s3,12px)] bg-[var(--card)] flex items-center justify-between gap-3 min-h-[60px]"
                >
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="t-small font-semibold text-[var(--ink)]">
                        {ch.label[langKey] || ch.label.en}
                      </span>
                      <span className="t-cap text-[var(--muted)]">
                        ·{' '}
                        {ch.mode === 'SHOW'
                          ? L('Standard', 'Standard', 'افتراضي')
                          : L('Optional', 'Optionnel', 'اختياري')}
                      </span>
                    </div>
                    <p className="t-cap text-[var(--muted)] line-clamp-2">
                      {ch.description[langKey] || ch.description.en}
                    </p>
                  </div>
                  <LiveSwitch
                    checked={active}
                    disabled={!canEdit}
                    aria-label={ch.label[langKey] || ch.label.en}
                    onCheckedChange={(val) => toggleWorkspaceModule(modId, val, ch.channelKey)}
                  />
                </div>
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-[var(--card-gap,12px)]">
            {catalog.verticalPacks.map((pack) => {
              const active = orgCapabilities.isModuleEnabled(pack.id, false);
              return (
                <div
                  key={pack.id}
                  data-sq="card"
                  className="p-[var(--s3,12px)] bg-[var(--card)] flex items-center justify-between gap-3 min-h-[60px]"
                >
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="t-small font-semibold text-[var(--ink)]">
                        {pack.label[langKey] || pack.label.en}
                      </span>
                      <span className="t-cap text-[var(--muted)]">
                        · {active ? L('Enabled', 'Activé', 'مفعّل') : L('Disabled', 'Désactivé', 'معطّل')}
                      </span>
                    </div>
                    <p className="t-cap text-[var(--muted)] line-clamp-2">
                      {pack.description[langKey] || pack.description.en}
                    </p>
                  </div>
                  <LiveSwitch
                    checked={active}
                    disabled={!canEdit}
                    aria-label={pack.label[langKey] || pack.label.en}
                    onCheckedChange={(val) => toggleWorkspaceModule(pack.id, val)}
                  />
                </div>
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

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[var(--row-gap,8px)]">
              {overrideConfigurableList.map((item) => {
                const hasOverride = Object.prototype.hasOwnProperty.call(currentRoleOverrides, item.id);
                const effectiveForRole = hasOverride
                  ? Boolean(currentRoleOverrides[item.id])
                  : item.orgActive;
                return (
                  <div
                    key={`${activeOverrideRole}-${item.id}`}
                    data-sq="card"
                    className="px-3 py-2.5 bg-[var(--card)] flex items-center justify-between gap-2 min-h-[48px]"
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="t-small font-medium text-[var(--ink)] truncate">
                        {item.label}
                      </span>
                      <span className="t-cap text-[var(--muted)] truncate">
                        {hasOverride
                          ? L('Custom override', 'Surcharge active', 'تخصيص مفعّل')
                          : item.orgActive
                          ? L('Inherited: Active', 'Hérité : Actif', 'موروث: مفعّل')
                          : L('Inherited: Hidden', 'Hérité : Masqué', 'موروث: مخفي')}
                      </span>
                    </div>
                    <LiveSwitch
                      checked={effectiveForRole}
                      disabled={!canEdit}
                      aria-label={`${item.label} (${activeOverrideRole})`}
                      onCheckedChange={(val) => toggleRoleOverride(item.id, val)}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </SettingsAccordionRow>
      )}
    </div>
  );
};
