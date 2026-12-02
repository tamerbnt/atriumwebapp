# Cross-Vertical Integration Map — Atrium Tasks & Website (All 16 Verticals)

**Discovery Scope**: Strictly read-only schema, service-mapper, RBAC, and Plan PDF mapping across all 16 canonical `BusinessCategory` verticals (`supabase/migrations/202611180001`–`202612020001`, `src/lib/supabase/syncCoordinator.ts`, `src/utils/rbacEngine.ts`, Plan PDF Sections 4.3, 4.4, 5.3, 5.4).

---

## 1. Cross-Vertical Summary Matrix

| # | Vertical (`BusinessCategory`) | Website Family (Plan §5.3) | Primary Catalog/Service Tables | Money Unit in SQL | Existing Submission / Lead Landing Table? | Primary Task `link_type` Targets | Category Roles (`CATALOG_ROLES_BY_CATEGORY`) |
|---|---|---|---|---|---|---|---|
| 1 | `membership_session` | Book | `gym_plans`, `gym_schedule_events` | `numeric(12,2)` DZD | YES: `gym_registration_leads` | `gym_member`, `gym_plan`, `gym_schedule_event`, `gym_lead` | `owner`, `staff` |
| 2 | `appointment_service` | Book | `salon_services`, `salon_prepaid_packages`, `salon_chair_stations` | `numeric(12,2)` DZD + `bigint` centimes (`cost_price_centimes`, `deposit_centimes`) | YES: `salon_appointments` | `salon_appointment`, `salon_client`, `salon_chair_station` | `owner`, `staff` |
| 3 | `pos_inventory` | Order | `pos_products`, `pos_floor_tables`, `category_formules` | `numeric(12,2)` DZD (`price_amount`) + `bigint` centimes (credit) | NO (only `pos_parked_orders` / `pos_sales` internal) | `pos_product`, `pos_sale`, `pos_kitchen_order`, `pos_floor_table` | `owner`, `staff` |
| 4 | `project_milestone` | Portfolio | `pm_projects`, `pm_collateral_catalog` | `bigint` DZD (`pm_milestones.amount_dzd`) + `numeric` DZD | NO (only `pm_client_portal_reviews` on deliverables) | `pm_project`, `pm_milestone`, `pm_mission`, `pm_bat_deliverable` | `direction`, `chef_projet`, `crea`, `superviseur`, `rh`, `compta` |
| 5 | `rental_booking` | Reserve | `rental_units`, `rental_pricing_rules` | `numeric(12,2)` DZD + `bigint` centimes (`rental_coworking_subscriptions`) | YES: `rental_bookings` | `rental_unit`, `rental_booking`, `rental_security_deposit`, `rental_asset_check_log` | `owner`, `staff` |
| 6 | `education_cohort` | Enroll | `edu_courses`, `edu_cohorts`, `edu_k12_services` | `numeric(12,2)` DZD (`default_price`, `tuition_fee`) + `bigint` centimes (vacataire) | YES: `edu_admissions` | `edu_cohort`, `edu_student`, `edu_admission`, `edu_session` | `owner`, `staff` |
| 7 | `freelance_solo` | Portfolio / Request | `freelance_services`, `freelance_contract_templates` | `numeric(12,2)` DZD (`unit_price`, `hourly_rate`) + `bigint` centimes (contracts/shoots) | YES: `freelance_proposals` | `freelance_project`, `freelance_deliverable`, `freelance_proposal`, `freelance_photo_shoot` | `owner`, `staff` |
| 8 | `trading_commercial` | Request / Catalog | `trading_products`, `trading_price_lists` | `numeric(12,2)` DZD (`selling_price_ht`) + `bigint` centimes (rounds/retention) | NO (only internal `trading_commercial_docs` Quote) | `trading_commercial_doc`, `trading_delivery_round`, `trading_stock_voucher`, `trading_product` | `owner`, `staff` |
| 9 | `medical_clinic` | Book (Regulated) | `medical_departments`, `medical_ngap_acts`, `medical_staff` | Mixed: `medical_staff` `numeric(12,2)` DZD vs `medical_ngap_acts` `bigint *_centimes` | YES: `medical_appointments` | `medical_appointment`, `medical_consultation`, `medical_consumable` | `owner`, `doctor`, `infirmier` |
| 10 | `auto_garage` | Book / Track | `garage_flat_rate_labor`, `garage_parts`, `garage_detailing_packages`, `garage_bays` | Mixed: `garage_parts` `numeric(12,2)` DZD vs `bigint *_centimes` (flat-rate/detailing) | NO (`garage_appointments` table does NOT exist in SQL) | `garage_work_order`, `garage_bay`, `garage_vehicle`, `garage_part` | `gerant`, `reception`, `mecanicien`, `magasinier`, `caisse` |
| 11 | `real_estate` | Browse & Visit | `re_properties`, `re_dev_programs`, `re_dev_lots`, `re_vacation_stays` | `numeric(14/16,2)` DZD + `bigint` centimes (commissions/fund calls) | YES: `re_leads`, `re_visits` | `re_property`, `re_visit`, `re_lead`, `re_lease`, `re_maintenance_ticket` | `direction`, `negociateur`, `gestionnaire_locatif`, `notaire_compta` |
| 12 | `manufacturing_production` | Request / Catalog | `mfg_finished_goods`, `mfg_bom_recipes` | Mixed: `mfg_bom_recipes` `numeric(12,2)` DZD vs `mfg_finished_goods.unit_cmup_centimes` `bigint` | NO (`mfg_orders` internal only) | `mfg_order`, `mfg_workstation`, `mfg_qc_inspection`, `mfg_ncr_record`, `mfg_alert` | `gerant`, `chef_atelier`, `operateur`, `magasinier`, `qualite` |
| 13 | `legal_accounting` | Book / Portal (Regulated) | `legal_matters`, `legal_doc_templates` (public service descriptions only) | Mixed: `legal_matters.agreed_fee_dzd` `numeric(14,2)` DZD vs `bigint` centimes (bailiff/ledger) | NO | `legal_matter`, `legal_hearing`, `legal_deadline`, `legal_bailiff_act` | `avocat_associe`, `notaire_titulaire`, `expert_comptable`, `avocat_collaborateur`, `clerc_notaire`, `secretaire_caisse` |
| 14 | `logistics_delivery` | Track & Pickup | `logistics_wilaya_tariffs` | Mixed: `logistics_wilaya_tariffs` `numeric(10,2)` DZD vs `bigint *_centimes` (parcel COD/driver pay) | NO (only `logistics_parcels` tracking by ID + internal `logistics_tickets`) | `logistics_parcel`, `logistics_courier_bag`, `logistics_remittance`, `logistics_discharge` | `gerant`, `dispatcher`, `hub_sorter`, `stop_desk_agent` |
| 15 | `construction_contractor` | Portfolio / Request | `btp_projects` (showcase), `btp_boq_items` | `numeric(14,2)` DZD (`unit_price_dzd`) + `bigint` centimes (`btp_quick_quotes`, `btp_decomptes`) | NO (`btp_quick_quotes` internal quote only) | `btp_project`, `btp_planning_task`, `btp_concrete_pour`, `btp_safety_incident` | `gerant`, `conducteur`, `chef_chantier`, `metreur`, `comptable` |
| 16 | `agriculture_farming` | Order / Request | `agri_harvests`, `agri_trade_batches`, `agri_sales` | Mixed: `agri_sales` `numeric(12,2)` DZD vs `agri_harvests.unit_price_centimes` `bigint` | NO | `agri_parcel`, `agri_crop_cycle`, `agri_herd_health_event`, `agri_irrigation_schedule` | `gerant`, `chef_culture`, `zootechnicien`, `magasinier`, `comptable_agricole` |

**Universal Structural Guarantee (`CONFIRMED`)**: Every table across all 16 verticals uses `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, includes `account_id`, `business_id`, `branch_id`, `deleted_at timestamptz`, and has Row Level Security enabled (`202611270007` final enforcement loop).

---

## 2. Per-Vertical Detailed Mapping (1–16)

### 1. `membership_session` (Fitness / Gym / Club)
- **Catalog & Operations Tables**: `gym_plans`, `gym_schedule_events`, `gym_members`, `gym_check_ins`, `gym_walk_in_tickets`, `gym_class_enrollments`, `gym_registration_leads`, `gym_member_freeze_logs`, `gym_trainer_commissions` (`202611180002`, `202611240002`, `202611280001`).
- **Pricing & Normalization**: `gym_plans.price_dzd` is `numeric(12,2)` DZD; convert to `bigint` centimes via `dzdToCentimes`.
- **Capacity & Schedule**: `gym_schedule_events` has date/time + capacity; `gym_class_enrollments` supports waitlist promotion (`cancel_and_promote_gym_class_enrollment` RPC).
- **Media**: No dedicated image column on `gym_plans` -> requires `site_catalog_items` photo/media attachment in `site-assets`.
- **Public Projection vs Forbidden Fields**:
  - *Publishable*: Branch address/hours, `gym_plans` (name, billing period, `price_dzd` -> `price_centimes`, description), `gym_schedule_events` (class title, coach display name, day/time, spots left).
  - *Forbidden*: `gym_members` PII/photos/RFID/card_token/freeze logs, `gym_check_ins`, `gym_trainer_commissions`.
- **Submission Landing**: `gym_registration_leads` (`status CHECK ('Pending', 'Approved', 'Declined')`) exists; verify `site_submissions` -> `gym_registration_leads` mapping.
- **Tasks Integration**: Link targets `gym_member`, `gym_plan`, `gym_schedule_event`, `gym_registration_lead`. Plan starter templates: follow up expired pass (`J+1`), confirm trial lead, inspect locker/machine maintenance.

### 2. `appointment_service` (Salon / Barber / Hammam / Aesthetics)
- **Catalog & Operations Tables**: `salon_services`, `salon_workstations`, `salon_chair_stations`, `salon_clients`, `salon_appointments`, `salon_stylist_schedules`, `salon_prepaid_packages`, `salon_gift_cards`, `salon_consent_forms`, `salon_hammam_sessions` (`202611180002`, `202611280002`).
- **Pricing & Normalization**: `salon_services.price_dzd` (`numeric(12,2)` DZD) vs `salon_services.cost_price_centimes` (`bigint`) and `salon_appointments.deposit_centimes` (`bigint`). Must normalize `price_dzd` -> centimes.
- **Capacity & Schedule**: `salon_stylist_schedules` has `weekly_hours jsonb`, `time_off_ranges jsonb`, `salon_closing_time`; `salon_services.duration_minutes` + `buffer_minutes`.
- **Media**: No photo columns on `salon_services` -> `site-assets` gallery.
- **Public Projection vs Forbidden Fields**:
  - *Publishable*: `salon_services` (name, duration, `price_centimes`), anonymized/display stylist slots from `salon_stylist_schedules` + `salon_appointments` occupied windows.
  - *Forbidden*: `salon_clients`, `salon_consent_forms`, stylist payout splits (`salon_stylist_payouts`), `cost_price_centimes`.
- **Submission Landing**: `salon_appointments` exists (note `deposit_status`, `status` checks); public requests should enter as `Pending`/unconfirmed or via `site_submissions` pending desk confirmation to preserve slot-lock integrity.
- **Tasks Integration**: Link targets `salon_appointment`, `salon_client`, `salon_chair_station`. Starter tasks: confirm deposit/booking, sanitize station, restock treatment consumables.

### 3. `pos_inventory` (Retail / Restaurant / Cafe / Optical)
- **Catalog & Operations Tables**: `pos_products`, `pos_customers`, `pos_sales`, `pos_sale_items`, `pos_parked_orders`, `pos_floor_tables`, `pos_kitchen_orders`, `pos_stock_movements`, `pos_optical_prescriptions` (`202611180002`, `202611280003`).
- **Pricing & Normalization**: `pos_products.price_amount` (`numeric(12,2)` DZD) + `tax_rate` vs `pos_customer_credit_entries` (`bigint` centimes). Normalize `price_amount` -> centimes.
- **Media**: `pos_products.image_url` (`text`) ALREADY exists (`CONFIRMED`).
- **Capacity & Schedule**: `pos_floor_tables` for dine-in seating; `pos_products.stock_quantity` for in-stock badge (never expose exact cost/supplier price).
- **Public Projection vs Forbidden Fields**:
  - *Publishable*: `pos_products` (name, category, `price_amount` + `tax_rate`, `image_url`, boolean in-stock flag).
  - *Forbidden*: `cost_amount`, `pos_customers` debt (`pos_customer_credit_entries`), `pos_optical_prescriptions` (medical PHI), `pos_z_reports`/`pos_cash_sessions`.
- **Submission Landing**: **MISSING** — zero public order/cart/inquiry landing table. Needs `site_submissions` (`order_request` / `table_booking`) adapter.
- **Tasks Integration**: Link targets `pos_product`, `pos_floor_table`, `pos_kitchen_order`, `pos_sale`. Starter tasks: restock low inventory, prep pickup order, verify evening Z-closure.

### 4. `project_milestone` (Creative Agency / Events / Print / Production)
- **Catalog & Operations Tables**: `pm_projects`, `pm_milestones`, `pm_collateral_catalog`, `pm_print_orders`, `pm_bat_deliverables`, `pm_missions`, `pm_talents`, `pm_client_portal_reviews` (`202611180002`, `202611280004`).
- **Pricing & Normalization**: `pm_milestones.amount_dzd` (`bigint` DZD!), `pm_collateral_catalog` numeric DZD (`unit_price` — note: check table exists in migrations; `202611270007` has `pm_collateral_catalog_tenant_isolated` policy).
- **Media**: `pm_clients.logo_url`, `pm_bat_deliverables` in private bucket `bat-deliverables` (`storageService.ts` — NOT public!).
- **Public Projection vs Forbidden Fields**:
  - *Publishable*: Selected portfolio case studies (`site_catalog_items`) and service packages.
  - *Forbidden*: Client budgets/margins (`targetMarginPercent`), `pm_ccp_slips`, `pm_payroll_batches`, raw `bat-deliverables` files.
- **Submission Landing**: **MISSING** public brief/quote intake (`pm_client_portal_reviews` is internal client deliverable review only).
- **Tasks Integration**: Link targets `pm_project`, `pm_milestone`, `pm_mission`, `pm_bat_deliverable`. Roles: `direction`, `chef_projet`, `crea`, `superviseur`, `rh`, `compta`. Starter tasks: BAT client follow-up, print press check, milestone delivery prep.

### 5. `rental_booking` (Venues / Equipment / Cars / Coworking)
- **Catalog & Operations Tables**: `rental_units` (renamed from `rentable_units`), `rental_pricing_rules`, `rental_bookings`, `rental_security_deposits` (renamed from `security_deposits`), `rental_coworking_subscriptions`, `rental_asset_check_logs` (`202611180002`, `202611280005`, `btree_gist` exclusion).
- **Pricing & Normalization**: `rental_units.hourly_rate`/`daily_rate` (`numeric(12,2)` DZD) vs `rental_coworking_subscriptions` (`bigint *_centimes`). Normalize DZD rates -> centimes.
- **Capacity & Schedule**: `btree_gist` date/time range overlap guards on `rental_bookings` (`202611280005`).
- **Media**: No public photo column verified on `rental_units` -> `site-assets` gallery.
- **Public Projection vs Forbidden Fields**:
  - *Publishable*: Unit name, `rental_mode`, public specs, hourly/daily rate, busy date ranges (no renter names).
  - *Forbidden*: `rental_renters`, `vin`/`serial_number`/`plate_number` if private, `rental_security_deposits` amounts/logs.
- **Submission Landing**: `rental_bookings` exists (`upsert_rental_booking_atomic`); public requests should stage in `site_submissions` before confirmed slot allocation.
- **Tasks Integration**: Link targets `rental_unit`, `rental_booking`, `rental_security_deposit`. Starter tasks: pre-delivery asset check-out, return inspection, release/capture deposit.

### 6. `education_cohort` (Training / Academy / Driving School / K-12)
- **Catalog & Operations Tables**: `edu_courses`, `edu_cohorts`, `edu_classrooms`, `edu_admissions`, `edu_enrollments`, `edu_sessions`, `edu_k12_services`, `edu_vacataire_logs` (`202611180002`, `202611280006`).
- **Pricing & Normalization**: `edu_courses.default_price`, `edu_cohorts.tuition_fee` (`numeric(12,2)` DZD) vs `edu_vacataire_logs` (`bigint *_centimes`).
- **Capacity & Schedule**: `edu_cohorts.start_date`, `end_date`, `max_students`, `enrolled_count` (`chk_edu_cohorts_capacity_nonneg`).
- **Public Projection vs Forbidden Fields**:
  - *Publishable*: Course syllabus (`edu_courses`), upcoming cohorts (`edu_cohorts` with remaining seats `max_students - enrolled_count`), `tuition_fee`.
  - *Forbidden*: `edu_students`, `edu_grades`, `edu_attendance`, `edu_parent_communications`, `edu_vacataire_logs` payouts.
- **Submission Landing**: `edu_admissions` exists (`202611180002`); can receive public enrollment applications directly or via `site_submissions` -> `edu_admissions`.
- **Tasks Integration**: Link targets `edu_cohort`, `edu_admission`, `edu_session`, `edu_student`. Starter tasks: verify student dossier, send cohort welcome, confirm exam/driving session.

### 7. `freelance_solo` (Consultant / Designer / Translator / Photographer)
- **Catalog & Operations Tables**: `freelance_services`, `freelance_proposals`, `freelance_projects`, `freelance_deliverables`, `freelance_photo_shoots`, `freelance_translation_registers`, `freelance_contract_templates`, `freelance_client_contracts` (`202611180002`, `202611280007`).
- **Pricing & Normalization**: `freelance_services.unit_price` (`numeric(12,2)` DZD; `Fixed | Hourly | Retainer`) vs Phase 3 `bigint` centimes on contracts/shoots.
- **Public Projection vs Forbidden Fields**:
  - *Publishable*: `freelance_services` packages, public portfolio works (`site_catalog_items`).
  - *Forbidden*: `freelance_clients`, `freelance_auto_entrepreneur_configs` (NIF/tax data), `freelance_translation_registers` client docs, `freelance_invoices`.
- **Submission Landing**: `freelance_proposals` exists in DB (`freelanceService.ts`) for quote/brief requests.
- **Tasks Integration**: Link targets `freelance_project`, `freelance_deliverable`, `freelance_proposal`, `freelance_photo_shoot`. Starter tasks: prepare quote, chase deliverable feedback, issue milestone invoice.

### 8. `trading_commercial` (Wholesale / B2B Distribution / Import-Export)
- **Catalog & Operations Tables**: `trading_products`, `trading_price_lists`, `trading_b2b_clients`, `trading_warehouses`, `trading_commercial_docs`, `trading_stock_vouchers`, `trading_delivery_rounds` (`202611180003`, `202611280008`).
- **Pricing & Normalization**: `trading_products.selling_price_ht` (`numeric(12,2)` DZD) + `tva_rate` vs `trading_delivery_rounds` & `trading_rep_commissions` (`bigint *_centimes`).
- **Public Projection vs Forbidden Fields**:
  - *Publishable*: Wholesale catalog (`trading_products` SKU/name/specs), optional public tariff or "Request Quote (B2B)".
  - *Forbidden*: `purchase_price_ht`, private client `trading_price_lists` tiers, `trading_b2b_clients` NIF/RC/NIS/credit limits, `guarantee_retention_*`.
- **Submission Landing**: **MISSING** public RFQ table (`trading_commercial_docs` requires authenticated internal doc numbering). Needs `site_submissions` RFQ -> Quote draft.
- **Tasks Integration**: Link targets `trading_commercial_doc`, `trading_delivery_round`, `trading_stock_voucher`. Starter tasks: quote follow-up, dispatch delivery round, collect cheque/BL sign-off.

### 9. `medical_clinic` (Clinic / Cabinet / Dental / Lab) — **REGULATED (CNOM + Law 18-07 PHI)**
- **Catalog & Operations Tables**: `medical_departments`, `medical_staff`, `medical_ngap_acts`, `medical_appointments`, `medical_patients`, `medical_consultations`, `medical_consumables`, `medical_invoices`, `medical_chifa_bordereaux` (`202611180003`, `202611280009`).
- **Pricing & Normalization**: `medical_staff.consultation_fee_dzd` (`numeric(12,2)` DZD) vs `medical_ngap_acts.convention_fee_centimes` (`bigint`).
- **Public Projection vs Forbidden Fields**:
  - *Publishable (PENDING LEGAL/CNOM REVIEW — **Batch 1 Q5**)*: Clinic hours, `medical_departments`, practitioner names/specialties (`medical_staff.full_name`, `specialty`, `cnom_license`), approved act catalog.
  - *Strictly Forbidden*: **ALL** `medical_patients`, `medical_consultations`, `vitals`, `icd10_code`, `chifa_card_number`, `national_id`, `social_security_number`, `medical_chifa_bordereaux`.
- **Submission Landing**: `medical_appointments` exists (`medical_upsert_appointment_atomic`). Public intake MUST sanitize reason/PHI and stage through `site_submissions` or secretary triage before creating patient files.
- **Tasks Integration**: Link targets `medical_appointment`, `medical_consultation`, `medical_consumable`. Roles: `owner`, `doctor`, `infirmier`. Starter tasks: confirm appointment, sterilize suite, check FEFO batch expiry.

### 10. `auto_garage` (Mechanical / Body Shop / Detailing / Inspection)
- **Catalog & Operations Tables**: `garage_bays`, `garage_parts`, `garage_flat_rate_labor`, `garage_detailing_packages`, `garage_work_orders`, `garage_vehicles`, `garage_clients`, `garage_tire_storage` (`202611180003`, `202611280010`, `202612020001`).
- **Pricing & Normalization**: `garage_parts.sell_price_dzd` & `garage_staff.hourly_labor_rate_dzd` (`numeric(12,2)` DZD) vs `garage_flat_rate_labor` / `garage_detailing_packages` (`bigint *_centimes`).
- **Public Projection vs Forbidden Fields**:
  - *Publishable*: `garage_flat_rate_labor` & `garage_detailing_packages` menus, branch bays/hours, vehicle repair progress tracker via signed token (`estimate_status`, `status`) ONLY.
  - *Forbidden*: `cost_dzd`, `plate_number`/`vin` on unauthenticated pages, `garage_clients`, `garage_insurance_claims`.
- **Submission Landing**: **MISSING** — `garage_appointments` does NOT exist in SQL (`CONFIRMED`). Needs `site_submissions` (`service_booking` / `quote_request`).
- **Tasks Integration**: Link targets `garage_work_order`, `garage_bay`, `garage_vehicle`, `garage_part`. Roles: `gerant`, `reception`, `mecanicien`, `magasinier`, `caisse`. Starter tasks: parts requisition check, diagnostic sign-off, QC test drive before Ready.

### 11. `real_estate` (Agency / Promotion / Syndic / Vacation Rentals)
- **Catalog & Operations Tables**: `re_properties`, `re_dev_programs`, `re_dev_lots`, `re_vacation_stays`, `re_leads`, `re_visits`, `re_leases`, `re_mandates`, `re_maintenance_tickets` (`202611180003`, `202611280011`).
- **Pricing & Normalization**: `re_properties.asking_price_dzd` (`numeric(16,2)`), `monthly_rent_dzd` (`numeric(14,2)`) vs `re_agent_commissions` / `re_syndic_fund_calls` (`bigint *_centimes`).
- **Media**: `re_properties.photo_urls jsonb` + `featured_photo_url text` ALREADY exist (`202611280011`)! (Must verify whether stored URLs are external URLs or `site-assets` bucket objects.)
- **Public Projection vs Forbidden Fields**:
  - *Publishable*: `re_properties` (`portal_sync` opt-in, photos, surface, wilaya/commune, asking/rent price), `re_dev_programs`/`re_dev_lots` availability.
  - *Forbidden*: Exact seller/landlord contact (`re_mandates`, `re_owner_ledger`), `re_leases`, exact lot unit buyer names, `re_agent_commissions`.
- **Submission Landing**: `re_leads` and `re_visits` BOTH exist (`202611180003`).
- **Tasks Integration**: Link targets `re_property`, `re_visit`, `re_lead`, `re_lease`, `re_maintenance_ticket`. Roles: `direction`, `negociateur`, `gestionnaire_locatif`, `notaire_compta`. Starter tasks: confirm property visit, follow up mandate renewal, resolve tenant maintenance ticket.

### 12. `manufacturing_production` (Factory / Textile / Food / Fabrication)
- **Catalog & Operations Tables**: `mfg_finished_goods`, `mfg_bom_recipes`, `mfg_orders`, `mfg_workstations`, `mfg_qc_inspections`, `mfg_ncr_records`, `mfg_alerts`, `mfg_machine_maintenance` (`202611180003`, `202611280012`).
- **Pricing & Normalization**: `mfg_bom_recipes.estimated_unit_cost_dzd` (`numeric(12,2)`) vs `mfg_finished_goods.unit_cmup_centimes` (`bigint` cost, NOT public retail price!). Public catalog requires explicit `site_catalog_items.price_centimes` or "Request OEM Quote".
- **Public Projection vs Forbidden Fields**:
  - *Publishable*: Product portfolio/capabilities, MOQ specs (`site_catalog_items`).
  - *Forbidden*: `mfg_bom_ingredients` proprietary recipes, `unit_cmup_centimes`, `mfg_ncr_records`, `mfg_alerts`, raw supplier pricing.
- **Submission Landing**: **MISSING** — needs `site_submissions` (`rfq` / `oem_order`).
- **Tasks Integration**: Link targets `mfg_order`, `mfg_workstation`, `mfg_qc_inspection`, `mfg_ncr_record`, `mfg_alert`. Roles: `gerant`, `chef_atelier`, `operateur`, `magasinier`, `qualite`. Starter tasks: preventive maintenance check, resolve Andon/NCR, QA batch release.

### 13. `legal_accounting` (Law Firm / Notary / CPA) — **REGULATED (Barreau / Chambre Notariale / Ordre CPA)**
- **Catalog & Operations Tables**: `legal_matters`, `legal_hearings`, `legal_deadlines`, `legal_holiday_calendars`, `legal_doc_templates`, `legal_escrow_accounts`, `legal_bailiff_acts` (`202611180003`, `202611280013`).
- **Pricing & Normalization**: `legal_matters.agreed_fee_dzd` (`numeric(14,2)`), while bailiff/ledger tables use `bigint *_centimes`. Public fees often disallowed or consultation-only (**Batch 1 Q5**).
- **Schedule / Holidays**: `legal_holiday_calendars` exists (`202611280013`) + CPCA Art. 405 `Fri/Sat` calculation (`src/utils/legalRules.ts:91-105`).
- **Public Projection vs Forbidden Fields**:
  - *Publishable (PENDING COUNSEL/BARREAU REVIEW — **Batch 1 Q5**)*: Firm bio, practice areas, office hours, consultation request form only.
  - *Strictly Forbidden*: **ALL** `legal_matters`, `legal_clients`, `legal_hearings`, `legal_deadlines`, `legal_escrow_*`, `legal_bailiff_acts`, `legal-vault` files.
- **Submission Landing**: **MISSING** — needs `site_submissions` (`consultation_request`).
- **Tasks Integration**: Link targets `legal_matter`, `legal_hearing`, `legal_deadline`, `legal_bailiff_act`. Roles: `avocat_associe`, `notaire_titulaire`, `expert_comptable`, `avocat_collaborateur`, `clerc_notaire`, `secretaire_caisse`. Starter tasks: file CPCA deadline brief (`J-3`), serve bailiff act, prepare hearing dossier.

### 14. `logistics_delivery` (Courier / Last-Mile / Freight / Moving)
- **Catalog & Operations Tables**: `logistics_wilaya_tariffs`, `logistics_parcels`, `logistics_parcel_events`, `logistics_courier_bags`, `logistics_remittances`, `logistics_discharges`, `logistics_freight_waybills`, `logistics_moving_quotes` (`202611180003`, `202611280014`).
- **Pricing & Normalization**: `logistics_wilaya_tariffs` uses `numeric(10,2)` DZD (`home_base_price_dzd`, `stop_desk_base_price_dzd`, `overweight_per_kg_dzd`, `fragile_handling_surcharge_dzd`); operational parcels/payouts use `bigint *_centimes`.
- **Public Projection vs Forbidden Fields**:
  - *Publishable*: 58-wilaya public tariff simulator (`logistics_wilaya_tariffs` + `wilayas_ref`), stop-desk branch locations/hours, sanitized parcel tracking page (status timeline + milestone city only, NO recipient phone/home address/COD amount publicly exposed without OTP!).
  - *Forbidden*: `logistics_parcels` recipient PII/phone/address, `logistics_remittances`, `logistics_delivery_pods` signatures/GPS (`logistics-pod` bucket), `logistics_driver_payouts`.
- **Submission Landing**: **MISSING** public shipper onboarding / moving quote form (`logistics_moving_quotes` is internal). Needs `site_submissions` (`pickup_request` / `moving_quote`).
- **Tasks Integration**: Link targets `logistics_parcel`, `logistics_courier_bag`, `logistics_remittance`, `logistics_discharge`. Roles: `gerant`, `dispatcher`, `hub_sorter`, `stop_desk_agent`. Starter tasks: settle stop-desk COD remittance, follow up NDR failed delivery, inspect cold-chain temp log.

### 15. `construction_contractor` (BTP / Engineering / Artisans)
- **Catalog & Operations Tables**: `btp_projects`, `btp_boq_items`, `btp_planning_tasks`, `btp_decomptes`, `btp_concrete_pours`, `btp_safety_incidents`, `btp_quick_quotes`, `btp_tenders`, `btp_cacobatph_dossiers` (`202611180003`, `202611280015`).
- **Overlap Warning (`CONFLICT`)**: `btp_planning_tasks` (`202611280015`) already tracks Gantt tasks per project (`start_date`, `end_date`, `progress_percent`, `milestone_critical`, `photo_path`, `status`). Tasks `T0–T4` must decide whether `tasks` links to `btp_project` / `btp_planning_task` or replaces/wraps it.
- **Pricing & Normalization**: `btp_boq_items.unit_price_dzd` (`numeric(14,2)` DZD) vs `btp_decomptes` / `btp_quick_quotes` (`bigint *_centimes`).
- **Public Projection vs Forbidden Fields**:
  - *Publishable*: Completed project showcase (`site_catalog_items`), qualification tier (`CACOBATPH`/craftsman bio), "Request Devis / Intervention" form.
  - *Forbidden*: `btp_decomptes`, `btp_tenders` unit cost studies, `btp_safety_incidents`, `btp_daily_worker_payrolls`, `btp-site-photos` bucket internals.
- **Submission Landing**: **MISSING** public quote landing (`btp_quick_quotes` is internal). Needs `site_submissions` (`devis_request`).
- **Tasks Integration**: Link targets `btp_project`, `btp_planning_task`, `btp_concrete_pour`, `btp_safety_incident`. Roles: `gerant`, `conducteur`, `chef_chantier`, `metreur`, `comptable`. Starter tasks: pour concrete curing test (`J+7`/`J+28`), submit monthly decompte, close HSE incident corrective action.

### 16. `agriculture_farming` (Crop / Livestock / Dairy / Cold Storage)
- **Catalog & Operations Tables**: `agri_parcels`, `agri_crop_cycles`, `agri_livestock`, `agri_milking_logs`, `agri_harvests`, `agri_cold_storage`, `agri_stock_items`, `agri_herd_health_events`, `agri_irrigation_schedules`, `agri_trade_batches`, `agri_sales` (`202611180003`, `202611280016`).
- **Pricing & Normalization**: `agri_sales.unit_price_dzd` (`numeric(12,2)` DZD) vs `agri_harvests.unit_price_centimes` (`bigint`).
- **Public Projection vs Forbidden Fields**:
  - *Publishable*: Seasonal harvest/wholesale crate catalog (`site_catalog_items`), farm origin/wilaya, direct farmgate B2B order/inquiry form.
  - *Forbidden*: `agri_cold_storage` internal energy logs, `agri_herd_health_events` vet records, `agri_staff` payroll, buyer credit ledgers (`agri_clients`).
- **Submission Landing**: **MISSING** — needs `site_submissions` (`wholesale_order_inquiry`).
- **Tasks Integration**: Link targets `agri_parcel`, `agri_crop_cycle`, `agri_herd_health_event`, `agri_irrigation_schedule`. Roles: `gerant`, `chef_culture`, `zootechnicien`, `magasinier`, `comptable_agricole`. Starter tasks: scheduled irrigation valve check, herd vaccination reminder, cold-room temperature verification.
