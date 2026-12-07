# Screen Sheet — `appointment_service`: Quick Chair Kiosk (`dashboard` when `staff`)

## 1. Header
- **Category:** `appointment_service` (`CONFIRMED`: `src/components/screens/appointment/SalonQuickChairKiosk.tsx:257`).
- **Roles:** Rendered by `App.tsx:2098-2101` **only** when `activeAppointmentRole === 'staff'`. **Routing Conflict:** `roleCatalog.ts:332-341` names the practitioner role `'stylist'` (`'staff'` is only an alias on `stylist`), so users with `activeAppointmentRole === 'stylist'` never reach `SalonQuickChairKiosk` via normal role selection (`CONFLICT`). Inside the `'boutique'` tab (`L790-811`), renders `<BoutiqueWorkspace compactKiosk ... />` gated by `resolveBoutiquePermissions('appointment_service', ...)` (which blocks `stylist` from Boutique!).
- **Route / Screen Key:** `dashboard` when `activeAppointmentRole === 'staff'` (`App.tsx:2098-2101`).
- **File:** `src/components/screens/appointment/SalonQuickChairKiosk.tsx` (`1509L`; `20` direct AST interactive nodes).
- **How Reached:** Sidebar `'Fauteuils' / 'Stations'` (`dashboard` when `activeAppointmentRole === 'staff'`), Home `HomeKioskCard` (`salon-chair-kiosk`), or Home Anchor CTA.
- **What It Is For (1 line):** Walk-in floor station board tracking chair/cabin progression (`waiting` -> `in_progress` -> `ready_checkout`), RFID/QR client pass scanning, fast checkout with fiscal stamp/rewards/80mm ticket, and boutique POS tab.

---

## 2. Layout
1. **Top `BeadTabs` Bar (`L792-805`):** Switches between `'chairs'` (`Postes & Fauteuils`) and `'boutique'` (`Boutique Retail`). When `'boutique'` settles, renders `OfflineRetryBanner` + `<BoutiqueWorkspace compactKiosk category="appointment_service" ... />` (`L807-814`).
2. **Chairs View (`kioskTab === 'chairs'`):**
   - `OfflineRetryBanner` (`L774`) + `ScreenHeaderBar` (`Fauteuils` / `Stations` / `المحطات`) with `+ Scan Pass` (`L822-835`) and `Walk-in` / `'Client sans RDV'` header primary action (`L833`).
   - `ScreenKpiBanner` (`L839-867`): `3` interactive filter KPI cards (`All Stations`, `In Service`, `Ready to Pay`).
   - **Workstations Pod (`L870-1060`):** `ListAdvancedMenuButton` (`all`, `available`, `in_progress`, `ready_checkout`) + grid of `4` clickable station cards (`Fauteuil 1..Cabine 4`), each with inline stage advance button (`Démarrer` -> `Prêt à encaisser` -> `Encaisser` or `Assigner` when free).
3. **Slide-Over Inspector (`KineticSlideOverInspector`, `L1063-1192`):** `3` tabs (`Poste & Statut`, `Prestation`, `Encaissement`), plus `Installer un Client au Fauteuil` button on vacant stations.
4. **Modals:**
   - Checkout Modal (`KineticModalShell`, `L1196-1308`): Gross total, `CheckoutRewardsWidget`, Art. 317 1% Timbre Fiscal calculation, `LiveSegmentedControl` payment method (`cash`, `baridimob`, `cib`, conditional `wallet`), Cancel & Confirm buttons.
   - Assign Walk-in Client Modal (`KineticModalShell`, `L1311-1423`): Form selecting station, client name/phone, service, and stylist.
   - Printable Receipt Modal (`KineticModalShell`, `L1426-1493`): Sequential ticket summary (`salon_ticket`), `Fermer`, `Imprimer` (`window.print()`).
   - `UniversalCameraScannerModal` (`L1496-1506`): QR/barcode/NFC pass lookup matching CRM credentials, `clientCode`, `qrToken`, or member ID (`L640-700`).

---

## 3. Data Shown
- **Hardcoded Stations (`L246-254`):** Defines `SALON_STATIONS` locally (`ws_1` Fauteuil 1, `ws_2` Fauteuil 2, `ws_3` Cabine Soins 1, `ws_4` Cabine Esthétique), ignoring `s.salonWorkstations` / `INITIAL_SALON_WORKSTATIONS` used by `AppointmentDashboardView`.
- **Station Runtime State (`L304-315`):** `activeStationState` tracks per-station client, service, stylist, stage (`waiting` | `in_progress` | `ready_checkout`), start timestamp, and elapsed minutes in **component local `useState`**.
- **Checkout Persistence (`handleConfirmCheckout`, `L530-625`):** Calls `createUnifiedDocument` + `checkoutAppointment`/`createUnifiedPayment` / sequential `salon_ticket` doc, computes 1% Timbre Fiscal on `cash` above 500 DA (LF 2025 Art. 317), redeems/accrues rewards via `CheckoutRewardsWidget` + `emitBusinessRewardEvent`, resets the station back to free, and sets `lastReceipt`. Does **not** link or update existing `Appointment` records on the scheduler.

---

## 4. Controls (`20` Direct AST Interactive Nodes — Complete Inventory)
| # | Line | Control | Type | Visible / Disabled Conditions | Action / Effect |
|---|---|---|---|---|---|
| 1 | `L793` | `BeadTabs` (`chairs` / `boutique`) | Tab strip | Always | Switches `'chairs'` vs `'boutique'` (`UI-ONLY`). |
| 2 | `L822` | `'Scan Pass'` / `'Scanner Pass'` | `Button` | In `chairs` mode | Opens `UniversalCameraScannerModal` (`UI-ONLY`). |
| 3 | `L943` | Workstation card tile | `button` | Always (`visibleStations`) | Opens `KineticSlideOverInspector` for `ws.id` (`UI-ONLY`). |
| 4 | `L1008` | Stage action (`Démarrer` / `Terminer` / `Encaisser`) | `button` | When station occupied | `waiting`->`in_progress`, `in_progress`->`ready_checkout` (local state `UI-ONLY`), `ready_checkout`->opens Checkout Modal (`UI-ONLY`). |
| 5 | `L1039` | `'Assigner'` | `button` | When station vacant | Preselects `ws.id` and opens Add Client Modal (`UI-ONLY`). |
| 6 | `L1179` | `'Installer un Client au Fauteuil'` | `InspectorWideButton` | Inside Inspector on vacant station | Closes inspector and opens Add Client Modal for `ws.id` (`UI-ONLY`). |
| 7 | `L1273` | Payment method (`Espèces`, `BaridiMob`, `CIB`, `Avoir`) | `LiveSegmentedControl` | Inside Checkout Modal | Updates `paymentMethod` (`UI-ONLY`). |
| 8 | `L1288` | Checkout `'Annuler'` | `Button` | Inside Checkout Modal | Closes Checkout Modal (`UI-ONLY`). |
| 9 | `L1296` | Checkout `'Valider'` | `Button` | Disabled while `isCheckingOut` | Executes `handleConfirmCheckout()` -> records sale/document/rewards/receipt (`REAL`). |
| 10 | `L1327` | Add Client modal `'Fermer'` (`✕`) | `button` | Inside Add Client Modal | Closes Add Client Modal (`UI-ONLY`). |
| 11 | `L1336` | Assign Walk-in `form` | `form` | Inside Add Client Modal | Submits `handleAddNewClientToStation` (`UI-ONLY` station assignment + optional CRM bind). |
| 12 | `L1342` | `'Poste'` | `LabelSelect` | Inside Add Client Modal | Sets `targetStationId` (`UI-ONLY`). |
| 13 | `L1355` | `'Nom du client'` | `LabelInput` | Inside Add Client Modal | Sets `newClientName` and clears matched `newClientPartyId` (`UI-ONLY`). |
| 14 | `L1369` | `'Téléphone'` | `LabelInput` | Inside Add Client Modal | Sets `newClientPhone` (`UI-ONLY`). |
| 15 | `L1379` | `'Prestation'` | `LabelSelect` | Inside Add Client Modal | Sets `selectedServiceId` (`UI-ONLY`). |
| 16 | `L1392` | `'Styliste'` | `LabelSelect` | Inside Add Client Modal | Sets `selectedStylistId` (`UI-ONLY`). |
| 17 | `L1406` | Add Client `'Annuler'` | `Button` | Inside Add Client Modal | Closes Add Client Modal (`UI-ONLY`). |
| 18 | `L1414` | Add Client `'Installer'` | `Button` (submit) | Inside Add Client Modal | Submits form (`UI-ONLY` local station state). |
| 19 | `L1472` | Receipt `'Fermer'` | `Button` | When `lastReceipt` present | Closes receipt preview (`UI-ONLY`). |
| 20 | `L1480` | Receipt `'Imprimer'` | `Button` | When `lastReceipt` present | Calls `window.print()` and clears `lastReceipt` (`PRINT`). |

*(Additional controls exist in shared `ScreenHeaderBar`, `ScreenKpiBanner`, `ListAdvancedMenuButton`, `CheckoutRewardsWidget`, `UniversalCameraScannerModal`, and `BoutiqueWorkspace`.)*

---

## 5. Modals, Drawers, Print & Export
- **Inspector (`L1063`):** 3 tabs (`Poste & Statut`, `Prestation`, `Encaissement`); `overview` exposes live timer, client, service, stylist; `checkout` shows gross DZD or vacant Assign CTA.
- **Checkout Rewards & Timbre (`L1230-1280`):** Applies loyalty/wallet/promo deductions before cash stamp duty, then emits `salon_ticket` receipt (`L1426`) printable via `window.print()`.
- **No CSV Export:** Chair board has no CSV export control.

---

## 9. States, 10. Role Differences & 11. Vocabulary
- **Vocabulary (`CONFIRMED`):** 18 AST `hardcodedStrings` plus numerous `isRtl ? ... : ...` ternaries lacking English (`en`) branches (e.g., `'Postes de Coiffage & Cabines'`, `'Client actif'`, `'Synthèse Poste'`, `'Espèces'`, `'Installer un Client au Fauteuil'`, `'Client :'`, `'Fermer'`, `'Imprimer'`, plus hardcoded `'DZD'`/`'DA'` at `L1247, 1270, 1387`).
- **Role Conflict (`CONFIRMED`):** `App.tsx:2098` gates `SalonQuickChairKiosk` exclusively behind `activeAppointmentRole === 'staff'`, while `roleCatalog.ts:332` defines `'stylist'` (leaving `'stylist'` unable to open this kiosk).

---

## 13. Observations (Evaluation Only)
- **O-APT-KIO-01 (`staff` vs `stylist` Routing & Boutique Sub-tab Conflict):** `App.tsx:2098` requires `activeAppointmentRole === 'staff'` to render `SalonQuickChairKiosk`, whereas `roleCatalog.ts:332` defines `'stylist'`. Even if `'staff'` is mapped to `'stylist'` inside `BoutiqueWorkspace` via `resolveBoutiquePermissions`, `stylist.allowedScreens` omits `'shop'`, creating conflicting permissions between the Kiosk's `'boutique'` tab and app-level routing (`CONFLICT`).
- **O-APT-KIO-02 (Hardcoded 4-Station List & Volatile Floor Queue):** `SalonQuickChairKiosk` initializes 4 hardcoded `SALON_STATIONS` (`L246-254`) instead of reading store `salonWorkstations` (`Dashboard` uses `s.salonWorkstations`), and active occupied chair state lives only in React `useState` (lost on navigation/refresh, with no link to `appointments`).
- **O-APT-KIO-03 (French Fallback in English Locale & Divergent Checkout):** Over 18 strings branch solely on `isRtl` (`ar` vs `fr`), rendering French in English mode (`language === 'en'`), and checkout follows a custom path (`salon_ticket`) separate from `AppointmentScheduleView` Quick Checkout and `AppointmentModal` settlement.
