# Screen Sheet — Shared Modals, Overlays & Cross-Vertical Dialogs (Group 0)

## 1. Header
- **Category:** Shared across all 16 verticals (`CONFIRMED`: mounted from `src/App.tsx` or imported by multiple category screens via `src/components/modals/` and `src/components/common/`).
- **Roles:** Varies per dialog (`ALL` for system/error/intro/guide/switch/print/share/scanner modals; manager rank `>= 4` PIN check in `PinVerificationModal`; role-gated host actions for invoicing/WMS/CRM/card studio).
- **Route / Screen Key:** Modal/Overlay hosts (no dedicated `ActiveScreen` route except public `?verify=` link intercept rendering `PublicVerifyScreen`, and fallback screen `AccessRestrictedView`).
- **Files Covered (`22` AST-extracted files = `175` interactive controls):**
  - Core System & Auth/Switch Modals:
    - `src/components/common/AccessRestrictedView.tsx` (`94` lines; `2` controls)
    - `src/components/common/ErrorBoundary.tsx` (`181` lines; `3` controls)
    - `src/components/modals/ConcurrencyConflictModal.tsx` (`273` lines; `4` controls)
    - `src/components/modals/WorkspaceSwitchConfirmModal.tsx` (`339` lines; `3` controls)
    - `src/components/modals/GlobalFacilitySwitchModalHost.tsx` (`66` lines; `0` controls — wrapper)
    - `src/components/modals/PinVerificationModal.tsx` (`302` lines; `9` controls)
    - `src/components/modals/VoucherModal.tsx` (`185` lines; `4` controls)
    - `src/components/modals/FeatureBlueprintModal.tsx` (`815` lines; `3` controls)
  - Print & Share Artifact Modals:
    - `src/components/modals/PrintSheetModal.tsx` (`480` lines; `8` controls)
    - `src/components/modals/ShareArtifactModal.tsx` (`301` lines; `9` controls)
  - Auto-ID, Card Studio & Public Verification:
    - `src/components/common/autoid/ClientSmartPassModal.tsx` (`115` lines; `0` controls — lazy shell)
    - `src/components/common/cards/CardStudioModalBody.tsx` (`1,794` lines; `48` controls)
    - `src/components/common/cards/CardCanvasPreview.tsx` (`230` lines; `0` controls — SVG/HTML canvas renderer)
    - `src/components/common/autoid/UniversalCameraScannerModal.tsx` (`462` lines; `9` controls)
    - `src/components/common/autoid/PublicVerifyScreen.tsx` (`435` lines; `6` controls)
  - Cross-Vertical Commercial, WMS & CRM Modals:
    - `src/components/common/invoicing/UnifiedInvoiceComposerModal.tsx` (`625` lines; `26` controls)
    - `src/components/common/invoicing/UnifiedInvoicePrintModal.tsx` (`569` lines; `7` controls)
    - `src/components/common/invoicing/UnifiedPaymentModal.tsx` (`372` lines; `12` controls)
    - `src/components/common/wms/WmsBarcodePrintModal.tsx` (`381` lines; `12` controls)
    - `src/components/common/crm/CrmPartyMergeModal.tsx` (`221` lines; `5` controls)
  - First-Run Intro & Guided Onboarding Portals:
    - `src/components/ui/AtriumIntroOverlay.tsx` (`1,445` lines; `2` controls)
    - `src/guide/components/GuidePortalOverlay.tsx` (`1,033` lines; `3` controls)
  - *(Other shared modals already inventoried in their primary Group 0 sheets: `CommandPaletteModal.tsx` -> `command-palette.md`; `AuditLogViewerModal.tsx` & `SettingsScreen` modals -> `settings.md`; `DesktopUpgradeModal.tsx` & `TenantLifecycleModal.tsx` -> `plan-upgrade.md`; `FastSwitchModal.tsx` -> `top-bar.md`; `StaffModal.tsx` -> `staff.md`.)*
- **How Reached:** Global hosts mounted in `App.tsx`, route-fallback (`AccessRestrictedView`), `?verify=` URL parameter (`PublicVerifyScreen`), crash boundary (`ErrorBoundary`), store state (`concurrencyConflicts`, `pendingFacilitySwitch`), and button triggers inside Clients/Invoicing/WMS/Onboarding/Print workflows.
- **What It Is For (1 line):** Complete shared modal, overlay, print/share, hardware-scan, card-studio, invoicing, and recovery layer serving all verticals.

---

## 2. Layout
1. **`AccessRestrictedView.tsx`:** Centered card (`max-w-lg`) displaying ShieldAlert icon, heading, description, 2-column context box (`Screen` & `Role · Category`), and 2 pill/rounded CTA buttons (`Return Home`, `Switch User`).
2. **`ErrorBoundary.tsx`:** Fullscreen recovery console card with alert icon, queued-mutations counter badge, and 3 action buttons (`Reload`, `Export Offline Queue`, `Reset Cache`).
3. **`ConcurrencyConflictModal.tsx`:** `Modal(xl)` -> Metadata bar (`entityLabel`, `Your Base vN`, `Server vN`, timestamp, pending queue counter `1 / N`) -> Field diff table of `LiveSegmentedControl` (`Mine` vs `Server`) or empty-divergence notice -> Footer (`Keep Server Version`, `Apply Selected Fields`, `Overwrite with Mine`).
4. **`WorkspaceSwitchConfirmModal.tsx` / `GlobalFacilitySwitchModalHost.tsx`:** Dark `#100D0B` `KineticModalShell` (`max-w-[460px]`) -> Close `X` button -> `V7ModalHaloArtwork` header -> Switch type pill + serif/condensed headline -> Transition card (`Current` business/branch -> `Destination` business/branch + target view/category/currency) -> Stacked `Confirm & Switch` pill + text cancel button.
5. **`PinVerificationModal.tsx`:** `KineticModalShell(sm)` -> Lock icon tile & `X` close -> Title/Desc -> Hidden `<input type="password" maxLength={4}>` + 4 clickable masked dot tiles -> Inline error text (with shake animation) -> `3x4` numeric touch keypad (`1-9`, `C`, `0`, Backspace) -> Footer (`Cancel`, `LiquidButton` `Confirm`).
6. **`VoucherModal.tsx`:** `Modal(md)` -> Active license entitlement card (`plan.name`, `Tier Rank #N`, Lifetime/Trial badge) -> Code `<form>` (`LabelInput` 20-char + format hint + full-width submit button) -> Optional result banner -> Divider -> 3 clickable preset sample voucher cards (`Starter`, `Pro`, `Enterprise`).
7. **`FeatureBlueprintModal.tsx`:** `KineticModalShell` -> Colored hero header with badge + `Close modal` `X` button -> `screenBadge` + 3 numbered mechanism cards (`mechanisms`) + bottom stat callout (`result.stat`) -> Footer (`Close`, `Apply & Continue`).
8. **`PrintSheetModal.tsx`:** Fullscreen backdrop (`z-[120]`) -> Sheet header (`title`, `subtitle`, `X`) -> Optional warning/popup-blocked banner -> Scrollable A4/80mm/CR80/label preview cards (each with watermark, accent border, legal ID summary, optional QR + barcode, sections, HTML `<table>`, signature boxes, footer note) -> Footer (`Copy text`, `PNG`, `SVG`, `Share`, optional `CSV`, `Close`, `Print / PDF`) + nested `ShareArtifactModal`.
9. **`ShareArtifactModal.tsx`:** Modal (`z-[130]`, `max-w-[580px]`) -> Header -> Split row (scrollable monospace/sans message preview + optional `AUTO-ID QR` box) -> Optional status note -> Action row (`Copy`, optional `Verify link`, optional `PNG`, optional `SVG`, `Share`, `WhatsApp` `<a>`, `Email` `<a>`, optional `PDF / Print`).
10. **`ClientSmartPassModal.tsx` + `CardStudioModalBody.tsx` + `CardCanvasPreview.tsx`:** Lazy `KineticModalShell(5xl)` (`z-[75]`) -> Dark hero studio bar (subject/batch title, card number/status/NDEF badge, export buttons `PNG (dpi)`, `PDF CR80`, `SVG`, `Share`, `ZIP + CSV`, `Print`, `X`) -> Spec toolbar (tabs `Design & Issue` / `80 Templates` / `NFC / RFID` OR batch layout buttons `CR80` / `80mm` / `A4 8-Up`, DPI `300`/`600`, `3mm Bleed` switch, conditional `Foil Mask` switch) -> Optional Batch ZIP progress bar -> Optional Foil warning + `Export Foil Mask PNG` -> Tab body (`studio`: Front/Back preview stage with `Both/Front/Back`, `Guides`, `RTL` switches + Right customizer for Series-0 typography/logo style/uppercase, 16 swatches + saved palettes + color picker + hex + reset, Business Name/Kind/ValidUntil/Logo upload/Engraved switch, Lifecycle card with short URL copy, `Issue/Update`, `Set Business Default`, `Reissue`, `Revoke`; `templates`: 5 series tabs × 16 = 80 template cards; `hardware`: WebNFC/WebSerial read/write + NDEF inspector + manual UID bind form + audit event list) + nested `ShareArtifactModal`.
11. **`UniversalCameraScannerModal.tsx`:** `KineticModalShell(xl)` (`z-[80]`) -> Hero header -> Live `<video>` viewport with dashed reticle, engine badge (`BarcodeDetector` / `ZXing` + `USB HID Ready`), `Switch Cam` (when `>1` camera), `Torch` toggle, and fallback error overlay -> Hardware strip (`Tap NFC Card`, `Connect RFID Serial`, `Batch Continuous Mode` checkbox) -> Manual / USB Wedge `<form>` (`LabelInput` + `Scan` submit) -> Optional `Recent Captures` list (max 8 items).
12. **`PublicVerifyScreen.tsx`:** Full-page public layout (`min-h-screen w-screen`) -> Colored verification status banner (`Verifying...`, `Authentic & Valid Signature`, `Token Expired`, `Standard Identifier (Unsigned)`, `Card Revoked or Lost`, `Invalid or Tampered Signature` + format pill) -> Split grid (`Credential Type`, `Issuer`, masked `Reference`, optional `Issued At`, optional `Expires At`, optional scale PLU box, masked Code-128 `StandardBarcodeSvg`, privacy disclaimer | large `IsoQrSvg` card) -> Action footer (`Copy link`, `PNG`, `SVG`, `Print`, optional `Open in workspace`, primary `Open Atrium` / `Back to Atrium`).
13. **`UnifiedInvoiceComposerModal.tsx`:** `KineticModalShell(4xl)` -> Header with `previewDocNumber` pill -> `FiscalDateWarningBanner` + optional IFU 0% TVA banner -> Row 1 (`Document Type`, `Issue Date`, `Due Date`, `Currency`) -> Row 2 (`Party / Client *`, `N.I.F.`, `R.C.`, `Address`) -> Conditional FX box (`currency !== 'DZD'`: FX rate + DZD equivalent) -> Dynamic Line Items section (`Add Line` + per-line `Description`, `Qty`, `Unit HT`, `TVA` select, `%` discount, `Remove line` icon) -> Settlement row (`Payment Method`, `Fiscal Stamp Basis`, `Global Disc. %`, `Retention %`) -> `Subject / Notes` + `Include stamp & signature` switch -> 5-tile live Totals bar (`Total HT`, `TVA`, `Timbre`, `Total TTC`, `Net à Payer`) -> `EntityAttachmentsPod` -> Footer (`Cancel`, `Save Draft`, `Issue & Number`).
14. **`UnifiedInvoicePrintModal.tsx`:** `KineticModalShell` (`max-w-md` 80mm / `max-w-4xl` A4) -> Hero bar (`displayNumber`, Draft/Official badge, `A4`/`80mm`, `PNG`, `SVG`, `Share`, `Print`, `X`) -> Printable sheet (either `80mm` thermal receipt layout OR full `A4` invoice with watermark, logo/legal IDs, client block, item table respecting `useResolvedPrintTemplate`, amounts in FR & AR words, IFU notice, TVA breakdown, totals box, signature blocks, Code-128 barcode + QR) + nested `ShareArtifactModal`.
15. **`UnifiedPaymentModal.tsx`:** `KineticModalShell(lg)` -> Header -> Party summary strip -> Form (`Amount Due (DZD) *`, `Payment Date *`, `FiscalDateWarningBanner`, `CheckoutRewardsWidget`, optional Net Cash strip, `Payment Method *` select, conditional Instrument row for `cheque`/`traite`: `Instrument # *`, `Bank`, `Due Date`, `Allocate to Open Documents` checklist, `Notes`, Footer `Cancel` + `Record Payment`).
16. **`WmsBarcodePrintModal.tsx`:** `KineticModalShell(4xl)` -> Hero bar (`PNG`, `SVG`, `Share`, `Print / PDF`, `X`) -> Spec bar (`40×25mm`, `50×30mm`, `Thermal 80mm`, `100×150mm AWB`, `A4 24-Up Sheet` + symbology `<select>` + `QR` checkbox + `Copies` number `1..24`) -> Scrollable multi-copy label grid/strip + nested `ShareArtifactModal`.
17. **`CrmPartyMergeModal.tsx`:** `KineticModalShell(xl)` -> Merge header + `X` -> 2-column comparison (`Source (Archived)` rose card vs `Target (Primary)` emerald card) -> `Swap source / target` button -> 4-tile impact summary (`Links`, `Notes`, `Tasks`, `Messages`) -> Optional opt-out preservation banner + immutable audit warning -> `Audit Reason` input -> Footer (`Cancel`, `Confirm Merge`).
18. **`AtriumIntroOverlay.tsx`:** Fixed fullscreen canvas (`z-[2147483000]`) with procedural SVG/Canvas animation (`ATRIUM` kinetic mark & 6-second WebAudio synth) + two floating pill buttons bottom-left (`Sound`) and bottom-right (`Skip intro`).
19. **`GuidePortalOverlay.tsx`:** React Portal (`document.body`) with spotlight scrim (`#gd-scrim`), conditional click blocker (`#gd-block`), target reticle (`#gd-ret`), 2-column tour/mission dialog (`#gd-card` with step label, animated `GuideAtriumMark`, title, body, optional pointer hint, CTA/secondary/skip buttons, segmented pips, and `V7NativeEmblem`), plus spring toast (`#gd-toast`).

---

## 3. Data Shown
- **Conflict Resolution (`ConcurrencyConflictModal`):** Reads live `s.concurrencyConflicts[0]` (`expectedVersion`, `serverVersion`, `detectedAt`, and object key diff excluding internal IDs/timestamps, `L9-80`).
- **License Vouchers (`VoucherModal`):** Reads live `s.subscription`; displays 3 **hardcoded** sample voucher codes (`ATR-STARTER-LIFE-A1B2-C3D4`, `ATR-PRO-LIFE-E5F6-G7H8`, `ATR-ENTERPRISE-LIFE-9988-7766`, `L31-44`).
- **Feature Blueprints (`FeatureBlueprintModal`):** Pure **static constant map** (`BLUEPRINTS`, `L1-690+`) keyed by onboarding goal (`stat` e.g. `+35%`, `100%`, `94%`, `0%`, etc.).
- **Card Studio (`CardStudioModalBody`):** Reads real/store `branding`, `clientCards`, `clientCardEvents`, `currentBusiness`; renders `CARD_TEMPLATE_REGISTRY` (`80` templates across `5` series `0..4`) and `ARTBOARD_BRAND_SWATCHES`. Default fallback QR URL uses `buildCardShortUrl(...)` when `qrToken` absent.
- **Public Verification (`PublicVerifyScreen`):** Queries `POST /api/scan/resolve` (for short card codes) or `verifyAutoIdWithServer` (`L89-118`) and falls back to client-side `parseAtriumToken(rawToken)` parsing; masks entity references (`L49-55`).
- **Unified Invoicing & Payments:**
  - `UnifiedInvoiceComposerModal`: Reads `s.effectiveStatutoryRate`, `useTaxRegimeContext()`, `useBusinessNumberingSeries().previewFor()`, computes live centime totals via `calculateUnifiedDocumentTotals()`.
  - `UnifiedInvoicePrintModal`: Uses `doc.fiscalHeaderSnapshot` + `useResolvedPrintTemplate(docType)` + `signAutoIdWithServer()` with offline fallback `ATRIUM:INV:<type>:<num>:<id>` (`L99-111`).
  - `UnifiedPaymentModal`: Filters live `s.unifiedDocuments` with `balanceDueCentimes > 0` for `partyId`/`partyName`, integrates `CheckoutRewardsWidget`.
- **CRM Merge (`CrmPartyMergeModal`):** Computes atomic move counts (`linksMovedCount`, `notesMovedCount`, `tasksMovedCount`, `commsMovedCount`) from live CRM store selectors via `planPartyMerge()`.
- **Offline Queue Crash Recovery (`ErrorBoundary`):** Reads `getOfflineQueueSnapshot()` (`pending` + `quarantined` count).

---

## 4. Controls
*(All **175** AST-extracted interactive elements across the 22 files are indexed in `inventory/elements.csv` under `G0-MOD-*` and reconcile `unreconciled=0`.)*

| File (Count) | Key Interactive Controls (Loc) | Notes / Conditions / Options |
|---|---|---|
| `AccessRestrictedView.tsx` (`2`) | `Return Home` (`:70`), `Switch User` (`:80`) | Triggers `setScreen('home')` and `openFastSwitch()` |
| `ErrorBoundary.tsx` (`3`) | `Reload` (`:137`), `Export Offline Queue` (`:149`), `Reset Cache` (`:161`) | Active only when uncaught React render error caught |
| `ConcurrencyConflictModal.tsx` (`4`) | Per-field `LiveSegmentedControl` `Mine`/`Server` (`:199`), `Keep Server Version` (`:231`), `Apply Selected Fields` (`:244`, visible `diffRows.length>0`), `Overwrite with Mine` (`:256`) | Disabled while `isSubmitting`; `Modal.onClose` dismisses conflict |
| `WorkspaceSwitchConfirmModal.tsx` (`3`) | Close `X` (`:184`), `Confirm & Switch` (`:304`), Cancel (`:322`) | Hosted by `GlobalFacilitySwitchModalHost.tsx` (`0` direct controls) |
| `PinVerificationModal.tsx` (`9`) | `X` close (`:159`), hidden `input[type=password]` (`:178`), dot strip `div` click (`:196`), digits `1-9` (`:240`), `C` clear (`:251`), `0` (`:260`), Backspace (`:269`), `Cancel` (`:282`), `LiquidButton` `Confirm` (`:289`, disabled `pin.length<4`) | Auto-submits on 4th digit (`L75,188`) |
| `VoucherModal.tsx` (`4`) | `<form>` (`:101`), `LabelInput` 20-digit code (`:103`), submit button (`:118`), 3 preset voucher `<button>` cards (`:159`) | Calls `redeemVoucher(code)` on submit |
| `FeatureBlueprintModal.tsx` (`3`) | `X` close (`:733`), `Close` (`:790`), `Apply & Continue` (`:799`) | Invoked from Onboarding goal cards |
| `PrintSheetModal.tsx` (`8`) | `X` close (`:221`), `Copy text` (`:393`), `PNG` (`:405`), `SVG` (`:413`), `Share` (`:421`), `CSV` (`:432`, if `onExportCsv`), `Close` (`:443`), `Print / PDF` (`:446`, disabled `pages.length===0`) | Supports `a4`, `80mm`, `label`, `40x25`, `50x30`, `100x150`, `cr80` |
| `ShareArtifactModal.tsx` (`9`) | `X` close (`:175`), `Copy` (`:209`), `Verify link` (`:220`, if `verifyUrl`), `PNG` (`:232`, if `pngBlobFactory`), `SVG` (`:243`, if `svgMarkup`), `Share` (`:252`), `WhatsApp` `<a>` (`:260`), `Email` `<a>` (`:269`), `PDF / Print` (`:279`, if `onOpenPrintPdf`) | Falls back to clipboard copy when `navigator.share` unavailable/blocked |
| `ClientSmartPassModal.tsx` (`0`) | Lazy `Suspense` wrapper around `CardStudioModalBody` (`:100`) | Displays fallback QR during chunk load |
| `CardStudioModalBody.tsx` (`48`) | Top bar (`PNG`, `PDF CR80`, `SVG`, `Share`, `ZIP + CSV`, `Print`, `X`); Toolbar (tabs `studio`/`templates`/`hardware` OR batch layouts `CR80`/`80mm`/`A4 8-Up`, DPI `300`/`600`, `3mm Bleed`, conditional `Foil Mask`, batch `Cancel`, `Export Foil Mask PNG`); Templates (5 series buttons + 80 template cards); Hardware (`Copy Short URL`, `Tap NFC`, `Write URL to NFC`, `Read USB RFID`, manual `form` + `LabelInput` + `Bind UID`); Studio (`both`/`front`/`back`, `Guides`, `RTL`, `Browse 80`, Series-0 `Uppercase` + 6 logo styles + 5 typography presets, swatches + saved palettes + color picker + hex input + reset color, `Business Name` max 40, `Card Kind` max 28, `Valid Until`, hidden file input + `Upload/Replace Logo` + remove logo + `Engraved` switch, copy short URL, `Save/Issue`, `Set Business Default`, `Reissue`, `Revoke`, `Reissue Active Card`) | `48` AST controls verified in `g0_modals.json` |
| `CardCanvasPreview.tsx` (`0`) | Pure SVG/HTML preview component with `IntersectionObserver` & `scrubBrandColor` handle | No interactive UI controls |
| `UniversalCameraScannerModal.tsx` (`9`) | `X` close (`:324`), `Switch Cam` (`:349`, if `devices.length>1`), `Torch` (`:362`), `Tap NFC Card` (`:384`), `Connect RFID Serial` (`:395`), `Batch Continuous Mode` checkbox (`:408`), manual `<form>` (`:417`) + `LabelInput` (`:419`) + `Scan` submit (`:431`) | Uses native `BarcodeDetector` when supported, else `@zxing/library` |
| `PublicVerifyScreen.tsx` (`6`) | `Copy link` (`:369`), `PNG` (`:379`), `SVG` (`:387`), `Print` (`:395`), `Open in workspace` (`:407`, if `isAuthenticated && onOpenInWorkspace`), `Open Atrium` / `Back to Atrium` (`:416`) | Unauthenticated `?verify=` verification page |
| `UnifiedInvoiceComposerModal.tsx` (`26`) | `X` close (`:301`), `Document Type` select (`:318`, 7 options), `Issue Date` (`:332`), `Due Date` (`:338`), `Currency` (`:344`: `DZD`/`EUR`/`USD`), `Party *` (`:361`), `N.I.F.` (`:368`), `R.C.` (`:374`), `Address` (`:380`), FX rate (`:390`, non-DZD), `Add Line` (`:412`), per-line (`Description`, `Qty`, `Unit HT`, `TVA`, `%`, `Remove line` disabled `<=1`), `Payment Method` (`:510`, 7 options), `Fiscal Stamp Basis` (`:524`, 3 options), `Global Disc. %` (`:534`), `Retention %` (`:540`), `Subject / Notes` (`:549`), `Include stamp & signature` switch (`:558`), `Cancel` (`:596`), `Save Draft` (`:599`), `Issue & Number` (`:609`) | Note: `docType` omits `'retour'` even though `DOC_LABELS` & `previewDocNumber` map includes it |
| `UnifiedInvoicePrintModal.tsx` (`7`) | `A4` (`:196`), `80mm` (`:205`), `PNG` (`:214`), `SVG` (`:217`), `Share` (`:220`), `Print` (`:223`), `Close` (`:226`) | Calls `incrementUnifiedPrintCount(doc.id)` before `window.print()` |
| `UnifiedPaymentModal.tsx` (`12`) | `X` (`:209`), `<form>` (`:223`), `Amount Due (DZD) *` (`:225`), `Payment Date *` (`:232`), `Payment Method *` (`:259`, 8 options), conditional cheque/traite (`Instrument # *`, `Bank`, `Due Date`), per-invoice allocation checkbox (`:318`), `Notes` (`:343`), `Cancel` (`:351`), `Record Payment` (`:354`) | Integrates `CheckoutRewardsWidget` (`onChange=setRewardsDraft`) |
| `WmsBarcodePrintModal.tsx` (`12`) | `PNG` (`:189`), `SVG` (`:197`), `Share` (`:205`), `Print / PDF` (`:213`), `X` (`:221`), 5 label size buttons (`40x25`, `50x30`, `80mm`, `100x150`, `a4_grid`) (`:243`), symbology `<select>` (`:255`) + 3 `<option>`s (`auto`, `ean13`, `code128`), `QR` checkbox (`:265`), `Copies` `1..24` (`:274`) | Batch or single-item label generator |
| `CrmPartyMergeModal.tsx` (`5`) | `X` (`:104`), `Swap source / target` (`:143`), `Audit Reason` (`:195`), `Cancel` (`:203`), `Confirm Merge` (`:206`) | Atomically merges source CRM party into primary target |
| `AtriumIntroOverlay.tsx` (`2`) | `Sound` toggle (`:1416`), `Skip intro` (`:1430`) | Also `Escape` finishes intro (`L1265`) |
| `GuidePortalOverlay.tsx` (`3`) | Primary CTA (`:958`), Secondary Skip/Next (`:970`), `Skip Tour/Mission` (`:980`) | `Escape` skips or closes tour (`L798`) |

---

## 5. Row and Bulk Actions
- **ConcurrencyConflictModal:** Per-field segmented source pick (`Mine` vs `Server`) combined with global `Keep Server Version` / `Apply Selected Fields` / `Overwrite with Mine`.
- **CardStudioModalBody:** Supports single-card mode (`subjects` absent/len=1) or **Batch Mode** (`subjects.length > 1`), unlocking `A4 8-Up` preview, abortable `Batch ZIP + CSV` rendering (`handleBatchZipExport`), and batch printing.
- **WmsBarcodePrintModal:** Supports `targets[]` array batch label printing across multiple SKUs/lots, multiplying each by `copies` (clamped `1..24`).
- **UnifiedPaymentModal:** Bulk-allocates a single payment across multiple checked open invoices (`selectedDocIds`).

---

## 6. Detail Drawers and Inspectors
- **Embedded Inspectors Inside Modals:**
  - `CardStudioModalBody` (`hardware` tab) includes NDEF tag record inspector (`UID`, record list, `Blank NDEF tag` state) and `Card Lifecycle & Scan Audit` timeline (`L1266-1325`).
  - `UnifiedInvoiceComposerModal` embeds `EntityAttachmentsPod` (`L587-592`) for attaching supporting files to invoices.
- **No secondary slide-over drawers** are opened by these modals; instead, Print modals nest `ShareArtifactModal` (`z-[130]`).

---

## 7. Modals and Popups (Triggers, Validation, Confirmation, Toasts)
- **Nested Modals:** `PrintSheetModal`, `UnifiedInvoicePrintModal`, `WmsBarcodePrintModal`, and `CardStudioModalBody` all open `ShareArtifactModal` on top (`z-[130]`).
- **Validation & Feedback:**
  - `VoucherModal`: Empty/invalid format triggers inline red alert card + `showToast({ type: 'error', title: t('voucher_invalid_title') })`.
  - `PinVerificationModal`: Invalid PIN triggers red text (`Incorrect PIN code or insufficient authorization rank`), `animate-shake` for `600ms`, and clears input (`L128-133`). Note: if `isDemoModeEnabled()` and no rank `>= 8` staff has a custom PIN (`!== '1234'`), `'1234'` passes (`L113-119`).
  - `UnifiedPaymentModal`: Validates non-zero amount/reward and requires `instrumentNumber` for `cheque`/`traite`; shows error toast if reward reservation fails (`L143-147`) and success toast when settled purely via rewards (`L180-184`).
  - `UnifiedInvoiceComposerModal`: Disables Save/Issue if `!partyName.trim()`; `handleSave` also silently returns early if all line descriptions are blank (`L206`, no error toast).
  - `CardStudioModalBody`: Shows logo validation error under upload control (`logoError`) and toasts on logo apply, card issue/update, default save, revoke, reissue, short URL copy, PNG/PDF/SVG/Foil/ZIP export, NFC/RFID bind & write (`showToast` prop).
- **Direct Delete/Destructive Confirmations:** `CardStudioModalBody`'s `Revoke` button (`L1741`) and `CrmPartyMergeModal`'s `Confirm Merge` (`L206`) execute **on single click** with no extra confirmation popup or hold gesture (though `CrmPartyMergeModal` itself is a confirmation summary modal).

---

## 8. Print and Export
- **Print Modals:** `PrintSheetModal` (`a4`, `80mm`, `label`, `40x25`, `50x30`, `100x150`, `cr80`), `UnifiedInvoicePrintModal` (`a4`, `80mm`), `WmsBarcodePrintModal` (`40x25`, `50x30`, `80mm`, `100x150`, `a4_grid`), `CardStudioModalBody` (`cr80`, `thermal80`, `a4_8up`), `PublicVerifyScreen` (`window.print()`).
- **File Downloads:**
  - PNG (`PrintSheetModal`, `ShareArtifactModal`, `PublicVerifyScreen`, `UnifiedInvoicePrintModal`, `WmsBarcodePrintModal`, `CardStudioModalBody` 300/600dpi + Foil spot mask PNG).
  - SVG (`PrintSheetModal`, `ShareArtifactModal`, `PublicVerifyScreen`, `UnifiedInvoicePrintModal`, `WmsBarcodePrintModal`, `CardStudioModalBody`).
  - PDF CR80 (`CardStudioModalBody` via `generateCardPrintPdfBlob`).
  - ZIP + manifest CSV (`CardStudioModalBody` via `exportBatchCardsZipWithManifest`).
  - Plain-text / Clipboard copy (`PrintSheetModal`, `ShareArtifactModal`, `PublicVerifyScreen`, `CardStudioModalBody`).
  - CSV (`PrintSheetModal` conditional `onExportCsv`).
  - JSON offline queue snapshot (`ErrorBoundary` `Export Offline Queue` calls `downloadQueueJson()`).
- **Print Preference Integration:** `PrintSheetModal`, `UnifiedInvoicePrintModal`, and `WmsBarcodePrintModal` all read `useResolvedPrintTemplate` (`showLogo`, `showQr`, `showSignature`, `accentColor`, `watermarkText`, `footerNote`, `visibleLegalIds`, `visibleColumns`)!

---

## 9. States
- **Loading / Suspended:** `ClientSmartPassModal` renders QR + payload while lazy-loading `CardStudioModalBody` (`L75-98`); `VoucherModal` passes `networkMode === 'force_skeleton'` to `<Modal isLoading>`; `PublicVerifyScreen` displays animated `QrCode` skeleton state while resolving server signature (`L211-243`); `UnifiedInvoicePrintModal` sets provisional `signedToken` immediately before `/api/auto-id/sign` completes.
- **Empty / No Data:** `PrintSheetModal` shows `No valid records selected for printing.` when `pages.length === 0` (`L252-259`) and disables `Print / PDF`. `ConcurrencyConflictModal` shows explicit no-field-divergence message when `diffRows.length === 0` (`L170-181`).
- **Offline / Error / Blocked Hardware:** `UniversalCameraScannerModal` catches missing `navigator.mediaDevices` / permission rejection and displays an inline camera error message inviting manual/HID/NFC/RFID fallback (`L142-151,374-379`); disables NFC/Serial buttons when WebNFC/WebSerial unsupported (`!isWebNfcSupported()`, `!isWebSerialSupported()`).
- **No Permission:** `AccessRestrictedView` acts as global no-permission screen for blocked routes.

---

## 10. Role Differences
- `PinVerificationModal`: Requires matching staff or currentUser with `max(roleRank, resolveRoleRank(category, role)) >= 4` (`L98-112`), OR demo fallback `'1234'` if no rank `>= 8` custom PIN exists.
- `PublicVerifyScreen`: Hides `Open in workspace` button unless `isAuthenticated && onOpenInWorkspace` (`L406-414`); toggles primary CTA between `Open Atrium` (public) and `Back to Atrium` (authenticated, `L417-427`).
- `GuidePortalOverlay`: Dynamically filters tour steps (`getVisibleTourSteps`) and role missions (`filterMissionsForRole`), and redirects non-admin `settings` targets to `'preferences'` (`L179-195`).
- All other utility modals (`PrintSheetModal`, `ShareArtifactModal`, `UniversalCameraScannerModal`, `VoucherModal`, `UnifiedInvoiceComposerModal`, `UnifiedPaymentModal`, `CrmPartyMergeModal`) do not enforce role checks internally — gating depends on callers.

---

## 11. Vocabulary
- **`t()` Key Usage:** Only `VoucherModal` (`9` keys), `ErrorBoundary` (`7` keys), `AccessRestrictedView` (`6` keys), and `WmsBarcodePrintModal` (`1` key) use `t()`. All `18` remaining files use inline `isAr ? ... : isEn ? ... : ...` helpers (`L()`, `mtxt()`). Zero missing locale keys (`missingLocaleKeys=0` in `g0_modals.json`).
- **Hardcoded Strings (`CONFIRMED`, `77` occurrences in `g0_modals.json`):**
  - `UnifiedInvoicePrintModal.tsx`: **25 hardcoded strings**, heavily French-only in A4 & 80mm templates even in EN/AR (`"Contre-valeur DZD (x"`, `"Arrêtée à la somme de :"`, `"Base TVA"`, `"Total Net HT"`, `"NET A PAYER"`, `"Timbre fiscal"`, `"Retenue ("`, `"Tél:"`)!
  - `UnifiedInvoiceComposerModal.tsx`: **10 hardcoded strings**, including bottom summary labels `"Total HT"`, `"Timbre"`, `"Total TTC"`, `"Net à Payer"` (`L564-580`) and `aria-label="Remove line"` (`L499`) not translated to EN/AR.
  - `CardStudioModalBody.tsx`: **13 hardcoded strings**, including English-only `LiveSwitch` `aria-label`s (`"Bleed 3mm"`, `"Metallic foil mask"`, `"Safe zone guides"`, `"Arabic RTL preview"`, `"Uppercase titles"`, `"Engraved monochrome logo"`).
  - `AtriumIntroOverlay.tsx`: Hardcoded English `aria-label="Atrium"`, `"Sound"`, `"Skip intro"` (`L1408-1435`).
  - `FeatureBlueprintModal.tsx`: Hardcoded English `aria-label="Close modal"` (`L738`).
  - `UniversalCameraScannerModal.tsx`: Hardcoded `"· USB HID Ready"` (`L345`).
  - `PinVerificationModal.tsx`: Backspace icon `<button>` (`L269`) and close `X` (`L159`), plus `UnifiedInvoiceComposerModal` `X` (`L301`) and `UnifiedPaymentModal` `X` (`L209`) have no `aria-label`.

---

## 12. What Each Control Does

| Modal / Group | Key Actions | Effect Type | Persistence Classification | Evidence |
|---|---|---|---|---|
| `AccessRestrictedView` | `Return Home` / `Switch User` | Navigation / UI state | `UI-ONLY` | `AccessRestrictedView.tsx:73,83` |
| `ErrorBoundary` | `Reload` / `Export Queue` / `Reset Cache` | Navigation / Export / Storage clear | `LOCAL-ONLY` (downloads offline queue JSON or clears local cache + reloads) | `ErrorBoundary.tsx` |
| `ConcurrencyConflictModal` | Segmented diff pick; `Keep Server` / `Merge` / `Overwrite` | Data change | `REAL` (dispatches `resolveConcurrencyConflictAction` to store + sync resolution queue) | `ConcurrencyConflictModal.tsx:96,106,121` |
| `WorkspaceSwitchConfirmModal` | `Confirm & Switch` / `Cancel` | Navigation / Context switch | `REAL` (switches active business/branch in store & reloads/routes) | `GlobalFacilitySwitchModalHost.tsx:51-52` |
| `PinVerificationModal` | Keypad / physical input / `Confirm` | Verification gate | `UI-ONLY` (validates client-side against loaded staff PINs or demo `'1234'`, invokes `onSuccess()`) | `PinVerificationModal.tsx:90-135` |
| `VoucherModal` | Preset fill; `Redeem Voucher` | Data change | `PARTIAL` / `LOCAL-ONLY` (calls `redeemVoucher` updating client `subscription` tier without server payment verification) | `VoucherModal.tsx:50` |
| `FeatureBlueprintModal` | `Close` / `Apply & Continue` | UI state / Onboarding callback | `LOCAL-ONLY` (applies chosen goal inside onboarding flow) | `FeatureBlueprintModal.tsx:794,802` |
| `PrintSheetModal` & `ShareArtifactModal` | `Copy`, `PNG`, `SVG`, `Share`, `WhatsApp`, `Email`, `CSV`, `Print` | Print / Export / UI state | `EXPORT` / `PRINT` (triggers browser print dialog or file download / clipboard / `wa.me` / `mailto:`) | `PrintSheetModal.tsx:97-170`, `ShareArtifactModal.tsx:69-155` |
| `CardStudioModalBody` | `Issue/Update Card`, `Reissue`, `Revoke`, `Set Business Default`, `Bind UID`, `Write NFC` | Data change / Hardware I/O | `REAL` (persists to `clientCards`, `businessCardBranding`, `clientCardEvents`, `crmCredentials` + optional WebNFC/WebSerial write) | `CardStudioModalBody.tsx:406-508,709-799` |
| `CardStudioModalBody` | Template/Series tabs, color/logo/typography customizer, `PNG`/`PDF`/`SVG`/`ZIP`/`Print` | UI state / Export / Print | `UI-ONLY` / `EXPORT` | `CardStudioModalBody.tsx:528-698,847-896` |
| `UniversalCameraScannerModal` | Camera / WebNFC / WebSerial / Manual scan | Hardware I/O / Event bus | `UI-ONLY` / `LOCAL-ONLY` (emits `ScanEvent` on `scanBus` & `onScanCaptured`) | `UniversalCameraScannerModal.tsx:120-127` |
| `PublicVerifyScreen` | Auto-verify on mount; `Copy`/`PNG`/`SVG`/`Print`/`Open` | API read / Export / Nav | `REAL` (calls `POST /api/scan/resolve` or `verifyAutoIdWithServer` with local token parse fallback) | `PublicVerifyScreen.tsx:86-118` |
| `UnifiedInvoiceComposerModal` | `Save Draft` / `Issue & Number` | Data change | `REAL` (calls `createUnifiedDocument` or `updateUnifiedDraft` in store + numbering + fiscal governance) | `UnifiedInvoiceComposerModal.tsx:208-262` |
| `UnifiedInvoicePrintModal` | `Print` + `PNG`/`SVG`/`Share`/`A4`/`80mm` | Data change / Print / Export | `REAL` (`incrementUnifiedPrintCount(doc.id)` on Print) + `EXPORT` | `UnifiedInvoicePrintModal.tsx:117-120` |
| `UnifiedPaymentModal` | `Record Payment` | Data change | `REAL` (reserves & commits reward redemptions + calls `recordUnifiedPayment` updating ledger & open invoices) | `UnifiedPaymentModal.tsx:124-187` |
| `WmsBarcodePrintModal` | Format/Symbology/QR/Copies + `PNG`/`SVG`/`Share`/`Print` | UI state / Print / Export | `PRINT` / `EXPORT` (respects `getAutoIdHardwareProfile().defaultLabelSize`) | `WmsBarcodePrintModal.tsx:43-53,133-220` |
| `CrmPartyMergeModal` | `Swap`, `Audit Reason`, `Confirm Merge` | Data change | `REAL` (calls `mergeCrmParties` migrating links, notes, tasks, comms & logging immutable audit) | `CrmPartyMergeModal.tsx:64-71` |
| `AtriumIntroOverlay` | `Sound` / `Skip intro` | UI state | `LOCAL-ONLY` (sets `sessionStorage['atrium-intro-seen'] = '1'`) | `AtriumIntroOverlay.tsx:1131-1262` |
| `GuidePortalOverlay` | `CTA` / `Secondary Next` / `Skip` | UI state / Navigation | `LOCAL-ONLY` (updates `guideController` tour/mission progress in local storage) | `GuidePortalOverlay.tsx:855-873` |

---

## 13. Observations (Evaluation Only)
- **O-MOD-01 (`VoucherModal` Client-Side Upgrade):** `VoucherModal.tsx:31-53` exposes clickable preset voucher codes (`ATR-STARTER-LIFE-A1B2-C3D4`, `ATR-PRO-LIFE-E5F6-G7H8`, `ATR-ENTERPRISE-LIFE-9988-7766`) and validates/redeems them client-side without server entitlement verification (`CONFIRMED`), mirroring `DesktopUpgradeModal`.
- **O-MOD-02 (Print Localization Gap in `UnifiedInvoicePrintModal` & Composer):** `UnifiedInvoicePrintModal.tsx` hardcodes `25` French strings (e.g., `"NET A PAYER"`, `"Arrêtée à la somme de :"`, `"Total Net HT"`, `"Timbre fiscal"`, `"Contre-valeur DZD"`) even when `language === 'en'` or `'ar'` (`L267-495`), and `UnifiedInvoiceComposerModal.tsx:564-580` hardcodes French summary labels (`CONFIRMED`).
- **O-MOD-03 (`docType` `'retour'` Missing from Composer Select):** `UnifiedInvoicePrintModal.tsx:37` and `UnifiedInvoiceComposerModal.tsx:174` map `retour`, yet the `Document Type` dropdown in `UnifiedInvoiceComposerModal.tsx:322-330` omits `'retour'` (`CONFIRMED`).
- **O-MOD-04 (Demo PIN Fallback & Missing `aria-label` Accessibility):** `PinVerificationModal.tsx:119` accepts `'1234'` when `isDemoModeEnabled()` and no rank `>= 8` staff has a non-`'1234'` PIN; multiple icon-only buttons (`PinVerificationModal:159,269`, `UnifiedInvoiceComposerModal:301`, `UnifiedPaymentModal:209`) lack `aria-label` (`CONFIRMED`).
- **O-MOD-05 (Silent No-Op on Empty Line Items in Composer):** In `UnifiedInvoiceComposerModal.tsx:206`, clicking `Save Draft` or `Issue & Number` when `partyName` is filled but all line descriptions are blank returns silently without displaying an error toast or inline validation message (`CONFIRMED`).
- **O-MOD-06 (Shared Modal Audit Complete & Category Modals Scope):** All `22` shared modal/overlay files have been inventoried; category-specific modals (`CcpSlipModal`, `ProjectBillingPortalPanel`, `PosCart` modals, `MemberDrawer`, `PrescriptionModal`, etc.) are inventoried separately inside each `<category>/modals.md` sheet.
