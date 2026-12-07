# Screen Sheet — `appointment_service`: Client Directory & Diagnostic CRM (`members`)

## 1. Header
- **Category:** `appointment_service` (`CONFIRMED`: `src/components/screens/appointment/AppointmentClientsView.tsx:58`).
- **Roles:** Allowed on `'members'` in `roleCatalog.ts:309-401` for `owner`, `stylist`, `reception_caisse`, `salon_manager`, and `branch_director` (plus `'staff'` via `App.tsx:2104-2110`). `stock_buyer` is excluded.
- **File:** `src/components/screens/appointment/AppointmentClientsView.tsx` (`1393L`; `7` direct AST interactive nodes). Also mounts `<AppointmentModal />`, `<ClientSmartPassModal />`, and `<Customer360Panel />`.
- **How Reached:** Sidebar `'Clients'` (`members`), Home cards (`salon-clients`, `salon-clients-staff`), Home Quick Action `add-client`, or Command Palette.
- **What It Is For (1 line):** Salon client directory with morpho-hair diagnostics, color formula log, allergy alerts, VIP promotion, CR80 smart-pass credential management, CRM 360° drawer tab, and direct booking.

---

## 2. Layout
1. **`ScreenHeaderBar` (`L781-806`):** Primary action `'Book Appointment'` (opens `AppointmentModal`), secondary `'New Client'` button when `onAddMember` prop provided (`L785-795`).
2. **`ScreenKpiBanner` (`L808-837`):** `3` KPI cards: `VIP Lounge Clients` (toggles `segmentFilter = 'vip'`), `Allergy & Safety Alerts` (toggles `segmentFilter = 'allergies'`, badge shows `totalFormulasCount formules`), and Dark KPI `Lifetime Salon Revenue` (`totalLifetimeSpend`).
3. **`ScreenPod` (`L839-946`):**
   - `ScreenCollectionToolbar` (`L840-867`): search input, segment tabs (`All`, `VIP`, `Walk-in`, `Alerts`), Filter Modal toggle, List/Grid toggle, CSV export.
   - `UniversalDataCollection` (`L878-944`): `5` columns (`Client & Contact`, `Diagnostic & Formula`, `Stylist`, `Spend & Visits`, `Branch`).
4. **Filter Modal (`KineticFilterModal`, `L948-958`):** Branch, Preferred Stylist, Hair Type (`Lisse`, `Ondulé`, `Bouclé`, `Frisé`), Segment.
5. **Slide-Over Inspector (`KineticSlideOverInspector`, `L960-1320`):** `3` standard tabs (`Diagnostic & Accueil`, `Formules Couleur`, `Visites & Notes`) + conditional `'CRM 360°'` tab when `isPhase2_5Enabled()` is true (`L986`), with `holdToDelete`.
6. **Child Modals (`L1323-1389`):** `<AppointmentModal initialClientId={bookingClientId} />` and `<ClientSmartPassModal />` (single or batch CR80 badge issuance & credential bind/revoke).

---

## 3. Data Shown
- **Data Filtering Bug (`L147-166`):** Filters `members` where `status !== 'Expired'` OR clientType `'walkin'` — wait: clients with `status === 'Expired'` are silently excluded unless `segmentData.hairType` or `colorFormulas` exists!
- **Silent Constant Fallbacks (`L451-452, 609, 626, 667, 685-693`):** Renders `'Ondulé'`, `'Mi-long'`, `'Sarah Louati'`, `'Cuir chevelu normal'`, `'Café noir'` as display/CSV fallbacks whenever `segmentData` fields are missing (`MOCK/FALLBACK` display).
- **CSV Export (`L426-463`):** `12` columns including QR Token, EAN-13 Barcode, RFID UID, and NFC UID pulled from `crmCredentials` or synthesized (`buildClientQrPassPayload` / `generateAlgerianEan13`).

---

## 4. Controls (`7` Direct AST Interactive Nodes — Complete Inventory)
| # | Line | Control | Type | Visible / Disabled | Action / Effect |
|---|---|---|---|---|---|
| 1 | `L786` | `'New Client'` / `'Nouveau Client'` | `AtriumButton` | When `onAddMember` prop supplied | Calls `onAddMember()` to open global Member modal (`UI-ONLY` modal open). |
| 2 | `L1022` | Formula entry `form` | `form` | Inspector `'formulas'` tab | Calls `handleAddFormula` -> prepends color formula to `member.segmentData.colorFormulas` (`REAL`). |
| 3 | `L1023` | `'Formule exacte (dosages, oxydant, patine)'` | `LabelInput` | Inspector `'formulas'` tab | Updates `newFormulaText` (`UI-ONLY`). |
| 4 | `L1034` | `'Styliste'` | `LabelSelect` | Inspector `'formulas'` tab | Sets `newFormulaStylist` from active `salonStylists` (`UI-ONLY`). |
| 5 | `L1043` | `'Temps de pose'` | `LabelInput` | Inspector `'formulas'` tab | Updates `newFormulaNotes` (`UI-ONLY`). |
| 6 | `L1054` | `'Enregistrer la Formule'` | `AtriumButton` (`submit`) | Inspector `'formulas'` tab | Submits `handleAddFormula` (`REAL`). |
| 7 | `L1263` | `'Contacter via WhatsApp'` / `'Message on WhatsApp'` | `a` link | Inspector `'overview'` tab when `phoneNumber` present | Opens `https://wa.me/...` in new tab (`Navigation`). |

*(Also renders `InspectorNotesField` at `L1136` saving `member.notes` -> `updateMember`, `InspectorQuickActions` for Book Appointment & Smart Pass modal, `KineticSlideOverInspector` `holdToDelete`, and collection row/bulk actions.)*

---

## 5. Row, Bulk Actions, Drawers, Modals, Print/Export
- **Row Fan Actions (`L700-732`):** `Prendre RDV` (`AppointmentModal`), `Dossier` (Inspector), `Supprimer` (immediate `deleteMember`).
- **Bulk Actions (`L922-940`):** `'Promouvoir VIP'` (`runUndoBatch` -> sets `membershipPlanName: 'VIP'`, `isVip: true`), `'Badges CR80'` (opens `ClientSmartPassModal` in bulk mode), and Bulk Delete (`runUndoBatch` -> `deleteMember`).
- **Inspector Tabs:** `overview` (Loyalty Balance, Morpho-Hair card, Drink/Stylist/Allergy alerts, Quick Actions + WhatsApp), `formulas` (add & list historical color formulas), `history` (matches `appointments.filter(a => a.clientName === client.fullName)` + inline `InspectorNotesField`), `crm360` (`Customer360Panel`).

---

## 9. States, 10. Role Differences & 11. Vocabulary
- **Hardcoded French (`25` AST `hardcodedStrings`):** Inspector formulas form, morpho cards, notes placeholder, headers, `pts`, `visites`, `Luxe Spa` fallback caption (`L835`), and CSV headers (`L428-435`) render French when `language === 'en'`.
- **Role Differences:** Zero internal RBAC checks; `stylist` can bulk-delete clients or promote VIPs without restriction.

---

## 13. Observations (Evaluation Only)
- **O-APT-CLI-01 (Fallback Display Constants & Exact Name Join in Visit History):** Missing `segmentData` fields silently render `'Sarah Louati'`, `'Ondulé'`, `'Mi-long'`, and `'Café noir'` in rows and CSV exports (`L451-452, 609, 626`), while Inspector Visit History joins appointments by string equality `a.clientName === client.fullName` (`L997`) instead of `clientId`, omitting appointments if the client's name was edited.
- **O-APT-CLI-02 (Hardcoded French Inspector & CSV Headers):** All 25 AST-flagged strings in formula entry, morpho-hair card, and `L428-435` CSV columns remain hardcoded French in English mode.
