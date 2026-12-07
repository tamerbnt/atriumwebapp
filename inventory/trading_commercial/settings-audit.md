# Screen Sheet — `trading_commercial`: Settings Disconnection Audit (`SettingsBusinessFiscalTab.tsx`)

## 1. Configured Settings for `trading_commercial`
Exposed in `src/components/screens/settings/SettingsBusinessFiscalTab.tsx:1566-1600` (`src/types/index.ts:6638-6640`; defaults `src/utils/businessConfig.ts:204-206` and `tradePresets.ts:269`):
1. **`categorySettings.defaultCreditLimitDzd`** (`type="number"`, min `0`, step `10000`, default `500000` DZD) — `"Default Client Credit Limit (DZD)"` / `"Plafond crédit client B2B (DZD)"` (`L1568-1576`).
2. **`categorySettings.defaultNetDays`** (`type="number"`, min `0`, max `180`, default `30` days) — `"Default Net Payment Terms (Days)"` / `"Échéance B2B par défaut (Jours)"` (`L1577-1585`).
3. **`categorySettings.requireLegalIdsOnFacture`** (`LiveSwitch`, default `true`) — `"Mandatory RC/NIF on Facture"` / `"RC/NIF obligatoires sur Facture"` (`L1586-1597`).

---

## 2. Empirical Connection Verdict (`CONFIRMED` via Workspace Grep)
| Setting Key | Written By | Read By Home Setup Progress? | Read By Any `trading_commercial` Runtime UI or Business Logic? | Verdict |
|---|---|---|---|---|
| `defaultCreditLimitDzd` | `SettingsBusinessFiscalTab.tsx:1575` | Yes (`businessConfig.ts:1602`, `Boolean(defaultCreditLimitDzd && defaultNetDays)`) | **NO.** `B2bEntityModal.tsx:95-97` hardcodes `creditLimit` default to `1000000` (1M DZD) when creating a new B2B client, and neither `TradingDirectoryView`, `TradingSalesView`, `TradingFinanceView`, nor `tradingDepth.ts` reads `defaultCreditLimitDzd`. | **DISCONNECTED (`UI-ONLY` config)** |
| `defaultNetDays` | `SettingsBusinessFiscalTab.tsx:1584` | Yes (`businessConfig.ts:1602`) | **NO.** `B2bEntityModal.tsx:92-94` hardcodes `paymentTermsDays` default to `30`, and `CommercialDocComposerModal.tsx:98, 139` hardcodes `paymentTerms` default to `'30 jours'` and `validityDays` to `30` (`L95`). | **DISCONNECTED (`UI-ONLY` config)** |
| `requireLegalIdsOnFacture` | `SettingsBusinessFiscalTab.tsx:1593` | No (also mutated automatically on fiscal preset switch at `businessConfig.ts:329`) | **NO.** `CommercialDocComposerModal.tsx:395-472` validates only `clientId`, non-empty `items`, and tenant/branch context before allocating a number and saving a `'facture'` — it never blocks or warns when `selectedClient.rc` / `selectedClient.nif` is empty, even when `requireLegalIdsOnFacture === true`. | **DISCONNECTED (`UI-ONLY` config)** |

*Cross-category note:* Global fiscal regime & `businessConfig.defaultTvaRate` (`SettingsBusinessFiscalTab.tsx` top fiscal card) ARE connected to `TradingCatalogView.tsx:132` and `CommercialDocComposerModal.tsx:87-89` (`useTaxRegimeContext()`), whereas **all `3/3` `trading_commercial` `categorySettings` controls are disconnected**.

---

## 3. Observations (Evaluation Only)
- **O-TRD-SET-01 (`3/3` `trading_commercial` `categorySettings` Disconnected):** `defaultCreditLimitDzd`, `defaultNetDays`, and `requireLegalIdsOnFacture` are persisted to `businessConfig.categorySettings` (and tracked by Home setup completion and fiscal presets), yet B2B partner creation hardcodes `1,000,000` DZD / `30` days (`B2bEntityModal.tsx:93,96`), document composition hardcodes `'30 jours'` (`CommercialDocComposerModal.tsx:98`), and facture validation never checks `client.rc` / `client.nif` (`CommercialDocComposerModal.tsx:395-413`) (`CONFIRMED`).
