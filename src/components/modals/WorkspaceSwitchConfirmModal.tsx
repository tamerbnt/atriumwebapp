import React, { useId, useMemo } from 'react';
import { ArrowRight, ArrowLeft, ArrowUpRight, Building2, GitBranch, Layers, X } from 'lucide-react';
import type { AppMotionTier, Branch, Business, BusinessCategory, SupportedLanguage } from '../../types/index';
import { KineticModalShell } from '../ui/kinetic/KineticModalShell';
import { V7ModalHaloArtwork } from '../common/V7MembershipArtwork';
import { resolveEmblemSpec } from '../../guide/emblems/v7NativeEmblems';
import { normalizeBusinessCategory } from '../../utils/staffRules';
import { AtriumButton } from '../ui/AtriumButton';

export interface WorkspaceSwitchConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  language: SupportedLanguage;
  motionTier?: AppMotionTier;
  fromBusiness?: Business | null;
  fromBranch?: Branch | null;
  targetBusiness?: Business | null;
  targetBranch?: Branch | null;
  targetScreen?: string;
  contextTitle?: string;
  targetCurrency?: string;
  source?: 'workspace' | 'global';
}

function mtxt(lang: SupportedLanguage, en: string, fr: string, ar: string): string {
  return lang === 'ar' ? ar : lang === 'fr' ? fr : en;
}

function formatScreenLabel(screen: string | undefined, lang: SupportedLanguage): string {
  switch (screen) {
    case 'finance':
      return mtxt(lang, 'Finance & Treasury', 'Finances & Trésorerie', 'المالية والخزينة');
    case 'pos':
      return mtxt(lang, 'POS & Sales', 'Caisse & Ventes', 'نقطة البيع');
    case 'members':
      return mtxt(lang, 'Customers & Members', 'Clients & Adhérents', 'العملاء والأعضاء');
    case 'staff':
      return mtxt(lang, 'Team & Payroll', 'Équipe & Paie', 'الفريق والرواتب');
    case 'tasks':
      return mtxt(lang, 'Tasks Workspace', 'Espace Tâches', 'مساحة المهام');
    case 'website':
      return mtxt(lang, 'Storefront & Website', 'Vitrine & Site web', 'الموقع الإلكتروني');
    case 'registrations':
      return mtxt(lang, 'Registrations & Leads', 'Inscriptions & Prospects', 'التسجيلات');
    case 'inventory':
    case 'stock':
      return mtxt(lang, 'Stock & Inventory', 'Stock & Inventaire', 'المخزون');
    case 'home':
    default:
      return mtxt(lang, 'Executive Home', 'Accueil Activité', 'الرئيسية');
  }
}

export const WorkspaceSwitchConfirmModal: React.FC<WorkspaceSwitchConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  language,
  motionTier = 'full',
  fromBusiness,
  fromBranch,
  targetBusiness,
  targetBranch,
  targetScreen,
  contextTitle,
  targetCurrency,
  source = 'workspace',
}) => {
  const titleId = useId();
  const isRtl = language === 'ar';

  const targetCategory = normalizeBusinessCategory(
    targetBusiness?.category || fromBusiness?.category || 'membership_session'
  ) as BusinessCategory;

  const emblemSpec = useMemo(
    () => resolveEmblemSpec(`cat_${targetCategory}`, targetCategory),
    [targetCategory]
  );

  const fromBusinessName =
    fromBusiness?.displayName || fromBusiness?.name || mtxt(language, 'Current Business', 'Activité actuelle', 'المنشأة الحالية');
  const fromBranchName =
    fromBranch?.name || mtxt(language, 'Main Branch', 'Site principal', 'الفرع الرئيسي');
  const targetBusinessName =
    targetBusiness?.displayName || targetBusiness?.name || fromBusinessName;
  const targetBranchName =
    targetBranch?.name || mtxt(language, 'Primary Branch', 'Site principal', 'الفرع الرئيسي');

  const isSwitchingBusiness = Boolean(
    targetBusiness && fromBusiness && targetBusiness.id !== fromBusiness.id
  );
  const isSwitchingBranch = Boolean(
    targetBranch && fromBranch && targetBranch.id !== fromBranch.id
  );
  const isGlobalSwitch = source === 'global';

  const headlinePrefix = isSwitchingBusiness
    ? mtxt(language, 'Switch to', 'Basculer vers', 'الانتقال إلى')
    : mtxt(language, 'Open branch', 'Ouvrir le site', 'فتح فرع');

  const headlineAccentWord = isSwitchingBusiness
    ? targetBusinessName
    : targetBranchName;

  const subtitleSentence = isGlobalSwitch
    ? isSwitchingBusiness
      ? mtxt(
          language,
          `Leave your current context and open ${targetBusinessName}${
            targetBranch ? ` (${targetBranchName})` : ''
          }.`,
          `Quittez votre contexte actuel pour ouvrir ${targetBusinessName}${
            targetBranch ? ` (${targetBranchName})` : ''
          }.`,
          `ستغادر السياق الحالي للانتقال إلى ${targetBusinessName}${
            targetBranch ? ` (${targetBranchName})` : ''
          }.`
        )
      : mtxt(
          language,
          `Switch your active facility to ${targetBranchName} inside ${targetBusinessName}.`,
          `Basculez votre établissement actif vers ${targetBranchName} (${targetBusinessName}).`,
          `تبديل الفرع النشط إلى ${targetBranchName} ضمن ${targetBusinessName}.`
        )
    : isSwitchingBusiness
    ? mtxt(
        language,
        `Switch to ${targetBusinessName}${
          targetBranch ? ` (${targetBranchName})` : ''
        } on ${formatScreenLabel(targetScreen, language)}.`,
        `Basculer vers ${targetBusinessName}${
          targetBranch ? ` (${targetBranchName})` : ''
        } sur ${formatScreenLabel(targetScreen, language)}.`,
        `الانتقال إلى ${targetBusinessName}${
          targetBranch ? ` (${targetBranchName})` : ''
        } في ${formatScreenLabel(targetScreen, language)}.`
      )
    : mtxt(
        language,
        `Switch active facility to ${targetBranchName} and open ${formatScreenLabel(
          targetScreen,
          language
        )}.`,
        `Basculer vers ${targetBranchName} et ouvrir ${formatScreenLabel(
          targetScreen,
          language
        )}.`,
        `تبديل الفرع إلى ${targetBranchName} وفتح ${formatScreenLabel(
          targetScreen,
          language
        )}.`
      );

  const cancelLabel = isGlobalSwitch
    ? mtxt(language, 'Stay here', 'Rester ici', 'البقاء هنا')
    : mtxt(language, 'Stay in Workspace', 'Rester dans l’espace', 'البقاء في مساحة العمل');

  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  return (
    <KineticModalShell
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-[460px]"
      zIndexClass="z-[9990]"
      ariaLabelledBy={titleId}
      dir={isRtl ? 'rtl' : 'ltr'}
      scrimClassName="bg-black/72 backdrop-blur-[3px]"
    >
      <div
        data-sq="panel"
        data-sq-border="solid"
        data-workspace-switch-modal="true"
        data-switch-source={source}
        style={
          {
            backgroundColor: '#100D0B',
            '--sq-stroke': 'rgba(251, 248, 245, 0.12)',
          } as React.CSSProperties
        }
        className="relative w-full max-h-[90dvh] overflow-hidden rounded-[24px] text-[#FBF8F5] shadow-[0_32px_90px_rgba(0,0,0,0.85)]"
      >
        <button
          type="button"
          data-no-liquid="true"
          onClick={onClose}
          aria-label={mtxt(language, 'Close', 'Fermer', 'إغلاق')}
          className="absolute top-3.5 right-3.5 rtl:right-auto rtl:left-3.5 z-20 w-10 h-10 rounded-full flex items-center justify-center text-[#CFC6BC] hover:text-[#FBF8F5] bg-[#100D0B]/70 hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FBF8F5] focus-visible:outline-offset-2"
        >
          <X size={16} strokeWidth={2} aria-hidden="true" />
        </button>

        <div className="max-h-[90dvh] overflow-y-auto overflow-x-hidden flex flex-col">
          {/* Category-native V7 radiating halo illustration */}
          <V7ModalHaloArtwork
            category={targetCategory}
            haloPalette={emblemSpec.palette}
            accentHex={emblemSpec.accentHex}
            motionTier={motionTier}
            isRtl={isRtl}
            className="h-[212px] sm:h-[236px] relative z-[3]"
          />

          <div className="px-6 sm:px-8 pb-7 -mt-3 relative z-10 flex flex-col items-center text-center">
            <span
              className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em]"
              style={{ color: emblemSpec.accentHex }}
            >
              <Layers size={20} strokeWidth={1.8} aria-hidden="true" />
              <span>
                {isSwitchingBusiness
                  ? mtxt(language, 'Business Switch', 'Changement d’activité', 'تبديل المنشأة')
                  : isSwitchingBranch
                  ? mtxt(language, 'Branch Switch', 'Changement de succursale', 'تبديل الفرع')
                  : mtxt(language, 'Context Switch', 'Changement de contexte', 'تبديل السياق')}
              </span>
            </span>

            {/* One Accent Word Headline matching Upgrade Modal */}
            <h2
              id={titleId}
              style={{
                fontFamily: isRtl
                  ? "'Cairo', 'Barlow Condensed', sans-serif"
                  : "'Barlow Condensed', 'Inter', sans-serif",
                textWrap: 'balance',
              }}
              className="text-[32px] sm:text-[38px] font-bold leading-[1.06] tracking-[0.02em] uppercase text-[#FBF8F5]"
            >
              <span>{headlinePrefix} </span>
              <span style={{ color: emblemSpec.accentHex }}>{headlineAccentWord}</span>
            </h2>

            <p className="mt-2.5 text-[14.5px] leading-[1.55] text-[#B9AFA4] max-w-[38ch]">
              {subtitleSentence}
            </p>

            {contextTitle && (
              <p className="mt-2 text-[12.5px] text-[#CFC6BC] font-medium max-w-[38ch] truncate">
                {contextTitle}
              </p>
            )}

            {/* Source -> Target Transition Card */}
            <div className="mt-5 w-full rounded-[16px] bg-white/[0.04] border border-white/10 p-3.5 text-start flex flex-col gap-3">
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5">
                <div className="min-w-0 flex flex-col gap-0.5">
                  <span className="text-[11px] uppercase tracking-[0.08em] text-[#9B9085] flex items-center gap-1">
                    <Building2 size={20} strokeWidth={1.8} aria-hidden="true" />
                    <span>{mtxt(language, 'Current', 'Actuel', 'الحالي')}</span>
                  </span>
                  <span className="text-[13px] font-semibold text-[#E6DFD7] truncate">
                    {fromBusinessName}
                  </span>
                  <span className="text-[12px] text-[#9B9085] truncate">{fromBranchName}</span>
                </div>

                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                  style={{ backgroundColor: `${emblemSpec.accentHex}22`, color: emblemSpec.accentHex }}
                  aria-hidden="true"
                >
                  <ArrowIcon size={15} strokeWidth={2} />
                </div>

                <div className="min-w-0 flex flex-col gap-0.5">
                  <span
                    className="text-[11px] uppercase tracking-[0.08em] flex items-center gap-1 font-semibold"
                    style={{ color: emblemSpec.accentHex }}
                  >
                    <GitBranch size={20} strokeWidth={1.8} aria-hidden="true" />
                    <span>{mtxt(language, 'Destination', 'Cible', 'الوجهة')}</span>
                  </span>
                  <span className="text-[13px] font-semibold text-[#FBF8F5] truncate">
                    {targetBusinessName}
                  </span>
                  <span className="text-[12px] text-[#CFC6BC] truncate">{targetBranchName}</span>
                </div>
              </div>

              {(targetScreen || targetCurrency) && (
                <div className="pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#B9AFA4]">
                  {targetScreen ? (
                    <span>
                      {mtxt(language, 'Target view', 'Écran cible', 'الشاشة المستهدفة')}:{' '}
                      <strong className="text-[#FBF8F5] font-semibold">
                        {formatScreenLabel(targetScreen, language)}
                      </strong>
                    </span>
                  ) : (
                    <span>{mtxt(language, 'Target workspace', 'Espace cible', 'مساحة العمل')}</span>
                  )}
                  <span className="tabular-nums text-[#CFC6BC]">
                    {targetCategory.replace(/_/g, ' ')}
                    {targetCurrency ? ` · ${targetCurrency}` : ''}
                  </span>
                </div>
              )}
            </div>

            {/* Soft Glow Primary Confirm Pill + Quiet Cancel Action */}
            <div className="mt-6 flex flex-col items-center gap-2 w-full">
              <AtriumButton
                type="button"
                variant="primary"
                size="lg"
                shape="capsule"
                data-sound="select"
                onClick={onConfirm}
                icon={<ArrowUpRight style={{ color: '#100D0B' }} size={16} strokeWidth={2} aria-hidden="true" />}
                style={
                  {
                    '--b': '#FBF8F5',
                    '--ob': '#100D0B',
                    '--q': '#EDE6E0',
                    backgroundColor: '#FBF8F5',
                    color: '#100D0B',
                    boxShadow: `0 0 34px -4px ${emblemSpec.accentHex}85, 0 12px 26px -10px rgba(0, 0, 0, 0.85)`,
                  } as React.CSSProperties
                }
                className="px-7 text-[14.5px] font-semibold tracking-[0.01em] transition-transform duration-150 hover:scale-[1.02] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-[#FBF8F5] focus-visible:outline-offset-2"
              >
                {mtxt(language, 'Confirm & Switch', 'Confirmer et basculer', 'تأكيد والانتقال')}
              </AtriumButton>

              <button
                type="button"
                data-no-liquid="true"
                onClick={onClose}
                className="min-h-[40px] px-3 inline-flex items-center justify-center text-[13px] font-medium text-[#B9AFA4] hover:text-[#FBF8F5] transition-colors cursor-pointer"
              >
                {cancelLabel}
              </button>
            </div>
          </div>
        </div>
      </div>
    </KineticModalShell>
  );
};

export { GlobalFacilitySwitchModalHost } from './GlobalFacilitySwitchModalHost';
