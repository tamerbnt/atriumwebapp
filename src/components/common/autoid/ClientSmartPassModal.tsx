import React, { Suspense, useCallback } from 'react';
import { KineticModalShell } from '../../ui/kinetic';
import type { CrmCredential, CrmCredentialType } from '../../../types/index';

const CardStudioModalBody = React.lazy(() =>
  import('../cards/CardStudioModalBody').then((m) => ({
    default: m.CardStudioModalBody,
  }))
);

export interface ClientSmartPassSubject {
  id: string;
  vertical: string;
  businessId?: string;
  branchName?: string;
  fullName: string;
  roleLabel: string;
  subtitle?: string;
  phone?: string;
  email?: string;
  codeNumber?: string;
  qrToken?: string;
  barcodeValue?: string;
  rfidUid?: string;
  nfcUid?: string;
  validUntil?: string;
  statusLabel?: string;
}

export interface ClientSmartPassModalProps {
  isOpen: boolean;
  onClose: () => void;
  subject: ClientSmartPassSubject;
  subjects?: ClientSmartPassSubject[];
  locale: 'en' | 'fr' | 'ar';
  credentials?: CrmCredential[];
  onBindCredential?: (params: {
    type: CrmCredentialType;
    value: string;
    label?: string;
  }) => Promise<void> | void;
  onRevokeCredential?: (credentialIdOrType: string) => Promise<void> | void;
  showToast: (msg: string) => void;
}

export const ClientSmartPassModal: React.FC<ClientSmartPassModalProps> = ({
  isOpen,
  onClose,
  subject,
  subjects,
  locale,
  credentials = [],
  onBindCredential,
  onRevokeCredential,
  showToast,
}) => {
  const L = useCallback(
    (en: string, fr: string, ar: string) =>
      locale === 'ar' ? ar : locale === 'en' ? en : fr,
    [locale]
  );

  return (
    <KineticModalShell
      isOpen={isOpen}
      onClose={onClose}
      isPrintModal={true}
      maxWidthClass="max-w-5xl print:max-w-none"
      zIndexClass="z-[75]"
      scrimClassName="bg-[#1F1D1B]/55 print:p-0 print:bg-white print:static"
      ariaLabel={L('Client Card Studio', 'Studio Carte Client', 'استوديو بطاقة العميل')}
    >
      {isOpen ? (
        <Suspense
          fallback={
            <div className="p-10 text-center text-sm text-stone-500 bg-white dark:bg-[#262422] rounded-2xl">
              {L('Loading card studio...', 'Chargement du studio carte...', 'جارٍ تحميل استوديو البطاقة...')}
            </div>
          }
        >
          <CardStudioModalBody
            subject={subject}
            subjects={subjects}
            locale={locale}
            credentials={credentials}
            onBindCredential={onBindCredential}
            onRevokeCredential={onRevokeCredential}
            showToast={showToast}
            onClose={onClose}
          />
        </Suspense>
      ) : null}
    </KineticModalShell>
  );
};
