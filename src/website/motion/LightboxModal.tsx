import React, { useEffect } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { WebsiteLanguage } from '../../types';
import { getWebsiteStrings } from '../resources/i18n';

export interface LightboxItem {
  id: string;
  caption: string;
  imageUrl?: string;
  svgHtml?: string;
}

interface LightboxModalProps {
  items: LightboxItem[];
  activeIndex: number;
  open: boolean;
  lang: WebsiteLanguage;
  onClose: () => void;
  onNavigate: (nextIndex: number) => void;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({
  items,
  activeIndex,
  open,
  lang,
  onClose,
  onNavigate,
}) => {
  const s = getWebsiteStrings(lang);
  const current = items[activeIndex];

  useEffect(() => {
    if (!open || items.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') {
        onNavigate((activeIndex + 1) % items.length);
      }
      if (e.key === 'ArrowLeft') {
        onNavigate((activeIndex - 1 + items.length) % items.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, activeIndex, items.length, onClose, onNavigate]);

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
      <div className={`md2 lbx ${open ? 'open' : ''}`}>
        <button
          type="button"
          aria-label={s.close}
          onClick={onClose}
          className="absolute top-3 end-3 z-10 w-9 h-9 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25"
        >
          <X size={18} />
        </button>

        {items.length > 1 && (
          <>
            <button
              type="button"
              aria-label={s.previous}
              onClick={() => onNavigate((activeIndex - 1 + items.length) % items.length)}
              className="absolute start-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/75"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              aria-label={s.next}
              onClick={() => onNavigate((activeIndex + 1) % items.length)}
              className="absolute end-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/75"
            >
              <ChevronRight size={20} />
            </button>
          </>
        )}

        {current && (
          <div className="w-full h-full flex flex-col">
            <div className="flex-1 w-full h-full flex items-center justify-center overflow-hidden">
              {current.imageUrl ? (
                <img
                  src={current.imageUrl}
                  alt={current.caption}
                  className="w-full h-full object-contain"
                />
              ) : current.svgHtml ? (
                <div
                  className="w-full h-full flex items-center justify-center"
                  dangerouslySetInnerHTML={{ __html: current.svgHtml }}
                />
              ) : null}
            </div>
            <div className="w-full px-5 py-3 bg-black/75 text-white text-sm flex items-center justify-between">
              <span>{current.caption}</span>
              <span className="text-xs opacity-70 tabular-nums">
                {activeIndex + 1} / {items.length}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
