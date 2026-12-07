# Screen Sheet — `medical_clinic`: Prescriptions & Studio Ordonnance (`shop`)

## 1. Header
- **Category & Roles:** `medical_clinic`; allowed in `MEDICAL_ROLES` (`roleCatalog.ts:1070-1188`) for `medecin_chef`, `doctor`, `branch_medical_director`. Blocked for `secretaire_medicale`, `infirmier`, `cadre_sante`, `caisse_facturation`, `dpo_compliance_officer`.
- **Route / Screen Key:** `'shop'` (`App.tsx:1576-1577`; Sidebar `Ordonnances` / `Prescriptions`).
- **Files:** `src/components/screens/medical/MedicalPrescriptionsView.tsx` (`26` direct AST interactive nodes) + `MedicalOrdonnancePersonalizerModal.tsx` (`19` AST nodes).
- **What It Is For (1 line):** Signed medical prescription (`Ordonnance`) composer with allergy/interaction override checks, one-click renewal, NGAP nomenclature reference tab, QR/WhatsApp sharing, PNG/SVG/Print export, and per-doctor prescription paper personalizer (`Studio Ordonnance`).

---

## 2. Layout
1. **`ScreenHeaderBar` (`L711`):** Header button `Studio Ordonnance` (`L715` -> opens `MedicalOrdonnancePersonalizerModal`) + Primary CTA `+ Nouvelle Ordonnance` (`isComposerOpen`).
2. **`BeadTabs` (`L735`):** `activeMainTab`: `'prescriptions' | 'ngap'`.
3. **Tab `'prescriptions'` (`L770-970`):** `ScreenCollectionToolbar` + `UniversalDataCollection` of signed/draft prescriptions.
4. **Tab `'ngap'` (`L971-1154`):** `ScreenKpiBanner` + `ScreenCollectionToolbar` + `UniversalDataCollection` of Algerian NGAP procedure tariffs (`K`, `CS`, `C`, etc.).
5. **Slide-Over Inspector (`L1167-1469`):** Configure Studio (`L1279`), Preview & Print (`L1420`), Share WhatsApp/QR (`L1426`), Pin/Unpin (`L1431`), Renew / Duplicate Rx (`L1436`).
6. **Modals:**
   - Composer Modal (`L1471-1787`): Prescribing Doctor, Target Patient, clinical allergy warning + Doctor Override switch (`L1607`) & Mandatory Override Reason (`L1618`), dynamic drug rows (`Add Drug` `L1639`, `DCI/Specialty`, `Delete line`, `Dosage`, `Frequency`, `Duration days`), Patient recommendations textarea, Cancel, Sign & Validate Rx (`L1774`).
   - Print Modal (`L1788-1960`): `Fermer`, `PNG`, `SVG`, `Partager` (`ShareArtifactModal`), `Lancer l'Impression` (`window.print()`).
   - `MedicalOrdonnancePersonalizerModal` (`19` AST nodes): Select Practitioner profile button, Paper format `A4 | A5` (`L192` — **local template state, NEVER reads `catSettings.ordonnancePaperSize`**), Print mode `preprinted_paper | full_digital` (`L199`), Doctor name, Specialty, Academic titles, Ordre des Médecins No., Cabinet Phone, Emergency Phone, Clinic Address, Theme Accent swatches (`L259`), Caducée Watermark switch (`L282`), Official Stamp switch (`L286`), Footer hours, Footer legal notice, Cancel, Print, Save Template (`L380`).

---

## 3–12. Controls, Settings Disconnect & Vocabulary
- **Interactive Controls:** `26` in `MedicalPrescriptionsView.tsx` (`MED-RX-001`..`MED-RX-026`) + `19` in `MedicalOrdonnancePersonalizerModal.tsx` (`MED-ORD-001`..`MED-ORD-019`).
- **Settings Disconnect (`CONFIRMED`):** `categorySettings.ordonnancePaperSize` (`SettingsBusinessFiscalTab.tsx:1623`) is NEVER read by `MedicalPrescriptionsView` or `MedicalOrdonnancePersonalizerModal` (`MED-ORD` reads `ordonnanceTemplate.paperFormat || 'A5'` from practitioner profile instead).
- **Hardcoded French (`64` in `MedicalPrescriptionsView` + `38` in `MedicalOrdonnancePersonalizerModal`):** Virtually all modal inputs, table tooltips, buttons (`Signer & Valider l'Ordonnance`, `Renouveler / Dupliquer traitement`, `Enregistrer le Modèle d'Ordonnance`), and print headers are hardcoded French (with partial `isAr` labels on toolbar/print close).

---

## 13. Observations (Evaluation Only)
- **O-MED-RX-01 (`ordonnancePaperSize` Setting Disconnected from Studio & Print):** `MedicalOrdonnancePersonalizerModal.tsx:192` and `MedicalPrescriptionsView.tsx` never inspect `categorySettings.ordonnancePaperSize`, relying solely on per-practitioner template state defaulting to `'A5'` (`CONFIRMED`).
- **O-MED-RX-02 (`102` Hardcoded French Strings Across Composer & Studio):** `MedicalPrescriptionsView` (`64`) and `MedicalOrdonnancePersonalizerModal` (`38`) contain French-only clinical composer and print customizer labels (`CONFIRMED`).
