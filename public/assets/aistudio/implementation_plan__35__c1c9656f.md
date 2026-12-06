# Atrium Multi-Business & Multi-Branch Workspace Roadmap

A comprehensive, production-hardened plan to replace the standalone BI Reports view with an all-in-one, 12-tab **Workspace** screen for owners and scoped managers, paired with complete in-app Business and Branch CRUD directly from the Sidebar switcher—built strictly on Atrium's native components, design tokens, 16 category contexts, and EN/AR/FR localization without hardcoded plan or business rules.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> This revised roadmap incorporates your confirmed product decisions alongside deep hardening for **multi-tenant data isolation**, **unified server/client RBAC**, **core transaction consistency**, **performance & offline optimization**, **16-category context fidelity**, **native Atrium UI reuse with zero hardcoded values**, and **full English / Arabic / French (LTR & RTL) support**.

- **Dynamic Plan Capabilities (Zero Hardcoding)**: All quotas (`businesses`, `branches`, `devices`, `staff`), adaptive Workspace visibility, and cross-branch capabilities resolve dynamically from live subscription plan records and server entitlement checks—never from hardcoded plan names, tier ranks, or fixed branch thresholds.
- **Safe Delete & Soft-Archive Policy**: Deleting a business or branch runs a live dependency inspection across all operational and vertical tables, presenting a warning confirmation modal. Entities with history are **soft-archived** (preserving audit/fiscal integrity and allowing restore); **hard-delete** is permitted only when completely empty and allowed by structural guards.
- **Unified 12-Tab Workspace (Replacing BI Reports)**: Consolidates **Overview, Branches, Customers, Sales, Finance, Stock, Staff, Tasks, Marketing, Goals, Alerts, Reports, Control** into a single Workspace route, eliminating duplicate KPI definitions.
- **Per-Business Customer Isolation**: Customers remain strictly isolated per `business_id` across different business categories; multi-branch businesses consolidate customer profiles across branches *within* that same business using branch indicators.

---

## 1. Overview & Core Concept

- **What It Does**:
  1. **Zero-Exit Tenant Lifecycle in Sidebar Switcher**: Enhances the Sidebar logo/tenant popover so owners can create, edit, switch, archive, restore, or delete businesses and branches via Atrium in-app modals—never quitting to full-screen onboarding or hijacking the current workflow. Includes an immediate **Switch vs. Stay** choice after creation and impact-checked deletion warnings.
  2. **Unified 12-Tab Workspace Screen**: Replaces BI Reports with a single owner/regional-manager control screen whose **Adaptive Mode** (**Single**, **Branches**, **Portfolio**, **Group**), visible tabs, KPIs, and columns adapt dynamically to live tenant structure, category context, role permissions, and subscription plan flags.
- **Target Audience / Persona**: Multi-branch owners, multi-category entrepreneurs, compliance officers (where applicable), and regional managers assigned to explicit branch subsets. Single-branch or terminal-only staff remain focused inside their branch operational views.
- **Key Value**: Guarantees consistent KPIs and UUIDs between local state and database, prevents cross-tenant or cross-category leakage, keeps mobile/desktop Workspace interactions fast at multi-branch scale, and honors every category's native Algerian fiscal, calendar, and domain rules across EN, FR, and AR.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **In-App Business & Branch Creation & Editing (Sidebar Switcher & Control)**
   - **Entry**: Directly inside the Sidebar switcher popover (`LivePopoverPanel`), an owner sees businesses, nested branches, inline edit/archive triggers, and **Add business** / **Add branch** actions rendered with `LiveButton` and `AtriumButton` inside Atrium's existing `Modal` (`KineticModalShell`).
   - **Dynamic Capacity Guard**: Before submission—and enforced atomically on the server—the modal reads live entitlement results. If at capacity, it displays a localized (`en` / `fr` / `ar`) notice showing exact live usage vs. current plan allowance alongside a contextual upgrade action, with zero hardcoded tier names.
   - **Category-Aware Creation Fields**:
     - *New Branch*: Name, unique Branch Code (live-checked across both active and archived branches of that business), Address, Phone, Operational Status (`Active` or `Ramp-up`), optional Capacity Unit/Count derived from the category context, and optional **Clone Config & Catalog** from a sibling branch.
     - *New Business*: Business Name, Category picker across all 16 categories, starter Branch Name/Code, and automatic initialization of category-specific defaults (currency, TVA %, Timbre Fiscal rule, workweek mode, starter formules, and numbering series).
   - **Post-Create Switch-or-Stay Choice**: Once the server confirms creation and returns canonical UUIDs, the modal offers two clear actions: **"Switch to [Entity]"** (activates context, rebinds realtime listeners, triggers incremental delta sync) or **"Stay here"** (updates switcher list silently while keeping active work untouched).

2. **Safe Archive & Empty-Only Hard-Delete Flow**
   - **Structural Guards**: Blocks archiving/deleting the last remaining active business on an account or the sole remaining branch of an active business; requires reassigning another branch as Main Branch before archiving/deleting a current Main Branch.
   - **Impact Warning Modal**: Fetches live counts across unified documents, payments, stock lots, active staff, pending approvals, open tasks, and category-specific operational records.
     - *Non-Empty Entity*: Explains historical records found (broken down cleanly by category/module), restricts the primary destructive action to **Soft-Archive**, and supports one-click **Restore** from Workspace Control / Branches (checking live plan quota dynamically before restoring).
     - *Zero-Record Empty Entity*: Allows choosing between **Soft-Archive** or **Permanent Delete** (guarded by typing the entity's exact name).
   - **Seamless Active-Context Fallback**: Archiving or deleting the *currently active* branch or business cleanly transitions the user to the business's Main Branch (or another active business's Main Branch), clears scoped in-memory caches, and notifies via `ToastStack`.

3. **All-in-One 12-Tab Workspace Screen (Replaces BI Reports)**
   - **Header & Scope Controls**: Uses `BeadTabs` and `TabTransitionPanel` with a compact toolbar holding:
     - Multi-scope selector (`All Authorized Scope` -> `Business(es)` -> `Branch(es)`),
     - Period & Comparison selector (`Today`, `7d`, `30d`, `90d`, `YTD`, `Custom` vs. prior period / prior year),
     - Accounting Basis (`Cash` / `Accrual`), FX display currency selector, Last-Synced indicator per branch, and Adaptive Mode indicator.
   - **Adaptive Tab & Column Engine**:
     - Four-way visibility gate (`Mode × Category Context × Role Permissions × Live Plan Flags`) hides irrelevant tabs (e.g., **Branches** hidden in Portfolio mode; **Stock** hidden when scoped solely to non-stock service categories unless enabled in that business's module config).
     - Mixed-category scopes show only normalized shared KPIs (margin %, growth %, cash/collection rate, target attainment) and shared columns; category-specific fields open inside a contextual detail drawer.
     - **One-Click Category Jump**: Every operational row deep-links into the exact source screen of that branch using Atrium's category screen & task-link resolution rules—respecting role permissions and target branch context.

### Visual Identity, Native Components & EN/AR/FR Fidelity

- **100% Native Atrium Design System**: Built exclusively with existing Atrium UI primitives (`Modal`, `AtriumButton`, `LabelInput`, `LabelSelect`, `LabelTextarea`, `FilterSelect`, `LivePopoverPanel`, `LiveSegmentedControl`, `LiveSwitch`, `LiveBadge`, `BeadTabs`, `TabTransitionPanel`, `ToastStack`, `SkeletonModalForm`, and existing chart primitives) and CSS tokens (`--app`, `--panel`, `--card`, `--tile`, `--ink`, `--muted`, `--pri`, `--ok-fg`, `--ok-bg`, `--line`, `data-sq="panel"` / `"card"`).
- **Clean Dashboard Craft**: Single-elevation cards separated by whitespace and subtle `1px` `--line` dividers; no nested card stacks, no thick left accent stripes, no static metadata pill clutter (inline middot separators `·` for dates/branch codes), and strict `tabular-nums` alignment on all numeric/financial columns.
- **Complete Trilingual (`en`, `fr`, `ar`) & Bidirectional RTL Compliance**:
  - Every label, validation message, impact warning, adaptive mode explanation, KPI formula description, and category term resolves through Atrium's central `i18n` dictionary and `en-US` / `fr-DZ` / `ar-DZ` formatters.
  - Strictly uses logical CSS spacing/alignment (`ps-*`, `pe-*`, `ms-*`, `me-*`, `text-start`, `rtl:text-right`, `rtl:rotate-180` on directional icons) so `dir="rtl"` Arabic layouts mirror Sidebar popovers, `BeadTabs` scroll/indicator physics, table numeric columns, and drawers cleanly.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Evolve BI Reports Directly Into Workspace**
  - *Chosen Approach*: Replace the BI Reports screen and navigation slot with the new **Workspace** screen while retaining existing KPI definitions, aging buckets, and print/export workflows inside its Overview, Finance, and Reports tabs.
  - *Why*: Eliminates duplicate executive views and guarantees every total ties back to one canonical KPI registry.

- **Decision 2 — Authoritative Server Rollups + Segmented Offline Snapshot Caches**
  - *Chosen Approach*: Execute Workspace KPIs, cross-branch lists, filtering, sorting, and pagination via server-side Postgres RPCs/API routes fed by canonical unified tables and daily snapshot tables, backed by lightweight per-branch offline snapshots.
  - *Why*: Existing client state hydrates only one branch at a time and half of Atrium's 16 categories store data in isolated vertical-local hooks. Computing Workspace client-side causes unvisited branches and vertical-local businesses to under-report and bloats `localStorage`.

- **Decision 3 — Strict Business-Level Customer Isolation**
  - *Chosen Approach*: Keep `crm_parties` and Workspace Customer rows strictly partitioned by `business_id`; allow duplicate detection, profile consolidation, and branch chips only across branches of the *same* business.
  - *Why*: Matches existing database merge guards and protects strict client confidentiality in medical clinics, legal cabinets, and regulated verticals.

- **Decision 4 — Category-True Context Adaptation Without Hardcoded Rules**
  - *Chosen Approach*: Workspace queries and UI adapters pull each business's live configuration (currency, TVA/timbre defaults, `enabledModules`/`disabledModules`, `terminologyOverrides`, `workweekMode`, capacity units, and task-link route targets) dynamically from its persisted config and category context registry.
  - *Why*: Ensures a clinic (`CNOM/Chifa`, 0% TVA), a freelance studio (`EUR` default, `sun_thu` workweek), a construction firm (`retentions`, `CACOBATPH`), and a retail POS (`carnet`, `seven_days`) each show domain-accurate numbers and jump to the exact right screen.

---

## 4. Technical Architecture & Data Strategy

### System Architecture & Data Isolation Diagram

```
┌───────────────────────────────────────────────────────────────────────────┐
│                      CLIENT LAYER (EN / FR / AR + RTL)                    │
│                                                                           │
│  ┌─────────────────────────┐          ┌────────────────────────────────┐  │
│  │ Sidebar Switcher Popover│          │ Unified Workspace Screen       │  │
│  │ (`LivePopoverPanel`)    │          │ (`BeadTabs` + 12 Domain Tabs)  │  │
│  │ • Biz & Branch Tree     │          │ • Dynamic Scope / Mode / Basis │  │
│  │ • In-App Modals (`Modal`)          │ • Server-Paged Virtual Grids   │  │
│  │   - Dynamic Quota Check │          │ • FX Normalized KPI Strips     │  │
│  │   - Switch vs Stay Flow │          │ • One-Click Branch Drill-Down  │  │
│  │   - Impact Warn Modal   │          └───────────────┬────────────────┘  │
│  └────────────┬────────────┘                          │                   │
│               ▼                                       ▼                   │
│  ┌─────────────────────────────────────────────────────────────────────┐  │
│  │ Store, Delta Sync & Segmented Cache Coordinator                     │  │
│  │ • Real UUID Parity (Offline Deterministic UUID + Topological Queue) │  │
│  │ • Concurrency-Capped Delta Sync on Branch/Business Switch           │  │
│  │ • Segmented IndexedDB/Cache per Scope (No Monolithic Storage Bloat) │  │
│  │ • Active Context Auto-Fallback on Archive / Delete                  │  │
│  └────────────┬────────────────────────────────────────────────────────┘  │
└───────────────┼───────────────────────────────────────────────────────────┘
                │ Authenticated Bearer + Parameterized RPCs
                ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                 SERVER & POSTGRES SECURITY BOUNDARY                       │
│                                                                           │
│  ┌─────────────────────────────────────────────────────────────────────┐  │
│  │ RBAC & Tenant Isolation Enforcement (Query-Time Trimming)           │  │
│  │ • Account Ownership + Full Executive Role Parity + Branch-Subset    │  │
│  │   Regional Manager Assignments                                      │  │
│  │ • Strict `business_id` Isolation for CRM & Regulated Clinical/Legal │  │
│  │ • Fail-Closed Lockout of Terminal/PIN Staff from Group Workspace    │  │
│  └────────────┬───────────────────────────────────────┬────────────────┘  │
│               ▼                                       ▼                   │
│  ┌──────────────────────────────┐    ┌─────────────────────────────────┐  │
│  │ Atomic Tenant Lifecycle RPCs │    │ Unified KPI & Snapshot Engine   │  │
│  │ • Live Entitlement Gate      │    │ • Group A + Vertical Projections│  │
│  │ • Atomic Biz+Main+Config Tx  │    │ • Daily Branch KPI Snapshots    │  │
│  │ • Unique Code Check (All)    │    │ • FX Centime Conversion Engine  │  │
│  │ • Pre-Flight Impact Counter  │    │ • Per-Category Workweek Alignment│ │
│  │ • Soft-Archive / Restore     │    │ • Inter-Branch Stock Transfers  │  │
│  │ • Empty-Only Hard Delete     │    │ • Goals, Alerts, NPS & Control  │  │
│  └──────────────────────────────┘    └─────────────────────────────────┘  │
└───────────────────────────────────────────────────────────────────────────┘
```

### Data Isolation, Security & RBAC Hardening

- **Unified Database & App RBAC Alignment**:
  - Synchronize Postgres branch-access functions with the full set of executive director role values from the Role Catalog, closing the current gap where database checks only recognize a small subset of executive strings.
  - Introduce **Regional Manager** branch-subset assignments (`account_id`, `staff_id`, explicit allowed `business_id` / `branch_id` pairs) enforced in both Postgres Row-Level Security / RPCs and client route guards.
  - Block shared-PIN terminal sessions and non-executive staff from accessing Workspace routes, cross-branch queries, and tenant lifecycle mutations.
- **Query-Time Permission Trimming & Zero Leakage**:
  - Workspace server endpoints and RPCs filter every row, KPI total, count badge, and CSV/PDF export inside SQL using the caller's verified allowed `(business_id, branch_id)` set and resource permissions (e.g., sealing `medical_records` and `legal_records` unless explicitly authorized, with `sensitive_read_events` logging preserved).
  - Unauthorized or unowned branches are completely omitted from aggregates without revealing hidden counts.
- **Strict Tenant & Cache Isolation**:
  - Switching, archiving, or deleting a business/branch immediately clears any unaligned transient views and ensures Group B vertical local caches remain strictly keyed by `(businessId, branchId)` so data never bleeds between branches or categories.

### Core Operations & Data Consistency Guarantees

- **Atomic Creation & Zero ID Drift**:
  - Business creation executes in one atomic database transaction: inserts Business, creates Main Branch with collision-safe code, initializes Business Category Config (defaults from category context), seeds numbering series & starter formules, and returns confirmed UUIDs directly to the client store.
  - Branch creation checks code uniqueness across *both* active and soft-archived branches of the business and enforces live server plan limits (`check_account_license_entitlement`) inside the transaction.
- **Offline Queue Parity**:
  - When offline, newly created businesses/branches generate deterministic RFC-4122 UUIDs queued in strict dependency priority (`businesses` -> `branches` -> `business_configs` -> operational writes) with optimistic `version` checks, multi-tab leader coordination, and conflict resolution—preventing orphan child records when connectivity returns.
- **Consistent Delete/Archive State Machine**:
  - Pre-flight RPC inspects all unified, inventory, workforce, task, approval, and vertical tables for dependencies.
  - Soft-archiving sets `is_active = false`, records `archived_at` / `archived_by`, preserves ledger/document history for historical KPI reports, excludes the branch from operational pickers, and cleanly switches the active workspace if needed.
  - Hard-deleting is blocked if *any* linked records exist or if structural invariants (sole active business / sole branch / un-reassigned Main Branch) fail.
- **Canonical KPI & Multi-Currency / Workweek Parity**:
  - Reconcile single-branch vertical dashboards and Workspace KPI strips around shared centime formulas, normalize foreign currencies (`EUR`, `USD`) via recorded FX rates before any portfolio sum, and mirror vertical-local financial transactions consistently into unified ledgers so every category reads accurately.
  - Respect each business's native `workweekMode` (`seven_days`, `sat_thu`, `sun_thu`) in `Africa/Algiers` for routine compliance, staff utilization, and comparable-period rollups.

### Performance Optimization Strategy

- **Incremental Switch Hydration**: Upgrade `switchFacilityAction` to execute a non-blocking, concurrency-capped (`max 4` concurrent channels for database connection pooling) delta sync using incremental timestamp cursors instead of leaving newly switched branches stale or blocking navigation.
- **Precomputed Daily Snapshots & Server Paging**: Compute and store daily per-branch KPI snapshots for fast Overview, Branches, and Goals rendering, while all large tables (`Customers`, `Sales`, `Finance`, `Stock`, `Tasks`) use server-side cursor/keyset pagination, filtering, and sorting.
- **Slim Client Persistence & UI Responsiveness**:
  - Offload heavy Workspace snapshot caches and vertical datasets out of the monolithic synchronous `localStorage` payload into scoped async/segmented caches to keep main-thread state writes fast on mobile and low-memory devices.
  - Lazy-load each Workspace tab panel on demand via `TabTransitionPanel`, defer secondary chart hydration (`useDeferredTabHydration`), virtualize long grids, and debounce filter inputs with cancellation for aborted requests.

### Category Context Adherence Across All 16 Verticals

- Every tab adapts dynamically to the active business's `BusinessCategoryConfig` and `categoryContextRegistry`:
  - **Module Gating**: `enabledModules` / `disabledModules` per business control tab and sub-section visibility alongside the 16-category applicability rules.
  - **Capacity & Unit Economics**: The Branches comparison tab derives capacity denominators dynamically from each category's unit config (e.g., studio slots/members for gyms, chairs/stations for salons, bays for auto garages, rooms/units for rentals, depots/vehicles for logistics/trading, classrooms/cohorts for education, workstations/lines for manufacturing).
  - **Deep-Link Navigation**: Row drill-downs consult the canonical task/screen link matrix (`TASK_LINK_REGISTRY` / route permission checks) so clicking a clinical appointment, repair work order, parcel waybill, legal dossier, or BTP décompte lands on that vertical's exact operational view in the target branch.

### Interactive Component & Tab Architecture

- **Sidebar Switcher & Modals**: Uses `LivePopoverPanel`, `Modal`, `LabelInput`, `LabelSelect`, `LiveSwitch`, `AtriumButton`, and `ToastStack` for Create / Edit / Clone / Switch-or-Stay / Archive-Warning / Restore flows.
- **12 Workspace Tabs**:
  1. **Overview**: Normalized scorecard KPIs, critical numbers, priority tasks due today, open alerts, and weekly review starter.
  2. **Branches** *(Modes B, G)*: Leaderboard with capacity metrics, margin, target gap, ramp-up indicator, audit score, edit/archive actions, and one-click branch entry.
  3. **Customers** *(Isolated per business)*: Business selector + per-person multi-branch rollup with branch chips, sub-tabs (`Customers`, `Leads`, `Segments`, `Feedback`), intra-business merge, consent-checked messaging/export, and privacy seals for medical/legal.
  4. **Sales**: Server-paged unified invoices/quotes/POS/vertical sales with Business/Branch columns, FX-aware net sales, ticket size, channel mix, and branch drill-down.
  5. **Finance**: Consolidated cash position, receivables aging buckets, payables, cash session closures, expenses, payment reminders, and maker-checker approvals.
  6. **Stock** *(Where stock module applies)*: Multi-branch valuation (CMUP), stock-outs, FEFO expiry alerts, cycle counts, reorder rules, and **inter-branch stock transfers** (`from_branch -> to_branch`) with dual-branch approval/receipt.
  7. **Staff**: Unified roster + multi-branch assignments, headcount, labor cost %, absence/leave coverage, expiring certificates (CNOM, CACOBATPH, etc.), and cross-branch transfer/assignment.
  8. **Tasks**: Multi-branch view over the existing workweek-aware Tasks & Routines engine with bulk assignment, SLA escalation, and safe automation summaries.
  9. **Marketing**: Acquisition by source, offers/campaigns, connected website showcase/submission status, and customer NPS/CSAT survey results.
  10. **Goals**: Per-business and per-branch KPI targets, quarterly/monthly OKRs, budget variance tracking, and weekly check-ins.
  11. **Alerts**: Configurable anomaly & threshold rules (cash variance, margin drop, expiry, overdue routine) with assign/snooze/resolve workflows linked to Tasks.
  12. **Reports & Control**:
      - *Reports*: Saved views, scheduled exports, accountant packs, and point-in-time daily/report snapshots.
      - *Control*: Pending approval requests, Regional Manager & role permissions matrix, audit log, SOP library rollout, branch template cloning, and branch visit log.

### Phased Execution Roadmap

- **Phase 1 — Foundation: Tenant Lifecycle, Isolation, RBAC & Sync Hardening**:
  Atomic business/branch creation/edit/archive/restore/delete RPCs, dynamic live plan entitlement checks, Sidebar in-app modals with Switch-or-Stay and impact warning modals, UUID/offline queue parity, delta sync on branch switch, Regional Manager + executive RBAC SQL parity, and segmented cache optimization (100% EN/AR/FR + RTL).
- **Phase 2 — Core Workspace Shell & Financial/Operational Rollups (Replacing BI Reports)**:
  Retire standalone BI Reports into the `Workspace` screen with Adaptive Mode engine (`S/B/M/G`), precomputed daily KPI snapshot ledger, FX/workweek normalization, Group B vertical mirroring, and launch **Overview**, **Branches**, **Sales**, **Finance**, and **Reports** tabs with server-side paging and query-time permission trimming.
- **Phase 3 — Cross-Branch Operations & Governance Tabs**:
  Ship **Customers** (strict per-business isolation + intra-business branch rollup), **Stock** (inter-branch transfer ledger), **Staff** (branch assignments & expiring licenses), **Tasks** (multi-branch routines/automations), and **Control** (approvals, SOP rollout, branch cloning, visit logs).
- **Phase 4 — Strategy, Exception Alerts & Growth Tabs + Scale Tuning**:
  Deliver **Goals** (per-branch targets & OKRs), **Alerts** (anomaly engine + task escalation), and **Marketing** (campaigns, NPS, website leads rollup), plus mobile offline snapshot prefetching and virtualized table performance tuning.
