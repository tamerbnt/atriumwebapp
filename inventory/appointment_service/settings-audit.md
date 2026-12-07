# Screen Sheet — `appointment_service`: Settings Disconnection Audit (`SettingsBusinessFiscalTab.tsx`)

## 1. Configured Settings for `appointment_service`
Defined in `src/types/index.ts:6613-6617`, initialized in `src/utils/businessConfig.ts:132-142`, and editable in `src/components/screens/settings/SettingsBusinessFiscalTab.tsx:1329-1370`:
1. **`defaultCommissionPercent`** (default `35`%, range `0..100`) — `"Default Stylist Commission (%)"` / `"Commission coiffeur par défaut (%)"` (`L1331-1339`).
2. **`slotIntervalMinutes`** (default `30` min; UI options `15m`, `30m`, `45m`, `60m`) — `"Booking Slot Interval"` / `"Granularité créneaux (min)"` (`L1340-1359`).
3. **`cancellationWindowHours`** (default `12` hours, range `0..72`) — `"Cancellation Notice (Hours)"` / `"Délai annulation (Heures)"` (`L1360-1368`).

---

## 2. Empirical Connection Verdict (`CONFIRMED` via Workspace Grep)
| Setting Key | Written By | Read By Home Setup Progress? | Read By Any Runtime UI or Business Calculation? | Verdict |
|---|---|---|---|---|
| `defaultCommissionPercent` | `SettingsBusinessFiscalTab.tsx:1338` | Yes (`businessConfig.ts:1310-1315`, via `salon_commissions` / staff setup) | **NO.** `AppointmentServicesView.tsx:160` initializes `setFormCommission('40')` verbatim instead of reading `categorySettings.defaultCommissionPercent` (`35`). `computeAppointmentFinanceMetrics` falls back only to per-service/per-staff commission rates or hardcoded defaults. | **DISCONNECTED (`UI-ONLY` config)** |
| `slotIntervalMinutes` | `SettingsBusinessFiscalTab.tsx:1350` | Yes (`businessConfig.ts:1301-1308`, navigates to `category_rules`) | **NO.** `AppointmentScheduleView.tsx:88-111, 1018` builds a static 30-minute `TIME_SLOTS` array (`09:00`..`19:30`), and `AppointmentModal.tsx:954-959` renders a static 30-minute `<LabelSelect>` list. Neither reads `categorySettings.slotIntervalMinutes`. **Type Conflict:** `src/types/index.ts:6615` types `slotIntervalMinutes?: 15 \| 30 \| 60` while `SettingsBusinessFiscalTab.tsx:1355` includes `'45'` (using `as any` at `L1350`). | **DISCONNECTED + TYPE CONFLICT (`UI-ONLY` config)** |
| `cancellationWindowHours` | `SettingsBusinessFiscalTab.tsx:1367` | **NO** | **NO.** `src/utils/appointmentDepth.ts:16, 326` hardcodes `DEFAULT_CANCELLATION_CUTOFF_HOURS = 24`, and `AppointmentModal.tsx:133, 164, 191, 464` hardcodes `'24'` / `24` (`cutoffHours`), completely ignoring `categorySettings.cancellationWindowHours` (`12`). | **DISCONNECTED (`UI-ONLY` config)** |

---

## 3. Observations (Evaluation Only)
- **O-APT-SET-01 (`100%` Setting Disconnection — `3` of `3` Keys Unused at Runtime):** Every `appointment_service` parameter exposed in `SettingsBusinessFiscalTab.tsx:1329-1370` (`defaultCommissionPercent`, `slotIntervalMinutes`, `cancellationWindowHours`) is persisted to `businessConfig.categorySettings` and **none** of the 3 is read by any appointment screen, selector, utility (`appointmentDepth.ts`), or modal (`AppointmentModal.tsx`) (`CONFIRMED`).
- **O-APT-SET-02 (Concrete Default Value Contradictions & `45m` Type Union Mismatch):** All three runtime subsystems hardcode conflicting constants against Settings defaults: commission form defaults to `40%` vs `35%`; cancellation notice defaults to `24h` vs `12h`; and `SettingsBusinessFiscalTab.tsx:1350, 1355` writes `'45'` via `as any` even though `src/types/index.ts:6615` omits `45` from `15 | 30 | 60` (`CONFLICT`).
