# Screen Sheet — `freelance_solo`: Settings Disconnection Audit (`SettingsBusinessFiscalTab.tsx`)

## 1. Configured Settings for `freelance_solo`
Defined in `src/types/index.ts`, initialized in `src/utils/businessConfig.ts:192-195` & `src/utils/tradePresets.ts:257`, patched by sub-trade presets (`tradePresets.ts:1017,1035`: sworn translator `defaultHourlyRate: 2500` DZD, photo studio `6000` DZD), and editable in `src/components/screens/settings/SettingsBusinessFiscalTab.tsx:1535-1564`:
1. **`defaultHourlyRate`** (default `45`, preset DZD overrides `2500` / `6000`) — `"Default Hourly Rate (<currency>)"` (`L1537-1544`).
2. **`taxReservePercent`** (default `20` %, range `0..60`) — `"Tax / IRG Reserve (%)"` (`L1546-1553`).
3. **`invoicePaymentTermsDays`** (default `15` days, range `0..180`) — `"Invoice Net Terms (Days)"` (`L1555-1562`).

---

## 2. Empirical Connection Verdict (`CONFIRMED` via Workspace Grep)
| Setting Key | Written By | Read By Home Setup Progress? | Read By Any Runtime UI or Business Calculation? | Verdict |
|---|---|---|---|---|
| `defaultHourlyRate` | `SettingsBusinessFiscalTab.tsx:1543` | Yes (`businessConfig.ts:1545`) | **PARTIAL & INCONSISTENT.** Read ONLY in `FreelanceFinanceView.tsx:108,207,209` as fallback effective hourly rate **only when `totalBillableHours === 0`**, where it is displayed in **EUR (`€`)** regardless of currency. Meanwhile: (a) `FreelanceClientsView.tsx:271` hardcodes New Client default hourly rate `3500` (`EUR` by default!), (b) `FreelanceTimeTrackerView.tsx:430` (`rateAtMoment`) & `useState` hardcodes `85`, and (c) `store.ts:5182` (`billUnbilledHours`) falls back to `rate || 85` without reading `categorySettings.defaultHourlyRate`. | **PARTIALLY CONNECTED (EUR-mislabelled fallback only)** |
| `taxReservePercent` | `SettingsBusinessFiscalTab.tsx:1552` | Yes (`businessConfig.ts:1545`) | **YES.** `FreelanceFinanceView.tsx:106,120` initializes the Tax Rate slider (`useState(defaultTaxReserve)`) from `categorySettings.taxReservePercent`, which drives `taxReserveAmount` (`L199`), `netTakeHomeEur` (`L200`), and `netEhr` (`L209`). *(Note: Component `useState` does not re-sync if settings change while mounted or across business switches without remount, and simulator converts everything to EUR.)* | **CONNECTED** |
| `invoicePaymentTermsDays` | `SettingsBusinessFiscalTab.tsx:1561` | **NO** | **NO.** `FreelanceInvoicesView.tsx:171` hardcodes `dueDate` to `new Date(Date.now() + 1296000000)` (`15` days) and `store.ts` (`billUnbilledHours` / `convertProposal` / `buildRecurringDraftFromInvoice`) never reads `categorySettings.invoicePaymentTermsDays`. | **DISCONNECTED (`UI-ONLY` config)** |

---

## 3. Observations (Evaluation Only)
- **O-FREE-SET-01 (`invoicePaymentTermsDays` Is Completely Unused at Runtime):** Changing `Invoice Net Terms (Days)` in Settings does not affect new invoices in `FreelanceInvoicesView.tsx:171`, time-log auto-billing, or recurring draft generation (`freelanceDepth.ts:220`) (`CONFIRMED`).
- **O-FREE-SET-02 (`defaultHourlyRate` Currency & Fallback Conflict Across Modules):** Because `tradePresets.ts:1017,1035` patches `defaultHourlyRate` to `2500` or `6000` (DZD) for translator/photographer trades while `FreelanceFinanceView.tsx:906-910` renders `netEhr` / `grossEhr` with a hardcoded `€` prefix, DZD presets render as e.g. `€6,000/h`. Meanwhile active billing forms (`Clients`, `Time Tracker`, `store.billUnbilledHours`) ignore `defaultHourlyRate` (`CONFIRMED`).
