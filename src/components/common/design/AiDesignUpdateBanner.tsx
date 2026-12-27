import React from 'react';
import { Bot, History, RefreshCw, X } from 'lucide-react';
import { AtriumButton } from '../../ui/AtriumButton';

interface AiDesignUpdateBannerProps {
  visible: boolean;
  remoteVersion: number;
  hasUnsavedLocalEdits?: boolean;
  language: string;
  onReloadLatest: () => void;
  onOpenHistory: () => void;
  onDismiss: () => void;
}

export const AiDesignUpdateBanner: React.FC<AiDesignUpdateBannerProps> = ({
  visible,
  remoteVersion,
  hasUnsavedLocalEdits = false,
  language,
  onReloadLatest,
  onOpenHistory,
  onDismiss,
}) => {
  if (!visible) return null;
  const isAr = language === 'ar';
  const L = (en: string, fr: string, ar: string) => (isAr ? ar : language === 'en' ? en : fr);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="rounded-xl border border-[var(--line)] bg-[var(--card)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Bot className="h-4 w-4 mt-0.5 shrink-0 text-[var(--ink)]" />
        <div className="space-y-0.5">
          <p className="text-sm font-medium text-[var(--ink)]">
            {hasUnsavedLocalEdits
              ? L(
                  `New version v${remoteVersion} saved remotely while you have unsaved edits.`,
                  `Nouvelle version v${remoteVersion} enregistrée à distance pendant vos modifications locales.`,
                  `تم حفظ إصدار جديد v${remoteVersion} عن بُعد بينما لديك تعديلات غير محفوظة.`
                )
              : L(
                  `Updated by AI Agent (v${remoteVersion}).`,
                  `Mis à jour par un agent IA (v${remoteVersion}).`,
                  `تم التحديث بواسطة وكيل الذكاء الاصطناعي (v${remoteVersion}).`
                )}
          </p>
          <p className="text-xs text-[var(--muted)]">
            {hasUnsavedLocalEdits
              ? L(
                  'Your typing is safe. Choose whether to load the latest version or inspect the diff first.',
                  'Votre saisie est protégée. Chargez la dernière version ou consultez l’historique d’abord.',
                  'تعديلاتك الحالية محفوظة. اختر تحميل أحدث إصدار أو مراجعة التغييرات أولًا.'
                )
              : L(
                  'Review changes or restore the previous version in one tap.',
                  'Consultez les changements ou restaurez la version précédente en un geste.',
                  'راجع التغييرات أو استعد الإصدار السابق بنقرة واحدة.'
                )}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0 flex-wrap">
        <AtriumButton variant="secondary" size="sm" className="min-h-[44px] sm:min-h-[36px]" onClick={onOpenHistory}>
          <History className="h-3.5 w-3.5" />
          <span>{L('History & Undo', 'Historique', 'السجل والتراجع')}</span>
        </AtriumButton>
        <AtriumButton variant="primary" size="sm" className="min-h-[44px] sm:min-h-[36px]" onClick={onReloadLatest}>
          <RefreshCw className="h-3.5 w-3.5" />
          <span>{L('Load latest', 'Charger la dernière', 'تحميل الأحدث')}</span>
        </AtriumButton>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={L('Keep my edits', 'Garder mes modifications', 'الاحتفاظ بتعديلاتي')}
          className="inline-flex items-center justify-center rounded-lg min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] border border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
