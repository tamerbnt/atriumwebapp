# Atrium End-to-End 16-Category Dynamic Rewards & Loyalty Platform

An end-to-end, production-ready rewards, loyalty, referral, and gift system spanning all 16 business categories, website checkouts, and unified invoicing—anchored by a creative plain-sentence rule studio and dynamic policy configurator inside **Settings → Formules** and a unified wallet inside the **Slide-In CRM Drawer**, executed only after resolving all verified foundational codebase defects first.

---

### User Review & Critical Decisions

> [!IMPORTANT]
> **Verified Code Audit Corrections & Zero-Question Dynamic Policy Architecture**
> Before drafting this plan, every prior architectural claim was re-verified directly against the source code and database migrations:
> - **Confirmed Corrections on Vertical Readiness:** All 8 Group B verticals (Auto Garage, Real Estate, Medical, Legal, Manufacturing, Logistics, Contractor, Agriculture) already have relational schemas and bidirectional sync services through the central sync coordinator, and all 16 vertical client directories already carry CRM party link columns. The actual blockers are missing CRM party foreign keys on 5 operational transaction tables (Logistics, Manufacturing, Legal, Contractor, Agriculture), component-scoped hook isolation with `localStorage` CRM timeline fallbacks, and missing `business_configs` persistence for trade presets/modules.
> - **Confirmed Codebase Defects Fixed First:** All 9 verified issues—configuration persistence loss, POS tax-before-discount distortion, POS customer/points fragmentation, Salon dual-ledger & express chair name-only lookup, Gym renewal bypassing payment settlement, unguarded CRM drawer wallet mutations, CRM profile merge dropping balances, tenant-only RLS missing business/branch checks plus Medical/Legal drawer exposure, and in-memory-only website submissions & ephemeral card signing—are scheduled for mandatory remediation in **Track 0** before activating the Rewards Engine.
> - **No Blocking Owner Questions:** Rather than hardcoding policy choices (branch vs. business vs. group scope, cross-branch cost settlement, QR balance privacy, family phone wallets, merge reconciliation, offline caps, unit values, approval limits, expiry notice windows, SCF accounting codes, TVA discount vs. tender mode, and regulated vertical locks), every one of those decisions is built directly into **Settings → Formules** as dynamic, per-business/per-branch owner configuration with safe production defaults.

- **Pre-Execution Database Check**: Run the existing read-only preflight and schema introspection SQL scripts against the live target Supabase database to verify Phase 2–5 migration parity before applying new migrations.
- **Compliance Safe-By-Default**: Medical and Legal verticals ship with rewards locked **off** and drawer reward controls hidden until an executive explicitly records adviser clearance and unlocks them in Settings → Formules; Chifa/CNAS, CARPA escrow, rental security deposits, and COD merchant principal are hard-excluded from earning.
- **Accountant & Tax Flexibility**: Rather than hardcoding unverified Algerian SCF account numbers or forcing one TVA rule, each business configures its own SCF liability/expense accounts and pre-tax discount vs. post-tax tender mode in Settings → Formules & Fiscal settings while the ledger tracks exact integer-centime unit values from Day 1.

---

### 1. Overview & Core Concept

- **What It Does**: Replaces Atrium's fragmented points and unguarded wallet controls with a single, enterprise-grade Rewards & Loyalty Engine shared across all 16 verticals, Unified Invoicing, and Public Websites. Every customer has one unified wallet tracking **Prepaid Cash Avoir**, **Promotional Reward Credit**, **Points**, **Stamps**, **Program Tiers**, and **Vouchers** on an append-only, centime-exact ledger. Business owners dynamically configure all governance, accounting, privacy, and offline rules—and creatively assemble custom rules from five modular building blocks (Triggers, Conditions, Rewards, Limits, Wallet/Ledger)—inside **Settings → Formules**.
- **Target Audience / Persona**: Business owners and general managers across retail, hospitality, salons, fitness, education, B2B wholesale, rentals, agencies, auto workshops, logistics, real estate, agriculture, manufacturing, and contracting; front-desk cashiers, stylists, coaches, and receptionists at daily checkouts; and accountants auditing outstanding point liabilities.
- **Key Value**:
  - **One cohesive end-to-end system** across all 16 business categories with zero duplicated reward logic in vertical screens.
  - **Infinite owner creativity with financial safety**, combining a localized plain-sentence rule builder, category recipes, live dry-run & 90-day historical simulation, budget auto-pause caps, and dual-control maker-checker approvals.
  - **Production data integrity**, closing existing TVA miscalculations, silent overdraft clamping, merge balance losses, and RLS access gaps before a single reward point is issued.

---

### 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Dynamic Policy & Creative Rule Studio (Settings → Formules)**:
     - Owners open **Settings → Formules** and toggle seamlessly between **Commercial Formules / Trade Presets** and the **Rewards Studio** (`Programs & Rules`, `Owner Policy & Controls`, `Simulator & 90-Day Replay`, `Liability & Analytics`).
     - In **Owner Policy & Controls**, executives set program scope (`Branch`, `Business Cross-Branch`, or `Account Group-Wide`), cross-branch settlement mode, QR Smart Pass privacy, family shared-phone behavior, merge rules, offline safety caps, point-to-centime conversion rate, manual-grant PIN & approval thresholds, expiry grace & notification channels, SCF accounting/TVA treatment, and regulated vertical unlock status.
     - In **Programs & Rules**, owners pick an editable category recipe (or start blank) and build rules via an interactive **plain-sentence composer** (`When [Trigger] and [Conditions], award [Reward], up to [Limits]`) localized smoothly in English, French, and RTL Arabic. Owners can also bind reward rules directly to any sellable Formule, Plan, or Service.
     - Before publishing, owners click **Test & Preview** to test sample carts or replay the last 90 days of settled activity, viewing projected member reach, projected DZD liability, and break-even margin impact before toggling **Activate**.
  2. **Unified Slide-In CRM Drawer (`Customer 360`)**:
     - Across all 16 vertical client workspaces and inspectors, clicking any customer opens the existing slide-in CRM drawer with a redesigned **Wallet & Rewards** panel showing four crisp balances with tabular numerals: **Prepaid Avoir (cash)**, **Reward Credit**, **Points & Active Tier**, and **Active Stamp Cards + Vouchers**, plus an **Expiring Soon** breakdown.
     - Staff click **Manual Grant** (requiring staff PIN, mandatory reason code, and routing to the approval queue above the configured DZD threshold) or **Redeem Voucher / Balance**. Every action posts to the append-only ledger and immutable audit log. On locked Medical and Legal drawers, promotional reward controls remain cleanly hidden.
  3. **In-Flow Checkout & Redemption**:
     - At POS, Salon checkout/express chair, Gym renewal, Unified Invoice payment, and Website checkout, staff identify customers by normalized `+213` phone or QR/NFC Smart Pass scan (`scanBus`). Eligible rewards, stamps, or vouchers appear inline with one-click apply (**Reserve → Commit** on settlement, **Auto-Reverse** on cancellation or refund).
     - Scanning a customer's public QR Smart Pass link (`/c/:token`) presents a fast, branded mobile-friendly pass showing balances/stamps/vouchers according to the owner's configured privacy setting.

- **Visual Identity & Theme**:
  - *Aesthetic Direction*: Crisp, utilitarian SaaS console matching Atrium's warm/neutral theme tokens, single-elevation flat surfaces (`1px` hairline borders, generous whitespace over nested card-within-card boxes), and zero decorative clutter (no fake telemetry bars, no static status pill capsules, no thick left accent stripes).
  - *Color Palette & Mood*: 60% neutral canvas (`--panel` / `--card`), 30% structural hairline surfaces and subdued secondary ink (`--line`, `--muted`), 10% brand accent (`--brand` / `--brand-text`) reserved strictly for primary actions and active segmented states, paired with explicit text-plus-icon semantic indicators (`--ok-fg`, `--warn-fg`, `--err-fg`) across full Light and Dark theme parity (`@custom-variant dark`).
  - *Typography & Hierarchy*: Retain Atrium's established condensed display and readable Latin/Arabic font system (`Barlow Condensed`, `Inter` / `Cairo` for RTL Arabic), strictly enforcing `tabular-nums` / monospace alignment on every currency amount, centime unit value, point delta, stamp count, liability total, and ledger timestamp. Metadata items render as clean inline text separated by `·` rather than rounded chips.
- **Interactive Feedback & Motion**: Micro-interactions settle within `150–200ms` using compositor-only transitions, RTL mirroring adapts automatically (`dir="rtl"`), and every data grid provides complete populated, empty (with primary action CTA), loading skeleton, and error-recovery states.

---

### 3. Key Product Decisions & Trade-Offs

- **Decision 1: Fix All 9 Verified Codebase Defects First, Ship All 16 Categories Together**
  - *Chosen Approach*: Execute a dedicated Foundation Remediation track (database preflight, config persistence fix, RLS tightening, POS tax-after-discount fix, CRM merge/wallet hardening, Group B `crm_party_id` completion, and persistent website/card registries) before enabling the unified Rewards Engine across all 16 categories simultaneously.
  - *Why*: Attempting to layer rewards onto broken tax math, unmerged duplicate wallets, and plaintext-only Group B transactions would corrupt financial reports and require costly data cleanups later.
  - *Alternatives Considered*: Launching a 3-category pilot (POS/Salon/Gym) first was rejected per owner direction so every vertical shares one clean party-linked, event-driven architecture from Day 1.

- **Decision 2: Dynamic Owner Policy Studio Inside `Settings → Formules`**
  - *Chosen Approach*: Consolidate trade presets, commercial formules, dynamic rewards policies, and the creative rule builder inside **Settings → Formules** (linked with **Business & Fiscal** for SCF/tax defaults), backed by persistent business configuration storage.
  - *Why*: Business owners across 16 diverse trades have legitimately different commercial, family, branch, accounting, and offline requirements. Turning policy questions into live Settings gives owners full creative freedom without code deploys.
  - *Alternatives Considered*: Hardcoding one rigid loyalty policy across all tenants or burying settings across unrelated admin screens was rejected as inflexible and error-prone.

- **Decision 3: Typed JSON Rule AST Rendered as Localized Plain-Sentence Templates**
  - *Chosen Approach*: Store every rule as a strongly typed, versioned JSON AST (`rule_spec`) rendered in UI as editable plain-sentence clauses across English, French, and RTL Arabic.
  - *Why*: Enables safe validation, deterministic server-side evaluation, accurate 90-day historical simulation, and full RTL localization without fragile free-text parsing.
  - *Alternatives Considered*: Free-form expression strings or hardcoded per-category switch statements were rejected due to localization failures, injection risk, and lack of owner creativity.

- **Decision 4: Strict Separation of Prepaid Cash Avoir, Promotional Reward Credit, and POS Carnet Debt**
  - *Chosen Approach*: Model **Prepaid Cash Avoir** (customer-owned deposits/refunds), **Promotional Reward Credit** (expirable earned/granted dinars), and **POS Carnet** (customer credit debt owed to the business) as three strictly separate balances in the database and CRM drawer.
  - *Why*: Cash Avoir is a refundable customer deposit liability that must not expire silently, promotional credit carries expiry/branch rules and unit cost liability, and Carnet is accounts receivable. Mixing them violates accounting and refund integrity.
  - *Alternatives Considered*: Merging Avoir and reward credit in a single `wallet_balance_centimes` integer was rejected because it prevents accurate liability reporting and compliant refund handling.

- **Decision 5: Online-Only One-Time Vouchers & Configurable Offline Earning/Wallet Caps**
  - *Chosen Approach*: Queue offline **earning** events deterministically via client-generated UUID idempotency keys in the offline queue, while keeping **one-time voucher code validation** and **cross-branch redemption** strictly online-only; allow optional offline single-branch wallet redemption only up to a low owner-configured cap with automatic sync conflict flagging.
  - *Why*: Two simultaneously offline POS registers cannot atomically lock a shared one-time voucher code without risk of double-spending.
  - *Alternatives Considered*: Allowing unrestricted offline voucher redemption was rejected because it guarantees double-spend fraud across multi-register deployments.

---

### 4. Technical Architecture & Data Strategy *(Technical Reference)*

- **Architecture & Component Diagram**:

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                        SETTINGS -> FORMULES STUDIO                           │
│  ┌────────────────────────────┐  ┌────────────────────────────────────────┐  │
│  │ Dynamic Policy Configurator│  │ Creative Rule Builder & 16 Recipes     │  │
│  │ (Scope, Privacy, Offline,  │  │ (Triggers, Conditions, Rewards, Limits)│  │
│  │  Approval, Expiry, SCF/TVA)│  │  + Live Tester & 90-Day Replay Preview │  │
│  └─────────────┬──────────────┘  └───────────────────┬────────────────────┘  │
└────────────────┼─────────────────────────────────────┼───────────────────────┘
                 │ Persists via configService / RPC    │
                 ▼                                     ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                 UNIFIED DOMAIN EVENT STREAM & REWARDS ENGINE                 │
│                                                                              │
│  Producers (All 16 Categories + Website + Unified Invoicing + Manual Grant)  │
│  ┌───────────┐  ┌──────────────┐  ┌─────────────────┐  ┌──────────────────┐  │
│  │ Group A   │  │ Group B      │  │ Unified Docs &  │  │ Public Website & │  │
│  │ Store Ops │  │ Sync Hooks   │  │ Payments (TVA)  │  │ Card QR (/c/:tk) │  │
│  └─────┬─────┘  └──────┬───────┘  └────────┬────────┘  └────────┬─────────┘  │
│        └───────────────┴───────────────────┴────────────────────┘            │
│                                    │ (Settled events + UUID idempotency_key) │
│                                    ▼                                         │
│  ┌────────────────────────────────────────────────────────────────────────┐  │
│  │ Idempotent Dispatcher & Atomic Server RPCs (Supabase / Offline Queue)  │  │
│  │ • Resolve CrmParty (or Household Payer) & Check Policy / Locks         │  │
│  │ • Evaluate Versioned Rule ASTs, Caps, Budget Auto-Pause & Stacking     │  │
│  │ • Reserve -> Commit -> Reverse Redemptions (Row-Locked Wallet Update)  │  │
│  │ • Record Append-Only FIFO Ledger Lots (unit_value_centimes, branch)    │  │
│  └───────┬──────────────────────────┬─────────────────────────┬───────────┘  │
└──────────┼──────────────────────────┼─────────────────────────┼──────────────┘
           │                          │                         │
           ▼                          ▼                         ▼
┌──────────────────────┐  ┌───────────────────────┐  ┌─────────────────────────┐
│ SLIDE-IN CRM DRAWER  │  │ CHECKOUT SURFACES     │  │ GOVERNANCE & LEDGER     │
│ (All 16 Verticals)   │  │ • POS & Kitchen       │  │ • Platform Approvals    │
│ • Prepaid Avoir      │  │ • Salon Checkout/Chair│  │   (Maker-Checker PIN)   │
│ • Reward Credit/Pts  │  │ • Gym Renewal         │  │ • Immutable Audit Logs  │
│ • Stamps & Tiers     │  │ • Unified Payment     │  │ • Dynamic SCF Postings  │
│ • Vouchers & Expiry  │  │ • Website Checkout    │  │ • WMS Gift Stock Hook   │
│ • Atomic Merge       │  │ • QR Pass (/c/:token) │  │ • Expiry Notice Queue   │
└──────────────────────┘  └───────────────────────┘  └─────────────────────────┘
```

- **Data Model & State**:
  - **Policy & Program Configuration**: `business_configs` (repaired to persist full preset/module/terminology/rewards configuration) + `reward_policies` (1 row per business or branch override storing scope, cross-branch settlement rule, QR privacy mode, family phone rule, merge threshold, offline cap mode, default conversion rate, approval threshold, expiry grace days, notification channels, SCF/TVA accounts, fiduciary exclusions, and Medical/Legal compliance attestation).
  - **Programs & Versioned Rules**: `reward_programs` (audience, category scope, active window, budget cap in centimes, spent centimes, kill switch) and `reward_rules` (versioned rule definitions storing `trigger_type`, typed `rule_spec` JSONB AST for conditions/rewards/limits, and optional link to `category_formules`).
  - **Events, Wallets & Append-Only FIFO Ledger**:
    - `reward_events`: Idempotent event log keyed uniquely by `(account_id, business_id, idempotency_key)` with `source_vertical`, `party_id`, `branch_id`, `amount_centimes`, `items` snapshot, `staff_id`, and `processed_at`.
    - `reward_wallets`: Row-locked balance aggregate per `(scope_key, party_id)` holding separate integer fields for `prepaid_avoir_centimes`, `reward_credit_centimes`, `points_balance`, `stamps_by_program`, `reserved_credit_centimes`, `reserved_points`, and `current_tier_id`.
    - `reward_ledger_entries`: Immutable append-only journal (update/delete/truncate revoked) recording `entry_type` (`earn`, `redeem`, `reserve`, `release`, `reverse`, `expire`, `manual_grant`, `merge_transfer`, `migration_opening`), `units`, `remaining_units` (for FIFO expiration & liability), `unit_value_centimes`, `issuing_branch_id`, `redeeming_branch_id`, `rule_id`, `rule_version`, `event_id`, `approval_request_id`, `expires_at`, and `notification_sent_at`.
  - **Vouchers, Redemptions, Tiers & Referrals**:
    - `reward_vouchers`: Uniquely hashed codes (with prefix distinct from SaaS license vouchers) supporting single-use or limited-use rewards, expiry, and branch constraints.
    - `reward_redemptions`: Lifecycle state machine (`reserved` → `committed` | `released` | `reversed`) linked directly to source POS sales, appointments, renewals, unified invoices, or website orders.
    - `reward_tiers` & `reward_referrals`: Evaluates rolling spend/visit/parcel tiers and tracks `referrer_party_id` attribution triggered strictly upon referee's first settled payment and automatically reversed on refund.
  - **CRM & Operational Party Parity**: Add `crm_party_id` foreign keys onto Logistics shipments, Manufacturing orders, Legal matters/deeds, Contractor projects/décomptes, and Agriculture sales/tickets, and migrate existing `crm_wallets` and `salon_loyalty_ledger` balances into opening `reward_ledger_entries` lots.

- **Interactive Component & State Mapping**:
  - **Track 0 Remediation Handlers**:
    - Repair `business_configs` hydration and serialization so saving presets, modules, and rewards policies persists reliably across sessions and reloads.
    - Repair POS checkout math so ticket-level and reward discounts adjust taxable net and TVA/Timbre accurately according to the business's configured tax mode, and switch POS customer lookup to resolve `CrmParty` by phone or QR/NFC scan while deprecating the unledgered `+100` quick button.
    - Unify Salon checkout and express chair kiosk onto `CrmParty` selection and unified ledger events, tie Gym quick-renewals to settled `UnifiedPayment` / sale creation, and persist Website catalog/submissions and Card tokens directly in Supabase.
    - Replace raw wallet increment/decrement handlers in the CRM drawer with atomic server RPC calls that reject overdrafts, enforce maker-checker approvals (`reward_manual_grant` scope on `platform_approval_rules`), record `immutable_audit_logs`, and execute atomic balance/credential/card reconciliation during `mergeCrmParties`.
  - **Settings → Formules Studio Handlers**:
    - Interactive Policy Form validates all fields in centimes/percentages/day counts, saves atomically via `upsert_business_config` / `reward_policies`, and immediately enforces visibility rules (e.g., locking Medical/Legal drawers until attested).
    - Creative Rule Builder translates UI blocks dynamically into the typed `rule_spec` AST and renders live `en`/`fr`/`ar` sentence previews; **Test Scenario** executes local/server dry-run evaluation without mutating wallets; **90-Day Replay** calls a bounded read RPC (`rpc_reward_replay_90d`) summarizing impacted customers, points/credit awarded, and estimated liability before activation.
  - **Checkout & Automated Event Hooks**:
    - All 16 verticals emit normalized domain events exclusively on **settled** business transitions (never on drafts, quotes, held security deposits, Chifa third-party claims, CARPA trust funds, or COD merchant principal).
    - Redemptions execute `rpc_reward_reserve` when applied to an open cart/checkout (locking balance), `rpc_reward_commit` atomically alongside payment settlement (optionally triggering `wms_atomic_consume_stock` for physical gifts or membership extension RPCs), and `rpc_reward_reverse` or `rpc_reward_release` on void, cancellation, or refund.

- **Security & Data Integrity Safeguards**:
  - **Tenant, Business & Branch Isolation**: Tighten existing CRM, wallet, credential, relationship, and card RLS policies—and enforce on all new reward tables—strict `account_id`, `has_business_access`, and `has_branch_access` predicates alongside server-side `SECURITY DEFINER` RPCs for all wallet mutations.
  - **Abuse Prevention & Audit Trail**: Manual grants above owner thresholds require staff PIN plus dual-control approval; overdrafts are rejected atomically in SQL; every grant, spend, reversal, expiry, and profile merge writes an uneditable record to `immutable_audit_logs`; and public `/c/:token` cards derive signatures from an explicit server secret (no ephemeral runtime fallback) while stripping unverified PII.
  - **Offline Synchronization Integrity**: Offline earnings queue with client-generated UUID idempotency keys and replay safely on reconnect; one-time voucher codes and cross-branch balances require online verification to guarantee zero double-spending across devices.

---

### 5. Phased Execution Sequence (End-to-End Delivery)

1. **Stage A — Live DB Preflight & Foundational Fixes (Track 0)**:
   Verify live Supabase schema parity (`owner-sql/`), fix `business_configs` persistence, harden CRM/Card RLS, fix POS TVA-after-discount and customer lookup, unify Salon/Gym/Website/Group B `crm_party_id` links, and upgrade CRM merge & wallet audit/approval controls.
2. **Stage B — Unified Rewards Schema, RPCs & Legacy Migration**:
   Deploy reward tables, `reward_manual_grant` approval scope, atomic reserve/commit/reverse/process-event/replay RPCs, dynamic SCF posting hooks, schema registry updates, and non-destructive opening-balance migration from existing Salon and CRM wallets.
3. **Stage C — Settings → Formules Studio & Slide-In CRM Drawer**:
   Ship the dynamic Policy Configurator, Plain-Sentence Rule Builder + 16 Category Recipes, Dry-Run & 90-Day Replay Preview, Liability/ROI Analytics, and the redesigned Wallet & Rewards panel in the universal Slide-In CRM Drawer.
4. **Stage D — All 16 Vertical Event Producers, Checkouts, Website & QR Pass**:
   Connect all 16 vertical event producers, reserve-commit-reverse checkout widgets (POS, Salon, Gym, Unified Invoicing, Website), expiry notification dispatcher, and `/c/:token` public card view, followed by end-to-end automated unit, concurrency, and RLS verification.
