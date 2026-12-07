# Screen Sheet — `membership_session`: Settings Disconnection Audit (`SettingsBusinessFiscalTab.tsx`)

## 1. Configured Settings for `membership_session`
Defined in `src/types/index.ts:6609-6612`, initialized in `src/utils/businessConfig.ts:126-129` & `src/utils/tradePresets.ts:185`, and editable in `src/components/screens/settings/SettingsBusinessFiscalTab.tsx:1289-1327`:
1. **`rfidExpiryWarningDays`** (default `5` days, range `1..30`) — `"RFID Expiry Warning (Days)"` (`L1291-1298`).
2. **`maxFreezeDaysPerYear`** (default `30` days, range `0..180`) — `"Max Freeze Days / Year"` (`L1300-1307`).
3. **`defaultDayPassDzd`** (default `1000` DZD, min `0`) — `"Default Day Pass (DZD)"` (`L1309-1316`).
4. **`studioCapacity`** (default `45`, min `1`) — `"Studio Class Capacity"` (`L1318-1325`).

---

## 2. Empirical Connection Verdict (`CONFIRMED` via Workspace Grep)
| Setting Key | Written By | Read By Home Setup Progress? | Read By Any Runtime UI or Business Calculation? | Verdict |
|---|---|---|---|---|
| `rfidExpiryWarningDays` | `SettingsBusinessFiscalTab.tsx:1297` | Yes (`businessConfig.ts:1273`: checks `!!cfg.categorySettings?.rfidExpiryWarningDays`) | **NO.** `MembershipHomeView` (`CoreServiceHomeViews.tsx:113`) hardcodes `7` days; `MembershipMembersView.tsx:477, 578` hardcodes `14` days for Expiring status & KPI and passes `leadDays: 7` (`L277, 1998`) to auto-renewal; `GymFrontDeskKiosk.tsx` never reads `rfidExpiryWarningDays`. | **DISCONNECTED (`UI-ONLY` config)** |
| `maxFreezeDaysPerYear` | `SettingsBusinessFiscalTab.tsx:1306` | Yes (`businessConfig.ts:1273`: checks `!!cfg.categorySettings?.maxFreezeDaysPerYear`) | **NO.** `MemberLifecycleModals.tsx:28` (`MemberFreezeModal`) uses `DEFAULT_FREEZE_POLICY.maxFreezeDaysPerCycle = 30` (`membershipDepth.ts:16`), ignoring `categorySettings.maxFreezeDaysPerYear`. | **DISCONNECTED (`UI-ONLY` config)** |
| `defaultDayPassDzd` | `SettingsBusinessFiscalTab.tsx:1315` | **NO** | **NO.** `GymFrontDeskKiosk.tsx:192, 1213-1217` initializes `walkInAmount` to `''` and renders hardcoded segmented options `['500', '800', '1000']` without reading `categorySettings.defaultDayPassDzd`. | **DISCONNECTED (`UI-ONLY` config)** |
| `studioCapacity` | `SettingsBusinessFiscalTab.tsx:1324` | **NO** | **NO.** `selectMembershipDashboard` (`coreVerticals.ts:137-156`) computes `capacityTarget = Math.max(40, ...)` from hardcoded `40`, and `MembershipSchedulerView.tsx` initializes Add Session `newCapacity` to hardcoded `20` — neither reads `categorySettings.studioCapacity`. | **DISCONNECTED (`UI-ONLY` config)** |

---

## 3. Observations (Evaluation Only)
- **O-MEM-SET-01 (`100%` Setting Disconnection — `4` of `4` Keys Unused at Runtime):** Every `membership_session` parameter configurable in `SettingsBusinessFiscalTab.tsx:1289-1327` (`rfidExpiryWarningDays`, `maxFreezeDaysPerYear`, `defaultDayPassDzd`, `studioCapacity`) is stored in `businessConfig.categorySettings` (with only `rfidExpiryWarningDays` and `maxFreezeDaysPerYear` checked by the Home Setup completion badge), and **none** of the 4 controls any warning window, freeze limit, walk-in day-pass rate, or floor/class capacity calculation at runtime (`CONFIRMED`).
