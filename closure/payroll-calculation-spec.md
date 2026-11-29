# Atrium ERP & CRM — Algerian Payroll & Fiscal Stamp Accountant Sign-Off Specification

**Status**: UNVERIFIED / PENDING ACCOUNTANT SIGN-OFF (`Gate R1` / `Gate 4`)  
**Engine Version**: `dz-payroll-v2` (Legacy historical runs/slips remain tagged `dz-payroll-v1-legacy`)  
**Step 7b Write Backfill**: **OFF** (`VITE_ATRIUM_GATE4_PAYROLL_BACKFILL` unset / false). Only the read-only **Step 7a Dry-Run Inspector** (`PayrollMigrationDryRunPanel`) is active for diagnostic exports and collision review until Gate 4 is explicitly approved.

---

## 1. Purpose
This document lists every statutory, calendar, rounding, hold-rule, and fiscal stamp (Timbre) calculation currently implemented in code or seeded with unverified defaults. No Algerian decree rates or thresholds are treated as legally verified until a qualified Algerian accountant / legal counsel signs off on the selections below and a Platform Admin records a `verified` version row in `public.statutory_rates`.

---

## 2. Statutory Parameters Requiring Sign-Off (`public.statutory_rates`)

| Parameter | Current Code Value | Verification Status | Sign-Off Options / Action |
|---|---|---|---|
| `effective_from` | `NULL` (`DZ-CODE-BASELINE-UNVERIFIED`) | **UNVERIFIED** | Enter decree effective date (`YYYY-MM-DD`) on new `statutory_rates` row. |
| `cnas_salarial_rate` | `0.09` (9%) | **UNVERIFIED** | Confirm 9% employee CNAS rate or supply applicable regime rate (e.g., statutory sector exemptions). |
| `cnas_patronal_rate` | `0.26` (26%) | **UNVERIFIED** | Confirm 26% employer CNAS rate or supply applicable abatement/ANDI/CNAC regime. |
| `snmg_dzd` | `NULL` (intentionally omitted) | **MISSING / UNSET** | Supply statutory SNMG floor in DZD (currently warns `SNMG not configured`; no silent fallback number is substituted). |
| `irg_brackets` | `0–20,000`: 0%<br>`20,001–40,000`: 23%<br>`40,001–80,000`: 27%<br>`80,001–160,000`: 30%<br>`>160,000`: 35% | **UNVERIFIED** | Confirm Barème IRG brackets per Loi de Finances currently in force. |
| `irg_abatement` | Rate `0.40` (40%), min `1,000 DZD`, max `1,500 DZD` | **UNVERIFIED** | Confirm abatement rate and min/max bounds. |
| `irg_exemption_threshold_dzd` | `30,000 DZD` | **UNVERIFIED** | Confirm full-exemption ceiling on `salaireBrutImposable`. |
| `irg_transitional_max_dzd` & formula (`30,001–34,999 DZD`) | Active code formula: `round(irgAfterRebate * (brutImp - 30000) / 5000)`<br>Alt formula noted in metadata (`code_comment_formula`): `IRG_normal * (137 / 51) - (27925 / 51)` | **UNVERIFIED / DISCREPANCY FLAGGED** | Accountant must select the exact DGI transitional formula for `30,001–34,999 DZD` (e.g. LF 2022 Art. 31 linear smoothing vs code-active proportional smoothing) and verify handicap/disability exemptions if applicable. |
| `rounding_mode` | `'half_away_from_zero'` (`roundingModeVerified = false`) | **UNVERIFIED DEFAULT** | Select authoritative dinar rounding mode: `'half_away_from_zero'`, `'half_even'` (banker's rounding), `'floor'`, or `'ceil'`. |
| `overtime_multiplier_50` / `_100` | `1.5` / `2.0` | **UNVERIFIED** | Confirm Loi 90-11 daytime/nighttime/rest-day multipliers and hourly divisor (`standardDays * 8` vs statutory `173.33h`). |

---

## 3. Working Days, Prorata & Non-Taxable Allowances (`dz-payroll-v2`)

1. **Calendar Working Days (`standardDays`)**:
   - Stage 1 removes the hardcoded `22` working days constant (`mapPayrollSlipFromDb` / `calculateAlgerianGrossToNet`).
   - Current Stage 1 behavior computes `computeWorkingDaysInMonth(month, year)` using Algeria's **Sunday–Thursday** workweek (`20`–`23` days depending on the month).
   - **Sign-off required**: Confirm whether all verticals use **Sunday–Thursday** actual calendar working days, **Saturday–Thursday** (6-day commercial week), or a fixed contractual divisor (`22` / `26` / `30` days).
2. **Default Hourly Rate (`hourlyRate`)**:
   - Stage 1 removes the hidden `250 DZD/h` fallback. When omitted, `hourlyRate = baseSalary / (standardDays * 8)` (or `0` when `baseSalary <= 0`).
   - **Sign-off required**: Confirm `baseSalary / (standardDays * 8)` vs fixed statutory `173.33h/month`.
3. **Non-Taxable Allowances (`Panier`, `Transport`, etc.)**:
   - Stage 1 removes the fabricated default `600 DZD/day` (`Indemnité de Panier`) and `4,000 DZD` (`Indemnité de Transport`). Only explicitly configured business allowances are included.
   - **Sign-off required**: Confirm per-company allowance configuration policy and CNAS/IRG exemption ceilings.
4. **Payroll Hold Conditions (`Manual calculation required` / `Blocked`)**:
   - Under `dz-payroll-v2`, automated payroll calculation & approval are **blocked for individual affected employees** (producing zeroed blocked slips excluded from advance deduction, `isPaid`, and SCF `PA` totals) while unblocked full-month active staff calculate and approve normally. If 0 unblocked slips remain in a run, approval fails closed.
   - Current hold triggers (`evaluateStaffPayrollHolds`):
     - `missing_base_salary` (`salary <= 0` or missing)
     - `status_on_leave` / `status_frozen` / `status_vacation`
     - `mid_month_hire` / `mid_month_exit` (`hireDate` or `terminationDate` falling strictly inside the pay period)
     - `not_yet_hired` / `terminated_before_period`
     - `unpaid_leave_logged` (notes or `vacation` day log in pay period)
     - `absent_unjustified_logged` (`absent_unjustified` day log in pay period)
     - `half_day_logged` (`half_day` day log in pay period)
   - **Sign-off required**: Confirm which events must remain manual-hold vs automated prorata deduction (and the exact prorata divisor/tax effect).

---

## 4. Sequential Staff Matricule & Attendance Persistence
- **Matricules**: Stage 1 replaces `'MAT-GYM-'` prefixes with per-business sequential `MAT-NNNN` (`MAT-0001`, `MAT-0002`, ...) allocation (`allocateNextStaffMatricule`). Existing non-`MAT-GYM-` matricules are preserved.
- **Weekly Attendance Persistence**: `StaffAttendanceSubView` weekly day grid clicks write immediately to append-only `staff_attendance_logs` (`setStaffAttendanceDayStatus`), preserving full history without fake past `'present'` defaults.

---

## 5. Fiscal Stamp Duty (Timbre Fiscal) — All 3 Active Code Schedules (`UNVERIFIED`)

Three distinct Timbre calculators currently exist in the codebase and must be reconciled/signed off before Stage 2 final verification:

1. **General / Gym / Invoicing Art. 317 (`src/utils/rules.ts` -> `calculateArt317Timbre`)** (`UNVERIFIED`):
   - `<= 500 DZD`: `0 DZD`
   - `<= 3,000 DZD`: `20 DZD`
   - `<= 10,000 DZD`: `50 DZD`
   - `<= 50,000 DZD`: `100 DZD`
   - `<= 100,000 DZD`: `200 DZD`
   - `> 100,000 DZD`: `min(2,500, round(amount * 1%))`
2. **Real Estate Cash Rent Receipts (`src/utils/realEstateRules.ts` -> `computeRentalTimbreFiscal`)** (`UNVERIFIED`):
   - Cash-only (`Cash` / `Espèces`); Cheque/Virement/BaridiMob exempt (`0 DZD`).
   - `<= 500`: `0`, `<= 3,000`: `20`, `<= 5,000`: `30`, `<= 10,000`: `50`, `<= 20,000`: `100`, `<= 50,000`: `200`, `<= 100,000`: `400`, `> 100,000`: `ceil((amount * 1%) / 10) * 10` (uncapped above 2,500 DZD).
3. **Agriculture Cash Receipts (`src/utils/agriRules.ts` -> `calculateArt317Timbre`)** (`UNVERIFIED`):
   - Cash-only (`cash` / `especes`).
   - `<= 5,000`: `0`, `<= 10,000`: `50`, `<= 20,000`: `100`, `<= 50,000`: `200`, `<= 100,000`: `400`, `> 100,000`: `min(2,500, round(amount * 1%))`.
4. **Commercial Cash Config in `statutory_rates.timbre_config` (`src/utils/invoicingEngine.ts`)**:
   - Uses `commercial_cash: { rate: 0.01, min_dzd: 20, max_dzd: 2500 }` when mode is `commercial_cash`, or `art_317_brackets` + `art_317_over_limit`.
   - **Sign-off required**: Confirm the exact Loi de Finances progressive scale (minimum stamp 5 DZD vs 20 DZD, ceiling 2,500 DZD vs uncapped LF progressive rate, 1% vs 1.5%/2% bands where applicable).

---

## 6. Gate 4 Cloud Backfill Guardrail
- `PayrollMigrationDryRunPanel` exposes read-only Step 7a diagnostics (`mappings`, `diffs`, `collisions`, `accounts`, CSV/JSON export, `0 DB writes`) inside **Staff -> Payroll** and **Settings -> Cloud Backup**.
- The **Step 7b Insert-Only DB Backfill** trigger (`step7b-execute-backfill-btn`) remains **disabled** (`Gate 4 unapproved`) during Stage 1 and Stage 2 until written owner sign-off and production preflight checks pass.
