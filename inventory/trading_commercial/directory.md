# Screen Sheet — `trading_commercial`: B2B Directory (`trading_directory` / `members`)

## 1. Header
- **Category & Roles:** `trading_commercial`; allowed in `TRADING_ROLES` (`roleCatalog.ts:934-1068`) for `gerant`, `commercial`, `directeur_commercial`, `comptable_daf`, `branch_depot_manager`, `purchasing_import_director`, `credit_controller` (`isReadOnlyAuditor: true`). Blocked for `magasinier` and `responsable_depot`.
- **Route / Screen Keys:** `'trading_directory'`, `'members'` (`App.tsx:1545-1546`).
- **Files:** `src/components/screens/trading/TradingDirectoryView.tsx` (`1,427L`; `7` direct AST interactive nodes) + `src/components/screens/trading/B2bEntityModal.tsx` (`517L`; `23` direct AST interactive nodes) + `Customer360Panel` + `ClientSmartPassModal`.
- **What It Is For (1 line):** B2B client and supplier master directory tracking Algerian fiscal IDs (`RC`, `NIF`, `NIS`, `AI`, `RIB/CCP`), credit ceilings, credit exposure, price tiers, CRM 360 history, and QR Smart Passes.

---

## 2. Layout
1. **`ScreenHeaderBar` (`L601`):** Title (`t('trading_directory_title', 'Partenaires')`), Primary CTA `+ Nouveau Client` / `Nouveau Fournisseur` (switches on `mode`, opens `B2bEntityModal`).
2. **`BeadTabs` (`L622`):** `mode`: `'clients' | 'suppliers'`.
3. **`ScreenKpiBanner` (`L643`):** Total Client Debt, Credit Limit / Utilization (`overLimitOnly` toggle on Over-Limit Clients KPI), Total Supplier Payable.
4. **`ScreenPod` (`L709-1115`):** `ScreenCollectionToolbar` (Search by company/NIF/RC/city/branch, Filter modal, List/Grid toggle, CSV export via `downloadCsvSafe`) + `UniversalDataCollection` (Client collection `L748` or Supplier collection `L943`, with bulk Smart Pass & CSV export).
5. **Slide-Over Inspector (`L1131-1400`):** Tabs `'fiche' | 'credit' | 'docs' | 'crm360'`, with `+ Créer document` (`L1243`, opens `CommercialDocComposerModal` for the selected client) and `Modifier la fiche` (`L1348`, opens `B2bEntityModal`), plus embedded `Customer360Panel`.
6. **Modals:** `B2bEntityModal`, `CommercialDocComposerModal`, `ClientSmartPassModal` (single & bulk).

---

## 3. Data Shown & Computed Values
- **Selectors (`L78-92`):** `b2bClients`, `b2bSuppliers`, `commercialDocs`, `branches`, `crmCredentials`, `currentBranch`.
- **Deep Focus (`L122-148`):** Listens for `window` event `atrium:focus-client-id`, auto-switching `clients`/`suppliers` mode and opening inspector.
- **Metrics (`L150-166`):** `totalClientDebt`, `totalCreditLimit`, `totalSupplierDebt`, `creditUtilization` %, `overLimitClients` (`outstandingBalance > creditLimit`).

---

## 4–12. Controls, Modals (`B2bEntityModal`), Settings Audit & Findings
- **`TradingDirectoryView.tsx` (`7` AST nodes — `TRD-DIR-001`..`TRD-DIR-007`):**
  - Client Row Edit (`L424`) & Delete (`L438` -> `deleteB2bClient`), Supplier Row Edit (`L531`) & Delete (`L545` -> `deleteB2bSupplier`), Mode `BeadTabs` (`L622`), Inspector `+ Créer document` (`L1243`), Inspector `Modifier la fiche` (`L1348`).
- **`B2bEntityModal.tsx` (`23` AST nodes — `TRD-ENT-001`..`TRD-ENT-023`):**
  - Close (`L237`), Form (`L248`), Company Name* (`L257`), Sector (`L265` — 7 French BTPH/FMCG sectors), Email (`L280`), Phone (`L288`), Address (`L298`), City (`L306`), RC (`L331`), NIF (`L340`), NIS (`L349`), AI (`L358`), RIB/CCP (`L368`), Contact Name (`L386`), Contact Role (`L395`), Contact Mobile (`L404`), Contact Email (`L414`), Payment Terms Days (`L434`), Credit Limit (`L452`), Default Payment Method (`L462`), Price Tier (`L476`: `standard | wholesale | vip | distributor`), Cancel (`L495`), Submit (`L503` -> `createB2bClient`/`updateB2bClient`/`createB2bSupplier`/`updateB2bSupplier` -> `REAL`).
- **CRITICAL SETTINGS DISCONNECT (`CONFIRMED` at `B2bEntityModal.tsx:92-97`):**
  - New entity defaults hardcode `paymentTermsDays = 30` (`L93`) and `creditLimit = 1000000` (`L96`). Neither reads `businessConfig.categorySettings.defaultNetDays` (`30`) nor `businessConfig.categorySettings.defaultCreditLimitDzd` (`500000`).
- **Missing Locale Key & RBAC Gap (`CONFIRMED`):**
  - `trading_directory_sections` (`L630`) is missing from `en.json`, `fr.json`, and `ar.json`.
  - Zero `isReadOnlyAuditor` check in `TradingDirectoryView`: `credit_controller` (`isReadOnlyAuditor: true`) sees `Edit`, `Delete` (`deleteB2bClient`), and `+ Créer document` buttons unobstructed (`CONFLICT` with `roleCatalog.ts:1056`).
  - `15` hardcoded strings in `TradingDirectoryView` + `12` French placeholders in `B2bEntityModal`.

---

## 13. Observations (Evaluation Only)
- **O-TRD-DIR-01 (`defaultCreditLimitDzd` Hardcoded `1,000,000` vs Settings `500,000`):** `B2bEntityModal.tsx:95-97` defaults new B2B client credit limit to `1,000,000` DZD and payment terms to `30` (`L93`) rather than reading `categorySettings.defaultCreditLimitDzd` (`500,000`) and `categorySettings.defaultNetDays` (`CONFIRMED`).
- **O-TRD-DIR-02 (`credit_controller` Audit Bypass & Missing Locale Key):** `TradingDirectoryView.tsx` has no `isReadOnlyAuditor` check, giving `credit_controller` live create/edit/delete controls; also `trading_directory_sections` (`L630`) is absent from `en/fr/ar.json` (`CONFLICT`).
