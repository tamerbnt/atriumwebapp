import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Layers,
  Lock,
  MapPin,
  Palette,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import type {
  BusinessCategory,
  BusinessSiteRecord,
  SiteBackgroundTreatment,
  SiteHeroIllustrationConfig,
  SiteLocationRecord,
  SiteModuleBackgroundStyle,
  SiteModuleConfig,
  SiteModuleDensity,
  SiteTeamMemberRecord,
  StaffMember,
  WebsiteLanguage,
} from '../../../types';
import { getCategoryBlueprint, resolveOrderedModules } from '../../../website/resources/categoryBlueprints';
import { sanitizeSvgMarkup } from '../../../website/illustrations/generator';
import { getWebsiteStrings } from '../../../website/resources/i18n';
import {
  getContrastRatio,
  GLOBAL_BACKGROUND_PRESETS,
  resolveModuleSurface,
} from '../../../website/resources/themePresets';
import type { MotifId } from '../../../website/resources/svgRecipes';
import { StudioLocationPicker } from '../../../website/maps';
import { processImageForSiteUpload } from '../../../utils/imageProcessor';
import { storageService } from '../../../lib/supabase/services/storageService';
import { extractLocationsFromSite, extractTeamFromSite } from '../../../website/sections/types';
import { CustomSectionsCrudPanel } from './CustomSectionsCrudPanel';

interface ModularDesignControlsProps {
  site: BusinessSiteRecord;
  businessName: string;
  accountId?: string | null;
  branchId?: string | null;
  category: BusinessCategory;
  language: string;
  erpStaff: StaffMember[];
  onPatchDraft: (patch: {
    draftContent?: Partial<BusinessSiteRecord['draftContent']>;
    settings?: Partial<BusinessSiteRecord['settings']>;
  }) => void;
  onNotifyToast: (opts: { type: 'success' | 'error'; title: string; message?: string }) => void;
}

const BG_LIST = Object.values(GLOBAL_BACKGROUND_PRESETS);

const MODULE_BG_OPTIONS: Array<{ value: SiteModuleBackgroundStyle; labelKey: keyof ReturnType<typeof getWebsiteStrings> }> = [
  { value: 'inherit', labelKey: 'studioModuleBgInherit' },
  { value: 'surface_light', labelKey: 'studioModuleBgLight' },
  { value: 'surface_alt', labelKey: 'studioModuleBgAlt' },
  { value: 'surface_dark', labelKey: 'studioModuleBgDark' },
  { value: 'accent_tint', labelKey: 'studioModuleBgTint' },
  { value: 'hairline_card', labelKey: 'studioModuleBgHairline' },
];

const MOTIF_IDS: MotifId[] = ['m0', 'm1', 'm2', 'm3', 'm4', 'm5'];

export const ModularDesignControls: React.FC<ModularDesignControlsProps> = ({
  site,
  businessName,
  accountId,
  branchId,
  category,
  language,
  erpStaff,
  onPatchDraft,
  onNotifyToast,
}) => {
  const uiLang: WebsiteLanguage =
    language === 'ar' ? 'ar' : language === 'en' ? 'en' : 'fr';
  const s = getWebsiteStrings(uiLang);
  const blueprint = useMemo(() => getCategoryBlueprint(category), [category]);

  const [expandedModId, setExpandedModId] = useState<string | null>(null);
  const [svgError, setSvgError] = useState<string>('');
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamRole, setNewTeamRole] = useState('');
  const heroPhotoInputRef = useRef<HTMLInputElement | null>(null);

  const orderedModules = useMemo(
    () =>
      resolveOrderedModules(category, site.draftContent.modules, {
        showHoursSection: site.draftContent.showHoursSection,
        showShowcaseSection: site.draftContent.showShowcaseSection,
      }),
    [
      category,
      site.draftContent.modules,
      site.draftContent.showHoursSection,
      site.draftContent.showShowcaseSection,
    ]
  );

  const currentBgId: SiteBackgroundTreatment =
    site.draftContent.backgroundTreatment || blueprint.defaultBackground;

  const updateModules = (next: SiteModuleConfig[]) => {
    const normalized = next.map((m, idx) => ({ ...m, order: idx }));
    onPatchDraft({
      draftContent: {
        modules: normalized,
        showHoursSection:
          normalized.find((m) => m.kind === 'visit')?.enabled ??
          site.draftContent.showHoursSection,
        showShowcaseSection:
          normalized.find((m) => m.kind === 'gallery')?.enabled ??
          site.draftContent.showShowcaseSection,
      },
    });
  };

  const toggleModuleEnabled = (id: string) => {
    const next = orderedModules.map((m) =>
      m.id === id && !m.locked ? { ...m, enabled: !m.enabled } : m
    );
    updateModules(next);
  };

  const moveMiddleModule = (id: string, delta: -1 | 1) => {
    const middle = orderedModules.filter((m) => !m.locked);
    const idx = middle.findIndex((m) => m.id === id);
    if (idx < 0) return;
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= middle.length) return;
    const swapped = [...middle];
    const [picked] = swapped.splice(idx, 1);
    swapped.splice(targetIdx, 0, picked);

    const header = orderedModules.find((m) => m.id === 'header')!;
    const hero = orderedModules.find((m) => m.id === 'hero')!;
    const finalCta = orderedModules.find((m) => m.id === 'final_cta')!;
    const footer = orderedModules.find((m) => m.id === 'footer')!;
    updateModules([header, hero, ...swapped, finalCta, footer]);
  };

  const patchModule = (id: string, patch: Partial<SiteModuleConfig>) => {
    const next = orderedModules.map((m) => (m.id === id ? { ...m, ...patch } : m));
    updateModules(next);
  };

  // Hero Visual & Illustration Config
  const heroMode = site.draftContent.heroVisualMode || 'generated_svg';
  const heroCfg: SiteHeroIllustrationConfig = site.draftContent.heroIllustrationConfig || {
    motif: blueprint.defaultMotif,
    seed: 1,
    hueShift: 0,
  };

  const patchHeroConfig = (patch: Partial<SiteHeroIllustrationConfig>) => {
    onPatchDraft({
      draftContent: {
        heroIllustrationConfig: {
          ...heroCfg,
          ...patch,
        },
      },
    });
  };

  const handleHeroPhotoUpload = async (file: File) => {
    const processed = await processImageForSiteUpload(file, {
      minWidth: 800,
      minHeight: 800,
      maxWidth: 1920,
      maxHeight: 1600,
    });
    if (!processed.ok) {
      onNotifyToast({ type: 'error', title: s.studioHeroUploadPhoto, message: processed.error });
      return;
    }

    const oldPath = site.draftContent.heroPhotoPath;
    const uploaded = await storageService.uploadScopedFile({
      bucket: 'site-assets',
      file: processed.result.file,
      accountId,
      businessId: site.businessId,
      branchId,
      prefix: 'hero',
    });

    if (!uploaded.success) {
      onNotifyToast({
        type: 'error',
        title: s.studioHeroUploadPhoto,
        message: uploaded.error,
      });
      return;
    }

    const finalUrl =
      uploaded.publicUrl || uploaded.localPreviewUrl || processed.result.dataUrl;
    onPatchDraft({
      draftContent: {
        heroVisualMode: 'custom_photo',
        coverUrl: finalUrl,
        heroPhotoPath: uploaded.storagePath,
      },
    });

    if (oldPath && oldPath !== uploaded.storagePath) {
      void storageService.deleteScopedFiles('site-assets', [oldPath]);
    }

    onNotifyToast({
      type: 'success',
      title: s.studioHeroArtModePhoto,
      message: `${processed.result.width}×${processed.result.height}`,
    });
  };

  // Locations synchronized with Settings address
  const locations: SiteLocationRecord[] = useMemo(() => {
    const locs = extractLocationsFromSite(site);
    if (locs.length > 0) return locs;
    return [
      {
        id: 'primary-location',
        labelFr: businessName,
        addressFr: site.settings.addressFr || '',
        lat: 36.7538,
        lng: 3.0588,
        isPrimary: true,
      },
    ];
  }, [site, businessName]);

  const handleLocationsChange = (nextLocs: SiteLocationRecord[]) => {
    const primary = nextLocs[0];
    onPatchDraft({
      draftContent: { locations: nextLocs },
      settings: primary
        ? {
            addressFr: primary.addressFr || primary.address || site.settings.addressFr,
            phone: primary.phone || site.settings.phone,
          }
        : undefined,
    });
  };

  // Team & Portraits synchronized between ERP staff and website
  const mergedTeamMembers: SiteTeamMemberRecord[] = useMemo(() => {
    const saved = extractTeamFromSite(site);
    const byKey = new Map<string, SiteTeamMemberRecord>();
    for (const m of saved) {
      byKey.set(m.staffId || m.id, m);
    }
    const result: SiteTeamMemberRecord[] = [];
    for (const st of erpStaff) {
      const existing = byKey.get(st.id);
      if (existing) {
        result.push(existing);
        byKey.delete(st.id);
      } else {
        result.push({
          id: st.id,
          staffId: st.id,
          name: st.fullName,
          roleFr: st.role,
          roleAr: st.role,
          roleEn: st.role,
          isVisible: true,
        });
      }
    }
    for (const leftover of byKey.values()) {
      result.push(leftover);
    }
    return result;
  }, [site, erpStaff]);

  const updateTeamMembers = (nextTeam: SiteTeamMemberRecord[]) => {
    onPatchDraft({
      draftContent: {
        teamMembers: nextTeam,
        practitionerList: nextTeam
          .filter((t) => t.isVisible !== false)
          .map((t) => ({
            staffId: t.staffId || t.id,
            name: t.name,
            specialtyFr: t.roleFr,
            specialtyAr: t.roleAr || t.roleFr,
            avatarUrl: t.avatarUrl,
          })),
      },
    });
  };

  const handleStaffAvatarUpload = async (memberId: string, file: File) => {
    const processed = await processImageForSiteUpload(file, {
      maxWidth: 640,
      maxHeight: 640,
    });
    if (!processed.ok) {
      onNotifyToast({ type: 'error', title: s.studioUploadAvatar, message: processed.error });
      return;
    }
    const existingMember = mergedTeamMembers.find((m) => m.id === memberId);
    const oldAvatarPath = existingMember?.avatarPath;
    const uploaded = await storageService.uploadScopedFile({
      bucket: 'site-assets',
      file: processed.result.file,
      accountId,
      businessId: site.businessId,
      branchId,
      prefix: `staff-avatar_${memberId}`,
    });
    if (!uploaded.success) {
      onNotifyToast({ type: 'error', title: s.studioUploadAvatar, message: uploaded.error });
      return;
    }
    const avatarUrl =
      uploaded.publicUrl || uploaded.localPreviewUrl || processed.result.dataUrl;
    updateTeamMembers(
      mergedTeamMembers.map((m) =>
        m.id === memberId
          ? { ...m, avatarUrl, avatarPath: uploaded.storagePath, isVisible: true }
          : m
      )
    );
    if (oldAvatarPath && oldAvatarPath !== uploaded.storagePath) {
      void storageService.deleteScopedFiles('site-assets', [oldAvatarPath]);
    }
  };

  const moveTeamMember = (memberId: string, delta: -1 | 1) => {
    const idx = mergedTeamMembers.findIndex((m) => m.id === memberId);
    const target = idx + delta;
    if (idx < 0 || target < 0 || target >= mergedTeamMembers.length) return;
    const next = [...mergedTeamMembers];
    const [picked] = next.splice(idx, 1);
    next.splice(target, 0, picked);
    updateTeamMembers(next);
  };

  return (
    <div className="space-y-4">
      {/* 1. Global Background Treatment & Footer Attribution */}
      <div
        data-sq="card"
        data-sq-border="solid"
        className="p-4 bg-[var(--card)] space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Palette size={15} className="text-[var(--brand-text)]" />
            <h3 className="t-small font-semibold text-[var(--ink)]">
              {s.studioBackgroundTitle}
            </h3>
          </div>
          <label className="inline-flex items-center gap-2 text-xs cursor-pointer select-none">
            <input
              type="checkbox"
              checked={site.draftContent.showByAtriumBadge !== false}
              onChange={(e) =>
                onPatchDraft({
                  draftContent: { showByAtriumBadge: e.target.checked },
                })
              }
            />
            <span>{s.studioShowByAtrium}</span>
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {BG_LIST.map((preset) => {
            const active = currentBgId === preset.id;
            const contrast = getContrastRatio(preset.inkPrimary, preset.surfaceBg);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onPatchDraft({
                    draftContent: { backgroundTreatment: preset.id },
                  })
                }
                className={`p-2.5 rounded-xl border text-start transition-all ${
                  active
                    ? 'ring-2 ring-[var(--pri,#E8643F)] border-[var(--pri,#E8643F)]'
                    : 'border-black/10 hover:border-black/25'
                }`}
                style={{
                  backgroundColor: preset.surfaceBg,
                  color: preset.inkPrimary,
                }}
              >
                <div className="flex items-center justify-between gap-1 text-xs font-semibold">
                  <span className="truncate">{s[preset.labelKey as keyof typeof s] as string}</span>
                  {active && <CheckCircle2 size={13} />}
                </div>
                <div className="text-[10px] opacity-75 mt-1 font-mono tabular-nums">
                  AA {contrast.toFixed(1)}:1
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Modular Page Builder (Enable/Disable, Reorder, Inline Props & Per-Module Background) */}
      <div
        data-sq="card"
        data-sq-border="solid"
        className="p-4 bg-[var(--card)] space-y-3"
      >
        <div className="flex items-center gap-2">
          <Layers size={15} className="text-[var(--brand-text)]" />
          <div>
            <h3 className="t-small font-semibold text-[var(--ink)]">
              {s.studioModulesTitle}
            </h3>
            <p className="t-cap text-[var(--muted)]">{s.studioModulesHint}</p>
          </div>
        </div>

        <div className="space-y-2">
          {orderedModules.map((mod, idx) => {
            const isExpanded = expandedModId === mod.id;
            const middleModules = orderedModules.filter((m) => !m.locked);
            const middleIdx = middleModules.findIndex((m) => m.id === mod.id);
            const resolvedSurf = resolveModuleSurface(
              currentBgId,
              mod.backgroundStyle,
              site.draftContent.accentHex
            );
            const fgRatio = getContrastRatio(resolvedSurf.fg, resolvedSurf.bg);
            const accentWasAdjusted =
              resolvedSurf.accent.toLowerCase() !==
              (site.draftContent.accentHex || '').toLowerCase();

            return (
              <div
                key={mod.id}
                className="rounded-xl border border-black/10 bg-[var(--chip,#F8F6F3)]/60 overflow-hidden"
              >
                <div className="px-3 py-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {mod.locked ? (
                      <Lock size={14} className="opacity-50 shrink-0" aria-label={s.studioLockedAnchor} />
                    ) : (
                      <input
                        type="checkbox"
                        checked={mod.enabled}
                        onChange={() => toggleModuleEnabled(mod.id)}
                        className="w-4 h-4 accent-[var(--pri,#E8643F)] shrink-0 cursor-pointer"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate flex items-center gap-1.5">
                        <span>
                          {mod.headingFr || mod.eyebrowFr || mod.kind.toUpperCase()}
                        </span>
                        <span className="text-[10px] font-mono opacity-55">
                          #{idx + 1} · {mod.kind}
                        </span>
                      </div>
                      <div className="text-[10px] opacity-65 flex items-center gap-2">
                        <span>{mod.backgroundStyle || 'inherit'}</span>
                        <span>· AA {fgRatio.toFixed(1)}:1</span>
                        {accentWasAdjusted && (
                          <span className="text-amber-700 font-medium">
                            ({s.studioContrastAdjusted})
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!mod.locked && (
                      <>
                        <button
                          type="button"
                          disabled={middleIdx <= 0}
                          aria-label={s.studioMoveUp}
                          onClick={() => moveMiddleModule(mod.id, -1)}
                          className="w-7 h-7 rounded-lg border border-black/10 bg-white text-[#14110F] flex items-center justify-center disabled:opacity-30 hover:bg-black/5"
                        >
                          <ArrowUp size={13} />
                        </button>
                        <button
                          type="button"
                          disabled={middleIdx < 0 || middleIdx >= middleModules.length - 1}
                          aria-label={s.studioMoveDown}
                          onClick={() => moveMiddleModule(mod.id, 1)}
                          className="w-7 h-7 rounded-lg border border-black/10 bg-white text-[#14110F] flex items-center justify-center disabled:opacity-30 hover:bg-black/5"
                        >
                          <ArrowDown size={13} />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedModId(isExpanded ? null : mod.id)
                      }
                      className="w-7 h-7 rounded-lg border border-black/10 bg-white text-[#14110F] flex items-center justify-center hover:bg-black/5"
                      aria-expanded={isExpanded}
                    >
                      {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-3 pb-3 pt-2 border-t border-black/10 space-y-2.5 bg-white/90 text-[#14110F] text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] font-medium opacity-75">
                          {s.studioBackgroundTitle}
                        </span>
                        <select
                          value={mod.backgroundStyle || 'inherit'}
                          onChange={(e) =>
                            patchModule(mod.id, {
                              backgroundStyle: e.target.value as SiteModuleBackgroundStyle,
                            })
                          }
                          className="h-8 px-2 rounded-lg border border-black/15 bg-white text-[#14110F]"
                        >
                          {MODULE_BG_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {s[opt.labelKey] as string}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] font-medium opacity-75">
                          Density
                        </span>
                        <select
                          value={mod.density || 'comfortable'}
                          onChange={(e) =>
                            patchModule(mod.id, {
                              density: e.target.value as SiteModuleDensity,
                            })
                          }
                          className="h-8 px-2 rounded-lg border border-black/15 bg-white text-[#14110F]"
                        >
                          <option value="comfortable">Comfortable (56px)</option>
                          <option value="compact">Compact (36px)</option>
                        </select>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={mod.headingFr || ''}
                        onChange={(e) =>
                          patchModule(mod.id, { headingFr: e.target.value })
                        }
                        placeholder="Heading FR"
                        className="h-8 px-2.5 rounded-lg border border-black/15 bg-white text-[#14110F]"
                      />
                      <input
                        type="text"
                        dir="rtl"
                        value={mod.headingAr || ''}
                        onChange={(e) =>
                          patchModule(mod.id, { headingAr: e.target.value })
                        }
                        placeholder="العنوان AR"
                        className="h-8 px-2.5 rounded-lg border border-black/15 bg-white text-[#14110F]"
                      />
                      <input
                        type="text"
                        value={mod.headingEn || ''}
                        onChange={(e) =>
                          patchModule(mod.id, { headingEn: e.target.value })
                        }
                        placeholder="Heading EN"
                        className="h-8 px-2.5 rounded-lg border border-black/15 bg-white text-[#14110F]"
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Hero Artwork / Photo Override (SVG Preview Mode -> User Customizable Anytime) */}
      <div
        data-sq="card"
        data-sq-border="solid"
        className="p-4 bg-[var(--card)] space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ImageIcon size={15} className="text-[var(--brand-text)]" />
            <h3 className="t-small font-semibold text-[var(--ink)]">
              Hero Artwork & Media
            </h3>
          </div>
          <button
            type="button"
            onClick={() => {
              onPatchDraft({
                draftContent: {
                  heroVisualMode: 'generated_svg',
                  heroIllustrationConfig: {
                    motif: blueprint.defaultMotif,
                    seed: 1,
                    hueShift: 0,
                  },
                },
              });
              setSvgError('');
            }}
            className="text-xs font-medium text-[var(--brand-text)] hover:underline inline-flex items-center gap-1"
          >
            <RefreshCw size={12} />
            <span>{s.studioHeroResetArt}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {(
            [
              { id: 'generated_svg', label: s.studioHeroArtModeSvg },
              { id: 'custom_photo', label: s.studioHeroArtModePhoto },
              { id: 'custom_svg', label: s.studioHeroArtModeCustomSvg },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() =>
                onPatchDraft({ draftContent: { heroVisualMode: mode.id } })
              }
              className={`px-3 py-2 rounded-xl border text-xs font-semibold text-start ${
                heroMode === mode.id
                  ? 'border-[var(--pri,#E8643F)] bg-[var(--pri,#E8643F)]/10'
                  : 'border-black/10 opacity-75'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        {heroMode === 'generated_svg' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
            <label className="flex flex-col gap-1">
              <span className="font-medium opacity-75">{s.studioHeroMotifLabel}</span>
              <select
                value={heroCfg.motif}
                onChange={(e) =>
                  patchHeroConfig({ motif: e.target.value as MotifId })
                }
                className="h-9 px-2.5 rounded-lg border border-black/15 bg-white text-[#14110F]"
              >
                {MOTIF_IDS.map((m) => (
                  <option key={m} value={m}>
                    Symbol {m.toUpperCase()}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-medium opacity-75">
                {s.studioHeroSeedLabel} ({heroCfg.seed})
              </span>
              <input
                type="range"
                min={1}
                max={99}
                value={heroCfg.seed}
                onChange={(e) => patchHeroConfig({ seed: Number(e.target.value) })}
                className="mt-2 accent-[var(--pri,#E8643F)]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-medium opacity-75">
                Hue ({heroCfg.hueShift >= 0 ? `+${heroCfg.hueShift}` : heroCfg.hueShift}°)
              </span>
              <input
                type="range"
                min={-35}
                max={35}
                value={heroCfg.hueShift}
                onChange={(e) =>
                  patchHeroConfig({ hueShift: Number(e.target.value) })
                }
                className="mt-2 accent-[var(--pri,#E8643F)]"
              />
            </label>
          </div>
        )}

        {heroMode === 'custom_photo' && (
          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={heroPhotoInputRef}
                type="file"
                accept="image/*,.heic,.heif,.avif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleHeroPhotoUpload(file);
                }}
              />
              <button
                type="button"
                onClick={() => heroPhotoInputRef.current?.click()}
                className="px-3 py-2 rounded-xl border border-black/15 bg-white text-[#14110F] text-xs font-semibold inline-flex items-center gap-2 hover:bg-black/5"
              >
                <Upload size={13} />
                <span>{s.studioHeroUploadPhoto}</span>
              </button>
              {site.draftContent.coverUrl && (
                <button
                  type="button"
                  onClick={() => {
                    const oldPath = site.draftContent.heroPhotoPath;
                    onPatchDraft({
                      draftContent: {
                        heroVisualMode: 'generated_svg',
                        coverUrl: undefined,
                        heroPhotoPath: undefined,
                        heroFocalPoint: undefined,
                      },
                    });
                    if (oldPath) {
                      void storageService.deleteScopedFiles('site-assets', [oldPath]);
                    }
                  }}
                  className="text-xs text-red-600 hover:underline inline-flex items-center gap-1"
                >
                  <Trash2 size={12} />
                  <span>{s.studioRemoveAvatar}</span>
                </button>
              )}
            </div>

            {site.draftContent.coverUrl && (
              <div className="p-3 rounded-xl border border-black/10 bg-black/[0.02] grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <button
                  type="button"
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const x = Math.round(
                      Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100))
                    );
                    const y = Math.round(
                      Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100))
                    );
                    onPatchDraft({ draftContent: { heroFocalPoint: { x, y } } });
                  }}
                  aria-label={s.heroFocalPointLabel}
                  className="relative h-28 w-full rounded-lg overflow-hidden border border-black/15 cursor-crosshair bg-[#0E0B0A]"
                >
                  <img
                    src={site.draftContent.coverUrl}
                    alt={s.heroFocalPointLabel}
                    className="w-full h-full object-cover"
                    style={{
                      objectPosition: `${site.draftContent.heroFocalPoint?.x ?? 50}% ${site.draftContent.heroFocalPoint?.y ?? 50}%`,
                    }}
                  />
                  <span
                    className="w-3.5 h-3.5 rounded-full border-2 border-white bg-[var(--pri,#E8643F)] shadow -translate-x-1/2 -translate-y-1/2 pointer-events-none absolute"
                    style={{
                      left: `${site.draftContent.heroFocalPoint?.x ?? 50}%`,
                      top: `${site.draftContent.heroFocalPoint?.y ?? 50}%`,
                    }}
                  />
                </button>
                <div className="space-y-2 text-[11px]">
                  <div className="font-semibold">
                    {s.heroFocalPointLabel} (
                    {site.draftContent.heroFocalPoint?.x ?? 50}% /{' '}
                    {site.draftContent.heroFocalPoint?.y ?? 50}%)
                  </div>
                  <label className="flex flex-col gap-0.5">
                    <span className="opacity-70">X ({site.draftContent.heroFocalPoint?.x ?? 50}%)</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={site.draftContent.heroFocalPoint?.x ?? 50}
                      onChange={(e) =>
                        onPatchDraft({
                          draftContent: {
                            heroFocalPoint: {
                              x: Number(e.target.value),
                              y: site.draftContent.heroFocalPoint?.y ?? 50,
                            },
                          },
                        })
                      }
                      className="accent-[var(--pri,#E8643F)]"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="opacity-70">Y ({site.draftContent.heroFocalPoint?.y ?? 50}%)</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={site.draftContent.heroFocalPoint?.y ?? 50}
                      onChange={(e) =>
                        onPatchDraft({
                          draftContent: {
                            heroFocalPoint: {
                              x: site.draftContent.heroFocalPoint?.x ?? 50,
                              y: Number(e.target.value),
                            },
                          },
                        })
                      }
                      className="accent-[var(--pri,#E8643F)]"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        )}

        {heroMode === 'custom_svg' && (
          <div className="space-y-2 pt-1">
            <textarea
              rows={3}
              value={heroCfg.customSvgMarkup || ''}
              onChange={(e) => {
                const raw = e.target.value;
                if (!raw.trim()) {
                  setSvgError('');
                  patchHeroConfig({ customSvgMarkup: '' });
                  return;
                }
                const result = sanitizeSvgMarkup(raw);
                if (!result.ok) {
                  const errMsg = 'error' in result ? result.error : 'Unsafe SVG markup.';
                  setSvgError(errMsg);
                } else {
                  setSvgError('');
                  patchHeroConfig({ customSvgMarkup: result.svg });
                }
              }}
              placeholder='<svg viewBox="0 0 560 440">...</svg>'
              className="w-full p-2.5 rounded-xl border border-black/15 bg-white font-mono text-xs text-[#14110F]"
            />
            {svgError && <p className="text-xs text-red-600">{svgError}</p>}
          </div>
        )}
      </div>

      {/* 4. Google Maps Platform Locations & Pin Picker */}
      <div
        data-sq="card"
        data-sq-border="solid"
        className="p-4 bg-[var(--card)] space-y-3"
      >
        <div className="flex items-center gap-2">
          <MapPin size={15} className="text-[var(--brand-text)]" />
          <h3 className="t-small font-semibold text-[var(--ink)]">
            {s.studioLocationSearch}
          </h3>
        </div>
        <StudioLocationPicker
          locations={locations}
          onChange={handleLocationsChange}
          lang={uiLang}
          category={category}
        />
      </div>

      {/* 5. Synchronized ERP & Custom Team Members */}
      <div
        data-sq="card"
        data-sq-border="solid"
        className="p-4 bg-[var(--card)] space-y-3"
      >
        <div className="flex items-center gap-2">
          <Users size={15} className="text-[var(--brand-text)]" />
          <h3 className="t-small font-semibold text-[var(--ink)]">
            {s.studioStaffAvatarsTitle}
          </h3>
        </div>

        {mergedTeamMembers.length > 0 && (
          <div className="space-y-2">
            {mergedTeamMembers.map((member, mIdx) => (
              <div
                key={member.id}
                className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl border border-black/10 bg-white/90 text-[#14110F] text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <input
                    type="checkbox"
                    checked={member.isVisible !== false}
                    onChange={(e) =>
                      updateTeamMembers(
                        mergedTeamMembers.map((m) =>
                          m.id === member.id ? { ...m, isVisible: e.target.checked } : m
                        )
                      )
                    }
                    className="w-4 h-4 accent-[var(--pri,#E8643F)] shrink-0"
                  />
                  {member.avatarUrl ? (
                    <img
                      src={member.avatarUrl}
                      alt={member.name}
                      className="w-8 h-8 rounded-full object-cover shrink-0 border border-black/10"
                    />
                  ) : (
                    <span className="w-8 h-8 rounded-full bg-black/10 flex items-center justify-center font-bold text-[11px] shrink-0">
                      {member.name.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{member.name}</div>
                    <div className="text-[11px] opacity-70 truncate">{member.roleFr}</div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={mIdx === 0}
                    aria-label={s.studioMoveUp}
                    onClick={() => moveTeamMember(member.id, -1)}
                    className="w-7 h-7 rounded-lg border border-black/10 bg-white text-[#14110F] flex items-center justify-center disabled:opacity-30"
                  >
                    <ArrowUp size={12} />
                  </button>
                  <button
                    type="button"
                    disabled={mIdx >= mergedTeamMembers.length - 1}
                    aria-label={s.studioMoveDown}
                    onClick={() => moveTeamMember(member.id, 1)}
                    className="w-7 h-7 rounded-lg border border-black/10 bg-white text-[#14110F] flex items-center justify-center disabled:opacity-30"
                  >
                    <ArrowDown size={12} />
                  </button>
                  <label className="px-2.5 py-1 rounded-lg border border-black/15 bg-white text-[#14110F] hover:bg-black/5 cursor-pointer font-medium inline-flex items-center gap-1">
                    <Upload size={11} />
                    <span>{s.studioUploadAvatar}</span>
                    <input
                      type="file"
                      accept="image/*,.heic,.heif,.avif"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleStaffAvatarUpload(member.id, file);
                      }}
                    />
                  </label>
                  {member.avatarUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        const oldAvatarPath = member.avatarPath;
                        updateTeamMembers(
                          mergedTeamMembers.map((m) =>
                            m.id === member.id
                              ? { ...m, avatarUrl: undefined, avatarPath: undefined }
                              : m
                          )
                        );
                        if (oldAvatarPath) {
                          void storageService.deleteScopedFiles('site-assets', [oldAvatarPath]);
                        }
                      }}
                      className="text-red-600 hover:underline"
                    >
                      {s.studioRemoveAvatar}
                    </button>
                  )}
                  {!member.staffId && (
                    <button
                      type="button"
                      aria-label={s.studioRemoveAvatar}
                      onClick={() => {
                        if (member.avatarPath) {
                          void storageService.deleteScopedFiles('site-assets', [member.avatarPath]);
                        }
                        updateTeamMembers(
                          mergedTeamMembers.filter((m) => m.id !== member.id)
                        );
                      }}
                      className="w-7 h-7 rounded-lg border border-red-200 bg-red-50 text-red-600 flex items-center justify-center"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="p-2.5 rounded-xl border border-black/10 bg-black/[0.02] flex flex-wrap gap-2 text-xs">
          <input
            type="text"
            value={newTeamName}
            onChange={(e) => setNewTeamName(e.target.value)}
            placeholder={s.fullNameLabel}
            className="flex-1 min-w-[130px] h-8 px-2.5 rounded-lg border border-black/15 bg-white text-[#14110F]"
          />
          <input
            type="text"
            value={newTeamRole}
            onChange={(e) => setNewTeamRole(e.target.value)}
            placeholder="Role / Specialty"
            className="flex-1 min-w-[130px] h-8 px-2.5 rounded-lg border border-black/15 bg-white text-[#14110F]"
          />
          <button
            type="button"
            onClick={() => {
              if (!newTeamName.trim()) return;
              const entry: SiteTeamMemberRecord = {
                id: `custom-tm-${Date.now()}`,
                name: newTeamName.trim(),
                roleFr: newTeamRole.trim() || 'Team',
                roleAr: newTeamRole.trim() || 'فريق',
                roleEn: newTeamRole.trim() || 'Team',
                isVisible: true,
              };
              updateTeamMembers([...mergedTeamMembers, entry]);
              setNewTeamName('');
              setNewTeamRole('');
            }}
            className="px-3 h-8 rounded-lg bg-[#14110F] text-white font-semibold inline-flex items-center gap-1"
          >
            <Plus size={12} />
            <span>Add</span>
          </button>
        </div>
      </div>

      {/* 6. Custom Section Collections CRUD */}
      <CustomSectionsCrudPanel
        customSections={(site.draftContent.customSectionsData || {}) as Record<string, unknown>}
        category={category}
        lang={uiLang}
        onUpdateCustomSections={(nextCustom) =>
          onPatchDraft({
            draftContent: {
              customSectionsData: nextCustom,
            },
          })
        }
      />
    </div>
  );
};
