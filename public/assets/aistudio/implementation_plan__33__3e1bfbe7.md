# Multi-Palette & Light/Dark Theme System for Atrium

This plan delivers a production-ready colour theming engine for Atrium supporting four palettes (**Atrium Default**, **Calm**, **Colorful**, and **Professional**) across both **Light** and **Dark** modes (eight complete theme states), managed in **Settings → Preferences** with a **System (Auto)** option, simple colour previews per palette, guaranteed workspace-wide token switching, zero leakage from the default palette, and strict file-integrity and contrast verification.

## User Review & Critical Decisions

> [!IMPORTANT]
> Confirmed Phase 1 preferences and revised production safeguards govern the entire rollout.

- **Default Palette (`Atrium Default`)**: New sessions initialize on **Atrium Default** (the existing warm terracotta and sandstone look), while **Calm**, **Colorful**, and **Professional** appear as additional selectable palettes under their exact names.
- **Theme Mode Selector**: **Settings → Preferences** offers **System (Auto)**—tracking `prefers-color-scheme` live—alongside manual **Light** and **Dark** choices.
- **Simple Visual Preview in Preferences**: Each palette option renders a compact, live miniature preview (mini rail, panel frame, hero block, cards, primary CTA pill, module tiles, and swatch strip) driven purely by scoped palette/theme tokens so users preview exact Light and Dark colours before and after switching.
- **100% Isolated Switching & Zero File Corruption**: Non-default palettes completely override every surface, accent, status, border, scrollbar, tooltip, modal, and SVG stroke token via higher-specificity CSS cascade rules and clear any runtime inline accent overrides, ensuring zero terracotta/espresso colours leak into **Calm**, **Colorful**, or **Professional**, and all edits follow surgical, test-verified refactoring without breaking existing layouts or tokens.

---

## 1. Overview & Core Concept

- **What It Does**: Replaces ad-hoc and hardcoded colour values across the entire Atrium application with a unified CSS custom-property token architecture driven by root attributes `data-pal="default|calm|color|pro"` and `data-theme="light|dark"`. Switching either palette or mode swaps only CSS custom properties at the root—updating the shell, rail, top bar, Home view, secondary screens, drawers, modals, popovers, charts, and tooltips in a single paint frame.
- **Target Audience / Persona**: Facility administrators, studio operators, and front-desk teams working across bright daylight lobbies and dim evening shifts who need comfortable visual contrast, instant dark-mode adaptation, and distraction-free theme consistency.
- **Key Value**: Achieves production-grade visual reliability—instant pre-paint hydration (no flash of wrong theme), `≥ 4.5:1` WCAG AA contrast verified by automated tests across all eight states, and total parity across every screen.

---

## 2. User Experience & Visual Design

### Key User Flows
1. **Zero-Flash Startup**: Before React mounts, a lightweight pre-paint bootstrap reads any stored palette and theme mode; if unset, it activates **Atrium Default** + **System (Auto)**, resolves `light` or `dark` from `prefers-color-scheme`, and stamps `data-pal` and `data-theme` onto the document root immediately.
2. **Preferences Appearance Workspace**: Inside **Settings → Preferences**, two clear sections govern appearance:
   - **Theme Mode**: Three-way selector for **System (Auto)** (showing the currently detected OS mode), **Light**, and **Dark**.
   - **Colour Palette**: Four selectable cards (**Atrium Default**, **Calm**, **Colorful**, **Professional**), each displaying a **simple colour preview** (miniature app shell showing rail `--rail`, logo `--logo`, outer canvas `--app`, main panel `--panel`, hero card `--hero`, card surface `--card`, primary button `--pri`, and module/swatch dots) plus active state checkmark.
3. **Live Mode-Aware Preview & Instant Switch**: Switching **Theme Mode** updates both the live workspace and all four miniature palette previews simultaneously so users see exact dark-mode or light-mode previews of each palette. Clicking any palette card commits immediately without page reload.
4. **Live OS Sync**: While **System (Auto)** is active, operating system appearance changes trigger a real-time `matchMedia` listener that smoothly updates `data-theme` across the entire application.

### Visual Identity & Theme
- **Aesthetic Direction**: Change **only colours**—all geometry, spacing, corner radii, squircle smoothness, shadows, typography, and responsive grids remain untouched.
- **Four Palettes**:
  - **Atrium Default**: Existing warm sandstone frame, cream cards, terracotta accent, and obsidian/espresso hero.
  - **Calm** (`calm`): Sage and mist neutrals paired with deep forest rail/hero and soft mint-sage primary accent.
  - **Colorful** (`color`): Peach light canvas / deep indigo dark canvas, vivid coral-red primary action, royal violet hero, distinct `--m1`–`--m4` module square accents (peach, sky, mint, sun), and distinct first/second renewal avatar colours.
  - **Professional** (`pro`): Crisp cool-slate canvas and crisp white or midnight-navy surfaces with classic navy rail/hero and cobalt-blue primary action.
- **Complete Token Governance & Zero Current-Palette Leakage**:
  - Canonical tokens (`--app`, `--panel`, `--card`, `--chip`, `--tile`, `--m1`–`--m4`, `--line`, `--hover`, `--ink`, `--muted`, `--rail`, `--rail-ic`, `--rail-h`, `--rail-ict`, `--logo`, `--pri`, `--pri-h`, `--on-pri`, `--hero`, `--hero-t`, `--hero-m`, `--hero-b`, `--hero-line`, `--ok-bg`, `--ok-fg`, `--sk1`–`--sk3`, `--dash`, `--bar`, plus renewal avatar tokens `--av-r1` / `--av-r2`) serve as the single source of truth.
  - All legacy internal semantic aliases (surface, ink, hairline border, elevated popover, liquid button, switch, status, scrollbar, and focus variables) map directly to the canonical tokens inside each palette block—eliminating any residual terracotta, sandstone, or espresso hexes when **Calm**, **Colorful**, or **Professional** is active.
  - Hardcoded component hexes and raw white/black surface classes across **all screens**, top bar controls, navigation rail, cards, empty states, dropdowns, modals, and Preferences cards are replaced with CSS token bindings.
- **Strict Colour & Contrast Rules**:
  - **Accent Restraint**: Solid `--pri` is used strictly for the primary CTA button and active rail item (and progress fill / done check via `--bar`/`--pri`), never on cards, badges, or large containers.
  - **Single Hero Anchor**: Exactly one dark hero card per screen uses `--hero` (`--hero-t`, `--hero-m`, `--hero-b`, `--hero-line`).
  - **WCAG Contrast**: All text/surface combinations meet `≥ 4.5:1` (`--ink` and `--muted` on `--card`, `--panel`, `--chip`; `--hero-*` on `--hero`; `--on-pri` on `--pri`; `--ok-fg` on `--ok-bg`).
  - **Dual-Encoded Status**: The `"Actif"` status pill always pairs `--ok-bg`/`--ok-fg` with both its indicator dot and visible label.
  - **Intentional Dark-Mode Inversions**: `--on-pri` flips to dark ink against brightened dark-mode `--pri`; tooltips invert to `--ink` background with `--card` text; keyboard focus rings always use `--ink`.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Layered CSS Specificity & Full Legacy-Alias Mapping (Zero Leakage)**
  - *Chosen Approach*: Define `Atrium Default` tokens as the base layer and place `[data-pal="calm"]`, `[data-pal="color"]`, and `[data-pal="pro"]` (paired with explicit `:not([data-theme="dark"])` for light and `[data-theme="dark"]` for dark) in ordered, higher-specificity blocks that override **every** canonical token and **every** legacy semantic variable (surfaces, inks, borders, danger/status tones, liquid controls, focus rings, scrollbars, and selection highlights).
  - *Why*: Guarantees 100% complete theme switching across legacy and modern components alike without leaving warm terracotta borders, orange accents, or dark-espresso leftovers visible in other palettes.
  - *Alternatives Considered*: Defining only the 30 canonical tokens without rebinding legacy internal variables. Rejected because existing shared controls and screens still read legacy aliases and would display mixed palettes.

- **Decision 2: Neutralizing Inline Accent Overrides Outside `Atrium Default`**
  - *Chosen Approach*: Scope per-vertical inline accent injection exclusively to `data-pal="default"`; whenever `Calm`, `Colorful`, or `Professional` is selected, clear any inline accent variables from the root style object so the stylesheet palette tokens govern 100% of accent and highlight surfaces cleanly.
  - *Why*: Inline element styles always outrank CSS attribute selectors; clearing them prevents silent colour overrides that would break palette switching.
  - *Alternatives Considered*: Refactoring every vertical accent constant into separate CSS blocks. Unnecessary and risks conflicting with the three fixed curated palettes.

- **Decision 3: Token-Scoped Miniature Previews in Preferences**
  - *Chosen Approach*: Render each palette's simple preview card inside a locally scoped container carrying `data-pal="<id>"` and `data-theme="<resolvedTheme>"`, styled exclusively with canonical CSS tokens (`--app`, `--rail`, `--panel`, `--card`, `--hero`, `--pri`, `--m1`–`--m4`, `--ok-bg`, `--ok-fg`).
  - *Why*: Keeps zero hardcoded hexes inside JSX components, guarantees the preview always matches the actual rendered tokens 1:1 in both Light and Dark modes, and remains lightweight and clean.
  - *Alternatives Considered*: Hardcoding SVG colour swatches in React props. Rejected because it violates the zero-hardcoded-hex constraint and diverges if tokens are tuned.

- **Decision 4: Production Reliability, Persistence & Safe Rollout**
  - *Chosen Approach*: Register all palette/theme persistence keys in the central storage allowlist, handle restricted/unavailable `localStorage` and `matchMedia` gracefully, preserve existing default contrast tests untouched while adding automated WCAG `≥ 4.5:1` contrast and store state-transition tests for all eight palette/mode states, and audit every edited file via compilation, linting, architectural guard scripts, and live visual verification.
  - *Why*: Ensures zero runtime crashes, zero CI guard regressions, and zero syntax or visual corruption across the codebase.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram
```
┌─────────────────────────────────────────────────────────────────────────────┐
│ Pre-Paint Root Hydrator                                                     │
│ Reads saved palette ('default'|'calm'|'color'|'pro') & mode ('auto'|...)    │
│ Resolves initial data-theme via matchMedia -> stamps <html> before render   │
└──────────────────────────────────┬──────────────────────────────────────────┘
                                   ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ Central Theme & Palette State + Registered Storage                          │
│ State: palette, themeMode ('auto'|'light'|'dark'), resolvedTheme            │
│ OS Listener: live matchMedia('prefers-color-scheme: dark') when auto        │
│ Guard: clears inline vertical-accent overrides when palette !== 'default'   │
└──────────────┬───────────────────────────────────────────┬──────────────────┘
               │ sets data-pal + data-theme on root        │ binds UI
               ▼                                           ▼
┌──────────────────────────────────────┐   ┌──────────────────────────────────┐
│ Ordered CSS Token Cascade            │   │ Settings -> Preferences Tab      │
│ 1. Atrium Default (Light & Dark)     │   │ - Mode: Auto / Light / Dark      │
│ 2. Calm / Colorful / Pro (Light)     │   │ - 4 Palette Cards w/ Simple      │
│ 3. Calm / Colorful / Pro (Dark)      │   │   Scoped Token Mini-Previews     │
│ -> Rebinds ALL legacy + new tokens   │   └──────────────────────────────────┘
└──────────────┬───────────────────────┘
               │ pure CSS inheritance across workspace
               ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ Token-Only Workspace Components (Zero Hardcoded Hexes)                      │
│ ├── Shell, Rail & Top Bar (--app, --rail, --logo, --chip, --pri)            │
│ ├── Home Bento & Single Hero (--panel, --card, --hero*, --m1..--m4, --bar)  │
│ ├── Lists, Badges, Empty States & Avatars (--hover, --ok*, --sk1..3, --av*) │
│ └── Modals, Popovers, Tooltips & Secondary Screens (--line, --ink, --card)  │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State
- **Palette (`AppPalette`)**: `'default' | 'calm' | 'color' | 'pro'` mapped to **Atrium Default**, **Calm**, **Colorful**, and **Professional**.
- **Theme Mode (`AppThemeMode`)**: `'auto' | 'light' | 'dark'` (defaults to `'auto'`).
- **Resolved Theme (`AppTheme`)**: `'light' | 'dark'`, computed synchronously from `themeMode` or OS `prefers-color-scheme` and mirrored to `data-theme`, `data-atrium-theme`, and the dark utility class on root.
- **Storage Governance**: All local keys for palette, theme mode, and resolved theme are registered in the canonical storage registry and accessed through guarded safe-storage helpers.

### Interactive Component & State Mapping
- **Theme Mode Selector**: Switching to **System (Auto)** re-syncs immediately with the OS preference and activates the live listener; choosing **Light** or **Dark** applies an explicit override and locks `data-theme`.
- **Palette Selector with Simple Colour Preview**: Each card sets `data-pal` on click, updates root attributes and storage, and displays a live miniature colour layout (`data-pal` + active `data-theme`) so users visually compare background, rail, card, hero, accent, and module colours cleanly.
- **Automated Verification Pipeline**:
  - **Contrast Matrix Test**: Verifies every foreground/background token pair (including hero, primary CTA, muted text, status pills, dark tooltips, and checklist elements) reaches `≥ 4.5:1` across all eight states.
  - **Store & Guard Tests**: Verifies `auto` vs manual OS tracking, palette persistence, storage-registry compliance, TypeScript compilation, linting, and zero residual hardcoded component hexes across key workspace screens.
