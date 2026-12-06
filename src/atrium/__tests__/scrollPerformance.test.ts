import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { areRowPropsEqual, type KineticRowProps } from '../../components/ui/kinetic/KineticRow';

describe('Scroll Performance & Fluid Physics Verification', () => {
  describe('KineticRow memoization & scroll reconciliation', () => {
    const baseRow = {
      id: 'mem_1',
      title: 'Amina Mansouri',
      subline: 'Pack Annuel · Actif',
      categoryLabel: 'Fitness',
      statusLabel: 'Actif',
      statusVariant: 'active' as const,
      metricPrimary: '340 Jours restants',
      metricSecondary: '12 séances',
      branchName: 'Alger Centre',
      isPinned: false,
    };

    const baseProps: KineticRowProps = {
      row: baseRow,
      viewMode: 'list',
      isSelected: false,
      isOpen: false,
      isExpanded: false,
      isPinned: false,
    };

    it('bails out of re-render when row data has identical values in a new object reference', () => {
      const clonedRow = { ...baseRow };
      const nextProps: KineticRowProps = {
        ...baseProps,
        row: clonedRow, // new object reference, same values
      };

      expect(areRowPropsEqual(baseProps, nextProps)).toBe(true);
    });

    it('triggers re-render when selection, expansion or open state changes', () => {
      expect(areRowPropsEqual(baseProps, { ...baseProps, isSelected: true })).toBe(false);
      expect(areRowPropsEqual(baseProps, { ...baseProps, isOpen: true })).toBe(false);
      expect(areRowPropsEqual(baseProps, { ...baseProps, isExpanded: true })).toBe(false);
      expect(areRowPropsEqual(baseProps, { ...baseProps, isPinned: true })).toBe(false);
      expect(areRowPropsEqual(baseProps, { ...baseProps, viewMode: 'grid' })).toBe(false);
    });

    it('triggers re-render when row fields mutate', () => {
      expect(
        areRowPropsEqual(baseProps, {
          ...baseProps,
          row: { ...baseRow, statusLabel: 'Expiré', statusVariant: 'expired' },
        })
      ).toBe(false);

      expect(
        areRowPropsEqual(baseProps, {
          ...baseProps,
          row: { ...baseRow, metricPrimary: '0 Jours' },
        })
      ).toBe(false);

      expect(
        areRowPropsEqual(baseProps, {
          ...baseProps,
          row: { ...baseRow, title: 'Karim Mansouri' },
        })
      ).toBe(false);
    });
  });

  describe('Global CSS scroll behavior guarantees', () => {
    const indexCssPath = path.resolve(__dirname, '../../index.css');
    const indexCss = fs.readFileSync(indexCssPath, 'utf8');

    it('ensures html has scroll-behavior: auto (no queued wheel tick lag)', () => {
      expect(indexCss).toMatch(/html\s*\{[^}]*scroll-behavior:\s*auto;/);
      expect(indexCss).not.toMatch(/html\s*\{[^}]*scroll-behavior:\s*smooth;/);
    });

    it('ensures scroll containers avoid scroll-behavior: smooth and overscroll traps', () => {
      // Find the physics scroll rule
      const scrollRuleMatch = indexCss.match(
        /\/\* Fluid scroll physics and touch momentum on all scrollable elements \*\/[\s\S]*?\{([^}]+)\}/
      );
      expect(scrollRuleMatch).not.toBeNull();
      const ruleBody = scrollRuleMatch![1];

      expect(ruleBody).toContain('scroll-behavior: auto');
      expect(ruleBody).not.toContain('scroll-behavior: smooth');
      expect(ruleBody).toContain('overscroll-behavior: auto');
      expect(ruleBody).not.toContain('overscroll-behavior: contain');
    });
  });

  describe('KineticCollectionStage scroll attributes', () => {
    const stagePath = path.resolve(__dirname, '../../components/ui/kinetic/KineticCollectionStage.tsx');
    const stageCode = fs.readFileSync(stagePath, 'utf8');

    it('ensures .scr has overscroll-auto and data-no-rubber-band', () => {
      expect(stageCode).toContain('data-no-rubber-band="true"');
      expect(stageCode).toContain('overscroll-auto');
      expect(stageCode).not.toContain('pb-[70px] overscroll-contain');
    });
  });

  describe('Fluid scrollbar event listeners & Deezer-style orange overlay', () => {
    const fluidPath = path.resolve(__dirname, '../../utils/fluidScrollbar.ts');
    const fluidCode = fs.readFileSync(fluidPath, 'utf8');
    const indexCssPath = path.resolve(__dirname, '../../index.css');
    const indexCss = fs.readFileSync(indexCssPath, 'utf8');
    const appShellCssPath = path.resolve(__dirname, '../components/Shell/AppShell.module.css');
    const appShellCss = fs.readFileSync(appShellCssPath, 'utf8');
    const sidebarTsxPath = path.resolve(__dirname, '../components/Shell/Sidebar.tsx');
    const sidebarTsx = fs.readFileSync(sidebarTsxPath, 'utf8');

    it('only listens to real scroll events and avoids wheel/touchmove/hover attribute thrashing', () => {
      expect(fluidCode).toContain("window.addEventListener('scroll', onScrollActivity");
      expect(fluidCode).not.toContain("window.addEventListener('wheel', onScrollActivity");
      expect(fluidCode).not.toContain("window.addEventListener('touchmove', onScrollActivity");
      expect(fluidCode).not.toContain("window.addEventListener('pointerover'");
      expect(fluidCode).not.toContain("classList.add('is-scrolling')");
    });

    it('uses thicker GPU-composited orange accent overlay pills on top of modals and hides native scrollbars globally', () => {
      expect(indexCss).toContain('.atr-sb-rail');
      expect(indexCss).toContain('.atr-sb-thumb');
      expect(indexCss).toContain('.atr-sb-rail-x');
      expect(indexCss).toContain('.atr-sb-thumb-x');
      expect(indexCss).toContain('.atr-sb-glow');
      expect(indexCss).toContain('scrollbar-width: none;');
      expect(indexCss).toContain('var(--pri)');
      expect(indexCss).toContain('var(--pri-h)');

      // Global wildcard hides native Chrome/Firefox scrollbars on CSS modules & modals too
      expect(indexCss).toMatch(/\*\s*,\s*\*::before\s*,\s*\*::after\s*\{[^}]*scrollbar-width:\s*none;/);

      // Host renders above modals (z-[9990]) and NotificationDropdown (z-[99999])
      const hostMatch = indexCss.match(/#atr-sb-host\s*\{([^}]+)\}/);
      expect(hostMatch).not.toBeNull();
      const zMatch = hostMatch![1].match(/z-index:\s*(\d+)/);
      expect(zMatch).not.toBeNull();
      expect(Number(zMatch![1])).toBeGreaterThan(99999);

      // Thicker resting & hover/drag capsule widths (7px -> 10px inside 18px rail)
      expect(indexCss).toMatch(/\.atr-sb-rail\s*\{[^}]*width:\s*18px;/);
      expect(indexCss).toMatch(/\.atr-sb-thumb\s*\{[^}]*width:\s*7px;/);
      expect(indexCss).toMatch(/\.atr-sb-rail\[data-hover="true"\]\s*\.atr-sb-thumb[^}]*width:\s*10px;/);
      expect(indexCss).toMatch(/\.atr-sb-thumb-x\s*\{[^}]*height:\s*7px;/);
      expect(indexCss).toMatch(/\.atr-sb-rail-x\[data-hover="true"\]\s*\.atr-sb-thumb-x[^}]*height:\s*10px;/);
    });

    it('tags Sidebar root and list for collapsed 68px rail clamping', () => {
      expect(sidebarTsx).toContain('data-sb-root="true"');
      expect(sidebarTsx).toContain('data-sb-list="true"');
    });

    it('removes native thin scrollbar overrides and notification opt-out so Atrium overlay renders everywhere', () => {
      const filesWithoutThinOverride = [
        '../../components/ui/kinetic/KineticSlideOverInspector.tsx',
        '../../components/screens/membership/MemberSlideOverInspector.tsx',
        '../../components/shared/boutique/TicketPanel.tsx',
        '../../components/shared/boutique/ArticlesCatalogPanel.tsx',
      ];
      for (const rel of filesWithoutThinOverride) {
        const content = fs.readFileSync(path.resolve(__dirname, rel), 'utf8');
        expect(content).not.toContain("scrollbarWidth: 'thin'");
      }

      const notifDropdown = fs.readFileSync(
        path.resolve(__dirname, '../../components/layout/NotificationDropdown.tsx'),
        'utf8'
      );
      expect(notifDropdown).not.toContain('overflow-y-auto no-scrollbar');
    });

    it('keeps AppShell mainInner overscroll-behavior: auto to avoid trapping momentum', () => {
      expect(appShellCss).toContain('overscroll-behavior: auto;');
      expect(appShellCss).not.toContain('overscroll-behavior: contain;');
    });
  });

  describe('initFluidScrollbar runtime behavior (vertical, horizontal, modal, collapsed sidebar)', () => {
    it('renders vertical, horizontal, hover-discovered, and collapsed-sidebar rails inside #atr-sb-host and cleans up cleanly', async () => {
      class MockElement {
        tagName: string;
        id = '';
        className = '';
        isConnected = true;
        parentElement: MockElement | null = null;
        children: MockElement[] = [];
        attrs = new Map<string, string>();
        style: Record<string, string> = {};
        listeners = new Map<string, Set<(...args: unknown[]) => void>>();
        clientHeight = 200;
        scrollHeight = 200;
        scrollTop = 0;
        clientWidth = 300;
        scrollWidth = 300;
        scrollLeft = 0;
        rect = { top: 40, left: 0, right: 300, bottom: 240, width: 300, height: 200 };
        overflowY = 'visible';
        overflowX = 'visible';
        direction = 'ltr';

        constructor(tagName = 'div') {
          this.tagName = tagName.toUpperCase();
        }
        setAttribute(k: string, v: string) {
          this.attrs.set(k, v);
        }
        getAttribute(k: string) {
          return this.attrs.get(k) ?? null;
        }
        hasAttribute(k: string) {
          return this.attrs.has(k);
        }
        removeAttribute(k: string) {
          this.attrs.delete(k);
        }
        appendChild(child: MockElement) {
          child.parentElement = this;
          child.isConnected = true;
          this.children.push(child);
          return child;
        }
        remove() {
          if (this.parentElement) {
            this.parentElement.children = this.parentElement.children.filter((c) => c !== this);
          }
          this.isConnected = false;
        }
        addEventListener(type: string, fn: (...args: unknown[]) => void) {
          if (!this.listeners.has(type)) this.listeners.set(type, new Set());
          this.listeners.get(type)!.add(fn);
        }
        getBoundingClientRect() {
          return this.rect;
        }
        matches(selector: string) {
          return selector
            .split(',')
            .map((s) => s.trim())
            .some((part) => {
              if (part.startsWith('.')) return this.className.split(/\s+/).includes(part.slice(1));
              if (part.startsWith('#')) return this.id === part.slice(1);
              if (part.startsWith('[') && part.endsWith(']')) return this.attrs.has(part.slice(1, -1));
              return false;
            });
        }
        closest(selector: string): MockElement | null {
          let cur: MockElement | null = this;
          while (cur) {
            if (cur.matches(selector)) return cur;
            cur = cur.parentElement;
          }
          return null;
        }
        querySelector(selector: string): MockElement | null {
          const matchAttr = selector.match(/^\[([^=\]]+)="([^"]+)"\]$/);
          const visit = (node: MockElement): MockElement | null => {
            for (const child of node.children) {
              if (matchAttr) {
                if (child.getAttribute(matchAttr[1]) === matchAttr[2]) return child;
              } else if (child.matches(selector)) {
                return child;
              }
              const found = visit(child);
              if (found) return found;
            }
            return null;
          };
          return visit(this);
        }
      }

      const prevWindow = (globalThis as { window?: unknown }).window;
      const prevDocument = (globalThis as { document?: unknown }).document;
      const prevHTMLElement = (globalThis as { HTMLElement?: unknown }).HTMLElement;
      const prevRaf = globalThis.requestAnimationFrame;
      const prevCancelRaf = globalThis.cancelAnimationFrame;

      const winListeners = new Map<string, Set<(...args: unknown[]) => void>>();
      const bodyEl = new MockElement('body');
      const docEl = new MockElement('html');

      const fakeWindow = {
        innerWidth: 1280,
        innerHeight: 800,
        scrollX: 0,
        scrollY: 0,
        addEventListener: (type: string, fn: (...args: unknown[]) => void) => {
          if (!winListeners.has(type)) winListeners.set(type, new Set());
          winListeners.get(type)!.add(fn);
        },
        removeEventListener: (type: string, fn: (...args: unknown[]) => void) => {
          winListeners.get(type)?.delete(fn);
        },
        dispatchEvent: (ev: { type: string; [k: string]: unknown }) => {
          winListeners.get(ev.type)?.forEach((fn) => fn(ev));
        },
        getComputedStyle: (el: MockElement) => ({
          direction: el.direction,
          borderTopRightRadius: '14px',
          borderTopLeftRadius: '14px',
          overflowY: el.overflowY,
          overflowX: el.overflowX,
        }),
        matchMedia: () => ({ matches: false }),
      };

      const fakeDocument = {
        body: bodyEl,
        documentElement: docEl,
        scrollingElement: docEl,
        createElement: (tag: string) => new MockElement(tag),
      };

      (globalThis as { window: unknown }).window = fakeWindow;
      (globalThis as { document: unknown }).document = fakeDocument;
      (globalThis as { HTMLElement: unknown }).HTMLElement = MockElement;
      globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => {
        return setTimeout(() => cb(performance.now()), 0) as unknown as number;
      }) as typeof requestAnimationFrame;
      globalThis.cancelAnimationFrame = ((id: number) => {
        clearTimeout(id as unknown as ReturnType<typeof setTimeout>);
      }) as typeof cancelAnimationFrame;

      let cleanup = () => {};
      try {
        const { initFluidScrollbar } = await import('../../utils/fluidScrollbar');
        cleanup = initFluidScrollbar();

        // 0. Hovering without scrolling must NOT create or reveal any scrollbar
        const unScrolledModal = new MockElement('div');
        unScrolledModal.overflowY = 'auto';
        unScrolledModal.clientHeight = 200;
        unScrolledModal.scrollHeight = 600;
        unScrolledModal.rect = { top: 80, left: 200, right: 700, bottom: 280, width: 500, height: 200 };
        const unScrolledChild = new MockElement('span');
        unScrolledModal.appendChild(unScrolledChild);

        fakeWindow.dispatchEvent({ type: 'pointerover', pointerType: 'mouse', target: unScrolledChild });
        await new Promise((r) => setTimeout(r, 120));
        expect(bodyEl.children.find((c) => c.id === 'atr-sb-host')).toBeUndefined();

        // 1. Vertical modal scrollable container appears on scroll
        const modalScroll = new MockElement('div');
        modalScroll.overflowY = 'auto';
        modalScroll.clientHeight = 240;
        modalScroll.scrollHeight = 800;
        modalScroll.scrollTop = 120;
        modalScroll.rect = { top: 100, left: 300, right: 900, bottom: 340, width: 600, height: 240 };

        fakeWindow.dispatchEvent({ type: 'scroll', target: modalScroll });
        await new Promise((r) => setTimeout(r, 25));

        const host = bodyEl.children.find((c) => c.id === 'atr-sb-host');
        expect(host).toBeDefined();
        const modalRail = host!.children.find((c) => c.className === 'atr-sb-rail');
        expect(modalRail).toBeDefined();
        expect(modalRail!.getAttribute('data-visible')).toBe('true');

        // 2. Horizontal table/container scrollbar (.atr-sb-rail-x) appears on scroll
        const horizWrap = new MockElement('div');
        horizWrap.overflowX = 'auto';
        horizWrap.clientWidth = 320;
        horizWrap.scrollWidth = 960;
        horizWrap.scrollLeft = 80;
        horizWrap.rect = { top: 400, left: 100, right: 420, bottom: 600, width: 320, height: 200 };

        fakeWindow.dispatchEvent({ type: 'scroll', target: horizWrap });
        await new Promise((r) => setTimeout(r, 25));

        const horizRail = host!.children.find((c) => c.className === 'atr-sb-rail-x');
        expect(horizRail).toBeDefined();
        expect(horizRail!.getAttribute('data-visible')).toBe('true');

        // 3. Collapsed Sidebar (68px root clamps internal 236px list)
        const sbRoot = new MockElement('nav');
        sbRoot.setAttribute('data-sb-root', 'true');
        sbRoot.rect = { top: 10, left: 10, right: 78, bottom: 790, width: 68, height: 780 };
        const sbList = new MockElement('ul');
        sbList.setAttribute('data-sb-list', 'true');
        sbList.parentElement = sbRoot;
        sbList.overflowY = 'auto';
        sbList.clientHeight = 500;
        sbList.scrollHeight = 950;
        sbList.scrollTop = 40;
        sbList.rect = { top: 70, left: 22, right: 234, bottom: 570, width: 212, height: 500 };

        fakeWindow.dispatchEvent({ type: 'scroll', target: sbList });
        await new Promise((r) => setTimeout(r, 25));

        const sbRail = host!.children[host!.children.length - 1];
        // Rail X must clamp to nav right (78 - 18 = 60.0px), NOT internal list right (234 - 18 = 216.0px)
        expect(sbRail.style.transform).toContain('translate3d(60.0px,');

        // 4. After idle timeout (~750ms), rails hide cleanly instead of staying permanently visible
        await new Promise((r) => setTimeout(r, 820));
        expect(modalRail!.getAttribute('data-visible')).toBe('false');
        expect(horizRail!.getAttribute('data-visible')).toBe('false');

        // 5. Open sidebar collapses: scrollbar tracks live panelCapR rail edge, does not resurrect on momentum scroll, and detaches in ~180ms
        const openSbRoot = new MockElement('nav');
        openSbRoot.setAttribute('data-sb-root', 'true');
        openSbRoot.setAttribute('data-open', '');
        openSbRoot.rect = { top: 10, left: 10, right: 78, bottom: 790, width: 68, height: 780 };
        const capR = new MockElement('span');
        capR.setAttribute('data-sq-cap', 'sidebar-r');
        capR.rect = { top: 10, left: 212, right: 246, bottom: 790, width: 34, height: 780 };
        openSbRoot.appendChild(capR);

        const openSbList = new MockElement('ul');
        openSbList.setAttribute('data-sb-list', 'true');
        openSbList.overflowY = 'auto';
        openSbList.clientHeight = 500;
        openSbList.scrollHeight = 950;
        openSbList.scrollTop = 60;
        openSbList.rect = { top: 70, left: 22, right: 234, bottom: 570, width: 212, height: 500 };
        openSbRoot.appendChild(openSbList);

        fakeWindow.dispatchEvent({ type: 'scroll', target: openSbList });
        await new Promise((r) => setTimeout(r, 25));

        const collapsingRail = host!.children.find((c) => c.className === 'atr-sb-rail' && c.getAttribute('data-visible') === 'true');
        expect(collapsingRail).toBeDefined();
        expect(collapsingRail!.style.transform).toContain('translate3d(216.0px,');

        // Begin collapse: data-open removed, data-sb-moving set, capR glides inward to 160px then 78px
        openSbRoot.removeAttribute('data-open');
        openSbRoot.setAttribute('data-sb-moving', '');
        capR.rect = { top: 10, left: 126, right: 160, bottom: 790, width: 34, height: 780 };
        fakeWindow.dispatchEvent({
          type: 'atrium:sidebar-motion',
          detail: { root: openSbRoot, open: false, moving: true },
        });

        expect(collapsingRail!.getAttribute('data-sb-collapsing')).toBe('true');
        expect(collapsingRail!.getAttribute('data-visible')).toBe('false');
        expect(collapsingRail!.style.transform).toContain('translate3d(142.0px,');

        // Momentum scroll mid-collapse must follow capR and NOT resurrect data-visible="true"
        capR.rect = { top: 10, left: 44, right: 78, bottom: 790, width: 34, height: 780 };
        openSbList.scrollTop = 95;
        fakeWindow.dispatchEvent({ type: 'scroll', target: openSbList });
        await new Promise((r) => setTimeout(r, 25));

        expect(collapsingRail!.getAttribute('data-visible')).toBe('false');
        expect(collapsingRail!.getAttribute('data-sb-collapsing')).toBe('true');
        expect(collapsingRail!.style.transform).toContain('translate3d(60.0px,');

        // Finishes detaching in ~180ms (well before the 750ms idle timeout)
        await new Promise((r) => setTimeout(r, 190));
        expect(collapsingRail!.isConnected).toBe(false);

        cleanup();
        expect(bodyEl.children.find((c) => c.id === 'atr-sb-host')).toBeUndefined();
      } finally {
        cleanup();
        (globalThis as { window?: unknown }).window = prevWindow;
        (globalThis as { document?: unknown }).document = prevDocument;
        (globalThis as { HTMLElement?: unknown }).HTMLElement = prevHTMLElement;
        globalThis.requestAnimationFrame = prevRaf;
        globalThis.cancelAnimationFrame = prevCancelRaf;
      }
    });
  });

  describe('UniversalDataCollection scroll delegation', () => {
    const udcPath = path.resolve(__dirname, '../../components/ui/collection/UniversalDataCollection.tsx');
    const udcCode = fs.readFileSync(udcPath, 'utf8');

    it('exposes and forwards scrollContainerRef to KineticCollectionStage', () => {
      expect(udcCode).toContain('scrollContainerRef?: React.RefObject<HTMLDivElement | null>;');
      expect(udcCode).toContain('scrollContainerRef={scrollContainerRef}');
    });
  });
});
