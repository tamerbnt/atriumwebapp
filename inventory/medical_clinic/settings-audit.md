# Screen Sheet — `medical_clinic`: Settings Disconnection Audit (`SettingsBusinessFiscalTab.tsx`)

## 1. Configured Settings for `medical_clinic`
Exposed in `src/components/screens/settings/SettingsBusinessFiscalTab.tsx:1601-1639` (`src/types/index.ts:6642-6644`; defaults `src/utils/businessConfig.ts:214-217` and `tradePresets.ts:281`):
1. **`categorySettings.cnasChifaEnabled`** (`LiveSwitch`, default `true`) — `"Enable CNAS / Chifa Reimbursement"` / `"Activer Tiers-Payant CNAS / Chifa"` (`L1603-1614`).
2. **`categorySettings.ordonnancePaperSize`** (`LiveSegmentedControl` `'A5' | 'A4'`, default `'A5'`) — `"Ordonnance Print Format"` / `"Format impression ordonnance"` (`L1615-1630`).
3. **`categorySettings.queueTicketPrefix`** (`LabelInput` max 8 chars, default `'M-'`) — `"Waiting Room Ticket Prefix"` / `"Préfixe file d'attente TV"` (`L1631-1638`).

---

## 2. Empirical Connection Verdict (`CONFIRMED` via Workspace Grep)
| Setting Key | Written By | Read By Home Setup Progress? | Read By Any `medical_clinic` Runtime UI or Business Logic? | Verdict |
|---|---|---|---|---|
| `cnasChifaEnabled` | `SettingsBusinessFiscalTab.tsx:1611` | **NO** | **NO.** Neither `MedicalBillingView.tsx`, `MedicalConsultationModal.tsx`, `MedicalPatientModal.tsx`, `MedicalPrescriptionsView.tsx`, nor `medicalData.ts` ever reads `cnasChifaEnabled`. Chifa bordereaux, CNAS splits, and 100% ALD toggles remain visible and active even when disabled. | **DISCONNECTED (`UI-ONLY` config)** |
| `ordonnancePaperSize` | `SettingsBusinessFiscalTab.tsx:1625` | Yes (`businessConfig.ts:1642`, setup completion) | **NO.** `MedicalOrdonnancePersonalizerModal.tsx:192` reads `formData.paperFormat` (`'A5'` default from practitioner's `ordonnanceTemplate`) and `MedicalPrescriptionsView.tsx` never imports `categorySettings.ordonnancePaperSize`. | **DISCONNECTED (`UI-ONLY` config)** |
| `queueTicketPrefix` | `SettingsBusinessFiscalTab.tsx:1637` | Yes (`businessConfig.ts:1642, 1659`, setup progress) | **NO.** `MedicalQueueView.tsx`, `MedicalConsultationModal.tsx`, `MedicalWaitingRoomTvModal.tsx`, and `medicalData.ts` never read `queueTicketPrefix` (`medicalData.ts:352-467` seeds `'T-101'..'T-104'`). | **DISCONNECTED (`UI-ONLY` config)** |

---

## 3. Observations (Evaluation Only)
- **O-MED-SET-01 (`3/3` `medical_clinic` `categorySettings` Disconnected):** `cnasChifaEnabled`, `ordonnancePaperSize`, and `queueTicketPrefix` are persisted in `businessConfig.categorySettings` (two of which affect Home setup completion meters in `businessConfig.ts`), yet zero medical runtime screens or `medicalData.ts` helpers read any of the `3` keys (`CONFIRMED`).
- **O-MED-SET-02 (DPO Law 18-07 Scope Anchored in Settings):** Unlike operational billing/prescription settings, `dpo_compliance_officer` relies on `settingsScope: 'law_18_07'` (`roleCatalog.ts:1174-1187`), granting Law 18-07 consent/DSR access inside Settings while omitting runtime role gating across clinical screens (`CONFIRMED`).
