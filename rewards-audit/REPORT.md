# Atrium Rewards Engine — Architecture Audit Report

**Snapshot:** `/app/applet` (imported from `tamerbnt/atriumwebapp`, branch `main`; `.git` directory absent in workspace so exact Git commit hash is `UNKNOWN` — `CONFIRMED` at `closure/r0-reality-check.md:13`).  
**Mode:** Strictly read-only audit. Zero source files, migrations, or production databases were modified; all deliverables reside exclusively in `rewards-audit/`.

---

## Executive Summary (One-Page Brief)

### 1. Bottom-Line Verdict on the Proposal
**Do not build the Rewards Engine as proposed in one leap—adopt its unified model, modify its event/offline/scope mechanics, and build it in phases after fixing five existing system conflicts.**  
The core idea—one shared rewards engine tied to `CrmParty` with points, stamps, credit, vouchers, caps, and an append-only ledger—fits Atrium's architecture well. However, Atrium does **not** yet have a central event stream, half of its 16 categories (8 Group B verticals) still store daily operations in browser `localStorage`, and the codebase already has **three disconnected loyalty ledgers** and an **unguarded wallet screen** inside the slide-in CRM drawer.

### 2. Verdict on the Existing Slide-In CRM Drawer (`Customer360Panel`)
**Keep the drawer shell; perform a targeted redesign of its Wallet & Rewards section.**  
The slide-in drawer (`Customer360Panel` + `Customer360SecondaryTabs`) is **already wired across all 16 verticals**. Its identity header, `+213` phone normalization, shared-phone duplicate warning, channel consent toggles, and branded QR Smart Pass preview are solid and should be kept. However, its Wallet/Points block must be redesigned before launching any rewards program because today:
- Any staff member can click `+ Credit Avoir` or `+ Add Points` with **no PIN, no approval, no audit log, and no undo**.
- Spending clamps silently to `0` (`Math.max(0, ...)`) instead of blocking an overdraft.
- Merging two duplicate customer profiles **drops/strands wallet balances and loyalty points**.
- **Medical** and **Legal** drawers currently expose `+ Credit Avoir` / `+ Add Points` buttons despite privacy/compliance restrictions.
- There is no stamp card progress, voucher list, expiry schedule, or separation between **prepaid customer cash (Avoir)** and **promotional reward credit**.

### 3. Top Five Blockers & Conflicts Found in the Codebase
1. **Three Conflicting Loyalty Systems (`CONFLICT`):** `CrmParty` / `crm_wallets`, Salon's `salon_loyalty_ledger` (`checkoutAppointment`), and POS's `PosClientsView` (`+100` button) update separate balances; `PosRegisterView` also looks up `members` instead of `CrmParty`.
2. **POS Tax-vs-Discount Bug (`CONFLICT`):** `BoutiqueWorkspace` calculates TVA **before** applying ticket-level discounts. Launching POS reward discounts without fixing this would distort TVA and Timbre on receipts.
3. **Group B `localStorage` Silos (`CONFLICT`):** 8 verticals (`auto_garage`, `real_estate`, `medical_clinic`, `legal_accounting`, `manufacturing_production`, `logistics_delivery`, `construction_contractor`, `agriculture_farming`) keep operational orders in browser `localStorage` matched by client name text—making automated operational triggers and 90-day replay impossible there today.
4. **CRM/Wallet Security & Quarantine Gaps (`CONFLICT`):** `crm_parties`, `crm_wallets`, `card`, and `card_event` RLS policies check `account_id` only (missing `has_business_access` and `has_branch_access`), and Phase 2–5 tables (`crm_wallets`, `unified_documents`, `platform_approval_rules`) remain unverified against live production (`closure/r0-reality-check.md`).
5. **Offline Voucher Double-Spend (`CONFLICT`):** Offline registers queue writes sequentially per device; validating one-time voucher codes across two offline terminals cannot prevent double-use until sync.

### 4. Recommended Smallest First Version (MVP v1)
After fixing the Phase 0 blockers (live DB `owner-sql/` verification, CRM RLS patch, POS tax/discount fix, CRM merge balance transfer, Medical/Legal button removal):
- Launch **Phase 1 behind `VITE_ATRIUM_ENABLE_REWARDS`** for **Gym (`membership_session`), Salon (`appointment_service`), Retail/Restaurant (`pos_inventory`)**, plus **Unified Invoice payments (`UnifiedPayment`)**.
- Use **one unified append-only ledger** (`reward_wallets` + `reward_ledger_entries` with integer centime unit values), **redesigned inside `Customer360Panel`**.
- Support **points, stamps, dinar credit, discounts, extra membership days, and online-only vouchers**, configured via localized plain-sentence templates (`en`/`fr`/`ar` RTL) and category recipes (with **Medical & Legal hidden**).
- Defer **90-day historical replay**, **Website checkout redemption**, **cross-business group federation**, and **Group B operational triggers** to Phases 2–3.

### 5. Immediate Action Needed From You
Nothing in code or SQL will be changed until you review this audit and answer **Batch 1** of `rewards-audit/owner-questions.md` (6 quick scope/identity/offline policy decisions) and share Batch 3 with your Algerian accountant and legal adviser.

---

## Detailed Audit Synthesis & Deliverable Index

All detailed evidence (every statement tagged `CONFIRMED`, `UNKNOWN`, or `CONFLICT` with exact file paths, symbols, and line ranges) lives in the seven companion files inside `rewards-audit/`:

| Deliverable | Purpose | Key Findings Summary |
|---|---|---|
| [`fact-register.csv`](./fact-register.csv) | 36 atomic verified codebase facts (`F001`–`F036`) | Covers money centimes, RLS gaps, Phase 2–5 quarantine, Group A vs Group B storage, CRM drawer wiring, wallet bugs, POS tax bug, SCF accounts, i18n/RTL, and audit/approval tables. |
| [`event-inventory.md`](./event-inventory.md) | All 16 verticals mapped event-by-event | Confirms no central event bus exists; documents payload gaps (missing idempotency keys, DZD floats, walk-in/name-only customer refs, Group B `localStorage`). |
| [`customer-identity-map.md`](./customer-identity-map.md) | 16-category identity map + slide-in CRM drawer audit | Maps every vertical's client entity to `CrmParty`; audits `Customer360Panel` & `Customer360SecondaryTabs`; proves merge drops balances and Medical/Legal drawers leak reward buttons. |
| [`redemption-point-map.md`](./redemption-point-map.md) | Checkout flows, reserve-commit-reverse fit & tax/refund audit | Audits `PosRegisterView` (`BoutiqueWorkspace` TVA bug), `checkoutAppointment`, `MembershipMembersView`, `UnifiedPayment`, `publicSiteEngine` (in-memory only), and offline double-spend limits. |
| [`reuse-and-conflicts.md`](./reuse-and-conflicts.md) | Existing reward-like features, SCF accounting & platform baseline | Compares `salon_loyalty_ledger`, `salon_gift_cards`, `salon_prepaid_packages`, `Carnet` debt (`pos_customer_credit_entries`), `license_vouchers` (`ATR-`), `card` QR `/c/:token`, `platform_approval_rules`, `immutable_audit_logs`, and `scfAccountingEngine`. |
| [`integration-plan.md`](./integration-plan.md) | Proposal challenge (Adopt/Modify/Reject), 16-category fit, CRM drawer plan, phased roadmap & migrations | Details Phase 0 prerequisites, MVP v1 scope, Phase 2–3 extensions, exact new schema tables/RPCs, and risk mitigations. |
| [`owner-questions.md`](./owner-questions.md) | 16 prioritized questions across 3 batches (max 7 each) | Batch 1 (Scope/Identity/Offline, 6 Qs), Batch 2 (Mechanics/Approvals/DB gate, 6 Qs), Batch 3 (SCF Accounting/TVA-Timbre/Medical-Legal ethics/Fiduciary exclusions, 4 Qs). |

---

## Audit Verification Checklist (`CONFIRMED`)
- **Remediation baseline respected:** Integer centimes (`src/utils/money.ts`), tenant & branch isolation (`business_id`, `branch_id`, `has_business_access`, `has_branch_access`), offline queue + client UUIDs (`src/lib/supabase/offlineQueue.ts`), append-only audit (`immutable_audit_logs`), `en`/`fr`/`ar` RTL (`src/utils/i18n.ts`), and Phase 2–5 unverified live DB caution (`src/config/featureFlags.ts`, `closure/r0-reality-check.md`).
- **No legal, tax, or accounting conclusions drawn:** All SCF account mappings (`419`/`487`/`70x`), TVA/Timbre bases, gift thresholds, and Medical/Legal ethical rules are raised strictly as adviser/accountant questions in `owner-questions.md` Batch 3.
- **No edits outside `rewards-audit/`:** All application source files, migrations, tests, and config files remain untouched.
