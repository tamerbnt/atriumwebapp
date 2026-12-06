# Atrium Branded Client Cards (v1)

This document describes the architecture, design contracts, print geometry, and security model of Atrium's 80 branded client-card system.

## 1. Template Registry & Versioning

- Registry location: `src/lib/cards/registry.ts`
- **80 immutable v1 templates** across **5 series (`0..4`, 16 cards each)**:
  - **Series 0 — Base Cards (16 configurable client foundations)**:
    - **4 layouts**: `cla` (Classique), `ban` (Bandeau), `tra` (Tranche), `her` (Héros).
    - **4 surfaces**: `cla` (Clair `#FFFFFF`), `som` (Sombre `#0C0D10`), `cou` (Couleur `var(--brand)`), `duo` (Duo gradient wash).
    - **Keys**: `base-cla-cla` .. `base-her-duo`.
    - **Interactive base customization**:
      - **6 logo formats (`baseLogoStyle`)**: `square_mono`, `round_color`, `wide_mono`, `tall_color`, `wide_color`, `none`.
      - **5 typography presets (`baseTypography`)**: `atrium`, `serif`, `geometric`, `slab`, `arabic_rtl` (forces RTL).
      - **Uppercase toggle (`baseUppercase`)**: `true` (default) or `false`.
  - **Series 1 — Historical & Vertical-Paired Styles (16)**: `s1-roman`, `s1-byz`, `s1-goth`, `s1-ren`, `s1-bar`, `s1-neo`, `s1-ind`, `s1-bp`, `s1-nou`, `s1-bau`, `s1-dec`, `s1-sw`, `s1-bru`, `s1-met`, `s1-dc`, `s1-fut`.
  - **Series 2 — Universal World & Pop Styles (16)**: `s2-egy`, `s2-isl`, `s2-jp`, `s2-roc`, `s2-acr`, `s2-pt`, `s2-cub`, `s2-con`, `s2-ds`, `s2-mcm`, `s2-pop`, `s2-op`, `s2-mem`, `s2-syn`, `s2-car`, `s2-aur`.
  - **Series 3 — Craft & Technical Styles (16)**: `s3-ama`, `s3-izn`, `s3-zel`, `s3-bat`, `s3-pap`, `s3-vit`, `s3-gra`, `s3-mos`, `s3-lac`, `s3-ori`, `s3-ste`, `s3-ris`, `s3-lin`, `s3-blu`, `s3-cir`, `s3-iso`.
  - **Series 4 — Heritage & Experimental Styles (16)**: `s4-cun`, `s4-may`, `s4-run`, `s4-gre`, `s4-man`, `s4-enm`, `s4-tap`, `s4-wov`, `s4-kin`, `s4-ter`, `s4-tim`, `s4-hol`, `s4-hal`, `s4-neo`, `s4-bra`, `s4-mar`.
- Series 1 templates map to suggested default verticals (`getSuggestedTemplateForVertical`), which users can freely override at any time across all 80 templates.
- **Immutability**: Released v1 templates are never structurally modified. Future changes must increment `version` (e.g., `s1-roman@2`) or introduce a new key.

## 2. Geometry, Bleed, Safe Zone & Locked Elements

- **CR80 physical dimensions**: `85.6 × 54.0 mm` (`296 × 187` design units, `11` unit corner radius).
- **3 mm bleed export**: `91.6 × 60.0 mm` (`1082 × 709 px` at 300 dpi, `2165 × 1417 px` at 600 dpi).
- **4 mm safe zone**: `14` design units inset (`x: 14..282`, `y: 14..173`). All customizable text, logo, QR plate, and barcode boxes remain inside this safe zone.
- **Locked elements**:
  - Front QR plate: `96 × 96` (`right: 14`, `top: 30`), opaque `#FFFFFF` background, pure `#0A0A0A` modules, 4-module quiet zone, 4 corner ticks (`--cq`). Brand colors never bleed onto the QR plate.
  - `"by Atrium"` signature chip: locked `#0A0A0A` with `#E8643F` mark at `right: 8`, `bottom: 7`.
  - Required `data-slot` markers on Front (`logo`, `business-name`, `qr`, `nfc`, `client-name`, `client-id`, `kind-label`, `atrium-signature`, plus `cli` on `s4-ter`) and Back (`barcode`, `nfc-hint`, `return-info`, `atrium-signature`).

## 3. Brand Color & OKLCH Contrast Calibration

- Color engine: `src/lib/cards/colorEngine.ts`
- Interactive color picker supports 60fps imperative DOM custom-property scrubbing (`--brand`, `--bd`, `--bl`, `--bi`) via `CardCanvasPreviewHandle.scrubBrandColor()`.
- Computes `--bi` (`#0A0A0A` or `#FFFFFF`) and adjusts lightness in **2% OKLCH steps** (`brandEffectiveHex`) whenever contrast against the template's `surfaceHex` drops below `3:1` (lines) or `4.5:1` (text), keeping both the user's `brandHex` and `brandEffectiveHex`. On Series 0 `Clair` and `Duo` light surfaces, bright user colors are automatically darkened for print readability.

## 4. Logos, Arabic RTL & Typography

- Fonts are self-hosted in `/public/fonts/cards/` (see `/public/fonts/cards/LICENSES.txt`) and loaded lazily via `src/lib/cards/fonts.css`.
- Uploaded logos (`<= 1.5 MB` PNG/JPG/WebP/SVG) undergo magic-byte validation, rejection of animated GIF/APNG/animated WebP, transparent margin auto-trim + `>= 512 px` verification, and strict SVG allowlist sanitization (`sanitizeLogoSvg`).
- Arabic text (`hasArabicText`) or Series 0 `arabic_rtl` preset automatically activates `dir="rtl"` and maps typography to `Amiri`, `Cairo`, or `Noto Sans Arabic`, while keeping QR, barcode, and `"by Atrium"` positions fixed.

## 5. Identifiers, Security & Print Exports

- **QR Short URL**: `https://<domain>/c/<token>` where `<token>` is a 26-char Base32 HMAC-SHA256 value derived from `(cardId, rotation)` using server secret `CARD_TOKEN_SECRET`. Only the SHA-256 `token_hash` is persisted in Supabase/memory.
- **Back Barcode**: Strict 12-digit numeric Code 128 Set C (`height >= 8 mm`, `10X` left/right quiet zones, `#0A0A0A` on `#FFFFFF`).
- **Revocation & Rotation**: Revoking or reissuing (`rotation + 1`) invalidates previous QR tokens immediately across `/c/:token`, `POST /api/scan/resolve`, and `PublicVerifyScreen`.
- **Exports**: 300/600 dpi PNG, CR80 2-page PDF (`91.6 × 60 mm`), standalone SVG (with full-bleed brand fill on colored surfaces like Series 0 `cou` and `s3-pap`), non-blocking async batch ZIP + UTF-8 BOM `manifest.csv`, and an **off-by-default** metallic foil separation mask (for `supportsFoil` templates) with QR/NFC keep-out windows.
