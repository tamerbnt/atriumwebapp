# Organization Governance, Category-Aware Document Engine & Fiscal Closure System

A production-ready end-to-end "Mon Entreprise" governance and execution layer in Settings—deeply wired into every document composer, print modal, vertical screen, SCF accounting period, attachment store, and offline/cloud sync pipeline across all 16 business categories.

## User Review & Critical Decisions

> [!IMPORTANT]
> This revised blueprint integrates every confirmed clarification directly into Atrium's live screens, store actions, print modals, sequential code generators, and multi-tenant Supabase/offline sync layer across all 16 business verticals.

- **Confirmed Decision 1 — Always-Visible Settings Workspace**: All Organization controls (`Profil & Identifiants`, `Fiscalité & Exercice`, `Numérotation`, `Modèles de documents`, `Modèles par défaut`, `Pièces jointes`, and `Paramètres métier`) live inside an always-visible `Mon Entreprise` Settings workspace—elevated out of any quarantined feature flags and available to every business immediately.
- **Confirmed Decision 2 — Core + All 16 Vertical Documents**: Numbering series and customizable print templates govern both the 28 universal commercial/accounting series (`Ventes`, `Achats`, `Trésorerie`, `Stock`, `Dépenses`) and the active category's vertical documents—replacing hardcoded prefixes and static layouts across all 16 vertical workspaces.
- **Confirmed Decision 3 — Structured Template Personalization**: A split-pane Structured Template Studio (layout, brand accent/logo, legal ID toggles, column visibility, tax/IFU/retenue rules, footer/stamps/QR, live A4 / 80mm / CR80 preview) drives both universal invoices and category-specific print modals via a shared template adapter.
- **Confirmed Decision 4 — Non-Blocking Soft-Warning Closure & IFU Enforcement**: All document composers, payment modals, and vertical creation forms evaluate the active fiscal calendar and `Régime forfaitaire (IFU)` in real time—displaying an inline amber advisory banner for closed/out-of-horizon dates without blocking saves (recording an audit override flag), and automatically omitting TVA while preserving cash Timbre Fiscal under IFU.

---

## 1. Overview & Category-Context Architecture

- **What It Does**: Establishes a single, category-intelligent source of truth in Settings that automatically adapts its legal identifiers, numbering series, default document templates, attachment entity tags, and tax/closure rules to the active business's category (`BusinessCategory`), trade preset, and size tier.
- **How It Connects to Existing Screens & Data**:
  - Rather than creating isolated settings panels, every knob updates the central business & fiscal store and propagates immediately into:
    - **Universal Commercial & Accounting Screens**: Unified Invoice Composer & Print Modal, Payments Ledger, SCF Accounting Workspace & Manual Entry Modal, Commercial Document Composer & Print Modal, WMS Stock & Barcode Printouts, and Payroll Payslip Printouts.
    - **All 16 Vertical Workspaces & Modals**: Every vertical dashboard, billing view, print modal, and record inspector reads the active profile's legal IDs, numbering series, template defaults, attachment store, and fiscal date policy.
    - **Multi-Tab & Offline-First Sync**: All configuration, series counters, template clones, fiscal closure markers, and attachment records replicate across browser tabs via the existing tab-leader coordinator and sync cleanly to Supabase via additive schema migrations and offline replay queues.

### Complete 16-Category Context Matrix

| Category | Recommended Profile & Sector IDs | Category-Specific Numbering Series | Printable Templates & Modals Wired | Primary Attachment Targets |
| :--- | :--- | :--- | :--- | :--- |
| **1. Gym & Fitness** (`membership_session`) | `Entreprise` · `Agrément DJS` | Contrats d'adhésion (`ADH`), Badges/Cartes (`MEM`), Sessions coaching (`SES`) | Reçu adhésion, Facture/Devis abonnement, Carte membre CR80, Ticket boutique | Fiche membre, Certificat médical d'aptitude, Décharge signée, Dossier client |
| **2. Salon & Beauty** (`appointment_service`) | `Auto-Entrepreneur` or `Entreprise` · `Registre Artisanat` | Rendez-vous/Bons soin (`RDV`), Cures/Forfaits (`CUR`), Tickets fauteuil (`TK`) | Ticket 80mm fauteuil, Fiche consentement soin, Facture/Devis | Fiche cliente, Consentement esthétique/laser, Photos avant/après, Ordonnance soin |
| **3. POS & Retail** (`pos_inventory`) | `Entreprise` · `RC`, `NIF`, `NIS`, `AI` | Tickets caisse (`TK`), Clôtures Z (`ZR`), Bons préparation/Optique (`CMD`) | Ticket 80mm thermique, Clôture Z, Facture/BL client, Carnet optique | Ticket fournisseur, Justificatif caisse, Bon de livraison signé, Fiche optique |
| **4. Projects & Agency** (`project_milestone`) | `Entreprise` · `RC`, `NIF`, `AI` | Projets (`PRJ`), Jalons/BAT (`BAT`), Notes de frais (`NDF`), Ordres de mission | PV de recette / BAT client, Facture d'étape, Devis, Note de frais | Livrables BAT (PDF/AI/EPS), Cahier des charges, Contrat client, Justificatif frais |
| **5. Universal Rentals** (`rental_booking`) | `Entreprise` · `Agrément Tourisme / Agence` | Contrats location (`LOC`), États des lieux (`EDL`), Cautions (`CAU`) | Contrat de location, État des lieux entrée/sortie, Reçu caution, Facture | Pièce d'identité / Permis locataire, Photos état des lieux, Contrat signé |
| **6. Education & Training** (`education_cohort`) | `Entreprise` · `Agrément Formation Pro` | Inscriptions (`INS`), Certificats/Attestations (`CERT`), Reçus scolarité (`SCO`) | Attestation de formation, Certificat de réussite, Reçu scolarité, Emploi du temps | Dossier étudiant, Copie diplôme/CIN, Convention de formation, Justificatif paiement |
| **7. Freelance & Solo** (`freelance_solo`) | `Auto-Entrepreneur` · `Carte Auto-Entrepreneur`, `IFU`, `NIN` | Propositions (`PROP`), Contrats (`CTR`), Notes d'honoraires (`HON`), Relevés temps (`CRA`) | Proposition commerciale, Contrat prestation, Note d'honoraires / Facture IFU | Contrat signé, Cahier des charges, Justificatif dépense, Preuve virement |
| **8. Trading & Wholesale** (`trading_commercial`) | `Entreprise` · `RC`, `NIF`, `NIS`, `AI`, `Capital` | Proformas (`PF`), Devis (`D`), Factures (`F`), BL (`BL`), BC (`BC`), BR (`BR`), Avoirs (`A`), Mouvements WMS (`SM`) | Facture A4 complète, Proforma, Bon de livraison, Bon de commande, Étiquettes WMS | BL émargé client, Facture fournisseur scannée, Dossier douane/import, Bon réception |
| **9. Medical Clinic** (`medical_clinic`) | `Profession Libérale` · `N° Ordre (CNOM)` | Consultations (`CONS`), Ordonnances (`ORD`), Certificats (`CERT`), Dossiers patients (`PAT`) | Ordonnance médicale personnalisée, Certificat médical, Note d'honoraires, Feuille soins | Résultats labo/imagerie, Compte-rendu opératoire, Ordonnance scannée, Dossier patient |
| **10. Auto Garage** (`auto_garage`) | `Entreprise` · `RC`, `NIF`, `AI`, `Agrément Mécanique` | Ordres de réparation (`OR`), Devis sinistre (`DEV`), Bons pièces (`BC-GAR`), Sorties atelier (`SA`) | Ordre de réparation (OR), Devis assurance, Facture pièces & MO, Étiquette pièce | Carte grise, Constat/Accord assurance, Photos véhicule/sinistre, Facture pièce |
| **11. Real Estate** (`real_estate`) | `Profession Libérale` or `Entreprise` · `Agrément Agent / FAGPI` | Mandats (`MND`), Baux (`BAIL`), Quittances loyer (`QTC`), Bons de visite (`BV`), États lieux | Quittance de loyer, Mandat de gestion/vente, Bon de visite, Simulation frais notaire | Titre de propriété / Livret foncier, Dossier locataire, Bail signé, Photos bien |
| **12. Manufacturing** (`manufacturing_production`) | `Entreprise` · `RC`, `NIF`, `NIS`, `AI`, `Capital` | Ordres fabrication (`OF`), Lots/Traçabilité (`LOT`), Bons sortie matière (`BSM`), Fiches QC/NC (`QC`) | Ordre de fabrication, Bon transfert matière, Fiche contrôle qualité, Étiquette lot/PF | Fiche technique/Recette BOM, Certificat conformité matière, Photos non-conformité |
| **13. Legal & Accounting** (`legal_accounting`) | `Profession Libérale` · `N° Barreau / Chambre Notaires / ONEC` | Dossiers (`DOS`), Actes notariés (`ACT`), Quittances séquestre/CARPA (`SEQ`), Honoraires (`HON`) | Fiche dossier & audiences, Acte/Minute récap, Reçu séquestre, Note d'honoraires | Pièces de procédure, Actes authentiques, Justificatifs CARPA/Séquestre, Preuves |
| **14. Logistics & Delivery** (`logistics_delivery`) | `Entreprise` · `Agrément Transport Routier` | Colis/Waybill (`ATR`), Manifestes tournée (`MAN`), Décharges livreur (`DCH`), Bordereaux COD (`COD`) | Manifeste de transport, Bordereau/Étiquette colis, Décharge espèces, Relevé COD | Preuve de livraison (POD/photo), Bordereau Algérie Poste SFP01, Manifeste signé |
| **15. Construction & BTP** (`construction_contractor`) | `Entreprise` · `Qualification BTP`, `CACOBATPH`, `RC`, `NIF` | Chantiers (`CH`), Situations/Décomptes DGP (`DGP`), Ordres de service (`ODS`), Attachements (`ATT`) | Décompte provisoire (DGP) avec Retenue de Garantie, ODS, Dossier CACOBATPH, Journal chantier | Plans & DQE, Attachements contradictoires signés, PV béton/labo, Dossier CACOBATPH |
| **16. Agriculture & Farming** (`agriculture_farming`) | `Exploitation Agricole` · `Carte Fellah`, `Agrément ANRH`, `ONIL` | Cycles culturaux (`CYC`), Bons de pesée (`PES`), Bordereaux lait ONIL (`ONIL`), Traitements (`TRT`) | Bon de pesée pont-bascule, Bordereau collectif lait ONIL, Facture exonérée TVA, Journal phyto | Carte Fellah, Analyses sol/eau ANRH, Tickets pont-bascule, Certificats sanitaires |

---

## 2. User Experience & Visual Design

### Unified `Mon Entreprise` Settings Sub-Navigation

Inside Settings (`Business & Organization`, always visible without feature flags), an editorial sub-tab bar mirrors the clarity of the reference design while adhering strictly to Atrium's tactile sandstone (`#F3EDE7` / `#FAF7F3`) and espresso (`#191716` / `#22201E`) surfaces, squircle geometry, tabular figures, and zero-pill metadata rules:

1. **Profil & Identifiants** *(Identity, Profile Type, Tax Regime, Legal IDs)*:
   - Business identity inputs (`Nom`, `Nom affiché`, `Adresse`, `Téléphone`, `E-mail`, `Taille`, `Logo` drag-drop + `Couleur d'accent`).
   - **Type de profil** selector (`Entreprise / Société`, `Auto-Entrepreneur / Solo`, `Profession Libérale`, `Exploitation Agricole`) auto-calibrated from the active category, showing which official identifiers print on documents.
   - **Devise de l'entreprise** (governed/locked once documents exist, with clear inline explanation).
   - **Régime fiscal** (`Régime réel` vs `Régime forfaitaire (IFU)` vs `Exonéré agricole/secteur`) with dynamic explanation: under IFU, quotes, invoices, and delivery notes omit TVA while cash Timbre Fiscal stays active.
   - **Identifiants légaux** grid: `RC`, `NIS`, `NIF`, `AI`, `Capital social`, `N° d'immatriculation`, `NIN`, `IFU`, `CCP`, `RIB`, plus the category-specific `Agrément / N° d'ordre / CACOBATPH / CNOM / Carte Fellah`.

2. **Exercice comptable & Clôture** *(Fiscal Year & Closure Controls)*:
   - Opening month (`Janvier`..`Décembre`) + day (`1`..`31`), split-year naming convention (`L'année d'ouverture` vs `L'année de clôture`), soft-close cutoff date (`Période clôturée jusqu'au`), and future-date horizon (`Dates autorisées jusqu'à X jours à l'avance`, default `365`).
   - Red danger card for **Clôture définitive** (`Clôturer définitivement...`) opening an executive confirmation modal with date selection, impact preview (count of documents/entries up to that date), and PIN/role verification.
   - Synced bidirectionally with the SCF Accounting Workspace periods view so monthly/annual closures appear consistently in both places.

3. **Numérotation des documents** *(Numbering Registry & Pattern Editor)*:
   - Search input + domain filter chips (`Tous`, `Ventes`, `Achats`, `Trésorerie`, `Stock`, `Dépenses`, and `Métier — [Nom de la catégorie]`) + quiet summary counters (`X séries · Y utilisées · Z réinitialisées`).
   - Grouped sections displaying each series' label, pattern formula (`{prefix}-{year}-{number:5}`), tabular preview badge (`F-2026-00001`), usage count (`Jamais utilisé` or `42 émis`), and reset cadence (`Repart chaque année`, `Exercice comptable`, `Chaque mois`, `Jamais`).
   - Clicking any row opens a **Series Configurator Modal** with live token insertion (`{prefix}`, `{year}`, `{yy}`, `{month}`, `{branch}`, `{number:N}`), padding width (`3`–`8`), next counter, reset cadence, and real-time collision check against existing documents.

4. **Modèles de documents & Modèles par défaut** *(Structured Template Studio & Defaults)*:
   - Filterable list of document types (Universal Commercial + Active Category Operational) showing `"Modèle plateforme par défaut"` or custom templates, plus `+ Nouveau modèle`.
   - Split-pane **Structured Template Studio**:
     - *Left Pane*: Template name, paper format (`A4`, `80mm`, `Étiquette`, `CR80`), accent & logo toggles, Legal ID checkboxes (dynamically populated from `Identifiants légaux`), visible line columns (`Code/SKU`, `Unité`, `Qté`, `PU HT`, `Remise`, `TVA`, `Total`), tax & calculation switches (`Respecter régime IFU`, `Timbre fiscal`, `Retenue de garantie`, `Montant en lettres FR/AR`), watermark text, signature labels, QR/Barcode toggle, and header/footer mentions.
     - *Right Pane*: Live scaled paper/receipt preview updating instantaneously with sample data from the active business and category.
   - **Modèles par défaut** panel maps each document type (and optional branch override) to its active template.

5. **Pièces jointes** *(Central Vault + Universal Inline Drawer)*:
   - Settings view lists all attached documents across the business with filters by entity type (`Factures`, `Dépenses`, `Dossiers métier`), legal-hold toggle, signed URL download/preview, retention countdown, and safe purge.
   - Everywhere in the app (Unified Invoice Composer/Details, Commercial Docs, Expenses, and all 16 vertical modals/inspectors), a compact **Pièces jointes** pod lets users drop PDFs/images, inspect checksum/size, and manage files in context.

6. **Paramètres métier** *(Existing Category Operational Knobs)*:
   - Retains all calibrated operational parameters per category (e.g., gym RFID expiry, salon chair stages, BTP retenue %, agri ONIL prices, medical appointment duration, legal CPCA alerts) directly alongside the new governance tabs.

### Visual Identity & Layout Rules

- **Warm Tactile Continuity**: Uses Atrium's existing `--color-pod` (`#F3EDE7`), `--color-main-panel` (`#FBF8F5`), dark mode `#191716` / `#22201E`, squircle `[data-sq="panel"]` and `[data-sq="card"]`, and `tabular-nums` on every reference preview, sequence counter, date, and financial amount.
- **Non-Blocking Advisory Banner**: When any date falls on or before `softClosedUntil` / `hardClosedUntil` or beyond `today + maxFutureDays`, composers and modals render a single quiet amber alert line with an icon and clear explanation—never blocking the user's Save action.
- **No Unwired Controls**: Every series row, template toggle, default selector, attachment dropzone, and closure control commits to real store state, emits audit logs, and survives refresh/sync.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Replacing Hard Throws with Soft-Warning Date Policy in Live Store Flows**
  - *Chosen Approach*: Refactor the store's current strict `PERIOD_CLOSED_LOCKED` throw inside unified document creation, payment recording, and garage billing into a shared `evaluateFiscalDatePolicy()` check returning `{ severity: 'ok' | 'soft_closed' | 'hard_closed' | 'future_limit', message }`. All forms render the soft warning banner and allow saving, tagging the audit log with `closedPeriodOverride: true` and `datePolicyReason`.
  - *Why*: Aligns 100% with the confirmed soft-warning policy across all 16 verticals without leaving hidden runtime throws that break backdated field entries.
  - *Alternatives Considered*: Keeping hard throws on unified invoices while warning elsewhere (would create inconsistent behavior between POS/Trading/BTP and other categories).

- **Decision 2 — Unifying Numbering Across All 16 Verticals Without Breaking Existing Tests**
  - *Chosen Approach*: Route live document issuance (unified documents, commercial/purchase docs, stock vouchers, expenses, and category records like `OR`, `DGP`, `MND`, `BAIL`, `QTC`, `ATR`, `MAN`, `LOT`, `OF`, `ORD`, `DOS`, `PES`, `ONIL`) through a central `allocateSeriesNumber(docTypeKey, docDate)` resolver backed by the configured `DocumentNumberingSeries` (and offline device sequence blocks when Supabase is active), while keeping legacy pure utility helpers intact for unit tests.
  - *Why*: Every screen immediately respects user-edited patterns and reset cadences without breaking existing deterministic rule tests.

- **Decision 3 — Shared `TemplatePrintAdapter` Across Universal & Vertical Print Modals**
  - *Chosen Approach*: Create a lightweight `useResolvedPrintTemplate(docTypeKey, branchId)` hook and `<BrandedDocumentHeaderFooter />` / `<TemplateAwarePrintWrapper />` consumed by `UnifiedInvoicePrintModal`, `CommercialDocPrintModal`, `PrintSheetModal`, `PayslipPrintModal`, `InvoicePreviewModal`, `ContractorDecomptePrintModal`, `TransportManifestPrintModal`, `OnilBordereauPrintModal`, `AgriWeighbridgePrintModal`, `QuittanceModal`, and `MedicalOrdonnancePersonalizerModal`.
  - *Why*: Propagates logo, accent color, selected Legal IDs, IFU zero-TVA rules, watermark, QR, and signature labels across every category's printouts cleanly.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### End-to-End Connection Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                   SETTINGS › MON ENTREPRISE (ALWAYS VISIBLE)                │
│  [Profil & IDs] [Exercice & Clôture] [Numérotation] [Modèles] [Pièces]      │
└─────────┬─────────────────┬──────────────────┬───────────────┬──────────────┘
          │                 │                  │               │
          ▼                 ▼                  ▼               ▼
┌─────────────────┐ ┌───────────────┐ ┌────────────────┐ ┌────────────────────┐
│ BusinessConfig  │ │ FiscalDate    │ │ Numbering      │ │ Template &         │
│ & Profile Store │ │ Policy Engine │ │ Series Engine  │ │ Attachment Engine  │
│ - profileType   │ │ - startMonth/ │ │ - Core 28 +    │ │ - Platform +       │
│ - taxRegime     │ │   startDay    │ │   16-Cat keys  │ │   Custom Clones    │
│ - email, capital│ │ - softClosed  │ │ - Token parser │ │ - Default map      │
│ - nin, immatr.  │ │ - hardClosed  │ │ - Reset period │ │ - Attachment drawer│
│ - RC/NIF/NIS/AI │ │ - futureLimit │ │ - Device block │ │ - Signed URLs      │
└────────┬────────┘ └───────┬───────┘ └───────┬────────┘ └─────────┬──────────┘
         │                  │                 │                    │
         └──────────────────┴────────┬────────┴────────────────────┘
                                     │
                                     ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                SHARED HOOKS & EXECUTION ADAPTERS (16 CATEGORIES)            │
│  - useFiscalDateWarning(date)     ──► Inline Amber Banner in all composers  │
│  - allocateDocumentNumber(key)    ──► Auto-fills ref on save/issue          │
│  - resolveTaxRegimeRules()        ──► IFU omits TVA, preserves Timbre       │
│  - usePrintTemplate(docKey)       ──► Drives Unified & Vertical Print Modals│
│  - <EntityAttachmentsPod />       ──► Embedded in Invoices, Expenses & Docs │
└────────────────────────────────────┬────────────────────────────────────────┘
                                     │
                                     ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│           PERSISTENCE, MULTI-TAB SYNC & SUPABASE HARDENING                  │
│  - BusinessConfigs + DocumentNumberingSeries + PrintTemplates + Attachments │
│  - Additive SQL Migration + Rollback + SchemaRegistry + SyncCoordinator     │
│  - CI Compliance: schema-drift-check, phase1-guards, localStorageRegistry   │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Data Model & Persistence Connections

- **Business & Fiscal Extensions**:
  - Business profile adds `email`, `profileType`, `taxRegime` (`'reel' | 'ifu' | 'exonere'`), and `currencyLocked`.
  - Fiscal profile adds `capitalSocial`, `immatriculationNumber`, and `nin` alongside existing `rc`, `nif`, `nis`, `ai`, `ifu`, `licenseNumber`, `legalForm`, `ccp`, `rib`.
  - Business config adds `fiscalCalendar` (`fiscalStartMonth`, `fiscalStartDay`, `fiscalYearNaming`, `softClosedUntil`, `hardClosedUntil`, `hardClosedAt`, `hardClosedByStaffId`, `maxFutureDays`) and `defaultTemplateIds` (map of `docTypeKey` to `templateId`).
- **Document Numbering Series (`document_numbering_series`)**:
  - Stores per-business (and optional branch) series records: `docTypeKey`, `domain`, `categoryScope`, `labelFr/En/Ar`, `pattern`, `prefix`, `digits`, `nextNumber`, `resetCadence`, `lastPeriodKey`, `usedCount`, `lastIssuedAt`, `version`.
  - Syncs via `CORE_SYNC_TABLES` and integrates with the existing `reserve_sequence_block` offline device block system so offline issuance stays collision-free.
- **Extended Print Templates (`platform_print_templates`)**:
  - Extends existing template records with `name`, `docTypeKey` (supporting both universal and category doc keys), `categoryScope`, `paperFormat`, `isPlatformDefault`, `isDefault`, `visibleLegalIds`, `visibleColumns`, `showTimbreFiscal`, `showRetenueGarantie`, `showAmountInWords`, `watermarkText`, `signatureLeftLabel`, and `signatureRightLabel`.
- **Attachments (`platform_attachments`)**:
  - Connects the existing `platform_attachments` table, `StorageService` bucket validation (`expense-receipts`, `bat-deliverables`, `site-assets`, `platform-attachments`), SHA-256 hashing, legal hold, and local fallback preview to a reusable `<EntityAttachmentsPod entityType entityId entityLabel />` component.

### Live Screen & Workflow Wiring

- **Universal Flows**:
  - `UnifiedInvoiceComposerModal` & `UnifiedInvoicePrintModal`: Auto-apply IFU zero-TVA rules, show non-blocking fiscal date warning banner, pull next reference from `DocumentNumberingSeries`, render via selected default template (showing chosen legal IDs, columns, watermark, QR, signatures), and embed `<EntityAttachmentsPod />`.
  - `CommercialDocComposerModal` & `CommercialDocPrintModal` (Trading / POS / Purchases): Respect `Devis`, `BC`, `BL`, `Facture`, `Avoir`, `BR`, `Facture fournisseur` numbering series, IFU rules, attachments, and print templates.
  - `ScfAccountingWorkspace` & `ScfManualEntryModal`: Reflect `fiscalCalendar` start date, split-year label, soft/hard closure dates, and soft-warning journal posting banner.
- **All 16 Category Workspaces**:
  - Every vertical's document creation modal and detail inspector wires into:
    1. `useFiscalDateWarning(date)` for soft closure / future-horizon banners.
    2. `allocateSeriesNumber(verticalDocKey)` for customizable numbering.
    3. `useResolvedPrintTemplate(verticalDocKey)` inside its specialized print modal (`ContractorDecomptePrintModal`, `TransportManifestPrintModal`, `OnilBordereauPrintModal`, `AgriWeighbridgePrintModal`, `MedicalOrdonnancePersonalizerModal`, `QuittanceModal`, `InvoicePreviewModal`, `PrintSheetModal`, `PayslipPrintModal`, `WmsBarcodePrintModal`).
    4. `<EntityAttachmentsPod />` for domain files (medical labs, vehicle photos, BTP plans/attachements, legal acts, PODs, rental IDs, BAT proofs).

### Security, CI Guards & Database Integrity

- **Tenant Isolation & RBAC**: Additive Supabase migration + matching rollback script define RLS policies scoped to `account_id` and `business_id` with optimistic `version` locking; schema registry, replay priorities, and `localStorageRegistry` keys stay strictly registered so `ci:schema-drift` and `ci:guards` pass with zero violations.
- **Executive Safeguards & Audit Trail**: Modifying legal identifiers, numbering series, default templates, or executing `Clôture définitive` requires executive/owner RBAC authorization and appends an immutable audit log entry; closed-period document saves under soft-warning emit a tagged audit notice.
- **Safe Rendering & File Hygiene**: Custom template notes, footers, and watermarks render strictly through React text bindings (no raw HTML injection), and all attachments validate file size, extension, and MIME type with sanitized filenames and signed access URLs.
