# TopBar Contextual & Cross-Language Enterprise Search System — Revised Implementation Plan

This revised plan defines a **production-ready, enterprise-scale** contextual search system built for high-volume organizations (thousands of records across multiple branches, categories, and roles). It delivers an inline TopBar dropdown styled after the Profile menu and a synchronized `Command+K` palette with **zero idle compute overhead, zero memory or listener leaks, sub-frame response latency, strict RBAC/category isolation, and complete edge-case resilience**.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> Confirmed product decisions and architectural commitments:
> - **Dual Surface Mode**: Typing or focusing in the TopBar search box opens an **inline TopBar dropdown** anchored beneath the field, while **`Command+K`** (and `/`) opens the centered palette modal—both driven by a single shared, zero-overhead search engine.
> - **Color-Coded Grouped Results**: Results are grouped into **Quick Actions**, **Screens**, and **Category Data**, each with distinct color accents, section counts, and visual hierarchy.
> - **Contextual Trailing Action Icon**: Every row includes a small trailing button triggering a role-safe quick action (inspect, edit, add to register/sell, print preview, or complete/follow-up task) via `e.stopPropagation()` while clicking the main row navigates and focuses the target entity.
> - **Full Multilingual & Domain Intelligence**: Bidirectional **AR / FR / EN** script normalization, Arabic/Latin numeral folding, phonetic/Arabizi matching, all 16 vertical domain dictionaries, and bounded typo tolerance.
> - **Big-Company Performance & Zero-Leak Guarantee**: Zero background subscriptions or re-renders on the TopBar while search is closed, inverted prefix/hash indexing for 10,000+ record catalogs, automatic eviction on tenant switch or session lock, and full handling of IME, single-char queries, duplicate records, and mobile/RTL viewports.

---

## 1. Overview & Enterprise Readiness Goals

A large multi-branch organization can accumulate thousands of products, clients, invoices, vehicles, properties, shipments, or medical records while team members switch languages (`AR` / `FR` / `EN`), switch branches, or operate in restricted roles. Adding a naive search bar directly inside the persistent TopBar header risks re-rendering the header on every store tick, exhausting memory across tenant switches, or freezing the UI thread during keystrokes.

This design enforces five production invariants:

1. **Zero Idle Compute & Zero TopBar Re-Render Tax**: While the search input is closed and `Command+K` is shut, the search subsystem holds **no active React state subscriptions** to large business collections, builds no indexes, and schedules no timers or observers.
2. **Sub-16ms Keystroke Budget at Scale (10,000+ Records)**: Uses O(1) exact identifier hash maps + an inverted prefix-token index so scoring evaluates only a narrow candidate slice (typically `<150` items) instead of scanning every record with edit-distance loops.
3. **Zero Memory, Timer, or PII Leaks**: Only the active `(businessId, branchId, category, role)` index is retained in memory; switching businesses immediately releases the prior index, and locking the session or signing out wipes cached PII and recent-search buffers cleanly.
4. **Strict Category, Branch & RBAC Isolation**: Never leaks screens, quick actions, or records across business categories, other branches, soft-deleted rows, or unauthorized roles—and strips internal storage metadata prefixes and sensitive credentials before indexing.
5. **Deterministic Edge-Case Handling**: Safe against IME composition (`Enter` during Arabic input), rapid typing races, regex-free highlight calculation, short/stop-word queries (`"ال"` / `"de"`), same-screen re-focusing, offline operation, and RTL/mobile viewport constraints.

---

## 2. User Experience & Visual Design

### Visual Continuity with the Profile Dropdown
The inline TopBar search dropdown shares the Profile menu's elevated popover design language:
- **Anchored Portal Surface**: Portalled cleanly (`position: fixed`) above all scrolled containers using popover elevation tokens (`--atr-pop`, `--sq-stroke-pop`, squircle outer radius) with single-elevation flat rows and `1px` hairline dividers—never nested card stacks.
- **Native RTL + Responsive Geometry**: Fixes TopBar search box positioning in `dir="rtl"` so the lens anchors at inline-start, the clear control sits at inline-end, and the dropdown width adapts cleanly (`min(460px, calc(100vw - 24px))`), flipping upward automatically when viewport space below is constrained.
- **Tabular Figures**: All prices, stock counts, phone numbers, codes, match counters, and shortcut keys render with `tabular-nums` to eliminate horizontal jitter as numbers update.

### Distinct Color-Coded Sections
Each matching band uses a dedicated semantic accent across icon wells, section header labels, and subtle vertical edge markers in both Light and Dark themes:

| Group | Accent Color System | Inline Dropdown Budget | Role & Content |
| :--- | :--- | :--- | :--- |
| **Quick Actions** | Warm Terracotta (`--brand-fill` / `#C9461F` light, `#FF8F63` dark) | Up to 4 items | Context-aware commands for the active vertical (New Sale, New Client/Patient/Vehicle, Quick Task, Switch Branch, Theme/Language toggle)—hidden for unauthorized/read-only roles. |
| **Screens** | Slate Blue (`#2563EB` light, `#60A5FA` dark) | Up to 5 items | Every authorized screen & role-scoped workspace in the active category (e.g., Mandates, Queue, Agenda, Caisse, Stock, Waybills, Parcels, Fleet, BOQ, Labs, Reports). |
| **Category Data** | Emerald (`#059669`) primary records / Amber (`#D97706`) financial docs | Up to 8 items | Live branch-scoped operational entities for the active vertical (clients/patients/students, SKUs/parts/properties, invoices/orders/cases/shipments, staff, tasks). |

When total matches exceed the inline budget, a subtle footer button (*"View all N matches in Command Palette"*) opens `Command+K` pre-populated with the active query.

### Result Row Anatomy & Small Trailing Quick-Action Icon
- **Primary Click**: Navigates to the item's authorized destination screen and immediately highlights/opens the target record drawer or modal.
- **Trailing Quick-Action Icon (`28px × 28px` squircle button)**:
  - Isolated click (`e.stopPropagation()`) so it triggers the contextual action directly without breaking menu dismissal or double-firing navigation.
  - **POS / Trading Catalog Product**: *Quick Add to Register / Sell* (adds directly to active POS ticket or jumps to register item, when role permits sales).
  - **Client / Member / Patient / Student / B2B Partner**: *Inspect 360° Profile* or *New Follow-Up Task* (prefilled with entity reference).
  - **Document / Invoice / Repair Order / Shipment / Lease**: *Open Detail & Print Preview* directly.
  - **Task**: *Toggle Complete* inline with undoable toast feedback (when writable).
  - **Screen**: *Quick Create* shortcut icon where supported (e.g., `+` on Clients/Members screen).
  - **RBAC Enforcement**: Read-only or auditor roles automatically fall back to non-mutating **Inspect** actions only.

---

## 3. Key Product Decisions & Trade-Offs

| Decision | Chosen Approach | Trade-Off & Rationale |
| :--- | :--- | :--- |
| **On-Demand Store Snapshot vs. Persistent TopBar Subscriptions** | Read store state imperatively and subscribe **only while the search dropdown or palette is open**. | Completely prevents TopBar re-renders during background ticks, POS checkouts, or sync cycles when the user is not searching. |
| **Inverted Prefix + Exact Hash Index vs. Full Linear Array Scans** | Pre-build O(1) identifier hash maps and 2–3-character prefix token buckets per active business/branch. | Eliminates O(N) edit-distance lag on 10,000+ row catalogs; slight initial build cost is amortized once per open session and time-sliced above 1,500 records. |
| **Single Active-Tenant Cache vs. Multi-Tenant Cache Retention** | Keep only 1 compiled index in memory at a time; discard immediately on business/branch/role switch or lock. | Caps peak RAM usage deterministically and prevents cross-tenant data remnants or PII leakage on shared terminals. |
| **Regex-Free Offset Highlighting vs. Dynamic `RegExp`** | Compute highlighted match spans via normalized character index maps instead of `new RegExp(query)`. | Completely eliminates ReDoS risk, escaping bugs on special characters (`+`, `(`, `/`), and accent/Alef mismatch during highlighting. |

---

## 4. Technical Architecture & Data Strategy

### High-Level Architecture Diagram

```
+----------------------------------------------------------------------------+
|                        IDLE STATE (Dropdown Closed)                        |
|   [TopBar Seek Control] ---> 0 Store Subscriptions | 0 Index Compute       |
+----------------------------------------------------------------------------+
                                      |
                      (Focus / Input / Cmd+K / "/")
                                      v
+----------------------------------------------------------------------------+
|                    ACTIVE SEARCH CONTROLLER (Lazy Mounted)                 |
|                                                                            |
|  1. Versioned Cache Gate:                                                  |
|     Key = (businessId, branchId, category, roleKey, lang, sliceRefsHash)   |
|     - Cache HIT  -> 0ms ready                                              |
|     - Cache MISS -> Time-sliced build (<4ms chunks if >1,500 records)      |
|                                                                            |
|  2. Compact Indexed Structures (Single Tenant Only):                       |
|     - Exact Map: barcode / SKU / phone / plate / invoice# / tracking#      |
|     - Prefix Buckets (2-char & 3-char normalized token prefixes)           |
|     - Concept & Synonym Expansion Bag (AR <-> FR <-> EN + Phonetics)       |
|                                                                            |
|  3. Query Pipeline (useDeferredValue + Monotonic Query Seq Guard):         |
|     Normalize -> Split Tokens -> Exact/Prefix Candidate Narrowing          |
|     -> Bounded Edit-Distance (<=2, only on narrowed pool & len >= 3)        |
|     -> RBAC Filter -> Group & Cap -> Offset Highlight -> Render Portal     |
+----------------------------------------------------------------------------+
       |                                                     |
 (Row Click)                                       (Trailing Action Icon)
       v                                                     v
[Screen + Focus Event Bus]                       [Context Action Dispatcher]
- Immediate + Post-Transition Dispatch           - Add to Register / New Task
- Works even if already on target screen         - Print / Inspect / Toggle Done
```

### Zero-Leak Lifecycle & Performance Engineering
To guarantee zero lag and zero leaks across long-running company sessions:
1. **Strict Zero-Compute Idle Footprint**:
   - The TopBar renders only the lightweight `<Seek>` shell when idle.
   - Store collection listeners, vertical `storage` listeners, and keyboard/pointer listeners for results mount **strictly inside the active Search Dropdown / Palette session** and tear down completely on close.
2. **Reference-Stamped Incremental Invalidation**:
   - Store arrays already use memoized reference-stable selectors; the index tracks exact array/cache version stamps (`members`, `products`, `commercialDocs`, vertical cache tick, `tasksTick`). Unrelated state mutations (toasts, timer ticks, UI toggles) produce **zero index rebuilds**.
3. **Time-Sliced Non-Blocking Index Build for Big Companies**:
   - Phase A (Frame 0, `<1ms`): Immediately index **Quick Actions**, **Screens**, and recent history so the dropdown renders instantaneously with zero perceived delay.
   - Phase B (Records): If total branch records `<= 1,500`, build synchronously in `<4ms`; if `> 1,500` (e.g., 20,000 wholesale SKUs or logistics parcels), process in `500`-record slices scheduled cleanly via `requestAnimationFrame` with an `AbortSignal`/generation check so typing or scrolling never drops frames.
4. **Zero-Stale-Closure Listener & Timer Discipline**:
   - All debounced busy indicators, focus retry timers (for post-navigation focus dispatch), and `AbortController` builds are tracked in refs and cleared on unmount, `Escape`, or `businessId` change.
   - `logoutAction` and `lockActiveSession` immediately clear the in-memory index singleton, wipe recent-search state for the locked session, and close active popovers.

### Multilingual, Phonetic & Domain Matching Pipeline
Every indexed item and query runs through a pure, allocation-light text pipeline:
1. **Unicode & Script Normalization**:
   - **Arabic**: Remove diacritics/tashkeel and tatweel; unify Alef (`أ/إ/آ/ٱ -> ا`), Taa Marbuta (`ة -> ه`), Alef Maksura (`ى -> ي`), Hamza seats (`ؤ -> و`, `ئ -> ي`); support optional definite prefix `"ال"` stem fallback (`"الفاتورة"` matches `"فاتورة"`).
   - **Latin**: NFKD decomposition stripping accents/diacritics (`é/è/ê/à/ç/î -> e/a/c/i`), lowercase folding, whitespace/hyphen stripping for compound references (`"BL-2026-041"` matches `"bl2026041"`).
   - **Unified Numerals & Phones**: Convert `٠-٩` to `0-9`, strip formatting spaces/dashes and `+213`/`0` prefix differences on phone lookups.
2. **Bidirectional AR / FR / EN Concept Thesaurus & Arabizi Phonetics**:
   - Cross-script equivalence clusters covering universal business concepts (`facture/invoice/فاتورة`, `devis/quote/عرض سعر`, `client/customer/عميل/زبون/موكل`, `stock/inventory/مخزون`, `caisse/register/صندوق`, `paiement/payment/دفع`, `equipe/staff/فريق`, `parametres/settings/اعدادات`, `tache/task/مهمة`).
   - Regional phonetic & Arabizi aliases (`fatora/fatoura`, `kardiya/kardi/carnet/كريدت`, `kash/kissa`, `stouk/depot`, `rdv/randivou`, `ordonans/wasfa`, `vidanj`, `kriya/kira`, `livrizon/coli`) plus Arabizi numerals (`3->ع`, `7->ح`, `9->ق`, `5->خ`, `2->أ`) inside phonetic vocabulary expansions.
3. **All 16 Vertical Domain Dictionaries**:
   - Injects domain-specific AR/FR/EN terms per active category (`pos_inventory` carnet/tables/KDS/optical/Z-report; `trading_commercial` BL/BC/BR/proforma/grossiste/tournées/encours; `medical_clinic` Chifa/CNAS/ordonnance/certificat/NGAP/attente; `auto_garage` OR/matricule/pont/OBD/vidange/flotte; `real_estate` mandat/bail/quittance/visite/état des lieux; `manufacturing_production` OF/BOM/lot/rebut/QC; `legal_accounting` dossier/audience/acte/foncier/G50/SCF/séquestre; `logistics_delivery` tracking/bordereau/stop-desk/COD/retour/wilaya; `construction_contractor` chantier/DGP/situation/DQE/retenue/béton; `agriculture_farming` parcelle/bascule/cheptel/ONIL/récolte/pointage; plus Education, Rental, Project/Agency, Freelance, Appointment/Salon, Membership/Club).
4. **Tiered Ranking & Bounded Fuzzy Tolerance**:
   - Exact identifier/code/phone/plate (`+120`) > Word prefix (`+90`) > Acronym/Token match (`+70`) > Substring (`+55`) > Cross-language/Synonym/Phonetic match (`+45`) > Bounded Damerau-Levenshtein (distance `<= 1` for 3–5 chars, `<= 2` for 6+ chars, `+25 * similarity`, skipped entirely for 1–2 char queries to avoid false-positive storms).
   - Intent weighting boosts **Quick Actions** when queries start with action verbs (`new`, `add`, `créer`, `nouveau`, `جديد`, `إضافة`, `print`, `طباعة`) and boosts **Category Data** on numeric/ID/name lookups.

### Comprehensive Edge-Case & Security Matrix

| Edge Case Category | Specific Scenario | Planned Handling |
| :--- | :--- | :--- |
| **Input & IME Safety** | Arabic/French IME composition (`Enter` confirms candidate vs. selects row) | Ignore `Enter`/`Arrow` triggers while `e.nativeEvent.isComposing` or `keyCode === 229`. |
| **Race Conditions** | Fast typing outpaces deferred render or async chunk indexing | Monotonic `querySeqRef` + `useDeferredValue` ensures stale scoring batches never overwrite newer input. |
| **Data Redaction & Hygiene** | Legacy packed JSON envelopes (`__atrium_agri__:`, `__atrium_legal__:`, etc.) or PIN/credential fields | Decode/strip internal prefixes via compat parsers before indexing; explicitly exclude staff PINs, passwords, and API keys from search text and subtitles. |
| **Soft-Deleted & Duplicate Records** | Deleted rows or clients appearing in both `crmParties` and vertical stores | Strictly skip `deletedAt`/`purgedAt`; deduplicate by canonical `(entityKind, id)` or normalized `(phone/code)` keeping highest-fidelity source. |
| **Same-Screen Navigation** | User clicks a member/product/order while already viewing that screen | Dispatch focus/inspect event immediately on click (in addition to delayed retry only when route actually changed). |
| **RBAC & Read-Only Roles** | Auditor, cashier-only, reception-only, or Law 18-07 settings-only role | Gate screens via `canAccessRoute`, omit restricted financial/admin records, and hide/downgrade mutating trailing action icons to safe **Inspect**. |
| **Portal & Outside-Click Coordination** | Clicking scrollbar, trailing icon, Notifications, or Profile Menu | Register portalled dropdown ref inside outside-click boundary; opening Search closes Notifications & Profile Menu (and vice versa). |
| **Empty, Offline & Locked States** | New tenant with 0 records, offline mode, or locked/unauthenticated state | Empty data bands stay cleanly hidden (no broken empty boxes); offline runs 100% locally; session lock & logout block search and purge cached memory. |

### Category Data Indexing Matrix (100% Vertical Coverage)
- **Active Business + Active Branch Filtering Only**: Reads strictly `businessId === currentBusinessId` and `branchId === currentBranchId` (preserving valid shared branchless records scoped to `businessId`), across:
  - Core/Shared Store Slices: `members`, `products`, `sales`, `parkedOrders`, `posFloorTables`, `posKitchenOrders`, `posCustomerCreditEntries`, `posOpticalPrescriptions`, `appointments`, `servicesCatalog`, `schedule`, `plans`, `leads`, `staff`, `categoryFormules`, `crmParties`, `tasks`.
  - Specialized Store Slices: `eduStudents/Cohorts/Courses`, `freelanceClients/Projects/Invoices/Proposals`, `rentableUnits/RentalBookings/RentalRenters`, `pmProjects/Milestones/PrintOrders/Talents/Missions`, `b2bClients/Warehouses/CommercialDocs/PurchaseDocs/UnifiedDocuments`.
  - Vertical Local Caches (branch-filtered, only read when active category matches): Medical (`patients`, `consultations`, `prescriptions`, `chifaClaims`), Auto Garage (`vehicles`, `repairOrders`), Real Estate (`properties`, `leases`), Manufacturing (`boms`, `workOrders`), Legal (`matters`, `notaryDeeds`, `feeInvoices`), Logistics (`shipments`, `manifests`), Contractor (`projects`, `dgps`, `incidents`), Agriculture (`parcels`, `weighbridgeTickets`).

### Verification Plan
Once approved and implemented:
1. **Engine & Scale Unit Tests**:
   - AR/FR/EN script, Alef/Taa-Marbuta/tashkeel, Eastern Arabic numeral, and Arabizi/phonetic equivalence assertions across all 16 categories.
   - Deduplication, soft-delete exclusion, legacy metadata prefix stripping, and PIN/secret redaction checks.
   - Strict category, branch, and RBAC permission isolation tests (including read-only and restricted sub-roles).
   - **Large-Scale Performance Benchmark**: Assert indexing + repeated multi-word/fuzzy queries across `10,000+` synthetic records stay within frame budget (`<16ms` per query, zero main-thread blocking, and full cache eviction on tenant switch/logout).
2. **UI & Integration Tests**:
   - TopBar dropdown opens on focus/type with color-coded sections, IME composition safety, keyboard `↑`/`↓`/`Enter`/`Escape` navigation, trailing quick-action `e.stopPropagation()` execution, dropdown exclusivity with Notifications/Profile Menu, `Command+K` parity, and RTL layout checks.
3. **Build & Static Checks**: Full `tsc --noEmit` lint verification and production Vite compilation build check.
