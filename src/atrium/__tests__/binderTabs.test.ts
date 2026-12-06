import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { BinderTabsController, BINDER_PY, BINDER_TOP0 } from '../../components/ui/live/binderPhysics';

function makeMockEl(left = 0, width = 100, height = BINDER_PY) {
  const attrs: Record<string, string> = {};
  const style: Record<string, string> = { transform: '', opacity: '', clipPath: '', willChange: '' };
  return {
    offsetWidth: width,
    offsetHeight: height,
    isConnected: true,
    style,
    setAttribute(k: string, v: string) {
      attrs[k] = v;
    },
    getAttribute(k: string) {
      return attrs[k];
    },
    getBoundingClientRect() {
      return { left, top: 0, width, height, right: left + width, bottom: height };
    },
  } as unknown as HTMLElement;
}

describe('14 · Binder Liquid Drawer Tabs Physics & Architecture', () => {
  it('stretches leading edge, compresses tab height mid-flight, ripples 56 wave nodes, wraps full content height, and settles cleanly', () => {
    const fullH = 460;
    const wrap = makeMockEl(0, 500, fullH);
    const svg = makeMockEl(0, 500, fullH) as unknown as SVGSVGElement;
    const bodyPath = makeMockEl(0, 500, fullH) as unknown as SVGPathElement;
    const lyA = makeMockEl(0, 500, BINDER_PY);
    const lyB = makeMockEl(0, 500, BINDER_PY);
    const lyC = makeMockEl(0, 500, BINDER_PY);
    const panelEl = makeMockEl(0, 460, 400);

    const tA = [makeMockEl(32, 110), makeMockEl(148, 120), makeMockEl(278, 130)];
    const tB = [makeMockEl(32, 110), makeMockEl(148, 120), makeMockEl(278, 130)];
    const tC = [
      makeMockEl(32, 110) as unknown as HTMLButtonElement,
      makeMockEl(148, 120) as unknown as HTMLButtonElement,
      makeMockEl(278, 130) as unknown as HTMLButtonElement,
    ];

    const ctrl = new BinderTabsController(wrap, svg, bodyPath, lyA, lyB, lyC, 0);
    ctrl.setPanelElement(panelEl);
    ctrl.bindLayers(tA, tB, tC);
    ctrl.syncImmediate();

    const initialPath = bodyPath.getAttribute('d');
    expect(initialPath).toBeTruthy();
    expect(initialPath!.startsWith('M16 ')).toBe(true);
    expect(initialPath!.includes(`H16A16 16 0 0 1 0 ${fullH - 16}`)).toBe(true);
    expect(initialPath!.endsWith('Z')).toBe(true);
    expect(svg.getAttribute('height')).toBe(String(fullH));
    expect(lyB.style.clipPath).toContain("path('M16 ");
    expect(lyA.style.clipPath).toContain(`path(evenodd,'M0 -8H500V${fullH + 8}H0Z`);

    // Hover anticipation pull on tab 2 shifts right target toward tab 2
    ctrl.setHover(2);
    for (let i = 0; i < 40; i++) ctrl.tick(1 / 240);
    ctrl.draw();
    expect(ctrl.settled()).toBe(false);

    // Switch from tab 0 to tab 2 (dir = +1)
    ctrl.setHover(-1);
    ctrl.setIndex(2, true);
    expect(ctrl.dir).toBe(1);

    let sawStretchCrouch = false;
    let sawPanelShift = false;
    let sawWaveRipple = false;
    let sawLiftBounce = false;

    for (let step = 0; step < 360; step++) {
      ctrl.tick(1 / 240);
      ctrl.draw();

      const d = bodyPath.getAttribute('d') || '';
      const ttMatch = d.match(/A9 9 0 0 1 [\d.]+ ([\d.]+)/);
      if (ttMatch) {
        const tt = Number(ttMatch[1]);
        if (tt > BINDER_TOP0 + 4) sawStretchCrouch = true;
      }

      if (panelEl.style.transform.includes('translate3d(') && panelEl.style.opacity !== '') {
        sawPanelShift = true;
      }

      if (tA[2].style.transform.includes('translate3d(')) {
        sawLiftBounce = true;
      }

      if (d.includes(` ${BINDER_PY}.`) || /L[\d.]+ (4[0-5]\.|4[7-9]\.|5[0-3]\.)/.test(d)) {
        sawWaveRipple = true;
      }
    }

    expect(sawStretchCrouch).toBe(true);
    expect(sawPanelShift).toBe(true);
    expect(sawLiftBounce).toBe(true);
    expect(sawWaveRipple).toBe(true);

    // Must settle smoothly within 1.5s of simulated time
    for (let step = 0; step < 360 && !ctrl.settled(); step++) {
      ctrl.tick(1 / 240);
      ctrl.draw();
    }
    expect(ctrl.settled()).toBe(true);

    ctrl.snap();
    ctrl.draw();
    expect(panelEl.style.transform).toBe('');
    expect(panelEl.style.opacity).toBe('');
    ctrl.dispose();
  });

  it('wires BinderTabs exclusively into slide-in drawers while keeping BeadTabs untouched elsewhere', () => {
    const kineticDrawer = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/ui/kinetic/KineticSlideOverInspector.tsx'),
      'utf8'
    );
    const memberDrawer = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/screens/membership/MemberSlideOverInspector.tsx'),
      'utf8'
    );
    const otherTabsScreen = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/common/workspace/WorkspaceScreen.tsx'),
      'utf8'
    );

    const indexCss = fs.readFileSync(
      path.resolve(process.cwd(), 'src/index.css'),
      'utf8'
    );

    expect(kineticDrawer).toContain('<BinderTabs');
    expect(kineticDrawer).not.toContain('BeadTabs');
    expect(kineticDrawer).toContain('data-binder-panel=');
    expect(kineticDrawer).toContain('data-binder-motion={binderMotion}');
    expect(kineticDrawer).not.toContain('className="pf ');
    expect(kineticDrawer).toContain('atr-binder-fab-del');
    expect(kineticDrawer).toContain('floatingAction={floatingDeleteNode}');

    expect(memberDrawer).toContain('<BinderTabs');
    expect(memberDrawer).not.toContain('BeadTabs');
    expect(memberDrawer).toContain('data-binder-panel="true"');
    expect(memberDrawer).toContain('data-binder-motion={binderMotion}');
    expect(memberDrawer).not.toContain('className="pf ');
    expect(memberDrawer).toContain('atr-binder-fab-del');
    expect(memberDrawer).toContain('floatingAction={');

    // Only suppress vertical section entrance during tab switches; keep account-switch entrance active
    expect(indexCss).toContain(".pb[data-binder-panel='true'][data-binder-motion='tab'] section");
    expect(indexCss).not.toContain(".pb[data-binder-panel='true'] section {");

    // Page-level tabs remain BeadTabs
    expect(otherTabsScreen).toContain('<BeadTabs');
  });
});
