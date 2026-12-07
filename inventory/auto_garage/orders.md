# Auto Garage — Repair Orders & Bay Kanban (`scheduler` / `registrations`)

## Header
- **Category:** `auto_garage`
- **Roles:** All 9 `GARAGE_ROLES` (`App.tsx:1593-1595, 1610-1611, 1619-1621`); `mecanicien` & `magasinier` also render this view when opening `'dashboard'` (`App.tsx:1592`) or `'scheduler'`.
- **Route / Screen Key:** `scheduler`, `registrations` (alias)
- **Files:** `src/components/screens/garage/AutoGarageOrdersView.tsx` (L1–1832), `src/components/screens/garage/AutoGarageOrderDepthPanels.tsx` (L1–668), `src/components/screens/garage/AutoOrderModal.tsx` (L1–623)
- **How Reached:** Sidebar (`Réparations` / `Ponts` for `mecanicien` / `Commandes` for `magasinier` / `À Régler` for `caisse` / `Réception` for `reception`), Home cards (`gar-bays`, `gar-orders`).
- **Purpose:** Vehicle intake (OR) creation, walkaround damage inspection, real-time workshop bay lift allocation, 5-stage Kanban & table tracking, flat-rate labor time clock, parts requisition, body shop claims, 7-point inspection PV, and QR job card printing.

## Layout
1. `ScreenHeaderBar`: Title (`Ponts`/`Bays` for mechanic, `Réparations`/`Repairs` otherwise), secondary `Button` `"Scanner OR"`, primary CTA `"Nouvel OR (Entrée)"`.
2. `BeadTabs` (`Garage View Mode`): `'kanban'` (`Ponts` / `Lifts`) vs `'collection'` (`Registre` / `Table`). Default: `'kanban'` if `isMechanicRole`, else `'collection'`.
3. `ScreenKpiBanner` (3 cards: Active in Workshop, Ready for Pickup, dark card — Free Lifts for `mecanicien` vs Active RO Pipeline `DA` for other roles).
4. `ScreenPod` (**Real-time Bay Strip**): responsive 6-column clickable grid of `bays` (`P1..P6`), showing occupied plate & mechanic or `Libre`.
5. `ScreenPod` (`ScreenCollectionToolbar` + Kanban 5-column board OR `UniversalDataCollection`).
6. `KineticSlideOverInspector` (6 tabs: `ordre`, `devis`, `labor`, `parts`, `diag`, `specialties`).
7. Modals: `AutoOrderModal`, Requisition Modal, `UniversalCameraScannerModal`, `PrintSheetModal` (`docTypeKey="gar_or"`), `ShareArtifactModal`.

## Data Shown & Table Columns
- **Kanban Columns (`L89-95`):** `Diagnostic`, `WaitingParts`, `InRepair`, `Testing`, `ReadyForPickup` (`5` columns; `Intake`, `WaitingApproval`, `Delivered` are only visible in Collection Table mode).
- **Table Columns (`L627-713`):**
  1. `orderNumber` (`N° OR`, sortable)
  2. `vehicle` (`vehiclePlate` + `vehicleModel`, sortable)
  3. `client` (`clientName` + `clientPhone`, sortable)
  4. `branch` (`resolveRecordBranch`, sortable)
  5. `bay` (`bayName` + `technicianName`)
  6. `status` (localized badge, sortable)
  7. `cost` (`formatMoney(finalCostDzd || estimatedCostDzd)`) — **Hidden when `isMechanicRole === true` (`L696-710`)**.
- **Filters (`L718-769`):**
  - Search (`searchQuery` across plate/client/order#/model/tech)
  - Status (`all`, `active_shop`, `ReadyForPickup`)
  - Branch (`All` + dynamic `branchCounts`)
  - Client Type (`All`, `individual`, `corporate_fleet`)

## Controls & Modals Inventory (`GAR-ORD-*` `18` + `GAR-DPT-*` `26` + `GAR-AOM-*` `23` = `67` nodes)
- **Toolbar & Board (`GAR-ORD-*`):**
  - `"Scanner OR"` (`L848`) -> opens `UniversalCameraScannerModal` (scans `ATRIUM:RO:<id>`, OR number, vehicle plate, or SKU; auto-opens inspector or requisition modal).
  - `"Nouvel OR (Entrée)"` (`L858`) -> opens `AutoOrderModal`.
  - `BeadTabs` (`L866`): `'kanban'` / `'collection'`.
  - Bay cards (`L965`, disabled if `!bayOrder`) -> opens inspector on `bayOrder`.
  - Kanban cards (`L1088`) -> opens inspector; card button `"Avancer étape"` (`L1119`) -> advances `ORDER_STATUS_SEQUENCE`.
  - Bulk bar (`L1164, 1195`): `"Avancer étape atelier"` & bulk delete (`runUndoBatch`).
  - Export CSV (`L505-532`): omits cost column if `isMechanicRole`.
- **Slide-Over Inspector (`6` tabs):**
  - `ordre`: Lock warning if `isLockedInvoiced`, Reopen Avoir banner if reopened, `InspectorQuickActions` (`Étape +`, `Pièce +`, `Fiche OR`), `InspectorBigStat` (hidden if `isMechanicRole`), `LabelSelect` `"Réaffecter Pont / Baie"` (`L1482`, calls `assignBayToOrder` blocking double-allocation), Walkaround damages summary, Job Card Auto-ID (`IsoQrSvg`, `StandardBarcodeSvg`, Print, PNG, SVG, Share buttons `L1577-1622`), `EntityAttachmentsPod`.
  - `devis` (`AutoGarageOrderDepthPanels.tsx:176-303`): Estimate approval lock status + `LabelInput` `"Nom du Signataire"` (`L202`) + `AtriumButton` `"Approuver le Devis Client"` (`L211`, snapshots part prices for billing drift check) + photo caption (`L239`), file input `<input type="file" accept="image/*" />` (`L252`, `<= 1.5MB`), `"Consigner Repère Visuel"` (`L254`), photo remove buttons (`L287`).
  - `labor` (`AutoGarageOrderDepthPanels.tsx:305-437`): Flat-rate operation `LabelSelect` (`L311`) + `"Ajouter au Devis Main-d’œuvre"` (`L324`, disabled when locked/missing), `LabelSelect` Technician (`L363`), `LabelInput` Task Label (`L377`), Stop/Start Timer (`L387` / `L401`, logs `TechnicianTimeLog` & commission). Note: line totals hidden if `isMechanicRole` (`L352`).
  - `parts` (`L1325-1374`): `"Sortir une pièce magasin"` (`L1329`) opens Requisition Modal (`LabelSelect` part `L1681`, `LabelInput` qty `L1697`, Cancel `L1710`, Validate `L1713`). Part line totals hidden if `isMechanicRole` (`L1365`).
  - `diag` (`L1376-1416`): Diagnostic notes card + 4-item QC checklist with `LiveSwitch` toggles (`L1403`, persists `updateOrder`).
  - `specialties` (`L439-667`): Detailing `LabelSelect` (`L451`) + `"Appliquer Pack Detailing"` (`L464`); Body Shop Insurance Claim (`L489-545`: Insurer, Claim #, Claimed, Expert, Franchise + `"Enregistrer Prise en Charge"`); 7-Point Inspection PV checklist `<select>` rows (`L595-607`: `Conforme` / `Défaut mineur` / `Défaut majeur (CV)` / `Critique (Immobilisé)`) + `"Émettre PV Contrôle Technique"` (`L619`).

## Print & Export
- `PrintSheetModal` (`docTypeKey="gar_or"`, A4 Job Card with QR + Code128 + requisitioned parts table excluding costs when `isMechanicRole`).
- `ShareArtifactModal` (PNG/SVG/WhatsApp/Link) & CSV Export (`handleExportCsv`).

## Role Differences & Observations
- `isMechanicRole` (`activeGarageRole === 'mecanicien'`) redacts prices in Kanban cards, Table column, Inspector `BigStat`, Labor lines, Parts lines, CSV export, and Job Card printouts.
- `CONFLICT`: Kanban displays only 5 of the 8 statuses in `ORDER_STATUS_SEQUENCE` (`Intake`, `WaitingApproval`, `Delivered` are omitted from Kanban columns), and inspector `holdToDelete` (`L1311-1312`) / bulk delete (`L1195`) are enabled even for `mecanicien` (`roleCatalog.ts` describes mechanic as repair/lookup only).
- `16` hardcoded AST strings in `AutoGarageOrdersView` + `AutoGarageOrderDepthPanels` + `AutoOrderModal` (`"Non assigné"`, `"Cour"`, `"Admis sans dommages notés"`, `"Défaut majeur (CV)"`, etc.).
