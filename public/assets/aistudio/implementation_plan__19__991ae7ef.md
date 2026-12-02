# Master Production Plan: Enterprise 16-Category Client CRM & End-to-End Auto-ID (QR, Barcode, RFID & NFC)

This master plan benchmarks Atrium's existing CRM against leading production CRM platforms, closes every architectural, functional, and sync gap uncovered in the codebase, and delivers unified, industry-tailored Client CRM workspaces across all 16 verticals paired with a true end-to-end ISO QR, Code-128/EAN-13 Barcode, RFID, and NFC system where every feature executes real persisted work.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> **Production Readiness Audit Findings**: Inspecting the live codebase against top-tier CRMs (HubSpot, Pipedrive, Odoo, Square, Mindbody) uncovered real production blockers that this revised plan resolves completely: outbound gateway messaging currently hardcodes `providerConfigured: false`, several action buttons and print views are toast-only stubs, Front-Desk Check-In & Quick Roll Call skip cloud sync, 10 verticals are invisible inside the Customer 360° timeline, and existing QR/1D barcodes are hash/visual patterns that scanners cannot decode.

- **Confirmed Decision 1 — Single Unified Production Rollout**: Deliver all 16-category CRM screens, competitive CRM parity upgrades, real stub/sync fixes, and the end-to-end QR, 1D Barcode, RFID, and NFC hardware stack together cleanly.
- **Confirmed Decision 2 — Separate Sidebar Clients Entry + Role Tabs**: Keep `Vehicles`, `Cases`, `Properties`, `Parcels`, `Materials`, `Projects`, and `Talents` untouched while adding a dedicated **Clients** navigation entry per vertical, organizing multi-role categories under one directory with interactive role filter tabs.
- **Recommended Architectural Upgrade — Lightweight Backend API Layer (`/api/*`)**: Add an Express API tier alongside Vite/static hosting to handle real WhatsApp/SMS/Email gateway dispatch, server-side HMAC QR token signing & verification, and webhook delivery callbacks—keeping all API secrets strictly on the server instead of exposing keys or leaving `providerConfigured: false` in browser code.
- **Recommended Data Policy — Legacy Text Backfill + Schema Drift Guard**: Non-destructively promote legacy plain-text customer strings inside Garage, Manufacturing, Construction, POS Carnet, and Agriculture records into linked vertical clients and `crm_parties`, while registering every new table and RPC cleanly in the schema drift & rollback guards.

---

## 1. Competitive CRM Benchmark & Gap Audit

### Where Current Atrium Fails vs. Successful Production CRMs

Comparing Atrium directly against market-leading horizontal CRMs (HubSpot, Salesforce, Pipedrive, Zoho) and vertical SaaS leaders (Square, Mindbody, Fresha, Odoo) reveals **8 specific gaps** that prevent true production deployment today—and how every single one will be resolved:

```
┌──────────────────────────────┬───────────────────────────────────────┬─────────────────────────────────────────┐
│ CRM Capability Benchmark     │ Current Reality in Atrium (Gap)       │ Planned 100% Production Implementation  │
├──────────────────────────────┼───────────────────────────────────────┼─────────────────────────────────────────┤
│ 1. Omnichannel Messaging     │ Hardcoded `providerConfigured: false`;│ Real `/api/crm/dispatch` server proxy   │
│    & Custom Templates        │ only 3 locked system templates; no    │ for WhatsApp Cloud, SMS & SMTP/Resend;  │
│                              │ bulk campaign or reply tracking       │ full FR/AR/EN template studio + bulk    │
├──────────────────────────────┼───────────────────────────────────────┼─────────────────────────────────────────┤
│ 2. Unified 360° Timeline     │ Only reads POS, Commercial Docs,      │ Exhaustive 16-vertical aggregator: pulls│
│    Completeness              │ Appointments & Gym Check-ins; 10      │ Garage ORs, Leases, Medical Rx/CHIFA,   │
│                              │ verticals show empty timelines        │ BTP DGP, Logistics COD, Agri tickets    │
├──────────────────────────────┼───────────────────────────────────────┼─────────────────────────────────────────┤
│ 3. Lead Funnel & Deal        │ Only 4 verticals track leads/quotes;  │ Unified Client Lifecycle & Opportunity  │
│    Pipeline (Kanban/Won-Loss)│ no win/loss reasons, source ROI, or   │ stages (Lead → Qualified → Quote/Trial  │
│                              │ weighted forecast across 12 trades    │ → Active → VIP → At-Risk → Churned)     │
├──────────────────────────────┼───────────────────────────────────────┼─────────────────────────────────────────┤
│ 4. RFM Health Scoring,       │ `tags`, `wilaya`, `preferred_language`│ Live RFM score (Champion/Loyal/At-Risk/ │
│    Tags & Saved Smart Views  │ exist in DB schema but aren't even    │ Dormant), inline tag chips, custom      │
│                              │ rendered or editable in UI            │ wilaya/language editor, saved segments  │
├──────────────────────────────┼───────────────────────────────────────┼─────────────────────────────────────────┤
│ 5. Company ↔ Contacts &      │ Flat string fields (`familyGroupId`,  │ Structured `crm_party_relationships`    │
│    Household Hierarchies     │ fleet names); no multi-contact B2B    │ linking Fleet Drivers, B2B Buyers/AP,   │
│                              │ hierarchy or consolidated billing     │ Parents ↔ Minors w/ consolidated due    │
├──────────────────────────────┼───────────────────────────────────────┼─────────────────────────────────────────┤
│ 6. Custom Fields, Document   │ Backend tables exist (`platform_*`)   │ Inspector **Documents & Files** vault   │
│    Vault & Digital Wallet    │ but zero UI exists for CNI, Carte     │ (IDs, Carte Grise, Mandates, Rx) +      │
│                              │ Grise, Deeds, Rx, or custom fields    │ Custom Fields + Points/Store Credit/Avoir│
├──────────────────────────────┼───────────────────────────────────────┼─────────────────────────────────────────┤
│ 7. End-to-End Execution vs.  │ Check-in & quick roll-call skip cloud │ Zero stubs: wire every Check-In, Chair, │
│    Local/Toast Stubs         │ sync; Salon walk-ins hidden; multiple │ Invoice, Balance, Caution Receipt &     │
│                              │ collect/print buttons only fire toasts│ Export action to live Postgres + print  │
├──────────────────────────────┼───────────────────────────────────────┼─────────────────────────────────────────┤
│ 8. Physical Auto-ID          │ Hash-only 21×21 QR & fake 1D SVG bars;│ Real ISO QR + Code-128 + EAN-13 (scale  │
│    (QR / 1D / RFID / NFC)    │ focused-input-only scan; zero WebNFC, │ 20-29), 4-channel ScanBus, multi-token  │
│                              │ camera scan, or badges on 15 trades   │ `crm_credentials` & CR80/Thermal print  │
└──────────────────────────────┴───────────────────────────────────────┴─────────────────────────────────────────┘
```

### Complete 16-Category Parity & Auto-ID Matrix

```
┌──────────────────────────────────┬──────────────────────────────────────────────────────────────────────┐
│ Category (10 Real Trades Each)   │ Complete Delivered Experience (CRM + Auto-ID Hardware)                 │
├──────────────────────────────────┼──────────────────────────────────────────────────────────────────────┤
│ 1. Membership & Fitness          │ Preserved gold-standard UI + real ISO QR/Code-128/NFC/RFID CR80 cards│
│ 2. Freelance & Solo              │ Preserved CRM 360° + Client pass tokens + signed Proposal/Invoice QR │
│ 3. Trading & Wholesale           │ Preserved B2B CRM 360° + real WMS EAN-13/Code-128 lots + bulk CSV fix│
├──────────────────────────────────┼──────────────────────────────────────────────────────────────────────┤
│ 4. Appointments & Salon          │ CRM 360° + Walk-in fix + prefilled Book + synced Chair/NFC VIP card  │
│ 5. Medical & Clinic              │ CRM 360° + real HMAC-signed Rx/Cert QR + CHIFA/wristband RFID lookup │
│ 6. Education & Cohorts           │ CRM 360° + scannable CR80 Student QR/NFC card + real roll-call sync  │
│ 7. Venue & Rentals               │ CRM 360° + printable Caution receipts + NFC/RFID keyfob & unit lock  │
├──────────────────────────────────┼──────────────────────────────────────────────────────────────────────┤
│ 8. POS, Retail & Optical         │ New Clients view (Retail/Carnet/Rx/VIP) + HID/Camera/Scale EAN-13/NFC│
│ 9. Auto Garage & Fleet           │ New Clients & Corporate Fleets + VIN/Plate QR job sheets + Parts scan│
│ 10. Legal, Notary & Accounting   │ New Legal Entities, Mandates & Escrow + Vault Exhibit Code-128 seals │
│ 11. Real Estate & Property Mgmt  │ New Owners/Buyers/Tenants role tabs + Bon de Visite QR & unit keyfobs│
│ 12. Projects, Agency & Print     │ New Key Accounts & BAT Portal + Equipment QR/NFC gear checkout       │
│ 13. Logistics & COD Delivery     │ New Shippers & Recipients role tabs + real Code-128/QR AWB & seals   │
│ 14. Light Manufacturing          │ New Wholesale & OEM Buyers + OF Traveler QR + Raw Material Lot scan  │
│ 15. Construction & BTP           │ New Project Owners & Public Markets + Worker/Tool RFID & DGP QR check│
│ 16. Agriculture & Agro           │ New Cooperatives & Offtakers + Livestock Ear-Tag RFID & Harvest QR   │
└──────────────────────────────────┴──────────────────────────────────────────────────────────────────────┘
```

---

## 2. User Experience & Visual Design

### Strict Membership Client UI/UX Blueprint (Zero Visual Invention)

Every Client screen across all 16 verticals implements the exact `MembershipMembersView` layout hierarchy, light/dark warm stone palette, tabular numerals (`tabular-nums`), single-elevation surface cards without nested clutter, and spring-driven motion physics:

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────┐
│ ScreenHeaderBar        [Category Tile Icon] [Localized Client Directory] [Scan] [+ New Client]  │
├─────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ScreenKpiBanner        ┌─────────────────────┐ ┌─────────────────────┐ ┌──────────────────────┐ │
│ (Interactive Filter)   │ Emerald Card        │ │ Terracotta Card     │ │ Dark Volume Card     │ │
│                        │ Active / VIP Toggle │ │ Due / Risk Toggle   │ │ Revenue / AR Total   │ │
├────────────────────────┴─────────────────────┴─────────────────────┴──────────────────────────┤
│ ScreenPod              ┌──────────────────────────────────────────────────────────────────────┐ │
│                        │ ScreenCollectionToolbar                                              │ │
│                        │ [Search Name/Phone/Card/NIF] [Role & Lifecycle Tabs] [Filter][List|G]│ │
│                        │ [CSV Export] [Domain Alerts / Campaign Trigger] · ActiveFilterChips  │ │
│                        ├──────────────────────────────────────────────────────────────────────┤ │
│                        │ KineticCollectionStage (5 Columns + Kinetic Island Slabs)            │ │
│                        │ [ ] Identity & RFM Tier | Role/Segment | Status | Metric | Branch    │ │
│                        │  ├─ Hover Fan Actions: [Primary Ops] [Edit] [QR/NFC Pass] [Delete]   │ │
│                        │  └─ Expandable Detail Island: [Col 1] [Col 2] [Notes] [6 Actions]    │ │
│                        └──────────────────────────────────────────────────────────────────────┘ │
├─────────────────────────────────────────────────────────────────────────────────────────────────┤
│ Overlays               · KineticFloatingBulkBar (Bulk Segment / Campaign / Badge Sheet / Undo)  │
│                        · KineticFilterModal (Branch, Role, Lifecycle, RFM Health, Wilaya, Tags) │
│                        · KineticModalShell (Domain Onboarding + Live +213 & Duplicate Guard)    │
│                        · KineticSlideOverInspector (560px Drawer: Overview · Ops · Docs · CRM360│
│                        · Universal Scan Modal & Client CR80 Smart Pass Studio (QR/1D/RFID/NFC) │
└─────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### World-Class CRM Delight & Completeness Flows

1. **Instant Frame-0 Entry, Saved Smart Views & RFM Pulse**: Header, KPI strip, and toolbar appear immediately on Frame 0 with skeleton placeholders during cloud sync. Every client automatically receives a live **RFM Engagement Tier** (*Champion*, *Loyal*, *Promising*, *At-Risk*, *Dormant*), enabling 1-click toolbar filtering (`Dormant 45d+`, `Over Credit Limit`, `Missing Tax ID`) and saveable personal Smart Filter Presets.
2. **Lifecycle Pipeline & Win/Loss Attribution**: Alongside domain statuses, clients and attached prospects track a clear commercial lifecycle (*Lead → Quote/Trial → Active → VIP → Suspended/Lost* with structured lost-reason tags like *Price*, *Competitor*, *Stockout*, *Service*) and acquisition source (*Walk-In*, *Referral*, *Social Ad*, *Partner*), powering real conversion metrics.
3. **Interactive Company ↔ Contacts & Family Household Rollups**: Inside the Inspector, users can link parent organizations (e.g., a logistics merchant company or corporate car fleet) to multiple authorized contacts/drivers, or group family members under one paying guardian—viewing combined billed/due exposure across the entire group in one click.
4. **Client Document Vault, Dynamic Custom Fields & Wallet (`Avoir`)**: Inside every Client's Slide-Over Inspector:
   - **Document Vault**: Attach, preview, and download real files (`CNI`, `Carte Grise`, `Registre de Commerce`, `Mandate`, `Optical Rx`, `Signed Contract`) backed by `platform_attachments` + Supabase Storage.
   - **Custom Fields**: Render tenant-defined fields (`platform_custom_fields`) directly inside onboarding modals and inspectors (e.g., Shirt Size, Preferred Oil Grade, Court Clerk Contact) without code changes.
   - **Loyalty & Store Credit Wallet (`Avoir`)**: Track redeemable loyalty points, customer advance deposits (*Avances*), and credit notes (*Avoirs*) usable directly at POS, Salon, Gym, Garage, or B2B checkout.
5. **Real Omnichannel Campaign & Quick-Action Studio**: From either an individual Inspector or the **Floating Bulk Bar** (after selecting multiple clients), staff can launch a templated WhatsApp, SMS, or Email campaign or trigger automated FR/AR/EN follow-ups—with honest server gateway delivery tracking (`Queued / Sent / Delivered / Opted-Out / Failed`), plus 1-click `wa.me` / `mailto:` / `tel:` direct handoff that auto-logs the touchpoint.
6. **Zero Dead Buttons (Every Stub Replaced by Real Work)**:
   - Membership inspector *Collect Balance*, *New Invoice*, and *New Sale* open the live `UnifiedPaymentModal`, `UnifiedInvoiceComposerModal`, and Pro Shop checkout pre-bound to that member.
   - Appointment walk-ins appear immediately in Clients (`normalizeSalonMemberRecord` fix), "Book" pre-fills the selected client, and Chair Kiosk saves persistently to `salon_chair_stations`.
   - Education Roll Call Kiosk writes real `edu_attendance` rows, and Attendance Sheets print clean A4 lists via `window.print()`.
   - Venue Caution Escrow buttons print official A4/80mm receipts, and Trading bulk selection exports genuine filtered CSV bundles.

### Domain-Adapted Screen Capabilities Across All 16 Categories

- **POS, Retail & Optical**: Role tabs *All · Loyalty Retail · Carnet Credit · Optical Rx · VIP*. Tracks Carnet utilization bar, loyalty points & wallet `Avoir`, Optical Rx prescriptions (`OD/OS Sph/Cyl/Axis/PD` + lab pipeline *Measured → Lab → Ready → Delivered*), basket average, and quick actions (**Open in Register w/ Client Attached**, **Record Carnet Payment**, **New Optical Rx**, **Issue Loyalty NFC/QR Card**).
- **Auto Garage & Fleet**: Role tabs *All · Private Owners · Corporate Fleets · Due for Service/CT · Unpaid*. Links multi-vehicle passports (Plate/VIN/Mileage/OBD history), fleet billing caps (`NIF`/`RC`), scheduled oil/timing/inspection recall alerts, and quick actions (**New Repair Order**, **Create Quote**, **Attach Vehicle**, **Collect Balance**, **Print Fleet Statement**).
- **Legal, Notary & Accounting**: Role tabs *All · Personne Physique · Personne Morale · Active Mandates · Escrow/Fees Due*. Bilingual FR/AR naming, full fiscal pack (`NIF`/`NIS`/`RC`/`AI`/`NIN`), automated **opposing-party conflict check**, court jurisdiction, segregated CARPA/Notary *Séquestre* ledger, CPCA & G50 deadlines, and quick actions (**New Matter / Deed**, **Record Retainer / Escrow**, **Attach Vault Exhibit**, **Run Conflict Check**, **Print Dossier Barcode Seal**).
- **Real Estate & Property Mgmt**: Role tabs *All · Owners (Bailleurs) · Buyers · Tenants · Seasonal/Students*. Dynamic columns per role (managed mandates & owner net payout; buyer Smart Match % & wilaya budget; tenant lease, caution & Art. 317 quittance streak), GPS *Bon de Visite* log, and quick actions (**Schedule Bon de Visite**, **Match Properties**, **Create Lease**, **Issue Quittance**, **Notary Simulator**).
- **Projects, Agency & Print/Events**: Role tabs *All · Key Accounts · Active Projects · BAT Pending · Milestones Due*. Multi-contact brand hierarchy, campaign burn vs. retainer progress bar, pre-press BAT approval queue, PLV/POSM print history, and quick actions (**Launch Project Brief**, **Create Print Order**, **Send BAT Proof QR**, **Record Milestone Payment**).
- **Logistics & COD Delivery**: Role tabs *All · E-Merchants (Shippers) · COD Payout Ready · Stop-Desk Recipients · High Return Risk*. Shippers show negotiated 58-wilaya tariffs, validated CCP + clé / BaridiMob coordinates, ready CRBT payout balance, and delivery-vs-return score; Recipients show pickup reliability and preferred Stop-Desk; quick actions (**New AWB Parcel**, **Trigger SFP-01 COD Payout**, **Print Drop-Off Card**).
- **Light Manufacturing**: Role tabs *All · Wholesale Buyers · OEM / Subcontracting · Custom Batch · Balance Due*. Custom tooling/material specs, active *Ordres de Fabrication* (`OF`) status, batch QC conformity history, and quick actions (**New Production Order**, **BOM Quote**, **Attach QC Certificate**, **Schedule Delivery**).
- **Construction & BTP**: Role tabs *All · Public Markets (EPA/APC) · Private Developers · Subcontractors · Retenue/Unpaid*. *Maître d'Ouvrage* classification, Trésor Public mandate refs, active sites & ODS orders, certified *Situations / Décomptes* vs. held **5% Retenue de Garantie**, and quick actions (**New Décompte DGP**, **Track Retenue Release**, **Price Revision Memo**, **Issue Site Access Badge**).
- **Agriculture & Agro-Business**: Role tabs *All · Cooperatives (CCLS/ONIL) · Wholesale Mandataires · Agro-Processors · Seasonal Credit*. *Carte Fellaḥ* / agreement / `NIF`, cumulative lifted tonnage, **returnable harvest crate balance**, cold-storage reservations & ONIL milk schedule, and quick actions (**New Weighbridge Ticket**, **Record Crate Return**, **Settle Balance**, **Send Harvest Availability Alert**).
- **Upgraded Existing 7 Directories** *(Membership, Freelance, Trading, Appointments, Medical, Education, Rental)*: Every directory gains full `Customer360Panel` parity (Tags, Custom Fields, Document Vault, Relationships, Omnichannel Dispatch, Full Timeline), live stub/sync fixes, and universal Auto-ID Card Pass issuance & tap-to-enroll binding.

---

## 3. End-to-End Auto-ID System (QR, 1D Barcode, RFID & NFC)

### Standards-Compliant Generation, 4-Channel Capture & Cross-Platform Coverage

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────┐
│                         4-CHANNEL HARDWARE & MOBILE SCANBUS                                     │
│  ┌──────────────────┐ ┌───────────────────┐ ┌──────────────────┐ ┌───────────────────────────┐  │
│  │ 1. Global USB /  │ │ 2. Live Camera    │ │ 3. WebNFC Reader │ │ 4. Web Serial / Desktop   │  │
│  │ BT HID Wedge     │ │ BarcodeDetector + │ │ & NDEF Writer    │ │ RFID / ACR122U / Gate     │  │
│  │ (<35ms burst)    │ │ Cross-Browser JS  │ │ (Android Tap)    │ │ Bridge (Terminal Profile) │  │
│  └────────┬─────────┘ └─────────┬─────────┘ └────────┬─────────┘ └─────────────┬─────────────┘  │
└───────────┼─────────────────────┼────────────────────┼─────────────────────────┼────────────────┘
            └─────────────────────┴─────────┬──────────┴─────────────────────────┘
                                            ▼
┌─────────────────────────────────────────────────────────────────────────────────────────────────┐
│                 HMAC-VERIFIED TOKEN PARSER & OFFLINE O(1) RESOLVER                              │
│  · Signed Client/Doc Pass (`ATR:V1:<kind>:<bizTag>:<entityId>:<hmac8>`) — verified server-side  │
│  · Code-128 Auto (B/C): Client Cards, Parcel AWBs, Serials, Lots, Legal Vaults, OF Travelers    │
│  · EAN-13 (GS1 613 + Checksum) & Scale Weight/Price Barcodes (`20–24` kg / `25–29` DZD PLUs)    │
│  · Physical UID Index (`RFID 125kHz/13.56MHz` & `NFC UID`) via local `crm_credentials` cache    │
└───────────────────────────────────────────┬─────────────────────────────────────────────────────┘
                                            ▼
┌─────────────────────────────────────────────────────────────────────────────────────────────────┐
│             CONTEXTUAL ACTION ROUTER + TERMINAL SETTINGS + PRINT STUDIO                         │
│  · Client Screens / Kiosks: Instant Check-In · Load 360° Profile · Tap-to-Enroll · Revoke Lost │
│  · Products & WMS: POS Cart (+ Scale Weight) · Lot/FEFO & Serial Pick · Cycle Count Batch Scan  │
│  · Operations: Parcel Bagging/Stop-Desk · Garage Parts/VIN · Gear Checkout · Herd/Harvest Tags  │
│  · CR80 Smart Pass & Label Studio: CR80 Card · 80mm Thermal · 50×30mm Label Roll · A4 Sticker Grid│
└─────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### Key Hardware & Software Capabilities

1. **True Industry-Standard Encoders (100% Real Scannability)**:
   - **ISO/IEC 18004 QR Code**: Genuine matrix encoder with Error Correction Level `M`/`Q`, clean quiet zone, and server-signed Atrium URIs (`ATR:V1:...`), replacing the non-decodable `21×21` hash SVG across Member Badges, Student IDs, Medical Prescriptions & Certificates, Agency BAT proofs, and Invoice Verification receipts.
   - **Code-128 (Auto Subset B/C)** & **EAN-13 (Genuine L/G/R Parity + Modulo-10 Checksum)**: Replace visual-only bar drawings in WMS and POS with scanner-verified 1D barcodes—generating valid `613...` Algerian EAN-13 SKUs, parsing deli/butcher scale tickets (`20–24` weight / `25–29` price), and encoding alphanumeric AWBs, client badges, serials, and lots in crisp Code-128.
2. **Client CR80 Smart Pass & Multi-Format Label Studio**:
   - **Client CR80 Smart Card Studio** (accessible from every Client Inspector & row fan across all 16 verticals): Displays a crisp front/back CR80 card (`85.6 × 54mm`) featuring avatar/initials, Client Name & Role/Tier, branch, true ISO QR + Code-128 barcode, and bound RFID/NFC status—printable as single CR80 badge, 80mm thermal pass, or A4 8-card batch sheet via Bulk Actions.
   - **Product, Parcel & Asset Label Studio**: Supports **50×30mm / 40×25mm Thermal Roll**, **80mm Receipt Label**, and **A4 24-Up Sticker Sheet** with selectable EAN-13, Code-128, or QR format, DZD price, SKU, Lot, Serial, and `FEFO` expiry.
3. **4-Channel Capture & Per-Terminal Hardware Profiles**:
   - **Global HID Keyboard-Wedge Service**: Listens cleanly across all screens without requiring an input to stay focused, detecting rapid `<35ms` burst input terminated by `Enter`/`Tab` (ignoring normal typing and multiline textareas/PIN modals), so USB/Bluetooth 1D/2D barcode guns and 125kHz/13.56MHz USB RFID readers work anywhere in one motion.
   - **Live Camera Optical Scanner Modal**: Uses native `BarcodeDetector` where available plus a pure-JS/Wasm multi-format decoder fallback for Safari/iOS/Firefox (`QR`, `EAN-13`, `Code-128`, `UPC-A`), complete with flashlight/torch toggle, camera switcher, continuous **Batch Scan Mode** (e.g., shelf stocktakes or loading 30 parcels), and Web Audio chime feedback.
   - **WebNFC (`NDEFReader`) Read/Write + Web Serial RFID Bridge**: Enables Android Chrome tap-to-read and tap-to-encode NFC cards/keyfobs/wristbands with structured NDEF records + hardware UID binding, and exposes clean terminal hardware profiles inside **Settings → Branches & Terminals** (`USB HID`, `Camera`, `WebNFC`, `Web Serial RFID`, `Label Roll Size`, `Prefix/Suffix Strip`)—replacing the static "requires desktop" notice with real configurable browser/bridge drivers and clear platform capability notices on unsupported browsers.
4. **End-to-End Enrollment, Lost-Card Security & Cross-Vertical Triggers**:
   - **Multi-Token Client Enrollment (`crm_credentials`)**: Each Client Party can bind multiple credentials (`qr`, `barcode_128`, `rfid_uid`, `nfc_uid`), arm **Tap/Scan to Enroll** directly in their Inspector or Onboarding modal, enforce global uniqueness (preventing one card UID from secretly matching two clients), **Revoke Lost/Stolen Cards** immediately, and log every tap in `scan_audit_events`.
   - **Smart Domain Action Matrix**:
     - *Client Cards*: Gym Turnstile Check-In; POS Cart Customer + Loyalty/Carnet attach; Salon Chair Check-In; Medical Waiting Room + CHIFA lookup; Education Roll Call + Fee alert; Rental/Coworking Gate & Keyfob access; Garage Fleet/Owner lookup; Real Estate *Bon de Visite* host/buyer verification; Logistics E-Merchant counter drop-off; Legal/Projects/Mfg/BTP/Agri account & site badge check-in.
     - *Products, Parcels & Assets*: POS Register instant SKU / weighted-scale cart add; Trading & WMS Lot/FEFO/Serial picking & cycle counts; Logistics Hub Bagging, Unbagging & Stop-Desk OTP handover; Auto Garage spare-part deduction & VIN job lookup; Projects Equipment QR/NFC gear deployment/return; Manufacturing OF Traveler & Raw Material BSM issue; Medical Ordonnance/Certificate QR authenticity verification; Agriculture Livestock RFID ear-tag antibiotic lockout & Harvest Lot DAR safety check.

---

## 4. Key Product Decisions & Trade-Offs

- **Decision 1 — Real Server Proxy Routes (`/api/*`) Alongside Vite + Supabase**:
  - *Chosen Approach*: Add a lightweight Node/Express server entrypoint handling `/api/crm/*` (WhatsApp Cloud API, SMS gateway, SMTP/Resend email dispatch, delivery webhooks) and `/api/autoid/*` (server-side HMAC QR signing & public/staff verification), while keeping Supabase RLS and offline IndexedDB/localStorage sync intact.
  - *Why*: Eliminates browser-side secret leakage, replaces `providerConfigured: false` with genuine production delivery, and makes prescription/diploma/invoice QR codes cryptographically verifiable rather than client-forgable strings.
  - *Alternatives Considered*: Keeping 100% browser-only dispatch—rejected because SMS/WhatsApp/Email gateways and HMAC verification require secure server execution.
- **Decision 2 — Isolated Credential & Relationship Tables Linked to `crm_parties`**:
  - *Chosen Approach*: Create normalized `crm_credentials`, `crm_party_relationships`, and `scan_audit_events` tables tied to `crm_parties`, alongside `crm_party_id` and `card_token` foreign keys on vertical client tables.
  - *Why*: Lets one client replace lost wristbands or hold QR + NFC + RFID simultaneously, supports B2B company contacts and family households cleanly, and creates a complete security audit trail without duplicating columns across 16 client tables.
  - *Alternatives Considered*: Storing one comma-separated `cardId` string per vertical table—rejected because revocation, multi-token binding, and duplicate-UID protection break down immediately.
- **Decision 3 — Respect Group A (Central Store) vs. Group B (Vertical Hook) Boundaries**:
  - *Chosen Approach*: Keep Group A verticals wired through centralized store actions & slices and Group B verticals wired through their dedicated domain hooks & services, unifying both behind shared kinetic directory primitives, `crm_parties`, and `ScanBus`.
  - *Why*: Avoids risky mass-rewrites of 8 battle-tested Group B vertical stores while achieving 100% visual, CRM, and Auto-ID parity across all 16 categories.
- **Decision 4 — Native Browser Hardware APIs + Pure-JS Fallback Decoders**:
  - *Chosen Approach*: Pair lightweight pure-JS ISO QR / Code-128 / EAN-13 encoders & decoders with `BarcodeDetector`, `getUserMedia`, `NDEFReader`, `Web Serial`, and HID burst listeners—zero mandatory paid SaaS scanner SDKs.
  - *Why*: Works reliably online and offline across Windows/macOS POS terminals, Android tablets/phones, and laptops with graceful fallback guidance when a browser lacks WebNFC (e.g., iOS Safari).

---

## 5. Technical Architecture & Data Strategy

### System Architecture & Data Flow

```
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│                 GLOBAL APP SHELL (Sidebar · RBAC · Atrium ScanBus)                       │
│   Route 'clients' (All 16 Verticals) ◀──▶ HID Wedge | Camera | WebNFC | Web Serial       │
└───────────────────────────────────────┬──────────────────────────┬───────────────────────┘
                                        │                          │
                                        ▼                          ▼
┌───────────────────────────────────────────────────┐ ┌────────────────────────────────────┐
│    Vertical Client Screens (All 16 Categories)    │ │ Auto-ID Studio & Print Engine      │
│  ┌─────────────────────┐ ┌─────────────────────┐  │ │ · ISO QR / Code-128 / EAN-13 Gen   │
│  │ Membership UI Kit   │ │ Domain Store / Hook │  │ │ · Scale `20-29` & HMAC Parser      │
│  │ Header, KPIs, Pod,  │◀▶ (Group A Store OR   │  │ │ · CR80 Smart Pass Studio           │
│  │ Stage, Bulk, Drawer │ │  Group B Domain Hook│  │ │ · 50×30 / 80mm / A4 Label Printer  │
│  └──────────┬──────────┘ └──────────┬──────────┘  │ └─────────────────┬──────────────────┘
│             └────────────┬──────────┘             │                   │
│                          ▼                        │                   │
│     ┌────────────────────────────────────────┐    │                   │
│     │      Upgraded Customer360Panel         │    │                   │
│     │ · 16-Vertical Timeline · RFM & Stages  │    │                   │
│     │ · Company/Family Links · Document Vault│    │                   │
│     │ · Custom Fields · Wallet · Omnichannel │    │                   │
│     └────────────────────┬───────────────────┘    │                   │
└──────────────────────────┼────────────────────────┴───────────────────┼──────────────────┘
                           │                                            │
                           ▼                                            ▼
┌───────────────────────────────────────────────────┐ ┌────────────────────────────────────┐
│    Offline O(1) Lookup Index & Sync Engine        │ │ Backend Proxy Tier (/api/*)        │
│  · Local Credential/SKU Cache (<30ms scan)        │◀▶ · WhatsApp Cloud / SMS / SMTP API  │
│  · Vertical Tables + `crm_parties` + `crm_creds`  │ │ · HMAC QR Sign & Public Verifier   │
│  · `crm_party_relationships` + `scan_audit_events`│ │ · Provider Webhooks & Config Guard │
│  · Strict Tenant RLS + Sync Coordinator Queue     │ │ · Strict Server-Only Env Secrets   │
└───────────────────────────────────────────────────┘ └────────────────────────────────────┘
```

### Data Model, Sync Parity & Stub Elimination

- **Vertical Client & Core CRM Tables**:
  - Provision Postgres migrations (with matching down-migrations, strict tenant RLS, `version`, `deleted_at`, `crm_party_id`, and `card_token`) for `pos_customers`, `garage_clients`, `real_estate_clients`, `logistics_clients`, `mfg_clients`, `contractor_clients`, and `agri_clients`, plus parity columns on `pm_clients` and `legal_clients`—all registered in the canonical Schema Registry and Sync Coordinator table maps so schema-drift and offline replay checks pass cleanly.
  - Add `crm_credentials` (`party_id`, `credential_type`: `'qr' | 'barcode_128' | 'rfid_uid' | 'nfc_uid'`, `token_value`, `status`: `'active' | 'revoked'`, `revoked_reason`, `last_used_at`, `device_id`), `crm_party_relationships` (`parent_party_id`, `child_party_id`, `relationship_role`), `crm_wallets` / credit ledger hooks, and `scan_audit_events`.
  - Expand `crm_parties` usage to expose `tags`, `wilaya_code`, `preferred_language`, `lifecycle_stage`, `acquisition_source`, `lost_reason`, and RFM cache metrics in the UI, and wire `platform_custom_fields` + `platform_attachments` directly into every Client Inspector.
  - Expand `CrmLinkEntityType` across all 16 verticals and run an idempotent legacy backfill helper promoting plain-text customer strings into linked Client + Party records.
- **Stub & Local-Only Bug Closure**:
  - Fix Gym `addMemberCheckIn` to sync to `gym_check_ins` via `memberService.recordCheckIn` and wire all three toast-only billing buttons in `MemberSlideOverInspector`.
  - Fix `AppointmentClientsView` walk-in visibility & Booking modal client prefill, and wire `SalonQuickChairKiosk` to persist to `salon_chair_stations`.
  - Fix `AcademyRollCallKiosk` (`edu_attendance` sync) and convert attendance sheet & Venue caution receipt toast stubs into real printable documents.
  - Convert Trading bulk selection export stub into real filtered CSV export, and remove hardcoded mock baseline totals from `AppointmentFinanceView` and hardcoded audit metrics from `ProjectDirectionView` where live aggregation belongs.

### Production Verification Gate

1. **Static & Schema Integrity**: Pass TypeScript strict checking (`tsc --noEmit`), codebase security/phase guards, and canonical Schema Registry drift validation (`schema-drift-check`) covering every new table, migration, rollback, and RPC.
2. **Domain & Hardware Unit Tests**: Verify genuine ISO QR round-trip encoding/decoding, Code-128 & EAN-13 Modulo-10 check-digit generation, deli/butcher scale `20–29` barcode parsing, HID keystroke-burst scanner vs. manual keyboard isolation, duplicate RFID/NFC UID rejection, +213 normalization, RFM scoring, and 16-vertical 360° timeline aggregation.
3. **End-to-End Functional Verification**: Confirm all 16 vertical Client screens render using the exact Membership Kinetic UI/UX kit in Light, Dark, and Arabic RTL modes; verify onboarding duplicate guards, Vault/Custom Field/Relationship mutations, bulk omnichannel campaigns, CR80/Thermal label printing, server `/api/*` signing & dispatch behavior, and offline scan lookup + reconnect replay.
