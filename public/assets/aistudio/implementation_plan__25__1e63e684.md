# Synchronized Tab Transitions, Layout-Matched Skeletons & Non-Blocking Performance

Connect every tab animation directly to a lightweight, layout-matched skeleton phase **and** eliminate all post-settle main-thread blocking. Tab springs run unobstructed at 60–120 fps over an instant structural skeleton, heavy tabs lazy-load and hydrate in non-blocking slices without triggering outer shell or squircle cascades, and content reveals smoothly with zero jank.

## User Review & Critical Decisions

> [!IMPORTANT]
> This revised plan preserves all confirmed Phase 1 choices and adds a full non-blocking performance pipeline covering both the animation flight window **and** the post-settle content commit and interactive lifecycle.

- **Confirmed Decision 1 — Control Coverage**: Synchronized tab skeleton loaders apply across all `BeadTabs`, all drawer `BinderTabs`, and all **view-switching segmented controls** (List / Grid / Calendar toggles, layout-changing status filters, POS sub-role views, studio preview switchers). Pure scalar form radio inputs remain instantaneous.
- **Confirmed Decision 2 — Every-Switch Animation Sync**: Every tab switch enters a lightweight skeleton phase on Frame 0 tied to the tab animation's settle window, ensuring uniform visual rhythm, unblocked 60–120 fps physics, and zero stale-content flashes.
- **Confirmed Decision 3 — Custom + Mapped Skeleton Fidelity**: Key core workspaces and slide-over binder drawers receive custom per-tab skeletons, while all 16 industry verticals map every tab to layout-accurate structural templates.
- **Added Performance Guarantee — Zero Blocking During & After Transition**: Heavy sub-tabs are isolated via code-splitting + hover prefetch, scoped store selectors, staged lower-pod hydration, CSS-mask skeleton geometry, and GPU-composited reveals so frame times stay smooth before, during, and after the skeleton clears.

---

## 1. Overview & Core Concept

- **What It Does**: Establishes a two-stage, non-blocking tab lifecycle across the entire application:
  1. **Flight Stage (Frame 0 → Physics Settle)**: Clicking or scrubbing a tab updates the visual indicator and launches spring physics immediately while swapping the panel to a sub-millisecond CSS-mask skeleton matching the destination tab's design.
  2. **Non-Blocking Reveal & Hydration Stage (Settle → Ready)**: When the tab indicator lands, React mounts only the active tab via concurrent `startTransition` with pre-warmed code chunks, scoped state selectors, CSS layout containment, and staged secondary pods (charts/tables) so the commit never freezes the main thread.
- **Target Audience / Persona**: Users across every vertical and admin console switching rapidly between complex workspaces, analytics views, accounting ledgers, settings panels, and slide-over drawers.
- **Key Value**:
  - **100% Connected Animation & Content**: Tab indicator motion and destination feedback start simultaneously on Frame 0.
  - **Locked 60–120 fps Budget**: Zero synchronous chart/table/squircle bursts during tab physics, and zero main-thread hitch when the skeleton transitions into live UI.
  - **Responsive Even Under Heavy Data**: Scrolling, filtering, and clicking inside a newly opened tab stay instantaneous immediately after reveal.

---

## 2. User Experience & Visual Design

### End-to-End Frame Lifecycle (Zero Jank)
1. **Hover / Pointer Intent (Pre-Warm Window)**:
   - Hovering over an inactive Bead or Binder tab already triggers the anticipation bead/lean. During this idle window (~50–150 ms before click), any lazy-loaded tab module begins background prefetching silently so click-to-ready has zero bundle fetch delay.
2. **Frame 0 (Click / Keydown)**:
   - Active tab selection and spring physics fire immediately.
   - Heavy previous tab unmounts (or clears immediately), and the tab-matched structural skeleton appears on Frame 0 using lightweight CSS-mask geometry (`role="status"` skips dynamic SVG/ResizeObserver overhead completely).
3. **Physics Flight (~140–220 ms)**:
   - Only the tab physics loop and GPU-composited skeleton shimmer (`transform: translateX`) run—keeping main-thread work under 1–2 ms per frame.
   - Rapid multi-clicks cancel any pending commit and swap the skeleton instantaneously while retargeting springs mid-flight.
4. **Settle & Smooth Reveal**:
   - Once the indicator lands (or 0 ms under reduced motion), React commits the live tab concurrently.
   - A fast, GPU-composited opacity cross-reveal (`110 ms` opacity-only) avoids abrupt layout snaps, while secondary heavy pods (below-the-fold charts or secondary tables) yield one animation frame if needed so the frame never drops.

### Visual Identity & Theme
- **Surface Parity (Light, Dark & Binder Surfaces)**:
  - Light workspaces use warm neutral blocks over white / `#F3EDE7` panels; dark workspaces use `#2B2825/80` shimmer over `#191716` / `#22201E`.
  - Slide-over Binder drawers (`#0A0A0A` surface) use calibrated low-contrast dark-on-dark skeletons (`white/[0.06]` shimmer over `#161514` cards) matching the exact drawer form/card/timeline rhythm.
- **Spatial & Geometry Discipline**:
  - Skeleton headers, KPI strips, `64px` table row rhythm, form grids, and split views match destination layout heights ($\le 2\text{px}$ variance) to prevent scrollbar jumps on reveal.
  - Single-elevation flat/hairline containers (`1px` dividers), avoiding nested bordered card clutter.
- **Motion & Budget Discipline**:
  - Compositor-only animations (`transform`, `opacity`) everywhere; CSS `contain: layout style` isolates tab panels from recalculating surrounding chrome; `content-visibility: auto` accelerates long tables/lists inside tabs.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Physics-Coupled Settle + Concurrency Guard vs. Fixed Delay Alone**
  - *Chosen Approach*: Wire physics-coupled settle notifications from Bead, Binder, and Segmented controllers (with bounded fallback caps of ~150–220 ms, 0 ms for reduced motion) into `useTabTransition`, executing the actual tab mount inside `React.startTransition` after settle.
  - *Why*: Ensures animation and content never fight for main-thread CPU, while mounting live content precisely as the spring lands rather than arbitrarily early or late.
  - *Alternatives Considered*: Immediate `startTransition` on click (still starves physics frames with React render slices and desynchronizes content from spring position) or an uncoupled long timer (adds artificial wait).

- **Decision 2 — Scope-Split Tab Modules & State Selectors (Anti-Blocking Commit)**
  - *Chosen Approach*: Split heavy multi-tab screens so each tab owns its own store selectors (`useAtriumSelector` inside the tab component) and heavy workspaces lazy-load inactive tabs on demand with hover prefetching, rather than pulling 15+ data arrays into the outer tab shell.
  - *Why*: Previously, switching a single tab or mutating store data forced outer tab shells to re-evaluate selectors and diff large trees—causing blocking even after animation settled. Isolating selectors per tab keeps shells tiny (~0.2 ms render) and prevents cross-tab cascade re-renders.
  - *Alternatives Considered*: Keeping monolithic outer screen wrappers that pass 20 props into all tabs. Rejected because every state update triggers parent-wide stalls.

- **Decision 3 — Staged Hydration & Deferred Computations for Heavy Tabs**
  - *Chosen Approach*: Within dense tabs (BI charts, SCF accounting ledgers, large CRM/WMS tables, multi-pod vertical views), separate the above-the-fold primary grid/summary from secondary charts/heavy tables using 1-frame deferred hydration (`useDeferredValue` on expensive filter/aggregation memos + progressive pod reveal using our existing lower-pod skeleton pattern) and apply CSS `contain` + `content-visibility: auto` on long tabular lists.
  - *Why*: Guarantees even a 500-row table or 6-chart analytics tab never causes a single 80 ms long task when the skeleton clears.
  - *Alternatives Considered*: Mounting an entire complex tab in one synchronous commit. Rejected because it shifts the lag from "during animation" to "right after animation".

- **Decision 4 — Zero-Overhead CSS-Mask Skeletons & Paced Squircle Budget**
  - *Chosen Approach*: All tab skeleton containers inherit CSS-mask squircle rendering (`role="status"`) with zero `ResizeObserver` subscriptions or inline SVG masks, and real tab squircles pace updates strictly within a sub-2 ms per-frame budget while using `React.memo` on tab headers (`BeadTabs`, `BinderTabs`, `Segmented`) so panel swaps never trigger header re-measurement.
  - *Why*: Eliminates layout-thrashing `getBoundingClientRect` bursts both on skeleton mount (Frame 0) and on real content reveal.
  - *Alternatives Considered*: Measuring squircles dynamically on skeleton elements. Rejected due to wasted main-thread cost.

---

## 4. Technical Architecture & Data Strategy

### Architecture & Non-Blocking Pipeline

```
┌──────────────────────────────────────────────────────────────────────────┐
│ 1. INTENT (Hover / Focus)                                                │
│    Tab header triggers physics hover + silent prefetch of lazy tab chunk │
└────────────────────────────────────┬─────────────────────────────────────┘
                                     ▼
┌──────────────────────────────────────────────────────────────────────────┐
│ 2. FRAME 0 (Click / Keydown)                                             │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────────────────────────┐  │
│  │   BeadTabs   │  │  BinderTabs  │  │  View Segmented / LiveSegmented│  │
│  └──────┬───────┘  └──────┬───────┘  └───────────────┬────────────────┘  │
│         └─────────────────┴──────────────────────────┘                   │
│                           │                                              │
│   • Visual tab switches immediately (0ms)                                │
│   • Physics runs unobstructed (60–120fps, Motion governor protected)     │
│   • Heavy outgoing panel clears; CSS-mask destination skeleton renders   │
│     immediately (<1ms, zero ResizeObserver, zero selector cascades)      │
└────────────────────────────────────┬─────────────────────────────────────┘
                                     ▼ (Physics Settle / Fallback Cap)
┌──────────────────────────────────────────────────────────────────────────┐
│ 3. NON-BLOCKING COMMIT & STAGED REVEAL                                   │
│   • Rapid clicks cancel pending commit cleanly                           │
│   • React.startTransition commits settledTab                             │
│   • Scoped tab chunk + isolated selectors mount only active tab          │
│   • Shared Suspense boundary holds identical skeleton if chunk pending   │
│   • Primary fold reveals (110ms GPU opacity); heavy secondary pods/charts│
│     hydrate progressively with deferred memos + squircle frame pacing    │
└──────────────────────────────────────────────────────────────────────────┘
```

### Performance Hardening Checklist Built Into Implementation

1. **Zero Parent-Re-Render Cascades**: Memoize tab bar wrappers and pass stable `onTabHover` / `onValueChange` callbacks so updating tab panel state or skeleton state never triggers a re-mount or layout remeasure of `BeadTabs`, `BinderTabs`, or `Segmented`.
2. **Scoped Selector Refactoring on Heavy Shells**: Move unused top-level store subscriptions out of monolithic tab parents down into individual tab panels so inactive tabs subscribe to zero store slices.
3. **Code-Splitting + Hover Prefetch**: Lazy-load heavy multi-tab sub-workspaces (Settings tabs, BI/SCF/WMS/RBAC/Governance modules) with automatic prefetch on pointer enter / focus so chunks are warm before click.
4. **Deferred Heavy Computations & List Containment**: Wrap expensive filtering, sorting, and chart aggregations in `useDeferredValue` + memoization, apply `contain: layout style` on tab panels, and use `content-visibility: auto` (`contain-intrinsic-size`) on dense scrollable rows.
5. **Dual-Phase Squircle Discipline**: Skeletons use pure CSS-mask squircles (`0` JS layout reads); newly revealed real tabs keep squircle geometry paced at `< 2 ms/frame` so reveal remains silky at 60–120 fps.
6. **Seamless Suspense + Loading Unification**: `useTabTransition` treats `isSwitching`, `isLoading`, and `React.Suspense` identically—all three render the exact same destination tab skeleton so there is never a double-skeleton flash or empty gap.

### Coverage Across Tabs & Workspaces

- **Tab Primitives (`useTabTransition` + `<TabTransitionPanel>`)**:
  - `BeadTabs`: Adds optional `onTabHover(val)` and `onTransitionSettle(val)` hooks wired to `BeadTabsController` landing/sleep.
  - `BinderTabs`: Adds `onTabHover(val)` and `onTransitionSettle(val)` wired to `BinderTabsController` wave/P-spring settle, paired with dark `#0A0A0A` drawer skeleton surfaces inside both slide-over inspector drawers.
  - `LiveSegmentedControl` & `Segmented`: Connects view-switching instances (collection toolbar view modes & layout filters, POS register modes, Salon/Hammam switchers, task calendar scopes, preview toggles) with ~140 ms blob-settle sync, leaving scalar modal field radios instantaneous.
- **Tier A — Custom Tab Skeletons (Key Workspaces)**:
  - **Settings** (all 9 tabs: Preferences, Business & Fiscal, Formules, Reference Rates, Reminders, Notifications/PWA, Data Import, Security & RBAC, Platform Governance)
  - **Enterprise & Common Workspaces**: BI Analytics sub-tabs, SCF Accounting sub-tabs, WMS Warehouse sub-tabs, Security RBAC, Platform Governance, CRM 360 Panel, Staff History & Payroll Diagnostics
  - **Productivity & Builder**: Tasks Workspace (Board / List / Calendar / Routines / Analytics) and Website Studio (Editor + Preview Frame / Catalog / Inbox / Admissions / SEO)
  - **Drawer Inspectors**: Dark-surface Binder skeletons for Overview, Access/QR, Billing/Invoices, CRM 360, and Entity Details/History
- **Tier B — Mapped Vertical Structural Templates**:
  - Declarative resolver mapping every `BeadTabs` and view-switching `Segmented` control across all 16 business verticals (`Membership`, `Appointment`, `POS`, `Education`, `Medical`, `Auto Garage`, `Real Estate`, `Manufacturing`, `Legal`, `Logistics`, `Contractor`, `Agriculture`, `Freelance`, `Venue`, `Trading`, `Projects`) to layout-faithful templates (`CollectionTable`, `CollectionGrid`, `KanbanPipeline`, `SchedulerTimeline`, `PosKiosk`, `SplitWorkspace`, `AuditChecklist`).

### Verification Strategy
- **Build & Type Safety**: Full TypeScript check and production build verification with zero errors.
- **Automated Tests**: Verify all existing spring/physics/binder/vertical tests pass, plus add unit tests for `useTabTransition` (Frame 0 skeleton activation, settle timing, rapid click cancellation, reduced motion bypass), hover prefetch hooks, and rendering coverage across Tier A & Tier B skeletons.
- **Frame-Time & Browser Verification**: Profile tab switching and immediate post-switch scrolling/filtering in browser across Settings, BI Analytics, SCF Accounting, Vertical collection views, and Slide-over Drawers to confirm zero main-thread blocking, zero visual pop, and steady 60–120 fps motion.
