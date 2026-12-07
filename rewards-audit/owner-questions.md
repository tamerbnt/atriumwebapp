# Owner Decisions & Open Questions (`UNKNOWN` / Legal / Accounting)

**Audit Rules:**
- Every question below addresses an `UNKNOWN`, cross-business policy, or legal/tax/accounting point that cannot be proved from the codebase alone.
- **No legal, tax, or accounting conclusions are made in this audit.** Those questions are isolated in Batch 3 for your legal adviser and Algerian CPA/accountant.
- Questions are grouped into **batches of at most 7**. Answer **Batch 1** first if you want to keep Phase 0/Phase 1 moving with minimal delay.

---

## Batch 1 — Scope, Identity, Cross-Branch & Merge Policy (6 Questions)

### Q1.1 — Default Scope: Per-Business vs. Cross-Business ("Group-Wide")
- **Question:** In version 1, is "group-wide" loyalty meant to work **across branches of the same business** (`business_id`), or **across multiple separate businesses/brands** owned by the same Atrium account (`account_id`)?
- **Why it matters:** `crm_parties` (`202611270003_phase2_unified_crm_party.sql`) and `business_configs` are scoped to `business_id`, and `subscription_plans.shared_members` (`202611280017:216`) governs sharing across branches of one business. Supporting cross-business wallets in v1 would require a new `account_id`-level party federation table and inter-company settlement.
- **Recommended Default:** Scope v1 to **Per-Branch** or **Per-Business (across all branches of that business)**; defer cross-business federation to Phase 3.

### Q1.2 — Cross-Branch Redemption Cost Settlement
- **Question:** When a business enables cross-branch redemption (earn at Branch A, redeem at Branch B), should the cost stay booked on the **issuing branch**, be absorbed by the **redeeming branch**, or generate an **inter-branch payable/receivable** entry?
- **Why it matters:** `scfAccountingEngine.ts` and `ledger_entries` isolate cashbooks and revenue per `branch_id`. We must record both `issuing_branch_id` and `redeeming_branch_id` on every `reward_redemptions` row, and know which branch's margin/KPI reports bear the cost.
- **Recommended Default:** Record both branch IDs on every redemption; attribute reward cost to the **issuing branch** in reports unless inter-branch clearing is requested.

### Q1.3 — Public QR Card (`/c/:token`) Balance Visibility & Privacy
- **Question:** Should scanning a customer's existing Smart Pass QR link (`/c/:token`) show their **live points, stamps, vouchers, and credit balance** publicly, or require a quick verification (e.g., last 4 digits of phone / OTP) first?
- **Why it matters:** `server.ts:1270-1312` and `cardEngine.ts` currently serve public card previews by hashed token without customer login. Exposing spendable credit or redeemable voucher codes on a static URL risks shoulder-surfing or forwarded-link theft.
- **Recommended Default:** Show read-only **points/stamps count** on `/c/:token`, and mask or require last-4-phone verification before revealing redeemable voucher codes or dinar credit.

### Q1.4 — Shared Family Phones & Household Wallets
- **Question:** When a family shares one mobile number (e.g., parent paying for an `education_cohort` student, or spouse/children at `appointment_service` / `membership_session`), should each person have a **separate wallet** or should a family opt into a **shared household wallet**?
- **Why it matters:** `detectPartyDuplicates` (`crmPartyEngine.ts:137`) explicitly avoids auto-merging shared phones, and `CrmPartyRelationship` (`family_head`, `dependent`) already exists (`202612020001`). In `education_cohort`, the student attends class while the parent pays tuition.
- **Recommended Default:** **One wallet per `CrmParty` person** by default, with an optional `CrmPartyRelationship` household/payer link that credits tuition/family spend to the designated payer without merging profiles.

### Q1.5 — Wallet & Stamp Reconciliation During Manual CRM Merge (`mergeCrmParties`)
- **Question:** When staff manually merge two duplicate `CrmParty` profiles that **both** hold points, stamps, vouchers, or `Avoir` dinar balances, should balances always **sum together**, or require manager approval above a threshold to prevent staff from combining unrelated profiles?
- **Why it matters:** Today `mergeCrmParties` (`store.ts:31721-31791`) leaves the duplicate's wallet balance and `loyaltyPoints` stranded/lost (`CONFLICT` F016).
- **Recommended Default:** Atomically **sum balances and transfer active vouchers/cards** with an immutable `merge_transfer` audit entry, gated by manager PIN/approval if combined value exceeds the manual-grant threshold.

### Q1.6 — Offline Redemption Policy (Strict Online vs. Capped Single-Branch Wallet)
- **Question:** When a POS or front-desk terminal is **offline**, should reward/voucher redemptions be **blocked until internet reconnects** (recommended safest option), or should **pre-synced single-branch wallet balance** be allowed up to a small DZD cap (accepting occasional overdraft risk on sync)?
- **Why it matters:** As audited in `offlineQueue.ts`, two offline terminals cannot enforce single-use **one-time voucher codes** simultaneously without double-spending (`CONFLICT`). Earning can safely queue offline with idempotency keys; redemption cannot guarantee uniqueness offline.
- **Recommended Default:** **Queue earning offline** via `offlineQueue.ts`; require **online connectivity for all voucher & reward redemptions** in v1.

---

## Batch 2 — Program Mechanics, Legacy Data, Approvals & Channels (6 Questions)

### Q2.1 — Default Program Currency & Unit Value (`Stamps` vs. `Points` vs. `Credit`)
- **Question:** Across consumer categories (`pos_inventory`, `appointment_service`, `membership_session`), what should the default v1 recipe currency and point conversion rate be—and should existing Salon loyalty (`1 pt per 1,000 DZD spent`, `1 pt = 10 DZD = 1,000 centimes` in `appointmentDepth.ts:415-485`) remain the standard rate?
- **Why it matters:** `salon_loyalty_ledger` already stores points with that hardcoded ratio, whereas `crm_wallets` (`Customer360SecondaryTabs.tsx:780`) stores raw integer points with no DZD unit value and `PosClientsView.tsx:107` adds `+100` arbitrary points. Every grant in the new ledger needs an explicit `unit_value_centimes` for accounting liability.
- **Recommended Default:** Keep Salon's `1 pt = 10 DZD` (`1,000 centimes`) for existing salon balances upon migration, and make **DZD-explicit recipes** (or simple `stamps` with cap) configurable per business.

### Q2.2 — Separating Prepaid "Avoir" Deposits from Promotional Reward Credit
- **Question:** In the existing `Customer360Panel` drawer (`crm_wallets`), `wallet_balance_centimes` ("Avoir") can come from customer cash pre-payments/refunds **or** manual staff credits. Should **Prepaid Cash Avoir** and **Promotional Reward Credit** stay in separate sub-balances?
- **Why it matters:** Prepaid cash Avoir is real customer-owned money (no expiry, refundable, not a marketing expense), whereas promotional reward credit can expire, carry branch restrictions, and cannot be cashed out. Mixing them in one balance creates accounting and refund conflicts.
- **Recommended Default:** **Strictly separate** `prepaid_avoir_centimes` (customer cash/refund deposit) from `reward_credit_centimes` (promotional credit) inside `reward_wallets` / `Customer360SecondaryTabs`.

### Q2.3 — Maker-Checker Approval Thresholds for Manual Staff Grants
- **Question:** Above what amount (in DZD credit or equivalent points) should a manual reward grant in `Customer360Panel` require a **second approver** via `platform_approval_rules` (`action_scope = 'reward_manual_grant'`), and what daily cap should apply per staff member?
- **Why it matters:** Today any staff member with drawer access can click `+ Credit Avoir` or `+ Add Points` (`Customer360SecondaryTabs.tsx:813-820`) with zero limit, PIN, approval, or audit log (`CONFLICT` F015).
- **Recommended Default:** Require staff PIN on all manual grants, manager approval (`platform_approval_rules`) above e.g. `2,000 DZD` (`200,000 centimes`), and mandatory reason codes logged to `immutable_audit_logs`.

### Q2.4 — Expiry Notice Window ("Never Expire Silently")
- **Question:** How many days in advance must a customer be notified before points, stamps, or reward credits expire (e.g., 30 days and 7 days prior), and if the customer has `optOutAll = true` or no reachable channel, should expiry proceed or pause/extend?
- **Why it matters:** The proposal specifies "never expire silently if the business honors points later." Automating expiry requires a deterministic `notification_sent_at` audit gate before `expire` ledger entries can post.
- **Recommended Default:** Require at least one sent notice (`SMS`/`WhatsApp`/`Email`, or receipt footer notice) 14–30 days prior; otherwise hold expiry in `grace` status until notified or configured otherwise.

### Q2.5 — Messaging Channels & Consent Boundaries (Transactional vs. Marketing)
- **Question:** Should earn/redemption confirmations and expiry warnings be sent over **WhatsApp, SMS, Email**, or **printed on the thermal/PDF receipt** first—and do you treat expiry alerts as transactional or marketing when `allowWhatsapp` / `allowSms` is toggled off in `Customer360Panel`?
- **Why it matters:** `CrmParty` already tracks granular opt-ins (`allowSms`, `allowWhatsapp`, `allowEmail`, `optOutAll` at `types/index.ts:7240-7244`), and external SMS/WhatsApp incurs per-message cost (`UNKNOWN` provider config in live env).
- **Recommended Default:** Include balance/expiry status on **receipts & `/c/:token` QR card** at zero cost; only dispatch SMS/WhatsApp/Email when the corresponding channel opt-in is `true` and `optOutAll` is `false`.

### Q2.6 — Live DB Verification (`owner-sql/`) & Feature Flag Gate
- **Question:** Can we confirm the output of `owner-sql/01-preflight-readonly.sql` and `02-schema-introspection.sql` on your live Supabase project before scheduling Phase 0/1 migrations?
- **Why it matters:** `closure/r0-reality-check.md` confirms Phase 2–5 migrations (`crm_parties`, `crm_wallets`, `unified_documents`, `platform_approval_rules`, `salon_loyalty_ledger`) have unverified deployment status in live production (`PHASE2_5_TABLES` in `featureFlags.ts`).
- **Recommended Default:** Keep all Rewards Engine UI/tables behind `VITE_ATRIUM_ENABLE_REWARDS` until `owner-sql/` confirms live schema parity.

---

## Batch 3 — Legal, Regulatory, Tax & Accounting Questions (4 Questions — For Adviser / CPA Sign-Off)

*Note: This audit draws **no** legal, tax, or accounting conclusions. The items below require sign-off from your Algerian accountant (SCF) and legal/professional advisers.*

### Q3.1 — Algerian SCF Accounting Treatment of Issued Points, Credits & Breakage
- **Question:** How does your accountant require Atrium (`scfAccountingEngine.ts`) to classify:
  1. **Unredeemed reward points / dinar credits** at grant time (e.g., deferred revenue under SCF `487`, RRR à accorder `4198`/`419`, or provision/marketing expense at redemption)?
  2. **Breakage** (expired or unredeemed points) when points formally expire?
  3. **Free-item / 100%-discount redemptions** vs. **credit tender** on invoices?
- **Why it matters:** `scfAccountingEngine.ts:60-130` currently maps `411000` (Clients), `445700` (TVA collectée), `447000` (Timbre), and `700000`/`706000` (Revenue), with **no deferred loyalty liability account**. We will store `unit_value_centimes` on every grant from Day 1, but need exact SCF account codes and posting triggers before automating accounting entries.

### Q3.2 — Algerian TVA & Droit de Timbre Treatment on Reward Redemptions
- **Question:** When a customer redeems points/stamps/vouchers at POS or on a `UnifiedDocument` invoice, should the reward be treated as:
  - A **commercial price reduction (rabais/remise)** reducing the taxable HT base for **TVA** and net cash for **Droit de Timbre**, **OR**
  - A **post-tax means of payment / tender** (like `MemberBalance`) where full TVA applies on the original price, **OR**
  - What TVA rules apply to a **100% free item / gift** above or below Algerian promotional gift thresholds?
- **Why it matters:** Directly dictates how `BoutiqueWorkspace.tsx:550-577` (currently broken on ticket discounts vs `taxSum`) and `invoicingEngine.ts` (`computeLineTotalsCentimes`) must calculate TVA and Timbre on redeemed sales.

### Q3.3 — Medical (`medical_clinic`) & Legal/Notary/CPA (`legal_accounting`) Ethics Restrictions
- **Question:** Will your medical and legal/accounting advisers require **all** loyalty, referral rewards, and promotional credits to remain **permanently disabled** for `medical_clinic` and `legal_accounting`—and should we immediately hide the existing `+ Credit Avoir` / `+ Add Points` controls already visible inside `MedicalPatientsView.tsx:927` and `LegalClientsView`?
- **Why it matters:** Algerian medical deontology (CNOM) and Bar/Notary/Accounting rules typically restrict patient/client solicitation, fee-splitting, and commercial rebates. Leaving `+ Add Points` visible in those drawers creates compliance exposure even before the new engine launches (`CONFLICT` F023).

### Q3.4 — Chifa / Third-Party Payers, Rental Deposits & Trust/CARPA Exclusions
- **Question:** Confirm whether third-party/fiduciary amounts—specifically **Chifa/CNAS/CASNOS reimbursements**, **Notary/Lawyer CARPA escrow**, **Rental security deposits** (`depositAmount`), and **Cash-on-Delivery principal (`codAmountDzd` belonging to merchants)**—must be **hard-excluded** from earning rewards across all rules.
- **Why it matters:** A merchant or patient paying only a deposit, fiduciary sum, or COD parcel principal is not generating business revenue; allowing rules to calculate points on gross COD or escrow would severely overstate rewards and distort accounting (`CONFIRMED` risk in `rental_booking`, `logistics_delivery`, `legal_accounting`, `medical_clinic`).
