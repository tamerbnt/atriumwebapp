import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import '@fontsource/space-grotesk/400.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/600.css';
import './index.css';
import { initUnifiedMotionFromStorage } from './utils/motionCoordinator';
import { initFluidScrollbar } from './utils/fluidScrollbar';
import { initHorizontalEdgeNav } from './utils/horizontalEdgeNav';
import { initSquircleEngine } from './utils/squircle';
import { ensureModalTriggerTracking } from './components/ui/kinetic/kineticModalTrigger';
import { loadLocale } from './utils/i18n';
import { getResolvedInitialLanguage } from './services/store';
import { registerSW } from 'virtual:pwa-register';

initUnifiedMotionFromStorage();
initFluidScrollbar();
initHorizontalEdgeNav();
initSquircleEngine();
ensureModalTriggerTracking();

// Case A Google Maps Quota & Billing Defense & PWA Service Worker Registration
if (typeof window !== 'undefined') {
  registerSW({ immediate: true });
  (window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  };
  const originalConsoleError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    const joined = args.map((a) => String(a ?? '')).join(' ');
    if (
      joined.includes('OverQuotaMapError') ||
      joined.includes('QuotaExceeded') ||
      joined.includes('BillingNotEnabledMapError') ||
      joined.includes('ApiNotActivatedMapError')
    ) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
    originalConsoleError(...args);
  };
}

async function bootstrap() {
  await loadLocale(getResolvedInitialLanguage());
  createRoot(document.getElementById('root')!).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}

void bootstrap();
