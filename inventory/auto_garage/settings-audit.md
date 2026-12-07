# Auto Garage — Settings Audit (`settings-audit`)

## Scope & Sources
- **Settings UI:** `src/components/screens/settings/SettingsBusinessFiscalTab.tsx` lines `1642-1671`
- **Governing Config Object:** `currentBusinessConfig.categorySettings` (`SelectCurrentBusinessConfigFromState`)
- **Vertical Code Scanned:** `src/components/screens/garage/*`, `src/utils/garageDepth.ts`, `src/components/screens/home/ClinicalWorkshopHomeViews.tsx`

## Category-Specific Keys in `SettingsBusinessFiscalTab.tsx` (`auto_garage`)

| Setting Key | UI Label (EN / FR) | Input Type & Default (`SettingsBusinessFiscalTab.tsx`) | Runtime Readers Found | Connection Status | Exact Reality / Notes |
|---|---|---|---|---|---|
| `workshopHourlyRateDzd` | `Workshop Hourly Labor Rate (DZD/h)` / `Taux horaire main-d'œuvre (DZD/h)` | `number`, `min=0`, `step=100`, default `2500` (`L1644-1652`) | `src/components/screens/garage/AutoGarageBillingView.tsx:125-126` | **CONNECTED (PARTIAL)** | Read in `AutoGarageBillingView.tsx:125` as `const workshopHourlyRate = currentBusinessConfig.categorySettings?.workshopHourlyRateDzd ?? 2500; const defaultLaborFallback = Math.round(workshopHourlyRate * 1.5);` and used ONLY as fallback in `resolveOrderAmounts` (`L225`) when an order has neither `laborLines` nor `laborCostDzd` and `estimatedCostDzd === 0`. Meanwhile, `flatRateCatalog` in `garageData.ts` / `AutoGarageOrderDepthPanels.tsx` uses its own hardcoded `item.hourlyRateDzd` catalog rates rather than `workshopHourlyRateDzd`. |
| `warrantyDays` | `Repair Warranty (Days)` / `Garantie atelier (Jours)` | `number`, `min=0`, default `90` (`L1653-1660`) | **0 readers** across `src/components/screens/garage/` and `garageDepth.ts` (`grep` confirms zero matches) | **DISCONNECTED** | Saved to `currentBusinessConfig.categorySettings.warrantyDays`, never printed on DGI invoices (`AutoGarageBillingView.tsx:1966-2106`), never printed on Job Cards, and ignored by `AutoGaragePurchasingPanel.tsx` warranties tab (which reads per-PO `warrantyMonths`, defaulting to `12` at `AutoGaragePartsView.tsx:1700` or `'12'` at `AutoGaragePurchasingPanel.tsx:63`). |
| `warrantyKm` | `Repair Warranty (Kilometers)` / `Garantie kilométrique (km)` | `number`, `min=0`, `step=500`, default `5000` (`L1661-1669`) | **0 readers** across `src/components/screens/garage/` and `garageDepth.ts` (`grep` confirms zero matches) | **DISCONNECTED** | Saved to `currentBusinessConfig.categorySettings.warrantyKm`, never surfaced in repair orders, service reminders (`evaluateVehicleServiceReminders`), invoices, or job card printouts. |

## Global Business & Fiscal Settings Used by `auto_garage`
- `defaultTvaRate` / `useTaxRegimeContext()` (`AutoGarageBillingView.tsx:121-123`): **CONNECTED** (`configuredTvaRate = taxContext.isZeroTva ? 0 : (currentBusinessConfig.defaultTvaRate ?? 19)` passed to `computeGarageInvoiceTotalsCentimes`, though payment modal toggle label at `AutoGarageBillingView.tsx:1805` & `1622` still displays hardcoded text `'Facture DGI (19% TVA)'`).
- `applyTimbreFiscal` (`AutoGarageBillingView.tsx:124`): **CONNECTED** (`const applyTimbre = currentBusinessConfig.applyTimbreFiscal !== false` conditionally zeroes cash fiscal stamp at `L411-412`, `1860-1861`).
- `fiscalProfile` & `useResolvedPrintTemplate('facture', 'invoice')` (`AutoGarageBillingView.tsx:122, 240-243, 1959-2106`): **CONNECTED** (company name, RC/NIF/NIS/AI, watermark, accentColor, QR toggle, footerNote, signature label).

## Observations
- `auto_garage` has **1 of 3** `categorySettings` partially connected (`workshopHourlyRateDzd`, fallback-only) and **2 of 3** completely disconnected (`warrantyDays`, `warrantyKm`).
- Contrast between UI copy and live math (`CONFLICT`): While `AutoGarageBillingView.tsx:409` uses dynamic `configuredTvaRate` (and shows `TVA Réglementaire (${configuredTvaRate}%)` in the summary card at `L1914`), the payment type selector button text (`L1805`), inspector regime card (`L1622`), and CSV header (`L632`) still hardcode `'19%'`.
