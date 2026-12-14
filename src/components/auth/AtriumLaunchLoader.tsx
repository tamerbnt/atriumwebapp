import React, { useEffect, useMemo, useState } from 'react';
import type { SupportedLanguage } from '../../types/index';
import {
  BRAND_COLORS,
  MARK_DIAMOND,
  MARK_PETALS,
} from '../../atrium/components/Logo/atriumBrandData';

export interface AtriumLaunchLoaderProps {
  isOpen: boolean;
  language: SupportedLanguage;
  workspaceName?: string;
  categoryTitle?: string;
}

function buildPetalMaskDataUri(pathD: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-312.5 -312.5 625 625"><path fill="white" d="${pathD}"/></svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}

const PETAL_MASK_URIS = MARK_PETALS.map(buildPetalMaskDataUri);

export const AtriumLaunchLoader: React.FC<AtriumLaunchLoaderProps> = ({
  isOpen,
  language,
  workspaceName,
  categoryTitle,
}) => {
  const isAr = language === 'ar';
  const isFr = language === 'fr';
  const [isTabHidden, setIsTabHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.hidden) : false
  );
  const [captionIndex, setCaptionIndex] = useState(0);

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const handleVisibility = () => setIsTabHidden(Boolean(document.hidden));
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setCaptionIndex(0);
      return;
    }
    const timer = window.setInterval(() => {
      setCaptionIndex((prev) => (prev + 1) % 3);
    }, 850);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  const captions = useMemo(() => {
    const targetName = (workspaceName || categoryTitle || '').trim();
    if (isAr) {
      return [
        targetName
          ? `تجهيز وحدات وأدوار «${targetName}»`
          : 'تجهيز وحدات وأدوار مساحتك',
        'تحضير الدليل التفاعلي وشاشات العمل',
        'تنسيق بيئة التشغيل للدخول الفوري',
      ];
    }
    if (isFr) {
      return [
        targetName
          ? `Calibration des modules de « ${targetName} »`
          : 'Calibration des modules de votre secteur',
        'Préchargement du guide interactif et des vues',
        'Finalisation de votre espace de travail',
      ];
    }
    return [
      targetName
        ? `Calibrating modules for ${targetName}`
        : 'Calibrating your vertical modules',
      'Warming interactive guide & workspace views',
      'Finalizing your ready-to-launch environment',
    ];
  }, [isAr, isFr, workspaceName, categoryTitle]);

  if (!isOpen) return null;

  const heading = isAr
    ? 'جارٍ تحضير مساحتك...'
    : isFr
    ? 'Nous préparons votre espace...'
    : "We're preparing your space...";

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={heading}
      data-testid="atrium-launch-loader"
      data-paused={isTabHidden ? 'true' : 'false'}
      dir={isAr ? 'rtl' : 'ltr'}
      className="atr-loader-overlay fixed inset-0 z-[9985] flex flex-col items-center justify-center px-6 text-center select-none"
      style={{
        backgroundColor: '#0C0A09',
        backgroundImage:
          'radial-gradient(circle at 50% 44%, rgba(207, 90, 46, 0.14) 0%, rgba(46, 13, 5, 0.18) 28%, rgba(12, 10, 9, 0.98) 68%)',
      }}
    >
      {/* 2026 Sculptural 4-Petal Atrium Mark with Clockwise Specular Sweep */}
      <div
        className="relative w-[136px] h-[136px] sm:w-[156px] sm:h-[156px] flex items-center justify-center mb-7"
        aria-hidden="true"
      >
        {/* Static Soft Ambient Ember Aura (zero runtime filter shaders) */}
        <div
          className="absolute -inset-6 rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(207, 90, 46, 0.22) 0%, rgba(255, 125, 82, 0.06) 42%, transparent 72%)',
          }}
        />

        {/* Layer 1: Sculpted Dark Charcoal Petals + Subtle Bevel + Orange Core Diamond */}
        <svg
          viewBox="-312.5 -312.5 625 625"
          className="relative z-10 w-full h-full overflow-visible"
          fill="none"
        >
          {MARK_PETALS.map((d, idx) => (
            <g key={`base-petal-${idx}`}>
              <path
                d={d}
                fill="#1C1917"
                stroke="rgba(255, 245, 238, 0.085)"
                strokeWidth={3.2}
                strokeLinejoin="round"
              />
              <path
                d={d}
                fill="none"
                stroke="#FF9E75"
                strokeWidth={3.4}
                strokeLinejoin="round"
                className="atr-loader-rim"
                style={
                  {
                    '--atr-sweep-dur': '2100ms',
                    '--atr-petal-delay': `${idx * 390}ms`,
                  } as React.CSSProperties
                }
              />
            </g>
          ))}
          <path
            d={MARK_DIAMOND}
            fill={BRAND_COLORS.orange}
            className="atr-loader-diamond"
          />
        </svg>

        {/* Layer 2: Per-Petal GPU-Composited Specular Diagonal Light Sweep Masks */}
        {PETAL_MASK_URIS.map((maskUri, idx) => (
          <div
            key={`sweep-petal-${idx}`}
            data-testid={`atr-loader-petal-${idx}`}
            className="absolute inset-0 z-20 overflow-hidden pointer-events-none"
            style={
              {
                maskImage: maskUri,
                WebkitMaskImage: maskUri,
                maskSize: '100% 100%',
                WebkitMaskSize: '100% 100%',
                maskRepeat: 'no-repeat',
                WebkitMaskRepeat: 'no-repeat',
                '--atr-sweep-dur': '2100ms',
                '--atr-petal-delay': `${idx * 390}ms`,
              } as React.CSSProperties
            }
          >
            <div className="atr-loader-wash" />
            <div className="atr-loader-beam" />
          </div>
        ))}
      </div>

      {/* Typography Hierarchy */}
      <div className="flex flex-col items-center gap-2 max-w-[36ch]">
        <h2 className="t-dialog sm:text-[26px] font-bold tracking-tight text-[#FFF5EE]">
          {heading}
        </h2>
        <p
          key={captionIndex}
          className="atr-tab-reveal t-small sm:text-[14px] font-medium text-[#D9BEB0]"
        >
          {captions[captionIndex]}
        </p>
      </div>
    </div>
  );
};

AtriumLaunchLoader.displayName = 'AtriumLaunchLoader';
