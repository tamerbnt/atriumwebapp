# Appointment Category Production-Readiness Plan (Audit v2)

This revised plan combines both end-to-end audits of the Appointment (`appointment_service`) vertical—closing every verified RBAC bypass, incomplete CRUD loop, broken cross-screen link, settings propagation gap, and live Supabase table/column/foreign-key mismatch so bookings, Quick Chair walk-ins, Hammam rituals, Boutique POS, Prepaid Packages, Gift Cards, Commissions, Client profiles, History, Staff Payroll, Website intake, and Analytics operate as one closed-circle production system.

## User Review & Critical Decisions

> [!IMPORTANT]
> The four policy decisions confirmed earlier remain locked and now integrate our second-audit findings on client table split-brain, staff foreign keys, payroll payouts, website intake, and the full Supabase schema diff.

- **Unified Operational & Financial Pipeline**: Quick Chair walk-in checkouts and Hammam session completions post real **Sales, Stylist Commission Payouts, Client Visit/Spend Updates, and Consumable Stock Deductions**—linking directly into History, Finance, Dashboard Analytics, Staff records, and Payroll.
- **Paid-Only Revenue & Auto-Generated Commissions**: Dashboard Analytics and financial KPIs count **paid revenue only** (excluding unpaid bookings, cancellations, no-shows, voids, and refunds from realized revenue while separating scheduled pipeline cleanly), and **commission payouts auto-generate** from completed services and attributed retail sales—and feed directly into **Staff Payroll**.
- **Salon Client Profiles & Upfront Package Billing**: Client profiles load and save against the **`salon_clients`** table (instead of cross-writing into `gym_members`), render **salon-native fields** (hair profile, scalp notes, allergies, patch test date, preferred stylist, drink preference, and color formulas with zero placeholder defaults), and bill **Prepaid Packages and Gift Cards** upfront into Sales and client lifetime spend.
- **Universal Read-Only Lock & Stylist Boundaries**: Read-only (`view_only`) overrides lock mutations on **every** Appointment screen, tab, row action, and modal without exception, while **Stylists** gain interactive access to both **Quick Chair Kiosk** and **Agenda / Schedule** (with broken Home links fixed and Finance/Catalog admin excluded).

---

## 1. Overview & Core Concept

- **What It Does**: Connects Scheduled Appointments, Quick Chair Walk-Ins, Hammam Cabins, Boutique POS, Prepaid Packages & Gift Cards, Website Booking Requests, Staff Payroll, Client Profiles, History, Finance, and Analytics under one reconciled store-and-Supabase contract—while wiring all Settings (`currency`, `defaultCommissionPercent`, `slotIntervalMinutes`, `cancellationWindowHours`, `defaultTvaRate`, `applyTimbreFiscal`, and optional modules) across every screen.
- **Target Personas & Verified Access Matrix**:
  - **Owner**: Unrestricted executive access across all Appointment screens, Finance/Commissions, Staff/Payroll, History, BI Reports, Website Studio, Tasks, and Settings.
  - **Branch Director**: Full branch-scoped salon operations, Analytics, Finance/Commissions, Staff management, History, BI Reports, Tasks, and Website Studio (excluding global Settings).
  - **Salon Manager**: Full daily operations across Agenda, Hammam, Quick Chair, Clients, Services & Boutique, Finance/Commissions, Staff management, Tasks, and Website Inbox.
  - **Reception / Caisse**: Front-desk Agenda, Quick Chair, Clients, Services & Boutique POS (read-only catalog, no suppliers), Finance/Commissions view, Tasks, and Website Inbox.
  - **Stylist**: Interactive **Quick Chair Kiosk**, **Agenda / Schedule**, **Client directory & formulas**, and personal Tasks—with zero access to Finances/Commissions, Analytics Dashboard, Boutique supplier management, or Staff/Settings, and valid Home navigation targets.
  - **Stock Buyer**: Home, Boutique Catalogue & Stock / Suppliers management, Tasks, and Preferences only (cannot settle caisse tickets or open Scheduler/Clients).

---

## 2. User Experience & Closed-Circle Flows

### Key End-to-End Fixes (Screen-by-Screen & Cross-Screen)

1. **Unified Appointment, Quick Chair & Hammam Checkout Pipeline**
   - **Single Appointment Checkout Modal**: Merges the two separate checkout flows (quick checkout vs. Appointment Modal drawer) into one unified settlement experience supporting Services + real Retail Product add-ons (with inventory stock deduction), Tips, Promos, Unified Loyalty/Rewards, Prepaid Packages, Gift Cards, and Cash / Card / `MemberBalance` payments (retaining `'MemberBalance'` cleanly and deducting real client wallet balance).
   - **Quick Chair Walk-In Completion**: Adds `Cancel / Clear Chair`, Workstation management, and full checkout settlement posting real `Sale`, `StockMovement` consumable deductions, `StylistPayout` commissions, client visit/spend/loyalty updates (persisted to Supabase), workspace currency formatting, `applyTimbreFiscal` toggle compliance, and 80mm thermal receipt printing.
   - **Hammam & Spa Full CRUD & Settlement**: Adds Edit, Delete, Payment/Checkout selection, and 80mm receipt printing; loads cabins and add-on rituals from salon configuration instead of hardcoded constants; settles completed/paid sessions through the same Sale + Commission + Stock + Client pipeline.
   - **Upfront Package & Gift Card Billing**: Adds payment method selection (`Cash`, `Card / CIB`, `BaridiMob`, `Transfer`) when selling Prepaid Packages or Gift Cards, writes immediate paid `Sale` / `UnifiedPayment` records, increments client `lifetimeSpent`, removes the silent 500 DZD floor, and adds Edit / Delete / Void-Refund controls.
2. **Schedule Calendar, Cutoff Policy, Dashboard & Website Intake**
   - **Calendar Rendering & Navigation**: Renders appointments spanning their true `durationMinutes` across configurable `slotIntervalMinutes` and `salonClosingTime`, replaces generic `"Post N"` labels with `salonWorkstations` / stylists, allows reassigning clients in Edit mode, routes `walkins` directly into the Walk-Ins tab, and removes the orphaned unmounted modal on Analytics Dashboard.
   - **Cancellation Policy Consistency**: Preserves explicit `cancellationWindowHours = 0` (`Number.isFinite` instead of falsy `|| 24`) and enforces deposit refund/forfeit confirmation across Schedule Inspector cancellations, Appointment Modal quick cancels, and bulk status updates (`Cancelled` / `NoShow`).
   - **Website Studio -> Appointment Conversion**: Converts incoming web booking submissions using the customer's chosen booked service items (instead of defaulting to the first catalog item and `10:00`), matches or creates a real `salon_clients` record, assigns an available stylist on a conflict-free slot, and links `createdRef`.
3. **Salon-Native Clients & Persistent Profile Stats (`salon_clients`)**
   - **Client Creation & Editing**: Renders salon-native fields (`hairType`, `hairLength`, `scalpCondition`, `allergies`, `patchTestDate`, `preferredStylistName`, `preferredDrink`, `colorFormulas`, `clientType`) tagged to `appointment_service` without touching gym-specific fields.
   - **Supabase Persistence Closure**: Fixes client hydration and CRUD so Appointment businesses read/write directly to `salon_clients` (stopping `gym_members` cross-writes that break appointment/sale foreign keys), removes hardcoded fallback strings (`Ondulé`, `Long`, `Sensible`, `2026-09-15`), enables Edit/Delete on Color Formulas, syncs `clientType` on VIP toggle, persists updated loyalty/visits/spend after checkout, and aggregates History by `clientId` across Appointments, Quick Chairs, Hammam, Boutique POS, Packages, and Gift Cards.
4. **Closed-Circle Commissions, Retail Attribution & Staff Payroll**
   - **Service & Retail Commission Accrual**: Automatically creates/updates pending `StylistPayout` rows on every paid appointment, Quick Chair checkout, Hammam session, and Boutique POS retail sale attributed to a practitioner—falling back cleanly through `service.commissionRate -> staff.serviceCommissionRate -> defaultCommissionPercent`.
   - **Staff Profile & Payroll Integration**: Adds salon practitioner Commission `%` and assigned Chair/Cabin editing to the Staff modal for `appointment_service`, feeds accrued `stylistPayouts` directly into Payroll batch calculations (`runStaffPayroll`) instead of ignoring commissions, and marks linked payouts `'Paid'` when payroll settles.
   - **Finance Payout Controls**: Replaces hardcoded `'BaridiMob'` settlement with an explicit disbursement channel picker (`Cash`, `BankTransfer`, `BaridiMob`, `CIB`), adds Edit / Manual Adjustment / Void (`Voided` status) on pending payouts, and records Treasury outflows + SCF accounting entries.
5. **Multi-Source History, Catalog Bulk Actions & Role/Module Gates**
   - **Multi-Source Salon History**: Adds source tabs (`All`, `Appointments`, `Chairs & Hammam`, `Boutique POS`, `Packages & Gift Cards`, `Undo Log`) and fixes status pills/KPIs so `Booked`, `Cancelled`, and `NoShow` are never grouped or labeled as `"Confirmé"` / `"In Progress"`.
   - **Boutique Mixed Bulk Delete & Synced Catalog**: Splits bulk deletion cleanly between `ServiceItem` and retail `Product` records; keeps Settings service formules synced with the full Services catalog.
   - **Universal `view_only`, Stylist Routing & Module Gating**: Applies `useIsReadOnlyAuditor()` across Schedule, Modals, Quick Chair, Hammam, Clients, and Packages/Consents; fixes Stylist Home targets so Quick Chair and Agenda both work seamlessly; enforces `isModuleEnabled` across `chair_board`, `commissions`, `hammam_room_flow`, and `consent_signatures`.

### Visual Identity & Structural Discipline

- **Single-Elevation Flat Workspaces**: Keep calm workspace backgrounds separated by crisp `1px` hairline borders and consistent vertical/horizontal padding tokens without nested card clutter.
- **Tabular Currency & Time Alignment**: Enforce `tabular-nums` on every price, commission rate, deposit, balance, payout total, and calendar timestamp across Schedule, Kiosk, Hammam, Finance, and History.
- **Zero-Pill Metadata**: Display hair type, allergies, duration, commission `%`, and payment methods as inline metadata separated by `·`, reserving pill controls strictly for interactive tabs and authentic status indicators.
- **Full State & Responsive Parity**: Ensure `whitespace-nowrap` action bars, guided empty states on every filtered tab, matching skeleton loaders, and accessible light/dark surface contrast.

---

## 3. Supabase Schema Audit & Database Migration Plan

> [!WARNING]
> Auditing the codebase against the live Supabase snapshot (`193` tables / `46` RPCs) uncovered **six completely missing tables**, **foreign keys pointing to `salon_staff` while the app writes to `staff`**, **client split-brain writing into `gym_members` instead of `salon_clients`**, **missing columns actively queried by the app**, and **two missing + one outdated RPC**. Mirroring our Membership readiness rollout, all schema repairs will be shipped as an **idempotent Supabase migration script** AND documented directly in our live **Supabase final schema reference file**.

### Closed-Circle Architecture & Sync Flow

```
┌───────────────────────────────────────────────────────────────────────────────┐
│                ROLE, MODULE PACK & SETTINGS PROPAGATION LAYER                 │
│  `view_only` Lock on Schedule / Kiosk / Hammam / Clients / Packages / Modals  │
│  Stylist Access ─► Quick Chair Kiosk + Agenda / Schedule + Clients/Formulas   │
│  Module Packs ─► `chair_board` | `commissions` | `hammam_room_flow` | `consent`│
│  Config Sync ─► `currency`, `defaultCommissionPercent`, `slotIntervalMinutes`,│
│                 `cancellationWindowHours`, `defaultTvaRate`, `applyTimbre`    │
└───────────────────────────────┬───────────────────────────────────────────────┘
                                │
        ┌───────────────────────┼───────────────────────┐
        ▼                       ▼                       ▼
┌───────────────────┐  ┌─────────────────┐  ┌───────────────────────────────────┐
│ CLIENTS & SCHEDULE│  │ CHAIR & HAMMAM  │  │ SERVICES, PACKAGES & BOUTIQUE POS │
│ - `salon_clients` │  │ - Chair Cancel/ │  │ - Unified Settlement Modal        │
│   CRUD & Formulas │  │   Clear + CRUD  │  │ - Package & Gift Card Billing     │
│ - Website Intake  │  │ - Hammam Edit/  │  │ - Retail Stylist Attribution      │
│   Real Client/Svc │  │   Delete/Pay/   │  │ - Mixed Service/Product Bulk Del  │
│ - Cutoff=0 & Bulk │  │   Configurable  │  │ - Synced Settings Formules        │
└─────────┬─────────┘  └────────┬────────┘  └─────────────────┬─────────────────┘
          │                     │                             │
          └─────────────────────┼─────────────────────────────┘
                                ▼
┌───────────────────────────────────────────────────────────────────────────────┐
│              SHARED SETTLEMENT, PAYOUT & SUPABASE SYNC ENGINE                 │
│  `salon_sales` + `salon_sale_items` + `pos_stock_movements`                   │
│  + `salon_stylist_payouts` ──► `hr_payroll_runs` + `unified_payments` + SCF   │
│  + `salon_clients` (visits/spend/points) + Optimistic Versioning (`version`)  │
└───────────────────────────────────────────────────────────────────────────────┘
```

### Exact Supabase Schema Changes (Reconciled Against Live Snapshot)

1. **Client & Staff Foreign-Key Reconciliation (Zero `23503` FK Failures)**
   - **Client Table Binding**: Route all `appointment_service` client reads, creates, updates, checkout stat increments (`total_visits`, `total_spent`, `loyalty_points`, `last_visit_date`, `vip_tier`), and deletes directly to **`salon_clients`** instead of `gym_members`.
   - **Staff Foreign Keys**: Repoint foreign keys on `salon_appointments.stylist_id`, `salon_chair_stations.stylist_id`, `salon_stylist_payouts.stylist_id` (currently referencing empty/legacy `salon_staff(id)`), plus new `salon_stylist_schedules.staff_id` and `salon_hammam_sessions.attendant_id`, to reference **`public.staff(id)`** (`ON DELETE SET NULL`), eliminating live cloud FK rejections while remaining safe via conditional constraint migration.
2. **Existing `salon_*` Tables — Missing Columns & Constraints to Add**
   - **`salon_clients`**: Add `allergies`, `skin_type`, `preferred_stylist`, `vip_tier`, `hair_type`, `hair_length`, `scalp_condition`, `patch_test_date`, `preferred_drink`, `client_type`, `balance`, `last_visit_date`, `notes`, `crm_party_id`, `card_token`, `barcode_value`, `nfc_uid`, `qr_token`, `lifecycle_stage`, `rfm_tier`, `tags`, `version`.
   - **`salon_appointments`**: Add `deposit_centimes`, `deposit_status`, `cancellation_cutoff_hours`, `refunded_deposit_centimes`, `allergy_override_confirmed`, `booking_channel`, `consumables_deducted`, `package_id`, `gift_card_code`, `loyalty_points_used`, `loyalty_points_earned`, `is_paid`, `payment_method`, `retail_products_total`, `tip_amount`, `sale_id`, `version`.
   - **`salon_services`**: Add `buffer_minutes`, `cost_price_centimes`, `consumables` (`jsonb`), `allergy_keywords` (`jsonb`), `requires_consent` (`boolean`), `description`, `color`, `version`.
   - **`salon_chair_stations`**: Add `current_appointment_id`, `service_price_centimes`, `stage` (`'waiting' | 'in_progress' | 'completed' | 'paid'`), `current_sale_id`, `version`.
   - **`salon_stylist_payouts`**: Add `retail_sales_count`, `retail_sales_revenue`, `retail_commission_amount`, `total_payout_dzd`, `notes`, `payment_id`, `version`; update status check constraint to `('Pending', 'Approved', 'Paid', 'Voided')`.
   - **`salon_sales`, `salon_sale_items`, `salon_workstations`, `salon_products`, `salon_staff`**: Add `version` on all five; add `source_channel`, `stylist_id`, `status` (`'Completed' | 'Voided' | 'Refunded'`), `voided_at`, `refunded_at` on `salon_sales` (and unify undo/delete targets on `salon_sales` instead of querying `pos_sales` on salon checkouts).
3. **6 Missing Salon Tables to Provision (Full RLS, Traceability Envelope, Audit Triggers & Indexes)**
   - **`salon_stylist_schedules`**: Per-stylist `staff_id`, `staff_name`, `salon_closing_time`, `weekly_hours` (`jsonb`), `time_off_ranges` (`jsonb`), `version`.
   - **`salon_prepaid_packages`**: `client_id` (-> `salon_clients`), `client_name`, `package_name`, `service_ids` (`jsonb`), `category_filter`, `total_sessions`, `remaining_sessions`, `price_centimes`, `expires_at`, `status` (`'active' | 'exhausted' | 'expired' | 'refunded'`), `payment_method`, `sale_id`, `version`.
   - **`salon_gift_cards`**: `code`, `recipient_name`, `recipient_phone`, `purchaser_name`, `initial_centimes`, `remaining_centimes`, `expires_at`, `status` (`'active' | 'redeemed' | 'expired' | 'void' | 'refunded'`), `payment_method`, `sale_id`, `version`.
   - **`salon_loyalty_ledger`**: `client_id` (-> `salon_clients`), `client_name`, `appointment_id` (-> `salon_appointments`), `points_delta`, `balance_after`, `reason`, `recorded_at`, `version`.
   - **`salon_consent_forms`**: `client_id` (-> `salon_clients`), `client_name`, `appointment_id` (-> `salon_appointments`), `service_id` (-> `salon_services`), `service_name`, `protocol_type`, `medical_checklist` (`jsonb`), `allergies_acknowledged`, `signature_data_url`, `before_photo_path`, `after_photo_path`, `signed_at`, `version`.
   - **`salon_hammam_sessions`**: `cabin_name`, `gender_block` (`'women' | 'men' | 'private'`), `client_id` (-> `salon_clients`), `client_name`, `client_phone`, `attendant_id` (-> `staff`), `attendant_name`, `session_date`, `start_time`, `end_time`, `capacity`, `booked_count`, `addons` (`jsonb`), `price_centimes`, `status` (`'Booked' | 'InSession' | 'Completed' | 'Cancelled'`), `is_paid`, `payment_method`, `sale_id`, `notes`, `version`.
4. **Missing & Outdated RPCs + Sync Coordinator Registry**
   - Create **`cancel_salon_appointment_with_deposit`** (atomic cancellation/no-show status + deposit refund vs. forfeit cutoff evaluation).
   - Create **`redeem_salon_package_or_gift_card`** (atomic session decrement / balance deduction with status transitions).
   - Upgrade **`salon_checkout_appointment`** (update `is_paid`, `payment_method`, `consumables_deducted`, create `salon_sales` + `salon_sale_items`, update `salon_clients` stats, and upsert `salon_stylist_payouts`).
   - Attach optimistic row versioning trigger (`fn_enforce_optimistic_version`) across all `salon_*` tables and add all 6 newly created tables + Workstation CRUD to the Appointment category sync table list so live hydration, offline queue replay, and schema documentation remain 1:1 aligned.

---

## 4. Expected Impact, Scope & Risk Mitigation

### Operational & Database Deliverables

- **Idempotent Migration + Updated Final Schema Reference**: Mirrors our Membership production-readiness migration pattern with safe `IF EXISTS` / `IF NOT EXISTS` DDL, conditional FK repointing, RLS isolation, traceability/audit/version triggers, RPC updates, PostgREST schema cache reload (`NOTIFY pgrst, 'reload schema'`), and full updates to the project's canonical Supabase final schema reference file.
- **Idempotent Offline Replay**: Compound checkouts (`sale + stock movements + payout accrual + client spend/visits + rewards`) use deterministic idempotency keys so replayed offline queues never duplicate commissions or double-deduct stock.

### Key Risks & Built-In Safeguards

- **Revenue Double-Counting Between `appointments[]` and `sales[]`**: Previously Analytics summed `appointments` and `sales` independently even though appointment checkout creates a `Sale`. Safeguard: tag settlement-created `Sale` rows via `sourceAppointmentId` / channel metadata so Analytics, Home, Finance, and History count every paid appointment, chair ticket, Hammam session, package, gift card, and retail sale **exactly once**.
- **Cross-Vertical Protection (`membership_session` / `pos_inventory`)**: All Salon client form changes, `salon_clients` persistence routing, stylist payroll commission aggregation, and Boutique retail attribution branch cleanly on `business.category === 'appointment_service'`, leaving Membership (`gym_*`) and POS workflows untouched.
- **Test & Verification Coverage**: Expand automated regression tests to assert Quick Chair and Hammam settlement side effects, paid-only KPI selectors, `salon_clients` persistence, `StylistPayout -> Payroll` linkage, `view_only` UI locks across every Appointment screen, Settings propagation, and TypeScript/lint parity before handoff.
