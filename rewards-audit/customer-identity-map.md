# Customer Identity Map & Slide-In CRM Drawer Audit

**Audit Rule:** Every claim is tagged `CONFIRMED` (with file path & symbol), `UNKNOWN`, or `CONFLICT`.

## 1. Per-Category Customer Entity Inventory

| Category | Primary Vertical Entity & Table | Linked via `CrmPartyLink`? | `Customer360Panel` Mounted? | Client-Side Storage Reality |
|---|---|---|---|---|
| `membership_session` | `Member` (`members` / `gym_members`) | `CONFIRMED` (`entityType='member'`) | `CONFIRMED` (`MemberSlideOverInspector.tsx:1433`) | `globalState.members` |
| `appointment_service` | `Member` (`salon_clients` / `members`) | `CONFIRMED` (`entityType='member'` or `'appointment_client'`) | `CONFIRMED` (`AppointmentClientsView.tsx:1004`) | `globalState.members` |
| `pos_inventory` | **SPLIT (`CONFLICT`):** `VerticalClientRecord` (`pos_customers`) in `PosClientsView`, vs `Member` (`globalState.members`) in `PosRegisterView` | `CONFIRMED` (`entityType='pos_customer'` in ClientsView) | `CONFIRMED` (`VerticalClientsWorkspace.tsx:2199`) | `PosClientsView` uses `verticalClientsService`; `PosRegisterView.tsx:488` reads `members` |
| `project_milestone` | `PMClient` + `VerticalClientRecord` (`pm_clients`) | `CONFIRMED` (`entityType='pm_client'`) | `CONFIRMED` (`VerticalClientsWorkspace.tsx:2199`) | `globalState` + `verticalClientsService` |
| `rental_booking` | `RentalRenter` (`rental_renters`) | `CONFIRMED` (`entityType='renter'`) | `CONFIRMED` (`VenueRentersView.tsx:908`) | `globalState.rentalRenters` |
| `education_cohort` | `EduStudent` (`edu_students`) | `CONFIRMED` (`entityType='student'`) | `CONFIRMED` (`EducationStudentsView.tsx:1108`) | `globalState.eduStudents` |
| `freelance_solo` | `FreelanceClient` (`freelance_clients`) | `CONFIRMED` (`entityType='freelance_client'`) | `CONFIRMED` (`FreelanceClientsView.tsx:1191`) | `globalState.freelanceClients` |
| `trading_commercial` | `B2bClient` (`b2b_clients`) | `CONFIRMED` (`entityType='b2b_client'`) | `CONFIRMED` (`TradingDirectoryView.tsx:1168`) | `globalState.b2bClients` |
| `medical_clinic` | `MedicalPatient` (`medical_patients`) | `CONFIRMED` (`entityType='patient'`) | `CONFIRMED` (`MedicalPatientsView.tsx:927`) | `medicalData.ts` localStorage + `medicalService` |
| `auto_garage` | `VerticalClientRecord` (`garage_clients`) | `CONFIRMED` (`entityType='garage_client'`) | `CONFIRMED` (`VerticalClientsWorkspace.tsx:2199`) | `verticalClientsService` + plaintext `garageOrders.clientName` |
| `real_estate` | `VerticalClientRecord` (`re_clients`) | `CONFIRMED` (`entityType='re_client'`) | `CONFIRMED` (`VerticalClientsWorkspace.tsx:2199`) | `verticalClientsService` + plaintext `reLeases.tenantName` |
| `manufacturing_production` | `VerticalClientRecord` (`mfg_clients`) | `CONFIRMED` (`entityType='mfg_client'`) | `CONFIRMED` (`VerticalClientsWorkspace.tsx:2199`) | `verticalClientsService` + plaintext `mfgOrders.clientName` |
| `legal_accounting` | `VerticalClientRecord` (`legal_clients`) | `CONFIRMED` (`entityType='legal_client'`) | `CONFIRMED` (`VerticalClientsWorkspace.tsx:2199`) | `verticalClientsService` + plaintext `legalMatters.clientName` |
| `logistics_delivery` | `VerticalClientRecord` (`logistics_clients`) | `CONFIRMED` (`entityType='logistics_client'`) | `CONFIRMED` (`VerticalClientsWorkspace.tsx:2199`) | `verticalClientsService` + plaintext `logisticsShipments.merchantName` |
| `construction_contractor` | `VerticalClientRecord` (`contractor_clients`) | `CONFIRMED` (`entityType='contractor_client'`) | `CONFIRMED` (`VerticalClientsWorkspace.tsx:2199`) | `verticalClientsService` + plaintext `contractorProjects.clientName` |
| `agriculture_farming` | `VerticalClientRecord` (`agri_clients`) | `CONFIRMED` (`entityType='agri_client'`) | `CONFIRMED` (`VerticalClientsWorkspace.tsx:2199`) | `verticalClientsService` + plaintext `agriTickets.buyerName` |

---

## 2. Shared Party Master, Phone Normalization & Duplicate Handling

- **Party Master (`CONFIRMED`):** `CrmParty` (`src/types/index.ts:7231`, SQL `public.crm_parties` in `202611270003_phase2_unified_crm_party.sql`, extended in `202612020001_phase6_16cat_clients_autoid.sql`) stores `accountId`, `businessId`, optional `branchId`, `partyKind` (`person`|`company`), `phoneRaw`, `phoneE164`, `phoneLocal`, `phoneValid`, `sharedPhoneGroup`, `walletBalanceCentimes`, `loyaltyPoints`, `rfmTier`, `cardToken`.
- **Lazy Party Creation (`CONFIRMED`):** `Customer360Panel.tsx:167-196` calls `ensurePartyForEntity(...)` on drawer open. **Gap (`CONFLICT`):** A customer who has never had their slide-over drawer opened does **not** have a `CrmParty` or `CrmPartyLink` yet, so automated reward triggers on POS checkout or check-in cannot assume `crm_parties` exists without calling `ensurePartyForEntity` first.
- **Phone Normalization (`CONFIRMED`):** `normalizeAlgerianPhoneForCrm` (`src/utils/crmPartyEngine.ts:48-74`) reuses `validateAlgerianPhone` (`logisticsRules.ts`) to produce `local10` (`0XXXXXXXXX`) and `e164` (`+213XXXXXXXXX`). Non-Algerian/international numbers fail `valid: false` (`CONFLICT` for expats/tourists or B2B foreign clients).
- **Duplicate & Shared Phone Handling (`CONFIRMED`):** `detectPartyDuplicates` (`crmPartyEngine.ts:100-185`) checks within `party.businessId === candidate.businessId` by normalized E.164 phone, NIF, or email. If two different names share a phone (or `sharedPhoneGroup` is true), it flags `isSharedFamilyPhone: true` with `medium` confidence and **never auto-merges**—matching the proposal's rule.
- **Consent Fields (`CONFIRMED`):** `CrmParty` carries `consentSms`, `consentWhatsapp`, `consentEmail`, `optOutAll`, `optOutReason`, `optOutAt`, enforced server-side in `record_crm_communication_attempt` (`202611270003:375-420`, returns `blocked_opt_out`). **Gap (`CONFIRMED`):** There is no separate `consentRewardsMarketing` flag vs transactional receipt consent.
- **Multi-Branch & Multi-Business Representation (`CONFIRMED` / `CONFLICT`):**
  - `crm_parties` is scoped to `businessId` (with optional `branchId`). Duplicate detection (`crmPartyEngine.ts:121`) filters `party.businessId === candidate.businessId`.
  - A person visiting two branches of the **same business** can share one `CrmParty` if `branchId` is null or cross-branch lookup is enabled, **however** `crm_parties` RLS (`202611270003:74-79`) checks only `account_id` (lacking `has_business_access` / `has_branch_access`), while `PosClientsView` / `VerticalClientsWorkspace` queries `verticalClientsService` scoped per `branchId` (`CONFLICT`).
  - A person across **two separate businesses** in the same account always has two separate `CrmParty` rows (`business_id` FK), so group-wide wallets across businesses do not have a shared master today.

---

## 3. Audit of the Existing Slide-In CRM Drawer (`Customer360Panel` + `Customer360SecondaryTabs`)

**Direct Answer to Owner Question:** *We ALREADY have a partial loyalty & wallet implementation inside the slide-in CRM drawer (`Customer360Panel` + `Customer360SecondaryTabs`), and it is **incomplete with severe integrity bugs**—it needs a **targeted redesign of its Wallet & Rewards section**, while keeping the rest of `Customer360Panel` (Identity, Phone/RFM, Consent, Card Preview, Timeline, Notes/Tasks, Messages, Relationships, KYC Vault).*

### What Already Exists & Works in the Slide-In Drawer (`CONFIRMED`)
1. **Mounted across all 16 verticals** (`Customer360Panel.tsx`, `VerticalClientsWorkspace.tsx:2199`, `MemberSlideOverInspector.tsx:1433`, etc.).
2. **Identity & Anti-Duplicate Header** (`Customer360Panel.tsx:446-545`): Normalized `+213` phone + operator badge, RFM score (`0-100`, 6 tiers), `Shared phone` toggle, pipeline stage selector, preferred language (`fr`/`ar`/`en`), branded QR/NFC card preview + 1-click issue, Smart Pass modal trigger.
3. **Consent Controls** (`Customer360Panel.tsx:660-730`): Per-channel `SMS`, `WhatsApp`, `Email` switches and `Opt-out` master kill switch.
4. **KPI Strip & 4 Tabs** (`Customer360Panel.tsx:760-850`): `Timeline` (cross-vertical activity), `Tasks` (follow-up reminders), `Messages` (template-rendered SMS/WhatsApp/Email dispatch), and `Vault & Wallet` (`Customer360SecondaryTabs.tsx:760-990`).
5. **Wallet UI** (`Customer360SecondaryTabs.tsx:778-840`): Displays `walletBalanceDzd` + `activeParty.loyaltyPoints` and provides inputs + buttons for `+ Credit Avoir`, `- Debit Wallet`, `+ Add Points`, plus last 5 `crmWalletEntries`.

### What Is Missing or Broken in the Slide-In Drawer (`CONFLICT`)
1. **Unrestricted Manual Points/Credit Mutation (`Customer360SecondaryTabs.tsx:813-820`):** Any staff user who can view the drawer can click `+ Credit Avoir`, `- Debit Wallet`, or `+ Add Points` with **zero** RBAC check (`can_rbac`), **zero** PIN/maker-checker approval (`platform_approval_rules`), **zero** cap/budget limit, and **zero** audit log (`immutable_audit_logs`) or undo snapshot (`undoEngine`).
2. **Broken Client-Side Ledger Math (`store.ts:22785-22847` `recordCrmWalletEntry`):**
   - Takes `amountDzd` float and multiplies by 100 (`store.ts:22796`) instead of integer centimes.
   - Silently clamps overdrafts to `0` (`Math.max(0, prevBalance + signedCentimes)` at `store.ts:22800` and `pointsAfter` at `22806`) instead of rejecting insufficient balance!
   - `refund_avoir` and `credit_add` cannot adjust negative corrections; there is no `points_redeem` button in `Customer360SecondaryTabs.tsx:813-820`!
   - Bypasses `offlineQueue` error handling (`store.ts:22842-22845` calls `.catch(() => {})`), and persists two separate mutations (`recordWalletEntry` + `upsertParty` with client-computed totals) instead of an atomic server RPC (`CONFLICT` under multi-device concurrency).
3. **Merge Destroys Wallet & Points (`crmPartyEngine.ts:187-239`, `store.ts:31721-31791`):** `mergeCrmParties` transfers `crmPartyLinks`, `crmPartyNotes`, `crmFollowUpTasks`, `crmCommunicationLogs`, `unifiedDocuments`, and `unifiedPayments`, but **never** sums or transfers `walletBalanceCentimes`, `loyaltyPoints`, `crmWalletEntries`, `crmCredentials`, or `clientCards`! Merging two duplicate clients silently orphans/loses the source client's wallet and points.
4. **Disconnected from Vertical Loyalty (`CONFLICT`):**
   - Salon checkout writes to `Member.segmentData.loyaltyPoints` and `salon_loyalty_ledger` (`store.ts:13310`), **not** `crm_parties.loyalty_points` or `crm_wallets`.
   - `PosClientsView.tsx:107` writes to `VerticalClientRecord.loyaltyPoints` (`pos_customers`), **not** `crm_parties.loyalty_points`.
   - Thus `Customer360Panel` shows `0 pts` even for a Salon or POS customer who earned hundreds of points!
5. **Missing Rewards Engine Features in Drawer:** No stamp cards, no voucher list/issuance/redemption, no tier progress bar (only RFM score, which is recency/frequency/monetary heuristic, not configured reward tiers), no expiry dates, no earned-value liability tracking, and no per-vertical hiding (exposed inside `MedicalPatientsView` and `LegalClientsView`!).
6. **Group B Timeline Blindness (`crmPartyEngine.ts:780-810`):** Group B records in `buildParty360Summary` match only by `displayName` string, not `partyId`, and are omitted from `totalBilledDzd` / `totalPaidDzd` KPIs unless converted to `UnifiedDocument`.
