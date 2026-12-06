import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getGlobalState,
  setPaletteAction,
  setThemeAction,
  setThemeModeAction,
  switchFacilityAction,
  syncSystemThemeAction,
} from '../../services/store';
import { applyFacilityAccentCssVars } from '../../services/undoEngine';
import type { AppPalette } from '../../types/index';

interface MockStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
  clear: () => void;
}

function createMockEnvironment(initialSystemDark = false) {
  let systemDark = initialSystemDark;
  const storeMap = new Map<string, string>();
  const attrs = new Map<string, string>();
  const classes = new Set<string>();
  const styleProps = new Map<string, string>();
  let metaThemeColor = '#E86C3D';

  const mockStorage: MockStorage = {
    getItem: (k) => (storeMap.has(k) ? storeMap.get(k)! : null),
    setItem: (k, v) => {
      storeMap.set(k, String(v));
    },
    removeItem: (k) => {
      storeMap.delete(k);
    },
    clear: () => {
      storeMap.clear();
    },
  };

  const mockRoot = {
    setAttribute: (name: string, value: string) => {
      attrs.set(name, String(value));
    },
    getAttribute: (name: string) => attrs.get(name) ?? null,
    classList: {
      add: (...tokens: string[]) => tokens.forEach((t) => classes.add(t)),
      remove: (...tokens: string[]) => tokens.forEach((t) => classes.delete(t)),
      contains: (token: string) => classes.has(token),
    },
    style: {
      setProperty: (prop: string, val: string) => {
        styleProps.set(prop, String(val));
      },
      removeProperty: (prop: string) => {
        styleProps.delete(prop);
        return '';
      },
      getPropertyValue: (prop: string) => styleProps.get(prop) ?? '',
    },
  };

  const mockMeta = {
    setAttribute: (name: string, value: string) => {
      if (name === 'content') metaThemeColor = String(value);
    },
    getAttribute: (name: string) => (name === 'content' ? metaThemeColor : null),
  };

  const mockDocument = {
    documentElement: mockRoot,
    querySelector: (selector: string) => (selector === 'meta[name="theme-color"]' ? mockMeta : null),
  };

  const matchMediaMock = vi.fn((query: string) => ({
    matches: query.includes('dark') ? systemDark : false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }));

  const getComputedStyleMock = vi.fn(() => ({
    getPropertyValue: (prop: string) => {
      if (prop !== '--pri') return '';
      const pal = attrs.get('data-pal') || 'default';
      const theme = attrs.get('data-theme') || 'light';
      const map: Record<string, string> = {
        'default:light': '#C9461F',
        'default:dark': '#E8643F',
        'calm:light': '#33695A',
        'calm:dark': '#5FB39A',
        'color:light': '#D2331F',
        'color:dark': '#FF6A4D',
        'pro:light': '#1E4AB8',
        'pro:dark': '#5B8CFF',
      };
      return map[`${pal}:${theme}`] || '#C9461F';
    },
  }));

  return {
    mockStorage,
    mockRoot,
    mockDocument,
    matchMediaMock,
    getComputedStyleMock,
    attrs,
    classes,
    styleProps,
    getMetaThemeColor: () => metaThemeColor,
    setSystemDark: (next: boolean) => {
      systemDark = next;
    },
  };
}

const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
const origDocument = (globalThis as Record<string, unknown>).document;
const origWindow = (globalThis as Record<string, unknown>).window;
const origGetComputedStyle = (globalThis as Record<string, unknown>).getComputedStyle;

describe('Multi-palette & light/dark/auto theme system', () => {
  let env: ReturnType<typeof createMockEnvironment>;

  beforeEach(() => {
    env = createMockEnvironment(false);
    Object.defineProperty(globalThis, 'localStorage', { value: env.mockStorage, configurable: true });
    Object.defineProperty(globalThis, 'document', { value: env.mockDocument, configurable: true });
    Object.defineProperty(globalThis, 'window', {
      value: { matchMedia: env.matchMediaMock },
      configurable: true,
    });
    Object.defineProperty(globalThis, 'getComputedStyle', {
      value: env.getComputedStyleMock,
      configurable: true,
    });
    setPaletteAction('default');
    setThemeModeAction('light');
  });

  afterEach(() => {
    setPaletteAction('default');
    setThemeModeAction('light');
    if (origLocalStorage === undefined) {
      delete (globalThis as Record<string, unknown>).localStorage;
    } else {
      Object.defineProperty(globalThis, 'localStorage', { value: origLocalStorage, configurable: true });
    }
    if (origDocument === undefined) {
      delete (globalThis as Record<string, unknown>).document;
    } else {
      Object.defineProperty(globalThis, 'document', { value: origDocument, configurable: true });
    }
    if (origWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      Object.defineProperty(globalThis, 'window', { value: origWindow, configurable: true });
    }
    if (origGetComputedStyle === undefined) {
      delete (globalThis as Record<string, unknown>).getComputedStyle;
    } else {
      Object.defineProperty(globalThis, 'getComputedStyle', {
        value: origGetComputedStyle,
        configurable: true,
      });
    }
  });

  it('persists palette choices, normalizes invalid values, and updates root attributes + meta theme-color', () => {
    const expectedPri: Record<AppPalette, string> = {
      default: '#C9461F',
      calm: '#33695A',
      color: '#D2331F',
      pro: '#1E4AB8',
    };

    for (const pal of ['calm', 'color', 'pro', 'default'] as const) {
      setPaletteAction(pal);
      expect(getGlobalState().palette).toBe(pal);
      expect(env.mockStorage.getItem('atrium_palette')).toBe(pal);
      expect(env.attrs.get('data-pal')).toBe(pal);
      expect(env.getMetaThemeColor()).toBe(expectedPri[pal]);
    }

    setPaletteAction('unknown_palette' as AppPalette);
    expect(getGlobalState().palette).toBe('default');
    expect(env.attrs.get('data-pal')).toBe('default');
  });

  it('supports manual light/dark modes and auto system tracking via syncSystemThemeAction', () => {
    env.setSystemDark(true);
    setThemeModeAction('auto');

    expect(getGlobalState().themeMode).toBe('auto');
    expect(getGlobalState().theme).toBe('dark');
    expect(env.mockStorage.getItem('atrium_theme_mode')).toBe('auto');
    expect(env.mockStorage.getItem('atrium_theme')).toBe('dark');
    expect(env.attrs.get('data-theme')).toBe('dark');
    expect(env.attrs.get('data-atrium-theme')).toBe('dark');
    expect(env.classes.has('dark')).toBe(true);

    // System switches back to light while in auto mode
    env.setSystemDark(false);
    syncSystemThemeAction();
    expect(getGlobalState().theme).toBe('light');
    expect(env.attrs.get('data-theme')).toBe('light');
    expect(env.classes.has('dark')).toBe(false);

    // Switching to manual dark ignores subsequent system light/dark updates
    setThemeAction('dark');
    expect(getGlobalState().themeMode).toBe('dark');
    expect(getGlobalState().theme).toBe('dark');
    expect(env.classes.has('dark')).toBe(true);

    env.setSystemDark(false);
    syncSystemThemeAction();
    expect(getGlobalState().theme).toBe('dark');
    expect(env.attrs.get('data-theme')).toBe('dark');
  });

  it('applies inline facility accent variables ONLY on default palette and clears them on calm/color/pro', () => {
    setPaletteAction('default');
    setThemeModeAction('light');
    applyFacilityAccentCssVars('medical_clinic', 'light', 'default');
    expect(env.styleProps.get('--facility-accent')).toBe('#059669');
    expect(env.styleProps.get('--facility-accent-dim')).toBe('rgba(5, 150, 105, 0.12)');

    for (const pal of ['calm', 'color', 'pro'] as const) {
      applyFacilityAccentCssVars('medical_clinic', 'light', pal);
      expect(env.styleProps.has('--facility-accent')).toBe(false);
      expect(env.styleProps.has('--facility-accent-dim')).toBe(false);
    }

    // Switching businesses under non-default palette keeps inline facility accent cleared
    const medicalBiz = getGlobalState().businesses.find((b) => b.category === 'medical_clinic');
    if (medicalBiz) {
      setPaletteAction('pro');
      switchFacilityAction(medicalBiz.id);
      expect(env.styleProps.has('--facility-accent')).toBe(false);
      expect(env.styleProps.has('--facility-accent-dim')).toBe(false);
    }
  });

  it('ships synchronous pre-paint theme/palette boot script in index.html to prevent FOUC', () => {
    const html = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
    expect(html).toContain('atrium_palette');
    expect(html).toContain('atrium_theme_mode');
    expect(html).toContain('prefers-color-scheme: dark');
    expect(html).toContain("setAttribute('data-pal'");
    expect(html).toContain("setAttribute('data-theme'");
    expect(html).toContain("setAttribute('data-atrium-theme'");
    expect(html.indexOf('atrium_palette')).toBeLessThan(html.indexOf('/src/main.tsx'));
  });

  it('defines all 8 palette x theme blocks cleanly in tokens.css and keeps shared UI files free of hardcoded Atrium hexes', () => {
    const tokensCss = readFileSync(join(process.cwd(), 'src/atrium/styles/tokens.css'), 'utf8');
    const requiredSelectors = [
      "[data-pal='default'],",
      "[data-pal='default'][data-theme='dark']",
      "[data-pal='calm'],",
      "[data-pal='calm'][data-theme='dark']",
      "[data-pal='color'],",
      "[data-pal='color'][data-theme='dark']",
      "[data-pal='pro'],",
      "[data-pal='pro'][data-theme='dark']",
    ];
    for (const sel of requiredSelectors) {
      expect(tokensCss).toContain(sel);
    }

    const migratedFiles = [
      'src/components/ui/skeleton/StructuralSkeletons.tsx',
      'src/components/ui/skeleton/TabSkeletons.tsx',
      'src/components/ui/collection/UniversalDataCollection.tsx',
      'src/components/ui/collection/CollectionGridCard.tsx',
      'src/components/ui/collection/CollectionListRow.tsx',
      'src/components/ui/Avatar.tsx',
      'src/components/common/ErrorBoundary.tsx',
      'src/components/layout/TopBar.tsx',
      'src/components/layout/TopBarSearchDropdown.tsx',
      'src/components/layout/SearchResultPrimitives.tsx',
      'src/components/ui/ToastStack.tsx',
      'src/components/pwa/PWAInstallButton.tsx',
      'src/components/common/home/HomeKineticEventRow.tsx',
      'src/components/common/home/HomePreviewCard.tsx',
      'src/components/common/dashboard/DashboardBentoFrame.tsx',
      'src/components/common/dashboard/DashboardMetricCard.tsx',
      'src/components/common/dashboard/MonthlyAreaChart.tsx',
      'src/components/common/dashboard/HourlyCurveChart.tsx',
      'src/components/ui/kinetic/KineticRow.tsx',
      'src/components/ui/kinetic/KineticInspectorBlocks.tsx',
      'src/components/ui/kinetic/KineticDetailIsland.tsx',
      'src/components/ui/kinetic/KineticSlideOverInspector.tsx',
      'src/components/common/StaffInspectorDrawer.tsx',
      'src/components/screens/tasks/TaskSlideOverInspector.tsx',
      'src/components/screens/website/WebsiteSlideOverInspectors.tsx',
      'src/components/screens/membership/MemberSlideOverInspector.tsx',
      'src/components/screens/logistics/LogisticsTrackingDrawer.tsx',
      'src/components/dev/DashboardCatalogScreen.tsx',
    ];

    for (const relPath of migratedFiles) {
      const src = readFileSync(join(process.cwd(), relPath), 'utf8');
      expect(src, `${relPath} should not contain dark:bg-[#22201E]`).not.toContain('dark:bg-[#22201E]');
      expect(src, `${relPath} should not contain dark:bg-[#191716]`).not.toContain('dark:bg-[#191716]');
      expect(src, `${relPath} should not contain #d4522f`).not.toContain('#d4522f');
      expect(src, `${relPath} should not contain #c0283d`).not.toContain('#c0283d');
      expect(src, `${relPath} should not contain #E8643F`).not.toContain('#E8643F');
      expect(src, `${relPath} should not contain #FF8F63`).not.toContain('#FF8F63');
    }

    const catalogSrc = readFileSync(join(process.cwd(), 'src/components/dev/DashboardCatalogScreen.tsx'), 'utf8');
    expect(catalogSrc).not.toContain('#0E0D0C');
    expect(catalogSrc).not.toContain('#F7F4F1');

    // Verify base light/dark Atrium Default rules are scoped to <html> so descendant wrappers
    // carrying data-theme / data-atrium-theme / .dark inherit root data-pal tokens.
    expect(tokensCss).toContain(":where(html[data-atrium-theme='light'])");
    expect(tokensCss).toMatch(
      /:where\(\s*html\[data-atrium-theme='dark'\],\s*html\[data-theme='dark'\],\s*html\.dark\s*\)/
    );

    // Verify slide-in drawer binder surface declares full palette-adaptive tokens
    const indexCss = readFileSync(join(process.cwd(), 'src/index.css'), 'utf8');
    const binderMatch = indexCss.match(/\.atr-binder-surface\s*\{[\s\S]*?\n\}/);
    expect(binderMatch).not.toBeNull();
    const binderBlock = binderMatch![0];
    for (const token of [
      '--pod:',
      '--card:',
      '--chip:',
      '--ink:',
      '--muted:',
      '--pri:',
      '--on-pri:',
      '--ok-bg:',
      '--warn-bg:',
      '--danger-bg:',
      '--info-bg:',
    ]) {
      expect(binderBlock, `.atr-binder-surface should define ${token}`).toContain(token);
    }

    // Verify dark chart cards follow --hero / --brand-on-dark tokens rather than hardcoded palette-0 hexes
    const chartsCss = readFileSync(join(process.cwd(), 'src/atrium/charts/charts.css'), 'utf8');
    expect(chartsCss).toContain(".ax-card[data-surface='dark']");
    expect(chartsCss).toContain('--hero');
    expect(chartsCss).toContain('--brand-on-dark');
  });
});

