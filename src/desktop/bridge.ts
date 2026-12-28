/**
 * Type-safe two-way JS <-> C# bridge for Atrium WPF + WebView2 desktop builds.
 * Safe no-op/fallback when running inside a standard web browser (Railway/PWA).
 */

export interface DesktopAppInfo {
  appName: string;
  version: string;
  runtime: string;
  osVersion: string;
  dataFolder: string;
  isDebug: boolean;
}

export interface DesktopDialogResult {
  cancelled: boolean;
  paths: string[];
}

export interface DesktopSaveDialogResult {
  cancelled: boolean;
  path: string | null;
}

export interface DesktopNetworkStatus {
  isOnline: boolean;
}

export type DesktopWindowState = 'normal' | 'minimized' | 'maximized';

export type DesktopUpdatePhase = 'idle' | 'checking' | 'downloading' | 'ready';

export interface DesktopUpdateState {
  phase: DesktopUpdatePhase;
  version?: string | null;
  percent: number;
  releaseNotes?: string | null;
  lastError?: string | null;
  lastCheckedAt?: string | null;
}

export interface DesktopBridgeMethods {
  'app.getInfo': { params: void; result: DesktopAppInfo };
  'app.ready': { params: void; result: { ok: true } };
  'network.getStatus': { params: void; result: DesktopNetworkStatus };
  'dialog.openFile': {
    params: { title?: string; filter?: string; multiSelect?: boolean };
    result: DesktopDialogResult;
  };
  'dialog.saveFile': {
    params: { title?: string; defaultFileName?: string; filter?: string };
    result: DesktopSaveDialogResult;
  };
  'window.minimize': { params: void; result: { ok: true } };
  'window.maximize': { params: void; result: { ok: true } };
  'window.close': { params: void; result: { ok: true } };
  'window.getState': { params: void; result: { state: DesktopWindowState } };
  'window.startDrag': { params: void; result: { ok: true } };
  'window.focus': { params: void; result: { ok: true } };
  'window.setTheme': { params: { theme: 'light' | 'dark' }; result: { ok: true } };
  'update.getState': { params: void; result: DesktopUpdateState };
  'update.checkNow': { params: void; result: { ok: boolean } };
  'update.install': { params: void; result: { ok: boolean } };
  'shell.openExternal': { params: { url: string }; result: { ok: boolean } };
  'print.openDialog': { params: void; result: { ok: boolean } };
}

export interface DesktopBridgeEvents {
  'network:status-changed': DesktopNetworkStatus;
  'window:state-changed': { state: DesktopWindowState };
  'update:state-changed': DesktopUpdateState;
}

interface WebView2MessageEnvelope {
  kind?: 'response' | 'event';
  requestId?: string;
  ok?: boolean;
  data?: unknown;
  error?: { code?: string; message?: string };
  event?: string;
  payload?: unknown;
}

interface ChromeWebView {
  postMessage: (message: unknown) => void;
  addEventListener: (type: 'message', listener: (ev: { data: unknown }) => void) => void;
  removeEventListener: (type: 'message', listener: (ev: { data: unknown }) => void) => void;
}

function getWebView(): ChromeWebView | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { chrome?: { webview?: ChromeWebView } };
  return w.chrome?.webview ?? null;
}

export function isDesktopRuntime(): boolean {
  const metaEnv = typeof import.meta !== 'undefined' ? (import.meta as any).env : undefined;
  if (metaEnv?.VITE_DESKTOP_APP === 'true') return true;
  return getWebView() !== null;
}

export class DesktopBridgeError extends Error {
  public readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'DesktopBridgeError';
    this.code = code;
  }
}

type PendingEntry = {
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
  timer: ReturnType<typeof setTimeout>;
};

const pendingRequests = new Map<string, PendingEntry>();
const eventListeners = new Map<string, Set<(payload: unknown) => void>>();
let listenerAttached = false;
let requestCounter = 0;

function ensureMessageListener(): void {
  if (listenerAttached) return;
  const wv = getWebView();
  if (!wv) return;
  listenerAttached = true;

  wv.addEventListener('message', (ev) => {
    const raw = ev?.data;
    if (!raw) return;
    let msg: WebView2MessageEnvelope;
    if (typeof raw === 'string') {
      try {
        msg = JSON.parse(raw) as WebView2MessageEnvelope;
      } catch {
        return;
      }
    } else if (typeof raw === 'object') {
      msg = raw as WebView2MessageEnvelope;
    } else {
      return;
    }

    if (msg.kind === 'response' && msg.requestId) {
      const pending = pendingRequests.get(msg.requestId);
      if (!pending) return;
      pendingRequests.delete(msg.requestId);
      clearTimeout(pending.timer);
      if (msg.ok) {
        pending.resolve(msg.data);
      } else {
        pending.reject(
          new DesktopBridgeError(
            msg.error?.code || 'BRIDGE_ERROR',
            msg.error?.message || 'Desktop host returned an error.'
          )
        );
      }
      return;
    }

    if (msg.kind === 'event' && msg.event) {
      const listeners = eventListeners.get(msg.event);
      if (!listeners || listeners.size === 0) return;
      for (const fn of listeners) {
        try {
          fn(msg.payload);
        } catch (err) {
          console.warn('[desktopBridge] Event handler threw:', err);
        }
      }
    }
  });
}

function nextRequestId(): string {
  requestCounter += 1;
  return `req_${Date.now()}_${requestCounter}`;
}

export async function invokeDesktop<K extends keyof DesktopBridgeMethods>(
  method: K,
  params?: DesktopBridgeMethods[K]['params'],
  options?: { timeoutMs?: number; signal?: AbortSignal }
): Promise<DesktopBridgeMethods[K]['result'] | null> {
  const wv = getWebView();
  if (!wv) return null;

  ensureMessageListener();
  const timeoutMs = options?.timeoutMs ?? 15000;
  const requestId = nextRequestId();

  if (options?.signal?.aborted) {
    throw new DesktopBridgeError('ABORTED', 'Request was aborted before sending.');
  }

  return await new Promise<DesktopBridgeMethods[K]['result']>((resolve, reject) => {
    const cleanupAbort = () => {
      if (options?.signal) {
        options.signal.removeEventListener('abort', onAbort);
      }
    };

    const onAbort = () => {
      const pending = pendingRequests.get(requestId);
      if (!pending) return;
      pendingRequests.delete(requestId);
      clearTimeout(pending.timer);
      cleanupAbort();
      try {
        wv.postMessage({ kind: 'cancel', requestId });
      } catch {
        // Best-effort cancellation
      }
      reject(new DesktopBridgeError('ABORTED', 'Desktop bridge request aborted.'));
    };

    const timer = setTimeout(() => {
      pendingRequests.delete(requestId);
      cleanupAbort();
      reject(new DesktopBridgeError('TIMEOUT', `Desktop bridge timeout for ${method}`));
    }, timeoutMs);

    pendingRequests.set(requestId, {
      resolve: (val) => {
        cleanupAbort();
        resolve(val as DesktopBridgeMethods[K]['result']);
      },
      reject: (err) => {
        cleanupAbort();
        reject(err);
      },
      timer,
    });

    if (options?.signal) {
      options.signal.addEventListener('abort', onAbort, { once: true });
    }

    try {
      wv.postMessage({
        kind: 'request',
        requestId,
        method,
        params: params ?? null,
      });
    } catch (err) {
      pendingRequests.delete(requestId);
      clearTimeout(timer);
      cleanupAbort();
      reject(
        new DesktopBridgeError(
          'POST_FAILED',
          err instanceof Error ? err.message : 'Failed to post message to desktop host.'
        )
      );
    }
  });
}

export function onDesktopEvent<K extends keyof DesktopBridgeEvents>(
  event: K,
  handler: (payload: DesktopBridgeEvents[K]) => void
): () => void {
  if (!getWebView()) {
    return () => undefined;
  }
  ensureMessageListener();
  let set = eventListeners.get(event);
  if (!set) {
    set = new Set();
    eventListeners.set(event, set);
  }
  const wrapped = (payload: unknown) => handler(payload as DesktopBridgeEvents[K]);
  set.add(wrapped);
  return () => {
    set?.delete(wrapped);
  };
}

export const desktopBridge = {
  isDesktopRuntime,
  invoke: invokeDesktop,
  on: onDesktopEvent,
  getAppInfo: () => invokeDesktop('app.getInfo'),
  getNetworkStatus: () => invokeDesktop('network.getStatus'),
  openFileDialog: (params: DesktopBridgeMethods['dialog.openFile']['params'] = {}) =>
    invokeDesktop('dialog.openFile', params),
  saveFileDialog: (params: DesktopBridgeMethods['dialog.saveFile']['params'] = {}) =>
    invokeDesktop('dialog.saveFile', params),
  openExternal: async (url: string): Promise<boolean> => {
    const res = await invokeDesktop('shell.openExternal', { url });
    return Boolean(res?.ok);
  },
  openPrintDialog: () => invokeDesktop('print.openDialog'),
  setTheme: (theme: 'light' | 'dark') => invokeDesktop('window.setTheme', { theme }),
  minimizeWindow: () => invokeDesktop('window.minimize'),
  maximizeWindow: () => invokeDesktop('window.maximize'),
  closeWindow: () => invokeDesktop('window.close'),
  getWindowState: () => invokeDesktop('window.getState'),
  startWindowDrag: () => invokeDesktop('window.startDrag'),
  getUpdateState: () => invokeDesktop('update.getState'),
  checkForUpdates: () => invokeDesktop('update.checkNow'),
  installUpdate: () => invokeDesktop('update.install'),
  signalAppReady: () => invokeDesktop('app.ready'),
};
