# Auto Garage — Billing, DGI Invoices, Fleets & Z-Close (`finance`)

## Header
- **Category:** `auto_garage`
- **Roles:** `gerant`, `reception_caisse`, `reception`, `caisse`, `branch_manager`, `fleet_account_manager` (`App.tsx:1628-1629`). Excluded: `mecanicien`, `magasinier`.
- **Route / Screen Key:** `finance`
- **Files:** `src/components/screens/garage/AutoGarageBillingView.tsx` (L1–2384)
- **How Reached:** Sidebar (`Finance` / `Devis` for reception), Home card (`gar-billing`).
- **Purpose:** Work order settlement & DGI 19% TVA + Art. 317 cash fiscal stamp invoicing, SCF journal posting, quote-to-invoice price drift alerts, credit-note (Avoir) OR reopening, B2B corporate fleet credit statements, and Z cash register closure.

## Layout
1. `ScreenHeaderBar`: Title (`Caisse` / `Billing` / `الفوترة`), primary CTA `"Point de Caisse (Z)"` (`L1100`).
2. `BeadTabs` (`Sections Caisse`): `'orders'` (`Ordres`), `'fleets'` (`Flottes`), `'invoices'` (`Factures`, count badge).
3. **Tab `orders`:** `ScreenKpiBanner` (Settled Orders, Pending Collection, Revenue + B2B Receivables + Timbre Fiscal) + `ScreenPod` (`ScreenCollectionToolbar` + `UniversalDataCollection`).
4. **Tab `fleets`:** `ScreenPod` with 3-column B2B Fleet cards showing NIF/NIS, vehicle count, payment terms (`days`), credit bar vs `creditLimitDzd`, and `"Relevé Mensuel"` button.
5. **Tab `invoices`:** `ScreenCollectionToolbar` + `UniversalDataCollection` issued invoices & cash slips.
6. `KineticSlideOverInspector` (order settlement view vs invoice fiscal view).
7. Modals: Payment/DGI Settlement (`L1747-1947`), A4 Printable DGI Invoice (`L1949-2154`), Point de Caisse Z Closure (`L2156-2257`), Reopen OR via Avoir (`L2259-2352`), `PrintSheetModal` (`80mm` Z slip or A4 Fleet statement), `ShareArtifactModal`.

## Data Shown & Table Columns
- **Pending/Settlement Orders Table (`L824-901`):** `N° OR`, `Véhicule & Immatriculation`, `Client & Compte` (`Flotte: X` / `Particulier`), `Succursale`, `Statut Règlement` (`Réglé & Livré` / `À Encaisser`), `Montant TTC` (sortable).
- **Issued Invoices Table (`L903-979`):** `N° Facture / BC` (`FAC-` / `BC-` + `orderNumber`), `Client & Véhicule`, `Succursale`, `Régime Fiscal` (`Facture Fiscale DGI` / `Bon de Caisse`), `Net Payé` (`netToPayDzd`, TVA, Timbre).
- **B2B Fleet Cards (`L1268-1409`):** `companyName`, `tradeName`, branch, NIF/NIS, `activeVehicleCount`, `paymentTermsDays`, `currentOutstandingDzd` / `creditLimitDzd` progress bar.
- **Computations:**
  - `resolveOrderAmounts` (`L220-233`): reads `workshopHourlyRate = currentBusinessConfig.categorySettings?.workshopHourlyRateDzd ?? 2500` (`L125-126`) as `Math.round(workshopHourlyRate * 1.5)` fallback when order has no labor lines/cost and `estimatedCostDzd === 0`.
  - `configuredTvaRate` (`L123`): `taxContext.isZeroTva ? 0 : (currentBusinessConfig.defaultTvaRate ?? 19)`.
  - `applyTimbre` (`L124`): `currentBusinessConfig.applyTimbreFiscal !== false`.
  - `computeGarageInvoiceTotalsCentimes` (`L403-410`), `detectQuoteToInvoicePriceDrift` (`L1862`), `buildGarageInvoiceScfDraft` -> `postManualJournalEntry`, `createUnifiedDocument`, `recordUnifiedPayment`.

## Controls & Modals Inventory (`GAR-BIL-*` `28` nodes)
- `BeadTabs` (`L1108`): `'orders'` / `'fleets'` / `'invoices'`.
- Fleet `"Relevé Mensuel"` (`L1334`): opens A4 `PrintSheetModal` with CSV export callback.
- Inspector Buttons (`L1634-1731`): `"Encaisser & Facturer (DGI)"`, `"Imprimer (FAC-..)"`, `"Réouvrir OR via Avoir"`.
- **Payment Settlement Modal (`L1747-1947`):**
  - `FiscalDateWarningBanner`, Regime toggles (`"Facture DGI (19% TVA)"` `L1795`, `"Bon de Caisse (Atelier)"` `L1807`), 4 Payment Method buttons (`especes`, `cib_dahabia`, `cheque`, `virement` `L1831`), Parts Discount `%` `LabelInput` (`L1882`), Drift warning, Live totals breakdown (using `configuredTvaRate`), `Annuler` (`L1937`), `"Valider l'Encaissement & Imprimer"` (`L1940`).
- **A4 Invoice Modal (`L1949-2154`):** Template watermark/accent/legal IDs via `useResolvedPrintTemplate` + `formatLegalIdsSummaryLines`; PNG (`L2108`), SVG (`L2124`), Partager (`L2140`), Fermer (`L2143`), `"Imprimer Document"` (`L2146`, `window.print()`).
- **Z-Close Modal (`L2156-2257`):** Totals by Espèces, CIB/Dahabia, Chèques & Virements; `Fermer` (`L2215`), `"Clôturer la Caisse (Z)"` (`L2218`, calls `closeCashRegisterZ()` & opens 80mm `PrintSheetModal`).
- **Reopen OR via Avoir Modal (`L2259-2352`):** Mandatory reason `LabelInput` >= 3 chars (`L2292`), `Annuler` (`L2304`), `"Émettre Avoir & Réouvrir OR"` (`L2307`, calls `createCreditNoteForDocument` + `reopenInvoicedWorkOrder`, `REAL`).

## Role Differences & Observations
- **Zero Role Restrictions Inside Component (`CONFIRMED`):** `AutoGarageBillingView.tsx` has **0** checks on `activeGarageRole`. Thus `reception` (sidebar labelled `'Devis'`) and `fleet_account_manager` (read/B2B focus) have unrestricted access to issue cash slips, execute `Clôturer la Caisse (Z)`, and issue Avoir credit notes to unlock invoiced work orders.
- **UI/Config Mismatch & Hardcoding (`CONFIRMED`):** `70` AST hardcoded strings in `AutoGarageBillingView.tsx` — including hardcoded `'19%'` strings at `L632`, `L1622`, `L1805` even when `configuredTvaRate` is changed in global settings.
