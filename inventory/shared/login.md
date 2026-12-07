# Shared Surface: Login, Intro Monolith & Fast Switch / Lock

**Group:** Group 0 — Shared Surfaces  
**Scope:** Authentication entry screen (`LoginScreen`), brand intro monolith (`AtriumMonolith` + `FiveCubesLogo`), and session lock / operator quick-switch modal (`FastSwitchModal`).

---

## 1. Header
- **Category:** Shared across all 16 categories (`App.tsx`) — CONFIRMED (`src/App.tsx`).
- **Roles:** Pre-authentication (all staff roles & Owner) for `LoginScreen`; authenticated active operator (any role) for `FastSwitchModal` — CONFIRMED (`src/components/auth/LoginScreen.tsx:36`, `src/components/auth/FastSwitchModal.tsx:33`).
- **Route / State Gate:**
  - `LoginScreen`: Rendered when `!isAuthenticated && !showPowerOnboarding && !isOnboardingOpen && !verifyParamToken` — CONFIRMED (`src/App.tsx`).
  - `FastSwitchModal`: Rendered via store flag `isFastSwitchOpen` (or when `sessionLockState.isLocked` triggers it in `App.tsx`) — CONFIRMED (`src/components/auth/FastSwitchModal.tsx:27-31`, `src/services/store.ts:39007-39024`).
  - `AtriumMonolith`: Rendered above content when `isIntroActive` is true (replayed from Onboarding via `handleReplayIntro`) — CONFIRMED (`src/components/auth/AtriumMonolith.tsx:67-85`).
- **Files:**
  - `src/components/auth/LoginScreen.tsx` (554 lines)
  - `src/components/auth/AtriumMonolith.tsx` (86 lines)
  - `src/components/auth/FastSwitchModal.tsx` (490 lines)
  - Store actions: `src/services/store.ts` (`login` L19298–19385, `loginWithPin` L19387–19455, `unlockActiveSessionWithPinAnd2fa` L38833–39034)
  - Supabase auth wrapper: `src/lib/supabase/services/authService.ts`
- **How reached:** Initial unauthenticated boot, clicking Log Out from `TopBar` / `FastSwitchModal`, clicking Fast Switch / Lock icon in `TopBar` or `Sidebar`, or auto-idle session timeout — CONFIRMED (`src/App.tsx`, `src/components/auth/FastSwitchModal.tsx:238-243`).
- **One-line purpose:** Authenticates an operator via Google OAuth, demo owner shortcut, email/phone, or 4-digit PIN, and locks/switches active terminal operators with optional Owner TOTP/recovery 2FA.

---

## 2. Layout
1. **`LoginScreen.tsx`:**
   - Full-screen dark gradient overlay (`fixed inset-0 z-50`), ambient top radial glow (`LoginScreen.tsx:130-132`).
   - Top-end floating Language Switcher pill (`LoginScreen.tsx:135-223`) with popover dropdown (`langMenuOpen`).
   - Centered `480px` glass panel (`LoginScreen.tsx:226-503`):
     - Brand Emblem header (`FiveCubesLogo`, `ATRIUM`, `login_subtitle`).
     - SSO & Demo strip (`Continue with Google`, `Quick Demo Access`).
     - Divider (`or sign in with password / PIN`).
     - 2-segment Auth Mode toggle (`Work Email` / `Quick PIN`).
     - Conditional inline error banner (`error`).
     - Mode body: either Email/Password form (`authMode === 'password'`) or 4-dot PIN indicator + `3×4` keypad (`authMode === 'pin'`).
     - Bottom footer divider + `"Create a Business"` onboarding trigger.
   - Conditional `KineticModalShell` for Forgot Password (`LoginScreen.tsx:506-549`).
2. **`FastSwitchModal.tsx` (`KineticModalShell`, `max-w-md`, `z-[9992]`):**
   - Header bar: lock/key icon tile, dynamic title (2FA / Session Locked / Staff Fast Switch & Lock), optional idle/manual lock subtitle, and close button (`X`, hidden when `isSessionLocked`).
   - Conditional PIN Lockout Alert banner with live 1-second countdown (`lockStatus.isLocked`).
   - Current Active Operator summary card (`fullName`, `role` badge, `email`, `"Active Operator"` green pill).
   - Main body (two mutually exclusive views):
     - **Normal / PIN view (`!pending2faPin`):** scrollable Staff Quick-Tap list (hidden when `isSessionLocked`), horizontal divider, 4-dot PIN indicator + inline error + `3×4` PIN keypad.
     - **2FA Challenge view (`pending2faPin`):** prompt banner + single TOTP/recovery code text input + error + `"Back to PIN"` / `"Verify & Unlock"` buttons.
   - Footer bar: either `"Welcome to Atrium"` (opens onboarding) or `phase2_sec_locked_footer_hint` (when locked), paired with `"Log Out"`.
3. **`AtriumMonolith.tsx`:**
   - Exports `FiveCubesLogo` SVG emblem (5-cube quincunx mark) and `AtriumMonolith` wrapper delegating full-screen intro playback to `AtriumIntroOverlay`.

---

## 3. Data Shown
| Element | Title / Label | Source / Storage | Type | Notes |
|---|---|---|---|---|
| Current language & auto flag | Language pill (`English` / `Français` / `العربية`) | `globalState.language`, `globalState.isLanguageAuto` (`LoginScreen.tsx:38-45`) | Real state / `localStorage` | Live indicator dot shown if `isLanguageAuto`. |
| Active operator card (`FastSwitchModal`) | `currentUser.fullName`, `role`, `email`, initial avatar | `globalState.currentUser` (`FastSwitchModal.tsx:278-300`) | Seed / active session | No external API fetch. |
| Staff quick-tap list (`FastSwitchModal`) | List of `StaffMember` records (`fullName`, `role`, `PIN ••••` / `Enter PIN`) | `selectCurrentStaffFromState(s)` (`FastSwitchModal.tsx:51,361-397`) | Seed / branch-scoped state | Displays `PIN ••••` whenever `stf.pinCode` is truthy. |
| Lockout remaining timer (`FastSwitchModal`) | Countdown `{lockStatus.remainingSeconds}s` | Computed via `evaluatePinAttemptLockout` + `1000ms` interval (`FastSwitchModal.tsx:72-83`) | Computed policy state | Derived from `securityPolicyByBusiness` & `pinAttemptTrackerByBusiness`. |
| Default Owner demo email | `'mehdisamih79@gmail.com'` | Hardcoded constant in `handleFastOwnerLogin` (`LoginScreen.tsx:73,285`) | Hardcoded constant | Also fallback emails in `store.ts:19347-19349`. |
| Helper PIN hint (on failed login) | `Invalid 4-digit PIN code. (Try 1234 for Owner, 5566 for Manager, 9988 for Cashier)` | Hardcoded fallback error in `store.ts:19455` | Hardcoded string | Exposed in store return message. |

*Tables / Charts / Filters:* None on Login, Monolith, or FastSwitch screens.

---

## 4. Controls
### 4.1 `LoginScreen.tsx` (18 AST-extracted interactive controls)
| Line | Label / Key | Type | Location | Visible / Disabled | Default / Options | Validation |
|---|---|---|---|---|---|---|
| 137 | Current language (`English`/`Français`/`العربية`) | `<button>` | Top-end header | Always / Never | Active language | None |
| 158 | `settings_system_default` | `<button>` | Lang popover | When `langMenuOpen` / Never | Auto system locale | None |
| 174 | `🇺🇸 English (US)` | `<button>` | Lang popover | When `langMenuOpen` / Never | `'en'` | None |
| 189 | `🇫🇷 Français` | `<button>` | Lang popover | When `langMenuOpen` / Never | `'fr'` | None |
| 204 | `🇩🇿 العربية (RTL)` | `<button>` | Lang popover | When `langMenuOpen` / Never | `'ar'` | None |
| 251 | `login_with_google` | `<button>` | SSO strip | Always / `isGoogleLoading` | — | Fails if Supabase env unset |
| 281 | `login_fast_access` (title: `Instant sign-in without Google OAuth`) | `<button>` | SSO strip | Always / Never | `'mehdisamih79@gmail.com'` | None |
| 308 | `login_with_email` | `<button>` (tab) | Mode switcher | Always / Never | Active by default (`'password'`) | Clears `error` |
| 325 | `login_with_pin` | `<button>` (tab) | Mode switcher | Always / Never | `'pin'` | Clears `error` |
| 357 | Password Sign-In Form | `<form>` | Body (`authMode === 'password'`) | In email mode / Never | — | Requires non-empty trimmed email (`LoginScreen.tsx:80`) |
| 359 | Work Email (`Email professionnel` / `Work Email` / `البريد الإلكتروني للعمل`) | `<LabelInput type="email">` | Form | In email mode / Never | `""` | Trimmed non-empty checked on submit |
| 376 | Forgot password? (`Mot de passe oublié ?` / `Forgot password?` / `نسيت كلمة المرور؟`) | `<button>` | Above Password input | In email mode / Never | — | None |
| 384 | Password (`Mot de passe` / `Password` / `كلمة المرور`) | `<LabelInput type="password">` | Form | In email mode / Never | `""` | **Not validated by store `login()`** |
| 398 | Remember this terminal | `<input type="checkbox">` | Below Password | In email mode / Never | `true` (`rememberDevice`) | None |
| 408 | Sign In to Atrium | `<AtriumButton type="submit">` | Form bottom | In email mode / Never | — | Triggers `handlePasswordSubmit` |
| 451 | PIN Keypad (`1,2,3,4,5,6,7,8,9,C,0,⌫`) | `<button>` (12 instances in map) | PIN body | When `authMode === 'pin'` / Never | 12 keys | Auto-submits `loginWithPin` at length `4`; resets on failure after `600ms` |
| 493 | Create a Business | `<button>` | Card footer | Always / Never | — | None |
| 539 | Back to Sign In | `<AtriumButton>` | Forgot Password Modal | When `forgotPasswordOpen` / Never | — | Closes modal |

### 4.2 `FastSwitchModal.tsx` (9 AST-extracted interactive controls)
| Line | Label / Key | Type | Location | Visible / Disabled | Default / Options | Validation |
|---|---|---|---|---|---|---|
| 248 | Close (`X` icon) | `<button>` | Modal header | Hidden when `isSessionLocked` / Never | — | `safeClose()` blocks close if locked |
| 303 | 2FA Verification Form | `<form>` | Body (`pending2faPin` set) | During 2FA step / — | — | Non-empty trimmed `totpCode` |
| 311 | `123456 / ABCD-EFGH` | `<input type="text">` | 2FA form | During 2FA step / Never | `""`, `autoFocus` | TOTP or recovery hash check in store |
| 329 | `phase2_sec_back_to_pin` | `<button>` | 2FA actions | During 2FA step / Never | — | Clears 2FA state |
| 343 | `phase2_sec_2fa_verify_btn` | `<button type="submit">` | 2FA actions | During 2FA step / `lockStatus.isLocked` | — | Submits `handleVerify2faSubmit` |
| 364 | Staff Quick-Tap card (`staff.map`) | `<button>` (1 per staff) | Switch Operator list | Hidden when `isSessionLocked` or `pending2faPin` / `lockStatus.isLocked` | Staff rows | Auto-calls `attemptPinUnlock(stf.pinCode)` if `pinCode` exists |
| 430 | PIN Keypad (`1..9`, `C`=`fast_switch_pin_clear`, `0`, `⌫`) | `<button>` (12 instances in map) | PIN pad | Hidden when `pending2faPin` / `lockStatus.isLocked` | 12 keys | Auto-calls `attemptPinUnlock` at 4 digits; lockout enforced |
| 454 | `onboarding_title` | `<button>` | Footer left | Hidden when `isSessionLocked` / Never | — | Closes modal & calls `onOpenOnboarding()` |
| 471 | `topbar_logout` | `<button>` | Footer right | Always / Never | — | Calls `logout(); onClose()` |

---

## 5. Row and Bulk Actions
- **Row actions (`FastSwitchModal.tsx:364-395`):** Clicking any `StaffMember` button triggers `handleQuickSelectStaff(stf)`. If `stf.pinCode` is set, it immediately invokes `attemptPinUnlock(stf.pinCode)` without requesting manual PIN typing (still runs 2FA prompt if staff is Owner and `owner2faEnabled` is true). If `stf.pinCode` is absent, prompts user to enter a 4-digit PIN below.
- **Bulk actions:** None.

---

## 6. Detail Drawers and Inspectors
None.

---

## 7. Modals and Popups
1. **Forgot Password Modal (`LoginScreen.tsx:506-549`):**
   - **Trigger:** Clicking `"Forgot password?"` (`L376`).
   - **Fields / Actions:** Read-only explanatory paragraph + card hint (`Recovery hint: Sign in with your registered account email or your 4-digit PIN.`) + single `"Back to Sign In"` primary button (`L539`) and backdrop close (`onClose`). Performs **no password reset email or token generation**.
2. **`FastSwitchModal` (`FastSwitchModal.tsx:197-487`):**
   - Opened via `TopBar` / `Sidebar` lock/switch trigger or idle timeout.
   - **Close behavior:** Backdrop click, `Escape` key, and `X` button are disabled whenever `isSessionLocked === true` (`L199-201,247`).
3. **Toasts:** None triggered directly inside `LoginScreen.tsx` or `FastSwitchModal.tsx` (errors render inline inside dark red alert containers).

---

## 8. Print and Export
None.

---

## 9. States
- **Loading:** `isGoogleLoading` disables Google button and replaces text with `'...'` (`LoginScreen.tsx:256,277`).
- **Empty:** If `staff` is empty in `FastSwitchModal`, the Switch Operator container renders zero rows while PIN pad remains usable (`L361-398`).
- **Error:** Inline `error` alert boxes in `LoginScreen` (`L344-353`) and `FastSwitchModal` (`L324-326`, `L422-426`); plus `lockStatus.isLocked` lockout countdown banner (`L259-275`).
- **Offline:** Password/email and PIN auth operate against in-memory / `localStorage` state without network calls (`store.ts:19298,19387,38833`); Google OAuth fails cleanly via `authService.signInWithGoogle()`.
- **No Permission / Suspended Staff:** Frozen or terminated staff (except sole active Owner) receive localized suspended error messages (`store.ts:19309-19321,19392-19404,38875-38887`).
- **Very Long List:** `FastSwitchModal` staff quick-tap list caps height with `max-h-40 overflow-y-auto` (`FastSwitchModal.tsx:360`).

---

## 10. Role Differences
- On `LoginScreen`: Identical UI pre-login; `store.login` / `store.loginWithPin` assigns `staff.role`, `roleRank`, and category sub-roles upon success (`store.ts:19336,19421`).
- On `FastSwitchModal`: Any role can open/use quick-switch; **Owner** candidates (`normalizeRbacRole === 'owner' || roleRank >= 8`) additionally trigger the 2FA TOTP/recovery challenge step if `policy.owner2faEnabled` is enabled (`store.ts:38943-38993`).

---

## 11. Vocabulary & Localization
- **27 unique `t()` keys** used across `LoginScreen.tsx` (7) and `FastSwitchModal.tsx` (20); **0 keys missing** in `en.json`, `fr.json`, or `ar.json` (verified by `g0_login.json`).
- **Hardcoded / inline ternary strings (not in locale files):**
  - `LoginScreen.tsx`: `🇺🇸 English (US)`, `🇫🇷 Français`, `🇩🇿 العربية (RTL)`, `ATRIUM`, `title="Instant sign-in without Google OAuth"`, inline ternary strings for divider (`or sign in with password / PIN`), `Work Email`, `Password`, `Forgot password?`, `Remember this terminal`, `Sign In to Atrium`, PIN prompts, onboarding prompt (`Setting up a new business or branch?` / `Create a Business`), and entire Forgot Password modal copy (`L519-547`).
  - `FastSwitchModal.tsx`: `placeholder="123456 / ABCD-EFGH"`, inline ternary for `Enter PIN` / `PIN requis` / `أدخل PIN` and missing-PIN guidance (`L188-192`).
  - `AtriumMonolith.tsx`: `aria-label="Atrium 5 Cubes Logo"`.
  - No category-specific terminology leakage observed.

---

## 12. Control Effects & Persistence Classification
| File:Line | Control | Effect Type | Persistence & Marker | Evidence |
|---|---|---|---|---|
| `LoginScreen.tsx:137-204` | Language menu & 4 locale options | Data change / UI | `LOCAL-ONLY` (store `language`, `isLanguageAuto`, `localStorage`) | `store.ts` `setLanguage` / `setSystemDefaultLanguage` |
| `LoginScreen.tsx:251` | `login_with_google` | Navigation / External Auth | `REAL` (when Supabase configured; errors otherwise) | `LoginScreen.tsx:58-70` -> `authService.signInWithGoogle()` |
| `LoginScreen.tsx:281` | `login_fast_access` | Data change / Navigation | `MOCK` / `LOCAL-ONLY` (hardcoded `'mehdisamih79@gmail.com'`, `'owner2026'`) | `LoginScreen.tsx:73-75` -> `store.ts:19298` |
| `LoginScreen.tsx:308,325` | `login_with_email` / `login_with_pin` | UI state | `UI-ONLY` (`setAuthMode`, `setError(null)`) | `LoginScreen.tsx:312-332` |
| `LoginScreen.tsx:357,359,384,408` | Password Login Form, Inputs, Submit | Data change / Navigation | `LOCAL-ONLY` (authenticates in memory + local persistence; **ignores `_password`**) | `LoginScreen.tsx:77-88` -> `store.ts:19298` |
| `LoginScreen.tsx:376` | Forgot password? button | UI state | `UI-ONLY` (`setForgotPasswordOpen(true)`) | `LoginScreen.tsx:378` |
| `LoginScreen.tsx:398` | Remember this terminal checkbox | UI state | **`UI-ONLY`** (`rememberDevice` state is never read or stored anywhere) | `LoginScreen.tsx:55,398-401` |
| `LoginScreen.tsx:451` | 3x4 PIN Keypad | Data change / Navigation | `LOCAL-ONLY` (`loginWithPin(newPin)` against `staff` + `'1234'` demo fallback) | `LoginScreen.tsx:90-103` -> `store.ts:19387` |
| `LoginScreen.tsx:493` | Create a Business | Navigation | `UI-ONLY` (`onStartOnboarding` opens `PowerOnboardingScreen`) | `LoginScreen.tsx:495`, `App.tsx` |
| `LoginScreen.tsx:539` | Back to Sign In | UI state | `UI-ONLY` (`setForgotPasswordOpen(false)`) | `LoginScreen.tsx:544` |
| `FastSwitchModal.tsx:248` | Close modal (`X`) | UI state | `UI-ONLY` (`safeClose()`) | `FastSwitchModal.tsx:101-104,250` |
| `FastSwitchModal.tsx:303,311,343` | 2FA Form, Code Input, Submit | Data change | `REAL` (optional Supabase `securityService.upsertSecurityPolicy` on recovery code) / `LOCAL-ONLY` | `FastSwitchModal.tsx:129-156` -> `store.ts:38833-39034` |
| `FastSwitchModal.tsx:329` | Back to PIN | UI state | `UI-ONLY` (clears `pending2faPin` & `totpCode`) | `FastSwitchModal.tsx:331-336` |
| `FastSwitchModal.tsx:364` | Staff Quick-Tap switch row | Data change | `LOCAL-ONLY` (reads `stf.pinCode` directly & calls `unlockActiveSessionWithPinAnd2fa`) | `FastSwitchModal.tsx:180-194,370` |
| `FastSwitchModal.tsx:430` | 3x4 Quick PIN keypad | Data change | `LOCAL-ONLY` / `REAL` (tracks failed attempts & lockout; optional 2FA recovery sync) | `FastSwitchModal.tsx:106-127,158-178,436` |
| `FastSwitchModal.tsx:454` | Welcome to Atrium (Onboarding) | Navigation | `UI-ONLY` (`safeClose(); onOpenOnboarding()`) | `FastSwitchModal.tsx:456-459` |
| `FastSwitchModal.tsx:471` | Log Out | Data change / Navigation | `LOCAL-ONLY` (`logout(); onClose()`) | `FastSwitchModal.tsx:475-478` |

---

## 13. Observations (Evaluation Only)
- **Password validation bypass (`LoginScreen.tsx:84`, `store.ts:19298`):** **CONFLICT** — Although `LoginScreen` collects a password field, `store.ts` declares `login = (identifier: string, _password?: string)` and ignores `_password` entirely; entering any arbitrary password (or leaving it blank) succeeds if the email or phone exists in `globalState.staff` or matches hardcoded demo emails (`owner@atrium.dz`, `bentouatitamer@gmail.com`).
- **Dead `rememberDevice` control (`LoginScreen.tsx:55,398-402`):** Toggle updates React state `rememberDevice` (default `true`) and is never referenced again in `LoginScreen` or passed to `login()`.
- **Dead helper function (`LoginScreen.tsx:115-127`):** `quickFillStaff` is defined with hardcoded `'demo123'` password and never bound in JSX.
- **Static Forgot Password dialog (`LoginScreen.tsx:506-549`):** Modal displays informational text only and triggers no email or voucher recovery workflow.
- **Hardcoded demo Owner shortcut & PIN hints (`LoginScreen.tsx:73,285`, `store.ts:19345-19360,19455`):** `"Quick Demo Access"` logs in as `'mehdisamih79@gmail.com'` with hardcoded `'owner2026'`, and invalid PIN errors reveal valid demo PINs (`1234`, `5566`, `9988`).
- **Quick-Tap staff PIN bypass (`FastSwitchModal.tsx:180-185,370`):** Clicking any staff row with a `pinCode` in `FastSwitchModal` automatically passes `stf.pinCode` into `attemptPinUnlock`, allowing operator switching without knowing or typing that staff member's PIN (unless Owner 2FA is active). Conversely, `FastSwitchModal` does **not** call the server-side `/api/staff/pin-unlock` endpoint (`server.ts`) even when connected.
- **Mixed localization strategy:** `LoginScreen` mixes 7 `t()` calls with ~10 hardcoded / inline ternary blocks, leaving the Forgot Password modal and form field labels outside `en/fr/ar.json`.
- **RTL & Accessibility:** `LoginScreen` rotates `<ArrowRight>` conditionally for Arabic (`L413`), and uses logical spacing (`end-`, `pe-`, `ms-auto`); however, PIN keypad buttons lack `aria-label` attributes on `⌫` / `C` icons and `input type="checkbox"` / Close (`X`) buttons omit explicit `aria-label`s.
