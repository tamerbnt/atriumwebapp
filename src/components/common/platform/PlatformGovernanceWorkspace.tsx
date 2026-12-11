import React from 'react';
import {
  ClipboardCheck,
  Clock3,
  KeyRound,
  Paperclip,
  Sliders,
  Webhook,
} from 'lucide-react';
import {
  selectCurrentBusinessFromState,
  shallowEqualObjects,
  useAtriumSelector,
} from '../../../services/store';
import { t } from '../../../utils/i18n';
import { isPlatformGovernanceEligibleCategory } from '../../../utils/settingsPolicyResolver';

export interface PlatformGovernanceWorkspaceProps {
  isViewOnly?: boolean;
  focusSection?: string | null;
  onClearFocus?: () => void;
}

const PLANNED_PLATFORM_MODULES = [
  {
    key: 'approvals',
    icon: ClipboardCheck,
    en: {
      title: 'Approval Workflows & Maker-Checker',
      desc: 'Threshold-based dual sign-off for high-value discounts, refunds, voids, and payroll edits.',
    },
    fr: {
      title: 'Circuits de validation & Maker-Checker',
      desc: 'Double validation par seuil pour remises élevées, avoirs, annulations et modifications de paie.',
    },
    ar: {
      title: 'مسارات الموافقة والتدقيق الثنائي',
      desc: 'موافقة ثنائية حسب السقف للخصومات الكبيرة والاستردادات والإلغاءات وتعديلات الرواتب.',
    },
  },
  {
    key: 'attachments',
    icon: Paperclip,
    en: {
      title: 'Signed Document Vault & Custom Fields',
      desc: 'Policy-retained attachments, legal holds, and custom schema fields synced across printed forms.',
    },
    fr: {
      title: 'Coffre documentaire & Champs personnalisés',
      desc: 'Pièces jointes avec conservation légale, rétention et champs personnalisés sur vos modèles.',
    },
    ar: {
      title: 'خزنة المرفقات والحقول المخصصة',
      desc: 'أرشفة المرفقات مع الاحتفاظ القانوني وحقول مخصصة مدمجة في نماذج الطباعة.',
    },
  },
  {
    key: 'api_keys',
    icon: KeyRound,
    en: {
      title: 'Scoped REST API Keys',
      desc: 'Read/write service tokens with per-minute rate limits and instant key revocation.',
    },
    fr: {
      title: 'Clés API REST à portée limitée',
      desc: 'Jetons de service avec quotas par minute, permissions granulaires et révocation immédiate.',
    },
    ar: {
      title: 'مفاتيح واجهة البرمجة API',
      desc: 'رموز وصول بصلاحيات محددة وحدود للطلبات في الدقيقة مع إمكانية الإلغاء الفوري.',
    },
  },
  {
    key: 'webhooks',
    icon: Webhook,
    en: {
      title: 'Signed Event Webhooks',
      desc: 'HMAC-signed real-time event delivery with exponential retries and dead-letter logs.',
    },
    fr: {
      title: 'Webhooks signés en temps réel',
      desc: 'Envoi d’événements signés HMAC avec reprises automatiques et journal des échecs.',
    },
    ar: {
      title: 'خطافات الأحداث الموقّعة (Webhooks)',
      desc: 'إرسال فوري للأحداث بتوقيع HMAC مع إعادة المحاولة وسجل الإخفاقات.',
    },
  },
] as const;

export const PlatformGovernanceWorkspace: React.FC<PlatformGovernanceWorkspaceProps> = () => {
  const { currentBusiness, language } = useAtriumSelector(
    (s) => ({
      currentBusiness: selectCurrentBusinessFromState(s),
      language: s.language,
    }),
    shallowEqualObjects
  );

  if (!isPlatformGovernanceEligibleCategory(currentBusiness?.category)) {
    return null;
  }

  const L = (en: string, fr: string, ar: string) =>
    language === 'ar' ? ar : language === 'fr' ? fr : en;

  return (
    <div className="flex flex-col gap-[var(--pod-gap,16px)]">
      <div className="sq-elev-card">
        <div
          data-sq="panel"
          className="bg-[var(--panel)] p-[var(--pod-pad,20px)] flex flex-col gap-[var(--s4,16px)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-[var(--s3,12px)]">
              <div
                data-sq="tile"
                data-sq-border="none"
                className="w-[var(--tile,40px)] h-[var(--tile,40px)] bg-[var(--atr-hl)] text-[var(--brand-text)] flex items-center justify-center shrink-0"
              >
                <Sliders size={20} strokeWidth={1.8} aria-hidden="true" />
              </div>
              <div>
                <h2 className="t-pod text-[var(--ink)]">{t('phase2_plat_title', language)}</h2>
                <p className="t-small text-[var(--muted)]">
                  {L(
                    'Developer APIs, webhooks, and enterprise approval policies are scheduled for a dedicated upcoming release.',
                    'Les API développeurs, webhooks et circuits d’approbation avancés seront activés dans une prochaine mise à jour.',
                    'سيتم تفعيل واجهات البرمجة وخطافات الأحداث وسياسات الموافقات المتقدمة في تحديث قادم مخصص.'
                  )}
                </p>
              </div>
            </div>

            <span
              data-sq="ctl-sm"
              className="h-[30px] px-3 bg-[var(--card)] text-[var(--brand-text)] t-cap font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <Clock3 size={14} strokeWidth={2} aria-hidden="true" />
              <span>{L('Coming Soon', 'Bientôt disponible', 'قريباً')}</span>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-[var(--card-gap,12px)]">
            {PLANNED_PLATFORM_MODULES.map((mod) => {
              const Icon = mod.icon;
              const copy = language === 'ar' ? mod.ar : language === 'fr' ? mod.fr : mod.en;
              return (
                <div
                  key={mod.key}
                  data-sq="card"
                  className="p-[var(--card-pad,16px)] bg-[var(--card)] flex items-start gap-3 opacity-90"
                >
                  <div
                    data-sq="tile"
                    data-sq-border="none"
                    className="w-[36px] h-[36px] bg-[var(--panel)] text-[var(--muted)] flex items-center justify-center shrink-0"
                  >
                    <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="t-small font-semibold text-[var(--ink)]">{copy.title}</h3>
                      <span className="t-cap text-[var(--muted)] shrink-0">
                        {L('Planned', 'Prévu', 'مخطط')}
                      </span>
                    </div>
                    <p className="t-cap text-[var(--muted)] mt-1 leading-relaxed">{copy.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
