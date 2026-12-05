# Unified End-to-End Motion & Instant Mode System

Deliver an end-to-end **three-tier motion preference system** (**Full**, **Lite**, **Instant**) that governs every animation, spring, smooth scroll, modal, drawer, chart, and transition across the app—current and future—while reliably remembering user preferences across reloads, browser tabs, user sessions, devices, and shared workspaces so nobody has to keep re-toggling it.

---

### User Review & Critical Decisions

> [!IMPORTANT]
> This revised plan incorporates all confirmed choices and adds **end-to-end persistence & multi-user / workspace memory** so preferences never reset or require repeated toggling:

- **Confirmed Decision 1 — Three-Tier Selector**: Users switch between **Full** (brand harmonic springs & full transitions), **Lite** (calm critically damped motion without bounce or ambient loops), and **Instant** (zero-delay snapping across UI views and controls).
- **Confirmed Decision 2 — Loading Clarity Preserved**: Subtle loading pulses and spinner feedback remain active in **Instant** mode so async saves and cloud syncs are visibly in progress.
- **Confirmed Decision 3 — Access Points**: Controlled from **Settings → Display Preferences** and via a **Command Palette** (`⌘K`) quick action.
- **Confirmed Decision 4 — Default Behavior**: Fresh accounts and workspaces start with **Full** motion enabled until changed by a user or workspace admin.
- **Added End-to-End Persistence — Remembered Everywhere**:
  - Saved synchronously to local storage (flushed immediately—never delayed by idle timers) so refreshes and cold boots apply the chosen tier **before the first painted frame**.
  - Synced across open browser tabs in real time and preserved through data resets, logouts, and session locks.
  - Synced to the signed-in user's account metadata (cloud profile) so their preference follows them across browsers and devices.
  - Includes an optional **Apply to Workspace Default** toggle for owners/managers so an entire branch/team (e.g., POS terminals) automatically inherits **Instant** or **Lite** mode without every staff member needing to toggle it manually—while still respecting any individual's personal override.

---

### 1. Overview & Core Concept

- **What It Does**: Provides a single authoritative motion policy (**Full**, **Lite**, **Instant**) wired from persistent storage and cloud account preferences down to every JavaScript physics loop, React transition hook, scroll provider, and CSS rule in the app.
- **Target Audience / Persona**: Fast-paced POS/front-desk teams, multi-terminal businesses wanting instant response across every staff workstation, and individual users who want their chosen speed remembered permanently across sessions and devices.
- **Key Value**: One decision—whether personal or set once for the workspace—sticks permanently, synchronizes everywhere instantaneously, speeds up daily operations to `0ms` UI response, and guarantees no modal, intro, or overlay can ever stall.

---

### 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Personal Preference Setup**: In *Settings → Display Preferences*, a **Motion & Animations** card displays the three-option segmented control (**Full** / **Lite** / **Instant**) with live localized descriptions (English, French, Arabic). Selecting a tier updates the entire interface on the spot, flushes immediately to storage, broadcasts to other open tabs, and syncs to the user's cloud profile.
  2. **Workspace-Wide Default (Optional One-Click Rollout)**: Inside the same card (visible to workspace owners/admins), a compact switch lets an owner set the chosen tier as the **Workspace Default for All Staff**. Any staff member or terminal in that workspace without an explicit personal override immediately inherits that tier—eliminating repetitive per-user toggling. Individuals who do choose a different personal tier keep their own preference remembered per user profile.
  3. **Quick Toggle via Command Palette**: Pressing `⌘K` and searching *"motion"*, *"instant"*, *"lite"*, *"animations"*, or localized equivalents triggers a quick command that cycles the active tier and confirms the switch with a brief toast.
  4. **Zero-Delay Instant Operation**:
     - Route changes and tab switches render the destination view immediately without skeleton holds.
     - Modals and slide-over drawers open and close synchronously (`0ms`) while keeping double-click guards and focus restoration intact.
     - Scroll-to-top/bottom pills, tab auto-centering, and section jumps snap immediately (`auto`), and rubber-band overscroll / scrollbar glow loops suspend dynamically.
     - Charts draw full geometry right away without entrance stagger; onboarding/intro overlays finish immediately without dissolve waits.
     - Active loaders keep a gentle pulse/spin so progress stays clear.

- **Visual Identity & Theme**:
  - Uses the existing **Display Preferences** card styling (`card-opt`, `32px` tinted icon tile, single-elevation flat surface, crisp hairline divider) and the existing `LiveSegmentedControl` matching *Theme* and *Row Density*.
  - Single-line labels (`whitespace-nowrap shrink-0`), full `ltr`/`rtl` mirroring, and light/dark contrast parity.

- **Interactive Feedback & Motion**:
  - **Full**: Brand spring overshoot, smooth modals/drawers, chart entrance choreography, ambient background depth.
  - **Lite**: Critically damped springs (`ζ = 1`, zero overshoot), `backdrop-filter` disabled, infinite ambient background animations paused, fast modal fades.
  - **Instant**: Zero-duration transitions across JS and CSS, active in-flight springs snapped immediately on switch, `0ms` route/tab/modal resolution, loading feedback preserved.

---

### 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Layered Resolution Chain (User Override → Cloud Profile → Workspace Default → Full)**
  - *Chosen Approach*: Resolve the active tier through a clear, deterministic hierarchy: **User-Explicit Preference** (remembered per user ID / acting staff profile locally + synced via cloud auth user metadata) → **Workspace Default** (remembered in synced business configuration for all staff/terminals) → **Full** (default for new setups).
  - *Why*: Guarantees both behaviors the user needs: (a) a user's personal choice is remembered across refreshes, logouts, and devices, and (b) an admin can configure a workspace once so everyone inherits fast/instant mode without each person having to toggle it manually.
  - *Alternatives Considered*: A single global browser key only—rejected because clearing/switching users or opening another device would force everyone to re-toggle it.

- **Decision 2 — Immediate Flush & Synchronous Pre-Paint Boot Hydration**
  - *Chosen Approach*: Write the resolved tier to a lightweight fast-boot storage key alongside store state with immediate persistence flush (bypassing the 1.2s idle write buffer), and execute the Unified Motion Coordinator in bootstrap *before* React mounts. Also update cross-tab sync listeners so switching in one tab updates every open tab live.
  - *Why*: Prevents any startup animation flash on page load, prevents losing the setting if the user closes the tab immediately, and preserves the setting across demo data resets and logouts.
  - *Alternatives Considered*: React `useEffect`-only initialization—rejected because the first frame renders before effects run.

- **Decision 3 — Unified Coordinator Across All 4 JS Engines + Dynamic Scroll Listeners**
  - *Chosen Approach*: Connect the four separate motion systems (Atrium motion environment, live controls physics singleton, kinetic modal/list spring engine, and chart hooks) plus dynamic listeners in overscroll and scrollbar utilities to one coordinator that snaps running springs immediately upon entering **Instant**.
  - *Why*: Ensures 100% of existing components react live without reload and provides a single standard check for all future components.
  - *Alternatives Considered*: Keeping separate `matchMedia` checks in scroll/chart modules—rejected because runtime toggles wouldn't apply to charts or overscroll without reloading.

- **Decision 4 — Future-Proof, Non-Blocking Global CSS Instant Layer**
  - *Chosen Approach*: Mirror all reduced-motion rules under `[data-atr-motion='off']` and add a global root-level CSS rule zeroing transition and animation durations for current and future styles (including Tailwind entrance utilities), explicitly exempting intentional progress indicators (`LiquidLoader` breathe pulse and active spinners) and ensuring zero reliance on `transitionend`/`animationend` events to advance app state.
  - *Why*: Automatically covers any newly added animations in future features without risking frozen modals, toasts, or hidden elements.
  - *Alternatives Considered*: Auditing and manually adding props to every future component—rejected as error-prone.

---

### 4. Technical Architecture & Data Strategy *(Technical Reference)*

- **End-to-End Persistence & Motion Architecture**:

```
┌────────────────────────────────────────────────────────────────────────────┐
│                  Preference Resolution & Persistence Chain                 │
│                                                                            │
│  [1. User Explicit Choice]  ──► Stored locally per user/staff + synced to  │
│         (highest priority)       cloud auth user metadata on login/change   │
│              │ (if unset / inheriting)                                     │
│              ▼                                                             │
│  [2. Workspace Default]     ──► Optional owner toggle in business config   │
│         (shared team tier)       automatically applies to all staff/desks  │
│              │ (if unset)                                                  │
│              ▼                                                             │
│  [3. Initial App Default]   ──► 'full' (animations enabled by default)     │
└────────────────────────────────────┬───────────────────────────────────────┘
                                     │
        ┌────────────────────────────┼────────────────────────────┐
        ▼                            ▼                            ▼
┌───────────────┐          ┌──────────────────┐         ┌──────────────────┐
│ Pre-Paint Boot│          │ Settings UI & ⌘K │         │ Cross-Tab & Auth │
│ (Sync before  │          │ (Live Segmented  │         │ Listeners (Live  │
│  first mount) │          │  + Team Default) │         │  cloud/tab sync) │
└───────┬───────┘          └────────┬─────────┘         └────────┬─────────┘
        └───────────────────────────┼────────────────────────────┘
                                    ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                        Unified Motion Coordinator                          │
│  • Sets <html data-atr-motion="full | lite | off">                         │
│  • Pins primary physics engine & disables overshoot / snaps loop bodies    │
│  • Syncs live controls singleton (tabs, switches, buttons, popovers)       │
│  • Syncs kinetic spring engine (modals, drawers, rows, KPI counters)       │
│  • Notifies charts, scroll providers & smooth-scroll behavior guards       │
└───────┬───────────────────────────┬────────────────────────────┬───────────┘
        │                           │                            │
        ▼                           ▼                            ▼
┌───────────────────┐   ┌───────────────────────┐   ┌────────────────────────┐
│ Global CSS Layer  │   │  Non-Blocking JS UI   │   │  Scroll & Overlays     │
│ • 0ms transitions │   │ • 0ms route/tab swap  │   │ • Instant jump scroll  │
│ • Lite strips blur│   │ • 0ms modal open/close│   │ • Live overscroll mute │
│ • Loaders exempt  │   │ • Instant chart draw  │   │ • Skip intro delay     │
└───────────────────┘   └───────────────────────┘   └────────────────────────┘
```

- **Data Model & End-to-End Sync Lifecycle**:
  - **Preference Fields**:
    - Active resolved `motionTier`: `'full' | 'lite' | 'off'`.
    - User personal override stored in a fast-boot storage record keyed by user/staff ID (plus a fast-boot device last-active fallback before auth resolves) and mirrored to Supabase auth user metadata (`motion_tier`) whenever signed in.
    - Optional `defaultMotionTier` inside workspace configuration (`businessConfigs`) so an owner/admin can apply a baseline tier for everyone in that business/branch, alongside a clear **"Reset to workspace default"** option if a user later wants to re-follow the team setting.
  - **Lifecycle Guarantees**:
    - *Cold Boot*: Fast-boot reader resolves cached tier synchronously before React renders—zero flash of animations on load.
    - *Auth / Account Switch / Cloud Login*: On sign-in or staff fast-switch, the user's cloud metadata / per-user preference loads and applies immediately; signing out or resetting demo data does **not** wipe the saved preference back to `'full'`.
    - *Multi-Tab*: Other open tabs pick up the change via existing tab-sync events and immediately re-run the coordinator.

- **Interactive Component & State Mapping**:
  - **Settings Display Card**: Selecting **Full**, **Lite**, or **Instant** immediately writes the user preference, flushes persistence, syncs cloud user metadata in the background (with silent offline tolerance), and invokes the coordinator; toggling **Apply to all staff in workspace** updates the workspace default in `businessConfigs` and broadcasts immediately.
  - **Command Palette Quick Action**: Cycles **Full → Lite → Instant → Full** via the same store action so persistence, cloud sync, cross-tab sync, and UI feedback stay 100% consistent.
  - **Non-Blocking Verification**: Automated tests verify (1) cold-boot & reload retention, (2) survival across logout and demo-data reset, (3) workspace default inheritance vs per-user override, (4) cross-tab & auth sync hydration, (5) full synchronization across all four motion engines + CSS attributes, and (6) synchronous modal/tab/intro completion in **Instant** mode with loading pulse preserved.
