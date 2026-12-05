import { clampNum } from './guidePhysics';
import type { GuideCardSide, RectBox } from './guideTypes';

export const SPOTLIGHT_PADDING = 8;
export const SPOTLIGHT_RADIUS = 9;
export const VIEWPORT_CLAMP_MARGIN = 20;
export const DESKTOP_MODAL_WIDTH = 760;
export const MOBILE_BREAKPOINT_PX = 768;

/**
 * Builds an SVG rounded-rect path string with clamped corner radius for even-odd scrim clipping.
 */
export function buildRoundedRectPath(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): string {
  const safeW = Math.max(0, w);
  const safeH = Math.max(0, h);
  const safeR = Math.max(0, Math.min(r, safeW / 2, safeH / 2));
  return (
    `M${x + safeR} ${y}` +
    `H${x + safeW - safeR}` +
    `Q${x + safeW} ${y} ${x + safeW} ${y + safeR}` +
    `V${y + safeH - safeR}` +
    `Q${x + safeW} ${y + safeH} ${x + safeW - safeR} ${y + safeH}` +
    `H${x + safeR}` +
    `Q${x} ${y + safeH} ${x} ${y + safeH - safeR}` +
    `V${y + safeR}` +
    `Q${x} ${y} ${x + safeR} ${y}Z`
  );
}

export function computeSpotlightHole(
  l: number,
  t: number,
  r: number,
  b: number,
  padding = SPOTLIGHT_PADDING
) {
  const hx = l - padding;
  const hy = t - padding;
  const hw = Math.max(0, r - l + 2 * padding);
  const hh = Math.max(0, b - t + 2 * padding);
  const rv = clampNum(hw / 8, 0, 1);
  return { hx, hy, hw, hh, rv };
}

export function buildScrimClipPath(
  vw: number,
  vh: number,
  hx: number,
  hy: number,
  hw: number,
  hh: number,
  radius = SPOTLIGHT_RADIUS
): string {
  return `path(evenodd,'M0 0H${vw}V${vh}H0Z ${buildRoundedRectPath(hx, hy, hw, hh, radius)}')`;
}

export interface PlacementInput {
  targetRect: RectBox | null;
  side: GuideCardSide;
  cardWidth: number;
  cardHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  isRtl: boolean;
}

export interface PlacementResult {
  x: number;
  y: number;
  mobileSheetPosition: 'center' | 'bottom' | 'top';
}

export function computeGuideCardPlacement({
  targetRect,
  side,
  cardWidth,
  cardHeight,
  viewportWidth,
  viewportHeight,
  isRtl,
}: PlacementInput): PlacementResult {
  const p = SPOTLIGHT_PADDING;
  const margin = VIEWPORT_CLAMP_MARGIN;

  // Mobile (<768px): full-width bottom sheet that flips to top if it would occlude the target
  if (viewportWidth < MOBILE_BREAKPOINT_PX) {
    const mobileMargin = 12;
    const sheetX = mobileMargin;
    const clampedSheetH = Math.min(cardHeight || 340, viewportHeight - mobileMargin * 2);
    const bottomY = Math.max(mobileMargin, viewportHeight - clampedSheetH - mobileMargin);

    if (!targetRect) {
      return {
        x: sheetX,
        y: bottomY,
        mobileSheetPosition: 'bottom',
      };
    }

    const targetCenterY = (targetRect.t + targetRect.b) / 2;
    const wouldCoverBottom = targetRect.b + p > bottomY;
    if (wouldCoverBottom && targetCenterY > viewportHeight * 0.45) {
      return {
        x: sheetX,
        y: mobileMargin,
        mobileSheetPosition: 'top',
      };
    }

    return {
      x: sheetX,
      y: bottomY,
      mobileSheetPosition: 'bottom',
    };
  }

  // Desktop placement: mirrors REFERENCE_HTML exact gaps (+24 right/left, +20 below) + RTL logical flip
  const cw = Math.min(cardWidth || DESKTOP_MODAL_WIDTH, viewportWidth - margin * 2);
  const ch = cardHeight || 260;

  if (!targetRect || !side) {
    const x = viewportWidth / 2 - cw / 2;
    const y = viewportHeight / 2 - ch / 2;
    return {
      x: clampNum(x, margin, Math.max(margin, viewportWidth - cw - margin)),
      y: clampNum(y, margin, Math.max(margin, viewportHeight - ch - margin)),
      mobileSheetPosition: 'center',
    };
  }

  // Effective logical horizontal side flip in RTL ('r' <-> 'l', 'bl' <-> 'br')
  let resolvedSide = side;
  if (isRtl) {
    if (side === 'r') resolvedSide = 'l';
    else if (side === 'l') resolvedSide = 'r';
    else if (side === 'bl') resolvedSide = 'br';
    else if (side === 'br') resolvedSide = 'bl';
  }

  let x: number;
  let y: number;

  if (resolvedSide === 'r') {
    x = targetRect.r + p + 24;
    y = targetRect.t;
    // Flip to left if target is too close to the right edge for the card to fit cleanly
    if (x + cw + margin > viewportWidth && targetRect.l - p - 24 - cw >= margin) {
      x = targetRect.l - cw - p - 24;
    }
  } else if (resolvedSide === 'l') {
    x = targetRect.l - cw - p - 24;
    y = targetRect.t;
    if (x < margin && targetRect.r + p + 24 + cw + margin <= viewportWidth) {
      x = targetRect.r + p + 24;
    }
  } else if (resolvedSide === 'b') {
    x = targetRect.l;
    y = targetRect.b + p + 20;
    if (y + ch + margin > viewportHeight && targetRect.t - p - 20 - ch >= margin) {
      y = targetRect.t - ch - p - 20;
    }
  } else if (resolvedSide === 'br') {
    x = targetRect.l;
    y = targetRect.b + p + 20;
    if (y + ch + margin > viewportHeight && targetRect.t - p - 20 - ch >= margin) {
      y = targetRect.t - ch - p - 20;
    }
  } else {
    // 'bl': align right edge with target right edge, sit below target
    x = targetRect.r - cw;
    y = targetRect.b + p + 20;
    if (y + ch + margin > viewportHeight && targetRect.t - p - 20 - ch >= margin) {
      y = targetRect.t - ch - p - 20;
    }
  }

  return {
    x: clampNum(x, margin, Math.max(margin, viewportWidth - cw - margin)),
    y: clampNum(y, margin, Math.max(margin, viewportHeight - ch - margin)),
    mobileSheetPosition: 'center',
  };
}
