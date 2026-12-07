# Screen Sheet — `appointment_service`: Services, Retail Boutique, Packages & Consent (`shop`)

## 1. Header
- **Category:** `appointment_service` (`CONFIRMED`: `src/components/screens/appointment/AppointmentServicesView.tsx:45`).
- **Roles:** Allowed on `'shop'` in `roleCatalog.ts:309-401` for `owner`, `reception_caisse`, `salon_manager`, `branch_director`, and `stock_buyer`. Excluded for `stylist` and `App.tsx:2098` `'staff'`. Internally delegates catalogue/retail/stock/suppliers to `<BoutiqueWorkspace category="appointment_service" ... />` using `resolveBoutiquePermissions`.
- **Files:**
  - `src/components/screens/appointment/AppointmentServicesView.tsx` (`629L`; `19` direct AST interactive nodes)
  - `src/components/screens/appointment/SalonPackagesConsentPanel.tsx` (`738L`; `27` direct AST interactive nodes)
- **How Reached:** Sidebar `'Soins & Boutique'` (`shop`), Home card `'salon-services'`, Quick Action `open-services`, or Command Palette. *(Note: `'staff'` Home card `'salon-services-staff'` targets `'scheduler'` instead of `'shop'`.)*
- **What It Is For (1 line):** Unified service menu + retail boutique workspace with service formulation/consumable BOM modal, prepaid treatment packages, gift card issuer, and Tattoo/Laser signed consent + photo archiving.

---

## 2. Layout
1. **`BoutiqueWorkspace` Shell (`L349-378`):** Provides standard Boutique tabs (Catalogue, Caisse/POS, Stock, Fournisseurs) plus `2` vertical tabs appended when `!perms.isReadOnlyAuditor` (`L318`):
   - `'packages'` (`Packages & Gift Cards` -> `<SalonPackagesConsentPanel mode="packages" />`)
   - `'consent'` (`Tattoo & Laser Consent` -> `<SalonPackagesConsentPanel mode="consent" />`)
2. **Extra Catalogue Header CTA (`L335-345`):** `+ New Service` (`AtriumButton`, shown when `perms.canManageCatalogue`).
3. **Service Form Modal (`KineticModalShell`, `L381-624`):**
   - Service Name, Category select (`9` options), Duration, Price (DZD), Commission (%), Consumables Cost (DZD), Buffer Time (min), Allergy Keywords, Consent Required checkbox, Stock Product BOM builder (select product + qty + add/remove chips), Description, Cancel & Save buttons.
4. **`SalonPackagesConsentPanel` (`mode="packages"`):**
   - **Prepaid Package Form (`L308-385`):** Client picker, Package Name, Sessions count, Price (DZD), Category, Expiry Date + active packages list showing remaining sessions/redemptions.
   - **Gift Card Form (`L429-480`):** Recipient Name, Phone, Amount (DZD), Code + active gift cards list with `Void` button.
5. **`SalonPackagesConsentPanel` (`mode="consent"`):**
   - **Medical Consent & Photo Archive Form (`L528-705`):** Client picker/manual name, Protocol Type select (`laser`, `tattoo`, `microblading`, `chemical_peel`, `keratin`), Linked Service select, Checklist checkboxes (`checklist`), Allergy disclosure checkbox (`allergiesAck`), Signature `<canvas>` + Clear button + Typed signature fallback, Before/After photo file inputs (compressed/stored as base64 data URLs via FileReader/image compress), Sign & Archive button + historical consent ledger.

---

## 3. Data Shown
- **Combined Catalogue (`L110-151`):** Merges `servicesCatalog` (`kind: 'service'`, `stockQuantity: 999`) + `products` (`kind: 'product'`).
- **Category Label Gap (`L34-43` vs `L431-441`):** `CATEGORY_LABELS` defines `Hair`, `Color`, `Spa`, `Nails`, `Facial`, `Bridal`, `Massage`, `Barber` (`8` keys, omitting `Hammam`, `Laser`, `Tattoo`), whereas the `<select>` offers `Hair`, `Nails`, `Facial`, `Bridal`, `Massage`, `Barber`, `Hammam`, `Laser`, `Tattoo` (`9` options, omitting `Color` and `Spa`).
- **Disconnected Commission Default (`L160`):** `handleOpenCreateModal` initializes `setFormCommission('40')`, ignoring `categorySettings.defaultCommissionPercent` (`35`).
- **Empty Role Gate (`L318`):** `if (perms.isReadOnlyAuditor) return [];` hides Packages & Consent tabs only for read-only auditors, yet `appointment_service` has **no** role with `isReadOnlyAuditor: true` (`roleCatalog.ts:309-401`).

---

## 4. Controls (`46` Direct AST Interactive Nodes Across 2 Files)

### 4A. `AppointmentServicesView.tsx` (`19` Direct Interactive Nodes)
| # | Line | Control | Type | Visible / Disabled | Action / Effect |
|---|---|---|---|---|---|
| 1 | `L336` | `'New Service'` / `'Nouvelle Prestation'` | `AtriumButton` | When `perms.canManageCatalogue` | Calls `handleOpenCreateModal` (`UI-ONLY` modal open). |
| 2 | `L397` | Modal `'Close'` (`X`) | `button` | Inside Service Modal | Closes `isServiceModalOpen` (`UI-ONLY`). |
| 3 | `L406` | Service form | `form` | Inside Service Modal | Calls `handleSaveService` -> `addServiceItem` / `updateServiceItem` (`REAL`). |
| 4 | `L407` | `'Intitulé du Soin'` | `LabelInput` | Inside Service Modal | Sets `formName` (`UI-ONLY`). |
| 5 | `L419` | `'Catégorie'` | `LabelSelect` | Inside Service Modal (`9` options) | Sets `formCategory`; auto-checks `formRequiresConsent` for `Tattoo`/`Laser` (`UI-ONLY`). |
| 6 | `L445` | `'Durée cabine (minutes)'` | `LabelInput` (`number`) | Inside Service Modal | Sets `formDuration` (`UI-ONLY`). |
| 7 | `L459` | `'Tarif Client (DZD)'` | `LabelInput` (`number`) | Inside Service Modal | Sets `formPrice` (`UI-ONLY`). |
| 8 | `L471` | `'Commission Styliste (%)'` | `LabelInput` (`number`) | Inside Service Modal | Sets `formCommission` (defaults to hardcoded `'40'`, `UI-ONLY`). |
| 9 | `L484` | `'Consumables Cost (DZD)'` | `LabelInput` (`number`) | Inside Service Modal | Sets `formCostPrice` (`UI-ONLY`). |
| 10 | `L495` | `'Buffer Time (min)'` | `LabelInput` (`number`) | Inside Service Modal | Sets `formBuffer` (`UI-ONLY`). |
| 11 | `L507` | `'Allergy Keywords'` | `LabelInput` | Inside Service Modal | Sets `formAllergyKeywords` (`UI-ONLY`). |
| 12 | `L522` | Consent required checkbox | `input[type=checkbox]` | Inside Service Modal | Toggles `formRequiresConsent` (`UI-ONLY`). |
| 13 | `L545` | `'Stock Product'` | `LabelSelect` | When `products.length > 0` | Sets `consumableProductId` (`UI-ONLY`). |
| 14 | `L558` | `'Qty'` | `LabelInput` (`number`) | When `products.length > 0` | Sets `consumableQty` (`UI-ONLY`). |
| 15 | `L568` | Add consumable button | `Button` | When `products.length > 0` | Appends/increments product in `formConsumables` (`UI-ONLY`). |
| 16 | `L580` | Remove consumable chip | `button` | Per added consumable | Removes item from `formConsumables` (`UI-ONLY`). |
| 17 | `L598` | `'Description & Protocole'` | `LabelInput` | Inside Service Modal | Sets `formDescription` (`UI-ONLY`). |
| 18 | `L609` | `'Annuler'` | `Button` | Inside Service Modal | Closes modal (`UI-ONLY`). |
| 19 | `L617` | `'Enregistrer'` | `Button` (`submit`) | Inside Service Modal | Submits `handleSaveService` (`REAL`). |

### 4B. `SalonPackagesConsentPanel.tsx` (`27` Direct Interactive Nodes)
| # | Line | Control | Type | Visible / Disabled | Action / Effect |
|---|---|---|---|---|---|
| 20 | `L308` | Package create form | `form` | `mode === 'packages'` | Calls `handleCreatePackage` -> `createSalonPrepaidPackage` (`REAL`). |
| 21 | `L309` | `'Client'` | `LabelSelect` | `mode === 'packages'` | Sets `pkgClientId` (`UI-ONLY`). |
| 22 | `L324` | `'Package Name'` | `LabelInput` | `mode === 'packages'` | Sets `pkgName` (`UI-ONLY`). |
| 23 | `L336` | `'Sessions'` | `LabelInput` (`number`) | `mode === 'packages'` | Sets `pkgSessions` (`UI-ONLY`). |
| 24 | `L347` | `'Price (DZD)'` | `LabelInput` (`number`) | `mode === 'packages'` | Sets `pkgPriceDzd` (`UI-ONLY`). |
| 25 | `L358` | `'Category'` | `LabelInput` | `mode === 'packages'` | Sets `pkgCategory` (`UI-ONLY`). |
| 26 | `L370` | `'Expires On'` | `LabelInput` (`date`) | `mode === 'packages'` | Sets `pkgExpiresAt` (`UI-ONLY`). |
| 27 | `L380` | `'Issue Package'` | `Button` (`submit`) | `mode === 'packages'` | Submits package creation (`REAL`). |
| 28 | `L429` | Gift Card create form | `form` | `mode === 'packages'` | Calls `handleCreateGiftCard` -> `createSalonGiftCard` (`REAL`). |
| 29 | `L431` | `'Recipient Name *'` | `LabelInput` | `mode === 'packages'` | Sets `gcRecipient` (`UI-ONLY`). |
| 30 | `L441` | `'Phone'` | `LabelInput` | `mode === 'packages'` | Sets `gcPhone` (`UI-ONLY`). |
| 31 | `L452` | `'Amount (DZD)'` | `LabelInput` (`number`) | `mode === 'packages'` | Sets `gcAmountDzd` (`UI-ONLY`). |
| 32 | `L463` | `'Code (Auto if blank)'` | `LabelInput` | `mode === 'packages'` | Sets `gcCode` (`UI-ONLY`). |
| 33 | `L473` | `'Issue Card'` | `Button` (`submit`) | `mode === 'packages'` | Submits gift card creation (`REAL`). |
| 34 | `L507` | `'Void {gc.code}'` | `button` | Per active gift card | Calls `voidSalonGiftCard(gc.id)` (`REAL`, no confirm). |
| 35 | `L528` | Consent archive form | `form` | `mode === 'consent'` | Calls `handleSaveConsent` -> `saveSalonConsentForm` (`REAL`). |
| 36 | `L542` | `'Client'` | `LabelSelect` | `mode === 'consent'` & `members.length > 0` | Sets `consClientId` & copies `fullName` (`UI-ONLY`). |
| 37 | `L558` | `'Client Name *'` | `LabelInput` | `mode === 'consent'` | Sets `consClientName` (`UI-ONLY`). |
| 38 | `L569` | `'Protocol Type'` | `LabelSelect` | `mode === 'consent'` | Sets `consProtocol` (`UI-ONLY`). |
| 39 | `L589` | `'Service'` | `LabelSelect` | `mode === 'consent'` & `servicesCatalog.length > 0` | Sets `consServiceId` (`UI-ONLY`). |
| 40 | `L607` | Consent safety checklist | `input[type=checkbox]` | Per protocol item | Toggles checklist key (`UI-ONLY`). |
| 41 | `L617` | Allergy acknowledgement | `input[type=checkbox]` | `mode === 'consent'` | Sets `allergiesAck` (`UI-ONLY`). |
| 42 | `L638` | `'Clear'` / `'Effacer'` | `button` | `mode === 'consent'` | Clears `<canvas>` signature pad (`UI-ONLY`). |
| 43 | `L657` | `'Or Typed Legal Name'` | `LabelInput` | `mode === 'consent'` | Sets `typedSignature` (`UI-ONLY`). |
| 44 | `L673` | Before photo upload | `input[type=file]` | `mode === 'consent'` | Reads/compresses image file into state (`UI-ONLY` until submit). |
| 45 | `L683` | After photo upload | `input[type=file]` | `mode === 'consent'` | Reads/compresses image file into state (`UI-ONLY` until submit). |
| 46 | `L692` | `'Sign & Archive Consent'` | `Button` (`submit`) | `mode === 'consent'` | Submits consent record + signature/photos (`REAL`). |

---

## 5. Row, Bulk Actions, Drawers, Modals, Print/Export & Vocabulary
- **Boutique Delegation:** Retail CRUD, POS checkout, stock adjustments, and supplier flows run through shared `BoutiqueWorkspace`. On custom services, Edit opens `handleOpenEditModal`, and Delete calls `deleteServiceItem`.
- **Hardcoded French (`11` + `2` AST `hardcodedStrings`):** Service Modal titles, labels, placeholders, toast error messages (`L219-236`), and button labels (`Annuler`, `Enregistrer`, `Intitulé du Soin`, `Tarif Client (DZD)`) are hardcoded French. Protocol labels (`L574-580`) are French/English partial.

---

## 13. Observations (Evaluation Only)
- **O-APT-SRV-01 (Disconnected `defaultCommissionPercent` & Category List Mismatch):** New services default commission to `'40'` (`L160`) rather than `businessConfig.categorySettings.defaultCommissionPercent` (`35`). Meanwhile `CATEGORY_LABELS` (`L34-43`) omits `Hammam`, `Laser`, and `Tattoo`, while the Category `<select>` (`L431-441`) omits `Color` and `Spa`.
- **O-APT-SRV-02 (Missing Role Restrictions in Packages/Gift Cards/Consent & Dead `isReadOnlyAuditor` Check):** `L318` hides vertical tabs only for `isReadOnlyAuditor` (no `appointment_service` role has this flag), allowing any `'shop'` role—including `stock_buyer` (catalog/inventory role per `roleCatalog.ts:391-400`)—to issue/void gift cards, create prepaid packages, and archive medical consent forms.
- **O-APT-SRV-03 (Hardcoded French Service Modal):** All inputs, validation toasts, and submit/cancel buttons in the Service Modal (`L395-619`) render French even in English/Arabic locales.
