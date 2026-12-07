# Screen Sheet — Settings & Workspace Configuration Hub (Group 0)

## 1. Header
- **Category:** Shared across all 16 business categories (`CONFIRMED`: `src/components/screens/SettingsScreen.tsx:266-310`, `src/components/screens/settings/SettingsBusinessFiscalTab.tsx:314-350`)
- **Roles:** Role-gated across `owner` / executive roles, `law_18_07`-only viewers, and non-executive staff roles (`effectivePreferencesOnly` — `CONFIRMED`: `src/components/screens/SettingsScreen.tsx:370-388,537-552`)
- **Route / Screen Key:** `'settings'` (`SettingsScreen`), `'preferences'` (shared shell entry mapping to non-executive settings/preferences) (`CONFIRMED`: `src/App.tsx`, `src/components/screens/SettingsScreen.tsx:249-260`)
- **Files (29 files; 658 AST interactive controls across `g0_settings.json` [409] + `g0_settings_linked.json` [249]):**
  - Core shell & search index: `src/components/screens/SettingsScreen.tsx` (`2,769` lines; `59` AST controls), `src/components/screens/settings/SettingsAccordionRow.tsx` (`283` lines; `2`), `src/components/screens/settings/settingsSearchIndex.ts` (`629` lines)
  - Tabs & Pods (`11` files): `SettingsBusinessFiscalTab.tsx` (`1,888`L; `93`), `SettingsFormulesTab.tsx` (`1,191`L; `40`), `SettingsReferenceRatesTab.tsx` (`674`L; `20`), `SettingsGuideDocsTab.tsx` (`648`L; `10`), `AutoIdPeripheralsPod.tsx` (`325`L; `13`), `CardBrandingDefaultsPod.tsx` (`784`L; `25`), `DocumentNumberingPod.tsx` (`535`L; `12`), `DocumentTemplatesStudioPod.tsx` (`864`L; `27`), `FiscalCalendarClosurePod.tsx` (`373`L; `13`), `NotificationsPwaTab.tsx` (`380`L; `10`), `OrganizationAttachmentsPod.tsx` (`381`L; `11`)
  - Rewards Studio (`5` files): `rewards/RewardsStudioView.tsx` (`262`L; `1`), `rewards/RewardsAnalyticsPanel.tsx` (`215`L; `2`), `rewards/RewardsPolicyPanel.tsx` (`537`L; `29`), `rewards/RewardsProgramsRulesPanel.tsx` (`901`L; `36`), `rewards/RewardsSimulatorPanel.tsx` (`372`L; `6`)
  - Linked Modals & Embedded Workspaces (`10` files): `AuditLogViewerModal.tsx` (`333`L; `6`), `ReminderEngineWorkspace.tsx` (`670`L; `20`), `DataImportWorkspace.tsx` (`941`L; `45`), `SecurityRbacWorkspace.tsx` (`692`L; `13`), `SecuritySecondaryTabs.tsx` (`1,026`L; `65`), `PlatformGovernanceWorkspace.tsx` (`485`L; `20`), `PlatformGovernanceSecondaryTabs.tsx` (`969`L; `64`), `PayrollMigrationDryRunPanel.tsx` (`588`L; `5`), `WilayaTariffModal.tsx` (`369`L; `8`), `PWAInstallButton.tsx` (`120`L; `3`)
- **How Reached:** Sidebar `'Settings'` / `'Preferences'`, TopBar Account Menu item #10 (`settings` / `preferences`), Command Palette, Quick Onboarding relaunch cards, or `openSettingsFocus(targetTab, targetSection)` helper (`CONFIRMED`: `SettingsScreen.tsx:251-265`).
- **What It Is For (1 line):** Centralized tabbed settings, business legal/fiscal configuration, vertical operational parameters, catalog/rewards, hardware peripherals, license quotas, JSON backup/cloud sync, RBAC/Law 18-07 privacy, reminders, CSV/Excel import, and platform API/webhook governance.

---

## 2. Layout
1. **Top Action & Search Bar (`SettingsScreen.tsx:744-958`):**
   - Full-width `@atrium/core` `Seek` input (`Search settings...`) with floating `LivePopoverPanel` results grouped by tab (`settingsSearchIndex.ts`).
   - Action buttons on right: Desktop App (`navigate('desktop_upgrade')` — only `!isElectron()` & `onNavigate`) and Relaunch Setup Wizard (`openOnboarding()`, hidden when `effectivePreferencesOnly`).
   - Hidden JSON restore `<input type="file" accept=".json">` (`SettingsScreen.tsx:738`).
2. **Primary Horizontal `BeadTabs` (`SettingsScreen.tsx:960-976`):**
   - Visible tabs (default Phase 2.5 OFF, executive role): `business_fiscal`, `formules`, `numbering_docs`, `card_studio`, `fiscal_period`, `hardware_peripherals`, `reference_rates`, `guide`, `preferences`, `account_license`, `cloud_backup`, `branches_devices` (`12` tabs).
   - Phase 2.5 quarantined tabs (`QUARANTINED_SETTINGS_TABS` at `SettingsScreen.tsx:144-150`): `reminders`, `notifications_pwa` (also needs `isTasksModuleEnabled`), `data_import`, `security_rbac`, `platform_governance` (`5` tabs; total `17` possible tab keys).
3. **Role Notice Banner (`SettingsScreen.tsx:978-1003`):**
   - Amber/indigo notice when `effectivePreferencesOnly` (`!isExecutive`) or `isLaw1807Only`.
4. **`TabTransitionPanel` Body (`SettingsScreen.tsx:1005-2485`):**
   - Renders the active tab's lazy/eager panel with accordion rows (`SettingsAccordionRow`).
5. **Portals / Modals (`SettingsScreen.tsx:2491-2765`):**
   - Add Branch form modal (`showBranchModal`)
   - Authorize Terminal form modal (`showDeviceModal`)
   - JSON Restore Dry-Run Confirmation modal (`restoreSummary`)
   - Cloud Audit Log modal (`AuditLogViewerModal`)
   - Sub-screen modals (`WilayaTariffModal`, Formule CRUD modal, Archived Formule confirmation modal, Definitive Fiscal Closure double-confirm card, iOS PWA Install modal).

---

## 3. Data Shown
- **Preferences Tab (`SettingsScreen.tsx:1040-1954`):**
  - System Default language badge (`getSystemDefaultLanguage().toUpperCase()`), 4 language cards (`system|en|fr|ar`).
  - Dark mode toggle, 5 Theme Surface styles (`liquid|sandstone|atelier|paper|obsidian`), 4 Accent Palettes (`terracotta|ocean|emerald|graphite`).
  - Density segmented selector (`compact|default|comfortable`), Auto-hide Top Bar switch, Focus Mode switch, Restore Setup Banner button (when `!hideSetupBanner`? Wait: shows when `hideSetupBanner` is true — `L1651`).
  - Motion tier selector (`auto|calm|vibrant|off` + `resolvedMotionTier` & `(prefsMotionOverride || configMotionDefault)` readout), Workspace default switch (`applyMotionToWorkspace`), Mute Sound Effects switch, Volume slider (`0–100%`).
- **Business & Fiscal Tab (`SettingsBusinessFiscalTab.tsx:500-1888`):**
  - 3 BeadTabs (`profile_ids`, `category_rules`, `attachments`), 3 accordions (`biz_identity`, `fiscal_identifiers`, `vertical_rules`) + `OrganizationAttachmentsPod`.
  - Identity: Logo preview (`256px` min + transparency warning), Legal Name, Display Name, HQ Address, Phone, Email, 5 Document Accent swatches + color picker + hex input, Business Size (`solo|small|mid|enterprise`).
  - Fiscal: Profile Type (`society|auto_entrepreneur|liberal`), Tax Regime (conditional options), Currency (`DZD|EUR|USD`, locked badge when `currencyLocked`), TVA rate (`0|9|19|custom`), Timbre Fiscal switch, Legal Form (`EURL|SARL|SPA|SNC|EI|Auto-entrepreneur|Profession libérale|Association`), `RC`, `NIF`, `NIS`, `AI`, `Capital`, `N° immatriculation`, `NIN`, `IFU`, `License Label` (vertical-specific), `CCP`, `RIB`, `Invoice Footer`.
  - Vertical Operational Parameters (`L1285-1865`): 16 vertical branches switching ~45 sector-specific fields (`gym_crossfit` 4 fields, `beauty_salon` 3, `retail_supermarket` 6, `project_milestone` 3, `rental_hospitality` 3, `training_school` 3, `freelance_solo` 3, `b2b_distribution` 3, `medical_clinic` 3, `auto_repair_garage` 3, `real_estate` 3, `manufacturing_production` 3, `legal_accounting_firm` 3, `logistics_delivery` 3, `btp_construction` 3, `agriculture_farm` 3).
- **Formules & Rewards Studio Tab (`SettingsFormulesTab.tsx` + `rewards/*`):**
  - Trade preset selector (sector-filtered presets from `TRADE_PRESET_REGISTRY` showing `coming_soon` availability), Active Modules chips (`enabledModules`), Spaces/Courses quick counters (for `training_school` / `rental_hospitality`).
  - Catalog grid/list (`membershipPlans` / `servicesCatalog` / `categoryFormules`), search input, status filter (`active|archived|all`).
  - When `isRewardsModuleEnabled(accountId)`: nested `RewardsStudioView` (4 BeadTabs: `policy` [29 inputs/checkboxes/selects], `programs_rules` [Templates catalog + Create Program + Visual Rule Builder + Tiers + Manual Voucher Issue], `simulator` [replay engine + KPI breakdown + SCF journal preview], `analytics` [ROI KPIs, unnotified expiring lots action, batch expiry trigger]).
- **Numbering & Document Templates (`DocumentNumberingPod.tsx` + `DocumentTemplatesStudioPod.tsx`):**
  - Filterable document numbering series across 3 scopes (`all|category|platform`) showing `prefix`, `digits`, `pattern`, `nextSeq`, `resetCadence`, live sample preview.
  - Document Templates Studio (`catalog|defaults` BeadTabs, docType/scope filters, Paper Format `A4|thermal_80mm|thermal_58mm|A5`, 5 accent swatches, legal identifier checkboxes, columns toggle chips, Header/Watermark/Footer inputs, QR/Stamp/Signature/TaxBreakdown switches, live HTML print preview).
- **Client Card Studio (`CardBrandingDefaultsPod.tsx`):**
  - 80 branded card templates categorized across 5 tabs (`modern|luxury|gradient|minimal|sport`) with industry suggestions badge, alignment (`left|center`), badge placement, 8 color swatches + custom picker + saved custom palettes in state/localStorage, return info, logo upload, monochrome filter switch, live interactive Front/Back + 4mm safe zone + LTR/RTL card preview.
- **Fiscal Year & Closure (`FiscalCalendarClosurePod.tsx`):**
  - Active FY badge, FY start month/day, naming rule (`start_year|end_year|span`), soft-closed period date, max future posting days, closed months chips (`accountingPeriodClosedMonths`), Definitive Seal double-confirmation (`SEAL` / `SCELLER`).
- **Auto-ID & Hardware Peripherals (`AutoIdPeripheralsPod.tsx`):**
  - USB HID keyboard wedge toggles (`autoFocus`, `sound`, `beeps`, `keystrokeMs`, `prefixStrip`), Web NFC & Web Serial RFID pairing buttons, baud rate selector (`9600|19200|38400|57600|115200`), print format (`thermal_80|thermal_58|a4|a5|badge_cr80`), and read-only CRM outbound gateway status table (WhatsApp, SMS, Email fetched via `GET /api/crm/providers/status` — `L59-78`).
- **Reference Rates & Regulatory Tariffs (`SettingsReferenceRatesTab.tsx`):**
  - Tenant Wilaya Logistics Tariffs counter (`58` wilayas) + trigger for `WilayaTariffModal` (per-wilaya home/stop-desk/kg/fragile fees + reset).
  - National Statutory Rates catalog (IRG / SNMG / CNAS Employee & Employer / Exemption threshold), version publish form (admin gated via `adminStatus.isAdmin`), verify/supersede actions, permanently visible `ref-timbre-unverified-banner` (`L374-381`!).
  - 58 Wilayas directory with search filter and verify/verify-all actions.
- **Notifications & PWA (`NotificationsPwaTab.tsx` + `PWAInstallButton.tsx`):**
  - PWA Install status + iOS Safari manual instructions modal, Web Push permission/subscription trigger.
  - Channel Preference Matrix (`10` event rows × `3` switches: In-App, Email, Web Push) + 2 preset buttons (`Recommended`, `Minimal`).
  - Failed External Deliveries dead-letter log list.
- **Reminders (`ReminderEngineWorkspace.tsx` — Phase 2.5):**
  - Header scan/flush/reset bar; Quiet Hours schedule accordion (`startTime`, `endTime`, `allowInAppDuringQuiet`, timezone label); 13-event rules matrix table (Enable switch, Lead days 0–90, 4 channel toggle pills, CRM Template `<select>`, Quiet Respect switch); Delivery Log & Idempotency table (5 filter tabs, search box, up to 60 rows).
- **CSV / Excel Data Import (`DataImportWorkspace.tsx` — Phase 2.5):**
  - Download/Load Sample CSV bar; Step 1 Source config (10 entity types, 5 encodings, 4 delimiters, 3 duplicate policies, file upload `.csv,.xlsx,.xml,.txt` + raw paste box); Step 2 Column Mapping + Saved Templates CRUD + Auto-Map; Step 3 First 25 Rows Preview table; Step 4 Dry Run 5 KPIs, Errors table (max 100), CSV Error Export, Chunk Size selector (`100|250|500|1000`), Commit button; Step 5 Job History & One-Click Rollback.
- **Security, RBAC & Law 18-07 (`SecurityRbacWorkspace.tsx` + `SecuritySecondaryTabs.tsx` — Phase 2.5):**
  - 3 BeadTabs (`rbac`, `auth_policy`, `law_18_07`).
  - `rbac`: Role selector, Show All Roles toggle, Synchronized 4-tier Business Size switcher, Allowed Screens Preview chips, Permission Matrix (`18` `RBAC_RESOURCES` × `6` `RBAC_ACTIONS` = `108` cells; `owner` locked ON) + 4 presets (`defaults|operational|readonly|full`) + Reset Matrix.
  - `auth_policy`: Idle session minutes (`1–480`), PIN max attempts (`3–20`), PIN lockout seconds (`30–3600`), Require PIN on idle checkbox, Log sensitive reads checkbox, Lock Now button; Owner 2FA TOTP enrollment (Base32 secret, OTPAuth URI copy, 6 recovery codes, TOTP confirm/disable forms).
  - `law_18_07`: Non-certification amber warning banner, Counsel review status + retention days + ANPDP notes form, Consents Capture form & withdrawal list, DSR (Export/Erase/Rectify) form & JSON download / Erase / Reject row actions, Sensitive Vertical Read Audit table (last 25 reads).
- **Platform Governance (`PlatformGovernanceWorkspace.tsx` + `PlatformGovernanceSecondaryTabs.tsx` — Phase 2.5):**
  - 4 BeadTabs (`approvals`, `attachments`, `api_keys`, `webhooks`).
  - `approvals`: Sole-owner override checkbox, Approval Threshold rule creator (`APPROVAL_ACTION_SCOPES`, threshold DZD, Dual Control checkbox), Approval Request sandbox form & Approve/Reject queue.
  - `attachments`: Register Attachment form (`sizeBytes`, `retentionDays`, `legalHold`), Signed URL copy banner, attachments list (`Signed URL`, `Hold`, `Purge`), Custom Field definition form, Print Template quick editor.
  - `api_keys`: Create API Key form (label, RPM `10–6000`, `PLATFORM_API_SCOPES` chips), one-time plaintext reveal + Copy, Active/Revoked keys list with Revoke button.
  - `webhooks`: Create Webhook form (label, HTTPS URL, `PLATFORM_WEBHOOK_EVENTS` chips), one-time signing secret banner, Webhook endpoints list (`Pause/Resume`, simulated `200 OK` Test Delivery, simulated `502` Fail Delivery), Deliveries table (`Retry` simulated delivery).
- **Guide & Docs (`SettingsGuideDocsTab.tsx`):**
  - Interactive Tour Replay/Resume button, Beacon Dots toggle, Guided Missions accordion + Start Mission buttons, Reference Articles drawer cards, and DEV-only `Guide Developer Inspector (DEV)` (`import.meta.env.DEV`) with 16 category tour triggers + Reset Tour + Demo Complete button.
- **License & Plan (`SettingsScreen.tsx:2002-2085`):**
  - Active plan tier (`FREE|STANDARD|PRO|LIFETIME`), Voucher Redeem trigger (`onOpenVoucherModal`), Quotas table (`Branches`, `Staff`, `Active Products`), Get Desktop Upgrade modal triggers.
- **Cloud Sync & Backup (`SettingsScreen.tsx:2125-2353`):**
  - Supabase status badge, `Audit Log` button (`AuditLogViewerModal`), `Sync Now` button (`forceSyncNow`), JSON Export Backup button, JSON Restore Upload trigger, plus gated `PayrollMigrationDryRunPanel` (`Gate 4`).
- **Branches & Terminals (`SettingsScreen.tsx:2355-2485`):**
  - Branch list cards (`code`, `name`, `phone`, `address`), `Add Branch` button (or Desktop Upgrade fallback if plan quota reached), Authorized Terminals list with `Revoke` button and `Register Terminal` button.

---

## 4. Controls
*(Complete 658-control reconciliation map stored in `inventory/elements.csv` under `G0-SET-*`, `G0-AUD-*`, `G0-REM-*`, `G0-IMP-*`, `G0-SEC-*`, `G0-PLT-*`, `G0-MIG-*`, `G0-TAR-*`, `G0-PWA-*`.)*
- Key summary by file:
  - `SettingsScreen.tsx` (`59` controls): hidden file input, Search `Seek`, `LivePopoverPanel`, dynamic search result buttons, Desktop App button, Relaunch Setup Wizard button, 12/17-tab `BeadTabs`, 4 Language buttons, Dark Mode toggle, 5 Theme buttons, 4 Palette buttons, Density segmented, Auto-Hide toggle, Focus Mode toggle, Restore Banner button, Motion segmented, Motion Reset button, Apply Workspace Default toggle, Mute Sound toggle, Volume range (`0–100`), Redeem Voucher button, Get Desktop buttons (`3`), Audit Log button, Force Sync button, Backup Export button, Restore Upload button, Add Branch button, Authorize Terminal button, Revoke Terminal button, Add Branch modal (4 inputs, Cancel, Create), Add Device modal (2 inputs, Cancel, Authorize), Restore Confirmation modal (Cancel, Confirm Restore).
  - `SettingsBusinessFiscalTab.tsx` (`93` controls): 3 sub-tab `BeadTabs`, 3 `SettingsAccordionRow` toggles, Logo upload/change/remove (`3`), 5 identity inputs, 5 accent swatch buttons, color picker, hex input, Business Size segmented, 13 fiscal inputs/selects/switches + Timbre switch, ~45 vertical-conditional inputs/selects/switches, and 3 Save submit buttons.
  - `SettingsFormulesTab.tsx` (`40` controls): `BeadTabs`, Archived Formule dialog buttons (`2`), Trade Preset `<select>` + `<option>` + Apply button, Spaces/Courses jump buttons (`2`), New Formule button, Search input, Status segmented filter, Plan/Service/Formule row Edit/Duplicate/Archive/Delete buttons, and CRUD modal (`15` inputs/selects + Cancel + Submit).
  - `RewardsStudioView` + 4 panels (`74` controls): 4 `BeadTabs`, 2 Analytics action buttons, 29 Policy inputs/checkboxes/selects + Save submit, 36 Programs/Rules/Tiers/Vouchers inputs/selects/buttons, 6 Simulator inputs/selects/Run Replay button.
  - `DocumentNumberingPod.tsx` (`12`) + `DocumentTemplatesStudioPod.tsx` (`27`) + `CardBrandingDefaultsPod.tsx` (`25`) + `FiscalCalendarClosurePod.tsx` (`13`) + `AutoIdPeripheralsPod.tsx` (`13`) + `OrganizationAttachmentsPod.tsx` (`11`) + `NotificationsPwaTab.tsx` (`10`) + `SettingsReferenceRatesTab.tsx` (`20`) + `SettingsGuideDocsTab.tsx` (`10`) + `SettingsAccordionRow.tsx` (`2`).
  - Linked Workspaces (`249` controls): `ReminderEngineWorkspace` (`20`), `DataImportWorkspace` (`45`), `SecurityRbacWorkspace` (`13`), `SecuritySecondaryTabs` (`65`), `PlatformGovernanceWorkspace` (`20`), `PlatformGovernanceSecondaryTabs` (`64`), `AuditLogViewerModal` (`6`), `PayrollMigrationDryRunPanel` (`5`), `WilayaTariffModal` (`8`), `PWAInstallButton` (`3`).

---

## 5. Row and Bulk Actions
- **Formules Rows (`SettingsFormulesTab.tsx:743-935`):** `Edit`, `Duplicate` (generic formules), `Archive` / `Restore`, `Delete` (prompts archive warning if referenced by active records).
- **Terminals Rows (`SettingsScreen.tsx:2472`):** `Revoke` removes hardware authorization immediately.
- **Organization Attachments (`OrganizationAttachmentsPod.tsx:318-355`):** `Copy Signed Link`, `Toggle Legal Hold`, `Delete` (blocked if Legal Hold active).
- **Reference Rates Rows (`SettingsReferenceRatesTab.tsx:531-648`):** `Verify` rate version, `Supersede` older version, `Verify Wilaya`, `Verify All Wilayas`.
- **Import Jobs Rows (`DataImportWorkspace.tsx:905-930`):** `Export Errors CSV`, `Rollback Job`.
- **Law 18-07 Consents & DSR Rows (`SecuritySecondaryTabs.tsx:811-936`):** `Withdraw Consent`, `Download DSR JSON`, `Erase Subject Data`, `Reject DSR`.
- **Platform Governance Rows (`PlatformGovernanceWorkspace.tsx:448-465`, `PlatformGovernanceSecondaryTabs.tsx:324-940`):** `Approve`/`Reject` request; Attachment `Signed URL`/`Hold`/`Purge`; API Key `Revoke`; Webhook `Pause/Resume`/`Test 200`/`Sim Fail 502`/`Retry`.
- **Notifications Matrix Bulk Presets (`NotificationsPwaTab.tsx:261-276`):** `Recommended` and `Minimal` set all 10 events × 3 channels at once.
- **No multi-select checkbox bulk bars** exist inside any Settings table (`CONFIRMED`).

---

## 6. Detail Drawers and Inspectors
- **Inline Accordion Expanders (`SettingsAccordionRow.tsx`):** Every major settings block opens/closes smoothly with `focusSection` deep-link highlighting (`2.4s` brand ring).
- **Card Studio Live Preview Pane (`CardBrandingDefaultsPod.tsx:690-780`):** Live interactive card canvas inside `CardBrandingDefaultsPod` supporting Front/Back flip, 4mm bleed safe-zone overlay, and LTR/RTL toggle.
- **Template Live Print Preview (`DocumentTemplatesStudioPod.tsx:675-835`):** Live rendered HTML invoice/receipt preview updating on every checkbox/color/column change.

---

## 7. Modals and Popups
- **Settings Search `LivePopoverPanel` (`SettingsScreen.tsx:828-902`):** Floating search results listbox under the `Seek` bar; selecting an entry calls `navigateToSearchResult()` and highlights/expands the target accordion.
- **Add Branch Modal (`SettingsScreen.tsx:2491-2573`):** Name*, Code*, Phone, Address, validation alert if Name/Code empty or branch quota reached, Cancel / Create (`REAL`).
- **Authorize Terminal Modal (`SettingsScreen.tsx:2575-2633`):** Name*, Hardware ID*, Cancel / Authorize (`REAL` via `authorizeTerminal`).
- **JSON Restore Confirmation Modal (`SettingsScreen.tsx:2635-2763`):** Displays parsed backup stats (Entity count, Business count, File size, Schema version) after running `validateBackupPayload`, Cancel / `Confirm and Restore Database` (`REAL` — overwrites store + reloads).
- **Cloud Audit Log Modal (`AuditLogViewerModal.tsx:1-333`):** Filter by table name + action (`ALL|INSERT|UPDATE|DELETE`), paginated `Load More`, expandable JSON before/after diff viewer (`REAL` read-only Supabase query, disabled if offline/no Supabase).
- **Wilaya Tariff Grid Modal (`WilayaTariffModal.tsx:1-369`):** 58 wilayas inline numeric inputs (`homeDzd`, `stopDeskDzd`, `kgOverweightDzd`, `fragileDzd`), Reset to defaults, Cancel / Save Grid (`REAL`).
- **Formule Create/Edit Modal & Archive Warning Modal (`SettingsFormulesTab.tsx:480-516, 955-1190`):** Formule CRUD form + confirmation dialog forcing Archive instead of hard Delete when dependencies exist.
- **Definitive Fiscal Closure Double Confirm (`FiscalCalendarClosurePod.tsx:310-368`):** Inline red confirmation panel requiring `upToDate` + literal keyword `SEAL` (EN/AR) or `SCELLER` (FR).
- **iOS Safari PWA Install Modal (`PWAInstallButton.tsx:65-115`):** Explains Share -> Add to Home Screen steps (`UI-ONLY`).

---

## 8. Print and Export
- **JSON Full Database Backup (`SettingsScreen.tsx:2272`):** Downloads `atrium_backup_<date>.json` containing full encrypted/validated workspace snapshot (`LOCAL-ONLY` file export).
- **Data Import Sample CSV & Error Report CSV (`DataImportWorkspace.tsx:338,722,905`):** Downloads `atrium_template_<entity>.csv`, `import_errors_<entity>.csv`, and `job_errors_<id>.csv`.
- **Law 18-07 DSR JSON Export (`SecuritySecondaryTabs.tsx:579-595,912`):** Downloads `law1807_dsr_export_<id>.json` for a subject record.
- **Payroll Migration Dry-Run CSV & JSON Export (`PayrollMigrationDryRunPanel.tsx:240,249`):** Downloads migration diagnostic tables in CSV or JSON.
- **Document Template Print Preview (`DocumentTemplatesStudioPod.tsx`):** Configures layout/paper size (`A4|thermal_80mm|thermal_58mm|A5`), accent color, header/footer/watermark, legal IDs, and column visibility consumed by document print templates (`PrintSheetModal`).

---

## 9. States
- **Role-Restricted / Non-Executive (`effectivePreferencesOnly`, `SettingsScreen.tsx:978-992`):** Replaces Settings tabs with `preferences` + `guide` only and shows amber access banner.
- **Law 18-07 Officer Only (`isLaw1807Only`, `SettingsScreen.tsx:994-1003`):** Shows `preferences` + `guide` + `security_rbac` (locked to `law_18_07` sub-tab).
- **Regulated Verticals Rewards Lock (`RewardsPolicyPanel.tsx:56-65`):** `medical_clinic` and `legal_accounting_firm` keep Rewards disabled until Adviser/Order Attestation string is filled & saved (`saveRewardsPolicy`).
- **Supabase Unconfigured (`SettingsScreen.tsx:2140-2250`, `AuditLogViewerModal.tsx`, `PayrollMigrationDryRunPanel.tsx`):** Shows Offline/Local Mode indicators; `AuditLogViewerModal` displays unavailable notice; `PayrollMigrationDryRunPanel` disables live backfill until `VITE_ATRIUM_GATE4_PAYROLL_BACKFILL === 'true'`.
- **Search Empty (`SettingsScreen.tsx:860-874`):** Displays "No matching settings found".
- **Delivery Log / Imports / Consents / DSR Empty States:** Dedicated empty cards in `ReminderEngineWorkspace`, `DataImportWorkspace`, `SecuritySecondaryTabs`, `PlatformGovernanceSecondaryTabs`, `NotificationsPwaTab`.

---

## 10. Role Differences
- `canAccessRoute(..., 'settings')` + `permissionContext.isExecutive` (`SettingsScreen.tsx:370-388`) separates Owners/Executives (`12` default / `17` Phase 2.5 tabs) from Operational Staff (`2` tabs: `preferences`, `guide`, or `3` for `law_18_07` officer).
- RBAC Matrix itself locks `owner` / executive cells permanently ON (`SecurityRbacWorkspace.tsx:618-670`).
- Reference Rates Publish Version button & Verification controls require `isAdmin` check via `verifyNationalStatutoryRate` / `adminStatus.isAdmin` (`SettingsReferenceRatesTab.tsx:293-336`).
- Payroll Migration Inspector requires `canViewSensitivePayroll()` (`SettingsScreen.tsx:2321`).

---

## 11. Vocabulary
- **Mixed Strategy:** Core `SettingsScreen.tsx` tabs, language, sync, and Phase 2 workspaces (`phase2_rem_*`, `phase2_imp_*`, `phase2_sec_*`, `phase2_plat_*`, `ref_*`) use `t(key, language)` from JSON locale dictionaries (`207` unique `t()` keys across Settings files), whereas `SettingsBusinessFiscalTab.tsx`, `SettingsFormulesTab.tsx`, `CardBrandingDefaultsPod.tsx`, `DocumentNumberingPod.tsx`, `DocumentTemplatesStudioPod.tsx`, `FiscalCalendarClosurePod.tsx`, `AutoIdPeripheralsPod.tsx`, `NotificationsPwaTab.tsx`, and Rewards Studio use inline `L(en, fr, ar)` ternaries (`266` hardcoded string matches flagged by AST).
- **Missing Locale Key (`CONFIRMED`, `SettingsScreen.tsx:495`):** `t('settings_tab_notifications_pwa', language)` is missing from ALL 3 locale dictionaries (`en.json`, `fr.json`, `ar.json`)! When `isPhase2_5Enabled()` and `isTasksModuleEnabled()` are true, this tab label renders the raw key `'settings_tab_notifications_pwa'`.
- **Language Leak (`CONFIRMED`, `AuditLogViewerModal.tsx`, `WilayaTariffModal.tsx`, `SettingsScreen.tsx:1045-1950`):**
  - `AuditLogViewerModal` and `WilayaTariffModal` lack French (`fr`) branches cleanly in several controls (`isAr ? ... : isFr ? ... : ...` vs `isAr ? ... : ...`).
  - `SettingsScreen.tsx` has several EN-only `aria-label` attributes (`Toggle dark mode`, `Toggle Top Bar Auto-hide`, `Toggle Focus Mode`).
  - `RewardsSimulatorPanel.tsx:214-230` mentions `Chifa/Deposit/COD` even for non-medical/non-logistics categories.

---

## 12. What Each Control Does & Persistence Classification
- **Preferences (`SettingsScreen.tsx`):** Language, Theme, Accent Palette, Density, Auto-Hide Top Bar, Focus Mode, Motion Tier, Mute/Volume -> **`REAL` (`LOCAL-ONLY` device UI state via `localStorage` + CSS vars)**, EXCEPT `Apply to Workspace Default` motion toggle -> **`REAL`** (`updateBusinessConfigAction({ defaultMotionTier })` syncs to cloud via `configService`).
- **Business Identity, Fiscal Profile, Business Size, Vertical Operational Parameters (`SettingsBusinessFiscalTab.tsx`):** -> **`REAL`** (`updateBusinessIdentity`, `updateBusinessConfig`, `updateBusinessSize` -> store + IndexedDB/localStorage + Supabase async sync). *Note:* individual `categorySettings` keys vary widely in downstream consumption (audited in Step 5).
- **Formules & Trade Presets (`SettingsFormulesTab.tsx`):** Trade Preset Apply, New/Edit/Archive/Delete Formule/Plan/Service -> **`REAL`** (`applyTradePreset`, CRUD actions in store + Supabase).
- **Rewards Studio (`rewards/*`):** Policy, Programs, Kill Switch, Rules, Tiers, Manual Vouchers -> **`REAL`** (`upsertRewardPolicy`, etc.); Simulator Replay -> **`UI-ONLY`** (ephemeral replay calculation); `Send Notice` / `Process Eligible Expiry` -> **`PARTIAL` / `LOCAL-ONLY`**.
- **Document Numbering, Print Templates, Card Branding, Fiscal Calendar & Closure (`*Pod.tsx`):** -> **`REAL`** (updates `businessConfigs` + `platformPrintTemplates` + Undo entries).
- **Auto-ID & Hardware (`AutoIdPeripheralsPod.tsx`):** Keystroke/prefix/baud/print prefs -> **`LOCAL-ONLY`** (`saveAutoIdHardwareProfile` in `scanBus` localStorage); NFC/Serial test buttons -> **`UI-ONLY`** (browser Web NFC / Web Serial API test); CRM Outbound Gateways -> **Read-Only** (`fetch('/api/crm/providers/status')`).
- **Reference Rates & Wilaya Tariffs (`SettingsReferenceRatesTab.tsx`, `WilayaTariffModal.tsx`):** -> **`REAL`** (updates reference tariff / statutory catalog in store/Supabase).
- **Notifications & PWA (`NotificationsPwaTab.tsx`, `PWAInstallButton.tsx`):** Channel matrix & presets -> **`REAL`** (`notificationsService.savePreferences`); Web Push toggle -> **`LOCAL-ONLY` / `UI-ONLY`** (Browser Notification API); PWA Install / iOS guide -> **`UI-ONLY`**.
- **Reminders (`ReminderEngineWorkspace.tsx`, Phase 2.5):** Rules & Quiet Hours -> **`REAL`**; `Run Scan` & `Flush Deferred` -> **`PARTIAL` / `LOCAL-ONLY`** (creates in-app `notifications` and local `crmCommunicationLogs`, does NOT hit an external WhatsApp/SMS/Email server from browser — `store.ts:36145-36280`).
- **Data Import (`DataImportWorkspace.tsx`, Phase 2.5):** Template mapping save/delete & Batch Commit/Rollback -> **`REAL`** (bulk mutates entity slices + Undo/Job history).
- **Security, RBAC & Law 18-07 (`SecurityRbacWorkspace.tsx`, `SecuritySecondaryTabs.tsx`, Phase 2.5):** RBAC matrix, Session/PIN policy, Owner 2FA TOTP, Consents, DSR Export/Erase/Reject -> **`REAL`** (writes store + Supabase); DSR JSON Download -> **`EXPORT`**.
- **Platform Governance (`PlatformGovernanceWorkspace.tsx`, `PlatformGovernanceSecondaryTabs.tsx`, Phase 2.5):** Approval Rules/Requests, Attachments/Holds, Custom Fields, API Keys, Webhooks creation -> **`REAL`** (`store.ts`); **HOWEVER `Send Test Delivery (200)` / `Simulate Fail (502)` / `Retry` (`PlatformGovernanceSecondaryTabs.tsx:869-936`, `store.ts:40031-40089`) -> `MOCK` / `PARTIAL`** (never makes a real `fetch()` to `endpointUrl`; locally signs payload with HMAC and logs a synthetic `httpStatus: 200` or `502` delivery!).
- **Branches & Terminals & JSON Backup/Restore (`SettingsScreen.tsx`):** Add Branch, Authorize/Revoke Terminal, JSON Restore -> **`REAL`** (`LOCAL-ONLY` for JSON export download).

---

## 13. Observations (Evaluation Only)
- **O-SET-01 (Missing Locale Key in Live Code):** `t('settings_tab_notifications_pwa', language)` (`SettingsScreen.tsx:495`) has no entry in `en.json`, `fr.json`, or `ar.json` (`CONFIRMED` via AST & locale JSON lookup), causing a raw key string whenever Phase 2.5 + Tasks module are enabled.
- **O-SET-02 (Search Index vs UI Drift):** `settingsSearchIndex.ts:56-65` indexes `pref_layout` with keywords `"Layout, Sidebar & Typography Scale"` / `"Barre latérale et taille de police"`, whereas the actual rendered `pref_layout` panel (`SettingsScreen.tsx:1509-1672`) only contains Row Density, Auto-Hide Top Bar, Focus Mode, and Restore Setup Banner — no sidebar collapse mode or font size slider exists there (`CONFIRMED`).
- **O-SET-03 (Unconditional Hardcoded Warning Banner):** `SettingsReferenceRatesTab.tsx:374-381` renders `data-testid="ref-timbre-unverified-banner"` unconditionally in JSX regardless of whether rates are verified or unverified (`CONFIRMED`).
- **O-SET-04 (Simulated Webhook Transport):** In `PlatformGovernanceSecondaryTabs.tsx:866-940` backed by `store.ts:40031-40089`, the outbound Webhook test and retry buttons simulate HTTP status `200`/`502` completely client-side (`simulateHttpStatus`) without performing any network request to `webhook.endpointUrl` (`CONFIRMED`).
- **O-SET-05 (Cross-Category Copy in Rewards Simulator):** `RewardsSimulatorPanel.tsx:225` shows `Fiduciary Excluded (Chifa/Deposit/COD)` across all vertical categories even though Chifa applies to Medical and COD to Logistics/Commerce (`CONFIRMED`).
- **O-SET-06 (Dual Surface Overlap):** `Print Templates` are editable in two separate places with overlapping state: `DocumentTemplatesStudioPod.tsx` (in `numbering_docs` tab) and the smaller quick form inside `PlatformGovernanceSecondaryTabs.tsx:452-522` (`attachments` sub-tab of `platform_governance`). Similarly, `OrganizationAttachmentsPod.tsx` (in `business_fiscal`) duplicates attachment registration and legal holds also present in `PlatformGovernanceSecondaryTabs.tsx:203-378` (`CONFIRMED`).
- **O-SET-07 (Production Bundle Contains Dev Inspector):** `SettingsGuideDocsTab.tsx:568-644` defines `Guide Developer Inspector (DEV)` gated only by `import.meta.env.DEV` inside the production settings tab (`CONFIRMED`).
- **O-SET-08 (Accessibility / Language Mixing):** Native `<input>`, `<select>`, and icon-only buttons across Settings mix English `aria-label` strings (e.g., `"Toggle dark mode"`, `"Add/Delete"`) inside Arabic RTL and French interfaces; `AutoIdPeripheralsPod.tsx:204-226` passes empty string `""` or omits `aria-label` on `LiveSwitch` components where AST flagged empty labels (`CONFIRMED`).
