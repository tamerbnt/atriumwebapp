# Screen Sheet — `trading_commercial`: Catalog & Price Lists (`trading_catalog`)

## 1. Header
- **Category & Roles:** `trading_commercial`; allowed in `TRADING_ROLES` (`roleCatalog.ts:934-1068`) for `gerant`, `commercial`, `directeur_commercial`, `branch_depot_manager`. Blocked for `magasinier`, `responsable_depot`, `comptable_daf`, `purchasing_import_director`, `credit_controller`.
- **Route / Screen Key:** `'trading_catalog'` (`App.tsx:1547-1548`).
- **File:** `src/components/screens/trading/TradingCatalogView.tsx` (`1,604L`; `29` direct AST interactive nodes).
- **What It Is For (1 line):** B2B SKU/service catalog management with purchase cost, margin computation, TVA rates (`configuredDefaultTva`), +10 rapid replenish, CSV export, and tiered B2B price lists (`Grilles Tarifaires`: Standard, Wholesale, VIP, Distributor).

---

## 2. Layout
1. **`ScreenHeaderBar` (`L668`):** Title (`t('trading_catalog_title', 'Catalogue')`), Primary CTA (`+ Nouvel Article` / `+ Nouvelle Grille` when on `'pricelists'`, gated by `perms.canManageCatalogue`).
2. **`BeadTabs` (`L701`):** `activeTab`: `'products' | 'services' | 'pricelists'` (guarded by `useGuideEnsureTab`).
3. **`ScreenKpiBanner` (`L730`):** Active SKUs, Margin potential, Price Lists count, Low Stock count.
4. **`ScreenPod` (`L765-1130`):** Permission banner when `!perms.canManageCatalogue`, `ScreenCollectionToolbar`, either:
   - Native `<table>` for Price Lists (`L859-915`, `6` columns: `Nom de la Grille`, `Catégorie`, `Validité`, `Articles`, `Statut`, Actions), OR
   - `UniversalDataCollection` (`L918`) for Products/Services, with CSV export (`atrium-trading-catalog-YYYY-MM-DD.csv`).
5. **Slide-Over Inspector (`L1147-1335`):** Tabs `'fiche' | 'stock' | 'marge'`, including `InspectorWideButton` `+10 Stock immédiat` (`L1244`).
6. **Two Inline Modals:**
   - Article / Service Modal (`L1336-1424`).
   - Price List (`Grille Tarifaire`) Modal (`L1425-1600`).

---

## 3. Data Shown & Computed Values
- **Selectors (`L92-110`):** `products`, `tradingPriceLists`, `branches`, `currentBusinessConfig` (`defaultTvaRate ?? 19` used at `L132`!), `activeTradingRole`, `rbacMatrix`.
- **RBAC (`L120-131`):** Uses `resolveBoutiquePermissions('trading_commercial', ...)` -> `perms.canManageCatalogue` & `perms.isReadOnlyAuditor`.
- **Tax Connection (`CONFIRMED`):** `taxRate` initializes from `currentBusinessConfig.defaultTvaRate ?? 19` (`L132, 171`).

---

## 4–12. Controls, Modals, States & Findings
- **Interactive Controls (`29` AST nodes — `TRD-CAT-001`..`TRD-CAT-029`):**
  - Row Edit/Delete on Catalog (`L603`, `L616`) & Price Lists (`L887`, `L897`), Section `BeadTabs` (`L701`), Inspector `+10 Stock immédiat` (`L1244`).
  - Product Modal (`L1351-1417`): Form (`handleSubmit` -> `addProduct`/`updateProduct`), Name*, SKU, Unit, Sale Price HT (DA)*, Purchase Cost HT, TVA Rate select, Cancel, Save.
  - Price List Modal (`L1440-1594`): Form (`handleSubmitPriceList` -> `upsertTradingPriceList`), Name*, Client Tier*, Effective From*, Effective To, Active `LiveSwitch`, `Add Line` button, per-line Article `LabelSelect`, Min Qty `number`, Unit Price HT `number`, Discount % `number`, Remove line button, Cancel, Save Grille.
- **Missing Locale Key & Hardcoded Strings (`CONFIRMED`):**
  - `trading_catalog_sections` (`L705`) is missing from `en.json`, `fr.json`, and `ar.json`.
  - `40` hardcoded French strings in Product/Price List modals, table headers, and `'Prix Vente HT (DA) *'` (`L1385`).
- **Navigation Gap:** As documented on `TradingHomeView`, `trading_catalog` is present in `Sidebar.tsx` (`Articles`/`Catalog`) and `App.tsx`, but has no card on `TradingHomeView`.

---

## 13. Observations (Evaluation Only)
- **O-TRD-CAT-01 (Global Fiscal TVA Connected, Locale Key & Modal Localization Missing):** `TradingCatalogView.tsx:132` properly reads `currentBusinessConfig.defaultTvaRate`, whereas `trading_catalog_sections` (`L705`) is absent from all locale files and both inline modals + Price Lists table contain `40` hardcoded French strings (`CONFIRMED`).
