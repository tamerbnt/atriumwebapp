# Screen Sheet — `rental_booking`: Settings Disconnection Audit (`SettingsBusinessFiscalTab.tsx`)

## 1. Configured Settings for `rental_booking`
Defined in `src/types/index.ts:6626-6628`, initialized in `src/utils/tradePresets.ts:233` & `src/utils/businessConfig.ts:171-173`, and editable in `src/components/screens/settings/SettingsBusinessFiscalTab.tsx:1471-1503`:
1. **`defaultSecurityDepositPercent`** (default `30` %) — `"Caution par défaut (% du loyer)"` / `"Default security deposit (%)"` (`L1478-1482`).
2. **`turnoverBufferHours`** (default `2` h) — `"Délai tampon ménage/préparation (heures)"` / `"Turnover cleaning buffer (hours)"` (`L1487-1491`).
3. **`overtimeHourlyFeeDzd`** (default `3500` DZD) — `"Pénalité heure supplémentaire (DZD)"` / `"Overtime hourly surcharge (DZD)"` (`L1496-1500`).

---

## 2. Empirical Connection Verdict (`CONFIRMED` via Workspace Grep)
| Setting Key | Written By | Read By Home Setup Progress? | Read By Any Runtime UI or Business Calculation? | Verdict |
|---|---|---|---|---|
| `defaultSecurityDepositPercent` | `SettingsBusinessFiscalTab.tsx:1479` | Yes (`businessConfig.ts:1449`) | **NO.** `BookingModal.tsx:106,213` hardcodes `useState<number>(20000)`. | **DISCONNECTED (`MOCK / UI-ONLY` config)** |
| `turnoverBufferHours` | `SettingsBusinessFiscalTab.tsx:1488` | Yes (`businessConfig.ts:1449`) | **NO.** `VenueTimelineView.tsx` & `BookingModal.tsx` (`detectBookingOverlap`) check exact booking intervals with 0 buffer padding. | **DISCONNECTED (`UI-ONLY` config)** |
| `overtimeHourlyFeeDzd` | `SettingsBusinessFiscalTab.tsx:1497` | Yes (`businessConfig.ts:1458`) | **NO.** `VenueBookingsView.tsx:1675-1690` (`openCheckoutModal`) & `checkOutBooking` compute late charges from `unit.lateHourlyRate` & `unit.graceMinutes`. | **DISCONNECTED (`UI-ONLY` config)** |

---

## 3. Observations (Evaluation Only)
- **O-REN-SET-01 (All 3 `rental_booking` Category Settings Are Non-Functional Outside Home Checklist):** While `SettingsBusinessFiscalTab.tsx:1471-1503` persists changes to `businessConfig.categorySettings` and toggles the Home Setup Checklist completion badges (`businessConfig.ts:1449-1458`), none of `defaultSecurityDepositPercent`, `turnoverBufferHours`, or `overtimeHourlyFeeDzd` are read by any module under `src/components/screens/venue/`, `src/utils/rentalDepth.ts`, or `src/services/store.ts` (`CONFIRMED`).
