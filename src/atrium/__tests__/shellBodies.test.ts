(globalThis as any).requestAnimationFrame = () => 1;
(globalThis as any).cancelAnimationFrame = () => {};

import { describe, it, expect, beforeEach } from 'vitest';
import {
  SidebarBody,
  BarBody,
  SidebarHoverBody,
  SidebarActiveBody,
  SIDEBAR_SPRING_K,
  SIDEBAR_SPRING_Z,
  SHELL_SPRING_K,
  SHELL_SPRING_Z,
} from '../components/Shell/shellBodies';
import { __resetMotionEnvForTests } from '../motion/env';

beforeEach(() => {
  __resetMotionEnvForTests();
});

const mockNode = (extra: object = {}): any => {
  const attrs: Record<string, string> = {};
  const props: Record<string, string> = {};
  const style: any = {
    setProperty: (k: string, v: string) => { props[k] = v; },
    removeProperty: (k: string) => { delete props[k]; },
    getPropertyValue: (k: string) => props[k] || '',
    transform: '',
    opacity: '',
    visibility: '',
    height: '',
  };
  return {
    attrs,
    style,
    isConnected: true,
    setAttribute: (k: string, v: string) => { attrs[k] = v; },
    removeAttribute: (k: string) => { delete attrs[k]; },
    hasAttribute: (k: string) => k in attrs,
    ...extra,
  };
};

(globalThis as any).getComputedStyle = (el: any) => ({
  direction: 'ltr',
  getPropertyValue: (k: string) =>
    el.style?.getPropertyValue?.(k) || (k === '--atr-rail' ? '60px' : k === '--atr-rail-open' ? '236px' : ''),
});

describe('shellBodies', () => {
  describe('zero-bounce pure smooth deceleration tuning', () => {
    it('glides SidebarBody (k=2400, z=1) monotonically to target in ~180ms with zero overshoot', () => {
      expect(SIDEBAR_SPRING_K).toBe(2400);
      expect(SIDEBAR_SPRING_Z).toBe(1);

      const sbRoot = mockNode();
      const sb = new SidebarBody(sbRoot, false);

      sb.setOpen(true);
      expect(sbRoot.hasAttribute('data-sb-moving')).toBe(true);

      let maxOpen = 0;
      let prevOpen = 0;
      let settleFrames = -1;
      for (let i = 1; i <= 30; i++) {
        sb.step(1 / 60);
        sb.render();
        const openVal = parseFloat(sbRoot.style.getPropertyValue('--open'));
        expect(openVal).toBeGreaterThanOrEqual(prevOpen - 1e-6);
        prevOpen = openVal;
        if (openVal > maxOpen) maxOpen = openVal;
        if (settleFrames === -1 && sb.settled()) {
          settleFrames = i;
        }
      }

      // Strictly bounded in [0, 1] with zero overshoot and settles in ~180ms (<= 18 frames @ 60fps)
      expect(maxOpen).toBeLessThanOrEqual(1);
      expect(maxOpen).toBeGreaterThan(0.99);
      expect(settleFrames).toBeGreaterThan(0);
      expect(settleFrames).toBeLessThanOrEqual(18);
      expect(sb.settled()).toBe(true);

      sb.onSleep();
      expect(sbRoot.hasAttribute('data-sb-moving')).toBe(false);
      sb.dispose();
    });

    it('glides BarBody (k=260, z=1) smoothly without overshoot on bar & mainFrame', () => {
      expect(SHELL_SPRING_K).toBe(260);
      expect(SHELL_SPRING_Z).toBe(1);

      const bar = mockNode();
      const mainFrame = mockNode();
      const barRoot = mockNode();

      const barBody = new BarBody(bar, mainFrame, barRoot, false);
      barBody.H = 72;
      barBody.setHidden(true);

      let prevY = 0;
      for (let i = 1; i <= 120; i++) {
        barBody.step(1 / 60);
        barBody.render();
        const match = bar.style.transform.match(/translate3d\(0,([-\d.]+)px,0\)/);
        expect(match).not.toBeNull();
        const y = parseFloat(match![1]);
        expect(y).toBeLessThanOrEqual(prevY + 1e-6);
        expect(y).toBeGreaterThanOrEqual(-72);
        prevY = y;
      }

      expect(barBody.settled()).toBe(true);
      barBody.dispose();
    });

    it('glides BarBody Focus Mode (sidebar + topbar) cleanly in LTR & RTL and drops main transform on settle', () => {
      const bar = mockNode();
      const side = mockNode();
      const mainFrame = mockNode();
      const root = mockNode();

      const barBody = new BarBody(bar, mainFrame, root, false, false, side);
      barBody.H = 72;
      barBody.W = 84;
      barBody.isRtl = false;

      barBody.setShellState(true, true);
      barBody.render();

      // At frame 0 in LTR, mainFrame starts offset (+84, +72) to match pre-collapse rect with 0 visual jump
      expect(mainFrame.style.transform).toBe('translate3d(84px,72px,0)');
      expect(side.style.transform).toBe('translate3d(0px,0,0)');
      expect(side.style.opacity).toBe('1');

      for (let i = 1; i <= 120; i++) {
        barBody.step(1 / 60);
      }
      barBody.render();
      expect(barBody.settled()).toBe(true);

      barBody.onSleep();
      expect(mainFrame.style.transform).toBe('');
      expect(bar.style.transform).toBe('translate3d(0,-72px,0)');
      expect(side.style.transform).toBe('translate3d(-84px,0,0)');
      expect(side.style.opacity).toBe('0');
      expect(root.hasAttribute('data-settled')).toBe(true);

      // In RTL, sidebar slides right (+W) and mainFrame left edge stays unshifted horizontally (tx = 0)
      barBody.isRtl = true;
      barBody.setShellState(false, false);
      barBody.render();
      expect(mainFrame.style.transform).toBe('translate3d(0px,-72px,0)'.replace('0px,-72px', '0,-72px'));

      for (let i = 1; i <= 120; i++) {
        barBody.step(1 / 60);
      }
      barBody.snap();
      barBody.render();
      barBody.onSleep();
      expect(mainFrame.style.transform).toBe('');
      expect(side.style.transform).toBe('');
      expect(side.style.opacity).toBe('');
      barBody.dispose();
    });
  });

  describe('SidebarBody', () => {
    it('initializes to 0 (rail) or 1 (expanded) and updates --open', () => {
      const root = mockNode();
      const body = new SidebarBody(root, false);
      expect(body.target).toBe(0);
      body.snap();
      body.render();
      expect(root.style.getPropertyValue('--open')).toBe('0');

      body.setOpen(true);
      expect(body.target).toBe(1);
      for (let i = 0; i < 20; i++) body.step(1 / 60);
      body.render();
      const val = parseFloat(root.style.getPropertyValue('--open'));
      expect(val).toBeGreaterThan(0.99);
      body.dispose();
    });
  });


  describe('SidebarHoverBody', () => {
    it('appears at hovered row without flying in from 0, tracks pointer, stretches and fades out', () => {
      const hl = mockNode();

      const hover = new SidebarHoverBody(hl);
      expect(hover.hover).toBeNull();

      // First hover on row at y=120px, height 40px
      hover.setHover([120, 40]);
      // Snap position on first entry
      expect(hover.hy.x).toBe(120);
      expect(hover.hh.x).toBe(40);

      hover.step(1 / 60);
      hover.render();
      expect(hl.style.visibility).toBe('visible');
      expect(parseFloat(hl.style.opacity)).toBeGreaterThan(0);

      // Move to next row at y=166px
      hover.setHover([166, 40]);
      for (let i = 0; i < 60; i++) hover.step(1 / 60);
      hover.render();
      expect(hover.hy.x).toBeCloseTo(166, 1);

      // Pointer leaves
      hover.setHover(null);
      for (let i = 0; i < 60; i++) hover.step(1 / 60);
      hover.render();
      expect(parseFloat(hl.style.opacity)).toBeCloseTo(0, 2);

      hover.onSleep();
      expect(hl.style.visibility).toBe('hidden');

      hover.dispose();
    });
  });

  describe('SidebarActiveBody', () => {
    it('stretches leading edge ahead of trailing edge via GPU scaleY transform when moving down and up', () => {
      const list = mockNode();
      const blob = mockNode({ offsetHeight: 40, style: { ...mockNode().style, willChange: '' } });
      const opts = [0, 1, 2, 3].map((i) =>
        mockNode({
          offsetParent: list,
          offsetTop: 4 + i * 47,
          offsetHeight: 40,
        }),
      );

      const active = new SidebarActiveBody(list, blob, opts);
      active.measure();
      active.setIndex(0, false);

      expect(active.index).toBe(0);
      expect(blob.style.opacity).toBe('1');
      expect(blob.style.transform).toBe('translate3d(0,4px,0)');

      // Move down from index 0 (top=4) to index 3 (top=145, bottom=185)
      active.setIndex(3, true);
      expect(active.B.k).toBe(700); // leading bottom edge stiffer
      expect(active.T.k).toBe(480); // trailing top edge looser

      for (let i = 0; i < 4; i++) active.step(1 / 60);
      active.render();
      // During downward flight, blob stretches via scaleY > 1.1 on GPU without mutating layout height
      const downMatch = blob.style.transform.match(/scaleY\(([0-9.]+)\)/);
      expect(downMatch).not.toBeNull();
      expect(parseFloat(downMatch![1])).toBeGreaterThan(1.1);
      expect(blob.style.height).toBe('');

      // Settle cleanly at index 3
      for (let i = 0; i < 120; i++) active.step(1 / 60);
      expect(active.settled()).toBe(true);
      active.snap();
      active.render();
      active.onSleep();

      expect(blob.style.transform).toBe('translate3d(0,145px,0)');
      expect(blob.style.willChange).toBe('');

      // Move back up from index 3 to index 0
      active.setIndex(0, true);
      expect(active.T.k).toBe(700); // leading top edge stiffer
      expect(active.B.k).toBe(480); // trailing bottom edge looser

      for (let i = 0; i < 4; i++) active.step(1 / 60);
      active.render();
      const upMatch = blob.style.transform.match(/scaleY\(([0-9.]+)\)/);
      expect(upMatch).not.toBeNull();
      expect(parseFloat(upMatch![1])).toBeGreaterThan(1.1);

      active.dispose();
    });
  });
});

