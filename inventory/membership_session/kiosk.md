# Screen Sheet — `membership_session`: Front Desk Kiosk (`dashboard` when `staff`)

## 1. Header
- **Category:** `membership_session` (`CONFIRMED`: `src/components/screens/membership/GymFrontDeskKiosk.tsx:41`).
- **Roles:** Rendered by `App.tsx:2045-2046` **only** when `activeMembershipRole === 'staff'`. *Note:* `roleCatalog.ts:202-307` defines `front_desk` (not `'staff'`), so `'front_desk'` users actually receive `MembershipDashboardView` instead unless manually switched via legacy `'Staff'` label mapping (`CONFLICT`). Inside the Boutique tab (`L120`), delegates to `BoutiqueWorkspace` with `resolveBoutiquePermissions(role)`.
- **Route / Screen Key:** `dashboard` when `activeMembershipRole === 'staff'` (`App.tsx:2045`).
- **File:** `src/components/screens/membership/GymFrontDeskKiosk.tsx` (`1488L`; `24` direct AST interactive nodes).
- **How Reached:** Clicking `'Front Desk Kiosk'` (`dashboard`) when `activeMembershipRole === 'staff'`, or Home `HomeKioskCard` (`gym-front-desk`).
- **What It Is For (1 line):** High-speed reception kiosk for RFID/QR/name check-ins, expired/duplicate PIN overrides, paid walk-in day-pass ticketing, gate log inspection, and integrated boutique POS.

---

## 2. Layout
1. **Top BeadTabs Switcher (`L645-653`):** Switches between `'checkins'` (`Reception & Check-in`) and `'boutique'` (`Boutique & POS`). *(Uses custom wrapper state; Boutique renders `<BoutiqueWorkspace compactKiosk ... />` at `L656-662`.)*
2. **Check-ins View (`kioskTabTransition.settledTab === 'checkins'`):**
   - `OfflineRetryBanner` (`L638`) + `ScreenHeaderBar` (`Front Desk` / `Accueil` / `الاستقبال`) with primary CTA `+ Walk-in Pass` (`L674-678`).
   - `ScreenKpiBanner` (`L681-710`): `3` interactive filter KPI cards (`Today Entries`, `Access Denied`, `Daily Walk-ins`).
   - **Scanner Pod (`L713-917`):**
     - Barcode / RFID / Name search form (`onSubmit=handleScanSubmit`) with live autocomplete dropdown (top `8` matches) + `'Camera / NFC / RFID'` button + `'Validate'` submit button.
     - **Immediate Verification Banner (`L794-915`):** Green (Granted), Amber (Warning expiring or Duplicate `<5 min`), or Red (Expired / Exhausted / Blocked / Not found), with remaining days/sessions progress bar and conditional `PIN Override` CTA.
   - **Live Gate Log Pod (`L921-1010`):** Filtered live check-in feed with `ListAdvancedMenuButton` (`All`, `Granted`, `Warnings`, `Denied` + Reset), clickable rows opening inspector.
3. **Slide-Over Inspector (`KineticSlideOverInspector`, `L1015-1138`):** 3 binder tabs (`Passage & Accès`, `Forfait & Séances`, `Historique portique`).
4. **Modals (`L1145-1482`):** Walk-in Day Pass Modal, Printable Ticket Preview Modal, `PinVerificationModal`, Audit Override Reason Modal, and `UniversalCameraScannerModal`.

---

## 3. Data Shown
- **Selectors (`L84-118`):** `language`, `members`, `checkIns`, `walkIns`, `branches`, `currentBranch`, `isSyncing`, `networkMode`, `syncErrorMessage`, `activeMembershipRole`. *(Notice it does NOT select `businessConfig.categorySettings.defaultDayPassDzd` or `rfidExpiryWarningDays`.)*
- **Live Scan Matching (`L255-282`):** Auto-triggers lookup if input `scanInput` matches an exact `cardId` / `id` / `rfidUid` / `qrToken` or searches `fullName`, `phoneNumber`, `cardId`, `id`.
- **Gate Validation Rules (`L284-370`):**
  - Blocks Suspended/Banned -> Red Denied.
  - Blocks Expired / `remainingSessions <= 0` -> Red Denied + shows `kiosk-expired-override-btn`.
  - Detects duplicate check-in within `5` minutes (`300000ms`) -> triggers PIN override flow (`duplicate`).
- **Progress Bar Bug (`L1061`):** In the inspector `plan` tab, computes `pct = Math.min(100, Math.round((remaining / 30) * 100))` — assumes fixed denominator `30` days regardless of actual plan duration!

---

## 4. Controls (`24` Direct AST Interactive Nodes — Complete Inventory)
| # | Line | Control | Type | Visible / Disabled | Action / Effect |
|---|---|---|---|---|---|
| 1 | `L645` | `BeadTabs` | Segmented tab | Always | Switches `'checkins'` vs `'boutique'` (`UI-ONLY`). |
| 2 | `L714` | Scan `form` | Form submit | In `checkins` tab | Calls `handleScanSubmit` -> looks up top match or exact RFID and runs `handleValidateCheckIn` (`REAL`). |
| 3 | `L729` | Scan query `input` | Text input | Always in scanner pod | Updates `scanInput`; triggers autocomplete dropdown (`UI-ONLY`). |
| 4 | `L743` | `'Camera / NFC / RFID'` | `button` | Always | Opens `UniversalCameraScannerModal` (`UI-ONLY`). |
| 5 | `L755` | `'Valider'` / `'تحقق'` | Submit `button` | Always | Submits scan form (`REAL` via form). |
| 6 | `L773` | Autocomplete match row | `button` | When `searchResults.length > 0` | Calls `handleValidateCheckIn(m)` and clears input (`REAL` check-in log). |
| 7 | `L865` | `'PIN Override'` (`kiosk-expired-override-btn`) | `button` | When Denied & member present (`reason` expired/exhausted) | Opens `PinVerificationModal` in `'expired'` mode (`UI-ONLY` until PIN verified). |
| 8 | `L956` | Gate Log row | `button` | Always in log list | Opens `KineticSlideOverInspector` for clicked check-in (`UI-ONLY`). |
| 9 | `L1175` | Walk-in Modal `✕` | `button` | When `isWalkInModalOpen` | Closes walk-in modal (`UI-ONLY`). |
| 10 | `L1183` | Walk-in `form` | Form submit | Inside Walk-in modal | Calls `handleCreateWalkIn` -> `recordWalkInPass(...)` + opens printable ticket (`REAL`). |
| 11 | `L1189` | `'Nom du visiteur'` | `LabelInput` | Required in Walk-in modal | Sets `walkInName` (`UI-ONLY`). |
| 12 | `L1196` | `'Numéro de téléphone'` | `LabelInput` | Optional tel input | Sets `walkInPhone` (`UI-ONLY`). |
| 13 | `L1207` | Tariff quick chips (`500 DA`, `800 DA`, `1 000 DA`) | `LiveSegmentedControl` | Hardcoded options (`L1213-1217`) | Sets `walkInAmount` (`UI-ONLY`; ignores `defaultDayPassDzd`). |
| 14 | `L1219` | `'Montant personnalisé (DZD)'` | `LabelInput` (number) | Always in modal | Sets `walkInAmount` (`UI-ONLY`). |
| 15 | `L1231` | Payment method (`Espèces`, `BaridiMob`, `CIB`) | `LiveSegmentedControl` | Always in modal | Sets `walkInPaymentMethod` (`UI-ONLY`). |
| 16 | `L1253` | `'Appliquer Timbre Fiscal 1%'` | `input[type=checkbox]` | When `walkInPaymentMethod === 'cash'` | Sets `applyTimbreFiscal` (computes stamp duty preview, passed to `recordWalkInPass`). |
| 17 | `L1282` | Walk-in `'Annuler'` | `Button` | Inside Walk-in modal | Closes walk-in modal (`UI-ONLY`). |
| 18 | `L1290` | Walk-in `'Valider & Imprimer'` | Submit `Button` | Inside Walk-in modal | Submits Walk-in form (`REAL`). |
| 19 | `L1361` | Ticket Preview `'Fermer'` | `button` | When `lastPrintedTicket` | Clears `lastPrintedTicket` (`UI-ONLY`). |
| 20 | `L1371` | Ticket Preview `'Imprimer'` | `button` | When `lastPrintedTicket` | Calls `window.print()` and closes ticket (`PRINT`). |
| 21 | `L1445` | Override Reason `form` | Form submit | Inside `isOverrideReasonOpen` | Calls `handleConfirmDuplicateOverride` -> logs forced check-in + `auditLogs` entry (`REAL`). |
| 22 | `L1446` | `'Motif d’audit'` / `'Audit reason'` | `LabelInput` | Inside Override modal | Sets `overrideReason` (`UI-ONLY`). |
| 23 | `L1454` | Override `'Annuler'` | `Button` | Inside Override modal | Closes override modal (`UI-ONLY`). |
| 24 | `L1465` | Override `'Valider le passage'` | Submit `Button` | Inside Override modal | Submits override form (`REAL`). |

*Note:* Additional interactive triggers are delegated inside shared `ScreenHeaderBar` (`+ Walk-in Pass`), `ScreenKpiBanner` (3 KPI filter toggles), `ListAdvancedMenuButton` (status filter + reset), `PinVerificationModal`, `UniversalCameraScannerModal`, and `BoutiqueWorkspace`.

---

## 5. Modals, Drawers, Print & Export
- **Slide-Over Inspector (`L1015`):** `overview` (gate outcome, timestamp, card ID, reason), `plan` (remaining days/sessions + `/ 30` hardcoded bar), `history` (last 8 check-ins for that member).
- **Walk-in Printable Thermal Ticket (`L1303-1384`):** Fixed thermal-style ticket preview showing visitor name, date/time, payment method, base + optional 1% Timbre Fiscal total in `DA`, barcode/pass ID; triggers `window.print()`. *(Only `DA` label rendered; English mode falls back to French labels.)*
- **No CSV Export:** Unlike directory views, the Kiosk Gate Log has no CSV export control.

---

## 9. States, 10. Role Differences & 11. Vocabulary
- **Vocabulary (`CONFIRMED`):** Roughly `25+` inline ternary expressions check only `isRtl ? ... : ...` without an `en` branch (e.g., Walk-in modal labels, scanner placeholders, card titles, KPI labels, inspector tabs `L1051-1054`), so English (`language === 'en'`) renders French text (`Scanner Code-Barres`, `Émission Pass Séance Libre`, `Tarif de la séance (DZD)`). Currency hardcoded to `DZD`/`DA` (`L1214-1217, 1271, 1350`).

---

## 13. Observations (Evaluation Only)
- **O-MEM-KIO-01 (Disconnected `defaultDayPassDzd` & `rfidExpiryWarningDays` Settings):** Walk-in modal initializes `walkInAmount` to `''` (`L192`) and hardcodes `['500', '800', '1000']` segmented buttons (`L1213-1217`), ignoring `categorySettings.defaultDayPassDzd`. Expiry warning banner thresholds ignore `rfidExpiryWarningDays`.
- **O-MEM-KIO-02 (`front_desk` Role Never Reaches Kiosk):** Because `App.tsx:2045` checks `activeMembershipRole === 'staff'` while `roleCatalog.ts:220` names the receptionist role `'front_desk'`, receptionists logged in with `'front_desk'` cannot open `GymFrontDeskKiosk` (`CONFLICT`).
- **O-MEM-KIO-03 (English Mode Renders French & Hardcoded `30`d Progress Ratio):** Multiple Kiosk headings, Walk-in form labels, and inspector tabs branch only on `isRtl` (`ar` vs `fr`), displaying French copy when `language === 'en'`. Meanwhile inspector progress bar (`L1061`) divides `remaining / 30` instead of the member's actual `plan.durationDays`.
