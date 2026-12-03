import React, { useState } from 'react';
import { Download, Smartphone, CheckCircle2, Share2, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import type { SupportedLanguage } from '../../types/index';

interface PWAInstallButtonProps {
  language: SupportedLanguage;
  onStatusChange?: (status: string) => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  language,
  onStatusChange,
}) => {
  const { isInstalled, isIos, promptInstall } = usePWAInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);

  const isAr = language === 'ar';
  const isFr = language === 'fr';
  const L = (en: string, fr: string, ar: string) => (isAr ? ar : isFr ? fr : en);

  const handleInstallClick = async () => {
    const outcome = await promptInstall();
    if (outcome === 'ios_guide') {
      setShowIosGuide(true);
      onStatusChange?.('ios_guide');
      return;
    }
    if (outcome === 'unavailable' && isIos) {
      setShowIosGuide(true);
      return;
    }
    if (outcome === 'accepted') {
      onStatusChange?.('installed');
    } else if (outcome === 'unavailable') {
      setShowIosGuide(true);
      onStatusChange?.('guide');
    }
  };

  if (isInstalled) {
    return (
      <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 size={15} strokeWidth={1.75} />
        <span>{L('Installed as App', 'Installée en tant qu’app', 'مثبت كتطبيق')}</span>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        className="h-9 px-3.5 rounded-lg border border-[var(--atr-divider)] bg-[#F3EDE7] dark:bg-[#2B2825] hover:bg-[#EAE1D8] dark:hover:bg-[#34302C] text-[var(--text-1)] dark:text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
      >
        <Download size={14} strokeWidth={1.75} className="text-[var(--brand-text)] dark:text-[var(--brand-on-dark)]" />
        <span>{L('Install Atrium App', 'Installer l’app Atrium', 'تثبيت تطبيق Atrium')}</span>
      </button>

      {showIosGuide && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[9999] bg-black/40 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#23211F] border border-[var(--atr-divider)] p-5 shadow-xl flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-sm text-[var(--text-1)] dark:text-white">
                <Smartphone size={17} className="text-[var(--brand-text)]" />
                <span>
                  {L(
                    'Install Atrium & Enable Push Alerts',
                    'Installer Atrium & activer les notifications Push',
                    'تثبيت Atrium وتفعيل إشعارات الدفع'
                  )}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-[var(--text-2)] dark:text-[var(--text-dark-2)] leading-relaxed">
              {L(
                'On iPhone/iPad Safari, tap Share then "Add to Home Screen" so Atrium can receive Web Push alerts reliably. On Chrome/Edge desktop or Android, use the browser Install icon in the address bar.',
                'Sur iPhone/iPad (Safari), touchez Partager puis « Sur l’écran d’accueil » afin de recevoir les alertes Push. Sur Chrome/Edge, utilisez l’icône d’installation dans la barre d’adresse.',
                'على هواتف iPhone/iPad (Safari)، اضغطوا على مشاركة ثم «إضافة إلى الشاشة الرئيسية» لتفعيل الإشعارات الفورية. وعلى Chrome/Edge استعملوا أيقونة التثبيت في شريط العنوان.'
              )}
            </p>
            <div className="flex items-center gap-2 text-xs text-[var(--text-2)] bg-[#FBF8F5] dark:bg-[#191716] p-3 rounded-xl border border-[var(--atr-divider)]">
              <Share2 size={15} className="shrink-0 text-[var(--brand-text)]" />
              <span>
                {L(
                  'Step 1: Add to Home Screen · Step 2: Open Atrium from Home Screen · Step 3: Click Enable Web Push.',
                  'Étape 1 : Ajouter à l’écran d’accueil · Étape 2 : Ouvrir l’app · Étape 3 : Activer Web Push.',
                  'الخطوة 1: إضافة للشاشة الرئيسية · الخطوة 2: فتح التطبيق · الخطوة 3: تفعيل الإشعارات.'
                )}
              </span>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="h-9 px-4 rounded-lg bg-[var(--brand-accent)] text-white text-xs font-semibold cursor-pointer"
              >
                {L('Got it', 'Compris', 'فهمت')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
