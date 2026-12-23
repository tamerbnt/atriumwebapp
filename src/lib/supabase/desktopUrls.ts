/**
 * Resolves API URLs and public share origins cleanly for both web (Railway)
 * and desktop (WebView2 virtual host `https://app.local`).
 *
 * On web builds where `VITE_API_BASE_URL` / `VITE_PUBLIC_APP_ORIGIN` are unset,
 * behavior is 100% identical to before (relative `/api/*` and `window.location.origin`).
 */

function readEnv(key: string): string {
  const metaEnv = typeof import.meta !== 'undefined' ? (import.meta as any).env : undefined;
  const val = metaEnv?.[key];
  return typeof val === 'string' ? val.trim().replace(/\/+$/, '') : '';
}

function isLocalVirtualHost(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hostname === 'app.local';
}

/**
 * Resolves an `/api/*` path.
 * - Web (Railway): returns the path unchanged (same-origin relative URL).
 * - Desktop (WebView2 `app.local`): prepends `VITE_API_BASE_URL` when configured.
 */
export function resolveApiUrl(path: string): string {
  if (!path || !path.startsWith('/')) return path;
  const apiBase = readEnv('VITE_API_BASE_URL');
  if (apiBase && (isLocalVirtualHost() || readEnv('VITE_DESKTOP_APP') === 'true')) {
    return `${apiBase}${path}`;
  }
  return path;
}

/**
 * Resolves the real public-facing origin for emails, QR codes, tracking URLs,
 * and storefront links — preventing `https://app.local` from leaking to users.
 *
 * Do NOT use this for local WebView2 `baseHref` (print iframes) or local
 * OAuth popup `postMessage` targetOrigin matching.
 */
export function resolvePublicOrigin(fallback = ''): string {
  const configuredPublic = readEnv('VITE_PUBLIC_APP_ORIGIN') || readEnv('VITE_API_BASE_URL');
  if (configuredPublic && (isLocalVirtualHost() || readEnv('VITE_DESKTOP_APP') === 'true')) {
    return configuredPublic;
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return fallback;
}
