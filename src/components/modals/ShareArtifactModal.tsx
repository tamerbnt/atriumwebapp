import React, { useState } from 'react';
import {
  Copy,
  Check,
  Printer,
  Share2,
  X,
  MessageSquare,
  Download,
  FileCode2,
  Mail,
  Link2,
} from 'lucide-react';
import { AtriumButton } from '../ui/AtriumButton';
import { IsoQrSvg } from '../common/autoid/AutoIdSvg';
import { downloadBlobFile } from '../../utils/autoIdEngine';

export interface ShareArtifactModalProps {
  isOpen: boolean;
  onClose: () => void;
  language?: 'fr' | 'en' | 'ar';
  title: string;
  subtitle?: string;
  shareText: string;
  verifyUrl?: string;
  qrValue?: string;
  pngBlobFactory?: () => Promise<Blob>;
  svgMarkup?: string;
  filenameBase?: string;
  recipientPhone?: string;
  recipientEmail?: string;
  onOpenPrintPdf?: () => void;
}

export const ShareArtifactModal: React.FC<ShareArtifactModalProps> = ({
  isOpen,
  onClose,
  language = 'fr',
  title,
  subtitle,
  shareText,
  verifyUrl,
  qrValue,
  pngBlobFactory,
  svgMarkup,
  filenameBase = 'atrium-pass',
  recipientPhone,
  recipientEmail,
  onOpenPrintPdf,
}) => {
  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [exportingPng, setExportingPng] = useState(false);

  if (!isOpen) return null;

  const isRtl = language === 'ar';
  const combinedShareText = verifyUrl && !shareText.includes(verifyUrl)
    ? `${shareText}\n\n${language === 'ar' ? 'رابط التحقق:' : language === 'fr' ? 'Lien de vérification :' : 'Verification link:'} ${verifyUrl}`
    : shareText;

  const cleanWaPhone = (recipientPhone || '').replace(/[^\d]/g, '');
  const whatsappHref = cleanWaPhone
    ? `https://wa.me/${cleanWaPhone}?text=${encodeURIComponent(combinedShareText)}`
    : `https://wa.me/?text=${encodeURIComponent(combinedShareText)}`;
  const mailHref = `mailto:${encodeURIComponent(recipientEmail || '')}?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(combinedShareText)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(combinedShareText);
      setCopied(true);
      setShareNote(null);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setShareNote(
        language === 'ar'
          ? 'تعذر النسخ التلقائي — يرجى تحديد النص ونسخه يدوياً.'
          : language === 'fr'
          ? 'Copie automatique impossible — sélectionnez le texte ci-dessus manuellement.'
          : 'Clipboard access denied — select and copy the summary manually.'
      );
    }
  };

  const handleCopyLink = async () => {
    if (!verifyUrl) return;
    try {
      await navigator.clipboard?.writeText(verifyUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setShareNote(verifyUrl);
    }
  };

  const handleDownloadPng = async () => {
    if (!pngBlobFactory) return;
    setExportingPng(true);
    try {
      const blob = await pngBlobFactory();
      downloadBlobFile(blob, `${filenameBase}.png`);
    } catch {
      setShareNote(
        language === 'ar'
          ? 'تعذر تصدير صورة PNG حالياً.'
          : language === 'fr'
          ? "Impossible d'exporter l'image PNG."
          : 'Unable to export PNG image.'
      );
    } finally {
      setExportingPng(false);
    }
  };

  const handleDownloadSvg = () => {
    if (!svgMarkup) return;
    downloadBlobFile(
      new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' }),
      `${filenameBase}.svg`
    );
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        if (pngBlobFactory && typeof File !== 'undefined') {
          const blob = await pngBlobFactory();
          const file = new File([blob], `${filenameBase}.png`, { type: 'image/png' });
          const navAny = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
          if (!navAny.canShare || navAny.canShare({ files: [file] })) {
            await navigator.share({
              title,
              text: combinedShareText,
              url: verifyUrl,
              files: [file],
            });
            return;
          }
        }
        await navigator.share({ title, text: combinedShareText, url: verifyUrl });
        return;
      } catch {
        // User cancelled or file-share unsupported in iframe
      }
    }
    await handleCopy();
    setShareNote(
      language === 'ar'
        ? 'تم نسخ الملخص للحافظة للمشاركة.'
        : language === 'fr'
        ? 'Résumé copié dans le presse-papiers pour partage.'
        : 'Summary copied to clipboard for sharing.'
    );
  };

  const displayQr = qrValue || verifyUrl;

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
      dir={isRtl ? 'rtl' : 'ltr'}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-[580px] rounded-2xl bg-[var(--atr-pop)] border border-[var(--line)] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--line)]">
          <div className="min-w-0">
            <h2 className="t-h3 text-[var(--ink)] truncate">{title}</h2>
            {subtitle && (
              <p className="t-small text-[var(--muted)] truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={language === 'ar' ? 'إغلاق' : language === 'fr' ? 'Fermer' : 'Close'}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--muted)] hover:bg-[var(--hover)] cursor-pointer"
          >
            <X size={16} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className={displayQr ? 'grid grid-cols-1 sm:grid-cols-[1fr_132px] gap-3 items-start' : ''}>
            <div className="rounded-xl bg-[var(--panel)] border border-[var(--line)] p-4 max-h-52 overflow-y-auto">
              <pre
                className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-[var(--ink)] m-0 break-all"
                dir={isRtl ? 'rtl' : 'ltr'}
              >
                {combinedShareText}
              </pre>
            </div>
            {displayQr && (
              <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--line)] bg-white p-2.5 shrink-0">
                <IsoQrSvg value={displayQr} className="w-28 h-28" />
                <span className="text-[10px] font-mono text-stone-600 mt-1">AUTO-ID QR</span>
              </div>
            )}
          </div>

          {shareNote && (
            <p className="text-xs text-[var(--ok-fg)]">{shareNote}</p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <AtriumButton
                variant="secondary"
                size="sm"
                onClick={handleCopy}
                icon={copied ? <Check size={16} strokeWidth={2} aria-hidden="true" /> : <Copy size={16} strokeWidth={2} aria-hidden="true" />}
              >
                {copied
                  ? language === 'ar' ? 'تم النسخ' : language === 'fr' ? 'Copié' : 'Copied'
                  : language === 'ar' ? 'نسخ' : language === 'fr' ? 'Copier' : 'Copy'}
              </AtriumButton>
              {verifyUrl && (
                <AtriumButton
                  variant="secondary"
                  size="sm"
                  onClick={handleCopyLink}
                  icon={copiedLink ? <Check size={16} strokeWidth={2} aria-hidden="true" /> : <Link2 size={16} strokeWidth={2} aria-hidden="true" />}
                >
                  {copiedLink
                    ? language === 'ar' ? 'تم نسخ الرابط' : language === 'fr' ? 'Lien copié' : 'Link copied'
                    : language === 'ar' ? 'رابط التحقق' : language === 'fr' ? 'Lien vérif.' : 'Verify link'}
                </AtriumButton>
              )}
              {pngBlobFactory && (
                <AtriumButton
                  variant="secondary"
                  size="sm"
                  disabled={exportingPng}
                  onClick={() => void handleDownloadPng()}
                  icon={<Download size={16} strokeWidth={2} aria-hidden="true" />}
                >
                  PNG
                </AtriumButton>
              )}
              {svgMarkup && (
                <AtriumButton
                  variant="secondary"
                  size="sm"
                  onClick={handleDownloadSvg}
                  icon={<FileCode2 size={16} strokeWidth={2} aria-hidden="true" />}
                >
                  SVG
                </AtriumButton>
              )}
              <AtriumButton
                variant="secondary"
                size="sm"
                onClick={handleNativeShare}
                icon={<Share2 size={16} strokeWidth={2} aria-hidden="true" />}
              >
                {language === 'ar' ? 'مشاركة' : language === 'fr' ? 'Partager' : 'Share'}
              </AtriumButton>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[var(--ok-bg)] text-[var(--ok-fg)] text-xs font-semibold hover:opacity-90 transition-opacity"
              >
                <MessageSquare size={20} strokeWidth={1.8} aria-hidden="true" />
                <span>WhatsApp</span>
              </a>
              <a
                href={mailHref}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[var(--chip)] text-[var(--ink)] text-xs font-semibold hover:bg-[var(--hover)] transition-colors"
              >
                <Mail size={20} strokeWidth={1.8} aria-hidden="true" />
                <span>Email</span>
              </a>
            </div>

            {onOpenPrintPdf && (
              <AtriumButton
                variant="primary"
                size="sm"
                onClick={() => {
                  onClose();
                  onOpenPrintPdf();
                }}
                icon={<Printer size={16} strokeWidth={2} aria-hidden="true" />}
              >
                {language === 'ar'
                  ? 'نسخة للطباعة / PDF'
                  : language === 'fr'
                  ? 'PDF / Imprimer'
                  : 'PDF / Print'}
              </AtriumButton>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
