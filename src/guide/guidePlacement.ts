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

function overlapArea(a: RectBox, b: RectBox): number {
  const ix = Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l));
  const iy = Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
  return ix * iy;
}

function candidateCoords(
  candidateSide: 'r' | 'l' | 'b' | 't' | 'bl' | 'br' | 'tr' | 'tl',
  targetRect: RectBox,
  cw: number,
  ch: number,
  vw: number,
  vh: number,
  margin: number
): { x: number; y: number } {
  const p = SPOTLIGHT_PADDING;
  let x = margin;
  let y = margin;

  switch (candidateSide) {
    case 'r':
      x = targetRect.r + p + 24;
      y = targetRect.t;
      break;
    case 'l':
      x = targetRect.l - cw - p - 24;
      y = targetRect.t;
      break;
    case 'b':
    case 'br':
      x = targetRect.l;
      y = targetRect.b + p + 20;
      break;
    case 'bl':
      x = targetRect.r - cw;
      y = targetRect.b + p + 20;
      break;
    case 't':
    case 'tl':
      x = targetRect.l;
      y = targetRect.t - ch - p - 20;
      break;
    case 'tr':
      x = targetRect.r - cw;
      y = targetRect.t - ch - p - 20;
      break;
  }

  return {
    x: clampNum(x, margin, Math.max(margin, vw - cw - margin)),
    y: clampNum(y, margin, Math.max(margin, vh - ch - margin)),
  };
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

  // Mobile (<768px): compact sheet that compares actual overlap at bottom vs top
  if (viewportWidth < MOBILE_BREAKPOINT_PX) {
    const mobileMargin = 12;
    const sheetX = mobileMargin;
    const clampedSheetW = Math.max(0, viewportWidth - mobileMargin * 2);
    const clampedSheetH = Math.min(cardHeight || 300, viewportHeight - mobileMargin * 2);
    const bottomY = Math.max(mobileMargin, viewportHeight - clampedSheetH - mobileMargin);

    if (!targetRect) {
      return {
        x: sheetX,
        y: bottomY,
        mobileSheetPosition: 'bottom',
      };
    }

    const paddedTarget: RectBox = {
      l: targetRect.l - p,
      t: targetRect.t - p,
      r: targetRect.r + p,
      b: targetRect.b + p,
    };
    const bottomBox: RectBox = {
      l: sheetX,
      t: bottomY,
      r: sheetX + clampedSheetW,
      b: bottomY + clampedSheetH,
    };
    const topBox: RectBox = {
      l: sheetX,
      t: mobileMargin,
      r: sheetX + clampedSheetW,
      b: mobileMargin + clampedSheetH,
    };

    const bottomOverlap = overlapArea(bottomBox, paddedTarget);
    const topOverlap = overlapArea(topBox, paddedTarget);

    if (bottomOverlap > 0 && topOverlap < bottomOverlap) {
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

  // Desktop placement (>=768px)
  const cw = Math.min(cardWidth || DESKTOP_MODAL_WIDTH, viewportWidth - margin * 2);
  const ch = Math.min(cardHeight || 280, viewportHeight - margin * 2);

  if (!targetRect || !side) {
    const x = viewportWidth / 2 - cw / 2;
    const y = viewportHeight / 2 - ch / 2;
    return {
      x: clampNum(x, margin, Math.max(margin, viewportWidth - cw - margin)),
      y: clampNum(y, margin, Math.max(margin, viewportHeight - ch - margin)),
      mobileSheetPosition: 'center',
    };
  }

  const paddedHole: RectBox = {
    l: targetRect.l - p - 12,
    t: targetRect.t - p - 12,
    r: targetRect.r + p + 12,
    b: targetRect.b + p + 12,
  };

  type SideKey = 'r' | 'l' | 'b' | 't' | 'bl' | 'br' | 'tr' | 'tl';

  const baseOrder: SideKey[] = isRtl
    ? ['b', 'br', 't', 'tr', 'l', 'r', 'bl', 'tl']
    : ['bl', 'b', 'tr', 't', 'r', 'l', 'br', 'tl'];

  let candidateOrder: SideKey[];

  if (side === 'auto') {
    candidateOrder = baseOrder;
  } else {
    // Logical horizontal flip in RTL ('r' <-> 'l', 'bl' <-> 'br')
    let resolvedSide: SideKey = side;
    if (isRtl) {
      if (side === 'r') resolvedSide = 'l';
      else if (side === 'l') resolvedSide = 'r';
      else if (side === 'bl') resolvedSide = 'br';
      else if (side === 'br') resolvedSide = 'bl';
    }

    const oppositeMap: Record<SideKey, SideKey[]> = {
      r: ['r', 'l', 'b', 't', 'br', 'tr', 'bl', 'tl'],
      l: ['l', 'r', 'b', 't', 'bl', 'tl', 'br', 'tr'],
      b: ['b', 't', 'bl', 'br', 'r', 'l', 'tl', 'tr'],
      t: ['t', 'b', 'tl', 'tr', 'r', 'l', 'bl', 'br'],
      bl: ['bl', 'br', 'tl', 'tr', 'b', 't', 'l', 'r'],
      br: ['br', 'bl', 'tr', 'tl', 'b', 't', 'r', 'l'],
      tl: ['tl', 'tr', 'bl', 'br', 't', 'b', 'l', 'r'],
      tr: ['tr', 'tl', 'br', 'bl', 't', 'b', 'r', 'l'],
    };

    candidateOrder = oppositeMap[resolvedSide] ?? [resolvedSide, ...baseOrder];
  }

  let bestCoord = candidateCoords(candidateOrder[0], targetRect, cw, ch, viewportWidth, viewportHeight, margin);
  let bestOverlap = Number.POSITIVE_INFINITY;

  for (const cSide of candidateOrder) {
    const pos = candidateCoords(cSide, targetRect, cw, ch, viewportWidth, viewportHeight, margin);
    const cardBox: RectBox = { l: pos.x, t: pos.y, r: pos.x + cw, b: pos.y + ch };
    const ov = overlapArea(cardBox, paddedHole);
    if (ov === 0) {
      return {
        x: pos.x,
        y: pos.y,
        mobileSheetPosition: 'center',
      };
    }
    if (ov < bestOverlap) {
      bestOverlap = ov;
      bestCoord = pos;
    }

    // For horizontal sides with tall targets, also test aligning card bottom to target bottom
    if ((cSide === 'r' || cSide === 'l') && targetRect.b - ch >= margin) {
      const altY = clampNum(targetRect.b - ch, margin, Math.max(margin, viewportHeight - ch - margin));
      const altBox: RectBox = { l: pos.x, t: altY, r: pos.x + cw, b: altY + ch };
      const altOv = overlapArea(altBox, paddedHole);
      if (altOv === 0) {
        return {
          x: pos.x,
          y: altY,
          mobileSheetPosition: 'center',
        };
      }
      if (altOv < bestOverlap) {
        bestOverlap = altOv;
        bestCoord = { x: pos.x, y: altY };
      }
    }
  }

  return {
    x: bestCoord.x,
    y: bestCoord.y,
    mobileSheetPosition: 'center',
  };
}
