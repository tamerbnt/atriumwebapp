/**
 * Public Windows desktop installer metadata.
 * Hosted directly on GitHub Releases so zero installer bytes pass through Railway.
 * Downloading the installer is open to all users — authentication, RLS, and tier
 * licensing remain enforced inside the app and on the backend.
 */

const metaEnv = typeof import.meta !== 'undefined' ? (import.meta as any).env : undefined;

export const DESKTOP_DOWNLOAD_CONFIG = {
  appName: 'Atrium Desktop',
  version: '1.0.5',
  platform: 'Windows 10/11 (64-bit)',
  fileName: 'AtriumSetup-win-x64.exe',
  sizeBytes: 192778999,
  sizeLabel: '184 MB',
  sha256: 'DAF0F08E610554C326D425F3D7AAC8DD95515883F0A64E8465B090FBA02E0124',
  releasePageUrl: 'https://github.com/tamerbnt/atriumdesktopapp/releases/latest',
  downloadUrl:
    (typeof metaEnv?.VITE_DESKTOP_DOWNLOAD_URL === 'string' &&
      metaEnv.VITE_DESKTOP_DOWNLOAD_URL.trim()) ||
    'https://github.com/tamerbnt/atriumdesktopapp/releases/latest/download/AtriumSetup-win-x64.exe',
} as const;

export function triggerDesktopInstallerDownload(): void {
  if (typeof document === 'undefined') return;
  const anchor = document.createElement('a');
  anchor.href = DESKTOP_DOWNLOAD_CONFIG.downloadUrl;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.download = DESKTOP_DOWNLOAD_CONFIG.fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}
