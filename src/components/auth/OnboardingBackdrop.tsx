import React from 'react';
import './onboardingBackdrop.css';

/**
 * OnboardingBackdropProps
 * Configuration parameters for the scoped Atrium OnboardingBackdrop component.
 */
export interface OnboardingBackdropProps {
  children: React.ReactNode;
  variant?: 'dark' | 'light';
  stageMode?: 'auth' | 'flow';
  ribPitch?: number; // 12px to 20px (default: 14)
  ribOpacity?: number; // optional opacity override (defaults to 1 so mask & rgba drive depth)
  blur?: number; // 2px to 4px (default: 3)
  className?: string;
  dir?: 'ltr' | 'rtl';
  isLaunching?: boolean;
  customTokens?: {
    base?: string;
    ember?: string;
    terracotta?: string;
    orange?: string;
    hot?: string;
    peach?: string;
  };
}

/**
 * OnboardingBackdrop
 *
 * Scoped, GPU-cached 4-layer dark glowing terracotta-orange mesh gradient
 * engineered for 60–120fps performance on Atrium onboarding screens.
 *
 * 4-COLOR FIERY ORANGE DEGRADATION (Same vermilion-orange hue axis ~12°-17°):
 * - Scorched Mahogany Shadow: #2E0D05 (melting into #0C0A09 obsidian base)
 * - Deep Molten Ember:        #8C2608 (deep furnace body)
 * - Hero Vermilion-Orange:    #F4511E / #E64A19 (signature Atrium fiery orange)
 * - Luminous Tangerine Crest: #FF7D52 (radiant focal highlight)
 */
export const OnboardingBackdrop: React.FC<OnboardingBackdropProps> = ({
  children,
  variant = 'dark',
  stageMode = 'auth',
  ribPitch = 14,
  ribOpacity,
  blur = 3,
  className = '',
  dir,
  isLaunching = false,
  customTokens,
}) => {
  const safeRib = Math.min(Math.max(ribPitch, 12), 20);
  const safeBlur = Math.min(Math.max(blur, 2), 4);

  const styleOverrides: React.CSSProperties = {
    '--ob-rib': `${safeRib}px`,
    '--ob-blur': `${safeBlur}px`,
    ...(ribOpacity !== undefined ? { '--ob-rib-opacity': String(ribOpacity) } : {}),
    ...(customTokens?.base ? { '--ob-base': customTokens.base } : {}),
    ...(customTokens?.ember ? { '--ob-ember': customTokens.ember } : {}),
    ...(customTokens?.terracotta ? { '--ob-terracotta': customTokens.terracotta } : {}),
    ...(customTokens?.orange ? { '--ob-orange': customTokens.orange } : {}),
    ...(customTokens?.hot ? { '--ob-hot': customTokens.hot } : {}),
    ...(customTokens?.peach ? { '--ob-peach': customTokens.peach } : {}),
  } as React.CSSProperties;

  return (
    <div
      className={`onboarding-backdrop onboarding-backdrop--${variant} ${className}`}
      data-stage={stageMode}
      data-launching={isLaunching ? 'true' : undefined}
      style={styleOverrides}
      dir={dir}
    >
      {/* LAYER 1 - BASE: Solid Near-Black Warm Base Color (#0C0A09) */}
      <div className="onboarding-layer-base" aria-hidden="true" />

      {/* LAYER 2 - SINGLE GPU-CACHED 4-COLOR MESH GRADIENT */}
      <div className="onboarding-layer-mesh" aria-hidden="true" />

      {/* LAYER 3 - FLUTED RIBS: Smoothly Masked to Light Zones with Zero Hard Cutoff */}
      <div className="onboarding-layer-ribs" aria-hidden="true" />

      {/* LAYER 4 - LIGHTWEIGHT STATIC MICRO-DITHER */}
      <div className="onboarding-layer-grain pointer-events-none" aria-hidden="true" />

      {/* LAYER 5 - LAUNCH TINT VEIL (Compositor opacity fade during curtain entry) */}
      <div className="onboarding-layer-veil pointer-events-none" aria-hidden="true" />

      {/* FOREGROUND CONTENT WORKSPACE */}
      <div className="onboarding-backdrop-content">
        {children}
      </div>
    </div>
  );
};
