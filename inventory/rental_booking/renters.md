# Screen Sheet — `rental_booking`: Renters & Organizers (`members`)

## 1. Header
- **Category:** `rental_booking` (`CONFIRMED`: `src/App.tsx:1483-1484`).
- **Roles:** Allowed in `roleCatalog.ts`: `owner`, `booking_agent`, `booking_manager`, `caisse_compta`, `branch_manager` (`roleCatalog.ts:686-757`). *(Denied to `logistics_tech` & `fleet_auditor`.)*
- **Route / Screen Key:** `members` (`CONFIRMED`: `src/App.tsx:1483`).
- **File:** `src/components/screens/venue/VenueRentersView.tsx` (`1480L`, `15` AST interactive elements; mounts `BookingModal`, `ClientSmartPassModal`, `PrintSheetModal`, `Crm360PartyDrawerSection`).
- **How Reached:** Sidebar `'Members'` / `'Locataires'` (`Sidebar.tsx:850-854`), `VenueHomeView` `'Renters Directory'` card, or Command Palette (`members`).
- **What It Is For (1 line):** Corporate and individual renter CRM directory managing KYC/driver's-license credentials, caution receipt printing (`A4` & `80mm`), QR/RFID smart pass badges (single or bulk CR80), and CRM 360° party linkage.

---

## 2. Layout
Top-to-bottom within `ScreenShell`:
1. **`ScreenHeaderBar` (`L600`):** Title (`venue_renters_page_title`), primary CTA `venue_renters_btn_add`.
2. **`ScreenKpiBanner` (`L611`):** `3` KPI cards (`emerald` Total Renters, `terracotta` Corporate Organizers, `dark` Cumulative Spend DZD).
3. **`ScreenPod` (`L654-848`):** `ScreenCollectionToolbar` (search `venue_renters_search_ph`, type filter `All | Corporate | Individual`, Filter Modal toggle, `'List' | 'Grid'`, CSV export) + `UniversalDataCollection` (`5` columns, bulk `CR80 Badges` + bulk Delete).
4. **Overlays:** `KineticFilterModal` (`L850`), 3-or-4-tab `KineticSlideOverInspector` (`L862`), Add/Edit Renter `KineticModalShell` (`L1175-1315`), `BookingModal` (`L1318`), `ClientSmartPassModal` (`L1345`), `PrintSheetModal` (`L1462`).

---

## 3. Data Shown
- **Store Selectors:** `rentalRenters`, `rentalBookings`, `securityDeposits`, `crmParties`, `crmCredentials`, `branches`, `currentBranch`, `currentBusiness`, `businessConfig`.
- **Table Columns (`L580`):** Renter (`fullName`, `companyName`), Contact (`phone`, `email`), Branch, Activity (`totalBookings`, `totalSpent`), Actions.
- **Filter Modal Sections:** Client Type (`All`, `Corporate`, `Individual`), Branch (if multi-branch).

---

## 4. Controls
*(Reconciles `1:1` with `cat_rental.json`: `15` interactive nodes in `VenueRentersView.tsx`.)*
| Loc | Type | Label / Key | Visible / Disabled Conditions | Handler / Action |
|---|---|---|---|---|
| `L959` | `InspectorWideButton` | `'New Booking'` / `'Nouvelle réservation'` / `'حجز قاعة جديدة'` | Inspector `dossier` tab | `() => { setBookingRenterId(renter.id); setIsBookingModalOpen(true); }` |
| `L1048` | `InspectorWideButton` | `'Print Caution Receipt (A4)'` / `'Imprimer Reçu Caution (A4)'` | Inspector `finances` tab | `() => { setCautionPrintFormat('a4'); setCautionPrintRenter(renter); }` |
| `L1057` | `InspectorWideButton` | `'80mm Caution Ticket'` / `'Ticket Caution 80mm'` | Inspector `finances` tab | `() => { setCautionPrintFormat('80mm'); setCautionPrintRenter(renter); }` |
| `L1200` | `button` | `X` close icon | Add/Edit Renter modal | `() => setIsAddModalOpen(false)` |
| `L1208` | `form` | Renter profile form | Add/Edit Renter modal | `handleSaveRenter` |
| `L1209` | `LabelInput` | `'Full Name *'` / `'Nom Complet *'` / `'الاسم الكامل *'` | Add/Edit Renter modal (`required`) | `setFullName` |
| `L1216` | `LabelInput` | `'Company or Organization Name'` | Add/Edit Renter modal | `setCompanyName` |
| `L1229` | `LabelInput` | `'Telephone *'` | Add/Edit Renter modal (`required`) | `setPhone` (default `'+213 '`) |
| `L1238` | `LabelInput:email` | `'Email Address'` | Add/Edit Renter modal | `setEmail` |
| `L1248` | `LabelInput` | `'National ID / RC / NIF'` | Add/Edit Renter modal | `setIdDocNumber` |
| `L1261` | `LabelInput` | `t('venue_depth_driver_license')` | Add/Edit Renter modal | `setDriverLicenseNumber` |
| `L1267` | `LabelInput:date` | `t('venue_depth_driver_license_exp')` | Add/Edit Renter modal | `setDriverLicenseExpiry` |
| `L1274` | `LabelTextarea` | `'Notes & Preferences'` | Add/Edit Renter modal | `setNotes` |
| `L1294` | `button` | `'Cancel'` / `'Annuler'` / `'إلغاء'` | Add/Edit Renter modal | `() => setIsAddModalOpen(false)` |
| `L1303` | `AtriumButton:submit` | `'Update Renter'` or `'Add Renter'` | Add/Edit Renter modal | Submits `<form>` -> `upsertRentalRenter` |

---

## 5. Row and Bulk Actions
- **Row Actions:** Inspect, Smart Pass / Badge (`setSmartPassRenter`), Edit (`handleOpenEdit`), Delete (`deleteRentalRenter`).
- **Bulk Actions:** `CR80 Badges` (`setBulkSmartPassRenters`) + Bulk Delete (`runUndoBatch`).

---

## 6. Detail Drawers and Inspectors
`KineticSlideOverInspector` (`L862-1170`, `3` or `4` tabs + `holdToDelete`):
1. **`dossier` (`Dossier` / `Profile`):** Contact, ID/RC, driver license + expiry, `'New Booking'` quick button, CRM Party link note *(label `'CRM Party (6.4)'` hardcoded EN at `L1142`)*, `InspectorNotesField` (`updateRentalRenter(renter.id, { notes })`, `L1153`).
2. **`bookings` (`Réservations` / `Bookings`):** Renter's bookings list.
3. **`finances` (`Finances`):** Caution ledger + `'Print Caution Receipt (A4)'` + `'80mm Caution Ticket'`.
4. **`crm360` (`CRM 360°`, when `isPhase2_5Enabled()`):** `<Crm360PartyDrawerSection />`.

---

## 7. Modals and Popups
- Add/Edit Renter `KineticModalShell` (`L1175-1315`), `<BookingModal />` (`L1318`), `<ClientSmartPassModal />` (`L1345` — binds/revokes RFID/QR credentials via `upsertCrmCredential` / `revokeCrmCredential`), `<PrintSheetModal />` (`L1462` — caution receipt in A4 or 80mm).

---

## 8. Print and Export
- **Caution Receipt (`PrintSheetModal`):** A4 and 80mm thermal variants with legal header, deposit table, and signature area.
- **CR80 Pass Cards (`ClientSmartPassModal`):** Single/bulk badge print/PNG/SVG.
- **CSV Export (`handleExportCSV`):** Exports `sortedRenters` via `downloadCsvSafe`.

---

## 9. States
- `SkeletonCollectionScreen`, `KineticEmptyStateMotion` when renters empty/filtered out.

---

## 10. Role Differences
- Zero role checks inside `VenueRentersView`: all allowed roles (`owner`, `booking_agent`, `booking_manager`, `caisse_compta`, `branch_manager`) can add/edit/delete/bulk-delete renters and issue/revoke CRM Smart Passes (`CONFIRMED`).

---

## 11. Vocabulary
- Mostly localized via `isAr`/`isFr` ternaries + `8` `t()` keys (`0` missing). Hardcoded `'CRM Party (6.4)'` label (`L1142`) and 5 example placeholders (`L1211-1263`).

---

## 12. What Each Control Does
- Submit Renter (`L1208`), Save Notes (`L1153`), Delete/Bulk Delete, Smart Pass Bind/Revoke (`L1359,1369`) -> **Data change (`REAL`)**.
- `'Print Caution Receipt (A4)'` / `'80mm Caution Ticket'` (`L1048,1057`) -> **Print (`UI-ONLY`)**.

---

## 13. Observations (Evaluation Only)
- **O-REN-RENT-01 (Sort Comparator Works Correctly Across All Keys):** Verified `VenueRentersView.tsx:225-244` sorts `renter`, `branch`, `bookings`, and `spent` (`asc`/`desc`) accurately, and `pinnedRenterIds` remain pinned first (ephemeral React state lost on reload) (`CONFIRMED`).
- **O-REN-RENT-02 (No Role Guard Between `booking_agent` / `caisse_compta` / `owner`):** Front-desk `booking_agent` and cashier `caisse_compta` both hold unguarded delete/bulk-delete and CRM credential revocation rights (`CONFIRMED`).
