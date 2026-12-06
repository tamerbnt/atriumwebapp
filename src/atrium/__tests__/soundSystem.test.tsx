import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  DEFAULT_SOUND_VOLUME,
  USER_SOUND_PREFS_KEY,
  __resetSoundEngineForTests,
  applySoundPref,
  classifySoundInteraction,
  getAppliedSoundPref,
  installSoundDelegation,
  playActionSound,
  playFeedbackSound,
  playNotificationSound,
  playSelectionSound,
  playSoundCue,
  previewSoundLevel,
  readUserSoundPref,
  resolveEffectiveSoundPref,
  writeUserSoundPref,
} from '../../utils/soundEngine';
import { LOCAL_STORAGE_REGISTRY } from '../../config/localStorageRegistry';
import { resetTabSyncBridgeForTests, subscribeTabSyncEvents } from '../../lib/supabase/tabLeader';
import {
  addNotification,
  atriumActions,
  clearActingStaffSessionAction,
  getGlobalState,
  setActingStaffSessionAction,
  setSoundMutedAction,
  setSoundVolumeAction,
  showToastAction,
} from '../../services/store';
import { SettingsScreen } from '../../components/screens/SettingsScreen';
import { TopBar } from '../../components/layout/TopBar';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

interface MockAudioNodeRecord {
  oscillators: Array<{ type: string; freq: number; started: boolean; stopped: boolean }>;
  noiseBuffers: number;
  resumedCount: number;
  closedCount: number;
  lastGain: number;
}

function installMockAudioContext(options?: { initialState?: 'running' | 'suspended' | 'interrupted' }) {
  const record: MockAudioNodeRecord = {
    oscillators: [],
    noiseBuffers: 0,
    resumedCount: 0,
    closedCount: 0,
    lastGain: -1,
  };
  let ctorCalls = 0;

  class MockAudioParam {
    value = 0;
    setValueAtTime(v: number) {
      this.value = v;
      return this;
    }
    linearRampToValueAtTime(v: number) {
      this.value = v;
      return this;
    }
    exponentialRampToValueAtTime(v: number) {
      this.value = v;
      return this;
    }
  }

  class MockAudioContext {
    sampleRate = 48000;
    currentTime = 0;
    state: string = options?.initialState ?? 'running';
    destination = {};

    constructor() {
      ctorCalls += 1;
    }

    createDynamicsCompressor() {
      return {
        threshold: new MockAudioParam(),
        knee: new MockAudioParam(),
        ratio: new MockAudioParam(),
        attack: new MockAudioParam(),
        release: new MockAudioParam(),
        connect: () => {},
      };
    }

    createGain() {
      const param = new MockAudioParam();
      const isMaster = record.lastGain === -1;
      return {
        gain: {
          setValueAtTime(v: number) {
            param.setValueAtTime(v);
            if (isMaster) {
              record.lastGain = v;
            }
            return this;
          },
          linearRampToValueAtTime(v: number) {
            param.linearRampToValueAtTime(v);
            return this;
          },
          exponentialRampToValueAtTime(v: number) {
            param.exponentialRampToValueAtTime(v);
            return this;
          },
        },
        connect: () => {},
      };
    }

    createBiquadFilter() {
      return {
        type: 'lowpass',
        frequency: new MockAudioParam(),
        Q: new MockAudioParam(),
        connect: () => {},
      };
    }

    createOscillator() {
      const oscRecord = { type: 'sine', freq: 440, started: false, stopped: false };
      record.oscillators.push(oscRecord);
      return {
        set type(t: string) {
          oscRecord.type = t;
        },
        get type() {
          return oscRecord.type;
        },
        frequency: {
          setValueAtTime(v: number) {
            oscRecord.freq = v;
            return this;
          },
          exponentialRampToValueAtTime() {
            return this;
          },
        },
        connect: () => {},
        start: () => {
          oscRecord.started = true;
        },
        stop: () => {
          oscRecord.stopped = true;
        },
      };
    }

    createBuffer(_channels: number, length: number) {
      const arr = new Float32Array(length);
      return {
        getChannelData: () => arr,
      };
    }

    createBufferSource() {
      record.noiseBuffers += 1;
      return {
        buffer: null,
        connect: () => {},
        start: () => {},
        stop: () => {},
      };
    }

    resume() {
      record.resumedCount += 1;
      this.state = 'running';
      return Promise.resolve();
    }

    close() {
      record.closedCount += 1;
      this.state = 'closed';
      return Promise.resolve();
    }
  }

  return {
    MockAudioContext,
    record,
    getCtorCalls: () => ctorCalls,
  };
}

interface FakeElInit {
  tagName: string;
  attrs?: Record<string, string>;
  classes?: string[];
  parentElement?: FakeEl | null;
}

class FakeEl {
  tagName: string;
  private attrs: Map<string, string>;
  classList: { contains: (cls: string) => boolean };
  parentElement: FakeEl | null;

  constructor(init: FakeElInit) {
    this.tagName = init.tagName.toUpperCase();
    this.attrs = new Map(Object.entries(init.attrs || {}));
    const classSet = new Set(init.classes || []);
    this.classList = {
      contains: (cls: string) => classSet.has(cls),
    };
    this.parentElement = init.parentElement ?? null;
  }

  hasAttribute(name: string): boolean {
    return this.attrs.has(name);
  }

  getAttribute(name: string): string | null {
    return this.attrs.has(name) ? this.attrs.get(name)! : null;
  }

  addEventListener(): void {}
  removeEventListener(): void {}
  dispatchEvent(): boolean {
    return true;
  }
}

function createMockDomWithAudio(audioMock: ReturnType<typeof installMockAudioContext>) {
  const attrs = new Map<string, string>();
  const docListeners = new Map<string, Set<(ev: unknown) => void>>();
  const winListeners = new Map<string, Set<(ev: unknown) => void>>();
  let hidden = false;

  const doc = {
    get hidden() {
      return hidden;
    },
    set hidden(val: boolean) {
      hidden = val;
    },
    documentElement: {
      setAttribute: (k: string, v: string) => attrs.set(k, String(v)),
      getAttribute: (k: string) => (attrs.has(k) ? attrs.get(k)! : null),
      hasAttribute: (k: string) => attrs.has(k),
      removeAttribute: (k: string) => attrs.delete(k),
    },
    fonts: { status: 'loaded', ready: Promise.resolve() },
    addEventListener(type: string, fn: (ev: unknown) => void) {
      if (!docListeners.has(type)) docListeners.set(type, new Set());
      docListeners.get(type)!.add(fn);
    },
    removeEventListener(type: string, fn: (ev: unknown) => void) {
      docListeners.get(type)?.delete(fn);
    },
    dispatchEvent(ev: { type: string; [k: string]: unknown }) {
      const set = docListeners.get(ev.type);
      if (set) {
        set.forEach((fn) => fn(ev));
      }
      return true;
    },
  };

  const win = {
    AudioContext: audioMock.MockAudioContext,
    location: { search: '' },
    matchMedia: () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
    addEventListener(type: string, fn: (ev: unknown) => void) {
      if (!winListeners.has(type)) winListeners.set(type, new Set());
      winListeners.get(type)!.add(fn);
    },
    removeEventListener(type: string, fn: (ev: unknown) => void) {
      winListeners.get(type)?.delete(fn);
    },
    dispatchEvent(ev: { type: string; [k: string]: unknown }) {
      const set = winListeners.get(ev.type);
      if (set) {
        set.forEach((fn) => fn(ev));
      }
      return true;
    },
  };

  return { doc, win };
}

describe('Water & Fluid Sound System — End-to-End', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const prevDocument = (globalThis as { document?: unknown }).document;
  const prevLocalStorage = (globalThis as { localStorage?: unknown }).localStorage;

  let storage: Storage;
  let audioMock: ReturnType<typeof installMockAudioContext>;
  let mockDom: ReturnType<typeof createMockDomWithAudio>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-15T10:00:00Z'));
    __resetSoundEngineForTests();
    storage = createMemoryStorage();
    audioMock = installMockAudioContext();
    mockDom = createMockDomWithAudio(audioMock);
    (globalThis as { localStorage?: unknown }).localStorage = storage;
    (globalThis as { document?: unknown }).document = mockDom.doc;
    (globalThis as { window?: unknown }).window = mockDom.win;
    resetTabSyncBridgeForTests();
    applySoundPref({ muted: false, volume: DEFAULT_SOUND_VOLUME });
  });

  afterEach(() => {
    __resetSoundEngineForTests();
    vi.useRealTimers();
    (globalThis as { window?: unknown }).window = prevWindow;
    (globalThis as { document?: unknown }).document = prevDocument;
    (globalThis as { localStorage?: unknown }).localStorage = prevLocalStorage;
  });

  it('registers atrium_user_sound_prefs in LOCAL_STORAGE_REGISTRY with preserveOnCacheReset', () => {
    const entry = LOCAL_STORAGE_REGISTRY.find((r) => r.key === USER_SOUND_PREFS_KEY);
    expect(entry).toBeDefined();
    expect(entry?.scope).toBe('ui_preference');
    expect(entry?.preserveOnCacheReset).toBe(true);
  });

  it('creates AudioContext lazily and plays all 5 Water & Fluid cues cleanly', () => {
    expect(audioMock.getCtorCalls()).toBe(0);

    expect(playActionSound()).toBe(true);
    expect(audioMock.getCtorCalls()).toBe(1);
    expect(audioMock.record.oscillators.length).toBe(1);
    expect(audioMock.record.noiseBuffers).toBe(1);

    vi.advanceTimersByTime(100);
    expect(playSelectionSound()).toBe(true);
    expect(audioMock.record.oscillators.length).toBe(2);

    vi.advanceTimersByTime(160);
    expect(playFeedbackSound('success')).toBe(true);
    expect(audioMock.record.oscillators.length).toBe(5);

    vi.advanceTimersByTime(160);
    expect(playFeedbackSound('error')).toBe(true);
    expect(audioMock.record.oscillators.length).toBe(7);

    vi.advanceTimersByTime(260);
    expect(playNotificationSound()).toBe(true);
    expect(audioMock.record.oscillators.length).toBe(10);
    expect(audioMock.getCtorCalls()).toBe(1);
  });

  it('enforces zero-node fast-path when muted, volume is 0, or tab is hidden', () => {
    applySoundPref({ muted: true, volume: 80 });
    expect(playActionSound()).toBe(false);
    expect(playSelectionSound()).toBe(false);
    expect(playFeedbackSound('success')).toBe(false);
    expect(playNotificationSound()).toBe(false);
    expect(audioMock.getCtorCalls()).toBe(0);

    applySoundPref({ muted: false, volume: 0 });
    expect(playActionSound()).toBe(false);
    expect(audioMock.getCtorCalls()).toBe(0);

    applySoundPref({ muted: false, volume: 65 });
    mockDom.doc.hidden = true;
    expect(playActionSound()).toBe(false);
    expect(audioMock.getCtorCalls()).toBe(0);

    mockDom.doc.hidden = false;
    expect(previewSoundLevel(90)).toBe(true);
    expect(audioMock.getCtorCalls()).toBe(1);
    expect(audioMock.record.lastGain).toBeCloseTo(0.9, 2);
  });

  it('resumes suspended AudioContext and gates rapid-fire channel spam via cooldowns & voice cap', () => {
    const suspendedAudio = installMockAudioContext({ initialState: 'suspended' });
    const suspendedDom = createMockDomWithAudio(suspendedAudio);
    (globalThis as { document?: unknown }).document = suspendedDom.doc;
    (globalThis as { window?: unknown }).window = suspendedDom.win;

    expect(playSelectionSound()).toBe(true);
    expect(suspendedAudio.record.resumedCount).toBe(1);
    // Immediate repeat inside 55ms selection cooldown is suppressed
    expect(playSelectionSound()).toBe(false);
    vi.advanceTimersByTime(60);
    expect(playSelectionSound()).toBe(true);

    // Exhaust MAX_ACTIVE_VOICES = 8 (1 active selection voice + 7 notification voices = 8)
    for (let i = 0; i < 7; i += 1) {
      expect(playSoundCue('notif_stream_chime', { bypassCooldown: true })).toBe(true);
    }
    expect(playSoundCue('notif_stream_chime', { bypassCooldown: true })).toBe(false);

    vi.advanceTimersByTime(500);
    expect(playSoundCue('notif_stream_chime', { bypassCooldown: true })).toBe(true);
  });

  it('classifies interactive elements accurately across buttons, tabs, lists, and opt-outs', () => {
    const btn = new FakeEl({ tagName: 'button' });
    expect(classifySoundInteraction(btn)).toBe('action');

    const iconInBtn = new FakeEl({ tagName: 'svg', parentElement: btn });
    expect(classifySoundInteraction(iconInBtn)).toBe('action');

    const tab = new FakeEl({ tagName: 'button', attrs: { role: 'tab' } });
    expect(classifySoundInteraction(tab)).toBe('select');

    const switchBtn = new FakeEl({ tagName: 'button', attrs: { role: 'switch' } });
    expect(classifySoundInteraction(switchBtn)).toBe('select');

    const menuOpt = new FakeEl({ tagName: 'button', attrs: { 'data-atr-item': '' } });
    expect(classifySoundInteraction(menuOpt)).toBe('select');

    const checkbox = new FakeEl({ tagName: 'input', attrs: { type: 'checkbox' } });
    expect(classifySoundInteraction(checkbox)).toBe('select');

    const textInput = new FakeEl({ tagName: 'input', attrs: { type: 'text' } });
    expect(classifySoundInteraction(textInput)).toBeNull();

    const clickableRow = new FakeEl({
      tagName: 'div',
      attrs: { role: 'listitem', 'data-id': 'mem-12' },
    });
    expect(classifySoundInteraction(clickableRow)).toBe('select');

    const innerDeleteBtn = new FakeEl({
      tagName: 'button',
      parentElement: clickableRow,
    });
    expect(classifySoundInteraction(innerDeleteBtn)).toBe('action');

    const staticRow = new FakeEl({ tagName: 'tr' });
    expect(classifySoundInteraction(staticRow)).toBeNull();

    const disabledBtn = new FakeEl({ tagName: 'button', attrs: { disabled: '' } });
    expect(classifySoundInteraction(disabledBtn)).toBeNull();

    const mutedControl = new FakeEl({
      tagName: 'button',
      attrs: { 'data-sound': 'none' },
    });
    expect(classifySoundInteraction(mutedControl)).toBeNull();
  });

  it('installSoundDelegation handles click, change, and non-native keydown without duplicate native fires', () => {
    const cleanup = installSoundDelegation();

    const btn = new FakeEl({ tagName: 'button' });
    mockDom.doc.dispatchEvent({ type: 'click', target: btn });
    expect(audioMock.record.oscillators.length).toBe(1);

    // Native button Enter keydown should NOT double-fire (handled by native click)
    vi.advanceTimersByTime(100);
    mockDom.doc.dispatchEvent({ type: 'keydown', key: 'Enter', repeat: false, target: btn });
    expect(audioMock.record.oscillators.length).toBe(1);

    // Custom role="option" keyboard activation DOES fire selection sound
    const customOption = new FakeEl({ tagName: 'div', attrs: { role: 'option' } });
    mockDom.doc.dispatchEvent({ type: 'keydown', key: 'Enter', repeat: false, target: customOption });
    expect(audioMock.record.oscillators.length).toBe(2);

    // Select change event fires selection sound
    vi.advanceTimersByTime(100);
    const selectEl = new FakeEl({ tagName: 'select' });
    mockDom.doc.dispatchEvent({ type: 'change', target: selectEl });
    expect(audioMock.record.oscillators.length).toBe(3);

    cleanup();
    vi.advanceTimersByTime(100);
    mockDom.doc.dispatchEvent({ type: 'click', target: btn });
    expect(audioMock.record.oscillators.length).toBe(3);
  });

  it('persists per-user and per-staff sound preferences, syncs tabs, and drives toast/notification cues', () => {
    const syncTopics: string[] = [];
    const unsub = subscribeTabSyncEvents((ev) => {
      syncTopics.push(ev.topic);
    });

    setSoundVolumeAction(42, { syncCloud: false });
    setSoundMutedAction(true, { syncCloud: false });

    expect(getGlobalState().soundMuted).toBe(true);
    expect(getGlobalState().soundVolume).toBe(42);
    expect(getAppliedSoundPref()).toEqual({ muted: true, volume: 42 });

    // Cross-tab storage event on sound prefs emits 'sound_updated'
    mockDom.win.dispatchEvent({ type: 'storage', key: USER_SOUND_PREFS_KEY });
    expect(syncTopics).toContain('sound_updated');

    // Toast while muted triggers 0 oscillators
    showToastAction({
      type: 'success',
      title: 'Saved',
      message: 'Member updated',
    });
    expect(audioMock.record.oscillators.length).toBe(0);

    // Unmute -> success toast plays Dew Bloom (3 osc), error/warning toast plays Ebb Ripple (2 osc),
    // WITHOUT double-firing Stream Cascade (notif_stream_chime)
    setSoundMutedAction(false, { syncCloud: false });
    showToastAction({
      type: 'success',
      title: 'Saved',
      message: 'Invoice confirmed',
    });
    expect(audioMock.record.oscillators.length).toBe(3);

    vi.advanceTimersByTime(200);
    showToastAction({
      type: 'warning',
      title: 'Attention',
      message: 'Low stock threshold',
    });
    expect(audioMock.record.oscillators.length).toBe(5);

    // Standalone unread notification plays Stream Cascade (3 osc)
    vi.advanceTimersByTime(300);
    addNotification({
      title: 'New Check-In',
      message: 'Karim arrived at Desk 1',
      type: 'info',
      category: 'activity',
    });
    expect(audioMock.record.oscillators.length).toBe(8);

    // Pre-read notification remains silent
    vi.advanceTimersByTime(300);
    addNotification({
      title: 'Archived Notice',
      message: 'Already acknowledged',
      type: 'info',
      category: 'system',
      read: true,
    });
    expect(audioMock.record.oscillators.length).toBe(8);

    // Acting staff session gets isolated override
    setActingStaffSessionAction({
      staffId: 'staff_cashier_1',
      staffName: 'Nadia',
      role: 'Cashier',
      roleRank: 3,
      businessId: getGlobalState().currentBusinessId,
      branchId: getGlobalState().currentBranchId,
      token: 'tok_sound_test',
      issuedAt: Date.now(),
      expiresAt: Date.now() + 60000,
      lastActivityAt: Date.now(),
    });
    setSoundMutedAction(true, { syncCloud: false });
    setSoundVolumeAction(20, { syncCloud: false });

    const staffStored = readUserSoundPref({ staffId: 'staff_cashier_1' });
    expect(staffStored?.muted).toBe(true);
    expect(staffStored?.volume).toBe(20);

    clearActingStaffSessionAction();
    expect(getGlobalState().soundMuted).toBe(false);
    expect(getGlobalState().soundVolume).toBe(42);
    expect(typeof atriumActions.setSoundMuted).toBe('function');
    expect(typeof atriumActions.setSoundVolume).toBe('function');

    // Cloud resolution prefers newer cloud timestamp for owner without staff override
    writeUserSoundPref({ muted: false, volume: 60, updatedAt: 1000 }, { userId: 'usr_1' });
    expect(
      resolveEffectiveSoundPref({
        userId: 'usr_1',
        cloudMuted: true,
        cloudVolume: 30,
        cloudUpdatedAt: 2000,
      })
    ).toEqual({ muted: true, volume: 30 });

    unsub();
  });

  it('renders SettingsScreen sound controls cleanly across EN, FR, and AR', () => {
    setSoundMutedAction(false, { syncCloud: false });
    setSoundVolumeAction(75, { syncCloud: false });

    atriumActions.setLanguage('en');
    const enHtml = renderToStaticMarkup(<SettingsScreen preferencesOnly onOpenVoucherModal={() => {}} />);
    expect(enHtml).toContain('settings-sound-card');
    expect(enHtml).toContain('Sound &amp; Audio Feedback');
    expect(enHtml).toContain('settings-sound-mute-toggle');
    expect(enHtml).toContain('settings-sound-volume-slider');
    expect(enHtml).toContain('75%');

    atriumActions.setLanguage('fr');
    const frHtml = renderToStaticMarkup(<SettingsScreen preferencesOnly onOpenVoucherModal={() => {}} />);
    expect(frHtml).toContain('Sons et retours audio');
    expect(frHtml).toContain('Volume sonore');

    atriumActions.setLanguage('ar');
    const arHtml = renderToStaticMarkup(<SettingsScreen preferencesOnly onOpenVoucherModal={() => {}} />);
    expect(arHtml).toContain('الأصوات والتنبيهات الصوتية');
    expect(arHtml).toContain('مستوى الصوت');
  });

  it('confirms TopBar and filesystem have zero leftover Sound Lab demo artifacts and primitives adhere to sound contract', () => {
    const topBarHtml = renderToStaticMarkup(<TopBar onOpenVoucherModal={() => {}} />);
    expect(topBarHtml).not.toContain('Open Sound Lab demo');
    expect(topBarHtml).not.toContain('sound_demo');

    const root = path.resolve(__dirname, '../..');
    expect(fs.existsSync(path.join(root, 'components/screens/SoundDemoScreen.tsx'))).toBe(false);
    expect(fs.existsSync(path.join(root, 'utils/soundDemoEngine.ts'))).toBe(false);
    expect(fs.existsSync(path.join(root, 'atrium/__tests__/soundDemo.test.tsx'))).toBe(false);

    const sidebarSrc = fs.readFileSync(
      path.join(root, 'atrium/components/Shell/Sidebar.tsx'),
      'utf8'
    );
    expect(sidebarSrc).toContain('data-sound="select"');

    const toggleSrc = fs.readFileSync(
      path.join(root, 'atrium/components/Toggle/Toggle.tsx'),
      'utf8'
    );
    expect(toggleSrc).toContain('playSelectionSound');
    expect(toggleSrc).toContain('data-sound="select"');

    const segSrc = fs.readFileSync(
      path.join(root, 'components/ui/live/LiveSegmentedControl.tsx'),
      'utf8'
    );
    expect(segSrc).toContain('playSelectionSound');

    const beadSrc = fs.readFileSync(path.join(root, 'components/ui/live/BeadTabs.tsx'), 'utf8');
    expect(beadSrc).toContain('playSelectionSound');

    const binderSrc = fs.readFileSync(
      path.join(root, 'components/ui/live/BinderTabs.tsx'),
      'utf8'
    );
    expect(binderSrc).toContain('playSelectionSound');

    const appSrc = fs.readFileSync(path.join(root, 'App.tsx'), 'utf8');
    expect(appSrc).toContain('installSoundDelegation');
    expect(appSrc).not.toContain('SoundDemoScreen');
  });
});
