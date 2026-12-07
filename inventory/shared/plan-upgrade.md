# Screen Sheet — Plan Entitlements, Desktop Upgrade & Tenant Lifecycle (Group 0)

## 1. Header
- **Category:** Shared across all 16 business categories (`CONFIRMED`: `src/App.tsx:2541-2564`, `src/components/modals/DesktopUpgradeModal.tsx`, `src/components/modals/TenantLifecycleModal.tsx`, `src/utils/membershipUpgradeContext.ts`).
- **Roles:** All authenticated roles can view `DesktopUpgradeModal` on app launch or quota trigger; license voucher redemption and Settings License tab are gated in UI by `canOpenSettings` / owner checks (`SettingsScreen`, `Sidebar`, `TopBar`), while `TenantLifecycleModal` is opened from `TopBar` / `WorkspaceScreen` / `SettingsScreen` / `Branch` switchers (`CONFIRMED`: `src/services/store.ts:4378-4420`).
- **Route / Screen Key:** Global overlay modals mounted in `src/App.tsx` (`isDesktopUpgradeModalOpen`, `isVoucherModalOpen`, `tenantLifecycleModal.isOpen`), plus Settings `'license'` tab (`SettingsScreen.tsx:2038-2124`).
- **Files:**
  - `src/components/modals/DesktopUpgradeModal.tsx` (`748` lines; `13` AST interactive nodes)
  - `src/components/modals/TenantLifecycleModal.tsx` (`991` lines; `46` AST interactive nodes)
  - `src/utils/membershipUpgradeContext.ts` (`750` lines; pure context/quota/app-open evaluator)
  - *Cross-referenced files already/separately indexed:* `src/components/modals/VoucherModal.tsx` (`185` lines; indexed in `g0_modals.json`), `src/components/screens/SettingsScreen.tsx` (`license` tab; already in `g0_settings.json`), `src/components/common/V7MembershipArtwork.tsx`.
- **How Reached:**
  1. **App-open auto-trigger (`App.tsx:885-955`, `membershipUpgradeContext.ts:719-749`):** Fires automatically after authentication & onboarding tour completion if plan is not perpetual `Enterprise`.
  2. **Quota gate triggers (`store.ts:18103,18173,18190,18355,18973,19007,19058`):** Adding staff/business/branch/device or restoring an archived entity above plan quota opens `DesktopUpgradeModal` with reason `'staff_limit' | 'business_limit' | 'branch_limit' | 'device_limit'`.
  3. **Manual triggers:** Sidebar membership badge (`Sidebar.tsx`), TopBar voucher/upgrade icon, Settings `'license'` tab (`'Get Desktop'` / `'Redeem Key'`), or `TenantLifecycleModal` `'Upgrade'` banner button (`L481`).
  4. **Tenant Lifecycle triggers:** TopBar workspace actions / `SettingsScreen` (`openTenantLifecycleModalAction({ mode })`).
- **What It Is For (1 line):** Dynamic subscription/tier upsell, 20-character lifetime voucher activation, desktop installer/backup handoff, and plan-quota-enforced multi-business / multi-branch creation, editing, soft-archiving, permanent deletion, and restoration.

---

## 2. Layout
1. **`DesktopUpgradeModal.tsx` (`KineticModalShell`, dark `#100D0B` theme, max-width `460px` collapsed -> `560px` when drawer open):**
   - Top-right/left circular Close (`×`) button (`40×40px`).
   - Top Artwork Band (`V7ModalHaloArtwork`, `h-[228px]`/`256px`).
   - Centered Stack: Accent headline (`ATRIUM {STARTER|PRO|ENTERPRISE}`), contextual 1-sentence copy (`ctx.sentence`), Soft Glow Primary CTA (`ctx.primaryCtaLabel`), and Quiet Secondary Toggle (`ctx.secondaryLinkLabel` with `ChevronDown`).
   - Expandable Inline Drawer (`isDrawerOpen`, `L401-740`):
     - Live Membership & Quota Strip (`Businesses`, `Branches`, `Devices`, `Staff` `used/max` or `used/∞`, highlighted amber near limit / red at limit).
     - Interactive 3-Plan Tier Tablist (`Starter` | `Pro` | `Enterprise`) + Selected Tier Unlock Card (`tagLine` + 3 `unlockBullets`).
     - 20-Character Voucher Redemption Form (`'Full window'` link to `VoucherModal`, uppercase input, `'Activate'` submit, 3 clickable sample-key helpers `'Starter · Pro · Enterprise'`, inline result alert).
     - Collapsible Desktop App & Cloud Sync Accordion (`showDesktopTools`): `'Windows (.exe)'` + `'macOS (.dmg)'` download buttons + instant `'JSON'` local backup export button.
2. **`TenantLifecycleModal.tsx` (`Modal`, `maxWidth="lg"`, 6 modes + post-create prompt):**
   - **`createdPrompt` view (`L495-536`):** Success card + `'Stay in current workspace'` + `'Switch to new business/branch'`.
   - **`create_business` (`L537-623`):** Business Quota Banner (with `'Upgrade'` button if blocked) + Business Name* + Category `<LabelSelect>` (16 categories) + Fiscal/Capacity preview strip (`currency · TVA %`, `Capacity unit`) + Main Branch Name & Code + City/Address & Phone + Error + Cancel/Create.
   - **`edit_business` (`L624-662`):** Legal Name*, Display Name, Address, Phone, Cancel/Save.
   - **`create_branch` (`L663-759`):** Branch Quota Banner + Parent Business*, Branch Name*, Branch Code* (`BR-01`), Operational Status (`active|ramping|paused`), Dynamic Capacity Count (unit from category), Address, Phone, Optional `'Clone Plans / Settings From'` sibling selector, Cancel/Add Branch.
   - **`edit_branch` (`L760-822`):** Name*, Code*, Operational Status, Capacity Count, Phone, Address, optional `'Promote as Main Branch'` `LiveSwitch` (when `!editBranch.isMainBranch`), Cancel/Save Branch.
   - **`delete_or_archive` (`L823-930`):** Pre-flight Safety Inspection card -> 4-tile impact count grid (`Invoices / Sales`, `Customers`, `Staff`, `Stock Lots`) -> blocker banner (only active business / only active branch / main branch with siblings) or lock notice (`hasRecords`) or exact-name Confirmation input (`canHardDelete`) -> Cancel / `'Soft-Archive'` / `'Delete Permanently'`.
   - **`restore_archived` (`L931-986`):** Lists `archivedBusinesses` and `archivedBranches` with per-row `'Restore'` buttons (or empty message).

---

## 3. Data Shown
- **Tier Catalog (`membershipUpgradeContext.ts:99-169`):**
  - `Free Web`: default fallback (`1` business, `1` branch, `1` device, `5` staff).
  - `Starter`: `1` business, `2` branches, `2` devices, `10` staff (`sampleVoucher: ATR-STARTER-LIFE-A1B2-C3D4`).
  - `Pro`: `3` businesses, `5` branches, `5` devices, `999` (unlimited) staff (`sampleVoucher: ATR-PRO-LIFE-E5F6-G7H8`).
  - `Enterprise`: `999` (unlimited) businesses, branches, devices, staff (`sampleVoucher: ATR-ENTERPRISE-LIFE-9988-7766`).
- **Quotas (`buildQuotaMetrics`, `L187-224`):** Live counts from `businesses.length`, `branches.length`, `devices.length`, active non-deleted `staff.length` vs `subscription.plan`.
- **Deletion Impact (`TenantLifecycleModal.tsx:241,843-860`):** Async result of `inspectTenantDeletionImpact(entityType, entityId)` showing `documents`, `customers`, `staff`, `stockLots`, and safety flags (`isOnlyActiveBusiness`, `isOnlyActiveBranch`, `isMainBranchWithSiblings`, `hasRecords`, `canArchive`, `canHardDelete`).

---

## 4. Controls
*(All 59 AST-extracted interactive controls — `13` in `DesktopUpgradeModal.tsx` and `46` in `TenantLifecycleModal.tsx` — are indexed in `inventory/elements.csv` under `G0-UPG-*` and `G0-TEN-*` with `unreconciled=0`.)*

### 4A. `DesktopUpgradeModal.tsx` (`13` AST nodes)
1. Close (`×`) icon button (`L313`) -> `onClose()`
2. Primary Soft-Glow CTA button (`L368`, dynamic label `'Upgrade to Pro'` / `'Activate License Key'` / `'Manage Devices & Sync'`) -> expands drawer (`setIsDrawerOpen(true)` and opens desktop tools if top tier)
3. Secondary link button (`L385`, `'View plans & redeem voucher'` / `'Switch key or download Desktop'`) -> toggles `isDrawerOpen`
4. Plan Tier Tabs (`L454` map across `['starter','pro','enterprise']`, `role="tab"`) -> `setSelectedTier(tierKey)`
5. Voucher `<form>` (`L532`) -> `handleRedeemSubmit`
6. `'Full window'` button (`L548`, when `onOpenVoucherModal` passed) -> closes modal & calls `onOpenVoucherModal()`
7. Voucher `<input type="text">` (`L566`) -> uppercases input & clears status
8. `'Activate'` submit button (`L580`, disabled when `!voucherCode.trim()`) -> validates with `validateVoucherCode` & calls `redeemVoucher`
9. Sample key quick-fill buttons (`L611` map across 3 tiers) -> sets `selectedTier` and fills `voucherCode` with `spec.sampleVoucher`
10. `'Desktop App & Cloud Sync'` accordion button (`L648`) -> toggles `showDesktopTools`
11. `'Windows (.exe)'` download button (`L674`, disabled while `downloadingPlatform !== null`) -> triggers 900ms delay then downloads JSON manifest (`atrium-desktop-installer-windows.json`)
12. `'macOS (.dmg)'` download button (`L692`, disabled while `downloadingPlatform !== null`) -> triggers 900ms delay then downloads JSON manifest (`atrium-desktop-installer-mac.json`)
13. `'JSON'` quick backup button (`L719`) -> downloads partial store JSON (`members`, `products`, `freelanceClients`, `freelanceInvoices`, `sales`)

### 4B. `TenantLifecycleModal.tsx` (`46` AST nodes across 6 modes)
- **Quota Banner (`renderPlanQuotaBanner`):** `'Upgrade'` `AtriumButton` (`L477`, when `!ent.allowed`) -> closes modal & opens `DesktopUpgradeModal(business_limit | branch_limit)`.
- **Post-Create Prompt:** `'Stay in current workspace'` (`L517`), `'Switch to new business / branch'` (`L523`).
- **`create_business` form (`L538`, 9 nodes):** Business Name* (`L542`), Activity Category* searchable select (16 categories, `L549`), Main Branch Name (`L577`), Main Branch Code (`L583`), City/Address (`L592`), Phone (`L597`), Cancel (`L611`), Create Business (`L614`, disabled when `!bizEntitlement.allowed || !brEntitlement.allowed`).
- **`edit_business` form (`L625`, 7 nodes):** Legal/Business Name* (`L627`), Display Name (`L633`), Address (`L640`), Phone (`L645`), Cancel (`L654`), Save Changes (`L657`).
- **`create_branch` form (`L664`, 11 nodes):** Parent Business* (`L668`), Branch Name* (`L677`), Branch Code* (`L687`), Operational Status (`active|ramping|paused`, `L693`), Capacity Count numeric (`L703`), Address (`L713`), Phone (`L718`), Clone Plans/Settings From (`'Start clean'` or sibling active branches, `L726`), Cancel (`L747`), Add Branch (`L750`, disabled when `!brEntitlement.allowed`).
- **`edit_branch` form (`L761`, 10 nodes):** Branch Name* (`L763`), Branch Code* (`L769`), Operational Status (`L777`), Capacity Count (`L787`), Phone (`L794`), Address (`L800`), `'Promote as Main Branch'` `LiveSwitch` (`L810`, when `!editBranch.isMainBranch`), Cancel (`L815`), Save Branch (`L818`).
- **`delete_or_archive` (`L894-926`, 4 nodes):** Exact Confirmation Name input (`L894`, when `impact.canHardDelete`), Cancel (`L905`), `'Soft-Archive'` (`L909`, when `impact.canArchive`), `'Delete Permanently'` (`L918`, when `impact.canHardDelete`, disabled unless `confirmNameText.trim() === deletionTargetName.trim()`).
- **`restore_archived` (`L949,973`, 2 mapped row controls):** `'Restore'` button per archived business (`L949`) and per archived branch (`L973`).

---

## 5. Row and Bulk Actions
- `DesktopUpgradeModal`: Per-tier tab selection & sample key preset buttons; no bulk actions.
- `TenantLifecycleModal`: `restore_archived` mode renders per-row `'Restore'` actions for archived businesses and branches; no bulk restore.

---

## 6. Detail Drawers and Inspectors
- `DesktopUpgradeModal` includes an internal collapsible accordion drawer (`isDrawerOpen`, `L401-740`) and nested collapsible `'Desktop App & Cloud Sync'` sub-panel (`showDesktopTools`, `L671-738`), rather than `KineticSlideOverInspector`.

---

## 7. Modals and Popups
- `DesktopUpgradeModal` (`KineticModalShell` at `z-[9990]`, scrim `bg-black/72`) can hand off cleanly via `'Full window'` button (`L548`) to `VoucherModal` (see `inventory/shared/modals.md`).
- `TenantLifecycleModal` (`Modal` `maxWidth="lg"`) can close itself and launch `DesktopUpgradeModal` via the quota `'Upgrade'` button (`L481`).
- **Toasts (`store.ts`):**
  - `redeemVoucher`: emits `success` toast `'Perpetual License Active'` with `'Entitlements'` action button navigating to `settings` (`store.ts:19207-19218`).
  - `archiveOrDeleteBusiness` / `archiveOrDeleteBranch` / `restoreTenantEntityAction`: emit bilingual `success` toasts (`store.ts:18950-18958,19042-19050`).

---

## 8. Print and Export
- **Desktop Installer Manifest (`DesktopUpgradeModal.tsx:191-220`):** Clicking `'Windows (.exe)'` or `'macOS (.dmg)'` exports a JSON instruction file `atrium-desktop-installer-{platform}.json` rather than an executable binary.
- **Instant Local JSON Backup (`DesktopUpgradeModal.tsx:222-266`):** Downloads `atrium-{business}-cloud-backup.json` containing **only 5 entity slices** (`members`, `products`, `freelanceClients`, `freelanceInvoices`, `sales`) plus `user`, `business`, `branch` metadata (unlike `SettingsScreen`'s `exportDatabase()` full workspace backup).

---

## 9. States
- **Skeleton (`DesktopUpgradeModal.tsx:323-329`):** When `networkMode === 'force_skeleton'`, renders dark pulsing placeholder blocks instead of modal body.
- **Expired / Grace / Limit Alert State (`membershipUpgradeContext.ts:491-507`):** Switches halo palette to red/amber `alert` theme (`#E8473F`).
- **Pre-flight Deletion Loading (`TenantLifecycleModal.tsx:837-840`):** Shows `'Checking operational records...'` while `inspectTenantDeletionImpact` resolves.
- **Empty Archived Entities (`TenantLifecycleModal.tsx:933-936`):** Shows `'No archived businesses or branches.'`.

---

## 10. Role Differences
- `DesktopUpgradeModal` and `membershipUpgradeContext` do **not** check `effectiveRole` before auto-opening on app launch (`App.tsx:885-955`) or rendering the Voucher Redemption form inside `DesktopUpgradeModal` (`L532-644`), meaning non-owner staff sessions can also see the upgrade prompt and enter a voucher unless otherwise gated at login/role level.
- In contrast, `SettingsScreen` License tab and `TopBar` Voucher shortcuts obey role checks (`canOpenSettings`).

---

## 11. Vocabulary
- **0 `t()` Calls (`CONFIRMED`):** Both `DesktopUpgradeModal.tsx` and `TenantLifecycleModal.tsx` use inline `EN / FR / AR` ternaries (`txt()` helper in `TenantLifecycleModal`).
- **Hardcoded Mixed Strings (`CONFIRMED`):**
  - `DesktopUpgradeModal.tsx:203-208`: Installer JSON instructions array hardcoded in English.
  - `DesktopUpgradeModal.tsx:726`: Button label `'JSON'` (`jsx_text`).
  - `TenantLifecycleModal.tsx:567`: `'· TVA'` hardcoded French tax abbreviation across all 3 languages (e.g., Arabic shows `'العملة الافتراضية: DZD · TVA 19%'`).
  - `TenantLifecycleModal.tsx:587`: Placeholder `'HQ-01'` hardcoded ASCII.

---

## 12. What Each Control Does

| Control | Effect Type | Persistence Classification | Evidence |
|---|---|---|---|
| Plan Tier tabs (`Starter`, `Pro`, `Enterprise`) & sample key presets | UI state | `UI-ONLY` | `DesktopUpgradeModal.tsx:459,613` |
| Voucher Redemption Form (`Activate`) | Data change | `REAL` (updates `globalState.subscription` via `redeemVoucher`, calls `licenseService.redeemVoucher` RPC when Supabase configured) | `DesktopUpgradeModal.tsx:169`, `store.ts:19181-19230` |
| `Windows (.exe)` / `macOS (.dmg)` buttons | Export (`MOCK` installer handoff) | `LOCAL-ONLY` (synthesizes `.json` instruction manifest after 900ms `setTimeout`, not a binary `.exe`/`.dmg`) | `DesktopUpgradeModal.tsx:191-220` |
| `JSON` Backup button in Desktop Tools | Export | `LOCAL-ONLY` (partial 5-slice JSON file download) | `DesktopUpgradeModal.tsx:222-266` |
| `Create Business` / `Edit Business` | Data change | `REAL` (`createBusinessInApp` / `updateBusinessDetails` -> store + quota check + Supabase `tenantService`) | `TenantLifecycleModal.tsx:315,344` |
| `Add Branch` / `Edit Branch` | Data change | `REAL` (`createBranchInApp` / `updateBranchDetails` -> store + optional settings clone + Supabase `tenantService`) | `TenantLifecycleModal.tsx:363,397` |
| `Soft-Archive` / `Delete Permanently` | Data change | `REAL` (`archiveOrDeleteBusiness` / `archiveOrDeleteBranch` after `inspectTenantDeletionImpact` safety check) | `TenantLifecycleModal.tsx:445-448` |
| `Restore` (archived business/branch) | Data change | `REAL` (`restoreTenantEntity` -> re-checks plan quota, restores store + `tenantService.restoreEntity`) | `TenantLifecycleModal.tsx:953,977`, `store.ts:18962-19052` |

---

## 13. Observations (Evaluation Only)
- **O-UPG-01 (`Windows (.exe)` & `macOS (.dmg)` Buttons Download `.json` Manifests):** Both platform installer buttons in `DesktopUpgradeModal.tsx:191-220` wait `900ms` and trigger a browser download of `atrium-desktop-installer-${platform}.json` containing plain-text instructions rather than downloading a desktop installer binary (`MOCK` download behavior).
- **O-UPG-02 (Partial vs Full JSON Backup Inconsistency):** `DesktopUpgradeModal.tsx:222-243` (`handleExportDataBackup`) exports only 5 slices (`members`, `products`, `freelanceClients`, `freelanceInvoices`, `sales`) which cannot be restored via `SettingsScreen`'s `validateBackupSnapshot`/`importDatabase` (because `validateBackupSnapshot` requires root `account`, `businesses`, and `branches` keys, `store.ts:8355-8363`). Meanwhile, `SettingsScreen` exports the full multi-vertical workspace state (`exportDatabase`).
- **O-UPG-03 (Unauthenticated/Non-Owner Auto-Open & Sample Keys Visible in Production Modal):** `App.tsx:885-955` auto-opens `DesktopUpgradeModal` for any role (except perpetual Enterprise), and `DesktopUpgradeModal.tsx:606-625` plus `VoucherModal.tsx:31-44` expose clickable 20-character sample license keys (`ATR-STARTER-LIFE-A1B2-C3D4`, `ATR-PRO-LIFE-E5F6-G7H8`, `ATR-ENTERPRISE-LIFE-9988-7766`) that immediately elevate `globalState.subscription` (`store.ts:19181-19205`) client-side even when offline/unconfigured.
- **O-UPG-04 (Hardcoded `'TVA'` Tax Label in Non-French Locales):** `TenantLifecycleModal.tsx:567` renders literal `'· TVA'` in both English and Arabic UI.
