# Shared Surface: Power Onboarding Wizard (10 Steps)

**Group:** Group 0 — Shared Surfaces  
**Scope:** Multi-step business workspace provisioning wizard (`PowerOnboardingScreen`), ambient backdrop (`OnboardingBackdrop`), rotating showcase visual (`OnboardingShowcaseCard`), and triggered `FeatureBlueprintModal`.

---

## 1. Header
- **Category:** Shared across all 16 categories (`App.tsx`, `businessMapping.ts`) — CONFIRMED (`src/components/auth/PowerOnboardingScreen.tsx:52-58`).
- **Roles:** Pre-authentication new Owner OR authenticated active user creating/reconfiguring a workspace (`isAuthenticated` banner shown when logged in) — CONFIRMED (`src/components/auth/PowerOnboardingScreen.tsx:219,1007,1123`).
- **Route / State Gate:** Opened when `showPowerOnboarding === true` or store `isOnboardingOpen === true` (or clicking `"Create a Business"` from `LoginScreen`, or `onboarding_title` from `FastSwitchModal`) — CONFIRMED (`src/App.tsx:2313-2328`).
- **Files:**
  - `src/components/auth/PowerOnboardingScreen.tsx` (2,466 lines)
  - `src/components/auth/OnboardingShowcaseCard.tsx` (171 lines)
  - `src/components/auth/OnboardingBackdrop.tsx` (108 lines)
  - Store action: `src/services/store.ts` (`completeOnboarding` L19507–19726)
  - Triggered sub-modal: `src/components/modals/FeatureBlueprintModal.tsx` (815 lines)
- **How reached:** First-run when `atrium_has_onboarded_v1` unset, `"Create a Business"` on `LoginScreen`, `"Welcome to Atrium"` on `FastSwitchModal`, or Help/Switcher onboarding entry in `App.tsx` — CONFIRMED (`src/App.tsx:2313-2328`, `LoginScreen.tsx:493`, `FastSwitchModal.tsx:454`).
- **One-line purpose:** Collects owner identity, operational workflow, team scale, settlement flow, trade preset (`160+` catalog), workspace details, and plan tier/voucher to provision a new Atrium tenant, business, main branch, and starter seed.

---

## 2. Layout
- **Wrapper (`OnboardingBackdrop`):** 4-layer animated dark obsidian + terracotta mesh gradient with fluted blurred ribs and grain texture (`OnboardingBackdrop.tsx:75-106`), `dir={isAr ? 'rtl' : 'ltr'}`.
- **Two Top-Level Body Modes:**
  1. **Standard 2-Column Workstation** (Steps `0–8`, and Step `9` when `!step9WideView`):
     - **Left column (`hidden lg:flex`, `1.05fr`):** `OnboardingShowcaseCard` — auto-advancing 4-slide visual carousel (`4.5s` interval) + bottom 4-dot progress indicators (`OnboardingShowcaseCard.tsx:10-31,86-91,150-161`).
     - **Center spacer (`0.28fr`):** Empty proportional gap.
     - **Right column (`1fr`, max `640px` mobile):**
       - *Top Chrome:* Conditional `"Signed in as ... | Login with another account | Return to Workspace"` banner (when `isAuthenticated`), 10 interactive horizontal progress dots (`Étape 1..10`), step counter (`Step X of 10`), optional `"Full screen (4 columns)"` button (Step 9), display title, and subtitle (`PowerOnboardingScreen.tsx:1122-1212`).
       - *Middle Active Step Canvas:* Swaps content across `currentStep` `0` through `9`.
       - *Pinned Bottom Navigation Bar:* `"Back"` button (`currentStep > 0`) + animated `"Continue"` / `"Continue to plans"` / `"Launch workspace"` `LiquidButton` (shown on Steps `0, 2, 4 [when teamScale selected], 6, 8, 9`) (`L915-987`).
  2. **Step 9 Wide View** (`currentStep === 9 && step9WideView`):
     - Replaces 2-column split with full-width centered container: Authenticated banner, 10 step dots, Step 10 header + `"View with visual card"` toggle button, 4-column plan matrix (`grid-cols-2 lg:grid-cols-4`), Voucher/Trial bar, and bottom navigation (`L1003-1101`).
- **Global Footer:** Copyright string (`Atrium • Business Management Platform • 2026`) + `"↺ Replay"` intro replay button (`L2319-2336`).
- **Overlays:** `FeatureBlueprintModal` (Step 2 inspect) and inline `Commercial License & Voucher Request` `KineticModalShell` (Step 9 `"Request License"`).

---

## 3. Data Shown
| Element | Content / Columns / Metrics | Source / Storage | Type | Notes |
|---|---|---|---|---|
| Authenticated Operator Banner | `currentUser.fullName` | `globalState.currentUser` (`L219-225,1123`) | Active session | Hidden when logged out. |
| Left Showcase Carousel | 4 `.webp` slides (`chaos_archives`, `souvenirs_velours`, `chaos_vers_serenite`, `reseau_futuriste`) | Hardcoded `PREVIEW_SLIDES` (`OnboardingShowcaseCard.tsx:10-31`) | Static constants | Auto-rotates every `4500ms`. |
| Step 4 Team Scale Role Preview | `{SizeLabel} · {previewRoles.length} standard roles: {roles}` | `getStandardRolesForCategorySize(activeCategory, previewSize)` (`roleCatalog.ts`) (`L1645-1752`) | Computed constant | Updates dynamically on hover/focus/select of scale cards. |
| Step 6 Trade Catalog Grid | `160+` business trades filtered by search & sector (`name`, `badge`, `coming_soon` clock badge) | `FULL_16_VERTICAL_CATALOG`, `searchBusinessCatalog` (`businessMapping.ts`), `isTradeComingSoon` (`tradePresets.ts`) (`L477-486,1951`) | Static catalog | Shows `{filteredCatalogTrades.length} trades` pill counter. |
| Step 8 Derived Match Pill | `selectedTrade.name` or `activeCategoryMeta.title` + `{matchConfidence}% Match` (`99%` trade, `96%` workflow, `85%` default) | Computed in `useMemo` (`L489-516,2102-2110`) | Computed | Overridden manually via popover (`L2123-2156`). |
| Step 8 Fiscal & Preset Preview Strip | `{currency} · TVA {defaultTvaRate}% · Docs {prefix} ({paperSize}) · {enabledModules.length} modules` + `Timbre Fiscal On/Exempt` + unlocked roles count | `deriveCategoryConfigDefaultsFromOnboarding`, `getTradePresetById`, `getStandardRolesForCategorySize` (`L2184-2265`) | Computed constant | Reflects selected trade, scale, settlement, wilaya, and category override. |
| Step 9 SaaS Plans Grid | 4 plans (`Free Web` `0 DZD`, `Starter` `19 000 DZD`, `Pro` `49 000 DZD` recommended, `Enterprise` `99 000 DZD`) with 2–4 feature bullets based on viewport height | Hardcoded `SUBSCRIPTION_PLANS` (`L107-177,685-819`) | Static constant | Features sliced to `2`, `3`, or `4` by viewport height & wide mode. |
| License Request Modal Recap | Selected tier name, one-time DZD price, 4 hardcoded Algerian payment channels (`CCP / SFP 01`, `BNA/BEA/CPA`, `BaridiMob`, `Cash`) | Hardcoded `SUBSCRIPTION_PLANS` & JSX (`L2390-2430`) | Static constant | Defaults to `starter` if `selectedPlanTier === null`. |

---

## 4. Controls
### 4.1 Global Header, Navigation & Footer Controls (`PowerOnboardingScreen.tsx`)
| Line | Label / Prop | Type | Location | Visible / Disabled | Default / Options |
|---|---|---|---|---|---|
| 958 | Back (`السابق` / `Précédent` / `Back`) | `<button>` | Bottom nav | `currentStep > 0` / Never | Decrements step immediately |
| 974 | Continue / Launch (`LiquidButton`, ids `onb-step-{0,2,4,6,8}-continue`, `onb-step-9-launch`) | `<LiquidButton>` | Bottom nav | Steps `0, 2, 4 (if teamScale), 6, 8, 9` / `400ms` slingshot lock | Advances step or calls `handleLaunchWorkspace` |
| 1019, 1134 | Login with another account | `<button>` | Top Auth Banner | `isAuthenticated` / Never | Calls `onSwitchAccount` or `logout()` |
| 1030, 1145 | Return to Workspace | `<AtriumButton>` | Top Auth Banner | `isAuthenticated` / Never | Calls `onSkipToDashboard` or `onComplete` |
| 1052, 1167 | Progress Dots (`title="Étape 1".."Étape 10"`) | `<button>` (×10) | Top Chrome | Always (`1052` in wide view, `1167` in split) / Never | Direct jump to step `0..9` (`no step validation`) |
| 1083 | View with visual card | `<button>` | Step 9 Wide Header | `currentStep === 9 && step9WideView` | Sets `step9WideView(false)` |
| 1191 | Full screen (4 columns) | `<button>` | Step 9 Split Header | `currentStep === 9 && !step9WideView` | Sets `step9WideView(true)` |
| 2327 | `↺ Replay` | `<button>` | Page Footer | Always / Never | Clears `sessionStorage` key & dispatches `atrium:replayintro` |

### 4.2 Step 0 — Admin Account (`currentStep === 0`)
| Line | Label / Field | Type | Default | Validation |
|---|---|---|---|---|
| 1223 | Continue with Google | `<button>` | — | **Mock simulator** (sets hardcoded Mehdi Samih, jumps to Step 1 in `350ms`); disabled while `isGoogleLoading` |
| 1272 | Full Name (`fullName`) | `<LabelInput>` | `'Mehdi Samih'` | None (`handleLaunchWorkspace` falls back to `'Admin Atrium'` if blank) |
| 1282 | Work Email (`email`) | `<LabelInput type="email">` | `'mehdisamih79@gmail.com'` | None (fallback `'contact@atrium-dz.com'`) |
| 1293 | Secure Password (`password`) | `<LabelInput type="password">` | `'Atrium2026!'` | None (fallback `'Atrium2026!'`) |
| 1307 | Terms of Use & Privacy Policy checkbox (`#terms`) | `<input type="checkbox">` | `true` (`termsAccepted`) | Unchecked state does **not** block advancing or launching |

### 4.3 Step 1 — Operational Frustration (`currentStep === 1`)
- **L1371** `<button>` (6 option cards, `primaryFrustration` default `null`; single click sets selection and auto-advances to Step 2 after `60ms`):
  - `scheduling`: *Chaotic Scheduling & No-Shows*
  - `inventory`: *Inventory Leaks & Stockout*
  - `billing_creep`: *Unbilled Hours & Scope Creep*
  - `postal_payments`: *Payment Delays & Postal CCP*
  - `paper_records`: *Paper Files & Patient Queue*
  - `commercial_invoicing`: *Complex B2B Quotes & BL*

### 4.4 Step 2 — Strategic Goal (`currentStep === 2`)
- **L1472** `<div onClick>` (4 interactive cards, `selectedGoalId` default `null`; clicking card selects goal & auto-advances to Step 3 after `60ms`):
  - `goal_structure_processes`: *Structuring Your Business & Workflows*
  - `goal_connect_team`: *Connecting & Coordinating My Team*
  - `goal_secure_cashflow`: *Securing Cashflow & Daily Revenue*
  - `goal_client_retention`: *Customer Retention & Growth*
- **L1511** `<button>` *Inspect Blueprint* (`e.stopPropagation()` -> opens `FeatureBlueprintModal` for that `goal.id`).

### 4.5 Step 3 — Daily Interaction (`currentStep === 3`)
- **L1595** `<button>` (6 option cards, `dailyWorkflow` default `null`; auto-advances to Step 4 after `60ms`):
  - `walkin_pos`: *Walk-in Counter & Fast POS*
  - `appointment_schedule`: *Reserved Appointments*
  - `membership_turnstile`: *Memberships & Turnstiles*
  - `project_deliverables`: *Retainers & Deliverables*
  - `patient_queue`: *Medical Queue & Patients*
  - `wholesale_dispatch`: *Wholesale Orders & COD*

### 4.6 Step 4 — Business Size & Team Scale (`currentStep === 4`)
- **L1688** `<button data-testid="onb-size-{id}">` (4 cards from `BUSINESS_SIZE_TIERS`: `'solo'`, `'small'`, `'mid'`, `'large'`; default `null`; has `onMouseEnter`, `onFocus`, `onMouseLeave` role-preview handlers + `onClick` auto-advancing to Step 5 after `60ms`).

### 4.7 Step 5 — Payment & Settlement (`currentStep === 5`)
- **L1792** `<button>` (4 cards, `settlementStyle` default `null`; auto-advances to Step 6 after `60ms`):
  - `pos_cash`: *Instant Cash & BaridiMob*
  - `b2b_tva`: *Official B2B Invoices & TVA*
  - `ccp_postal`: *Postal CCP & SFP 01 Slips*
  - `recurring_retainer`: *Installments & Escrows*

### 4.8 Step 6 — Specific Business Domain Catalog (`currentStep === 6`)
- **L1850** `<input type="text">` Catalog search input (`catalogSearchQuery`, default `""`).
- **L1865** `<button>` Clear search (`✕`, visible only when `catalogSearchQuery` non-empty).
- **L1884** `<button>` 17 sector filter pills (`CATALOG_SECTORS`: `'all'` + all 16 `BusinessCategory` keys, default `'all'`).
- **L1935** `<button>` Dismiss Coming Soon notice (`comingSoonNoticeTradeId` non-null).
- **L1958** `<button data-trade-id={trade.id}>` Catalog trade cards (`filteredCatalogTrades.map`; if `isTradeComingSoon`, shows notice banner instead of advancing; otherwise selects trade, sets `manualCategoryOverride`, auto-advances to Step 7 after `120ms`).
- **L2018** `<button>` *Continue with "{catalogSearchQuery}" as custom trade* (visible when search yields 0 matches; creates custom trade mapped to `project_milestone`).

### 4.9 Step 7 — Referral Source (`currentStep === 7`)
- **L2056** `<button>` (11 cards from `REFERRAL_SOURCES`: `instagram`, `tiktok`, `linkedin`, `word_of_mouth`, `google_search`, `ai_assistant`, `youtube`, `facebook`, `news_press`, `events`, `other`; default `null`; auto-advances to Step 8 after `60ms`).

### 4.10 Step 8 — Workspace Identity & Calibration (`currentStep === 8`)
| Line | Label / Field | Type | Location | Default / Options |
|---|---|---|---|---|
| 2111 | Change vertical (`ChevronDown`/`ChevronUp`) | `<button>` | Vertical match banner | Toggles `isOverrideSelectorOpen` popover |
| 2134 | 16 Category Override buttons (`CATEGORY_METADATA` keys) | `<button>` (×16) | Floating popover | Sets `manualCategoryOverride` & closes popover |
| 2161 | Workspace / Business Name (`workspaceName`) | `<LabelInput>` | Form grid | `'Atlas Creative Studio'` (fallback `'Mon Entreprise Atrium'`) |
| 2171 | Contact Phone (`phone`) | `<LabelInput type="tel">` | Form grid | `'+213 550 12 34 56'` |
| 2195 | Headquarters Address (`branchAddress`) | `<LabelInput>` | Address row | `'14 Boulevard Didouche Mourad, Alger'` |
| 2204 | Wilaya (`wilayaCode`) | `<LabelSelect>` | Address row | Default `'16'`; **10 hardcoded options:** `16 · Alger`, `31 · Oran`, `25 · Constantine`, `09 · Blida`, `19 · Sétif`, `06 · Béjaïa`, `23 · Annaba`, `15 · Tizi Ouzou`, `13 · Tlemcen`, `30 · Ouargla` |
| 2270 | Quick Size Switchers (`Solo`, `2–5`, `6–20`, `20+`) | `<button>` (×4) | Size recap bar | Updates `teamScale` inline |

### 4.11 Step 9 — SaaS Plans, Voucher & License Modal (`currentStep === 9` & Modal)
| Line | Label / Control | Type | Visible / Disabled | Options / Behavior |
|---|---|---|---|---|
| 702 | Plan Tier Card (`SUBSCRIPTION_PLANS`: `free`, `starter`, `pro`, `enterprise`) | `<div onClick>` (×4) | Rendered in `renderPlanCards` | Default `null` (launches as `'free'`); sets `selectedPlanTier` & clears `paidVoucherError` |
| 878 | Voucher input (`Voucher (TIER)`) | `<LabelInput>` | Only when `selectedPlanTier` is `'starter'`, `'pro'`, or `'enterprise'` | Auto-uppercased; validated live via `validateVoucherCode` |
| 896 | Request License | `<button>` | Only when paid tier selected | Opens License Request modal (`showLicenseModal = true`) |
| 2379 | Close License Modal (`X`) | `<button>` | Inside License Modal | Closes modal |
| 2434 | Order via WhatsApp | `<a href="https://wa.me/213550123456?...">` | Inside License Modal | External `target="_blank"` WhatsApp message prefilled with tier & `workspaceName` |
| 2449 | `+213 (0) 550 12 34 56` | `<a href="tel:+213550123456">` | Inside License Modal | Telephone dial link |

*(Also supports horizontal touch swipe on mobile `onTouchStart` / `onTouchEnd` L1117–1118 across steps `0–9`, direction-aware for RTL Arabic.)*

---

## 5. Row and Bulk Actions
None (card/grid selection steps only).

---

## 6. Detail Drawers and Inspectors
None.

---

## 7. Modals and Popups
1. **`FeatureBlueprintModal` (`PowerOnboardingScreen.tsx:2339-2349`, `src/components/modals/FeatureBlueprintModal.tsx`):**
   - Triggered by clicking `"Inspect Blueprint"` on any Step 2 Strategic Goal card.
   - Displays 3 concrete numbered platform mechanisms (`BLUEPRINTS[goalId]`), 1 quantifiable KPI result card, and 2 actions: `"Close"` and `"Apply & Continue"` (sets `selectedGoalId`, closes modal, advances to Step 3).
2. **Commercial License & Voucher Request Modal (`PowerOnboardingScreen.tsx:2352-2465`):**
   - Triggered by clicking `"Request License"` in Step 9 (`paid tier` selected).
   - Displays selected tier recap (`tier`, DZD one-time price), 4 static Algerian payment options (`CCP / SFP 01`, `BNA/BEA/CPA`, `BaridiMob`, `Office Cash`), WhatsApp external link, tel link, and Close button.
3. **Coming Soon Specialty Notice (`L1901-1945`):**
   - Inline amber banner rendered above the catalog grid when clicking a coming-soon trade; shows `comingSoonReason` & `pendingCapabilities` and Dismiss `✕`. (Also triggered from `handleLaunchWorkspace` with redirect back to Step 6, and `store.completeOnboarding` shows an error toast `'This specialized trade is coming soon.'` via `showToast` at `store.ts:19512-19520`.)
4. **Unused state variable:** `testVoucherCopied` (`L356`) is initialized to `false` and never read or displayed in UI.

---

## 8. Print and Export
None.

---

## 9. States
- **Loading:** `isGoogleLoading` shows spinner in Google button (`L1231-1232`).
- **Empty:** Catalog search with 0 matching trades renders dashed empty container with `"Continue with '{query}' as custom trade"` fallback (`L2005-2040`).
- **Error:** `paidVoucherError` state is set on `isTradeComingSoon` launch (`L533`), though note `paidVoucherError` text is **not rendered** in JSX anywhere in `PowerOnboardingScreen.tsx` (only `comingSoonNoticeTradeId` renders in Step 6, and `voucherValidation` itself displays no error banner for invalid voucher codes!).
- **Offline:** Entire wizard completes offline via `completeOnboarding` (`store.ts:19507`) into `localStorage` (`atrium_erp_desktop_v2`); optional `tenantService.onboardOwnerAccount` & `configService` sync only run `if (isSupabaseConfigured())` (`store.ts:19696-19723`).
- **Viewport height adaptation:** `isCompactHeight` (`<740px`) reduces `LabelInput`/`LabelSelect` height to `36px`; `isTightHeight` (`<630px`) hides subtitles, card descriptions, Step 4 role strip, Step 9 `"• lifetime"` & tier descriptions, and caps plan feature bullets to 2 (`L310-311,686`).

---

## 10. Role Differences
- Pre-auth: Runs without an active role; creates `Owner` (`roleRank: 8`, hardcoded `pinCode: '1234'`, `allowedModules: ['all']`) upon launch (`store.ts:19603-19619`).
- Authenticated user re-opening onboarding (`isAuthenticated === true`): Sees top `"Signed in as {fullName} | Login with another account | Return to Workspace"` banner on all steps (`L1007,1123`).

---

## 11. Vocabulary & Localization
- **`0` `t()` translation calls:** Confirmed by AST extraction (`g0_onboarding.json`). All EN/FR/AR copy inside `PowerOnboardingScreen.tsx` and `FeatureBlueprintModal.tsx` is written as inline `isAr ? ... : isFr ? ... : ...` ternaries or trilingual object literals (`SUBSCRIPTION_PLANS`, `REFERRAL_SOURCES`, `CATALOG_SECTORS`, `BLUEPRINTS`).
- **Hardcoded single-language strings:**
  - `title={`Étape ${idx + 1}`}` on all 20 step indicator buttons (`L1056,1171`) — French only even in EN/AR.
  - `% Match` badge (`L2109`) — English only.
  - `↺ Replay` button (`L2334`) — English only.
  - `OnboardingShowcaseCard.tsx`: all 4 `alt` texts (`L14,19,24,29`) are hardcoded in French.
  - `PowerOnboardingScreen.tsx` Step 8 quick size badge `'Solo'` (`L2281`).
  - `completeOnboarding` fallbacks in `store.ts`: `'Main Facility'` (`L19554`), `'Mon Entreprise Atrium'` / `'Siège Principal'` (`PowerOnboardingScreen.tsx:545-546`).

---

## 12. Control Effects & Persistence Classification
| Control Group | Effect Type | Persistence & Marker | Evidence |
|---|---|---|---|
| `Step 0` Google Button (`handleGoogleLogin`) | Navigation / UI state | **`MOCK`** (hardcodes Mehdi Samih, no `authService` call, advances step) | `PowerOnboardingScreen.tsx:360-366` |
| `Step 0` FullName, Email, Password (`L1272-1293`) | UI state -> Batch create | **`LOCAL-ONLY`** (persisted on final Launch into `localStorage` via `completeOnboarding`) | `PowerOnboardingScreen.tsx:553-555`, `store.ts:19529-19694` |
| `Step 0` Terms checkbox (`#terms`, `L1307`) | UI state | **`UI-ONLY`** (`termsAccepted` never validated or persisted) | `PowerOnboardingScreen.tsx:346,1307-1311` |
| `Step 1..7` Selection Cards & Search/Filters | UI state -> Launch config | `UI-ONLY` until Step 9 Launch; `Step 1,2,3,5,7` context saved in `onboardingContext` | `PowerOnboardingScreen.tsx:565-574` |
| `Step 2` Inspect Blueprint (`L1511`) + `FeatureBlueprintModal` | UI state | `UI-ONLY` (`Apply & Continue` selects `goalId` & advances to Step 3) | `PowerOnboardingScreen.tsx:418-427,2339-2349` |
| `Step 4` Team Scale & `Step 8` Size Buttons | UI state -> Role/config seed | `LOCAL-ONLY` (generates `businessConfig` & starter seed on Launch) | `PowerOnboardingScreen.tsx:569`, `store.ts:19622-19650` |
| `Step 6` Trade Catalog & `Step 8` Override / Identity Fields | UI state -> Tenant/Business/Branch create | `LOCAL-ONLY` (offline) / `REAL` (when `isSupabaseConfigured()` RPC runs) | `store.ts:19507-19725` |
| `Step 9` Plan Cards & Voucher (`L702,878`) | UI state -> Subscription object | `LOCAL-ONLY` (or `REAL` voucher string passed to `onboardOwnerAccount` if Supabase configured) | `store.ts:19563-19601,19705` |
| `Step 9` Launch Workspace (`onb-step-9-launch`) | Data change / Navigation | `LOCAL-ONLY` + conditional `REAL` Supabase RPC + sets `atrium_has_onboarded_v1='true'` | `store.ts:19507-19725`, `App.tsx:2313-2322` |
| `License Modal` WhatsApp / Phone links (`L2434,2449`) | Navigation (External) | `REAL` external `wa.me` / `tel:` URI | `PowerOnboardingScreen.tsx:2434-2459` |
| `Footer` Replay (`L2327`) | UI state / Animation | `UI-ONLY` (clears `sessionStorage`, dispatches `atrium:replayintro`) | `PowerOnboardingScreen.tsx:229-236` |
| Top Banner `Login with another account` / `Return to Workspace` | Data change / Navigation | `LOCAL-ONLY` (`logout()` / `onSkipToDashboard()`) | `PowerOnboardingScreen.tsx:1019-1037,1134-1157` |

---

## 13. Observations (Evaluation Only)
- **Step 0 Google SSO is a mock stub (`PowerOnboardingScreen.tsx:360-366`):** Unlike `LoginScreen.tsx` (which invokes `authService.signInWithGoogle()`), Step 0's `"Continue with Google"` button synchronously populates `'Mehdi Samih'` / `'mehdisamih79@gmail.com'` and advances to Step 1.
- **Unenforced validation & terms checkbox:** Clicking any top progress dot (`L1052,1167`) or `"Continue"` button (`L916-953`) skips required identity fields, unaccepted terms (`termsAccepted = false`), and unselected steps without warning; defaults silently substitute fallback values at launch (`L545-561`).
- **Pre-filled demo identity:** `fullName`, `email`, `password`, `workspaceName`, `phone`, and `branchAddress` initialize with hardcoded personal/demo data (`Mehdi Samih`, `Atrium2026!`, `Atlas Creative Studio`) instead of empty inputs, and `completeOnboarding` hardcodes new Owner PIN `'1234'` (`store.ts:19616`).
- **Only 10 of 58 Algerian Wilayas:** `LabelSelect` in Step 8 (`L2211-2222`) hardcodes 10 wilaya codes instead of Algeria's full 58-wilaya list.
- **Dead error & copy states:** `paidVoucherError` (`L357,533`) and `testVoucherCopied` (`L356`) are written but never rendered in JSX; invalid voucher codes typed into Step 9 (`L878`) show no inline validation message and silently fall back to 14-day trial (`L549-550`).
- **Unused/duplicate `title="Étape ${idx + 1}"` localization defect:** Both step-dot strips hardcode French tooltip text `'Étape X'` in English and Arabic locales (`L1056,1171`).
- **Two `t()` divergence tracks:** Onboarding uses 100% inline ternaries (`0` `t()` calls) while `LoginScreen`/`FastSwitchModal` partly use `src/utils/locales/*.json`.
