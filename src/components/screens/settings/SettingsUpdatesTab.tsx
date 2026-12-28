import React, { useEffect, useState, useCallback } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { AtriumButton } from '../../ui/AtriumButton';
import {
  desktopBridge,
  isDesktopRuntime,
  type DesktopAppInfo,
  type DesktopUpdateState,
} from '../../../desktop/bridge';
import type { SupportedLanguage } from '../../../types/index';

interface SettingsUpdatesTabProps {
  language: SupportedLanguage;
}

interface ChangelogEntry {
  version: string;
  date: string;
  notes: Record<SupportedLanguage, string[]>;
}

const DESKTOP_CHANGELOG: ChangelogEntry[] = [
  {
    version: '1.0.4',
    date: '2026-12-29',
    notes: {
      en: [
        'Added automatic download retry with HTTP Range resume and 60-second recovery checks.',
        'Added dedicated desktop Updates & Changelog tab inside Settings.',
        'Wrote release manifest as UTF-8 without BOM for cleaner parsing.',
      ],
      fr: [
        'Reprise automatique des téléchargements (HTTP Range) et nouvelles tentatives après erreur réseau.',
        'Ajout d’un onglet dédié Mises à jour & Journal des modifications dans les Paramètres.',
        'Génération du manifeste UTF-8 sans BOM.',
      ],
      ar: [
        'إضافة إعادة المحاولة التلقائية واستئناف التحميل (HTTP Range) وفحص الاسترداد كل 60 ثانية.',
        'إضافة تبويب التحديثات وسجل التغييرات داخل الإعدادات لتطبيق سطح المكتب.',
        'حفظ ملف الإصدار بصيغة UTF-8 بدون BOM.',
      ],
    },
  },
  {
    version: '1.0.3',
    date: '2026-12-28',
    notes: {
      en: [
        'Integrated native window controls directly into the top bar for a full-height workspace.',
        'Moved the auto-update indicator into the top bar next to notifications.',
      ],
      fr: [
        'Intégration des contrôles de fenêtre dans la barre supérieure pour un espace plein écran.',
        'Déplacement de l’indicateur de mise à jour dans la barre supérieure près des notifications.',
      ],
      ar: [
        'دمج أزرار النافذة مباشرة داخل الشريط العلوي لتوسيع مساحة العمل.',
        'نقل مؤشر التحديث إلى الشريط العلوي بجانب الإشعارات.',
      ],
    },
  },
  {
    version: '1.0.2',
    date: '2026-12-26',
    notes: {
      en: [
        'Added desktop notifications with multi-tab deduplication and Settings controls.',
        'Improved startup theme sync and background update checks.',
      ],
      fr: [
        'Ajout des notifications bureau avec déduplication multi-onglets.',
        'Amélioration de la synchronisation du thème au démarrage et des vérifications de mise à jour.',
      ],
      ar: [
        'إضافة إشعارات سطح المكتب مع منع التكرار بين علامات التبويب.',
        'تحسين مزامنة المظهر عند بدء التشغيل وفحص التحديثات في الخلفية.',
      ],
    },
  },
  {
    version: '1.0.1',
    date: '2026-12-24',
    notes: {
      en: [
        'Enabled silent background update staging with SHA-256 verification.',
        'Fixed maximized window bounds around the Windows taskbar.',
      ],
      fr: [
        'Téléchargement silencieux des mises à jour avec vérification SHA-256.',
        'Correction des marges de fenêtre maximisée avec la barre des tâches Windows.',
      ],
      ar: [
        'تفعيل تجهيز التحديثات في الخلفية مع التحقق عبر SHA-256.',
        'إصلاح حدود النافذة المكبرة مع شريط مهام ويندوز.',
      ],
    },
  },
  {
    version: '1.0.0',
    date: '2026-12-20',
    notes: {
      en: [
        'Initial Windows desktop release powered by WPF and WebView2.',
        'Offline-ready local hosting with native print and file dialogs.',
      ],
      fr: [
        'Première version bureau Windows basée sur WPF et WebView2.',
        'Exécution locale avec impression et boîtes de dialogue natives.',
      ],
      ar: [
        'الإصدار الأول لتطبيق سطح المكتب لنظام ويندوز باستخدام WPF و WebView2.',
        'دعم العمل المحلي مع نوافذ الطباعة والملفات الأصلية.',
      ],
    },
  },
];

function formatLastChecked(iso: string | null | undefined, language: SupportedLanguage): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString(
    language === 'ar' ? 'ar-DZ' : language === 'fr' ? 'fr-FR' : 'en-US',
    { dateStyle: 'medium', timeStyle: 'short' }
  );
}

const IDLE_STATE: DesktopUpdateState = { phase: 'idle', percent: 0 };

export const SettingsUpdatesTab: React.FC<SettingsUpdatesTabProps> = ({ language }) => {
  const isDesktop = isDesktopRuntime();
  const isAr = language === 'ar';
  const isFr = language === 'fr';

  const [appInfo, setAppInfo] = useState<DesktopAppInfo | null>(null);
  const [updateState, setUpdateState] = useState<DesktopUpdateState>(IDLE_STATE);
  const [isInstalling, setIsInstalling] = useState(false);

  useEffect(() => {
    if (!isDesktop) return;
    let mounted = true;

    void desktopBridge.getAppInfo().then((info) => {
      if (mounted && info) setAppInfo(info);
    });

    void desktopBridge.getUpdateState().then((state) => {
      if (mounted && state) setUpdateState(state);
    });

    const unsub = desktopBridge.on('update:state-changed', (next) => {
      if (!next) return;
      setUpdateState(next);
      if (next.phase !== 'ready') setIsInstalling(false);
    });

    return () => {
      mounted = false;
      unsub();
    };
  }, [isDesktop]);

  const handleCheckNow = useCallback(() => {
    if (!isDesktop) return;
    void desktopBridge.checkForUpdates();
  }, [isDesktop]);

  const handleInstall = useCallback(() => {
    if (!isDesktop) return;
    setIsInstalling(true);
    void desktopBridge.installUpdate().then((res) => {
      if (!res?.ok) setIsInstalling(false);
    });
  }, [isDesktop]);

  if (!isDesktop) return null;

  const isChecking = updateState.phase === 'checking';
  const isDownloading = updateState.phase === 'downloading';
  const isReady = updateState.phase === 'ready';
  const hasError = !isChecking && !isDownloading && !isReady && Boolean(updateState.lastError);
  const currentVersion = appInfo?.version || '1.0.4';
  const formattedLastChecked = formatLastChecked(updateState.lastCheckedAt, language);

  let statusHeadline: string;
  if (isReady) {
    const ver = updateState.version ? `v${updateState.version}` : '';
    statusHeadline = isAr
      ? `التحديث ${ver} جاهز للتثبيت`
      : isFr
      ? `Mise à jour ${ver} prête à installer`
      : `Update ${ver} ready to install`;
  } else if (isDownloading) {
    statusHeadline = isAr
      ? `جاري تنزيل التحديث (${updateState.percent}%)`
      : isFr
      ? `Téléchargement de la mise à jour (${updateState.percent} %)`
      : `Downloading update (${updateState.percent}%)`;
  } else if (isChecking) {
    statusHeadline = isAr
      ? 'جاري التحقق من التحديثات'
      : isFr
      ? 'Recherche de mises à jour'
      : 'Checking for updates';
  } else if (hasError) {
    statusHeadline = isAr
      ? 'تعذر إكمال التحقق أو التنزيل'
      : isFr
      ? 'Échec de la vérification ou du téléchargement'
      : 'Could not complete update check';
  } else {
    statusHeadline = isAr
      ? 'التطبيق محدث'
      : isFr
      ? 'Vous êtes à jour'
      : 'Up to date';
  }

  const primaryLabel = isReady
    ? isInstalling
      ? isAr
        ? 'جاري التثبيت...'
        : isFr
        ? 'Installation...'
        : 'Installing...'
      : isAr
      ? 'تثبيت وإعادة التشغيل'
      : isFr
      ? 'Installer et redémarrer'
      : 'Install & Restart'
    : isChecking
    ? isAr
      ? 'جاري التحقق...'
      : isFr
      ? 'Vérification...'
      : 'Checking...'
    : isDownloading
    ? isAr
      ? 'جاري التنزيل...'
      : isFr
      ? 'Téléchargement...'
      : 'Downloading...'
    : hasError
    ? isAr
      ? 'إعادة المحاولة'
      : isFr
      ? 'Réessayer'
      : 'Retry'
    : isAr
    ? 'التحقق من التحديثات'
    : isFr
    ? 'Vérifier les mises à jour'
    : 'Check for updates';

  const badgeClass = isReady
    ? 'bg-[var(--brand-soft,rgba(207,90,46,0.12))] text-[var(--brand-text,#B94B22)]'
    : hasError
    ? 'bg-[var(--danger-bg,rgba(220,38,38,0.1))] text-[var(--danger-fg,#DC2626)]'
    : isDownloading || isChecking
    ? 'bg-[var(--chip)] text-[var(--ink)]'
    : 'bg-[var(--ok-bg,rgba(16,185,129,0.12))] text-[var(--ok-fg,#096B40)]';

  const showRemoteNotes =
    Boolean(updateState.releaseNotes) &&
    Boolean(updateState.version) &&
    !DESKTOP_CHANGELOG.some((entry) => entry.version === updateState.version);

  return (
    <div className="flex flex-col gap-6 max-w-[760px]">
      {/* Current version & update action */}
      <section className="rounded-[var(--r-card,20px)] bg-[var(--card)] p-6 flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex flex-col gap-2 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="t-card font-semibold text-[var(--ink)]">
                {`Atrium Desktop v${currentVersion}`}
              </h2>
              <span className={`px-2.5 py-1 rounded-full t-cap font-medium ${badgeClass}`}>
                {statusHeadline}
              </span>
            </div>

            {formattedLastChecked && !isChecking && !isDownloading && (
              <p className="t-cap text-[var(--muted)]">
                {isAr
                  ? `آخر فحص: ${formattedLastChecked}`
                  : isFr
                  ? `Dernière vérification : ${formattedLastChecked}`
                  : `Last checked: ${formattedLastChecked}`}
              </p>
            )}

            {hasError && updateState.lastError && (
              <p className="t-small text-[var(--danger-fg,#DC2626)] break-words">
                {updateState.lastError}
              </p>
            )}
          </div>

          <div className="shrink-0">
            {isReady ? (
              <AtriumButton
                variant="primary"
                size="md"
                disabled={isInstalling}
                onClick={handleInstall}
                icon={<Download size={16} strokeWidth={2} aria-hidden="true" />}
              >
                {primaryLabel}
              </AtriumButton>
            ) : (
              <AtriumButton
                variant="secondary"
                size="md"
                disabled={isChecking || isDownloading}
                onClick={handleCheckNow}
                icon={
                  <RefreshCw
                    size={16}
                    strokeWidth={2}
                    aria-hidden="true"
                    className={isChecking || isDownloading ? 'animate-spin' : ''}
                  />
                }
              >
                {primaryLabel}
              </AtriumButton>
            )}
          </div>
        </div>

        {isDownloading && (
          <div className="w-full h-2 rounded-full bg-[var(--chip)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#CF5A2E] transition-[width] duration-200 ease-out"
              style={{ width: `${Math.max(4, Math.min(100, updateState.percent))}%` }}
            />
          </div>
        )}
      </section>

      {/* Changelog */}
      <section className="rounded-[var(--r-card,20px)] bg-[var(--card)] p-6 flex flex-col gap-6">
        <h3 className="t-card font-semibold text-[var(--ink)]">
          {isAr ? 'سجل التغييرات' : isFr ? 'Journal des modifications' : 'Changelog'}
        </h3>

        <div className="flex flex-col gap-7">
          {showRemoteNotes && updateState.version && (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="t-body font-semibold text-[var(--ink)] tabular-nums">
                  {`v${updateState.version}`}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[var(--brand-soft,rgba(207,90,46,0.12))] text-[var(--brand-text,#B94B22)] t-cap font-medium">
                  {isAr ? 'جديد' : isFr ? 'Nouveau' : 'Available'}
                </span>
              </div>
              <p className="t-small text-[var(--text-2)] leading-relaxed">
                {updateState.releaseNotes}
              </p>
            </div>
          )}

          {DESKTOP_CHANGELOG.map((entry) => {
            const isCurrent = entry.version === currentVersion;
            const items = entry.notes[language] || entry.notes.en;
            return (
              <div key={entry.version} className="flex flex-col gap-2.5">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="t-body font-semibold text-[var(--ink)] tabular-nums">
                    {`v${entry.version}`}
                  </span>
                  <span className="t-cap text-[var(--muted)] tabular-nums">
                    {entry.date}
                  </span>
                  {isCurrent && (
                    <span className="px-2 py-0.5 rounded-full bg-[var(--chip)] text-[var(--ink)] t-cap font-medium">
                      {isAr ? 'الحالي' : isFr ? 'Installée' : 'Current'}
                    </span>
                  )}
                </div>
                <ul className="flex flex-col gap-1.5 ps-4 list-disc marker:text-[var(--muted)]">
                  {items.map((line, idx) => (
                    <li key={idx} className="t-small text-[var(--text-2)] leading-relaxed">
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

SettingsUpdatesTab.displayName = 'SettingsUpdatesTab';
