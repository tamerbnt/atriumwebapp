# Screen Sheet — `project_milestone`: Annonceurs & Clients Agence (`ProjectClientsView`)

## 1. Header
- **Category:** `project_milestone` (`CONFIRMED`: `src/App.tsx:1355,1431-1432`).
- **Roles:**
  - `direction` (`solo`, rank 8): permitted on `clients`, linked in Sidebar (`Sidebar.tsx:350-353`, `roleCatalog.ts:563`).
  - `account_director` (`large`, rank 6): permitted on `clients`, linked in Sidebar (`Sidebar.tsx:532-536`, `roleCatalog.ts:651`).
  - `chef_projet` (`small`, rank 4): permitted on `clients`, linked in Sidebar (`Sidebar.tsx:408-412`, `roleCatalog.ts:586`).
  - `compta` (`mid`, rank 4): permitted on `clients`, linked in Sidebar (`Sidebar.tsx:611-615`, `roleCatalog.ts:637`).
  - `crea`, `superviseur`, `rh`, `cfo_auditor`: **not permitted** (`roleCatalog.ts:598,611,626,664`).
- **Route / Screen Key:** `clients` (`src/App.tsx:1431-1432`).
- **Files:**
  - `src/components/screens/project/ProjectClientsView.tsx` (`210L`; `0` direct AST interactive nodes in `cat_project.json` — delegates UI & persistence to shared workspace)
  - Delegated workspace: `src/components/common/clients/VerticalClientsWorkspace.tsx` (`2,755L`)
  - Persistence service: `src/lib/supabase/services/verticalClientsService.ts` (`452L`, `tableName="pm_clients"`)
- **How Reached:** Sidebar `'Clients'` / `'العملاء'` (`Sidebar.tsx:350,408,532,611`), Command Palette (`routePermissions.ts:151`), or direct screen selection. *(Not linked in `ProjectHomeView` cards in `CoreBusinessHomeViews.tsx:580-920`.)*
- **What It Is For (1 line):** Directory and 360° CRM workspace for agency advertisers (`Annonceur`, `GrandCompte`, `Retainer`), tracking monthly retainers, linked `pmProjects`, print orders, BAT deliverables, fiscal IDs, Smart Passes, and unified billing.

---

## 2. Layout
Configured by `ProjectClientsView` (`L69-208`) and rendered in order by `VerticalClientsWorkspace` (`L1659-2753`):
1. **`ScreenHeaderBar`** (`VerticalClientsWorkspace.tsx:1660-1671`): `Briefcase` icon, title `'Annonceurs & Clients Agence'`, subtitle `'Comptes annonceurs, contrats Retainer mensuels, projets & validation BAT'`, and primary CTA `'Nouveau Annonceur'`. *(No `headerSecondaryActions` passed by `ProjectClientsView`.)*
2. **`ScreenKpiBanner`** (`L1673-1698`): 3 clickable/display KPI cards (`'Annonceurs actifs'`, `'BAT & Relances'`, and dark card `'MRR Retainers Agence'`).
3. **`ScreenPod`** (`L1700-1927`):
   - `LiveSegmentedControl` category tabs (`All`, `Annonceurs`, `Grands Comptes`, `Contrats Retainer`) (`L1703-1720`).
   - `ScreenCollectionToolbar` (Search, status chips `All | Active | VIP | Follow-up`, Filter modal toggle, `list | grid` toggle, CSV export, reset) (`L1723-1749`).
   - Smart Presets & Saved Smart Views bar (`Dormants 45j+`, `Dépassement plafond`, `NIF / RC manquant`, saved local views, `'+ Sauver Vue'`, `'Planche Badges CR80'`) (`L1752-1857`).
   - `TabTransitionPanel` -> `KineticCollectionStage<VerticalClientRecord>` (`L1859-1926`) rendering 5-column List or Grid cards.
4. **Overlays (`L1929-2751`):** `KineticFilterModal`, `KineticFloatingBulkBar`, 4-tab `KineticSlideOverInspector` (`Aperçu`, `Projets & BAT`, `Factures`, conditional `CRM 360°`), Add/Edit Client `KineticModalShell`, `ClientSmartPassModal` (single & A4 8-up CR80 sheet), conditional `UnifiedPaymentModal` & `UnifiedInvoiceComposerModal`, `UnifiedInvoicePrintModal`, and Bulk Omnichannel Campaign `KineticModalShell`.

---

## 3. Data Shown
- **Store & Service Sources:**
  - Hydrated via `verticalClientsService.fetchClients('pm_clients', businessId, branchId)` (Supabase `pm_clients` filtered by `facility_id` -> falls back to `localStorage` key `atrium_vertical_clients_v1` `pm_clients::${businessId}`), merged with `externalSeedRecords` mapped from `s.pmClients` (`ProjectClientsView.tsx:26,35-67`). Also runs `buildLegacyClientBackfillRecords` (`VerticalClientsWorkspace.tsx:488-531`, though `pmClients` is not in the legacy Group B backfill list).
  - Cross-referenced store slices (`ProjectClientsView.tsx:27-29`): `pmProjects`, `pmPrintOrders`, `pmBatDeliverables`, plus `crmParties`, `crmCredentials`, `crmMessageTemplates`, `unifiedDocuments`, `unifiedPayments`, `sales`, `branches`.
- **KPI Cards (`VerticalClientsWorkspace.tsx:915-940,1673-1698`):**
  1. `Annonceurs actifs`: `activeCount` (`lifecycleStage !== 'churned'`), badge `↗ {vipCount} VIP`.
  2. `BAT & Relances`: `attentionCount` (`at_risk` lifecycle, `at_risk`/`dormant` RFM, **or `balanceCentimes > 0`**).
  3. Dark card `MRR Retainers Agence`: sum of `balanceCentimes` converted to DZD (`totalBalanceDzd`), badge `{clients.length} clients agence`.
- **Table Columns (`ProjectClientsView.tsx:79-85`, default sort `name asc`, pinned first):**
  1. `Annonceur / Compte` (`fullName`, `phone || email || nif || '—'`, `VIP` badge if `vip` or pinned)
  2. `Formule` (`roleLabel`: `'Annonceurs'` | `'Grands Comptes'` | `'Contrats Retainer'` | raw fallback)
  3. `Santé RFM` (`{rfmLabel} ({score})`)
  4. `Retainer Mensuel` (overridden by `formatRowOverrides` at `L126-133`: `ret > 0 ? '{amount}/mois' : 'Au projet'`, secondary: `'{projCount} projet(s) · {contact_person}'`)
  5. `Pôle` (resolved branch name & code)
- **Filters & Presets (`VerticalClientsWorkspace.tsx:1582-1632,1703-1780`):**
  - Role tabs: `All`, `Annonceur`, `GrandCompte`, `Retainer`.
  - Toolbar Status chips: `All`, `Active`, `VIP`, `Attention` (plus `Archived` in Filter Modal).
  - Filter Modal sections: `RFM Segment` (`All`, `champion`, `loyal`, `promising`, `at_risk`, `dormant`), `Branch` (`All` + `branches`), `Lifecycle Stage` (`All`, `Active`, `VIP`, `Attention`, `Archived`).
  - Smart Presets: `dormant_45` (`recencyDays >= 45` or `at_risk`/`dormant`), `over_credit` (`creditLimitCentimes > 0 && balanceCentimes > creditLimitCentimes`), `missing_tax` (`!nif || !rc`).

---

## 4. Controls
`ProjectClientsView.tsx` itself contains **`0` AST interactive nodes** (`cat_project.json`). All interactive controls are rendered inside delegated `VerticalClientsWorkspace.tsx`:

| Location (`VerticalClientsWorkspace`) | Type | Label / Key | Visible / Disabled Conditions | Handler / Action |
|---|---|---|---|---|
| `L1665` | `ScreenHeaderBar` CTA | `'Nouveau Annonceur'` / `'Add Annonceur'` | Always | `openCreateModal(originEl)` -> opens Add modal (`L2247`) |
| `L1676,1683` | `ScreenKpiBanner` toggles | `'Annonceurs actifs'`, `'BAT & Relances'` | Always | Toggles `statusFilter` (`'Active'` / `'Attention'` <-> `'All'`) |
| `L1703` | `LiveSegmentedControl` | `All`, `Annonceurs`, `Grands Comptes`, `Contrats Retainer` | `roleTabs.length > 0` (`3` tabs configured) | `setRoleFilter` |
| `L1723` | `ScreenCollectionToolbar` | Search, `All\|Active\|VIP\|Follow-up` chips, Filter toggle, List/Grid toggle, CSV export, Reset | Always | Updates search, status, modal, viewMode, CSV download, reset |
| `L1764` | `button` (Smart presets) | `'Dormants 45j+'`, `'Dépassement plafond'`, `'NIF / RC manquant'` | `missing_tax` shown because `showFiscalFields` defaults `true` | `setSmartPreset` toggle |
| `L1788,1800` | `button` (Saved views) | `{sv.label}` & `X` remove | When saved views exist in `localStorage` for `'pm_clients'` | Applies saved filter tuple / removes from `localStorage` |
| `L1813-1843` | `button` / `form` | `'+ Sauver Vue'` -> text input + `'OK'` + `'X'` | Shown when `activeChips.length > 0` or open | Saves filter preset to `localStorage` (`max 24`) |
| `L1846` | `button` | `'Planche Badges CR80'` | `filteredClients.length > 0` | Opens batch `ClientSmartPassModal` (selected rows or top 8 filtered) |
| `L1875` | `KineticCollectionStage` | Select-all, Column sort headers (`name`, `role`, `rfm`, `balance`, `branch`), Row checkbox, Expand chevron, Row click, Edit, Smart Pass (`QrCode`), Delete | Always when items > 0; Empty state shows `"Add Annonceur"` | Selection, sorting, expansion, inspector open, edit modal, pass modal, delete |
| `L2254-2461` | Add/Edit `form` (`KineticModalShell`) | Required `fullName`; selects `clientRole` (`Annonceur`, `GrandCompte`, `Retainer`), `lifecycleStage`, `wilaya` (`58` wilayas); inputs `phone`, `email`, `address`, `balanceDzd` (`'Retainer Mensuel (DZD)'`), `creditLimitDzd`, `nif`, `rc`, `nis`, `ai`, extra fields `contact_person` & `retainer_monthly_dzd`, `tags`, `notes`; `'Annuler'`, `'Enregistrer'` | `formOpen` | Validates `fullName.trim()`, builds `VerticalClientRecord`, calls `upsertClientRecord` (`verticalClientsService.upsertClient` + `syncWithSupabase`) |
| `L2573-2708` | Bulk Campaign `form` | Selects `channel` (`whatsapp`, `sms`, `email`), `language`, optional `templateId`; inputs `subject` (email only), `body` (required); `'Annuler'`, `'Envoyer la campagne'` (disabled if sending or blank body) | `bulkCampaignOpen` | Loops selected clients -> `ensurePartyForEntity` + `dispatchCrmCommunicationViaServer` |

---

## 5. Row and Bulk Actions
- **Row Fan Actions (`VerticalClientsWorkspace.tsx:1123-1146`):**
  1. `Badge QR / NFC` -> opens `ClientSmartPassModal`.
  2. `Modifier {fullName}` -> `openEditModal`.
  3. `Supprimer {fullName}` (danger) -> `deleteClientRecord` (`verticalClientsService.deleteClient` -> `syncCoordinator.softDeleteRow`).
- **Detail Hover / Card Actions (`L1148-1188`):** `'Ouvrir fiche'`, `'Pass QR/NFC'`, `'CRM 360°'`, `'Modifier'`, `'Supprimer'`.
- **Floating Bulk Bar (`L1495-1517,1941-1948`):**
  - `'Passer VIP'` (`handleBulkVip` in `runUndoBatch` -> sets `lifecycleStage: 'vip'`)
  - `'Campagne CRM'` (`handleOpenBulkCampaign`)
  - `'Badges CR80'` (`handleOpenBadgeSheet`)
  - Standard bar Export CSV (`handleExportCsv`), Bulk Delete (`handleBulkDelete` in `runUndoBatch`), Clear selection.

---

## 6. Detail Drawers and Inspectors
**`KineticSlideOverInspector<VerticalClientRecord>` (`VerticalClientsWorkspace.tsx:1951-2244`):** Prev/Next navigation across `filteredClients`, Header `holdToDelete` -> `deleteClientRecord`.
1. **Tab `'overview'` (`Aperçu`, `L1993-2148`):**
   - `Quick actions` (`InspectorQuickActions`):
     1. `'Pass QR/NFC'` (primary) -> `setPassTarget(client)`
     2. `'Modifier'` -> `openEditModal(client)`
     3. `'Épingler VIP'` / `'Détacher'` -> toggles local `pinnedIds` `Set` (`UI-ONLY`)
     4. **`'Portail BAT'` (`ProjectClientsView.tsx:110-122`):** `domainQuickAction` that filters `pmProjects` by `client.id` and triggers an info toast: `` `${client.fullName}: ${count} projet(s) actif(s)` `` (no navigation).
   - KPI Card (`L2045-2078`): Category (`roleLabel`), RFM score (`0–100`) & progress bar, `Retainer Mensuel (DZD)` (`balDzd`), optional `Plafond crédit` (`limitDzd`).
   - **`Direction & Compte Agence` (`ProjectClientsView.tsx:134-149`):** `Contact Décideur` (`meta.contact_person || '—'`) and `Retainer Mensuel` (`formatMoney(meta.retainer_monthly_dzd || 0)`).
   - `Contact & Identité Fiscale`: Phone (copyable), Email (copyable), Wilaya (`ALGERIA_58_WILAYAS`), NIF (copyable), RC (copyable), optional NIS / AI.
   - `Notes internes` (`InspectorNotesField`): Calls `upsertClientRecord({ ...client, notes })` + info toast.
2. **Tab `'records'` (`'Projets & BAT'`, `ProjectClientsView.tsx:150-206`):**
   - `Budget Projets Consolidé` (`InspectorBigStat`): Sum of `budgetCapDzd` for projects matching `clientId === client.id || clientName === client.fullName` (case-insensitive), caption `{clientProjects.length} projet(s) · {clientBats.length} livrable(s) BAT`.
   - `Projets ({n})` list (`InspectorListItem`): Title, 8-char ID, deadline, `budgetCapDzd`, status badge. Empty text: `'Aucun projet assigné à cet annonceur.'`
   - `Commandes Print / Prod ({n})` list (conditional when `clientOrders.length > 0`, max `6` items): `orderNumber || projectTitle || id`, total unit count, status badge.
3. **Tab `'billing'` (`Factures`, `L2154-2224`):**
   - `Retainer Mensuel (DZD)` (`InspectorBigStat`): Displays `balDzd DZD` or `'Soldé'`; conditional `'Encaisser un règlement'` button when `balDzd > 0 && isPhase2_5Enabled()` -> opens `UnifiedPaymentModal`.
   - `Factures & Pièces`: Conditional `'+ Nouvelle'` button (`isPhase2_5Enabled()`) -> opens `UnifiedInvoiceComposerModal`; lists up to `10` `unifiedDocuments` matching `partyId` or `partyName` (clickable -> `UnifiedInvoicePrintModal`).
4. **Tab `'crm360'` (`CRM 360°`, `L1977,2226-2242`):** Rendered only when `isPhase2_5Enabled()`, mounts `<Customer360Panel />`.

---

## 7. Modals and Popups
1. **`KineticFilterModal`** (`L1929-1939`): RFM Segment tiles, Branch tiles, Lifecycle segmented bar, Reset.
2. **Add / Edit Annonceur `KineticModalShell`** (`L2247-2462`): Creates/updates `pm_clients` record; appends `contact_person` and `retainer_monthly_dzd` extra fields from `ProjectClientsView.tsx:97-109`.
3. **`ClientSmartPassModal`** (`L2465-2510` & `L2712-2751`): Single client QR/EAN-13/RFID/NFC badge & credential binding (`upsertCrmCredential`, `revokeCrmCredential`), or A4 8-up CR80 badge print sheet.
4. **Conditional `UnifiedPaymentModal`** (`L2513-2529`): `isPhase2_5Enabled()`; on payment recorded, **overwrites `balanceCentimes: 0`** on the client record (`L2525`).
5. **Conditional `UnifiedInvoiceComposerModal`** (`L2531-2558`): `isPhase2_5Enabled()`; creates unified `'facture'` with default item `'Annonceur'`, `unitPriceHt: 0`, `tvaPercent: 19`, then opens `UnifiedInvoicePrintModal`.
6. **`UnifiedInvoicePrintModal`** (`L2560-2564`).
7. **Bulk Omnichannel Campaign `KineticModalShell`** (`L2567-2709`).
8. **Toasts:** Missing name warning (`L813`), client saved (`L880`), `Portail Annonceur` info (`ProjectClientsView.tsx:116`), notes saved (`L2138`), campaign processed (`L1419`), Smart View saved (`L1473`), Smart Pass info (`L2508`).

---

## 8. Print and Export
- **CSV Export (`VerticalClientsWorkspace.tsx:1228-1266`):** `atrium-pm_clients-YYYY-MM-DD.csv`, `14` localized headers (`Full Name`, `Role`, `Phone`, `Email`, `Wilaya`, `NIF`, `RC`, `Lifecycle`, `RFM Tier`, `Balance (DZD)`, `QR Token`, `Barcode EAN-13`, `RFID UID`, `NFC UID`), honors current search, filters, and sort.
- **CR80 Badge Print (`ClientSmartPassModal`):** Single card or batch 8-up A4 sheet (`L1846,1510,2712`).
- **Unified Invoice Print (`UnifiedInvoicePrintModal`, `L2560`).**

---

## 9. States
- **Loading (`L1870-1873`):** Shows `'Chargement du répertoire clients...'` text only if `isLoading && clients.length === 0`. Otherwise optimistic `externalSeedRecords` (`pmClients`) renders immediately.
- **Empty (`L1891-1895`):** `KineticCollectionStage` renders empty prompt (`'Aucun(e) annonceur enregistré(e)...'`) with CTA to open Add modal; Inspector `'Projets & BAT'` shows `'Aucun projet assigné à cet annonceur.'` (`ProjectClientsView.tsx:184`).
- **Error / Offline:** Supabase fetch failure silently falls back to `localStorage` cache + `externalSeedRecords`; mutations write optimistically to local state and cache and queue via `syncCoordinator.mutateOrQueueUpsert` / `softDeleteRow`.
- **Feature Flag (`isPhase2_5Enabled()`):** Gates `CRM 360°` inspector tab, `'Encaisser un règlement'`, `'+ Nouvelle'` invoice button, and payment/invoice modals (`L1977,2162,2176,2214,2513,2531`).

---

## 10. Role Differences
- Neither `ProjectClientsView` nor `VerticalClientsWorkspace` checks `activePmRole` or read-only permissions internally (`CONFIRMED`). All 4 allowed roles (`direction`, `account_director`, `chef_projet`, `compta`) receive full read, create, edit, bulk-VIP, bulk-campaign, invoicing, payment, and delete capabilities (`CONFIRMED`).

---

## 11. Vocabulary
- **Mixed Fixed French & Trilingual (`CONFIRMED`):**
  - `ProjectClientsView.tsx` hardcodes **all props in French only** (not using `t()` or `L()`): title, subtitle, singular/plural labels, column headers (`'Annonceur / Compte'`, `'Formule'`, `'Santé RFM'`, `'Retainer Mensuel'`, `'Pôle'`), role tabs, KPI labels, `balanceLabel` (`'Retainer Mensuel (DZD)'`), `domainTabLabel` (`'Projets & BAT'`), `'Portail BAT'`, extra fields, `formatRowOverrides` (`'/mois'`, `'Au projet'`), and Inspector `'Projets & BAT'` headings remain French in EN and AR modes.
  - `VerticalClientsWorkspace` chrome uses trilingual inline `L(en, fr, ar)` localization (zero `t()` keys).

---

## 12. What Each Control Does

| Control / Group | Effect Type | Persistence Classification | Evidence |
|---|---|---|---|
| Category tabs, Status chips, Filter modal, Smart Presets, Search, Sort, ViewMode, Inspector tabs | UI state / Navigation | `UI-ONLY` | `VerticalClientsWorkspace.tsx:1703-1984` |
| Pin VIP (`pinnedIds` in Inspector) | UI state | **`UI-ONLY`** (lost on reload; resets on remount) | `VerticalClientsWorkspace.tsx:426,2016` |
| Save / Delete Smart View (`atrium_vertical_crm_smart_views_v1`) | Data change | `LOCAL-ONLY` (`localStorage`) | `VerticalClientsWorkspace.tsx:1450-1493` |
| `'Portail BAT'` Quick Action (`ProjectClientsView.tsx:110-122`) | UI feedback | `UI-ONLY` (shows toast with active project count; does not navigate or sync) | `ProjectClientsView.tsx:114-121` |
| Add / Edit Annonceur, Inline Staff Notes, Bulk VIP | Data change | **`PARTIAL`** (writes `atrium_vertical_clients_v1` cache + `pm_clients` upsert + `ensurePartyForEntity` + calls `syncWithSupabase()`, but `buildDbPayloadForVerticalClient` for `'pm_clients'` **drops `clientRole`, `notes`, and `creditLimitCentimes`** from the DB payload, and `pmClients` in Redux/store is not directly updated locally if offline) | `verticalClientsService.ts:192-218`, `ProjectClientsView.tsx:123-125` |
| Row / Inspector / Bulk Delete | Data change | `REAL` (`syncCoordinator.softDeleteRow('pm_clients', ...)` + cache removal, wrapped in `runUndoBatch` for bulk) | `VerticalClientsWorkspace.tsx:732,1293`, `verticalClientsService.ts:433` |
| Smart Pass Bind / Revoke Credential | Data change | `REAL` (`upsertCrmCredential` / `revokeCrmCredential` + `upsertClientRecord`) | `VerticalClientsWorkspace.tsx:2488-2507` |
| Bulk Omnichannel Campaign Send | Data change | `REAL` (`ensurePartyForEntity` + `dispatchCrmCommunicationViaServer` per recipient) | `VerticalClientsWorkspace.tsx:1367-1416` |
| Conditional Payment (`UnifiedPaymentModal`) & Invoice (`UnifiedInvoiceComposerModal`) | Data change | `REAL` (unified payment/invoice creation + resets `balanceCentimes` to `0` on payment) | `VerticalClientsWorkspace.tsx:2513-2558` |
| CSV Export & CR80 / Invoice Print | Export / Print | `LOCAL-ONLY` (`downloadCsvSafe`, `ClientSmartPassModal`, `UnifiedInvoicePrintModal`) | `VerticalClientsWorkspace.tsx:1228,2560,2712` |

---

## 13. Observations (Evaluation Only)
- **O-PMCL-01 (`pm_clients` DB Payload Drops `clientRole`, `notes`, and `creditLimitCentimes`):** `verticalClientsService.ts:192-218` has a custom branch for `table === 'pm_clients'` that omits `client_role`, `notes`, and `credit_limit_centimes`. On Supabase reload (`L87-93`), saved clients fall back to `clientRole: 'Standard'`—which matches none of `ProjectClientsView`'s 3 tabs (`Annonceur`, `GrandCompte`, `Retainer`)—and lose staff notes and credit ceiling values (`CONFIRMED`).
- **O-PMCL-02 (`balanceCentimes` Overloaded as Both Monthly Retainer & Unpaid Receivable):** `ProjectClientsView` maps `retainerMonthlyDzd` into `balanceCentimes` (`L52`) and labels the balance field `'Retainer Mensuel (DZD)'` (`L94`). However, `VerticalClientsWorkspace` treats `balanceCentimes > 0` as unpaid debt: every retainer client increments `'BAT & Relances'` (`L928`), triggers `'Encaisser un règlement'` (`L2162`), and **sets `balanceCentimes: 0`** when a payment is recorded (`L2525`). Furthermore, `ProjectClientsView` defines two separate fields in the Add/Edit modal for the same concept: generic `'Retainer Mensuel (DZD)'` (`fBalanceDzd`, `L2356`) and extra field `'Forfait Retainer Mensuel (DZD)'` (`meta.retainer_monthly_dzd`, `ProjectClientsView.tsx:104`), which are not synchronized (`CONFIRMED`).
- **O-PMCL-03 (`ProjectClientsView` Wrapper Props Hardcoded in French & Quick Action Is Toast-Only):** Unlike `VerticalClientsWorkspace`'s trilingual `L()` labels, all props injected by `ProjectClientsView` stay French in EN/AR modes, and its `'Portail BAT'` quick action only displays an informational toast (`ProjectClientsView.tsx:75-122`) (`CONFIRMED`).
- **O-PMCL-04 (`ProjectHomeView` Omits `clients` Links):** None of the 5 role home configs (`direction`, `chef_projet`, `crea`, `superviseur`, `rh`, `compta`) in `CoreBusinessHomeViews.tsx:580-920` link to the `'clients'` screen (`CONFIRMED`).
