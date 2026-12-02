# Production Auto-ID & Verification Architecture Across All 16 Verticals

A production-ready remediation plan to unify QR codes, 1D barcodes (EAN-13, Variable-Measure Scale 20–29, Code-128 Auto), NFC, and RFID across **generation**, **viewing & kiosk check-in**, **all-format physical printing**, **PNG/SVG/CSV exporting**, **WhatsApp/system sharing**, and **external camera verification**—tailored to the real operational context of all 16 business verticals and shared modules.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> Confirmed preferences from discovery shape the architecture below, alongside production-readiness constraints uncovered by auditing every vertical's actual routing, storage tier, and document workflows.

- **Confirmed Decision 1 — Full End-to-End Scope Across All 16 Verticals**: Fix client directories, kiosks, inventory/WMS labels, logistics AWBs/manifests, commercial/POS/freelance/garage invoices, medical prescriptions/certificates, legal seals/receipts, real estate quittances/visits, manufacturing travelers, contractor décomptes, and agriculture/livestock tags.
- **Confirmed Decision 2 — Export & Share Outputs**: Deliver **PNG**, **SVG**, **Print/PDF**, and **WhatsApp / System Share** across Smart Passes, Label Studios, and Document Print Modals, plus complete Auto-ID columns in CSV exports.
- **Confirmed Decision 3 — Signed Verification Link + In-App Scan**: QR codes encode `<origin>/?verify=ATR:V1:...` so standard smartphone cameras open a privacy-safe verification view, while internal USB/camera/NFC/RFID scanners parse both URL-wrapped and legacy tokens seamlessly.
- **Confirmed Decision 4 — Dual-Record NFC Writing & Inspection**: NFC encoding writes both a **URL NDEF record** (camera/tap verification link) and a **Text NDEF record** (raw `ATR:V1:` token for instant kiosk/gate matching), and operators can inspect existing NDEF records on a tag before overwriting.

---

## 1. Overview & Core Concept

- **What It Solves**:
  1. **Broken Global Scan Routing & Unwired Persistence**: Six of the seven custom client directories lack focus listeners when scanned globally, signed QR tokens generated in the pass modal stay in ephemeral UI state instead of saving to records, the Education roll-call kiosk ignores `studentCardQr` and RF UIDs, and non-client scans (prescriptions, certificates, invoices, parcels, assets, staff) do not deep-link to their target workflows.
  2. **Missing & Placeholder Document Codes**: Transport manifests show a static text placeholder instead of a real QR, thermal AWB labels print text without any barcode, invoices/quittances/bordereaux lack QR/barcode verification, and medical/operational codes use unsigned random strings instead of server HMAC tokens.
  3. **Print Isolation & Physical Media Bugs**: Several print modals omit isolation markers (allowing background UI bleed), single-client A4 8-Up duplicates one card without backs, multi-client badge printing only exists in 9/16 verticals, `40×25mm` and `100×150mm` label sizes are missing, `AutoIdPeripheralsPod` hardware defaults are ignored by print modals, and inventory lacks multi-SKU batch label printing.
  4. **Zero Export & Text-Only Sharing**: Image rasterization exists as unused utility code, no modal exports PNG/SVG files, CSVs in Trading/Medical drop Auto-ID columns, and sharing supports plain text on only three screens with no pass/label image or verification URL sharing.
- **Target Audience / Persona**: Counter & kiosk staff (gym, salon, school, POS, stop-desk), warehouse/workshop/farm operators, doctors/lawyers/accountants issuing verifiable official documents, and end-customers verifying passes or documents from a phone camera.
- **Key Value**: Every code generated anywhere in Atrium is cryptographically consistent, opens cleanly on any smartphone camera without leaking private PII, prints to real-world label/card/receipt hardware at exact millimeter dimensions, exports to PNG/SVG/CSV, and shares in one tap.

---

## 2. User Experience & Visual Design

### Key End-to-End User Flows

1. **Client & Staff Smart Pass Flow (Unified Across Shared & Custom Directories)**
   - Operator opens a Smart Pass from any client directory (all 16 verticals), Customer 360, or Staff directory -> system ensures a persisted HMAC-signed `ATR:V1:` token is saved to the record and credential store and registered immediately in the live scan index.
   - Operator can inspect a tapped NFC tag's existing NDEF records, write dual `url + text` NDEF records, bind USB Serial or HID RFID UIDs, toggle **CR80 PVC (`85.6×54mm`) / Thermal `80mm` / A4 8-Up** (choosing either *8 copies of 1 pass* or *selected batch of clients* with Front, Back, or Front+Back), and click **PNG**, **SVG**, **Print/PDF**, or **Share**.
   - Scanning any client pass globally switches to that vertical's actual client route (`clients` vs. `members` vs. category screen), opens the exact client's inspector/drawer (fixing the 6 custom directories that currently ignore focus events), or checks them in directly when a front-desk/roll-call/chair kiosk is active.

2. **Inventory, Logistics & Operational Label Studio**
   - Operator selects 1 or N SKUs, purchase-order receipt lines, raw-material lots, livestock ear-tags, vehicle VIN/job cards, print orders, or shipping parcels -> opens the Label Studio defaulted to the facility's saved hardware profile format (`40×25mm`, `50×30mm`, `80mm`, `100×150mm` shipping AWB, or `A4 24-Up`).
   - Supports GS1 Algeria `613` EAN-13, Variable-Measure Scale barcodes (`20–24` weight / `25–29` price), Code-128 Auto, and companion verification QR; outputs true-scale printouts, **PNG** label sheets/singles, **SVG**, or **WhatsApp/System Share**.

3. **Document Verification & Printing Flow**
   - Invoices, POS 80mm tickets, commercial docs (Devis/BC/BL/Facture), transport manifests, rent quittances, visit vouchers, legal chain-of-custody seals, cash receipts, medical prescriptions/certificates, ONIL milk slips, weighbridge tickets, and contractor décomptes render an HMAC-signed QR verification stamp + Code-128 reference, plus **Export PNG/SVG**, **Print/PDF**, and **Share** controls.

4. **External Smartphone Verification Experience (`?verify=<token>`)**
   - Scanning any printed QR or tapping any NFC card with an ordinary phone opens a distraction-free, light/dark-aware verification card.
   - Displays **Verified / Expired / Invalid Signature** status (icon + text), document/pass category, issuer business name, short reference code, and timestamps—strictly omitting sensitive medical notes, diagnoses, balances, phone numbers, and private addresses when unauthenticated. Authenticated staff can click **Open in Workspace** to jump straight to the underlying record.

### Visual Identity & Theme

- **Aesthetic Direction**: Utilitarian enterprise clarity matching Atrium's existing architectural workspace—flat single-elevation surfaces, crisp `1px` structural dividers, calm neutral backgrounds (`#FFFFFF` / `#F7F4F0` light, `#1E1C1A` / `#262422` dark), and focused accent usage strictly on primary print/encode/share triggers.
- **Scannable Optics Contract**: Every rendered QR matrix and 1D barcode bar pattern (on screen, in print, and in exported PNG/SVG) locks to high-contrast `#111111` bars/modules over pure `#FFFFFF` with guaranteed quiet-zone margins, immune to dark-mode inversion.
- **Typography & Metadata Discipline**: Preserve Atrium's existing `Barlow Condensed`, `Inter`, and Arabic RTL `Cairo` font stack; enforce `tabular-nums` monospace typography for EAN-13/Code-128 digits, RF HEX UIDs, tracking codes, and timestamps; render metadata inline separated by `·` rather than pill-badge clusters.

---

## 3. All 16 Verticals + Shared Modules Context Matrix

> [!NOTE]
> Every vertical below reflects its verified data architecture (Group A centralized store vs. Group B domain hooks), client directory pattern (Shared Workspace vs. Custom Directory), active kiosks, and real operational documents.

| Category / Module | Directory & Persistence Reality | Context-Specific Auto-ID Needs & Fixes |
| :--- | :--- | :--- |
| **1. `membership_session`** (Gym / Fitness / Clubs) | Custom `MembershipMembersView` + `GymFrontDeskKiosk` (Group A) | Add Smart Pass quick trigger in row fan actions, bulk A4 8-Up CR80 badge printing in bulk actions, persist signed `qrToken` onto `Member`, printable walk-in QR ticket & kiosk RFID/NFC check-in |
| **2. `appointment_service`** (Salon / Barber / Spa) | Custom `AppointmentClientsView` + `SalonQuickChairKiosk` (Group A) | Wire scan focus listener to open client inspector, add bulk A4 8-Up VIP pass printing, loyalty QR pass PNG/WhatsApp sharing |
| **3. `pos_inventory`** (Restaurant / Retail / Optics) | Shared `PosClientsView` + `PosRegisterView` + `PosInventoryView` (Group A) | Add signed QR + Code-128 receipt number on 80mm thermal POS receipts, multi-SKU batch label printing + `40×25mm` shelf/scale tags (`20–29`), honor saved label format default |
| **4. `project_milestone`** (Agency / Events / Print Press) | Shared `ProjectClientsView` + `ProjectChefProjetView` + `ProjectComptaView` (Group A) | Add printable/exportable `PMPrintOrder` job-ticket & equipment asset tags (`50×30mm` / `A4`), signed QR on BAT approval proofs, PNG/SVG pass export |
| **5. `rental_booking`** (Venues / Coworking / Car & Gear) | Custom `VenueRentersView` + `VenueBookingsView` + `VenueFinanceView` (Group A) | Wire scan focus listener + bulk A4 8-Up access badges in renters view, printable booking/desk QR pass & NFC door tag encoding, add QR/barcode support to `PrintSheetModal` receipts |
| **6. `education_cohort`** (Schools / Academies / Driving) | Custom `EducationStudentsView` + `AcademyRollCallKiosk` (Group A) | Wire scan focus listener + bulk A4 8-Up student ID cards, fix kiosk scan matcher to accept `studentCardQr` + `ATR:V1:` + bound RFID/NFC UIDs, signed QR on `EduCertificate` & tuition receipts for parent WhatsApp sharing |
| **7. `freelance_solo`** (Solo Consultants & Creators) | Custom `FreelanceClientsView` + `InvoicePreviewModal` (Group A) | Wire scan focus listener + bulk pass sheet, add signed QR + barcode & print isolation to `InvoicePreviewModal`, upgrade `ShareArtifactModal` to attach PNG/SVG + verification URL |
| **8. `trading_commercial`** (Wholesale / Import-Export) | Custom `TradingDirectoryView` + `TradingInventoryView` + `TradingSalesView` (Group A) | Wire scan focus listener + bulk B2B badge sheet, multi-SKU batch labels from stock & reception vouchers, include SKU barcodes in Trading CSV, add signed QR + Code-128 & PNG/SVG/Share to `CommercialDocPrintModal` |
| **9. `medical_clinic`** (Clinics / Dental / Radiology) | Custom `MedicalPatientsView` + Prescriptions / Certificates (Group B) | Wire scan focus listener + bulk Chifa/EHR patient cards, add Auto-ID columns to patient CSV, upgrade random `ALG-ORD`/`CERT` hashes to server-signed `rx` & `cert` `ATR:V1:` tokens, **strip all clinical PHI from public verification screen** |
| **10. `auto_garage`** (Mechanics / Body / Inspection) | Shared `AutoGarageClientsView` + `AutoGarageOrdersView` + `AutoGaragePartsView` + `Billing` (Group B) | Add printable windshield/key-tag & Repair Order (`RO`) job-card labels (`50×30mm` / `80mm`), spare-parts barcode label modal in `AutoGaragePartsView`, signed QR on garage invoices |
| **11. `real_estate`** (Brokerage / Rentals / Syndic) | Shared `RealEstateClientsView` + `Properties` + `BonDeVisiteModal` + `QuittanceModal` (Group B) | Printable/exportable property showcase QR flyers & key tags, signed QR + barcode & print isolation on `QuittanceModal` & `BonDeVisiteModal`, PNG/WhatsApp share for signed visit/rent receipts |
| **12. `manufacturing_production`** (Workshops / Industrial) | Shared `ManufacturingClientsView` + `Orders` + `Materials` + `QcView` (Group B) | Add print isolation + export/share to OF Shop-Floor Traveler & QC lot pass labels, raw-material batch barcode printing (`WmsBarcodePrintModal` multi-select) |
| **13. `legal_accounting`** (Law / Notary / CPA / Bailiff) | Shared `LegalClientsView` + `LegalVaultView` + `LegalTrustView` (Group B) | Render real `IsoQrSvg` & `StandardBarcodeSvg` inside `PrintSheetModal` so chain-of-custody seals, transmission bordereaux, and CARPA cash receipts print verifiable HMAC QR stamps + export PNG/SVG |
| **14. `logistics_delivery`** (Courier / COD / Freight / Hubs) | Shared `LogisticsClientsView` + `Shipments` + `Scanner` + `Manifests` + `TrackingDrawer` (Group B) | Replace fake `[QR 05-468]` in `TransportManifestPrintModal` with real signed QR + barcode; add true Code-128 + QR thermal AWB labels (`100×150mm` / `80mm` / `50×30mm`) in both Shipments & Scanner views; add QR/AWB PNG & WhatsApp sharing in `LogisticsTrackingDrawer` |
| **15. `construction_contractor`** (BTP / Civil / Electrical) | Shared `ContractorClientsView` + `ContractorDecomptePrintModal` + `Sites` (Group B) | Upgrade DGP Décompte QR to server-signed `ATR:V1:` + PNG/SVG/Share + print isolation; add printable & NFC-writable equipment/worker site badge tags in `ContractorSitesView` |
| **16. `agriculture_farming`** (Crops / Dairy / Livestock / Packing) | Shared `AgricultureClientsView` + `Livestock` + `Weighbridge` + `OnilBordereau` (Group B) | Add printable/exportable/NFC crate & ear-tag label sheets (`40×25mm` / `50×30mm` / `A4`) in Livestock & Harvest views; add signed QR + print isolation + Share/Export to `OnilBordereauPrintModal` & `AgriWeighbridgePrintModal` |
| **Shared: WMS, Staff HR & Settings** | `WmsWorkspace`, `PayslipPrintModal`, `AutoIdPeripheralsPod` | Multi-SKU batch label printing + PO receipt label queue in WMS; optional Employee CR80 Smart Pass (`staff` token type) + signed verification QR on `PayslipPrintModal`; apply saved `defaultLabelSize` (`40×25`, `50×30`, `80mm`, `100×150`, `a4_24up`, `cr80`) automatically across print studios |

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Unified Auto-ID Pipeline Diagram

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                     SHARED AUTO-ID ENGINE & CODEC LAYER                      │
│  ┌─────────────────────┐  ┌──────────────────────┐  ┌─────────────────────┐  │
│  │ Token & URL Codec   │  │ 1D/2D Vector Render  │  │ Raster & Vector Out │  │
│  │ - Sign ATR:V1:...   │  │ - ISO QR (quiet-zone)│  │ - Canvas PNG Export │  │
│  │ - ?verify= Wrapper  │  │ - EAN-13 (613/20-29) │  │ - Standalone SVG    │  │
│  │ - Legacy/RF Parser  │  │ - Code-128 Auto      │  │ - Multi-Format CSV  │  │
│  └──────────┬──────────┘  └──────────┬───────────┘  └──────────┬──────────┘  │
└─────────────┼────────────────────────┼────────────────────────┼──────────────┘
              │                        │                        │
              ▼                        ▼                        ▼
┌───────────────────────────┐ ┌────────────────────┐ ┌─────────────────────────┐
│ Server Verification & Key │ │ Print Isolation    │ │ Hardware Bus & Routing  │
│ - Env AUTOID_SIGNING_SECRET│ │ - Global Modal Flag│ │ - WebNFC Read (Inspect) │
│ - POST /api/autoid/sign   │ │ - @page CR80/Rolls │ │ - WebNFC Write URL+Text │
│ - POST /api/autoid/verify │ │ - A4 8-Up / 24-Up  │ │ - 16-Vertical Deep Link │
└─────────────┬─────────────┘ └─────────┬──────────┘ └────────────┬────────────┘
              │                         │                         │
              └─────────────┬───────────┴────────────┬────────────┘
                            ▼                        ▼
              ┌───────────────────────────┐  ┌───────────────────────────┐
              │ Unified Print/Export UI   │  │ Public & In-App Scanners  │
              │ - SmartPass (16 Verticals)│  │ - ?verify= Safe Card      │
              │ - Batch Label Studio      │  │ - Kiosk / POS / Hub Sync  │
              │ - Enhanced Share Drawer   │  │ - Global Audit Log        │
              └───────────────────────────┘  └───────────────────────────┘
```

### Data Model & State Synchronization

- **Persistent Token Binding**: Issuing or opening a pass/document persists the signed `qrToken` (`ATR:V1:...`), `barcodeValue`, `rfidUid`, and `nfcUid` onto the backing Group A store slice or Group B domain record/credential registry and immediately updates the in-memory & local scan lookup cache.
- **NFC Dual-Record Format**: `writeWebNfcTag` accepts `{ url, token }` and encodes two NDEF records (`{ recordType: 'url', data: verifyUrl }` + `{ recordType: 'text', data: signedToken }`). Tag reading extracts all readable NDEF records (`url`, `text`, serial UID) so operators inspect current contents before overwriting.
- **Token Type Coverage**: All server-supported token categories (`client`, `product`, `lot`, `parcel`, `rx`, `cert`, `inv`, `asset`, `staff`) map cleanly from their respective verticals and route back to the right screen + focus event when scanned inside an authenticated session.

### Interactive Component & Print/Export Mapping

- **Physical Print Stylesheet Matrix**:
  - `data-print-modal="true"` applied consistently across every print dialog wrapper so background app content never overlaps output.
  - Dedicated CSS `@media print` & named `@page` geometry rules:
    - `.print-format-cr80`: `85.6mm × 54mm`, `@page cr80 { size: 85.6mm 54mm; margin: 0; }`
    - `.print-format-40x25`: `40mm × 25mm`, `@page label40x25 { size: 40mm 25mm; margin: 1mm; }`
    - `.print-format-50x30`: `50mm × 30mm`, `@page label50x30 { size: 50mm 30mm; margin: 1.5mm; }`
    - `.print-format-80mm`: `80mm` roll width, `@page roll80 { size: 80mm auto; margin: 2mm; }`
    - `.print-format-100x150`: `100mm × 150mm` shipping AWB thermal label, `@page awb100x150 { size: 100mm 150mm; margin: 2mm; }`
    - `.print-format-a4`: `A4 portrait` (`8-Up` for CR80 passes with Front/Back parity and `24-Up` for multi-SKU barcode sheets).
- **Composite PNG & SVG Export Utility**:
  - Serializes standalone `IsoQrSvg` / `StandardBarcodeSvg` directly to `.svg` blobs, or composites crisp high-DPI HTML5 `<canvas>` cards/labels (pass front/back, thermal product label, AWB shipping label, or document verification badge) using `renderQrPngDataUrl` and barcode path drawing for crisp `.png` downloads and Web Share `File` attachments.
- **Enhanced Share Drawer (`ShareArtifactModal` + Modal Integrations)**:
  - Accepts optional `{ title, summaryText, verifyUrl, pngBlobPromise, svgString, recipientPhone, recipientEmail, onOpenPrintPdf }`.
  - Supports **Share Image/File** (`navigator.share({ files })` when supported by browser/OS), **Copy Verification Link**, **WhatsApp Share** (API dispatch if configured or `wa.me` with summary + signed verification URL), and **Email Handoff** (`mailto:` or Resend dispatch).
- **Generic Print Modal Upgrade (`PrintSheetModal`)**:
  - Extends `PrintSheetPage` to accept optional `qrValue`, `barcodeValue`, and `barcodeFormat` so any vertical using the shared sheet modal (Legal seals/bordereaux, Cash receipts, Venue receipts, AWB fallback, etc.) renders genuine scannable graphics instead of plain text.

### Security & Verification Safeguards

- **Persistent Server Signing Boundary**: Signing keys live strictly on the server via `AUTOID_SIGNING_SECRET` (documented in `.env.example` with zero client exposure) and validate via constant-time HMAC comparison; `/api/autoid/sign` enforces authenticated user verification when auth is configured.
- **Strict Query, NDEF & URL Sanitization**: External `?verify=` parameters, scanned strings, and NFC NDEF URLs are strictly parsed and validated (`http:` / `https:` or `ATR:V1:` only), blocking script/data URI schemes and rendering purely via safe React text bindings.
- **Zero-PHI / Minimal Public Verification Card**: Unauthenticated visits to `/?verify=...` receive only token validity (`Verified` / `Expired` / `Invalid`), entity category, issuing business name, short public reference, and timestamps—never exposing patient clinical details, client phone numbers, financial balances, or private addresses.

### Production Verification Gates

1. **Automated Unit & Component Tests**: Expand Vitest coverage for URL-wrapped `ATR:V1:` parsing, `40×25`/`50×30`/`100×150`/`CR80` format selection, PNG/SVG export generation, batch multi-client/multi-SKU sheet rendering, CSV Auto-ID columns, privacy filtering on unauthenticated `?verify=`, and kiosk/directory scan-focus routing across custom verticals.
2. **TypeScript, Lint & Build Checks**: Run full `tsc --noEmit`, ESLint, Vite production build, and live Express server verification of `/api/autoid/sign`, `/api/autoid/verify`, and `?verify=` route rendering.
