# Atrium Membership-Aware Upgrade Modal & Illustrated Sidebar Card

Redesigns the upgrade modal around the reference PDF’s **Variation 3 (Single Halo & Motion)** aesthetic while making it genuinely functional and aware of the signed-in account’s active tier, usage quotas, and trigger reason, paired with a creative V7-illustrated membership card in the sidebar that transforms into an active tier status card once upgraded.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> All core visual and behavioral choices from the clarification step are locked below and govern the implementation.

- **Confirmed Decision 1 — Hero Artwork Direction**: Use **Variation 3 (Single Halo & Motion)** from the reference PDF—a deep dark atmospheric canvas (`#100D0B`), a single radiating multi-ring spectrum halo that bleeds to the top and side edges and dissolves seamlessly into the modal surface, subtle dotted corner texture, and a category-aware line-art hero icon gliding smoothly in the center.
- **Confirmed Decision 2 — Upgrade & Redemption Flow**: Preserve the **One Picture, One Sentence, One Button** hierarchy by default, with a soft-glow primary pill CTA and a quiet `"Voir les plans"` / `"View plans & redeem voucher"` text link underneath that expands an **inline Plan Comparison & License Voucher Drawer** inside the modal (no jarring modal-switching needed).
- **Confirmed Decision 3 — Upgraded Sidebar Card Behavior**: On Free Web / Trial accounts, the sidebar card promotes upgrading with creative V7-inspired artwork; once upgraded to **Starter**, **Pro**, or **Enterprise**, the card **transforms into an Active Tier Status Card** showing live tier rank, quota health, and quick access to manage/redeem or step up.
- **Recommended Default — Reason & Category Awareness**: When triggered by a quota wall (`branch_limit`, `business_limit`, `staff_limit`, `device_limit`), the single headline sentence and recommended next tier automatically adapt to the exact bottleneck and the active business vertical (e.g., Auto Garage, Medical Clinic, BTP Contractor, Agriculture, Gym, Trading).

---

## 1. Overview & Core Concept

- **What It Does**:
  1. **Membership-Aware Upgrade Modal**: Replaces the dense text-heavy desktop promo modal with a focused, atmospheric experience following the four reference principles (`01 · Centered Stack`, `02 · Picture Fades Out`, `03 · One Accent Word`, `04 · Soft Glow Button`). It reads the live subscription state (`Free Web`, `Free Trial`, `Starter`, `Pro`, `Enterprise`), active resource counts (businesses, branches, devices, staff), and trigger context to propose the right target tier, while expanding cleanly into an inline plan selector, desktop installer manifest download, and 20-digit lifetime voucher redemption drawer.
  2. **Creative V7 Sidebar Membership Card**: Sits neatly inside the sidebar footer zone just above the business/branch switcher. Crafted in the dark `#100D0B` + V7 spectrum line-art grammar of the First-Run Guide, it features a multi-layered kinetic orbital/portal composition (more expressive and layered than a static icon), collapses smoothly into a crisp miniature emblem trigger when the sidebar rail is folded, and adapts visually and functionally to the user’s current tier.
- **Target Audience & Context**: Business owners and managers across all 16 Atrium verticals operating in French, English, or Arabic (including full RTL mirroring), whether exploring on the free web tier, hitting a branch/staff quota limit, or managing an active perpetual Starter/Pro/Enterprise license.
- **Key Value**: Turns upgrade prompts from static, disconnected marketing blocks into a refined, context-aware conversion and entitlement hub that respects user focus and works end-to-end with real voucher activation and Supabase entitlement sync.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Focused Upgrade Entry (Default Modal State)**:
   - User hits a limit (e.g., adding a 2nd branch or 2nd business), clicks `"Passer à Pro"` in Settings, or clicks the new illustrated Sidebar Card.
   - Modal opens immediately into the **Centered Stack**: radiating halo + animated category hero object dissolving cleanly into dark obsidian (`#100D0B`), `ATRIUM <ACCENT_TIER>` title, **one** crisp contextual sentence tailored to their current plan and trigger reason, **one** luminous cream pill CTA with a soft colored halo, and a quiet secondary link (`Voir les plans` / `Redeem key`).
2. **Inline Plan & Voucher Drawer (Expanded State)**:
   - Clicking the primary CTA or `"Voir les plans"` smoothly reveals the compact inline drawer inside the modal without losing context:
     - **Live Membership & Quota Strip**: Displays current plan badge, license mode (Lifetime vs. Free/Trial), and real utilization (`Branches 1/1`, `Businesses 1/1`, `Staff 3/5`, `Devices 1/1`) in tabular numerals.
     - **Tier Comparison Selector**: Interactive `Starter` → `Pro` → `Enterprise` selector highlighting what the user unlocks relative to their current tier (disabling/marking lower or already-owned tiers as `"Active"`).
     - **Real Voucher Redemption & Quick Presets**: Inline 20-character voucher input (`ATR-[TIER]-LIFE-XXXX-XXXX`), real store + Supabase `redeemVoucher` call, instant state transition to the celebratory Active Tier state when unlocked, plus quick desktop installer download (`Windows` / `macOS`) and JSON backup export tucked cleanly into a collapsible utility row for desktop seekers.
3. **Already-Upgraded View (Pro / Enterprise)**:
   - When an upgraded user opens the modal from the Sidebar Card or Settings, the modal recognizes their tier—no redundant "upgrade to Pro" pitch. Instead, it celebrates their active tier (`ATRIUM PRO` or `ATRIUM ENTERPRISE`) with an emerald/amber spectrum aura, summarizes active perpetual entitlements and remaining headroom, offers `"Upgrade to Enterprise"` if on Starter/Pro, or `"Manage Devices & Backup"` / `"Switch or Add Voucher Key"` if already on Enterprise.
4. **Creative V7 Sidebar Membership Card**:
   - **Expanded / Hover-Open Sidebar**: Renders a compact dark obsidian card above the business switcher hairline with a custom layered V7 geometric SVG backdrop (concentric harmonic rings, drifting spectrum arcs, starlight pinpoints, and the current business category’s hero line-art object), single unboxed kicker + tier title (`ATRIUM PRO` or `Free Web · 1/1 branch`), and crisp hover elevation.
   - **Collapsed Rail State**: Automatically folds via the sidebar’s `--open` spring variable into a square `36px` illustrated V7 miniature emblem button with subtle spectrum ring glow and accessible tooltip—never clipping, wrapping, or breaking rail alignment.

### Visual Identity & Theme

- **Aesthetic Direction**: Refined dark-studio obsidian editorial hardware aesthetic (`#100D0B` ground with `#FBF8F5` warm cream ink), faithful to the reference PDF and the V7 First-Run Guide illustrations, set cleanly apart from the rest of the workspace through disciplined negative space and radial light dissolve.
- **Color Palette & Mood**:
  - **Canvas**: `#100D0B` deep charcoal-obsidian with `radial-gradient` edge fade and subtle 1px dot-matrix corner texture (`rgba(251, 248, 245, 0.08)`).
  - **Typography & Ink**: Warm cream `#FBF8F5` primary headings, muted warm stone `#B9AFA4` body sentence (max ~38ch measure), and **exactly one accent word** in the headline tinted to the target tier/category hue (`#F2B632` Amber for Pro, `#49C79B` Emerald/Teal for Starter, `#C76CE0` Violet for Enterprise, or `#E8473F` Coral on quota alert).
  - **Soft Glow Button**: Warm cream pill (`#FBF8F5` surface, `#100D0B` semibold text) carrying a subtle diffused multi-hue/tier-tinted outer halo (`box-shadow`) as the single bright focal element in the collapsed modal state.
  - **No Static Pill Clutter**: Metadata inside the expanded drawer and sidebar card uses quiet inline typographic separators (`·`) and tabular numerals (`tabular-nums`), avoiding candy pill islands or nested card-within-card borders.
- **Typography & Hierarchy**: Display lockup in condensed/neo-grotesque display weight (`Barlow Condensed` / `Plus Jakarta Sans`, matching existing Atrium typography tokens) with dark-mode optical compensation (`tracking-[0.02em]`), balanced headline wrapping (`text-wrap: balance`), and Arabic Cairo support with `dir="rtl"` optical mirroring.
- **Creative V7 Sidebar Illustration Style**:
  - Extends the V7 grammar (thin `1.15px–1.8px` harmonic rings, multi-hue 5-stop spectrum beams, and fine corner constellation dots) into a **layered kinetic prism/orbit composition** unique to membership tiers:
    - *Free / Trial*: Open portal rings with a subtle upward trajectory beam and dormant outer orbits inviting expansion.
    - *Starter*: Dual-ring warm teal/amber cadence with active satellite nodes.
    - *Pro*: Full 5-hue spectrum crest with gliding category silhouette and luminous halo ring.
    - *Enterprise*: Sovereign multi-axis geometric lattice with crown diamond core and full orbital symmetry.
- **Interactive Feedback & Motion**:
  - Pure compositor animations (`transform`, `opacity`) synchronized with the app’s existing `motionTier` (`full` / `lite` / `off`) and `prefers-reduced-motion`: smooth continuous float/drift on the hero category object in `full` mode, static settled composition in `off`/reduced motion, and crisp `<= 180ms` drawer reveal and hover micro-interactions.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Target Tier Resolution & Context Awareness**:
  - *Chosen Approach*: Compute a deterministic `MembershipUpgradeContext` helper that inspects current `subscription` (`tierRank`, `isLifetime`, `status`, `trialEndsAt`), active counts (`businesses.length`, `branches.length`, `devices.length`, `staff.length`), and modal `reason` (`branch_limit` | `business_limit` | `staff_limit` | `device_limit` | `general`) to select the recommended target tier (`Starter` when on Free & single-business multi-branch needed; `Pro` when multi-business or >=3 branches/cross-branch analytics needed; `Enterprise` when on Pro or unlimited shared members needed).
  - *Why*: Eliminates hardcoded "Free -> Desktop" copy when a user is already on Starter, Pro, or Enterprise, and explains *why* upgrading matters for their immediate action.
  - *Alternatives Considered*: Static modal always advertising "Pro". Rejected because it fails user expectation for membership awareness and looks broken to paid users.

- **Decision 2 — Inline Plan & Voucher Drawer vs. Chained Modals**:
  - *Chosen Approach*: Keep the initial modal pure (**One Picture, One Sentence, One Button** + quiet `"Voir les plans"` link) and expand an inline collapsible drawer within the same modal shell for plan selection, real voucher redemption, and desktop tools, while still supporting the standalone Voucher Modal entrypoint where directly invoked.
  - *Why*: Preserves the uncluttered visual stillness of the PDF reference while letting users complete a real upgrade/voucher activation in one seamless flow without modal stacking.
  - *Alternatives Considered*: Routing CTA directly to the separate light-themed Voucher Modal. Rejected because switching abruptly from dark obsidian halo art to a generic light form breaks aesthetic continuity.

- **Decision 3 — Pure Inline Vector Artwork for Category Hero + Sidebar Card**:
  - *Chosen Approach*: Build a dedicated SVG halo & V7 motif composer reusing the 16-category V7 emblems and crisp category silhouette vectors (car, dumbbell, stethoscope, crane/helmet, wheat ear, balance scale, truck, storefront, etc.) with CSS/compositor motion rather than raster images.
  - *Why*: Guarantees instantaneous 0ms load, crisp retina rendering at both 36px collapsed sidebar size and 440px modal size, automatic adaptation across all 16 verticals and dark obsidian fade-out, and dynamic multi-hue tinting per tier.
  - *Alternatives Considered*: Static PNG/WebP per category. Rejected because 16 categories × 4 tiers cannot match live color ramps or fade cleanly on any screen density.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram

```text
┌───────────────────────────────────────────────────────────────────────────┐
│                         App Store & Entitlement State                     │
│  subscription (plan, tierRank, isLifetime, status) · businesses · branches │
│  devices · staff · desktopUpgradeReason · redeemVoucher()                 │
└───────────────────────────────┬───────────────────────┬───────────────────┘
                                │                       │
                                ▼                       ▼
┌─────────────────────────────────────────┐ ┌───────────────────────────────┐
│      MembershipContextResolver          │ │  V7HaloArtwork & SidebarArt   │
│  - Computes current tier & headroom     │ │  - Variation 3 spectrum halo  │
│  - Resolves recommended next tier       │ │  - Floating 16-cat hero glyph │
│  - Generates EN/FR/AR single sentence   │ │  - Edge radial dissolve + dots│
│  - Maps limit reasons -> tier unlocks   │ │  - Collapsed <-> Open card    │
└───────────────┬─────────────────────────┘ └───────────────┬───────────────┘
                │                                           │
        ┌───────┴───────────────────┐               ┌───────┴───────────┐
        ▼                           ▼               ▼                   ▼
┌───────────────────────────┐ ┌───────────────────────────────────────────┐
│   SidebarMembershipCard   │ │        UpgradeMembershipModal             │
│  - Sits in Sidebar footer │ │  - Centered Stack: Art + Title + 1 Line   │
│  - Free/Trial: Upgrade CTA│ │  - Soft Glow Pill CTA + "See plans" link  │
│  - Paid: Active Status    │ │  - Inline Drawer: Tiers, Quotas, Voucher  │
│  - Rail-collapsed emblem  │ │  - Instant celebration on redeem success  │
└───────────────────────────┘ └───────────────────────────────────────────┘
```

### Data Model & State Mapping

- **Resolved Membership Model (Derived Selector/Helper)**:
  - Inputs: `AccountSubscription`, `businesses[]`, `branches[]`, `devices[]`, `staff[]`, `BusinessCategory`, `upgradeReason`, `language`.
  - Outputs:
    - `currentTier`: `'free' | 'trial' | 'starter' | 'pro' | 'enterprise'` (`tierRank` 0–3 + lifetime/trial flag).
    - `recommendedTier`: `'starter' | 'pro' | 'enterprise' | null` (`null` when already Enterprise).
    - `accentHex` & `haloStops`: Tier + category-harmonized color palette (`#49C79B` Starter, `#F2B632` Pro, `#C76CE0` Enterprise).
    - `headlineSuffix`: Single colored word (`STARTER`, `PRO`, `ENTERPRISE`) paired with cream `ATRIUM`.
    - `oneSentenceCopy`: Concise single-sentence value proposition in EN/FR/AR tailored to `upgradeReason` and `currentBusiness.category`.
    - `quotas`: Live usage ratios (`current / max`, percentage, and bottleneck flag) for businesses, branches, devices, and staff.

### Interactive Component & State Mapping

1. **Sidebar Membership Card Interactions**:
   - Reads live subscription + quota state + active `BusinessCategory` + `--open` sidebar CSS progress variable.
   - Clicking the card (expanded or collapsed icon rail) dispatches `openDesktopUpgradeModal('general')` (or if already near a quota ceiling, passes the relevant limit context) and triggers subtle sound feedback via existing `data-sound="select"` delegation.
   - When `redeemVoucher` succeeds anywhere (modal or settings), the card immediately re-renders into the upgraded **Active Tier Status Card** with updated tier emblem, entitlement badge text, and headroom summary.
2. **Upgrade Modal Interactions**:
   - **Default View**: Clicking the cream Soft Glow Pill button opens the inline drawer directly to the recommended plan & voucher redemption panel (for Free/Trial/Starter/Pro) or opens the device/entitlement manager view (for Enterprise). Clicking `"Voir les plans"` / `"View plans"` toggles the inline drawer between collapsed centered stack and expanded comparison + voucher view.
   - **Plan Tier Tabs (`Starter` / `Pro` / `Enterprise`)**: Selecting a tier dynamically updates the modal’s accent halo color, single headline word, limit matrix preview, and pre-selects the matching voucher tier helper.
   - **Voucher Redemption Form**: Validates `ATR-(STARTER|PRO|ENTERPRISE)-LIFE-XXXX-XXXX` via `validateVoucherCode`, invokes `redeemVoucher(code)` (updating local store state + firing Supabase `redeem_license_voucher` RPC when configured), displays clear inline success/error feedback, and smoothly transitions the modal hero into an active celebration state.
   - **Desktop Installer & JSON Backup Utility**: Preserved inside an optional `"Desktop App & Cloud Sync"` accordion inside the expanded drawer so existing desktop download and backup capabilities remain 100% functional without cluttering the hero view.
3. **Resilience, Accessibility & Verification**:
   - Full `Escape` key close, backdrop dismiss, `role="dialog"` / `aria-modal="true"`, `>= 40px` interactive targets, WCAG AA contrast on `#100D0B`, `dir="rtl"` mirroring across AR copy and halo motion direction, and `motionTier === 'off'` / `prefers-reduced-motion` zero-animation compliance.
   - Dedicated unit & SSR rendering tests verifying tier-awareness across all 5 states (`Free Web`, `Trial`, `Starter`, `Pro`, `Enterprise`), limit reason copy across categories, sidebar card state transition on voucher redemption, and EN/FR/AR output.
