# Screen Sheet — `education_cohort`: Settings Disconnection Audit (`SettingsBusinessFiscalTab.tsx`)

## 1. Configured Settings for `education_cohort`
Defined in `src/types/index.ts:6633-6637`, initialized in `src/utils/tradePresets.ts:245`, and editable in `src/components/screens/settings/SettingsBusinessFiscalTab.tsx:1502-1535`:
1. **`registrationFeeDzd`** (default `2500` DZD, step `500`) — `"Default Registration Fee (DZD)"` (`L1504-1512`).
2. **`passingGradeOutOf20`** (default `10`, range `1..20`, step `0.5`) — `"Passing Grade (/20)"` (`L1513-1522`).
3. **`minAttendancePercentForCertificate`** (default `80`%, range `0..100`) — `"Min. Attendance for Certificate (%)"` (`L1523-1533`).

---

## 2. Empirical Connection Verdict (`CONFIRMED` via Workspace Grep)
| Setting Key | Written By | Read By Home Setup Progress? | Read By Any Runtime UI or Business Logic in `education/`? | Verdict |
|---|---|---|---|---|
| `registrationFeeDzd` | `SettingsBusinessFiscalTab.tsx:1511` | Yes (`businessConfig.ts:1514`) | **NO.** Zero occurrences inside `src/components/screens/education/` (`EducationStudentsView`, `EducationCohortsView`, `EducationFinanceView`). | **DISCONNECTED (`UI-ONLY` config)** |
| `passingGradeOutOf20` | `SettingsBusinessFiscalTab.tsx:1521` | Yes (`businessConfig.ts:1505`) | **NO.** Zero occurrences in `EducationAttendanceView`, `EducationCohortsView`, `CertificateModal`, or `education` selectors. | **DISCONNECTED (`UI-ONLY` config)** |
| `minAttendancePercentForCertificate` | `SettingsBusinessFiscalTab.tsx:1532` | Yes (`businessConfig.ts:1505`) | **NO.** `CertificateModal.tsx` never verifies attendance percentage against `minAttendancePercentForCertificate` before issuing diplomas. | **DISCONNECTED (`UI-ONLY` config)** |

---

## 3. Observations (Evaluation Only)
- **O-EDU-SET-01 (`100%` Setting Disconnection — `3` of `3` Keys Unused at Runtime):** All `3` `education_cohort` parameters in `SettingsBusinessFiscalTab.tsx:1502-1535` are persisted and checked only by `businessConfig.ts:1505-1514` for setup progress bar calculation; none controls enrollment fee prefill, grade pass/fail thresholds, or certificate eligibility (`CONFIRMED`).
