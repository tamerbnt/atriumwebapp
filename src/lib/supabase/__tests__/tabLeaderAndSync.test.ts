import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as clientModule from '../client';
import {
  TAB_SYNC_CHANNEL_NAME,
  getCurrentTabId,
  publishTabSyncEvent,
  resetTabSyncBridgeForTests,
  subscribeTabSyncEvents,
  withLeaderLock,
  type TabSyncEvent,
} from '../tabLeader';
import {
  clearCachedDeviceBlocks,
  seedLocalDeviceBlock,
  sequenceService,
  subscribeDeviceBlockChanges,
} from '../services/sequenceService';
import {
  clearOfflineQueue,
  enqueueMutation,
  flushOfflineQueue,
  getOfflineQueueCount,
  subscribeOfflineQueueChanges,
} from '../offlineQueue';

function installBrowserEnvironment() {
  const store = new Map<string, string>();
  const windowListeners = new Map<string, Set<(ev: Event) => void>>();

  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };

  const mockWindow = {
    localStorage: mockStorage,
    addEventListener: (type: string, fn: (ev: Event) => void) => {
      if (!windowListeners.has(type)) windowListeners.set(type, new Set());
      windowListeners.get(type)?.add(fn);
    },
    removeEventListener: (type: string, fn: (ev: Event) => void) => {
      windowListeners.get(type)?.delete(fn);
    },
    dispatchStorageEvent: (key: string) => {
      const ev = { key } as unknown as StorageEvent;
      windowListeners.get('storage')?.forEach((fn) => fn(ev));
    },
  };

  Object.defineProperty(globalThis, 'window', {
    value: mockWindow,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });

  return mockWindow;
}

class MockBroadcastChannel {
  static peers = new Map<string, Set<MockBroadcastChannel>>();
  readonly name: string;
  onmessage: ((ev: MessageEvent<unknown>) => void) | null = null;

  constructor(name: string) {
    this.name = name;
    if (!MockBroadcastChannel.peers.has(name)) {
      MockBroadcastChannel.peers.set(name, new Set());
    }
    MockBroadcastChannel.peers.get(name)?.add(this);
  }

  postMessage(data: unknown): void {
    const siblings = MockBroadcastChannel.peers.get(this.name);
    if (!siblings) return;
    for (const peer of siblings) {
      if (peer === this) continue;
      peer.onmessage?.({ data } as MessageEvent<unknown>);
    }
  }

  close(): void {
    MockBroadcastChannel.peers.get(this.name)?.delete(this);
  }
}

describe('tabLeader & multi-tab coordination (H4)', () => {
  const originalNavigator = globalThis.navigator;
  const originalBroadcastChannel = globalThis.BroadcastChannel;

  beforeEach(() => {
    MockBroadcastChannel.peers.clear();
    resetTabSyncBridgeForTests();
    installBrowserEnvironment();
    clearCachedDeviceBlocks();
    clearOfflineQueue();
  });

  afterEach(() => {
    resetTabSyncBridgeForTests();
    MockBroadcastChannel.peers.clear();
    Object.defineProperty(globalThis, 'navigator', {
      value: originalNavigator,
      configurable: true,
      writable: true,
    });
    if (originalBroadcastChannel) {
      Object.defineProperty(globalThis, 'BroadcastChannel', {
        value: originalBroadcastChannel,
        configurable: true,
        writable: true,
      });
    }
    vi.restoreAllMocks();
  });

  it('uses Web Locks API when available, honors ifAvailable/onBusy, and falls back when NotSupportedError', async () => {
    const heldLocks = new Set<string>();
    const requestMock = vi.fn(
      async <R,>(
        name: string,
        opts: { mode: 'exclusive' | 'shared'; ifAvailable?: boolean },
        cb: (lock: Lock | null) => Promise<R> | R
      ): Promise<R> => {
        if (opts.ifAvailable && heldLocks.has(name)) {
          return cb(null);
        }
        heldLocks.add(name);
        try {
          return await cb({ name, mode: opts.mode } as Lock);
        } finally {
          heldLocks.delete(name);
        }
      }
    );

    Object.defineProperty(globalThis, 'navigator', {
      value: { locks: { request: requestMock } },
      configurable: true,
      writable: true,
    });

    let releaseFirst!: () => void;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    const firstTask = withLeaderLock('atrium:test_lock', async () => {
      await firstGate;
      return 'leader-done';
    });

    await Promise.resolve();
    const skipped = await withLeaderLock(
      'atrium:test_lock',
      async () => 'should-not-run',
      { ifAvailable: true, onBusy: () => 'busy-skipped' }
    );
    expect(skipped).toBe('busy-skipped');

    releaseFirst();
    expect(await firstTask).toBe('leader-done');
    expect(requestMock).toHaveBeenCalledTimes(2);

    // Fallback path when navigator.locks rejects with NotSupportedError
    requestMock.mockRejectedValueOnce(Object.assign(new Error('Unsupported'), { name: 'NotSupportedError' }));
    const fallbackResult = await withLeaderLock('atrium:fallback_lock', async () => 'fallback-ok');
    expect(fallbackResult).toBe('fallback-ok');
  });

  it('serializes concurrent allocateFromDeviceBlock calls cleanly without duplicate sequence numbers', async () => {
    Object.defineProperty(globalThis, 'navigator', {
      value: {},
      configurable: true,
      writable: true,
    });

    const biz = '11111111-1111-4111-8111-111111111111';
    const br = '22222222-2222-4222-8222-222222222222';
    seedLocalDeviceBlock({
      businessId: clientModule.toValidUuid(biz),
      branchId: clientModule.toValidUuid(br),
      deviceId: 'dev-salon-01',
      docType: 'salon_ticket',
      fiscalYear: 2026,
      rangeStart: 1,
      rangeEnd: 10,
      nextNumber: 1,
      prefix: 'SAL',
      allocatedAt: '2026-11-29T10:00:00.000Z',
    });

    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        sequenceService.allocateFromDeviceBlock({
          businessId: biz,
          branchId: br,
          docType: 'salon_ticket',
          fiscalYear: 2026,
          deviceId: 'dev-salon-01',
        })
      )
    );

    const formatted = results.map((r) => r.data?.formattedNumber);
    expect(formatted).toEqual([
      'SAL-2026-00001',
      'SAL-2026-00002',
      'SAL-2026-00003',
      'SAL-2026-00004',
      'SAL-2026-00005',
    ]);
  });

  it('coordinates concurrent flushOfflineQueue calls through Web Lock ifAvailable so second tab skips cleanly', async () => {
    const heldLocks = new Set<string>();
    const requestMock = vi.fn(
      async <R,>(
        name: string,
        opts: { mode: 'exclusive' | 'shared'; ifAvailable?: boolean },
        cb: (lock: Lock | null) => Promise<R> | R
      ): Promise<R> => {
        if (opts.ifAvailable && heldLocks.has(name)) {
          return cb(null);
        }
        heldLocks.add(name);
        try {
          return await cb({ name, mode: opts.mode } as Lock);
        } finally {
          heldLocks.delete(name);
        }
      }
    );

    Object.defineProperty(globalThis, 'navigator', {
      value: { locks: { request: requestMock } },
      configurable: true,
      writable: true,
    });

    const upsertMock = vi.fn(async () => ({ error: null }));

    vi.spyOn(clientModule, 'isSupabaseConfigured').mockReturnValue(true);
    const clientSpy = vi.spyOn(clientModule, 'getSupabaseClient');
    Reflect.apply(clientSpy.mockReturnValue, clientSpy, [
      { from: () => ({ upsert: upsertMock }) },
    ]);

    enqueueMutation({
      kind: 'upsert',
      table: 'members',
      recordId: 'mem_sync_1',
      payload: { id: 'mem_sync_1', full_name: 'Nadia' },
    });
    expect(getOfflineQueueCount()).toBe(1);

    // Simulate Tab A holding the exclusive Web Lock while Tab B tries to flush
    let releaseOtherTab!: () => void;
    const otherTabLock = requestMock(
      'atrium:offline_queue_flush',
      { mode: 'exclusive' },
      () =>
        new Promise<void>((resolve) => {
          releaseOtherTab = resolve;
        })
    );

    const followerFlush = await flushOfflineQueue({ ignoreBackoff: true });
    expect(followerFlush).toEqual({ processed: 0, succeeded: 0, failed: 0, conflicts: 0 });
    expect(upsertMock).not.toHaveBeenCalled();

    releaseOtherTab();
    await otherTabLock;

    const leaderRes = await flushOfflineQueue({ ignoreBackoff: true });
    expect(leaderRes).toEqual({ processed: 1, succeeded: 1, failed: 0, conflicts: 0 });
    expect(upsertMock).toHaveBeenCalledTimes(1);
    expect(getOfflineQueueCount()).toBe(0);
  });

  it('delivers cross-tab BroadcastChannel and storage fallback notifications to listeners', () => {
    Object.defineProperty(globalThis, 'BroadcastChannel', {
      value: MockBroadcastChannel,
      configurable: true,
      writable: true,
    });

    const mockWindow = installBrowserEnvironment();
    resetTabSyncBridgeForTests();

    const received: TabSyncEvent[] = [];
    const queueKinds: string[] = [];
    let blockEvents = 0;

    const unsubMain = subscribeTabSyncEvents((ev) => received.push(ev));
    const unsubQueue = subscribeOfflineQueueChanges((kind) => queueKinds.push(kind));
    const unsubBlocks = subscribeDeviceBlockChanges(() => {
      blockEvents += 1;
    });

    // External BroadcastChannel tab emits queue + sequence updates
    const externalPeer = new MockBroadcastChannel(TAB_SYNC_CHANNEL_NAME);
    externalPeer.postMessage({
      topic: 'queue_updated',
      storageKey: 'atrium_offline_mutation_queue_v1',
      senderTabId: 'external_peer_tab',
      timestamp: Date.now(),
    });
    externalPeer.postMessage({
      topic: 'sequence_block_updated',
      storageKey: 'atrium_device_seq_blocks_v1',
      senderTabId: 'external_peer_tab',
      timestamp: Date.now(),
    });

    // Same-tab events are filtered out when senderTabId === getCurrentTabId()
    publishTabSyncEvent('state_updated', 'atrium_erp_desktop_v2');
    expect(received.every((ev) => ev.senderTabId !== getCurrentTabId())).toBe(true);
    expect(queueKinds).toEqual(['queue']);
    expect(blockEvents).toBe(1);

    // Fallback storage event triggers quarantine sync even without BroadcastChannel
    mockWindow.dispatchStorageEvent('atrium_offline_quarantine_v1');
    expect(queueKinds).toEqual(['queue', 'quarantine']);

    unsubMain();
    unsubQueue();
    unsubBlocks();
  });
});
