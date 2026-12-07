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

initUnifiedMotionFromStorage();
initFluidScrollbar();
initHorizontalEdgeNav();
initSquircleEngine();
ensureModalTriggerTracking();

async function bootstrap() {
  await loadLocale(getResolvedInitialLanguage());
  createRoot(document.getElementById('root')!).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}

void bootstrap();
