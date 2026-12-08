import React, { useEffect } from 'react';
import { getWebsiteStrings } from '../resources/i18n';
import type { WebsiteLanguage } from '../../types';

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  body: string;
  referenceCode?: string;
  lang: WebsiteLanguage;
  onUndo?: () => void;
}

/**
 * Confirmation / alert modal matching `.ov` + `.md2` (480ms pop from translateY(18px) scale(.95))
 * and animated `.okc` checkmark SVG stroke-dashoffset draw.
 */
export const ModalDialog: React.FC<ModalDialogProps> = ({
  open,
  onClose,
  title,
  body,
  referenceCode,
  lang,
  onUndo,
}) => {
  const s = getWebsiteStrings(lang);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <div
      className={`ov ${open ? 'open' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-hidden={!open}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`md2 ${open ? 'open' : ''}`}>
        <svg className="okc" viewBox="0 0 84 84" aria-hidden="true">
          <circle cx="42" cy="42" r="34" />
          <path d="M26 43l11 11 22-24" />
        </svg>
        <h3
          style={{
            fontFamily:
              lang === 'ar'
                ? "'Cairo', sans-serif"
                : "'Barlow Condensed', sans-serif",
            fontWeight: 700,
            fontSize: '30px',
            lineHeight: 1.05,
            textTransform: lang === 'ar' ? 'none' : 'uppercase',
          }}
        >
          {title}
        </h3>
        <p style={{ fontSize: '14.5px', opacity: 0.78, lineHeight: 1.5 }}>{body}</p>
        {referenceCode && (
          <div
            style={{
              padding: '8px 14px',
              borderRadius: '8px',
              background: 'var(--site-alt, #F1ECE6)',
              border: '1px solid var(--site-line, #E4DCD5)',
              fontFamily: 'monospace',
              fontSize: '13px',
              fontWeight: 600,
            }}
          >
            {s.submissionReference}: {referenceCode}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
          {onUndo && (
            <button type="button" className="btn b1 gh sm" onClick={onUndo}>
              {s.undo}
            </button>
          )}
          <button type="button" className="btn b1 sm" onClick={onClose}>
            {s.close}
          </button>
        </div>
      </div>
    </div>
  );
};
