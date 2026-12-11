import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Shield, KeyRound, Scale } from 'lucide-react';
import { BeadTabs } from '../../ui/live';
import { preloadTabModule, useTabTransition } from '../../../hooks/useTabTransition';
import { TabTransitionPanel } from '../../ui/skeleton/TabTransitionPanel';
import { SecurityRbacTabSkeleton } from '../../ui/skeleton/TabSkeletons';
import { useAtriumSelector } from '../../../services/store';
import { t } from '../../../utils/i18n';
import type { SecuritySecondarySubTab } from './SecuritySecondaryTabs';

const loadSecuritySecondaryTabs = () => import('./SecuritySecondaryTabs');
const SecuritySecondaryTabs = React.lazy(() =>
  loadSecuritySecondaryTabs().then((m) => ({ default: m.SecuritySecondaryTabs }))
);

interface SecurityRbacWorkspaceProps {
  law1807Only?: boolean;
  isViewOnly?: boolean;
  focusSection?: string | null;
  onClearFocus?: () => void;
}

export const SecurityRbacWorkspace: React.FC<SecurityRbacWorkspaceProps> = ({
  law1807Only = false,
  isViewOnly = false,
  focusSection,
}) => {
  const language = useAtriumSelector((s) => s.language);

  const [subTab, setSubTab] = useState<SecuritySecondarySubTab>(() => {
    if (law1807Only) return 'law_18_07';
    if (focusSection === 'sec_law_18_07') return 'law_18_07';
    return 'auth_policy';
  });

  useEffect(() => {
    if (law1807Only && subTab !== 'law_18_07') {
      setSubTab('law_18_07');
    }
  }, [law1807Only, subTab]);

  useEffect(() => {
    if (!focusSection) return;
    if (focusSection === 'sec_law_18_07') {
      preloadTabModule(loadSecuritySecondaryTabs);
      setSubTab('law_18_07');
    } else if (!law1807Only && focusSection === 'sec_auth_policy') {
      preloadTabModule(loadSecuritySecondaryTabs);
      setSubTab('auth_policy');
    }
  }, [focusSection, law1807Only]);

  const effectiveSubTab: SecuritySecondarySubTab = law1807Only ? 'law_18_07' : subTab;
  const tabTransition = useTabTransition(effectiveSubTab, {
    kind: 'bead',
    resetKey: law1807Only,
  });
  const displaySubTab = tabTransition.settledTab;

  const beadTabOptions = useMemo(
    () => [
      ...(!law1807Only
        ? [
            {
              value: 'auth_policy',
              label: t('phase2_sec_policy_tab', language),
              icon: <KeyRound size={20} strokeWidth={1.8} aria-hidden="true" />,
            },
          ]
        : []),
      {
        value: 'law_18_07',
        label: t('phase2_sec_law1807_tab', language),
        icon: <Scale size={20} strokeWidth={1.8} aria-hidden="true" />,
      },
    ],
    [law1807Only, language]
  );

  const handleSubTabChange = useCallback((val: string) => {
    setSubTab(val as SecuritySecondarySubTab);
  }, []);

  const handleTabHover = useCallback(() => {
    preloadTabModule(loadSecuritySecondaryTabs);
  }, []);

  return (
    <div className="flex flex-col gap-[var(--pod-gap,16px)]">
      <div className="sq-elev-card">
        <div
          data-sq="panel"
          className="bg-[var(--panel)] p-[var(--pod-pad,16px)] pb-3 flex flex-col gap-[var(--s3,12px)]"
        >
          <div className="flex items-center gap-[var(--s3,12px)]">
            <div
              data-sq="tile"
              style={{ backgroundColor: 'var(--atr-hl)', color: 'var(--brand-text)' }}
              className="w-[var(--tile,40px)] h-[var(--tile,40px)] flex items-center justify-center shrink-0"
            >
              <Shield size={20} strokeWidth={1.8} aria-hidden="true" />
            </div>
            <h2 className="t-pod text-[var(--ink)]">
              {t('phase2_sec_title', language)}
            </h2>
          </div>

          <BeadTabs
            value={effectiveSubTab}
            onValueChange={handleSubTabChange}
            onTabHover={handleTabHover}
            onTransitionSettle={tabTransition.notifySettled}
            aria-label={t('phase2_sec_title', language)}
            options={beadTabOptions}
          />
        </div>
      </div>

      <TabTransitionPanel
        isSwitching={tabTransition.isSwitching}
        revealKey={tabTransition.revealKey}
        skeleton={<SecurityRbacTabSkeleton subTab={tabTransition.activeTab} />}
      >
        <SecuritySecondaryTabs
          subTab={displaySubTab}
          language={language}
          isViewOnly={Boolean(isViewOnly && !law1807Only)}
        />
      </TabTransitionPanel>
    </div>
  );
};
