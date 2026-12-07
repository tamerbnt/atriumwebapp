# Screen Sheet — `membership_session`: Members Directory & Inspector (`members`)

## 1. Header
- **Category:** `membership_session` (`CONFIRMED`: `src/components/screens/membership/MembershipMembersView.tsx:145`, `MemberSlideOverInspector.tsx:91`).
- **Roles:** Allowed in `roleCatalog.ts:202-307` for `owner`, `front_desk`, `coach`, `club_manager`, `cashier_shop`, `branch_manager` (omitted for `hq_auditor`; `App.tsx:2045` also allows `'staff'`).
- **Route / Screen Key:** `members` (`CONFIRMED`: `src/App.tsx:2063-2069`).
- **Files:**
  - `src/components/screens/membership/MembershipMembersView.tsx` (`2198L`; `13` direct AST interactive nodes)
  - `src/components/screens/membership/MemberSlideOverInspector.tsx` (`1553L`; `28` direct AST interactive nodes)
- **How Reached:** Sidebar `'Members'`, Home `gym-members` / `gym-members-main`, Quick Action `'New member'`, or Command Palette (`members`).
- **What It Is For (1 line):** Member directory with multi-dimensional filtering, CSV import/export, CR80 Smart Pass QR/NFC badge issuance, auto-renewal batch runner, and an animated binder inspector for lifecycle mutations (freeze, plan switch, session refund, billing, CRM 360).

---

## 2. Layout
- **Directory Screen (`MembershipMembersView.tsx`):**
  1. Hidden `<input type="file" accept=".csv,text/csv">` for EmptyState CSV import (`L1597`).
  2. `ScreenHeaderBar` (`L1604`): Title `terminology.members` + `+ Add Member` CTA (`onAddMember`).
  3. `ScreenKpiBanner` (`L1615`): `3` KPI cards: Active Base (click toggles `'Active'`), Renewal & Retention Alert `<14d` (click toggles `'Expiring'`), Dark Card `Monthly Inflow` (`displayMembers.length`).
  4. `ScreenPod` (`L1688`): `ScreenCollectionToolbar` (Search, Quick Status `All`/`Active`/`Expiring`, Advanced Filter Popover trigger, List/Grid toggle, CSV Export, plus `extraTrailingControls` button `Auto-Renewals` with badge count) -> `KineticCollectionStage<Member>` (2-phase RAF mount).
  5. Floating/Overlay Layers: `KineticFilterModal`, `MemberSlideOverInspector`, `KineticFloatingBulkBar` (`Renew`, `CR80 Badges`, `Archive`, Export, Delete), dead `AppointmentModal`, `Auto-Renewals & Expiry Reminders` Modal (`L1875`), `Renew Subscription` Payment & Rewards Modal (`L2043`), and `ClientSmartPassModal` (`L2160`).
- **Inspector (`MemberSlideOverInspector.tsx`):**
  Floating right-anchored card drawer (`L626`) with avatar initials, plan/branch/status pills, `RFID-...` ID, Prev/Next/Close header buttons, `BinderTabs` (`Overview`, `Access`, `Billing`, optional `CRM` when `isPhase2_5Enabled()`), floating `Hold to delete` pill button (`L735`), and child lifecycle/billing modals.

---

## 3. Data Shown
- **Directory Selectors (`L146-182`):** `members`, `plans`, `branches`, `currentBranch`, `currentBusiness`, `crmCredentials`, `terminology`, `selectedMember`, `isDetailOpen`, sync flags, `crmPartyLinks`.
- **Expiring Window Conflict (`CONFIRMED`):**
  - Directory KPI & filter (`L477, 578`) use **`14` days** (`daysRemaining <= 14`) — ignoring `categorySettings.rfidExpiryWarningDays` (`5`).
  - Auto-renewal modal (`L277, 1998`) uses hardcoded `leadDays: 7`.
- **Row Data (`L389-425`):** Balance displayed in `DZD` (`Math.round(member.balance) DZD`); fallback `remainingSessions ?? 24`.
- **Inspector Data (`MemberSlideOverInspector.tsx:131-203`):** `memberCheckIns`, `memberFreezeLogs`, `sales`, `plans`, `unifiedDocuments`, `businessConfig`, `taxContext`. Billing tab displays **both** `UnifiedDocument` records (`L303-348`, converted via `centimesToDzd`) and legacy `sales` (`L349-385`), plus `<EntityAttachmentsPod entityType="gym_member" />` (`L403`).

---

## 4. Controls (`13` Directory + `28` Inspector = `41` Direct AST Interactive Nodes — Reconciled)

### A. Directory Controls (`MembershipMembersView.tsx` — `13` Nodes)
| # | Line | Control | Type | Visible / Disabled | Effect |
|---|---|---|---|---|---|
| 1 | `L1597` | CSV File picker `<input type="file">` | Hidden file input | Invoked from EmptyState `importFile` | Parses CSV (`cardId, fullName, phone, planName`), calls `addMemberAction` per valid row (`REAL`). |
| 2 | `L1729` | `'Auto-Renewals'` (`members-autorenew-alerts-btn`) | `button` | Always in toolbar | Opens Auto-Renewals & Expiry Reminders modal (`UI-ONLY`). |
| 3 | `L1914` | Auto-Renew Modal Close `X` | `button` | When `isAutoRenewModalOpen` | Closes modal (`UI-ONLY`). |
| 4 | `L1960` | `'Send Expiry Reminders'` (`members-send-expiry-reminders-btn`) | `Button` | Inside Auto-Renew modal | Calls `runReminderEngineScan` + shows toast (`REAL`). |
| 5 | `L1991` | `'Run Auto-Renewals'` (`members-run-autorenew-btn`) | `Button` | Disabled if `autoRenewalCandidates.length === 0` | Calls `runAutoRenewalsForEligibleMembers(7)` + toast + closes modal (`REAL`). |
| 6 | `L2060` | Renew Modal Close `X` | `button` | When `renewTargetMember` set | Closes renew payment modal (`UI-ONLY`). |
| 7 | `L2103` | `'Payment Method'` `<select>` | Native select | Visible if `netRenewalDzd > 0` | Updates `renewPaymentMethod` (`UI-ONLY`). |
| 8–11 | `L2108-2111` | `<option>` items: `cash`, `baridimob`, `cib`, `bank_transfer` | `<option>` (4) | Inside payment select | Selectable options. |
| 12 | `L2117` | Renew Modal `'Cancel'` | `Button` | When `renewTargetMember` | Closes modal (`UI-ONLY`). |
| 13 | `L2120` | Renew Modal `'Confirm Renewal'` | `Button` | When `renewTargetMember` | Calls `renewMemberSubscription(id, { paymentMethod, rewardRedemption })` + closes modal (`REAL`). |

### B. Inspector Controls (`MemberSlideOverInspector.tsx` — `28` Nodes)
| # | Line | Control | Tab / Location | Effect |
|---|---|---|---|---|
| 1 | `L682` | `'Previous member'` `button` | Header (disabled if `!hasPrev`) | Calls `handleStep(-1)` (`UI-ONLY`). |
| 2 | `L693` | `'Next member'` `button` | Header (disabled if `!hasNext`) | Calls `handleStep(1)` (`UI-ONLY`). |
| 3 | `L704` | `'Close drawer'` `button` | Header | Calls `onClose()` (`UI-ONLY`). |
| 4 | `L720` | `BinderTabs` | Drawer nav | Switches `'overview' | 'access' | 'billing' | 'crm360'` (`UI-ONLY`). |
| 5 | `L735` | `'Hold to delete'` spring pill | Floating FAB | Hold spring (`>= 0.96`) or keyboard Enter calls `onDelete(activeMember)` + `onClose()` (`REAL`). |
| 6 | `L812` | Quick Action `'Check in'` | `overview` | Calls `onCheckIn` -> `checkInMemberAction(m.id)` (`REAL`). |
| 7 | `L826` | Quick Action `'Edit'` | `overview` | Calls `onEdit(m)` -> opens parent Member edit modal (`UI-ONLY`). |
| 8 | `L840` | Quick Action `'Block card'` / `'Unblock card'` | `overview` | Calls `onToggleBlock` -> updates `status` & `isBlocked` (`REAL`). |
| 9 | `L858` | Quick Action `'Renew plan'` | `overview` | **Divergent handler (`L918`):** Directly adds `+30d`/`+90d` via `updateMember` with NO payment/receipt/rewards (`REAL`). |
| 10 | `L873` | Quick Action `'Freeze'` / `'Resume'` (`member-freeze-trigger`) | `overview` | Opens `MemberFreezeModal` (`UI-ONLY`). |
| 11 | `L896` | Quick Action `'Switch plan'` (`member-switch-plan-trigger`) | `overview` | Opens `MemberPlanSwitchModal` (`UI-ONLY`). |
| 12 | `L911` | Quick Action `'Refund'` (`member-refund-sessions-trigger`) | `overview` | Opens `MemberSessionRefundModal` (`UI-ONLY`). |
| 13 | `L926` | Quick Action `'QR Pass'` (`member-qr-pass-trigger`) | `overview` | Opens `MemberQrPassModal` (`UI-ONLY`). |
| 14 | `L1008` | Copy phone icon `button` | `overview` | Copies `memberPhone` + toast (`UI-ONLY`). |
| 15 | `L1029` | Copy email icon `button` | `overview` | Copies `memberEmail` + toast (`UI-ONLY`). |
| 16 | `L1053` | `'Auto-renew subscription'` switch (`member-autorenew-toggle`) | `overview` | Calls `toggleMemberAutoRenew(id)` + toast (`REAL`). |
| 17 | `L1083` | `'Family ID'` `LabelInput` | `overview` | Sets `familyGroupInput` (`UI-ONLY`). |
| 18 | `L1092` | `'Family role'` `<select>` | `overview` | Sets `familyRoleInput` (`UI-ONLY`). |
| 19–20 | `L1098-1099` | `<option>` (`primary`, `dependent`) (2) | `overview` | Options for family role. |
| 21 | `L1101` | Family `'Save'` `Button` | `overview` | Calls `updateMemberFamilyGroup(id, code, role)` + toast (`REAL`). |
| 22 | `L1126` | `'Staff Notes'` `LabelTextarea` | `overview` | Saves `notes` on `onBlur` via `updateMember` (`REAL`). |
| 23 | `L1166` | `'Show QR Pass'` `Button` | `access` | Opens `MemberQrPassModal` (`UI-ONLY`). |
| 24 | `L1176` | `'Block card'` / `'Unblock card'` `Button` | `access` | Calls `onToggleBlock` (`REAL`). |
| 25 | `L1251` | `'Record check-in'` `Button` | `access` (if check-ins exist) | Calls `onCheckIn` (`REAL`). |
| 26 | `L1279` | `'Collect balance'` (`member-3-1-collect-btn`) | `billing` (disabled if `!isPhase2_5Enabled()`) | Opens `UnifiedPaymentModal` (`UI-ONLY`). |
| 27 | `L1303` | `'New'` invoice (`member-3-2-new-invoice-btn`) | `billing` (disabled if `!isPhase2_5Enabled()`) | Opens `UnifiedInvoiceComposerModal` (`UI-ONLY`). |
| 28 | `L1353` | Print invoice icon `button` | `billing` unified doc row | Sets `printUnifiedDoc(doc)` opening `UnifiedInvoicePrintModal` (`PRINT` modal). |

---

## 5. Row & Bulk Actions, Filter Modal, Exports
- **Row Fan Actions (`L1100-1129`):** `Smart Pass` (opens `ClientSmartPassModal`), `Modifier` *(hardcoded FR)*, `Contacter` (`mailto:` link or toast, *hardcoded FR*), `Supprimer` (*hardcoded FR*).
- **Row Detail Actions (`L1131-1186`):** `Ouvrir fiche`, `Smart Pass QR/NFC`, `Modifier`, `Facturation` (opens Inspector on `'billing'` tab), `Renouveler` (opens payment+rewards modal `L2043`), `Geler`/`Débloquer`, `Supprimer` — **all 7 labels hardcoded French**!
- **Floating Bulk Bar (`L1361-1383`):** `Renew` (+30d direct mutation via `runUndoBatch`, bypasses payment/rewards modal), `CR80 Badges` (batch `ClientSmartPassModal`), `Archive` (sets `status: 'Suspended'` via `runUndoBatch`), Export CSV, Bulk Delete (`runUndoBatch`).
- **Filter Modal (`L1197-1289`):** Branch tiles, Gender segmented (`All`, `Male`, `Female`, `Other`), Age Groups tiles (`<18`, `18-25`, `26-40`, `41-60`, `>60`), Membership Plan tiles, Extended Account Status segmented (`All`, `Active`, `Expiring`, `Frozen`, `Expired`, `Archived`).
- **CSV Export (`L1024-1064`):** `atrium-members-YYYY-MM-DD.csv` (`11` columns: Name, Card ID, QR Token, RFID UID, NFC UID, Plan, Status, Branch, Phone, Email, Expiration Date). Honors filtered/sorted list (`displayMembers`).

---

## 9. States, 10. Role Differences & 11. Vocabulary
- **Dead / Unreachable Modal (`CONFIRMED`):** `isBookModalOpen` (`L223, 1866-1873`) has zero calls setting it to `true`, leaving `<AppointmentModal>` unreachable.
- **Role Differences (`CONFIRMED`):** Zero internal role restrictions in `MembershipMembersView` or `MemberSlideOverInspector`. Both `'staff'`/`'front_desk'` and `'coach'` (`allowedScreens` includes `'members'`) can bulk delete members, batch auto-renew, refund sessions, freeze/resume, edit plans, collect payments, and issue invoices.
- **Vocabulary Leaks:** `liveRegionText` (`L1697-1703`), `ariaLabel="Adhérents"` (`L1789`), `getFanActions` (`L1109-1126`), `getDetailActions` (`L1137-1185`), and Pin/Unpin toasts (`L850-858`) are hardcoded French. Balance labels hardcode `DZD` (`L413`, Inspector `L1258,1342,1388`, AutoRenew modal `L1940`).

---

## 13. Observations (Evaluation Only)
- **O-MEM-MEM-01 (Three Divergent Renewal Mechanics):**
  1. Row detail `Renouveler` (`L1164`) -> opens `CheckoutRewardsWidget` + Payment Method modal (`L2043`) -> calls `renewMemberSubscription(...)` (creates payment/receipt & deducts rewards).
  2. Inspector Quick Action `Renew plan` (`L918-932`) -> mutates `expirationDate` (+30d or +90d on string check) directly via `updateMember` with zero payment/receipt/rewards.
  3. Bulk Bar `Renew` (`L954-980`) -> blindly adds `+2592e6` (`+30` days) via `updateMember` inside `runUndoBatch` regardless of plan duration or payment (`CONFLICT`).
- **O-MEM-MEM-02 (Unconnected `rfidExpiryWarningDays` & Conflicting `14d` vs `7d` Thresholds):** Directory status filter/KPIs use `14` days (`L477, 578`), Auto-Renewal uses `7` days (`L277, 1998`), Home uses `7` days, and `categorySettings.rfidExpiryWarningDays` (`5`) is never read (`CONFIRMED`).
- **O-MEM-MEM-03 (Dead `<AppointmentModal>`, Missing RBAC, Hardcoded French Actions):** `isBookModalOpen` (`L223, 1866`) can never open. Coaches and staff have full destructive/financial mutations on Members. Fan/detail actions and screen-reader announcements (`liveRegionText`) hardcode French across EN/AR locales.
