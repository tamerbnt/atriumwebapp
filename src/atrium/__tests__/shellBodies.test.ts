(globalThis as any).requestAnimationFrame = () => 1;
(globalThis as any).cancelAnimationFrame = () => {};

import { describe, it, expect, beforeEach } from 'vitest';
import {
  SidebarBody,
  PushBody,
  BarBody,
  SidebarHoverBody,
  SidebarActiveBody,
  SHELL_SPRING_K,
  SHELL_SPRING_Z,
} from '../components/Shell/shellBodies';
import { __resetMotionEnvForTests } from '../motion/env';
import {
  isShellMotionActive,
  onShellMotionSettled,
  __resetShellGateForTests,
} from '../motion/shellGate';

beforeEach(() => {
  __resetMotionEnvForTests();
  __resetShellGateForTests();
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

const createPushHarness = (dir: 'ltr' | 'rtl' = 'ltr') => {
  const root = mockNode();
  root.style.setProperty('--atr-rail', '68px');
  root.style.setProperty('--atr-rail-open', '244px');
  root.style.setProperty('--atr-r-bar', '27px');
  root.style.setProperty('--r-app', '40px');
  root.dir = dir;

  const barLeft = mockNode();
  const barCenter = mockNode();
  const barRight = mockNode();
  const barBg = mockNode();
  const bar = mockNode({
    querySelector: (sel: string) => {
      if (sel === '[data-topbar-left]') return barLeft;
      if (sel === '[data-topbar-center]') return barCenter;
      if (sel === '[data-topbar-right]') return barRight;
      return null;
    },
  });
  const content = mockNode();
  const mainFrame = mockNode();
  const mainBg = mockNode();
  const mainViewport = mockNode();
  const mainInner = mockNode();

  return {
    root,
    content,
    bar,
    barBg,
    barLeft,
    barCenter,
    barRight,
    mainFrame,
    mainBg,
    mainViewport,
    mainInner,
    els: { bar, barBg, mainFrame, mainBg, mainViewport, mainInner },
  };
};

describe('shellBodies', () => {
  describe('critically damped smooth-cushion shell tuning & lockstep coherence', () => {
    it('shares critically damped smooth-cushion preset (k=260, z=1) with zero bounce and lockstep motion across SidebarBody, PushBody, and BarBody', () => {
      expect(SHELL_SPRING_K).toBe(260);
      expect(SHELL_SPRING_Z).toBe(1);

      const sbRoot = mockNode();
      const h = createPushHarness('ltr');
      const barRoot = mockNode();

      const sb = new SidebarBody(sbRoot, false);
      const push = new PushBody(h.content, h.root, false, h.els);
      const barBody = new BarBody(h.bar, h.mainFrame, barRoot, false);
      barBody.H = 72;

      sb.setOpen(true);
      push.setOpen(true);
      barBody.setHidden(true);

      let maxOpen = 0;
      let prevOpen = 0;
      for (let i = 1; i <= 120; i++) {
        sb.step(1 / 60);
        push.step(1 / 60);
        barBody.step(1 / 60);
        sb.render();
        push.render();
        barBody.render();

        const openVal = parseFloat(sbRoot.style.getPropertyValue('--open'));
        expect(openVal).toBeGreaterThanOrEqual(prevOpen - 1e-6);
        prevOpen = openVal;
        if (openVal > maxOpen) {
          maxOpen = openVal;
        }

        // Verify frame-by-frame coherence between SidebarBody (--open) and PushBody (clipPath)
        const pClamped = Math.max(0, Math.min(1, openVal));
        const expectedClip = Math.round(pClamped * 176 * 1000) / 1000;
        const clipMatch = h.mainBg.style.clipPath.match(/inset\(0 ([\d.]+)px 0 ([\d.]+)px round 40px\)/);
        expect(clipMatch).not.toBeNull();
        expect(Math.abs(parseFloat(clipMatch![2]) - expectedClip)).toBeLessThan(0.25);

        // Inner content and topbar never translate horizontally (zero rightward shove)
        expect(h.mainInner.style.transform).toBe('');
        expect(h.barLeft.style.transform).toBe('');
        expect(h.barCenter.style.transform).toBe('');
        expect(h.barRight.style.transform).toBe('');
        // PushBody never clobbers content or BarBody transforms on bar / mainFrame
        expect(h.content.style.transform).toBe('');

        // Verify BarBody moves synchronously at the exact same spring progress on bar & mainFrame
        const expectedBarY = Math.round(-openVal * 72 * 1000) / 1000;
        const actualBarMatch = h.bar.style.transform.match(/translate3d\(0,([-\d.]+)px,0\)/);
        expect(actualBarMatch).not.toBeNull();
        expect(Math.abs(parseFloat(actualBarMatch![1]) - expectedBarY)).toBeLessThan(0.25);
      }

      // Strictly bounded in [0, 1] with zero overshoot / bounce-back
      expect(maxOpen).toBeLessThanOrEqual(1);
      expect(maxOpen).toBeGreaterThan(0.99);

      expect(sb.settled()).toBe(true);
      expect(push.settled()).toBe(true);
      expect(barBody.settled()).toBe(true);

      sb.dispose();
      push.dispose();
      barBody.dispose();
    });

    it('ref-counts active shell bodies in shellGate and fires settled callback only when all sleep or dispose', () => {
      const sbRoot = mockNode();
      const h = createPushHarness('ltr');
      const barRoot = mockNode();

      const sb = new SidebarBody(sbRoot, false);
      const push = new PushBody(h.content, h.root, false, h.els);
      const barBody = new BarBody(h.bar, h.mainFrame, barRoot, false);

      let settledCalls = 0;
      const unsub = onShellMotionSettled(() => {
        settledCalls++;
      });

      expect(isShellMotionActive()).toBe(false);

      // Start sidebar + push simultaneously
      sb.setOpen(true);
      push.setOpen(true);
      expect(isShellMotionActive()).toBe(true);

      // Also start bar mid-flight
      barBody.setHidden(true);
      expect(isShellMotionActive()).toBe(true);

      // Sleeping sb & push alone must NOT drop the gate while barBody is still active
      sb.onSleep();
      push.onSleep();
      expect(isShellMotionActive()).toBe(true);
      expect(settledCalls).toBe(0);

      // Sleeping the final active body drops the gate and notifies once
      barBody.onSleep();
      expect(isShellMotionActive()).toBe(false);
      expect(settledCalls).toBe(1);

      // Unmounting mid-flight via dispose() also cleans up the gate safely
      push.setOpen(false);
      expect(isShellMotionActive()).toBe(true);
      push.dispose();
      expect(isShellMotionActive()).toBe(false);
      expect(settledCalls).toBe(2);

      unsub();
      sb.dispose();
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
      // step forward
      for (let i = 0; i < 60; i++) body.step(1 / 60);
      body.render();
      const val = parseFloat(root.style.getPropertyValue('--open'));
      expect(val).toBeGreaterThan(0.9);
      body.dispose();
    });
  });

  describe('PushBody', () => {
    it('keeps outer surfaces and inner content right-pinned on expand with zero bounce or horizontal shove, and clears styles on sleep', () => {
      const h = createPushHarness('ltr');
      const push = new PushBody(h.content, h.root, false, h.els);
      push.measure();
      expect(push.W).toBe(176);

      // Start expansion: at target=1 and p=0, barBg/mainBg extend left (0px left clip), inner content stays pinned
      push.setOpen(true);
      push.render();
      expect(h.root.attrs['data-push-dir']).toBe('expand');
      expect(h.root.style.getPropertyValue('--push-w')).toBe('176px');
      expect(h.mainBg.style.clipPath).toBe('inset(0 0px 0 0px round 40px)');
      expect(h.barBg.style.clipPath).toBe('inset(0 0px 0 0px round 27px)');
      expect(h.mainInner.style.transform).toBe('');
      expect(h.barLeft.style.transform).toBe('');
      expect(h.barCenter.style.transform).toBe('');
      expect(h.barRight.style.transform).toBe('');

      // Throughout expand, leftClip stays monotonically in [0, 176] and mainInner never translates or clips
      let prevClip = 0;
      for (let i = 0; i < 120; i++) {
        push.step(1 / 60);
        push.render();
        const match = h.mainBg.style.clipPath.match(/inset\(0 [\d.]+px 0 ([\d.]+)px round 40px\)/);
        expect(match).not.toBeNull();
        const clipVal = parseFloat(match![1]);
        expect(clipVal).toBeGreaterThanOrEqual(prevClip - 1e-6);
        expect(clipVal).toBeLessThanOrEqual(176);
        prevClip = clipVal;
        expect(h.mainInner.style.clipPath).toBe('');
        expect(h.mainInner.style.transform).toBe('');
      }
      expect(push.settled()).toBe(true);

      push.onSleep();
      expect(h.root.hasAttribute('data-push-dir')).toBe(false);
      expect(h.root.hasAttribute('data-push-settled')).toBe(true);
      expect(h.mainBg.style.clipPath).toBe('');
      expect(h.barBg.style.clipPath).toBe('');
      expect(h.mainInner.style.transform).toBe('');
      expect(h.mainInner.style.clipPath).toBe('');
      expect(h.barLeft.style.transform).toBe('');
      expect(h.barLeft.style.clipPath).toBe('');
      expect(h.barCenter.style.transform).toBe('');

      push.dispose();
    });

    it('clips mainViewport and barLeft cleanly on collapse without shoving content right, and supports RTL mirroring', () => {
      const h = createPushHarness('ltr');
      const push = new PushBody(h.content, h.root, true, h.els);
      push.measure();
      push.snap();
      push.onSleep();

      // Start collapse: at p=1, 176px left edge is clipped while content stays right-pinned (no +176px translate)
      push.setOpen(false);
      push.render();
      expect(h.root.attrs['data-push-dir']).toBe('collapse');
      expect(h.mainBg.style.clipPath).toBe('inset(0 0px 0 176px round 40px)');
      expect(h.mainViewport.style.clipPath).toBe('inset(0 0px 0 176px round 40px)');
      expect(h.barLeft.style.clipPath).toBe('inset(0 0px 0 160px round 0px)');
      expect(h.mainInner.style.transform).toBe('');
      expect(h.barLeft.style.transform).toBe('');

      for (let i = 0; i < 120; i++) {
        push.step(1 / 60);
        push.render();
        const match = h.mainBg.style.clipPath.match(/inset\(0 ([\d.]+)px 0 ([\d.]+)px round 40px\)/);
        expect(match).not.toBeNull();
        expect(parseFloat(match![2])).toBeGreaterThanOrEqual(0);
        expect(parseFloat(match![2])).toBeLessThanOrEqual(176);
        expect(h.mainInner.style.transform).toBe('');
      }
      expect(push.settled()).toBe(true);
      push.onSleep();
      expect(h.mainViewport.style.clipPath).toBe('');
      expect(h.barLeft.style.clipPath).toBe('');
      push.dispose();

      // Verify RTL mirroring
      const rtl = createPushHarness('rtl');
      const prevComputed = (globalThis as any).getComputedStyle;
      (globalThis as any).getComputedStyle = (el: any) => ({
        direction: el.dir || 'ltr',
        getPropertyValue: (k: string) =>
          el.style?.getPropertyValue?.(k) || (k === '--atr-rail' ? '68px' : k === '--atr-rail-open' ? '244px' : ''),
      });
      try {
        const rtlPush = new PushBody(rtl.content, rtl.root, true, rtl.els);
        rtlPush.snap();
        rtlPush.setOpen(false);
        rtlPush.render();
        expect(rtl.mainBg.style.clipPath).toBe('inset(0 176px 0 0px round 40px)');
        expect(rtl.barLeft.style.clipPath).toBe('inset(0 160px 0 0px round 0px)');
        expect(rtl.mainInner.style.transform).toBe('');
        rtlPush.dispose();
      } finally {
        (globalThis as any).getComputedStyle = prevComputed;
      }
    });

    it('reverses smoothly mid-flight without discontinuity', () => {
      const h = createPushHarness('ltr');
      const push = new PushBody(h.content, h.root, false, h.els);
      push.setOpen(true);
      for (let i = 0; i < 10; i++) push.step(1 / 60);
      push.render();
      const midClipMatch = h.mainBg.style.clipPath.match(/inset\(0 [\d.]+px 0 ([\d.]+)px/);
      const midClipBefore = parseFloat(midClipMatch![1]);

      // Reverse mid-flight to collapse
      push.setOpen(false);
      push.render();
      expect(h.root.attrs['data-push-dir']).toBe('collapse');
      const midClipAfterMatch = h.mainBg.style.clipPath.match(/inset\(0 [\d.]+px 0 ([\d.]+)px/);
      const midClipAfter = parseFloat(midClipAfterMatch![1]);
      expect(Math.abs(midClipAfter - midClipBefore)).toBeLessThan(0.01);

      push.dispose();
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

