# Screen Sheet — `medical_clinic`: Medical Certificates (`registrations`)

## 1. Header
- **Category & Roles:** `medical_clinic`; allowed in `MEDICAL_ROLES` (`roleCatalog.ts:1070-1188`) for `medecin_chef`, `doctor`, `branch_medical_director`. Blocked for `secretaire_medicale`, `infirmier`, `cadre_sante`, `caisse_facturation`, `dpo_compliance_officer`.
- **Route / Screen Key:** `'registrations'` (`App.tsx:1578-1579`; Sidebar `Certificats` / `Certificates`).
- **File:** `src/components/screens/medical/MedicalCertificatesView.tsx` (`20` direct AST interactive nodes).
- **What It Is For (1 line):** Official medical certificate issuer and archive (`Arrêt de Travail`, `Certificat Descriptif ITT`, aptitude/sport/dispense certificates) with CSV ledger export, official A4/A5 preview, PNG/SVG download, sharing, and print.

---

## 2–3. Layout & Data
1. **`ScreenHeaderBar` (`L580`):** Primary CTA `+ Nouveau Certificat`.
2. **`ScreenKpiBanner` (`L590`):** Certificate totals by type (`Arrêts de travail`, `ITT`, etc.).
3. **`ScreenPod` (`L627`):** `ScreenCollectionToolbar` + `UniversalDataCollection` (`L667`) + `KineticFilterModal` (`L750`).
4. **Slide-Over Inspector (`L762-940`):** `Ouvrir & Imprimer Certificat Officiel` (`L915`) and `Exporter le Registre CSV` (`L921`).
5. **Create Modal (`L941-1164`):** `LiveSegmentedControl` Certificate Type (`L980`), Patient (`L996`), Signing Doctor (`L1006`), conditional Employer (`L1023`, when `ArretDeTravail`), Start Date (`L1034`), End Date (`L1048`), conditional ITT Days (`L1110`, when `CertificatDescriptifITT`), Purpose/Destination (`L1124`), Clinical Findings (`L1137`), Cancel (`L1149`), Submit (`L1157` -> `handleCreateCertificate` -> `addCertificate` -> `REAL`).
6. **Print Modal (`L1165+`):** Close (`L1292`), PNG (`L1295`), SVG (`L1314`), Share (`L1333`), Print (`L1342` -> `window.print()`).

---

## 4–12. Controls, States & Vocabulary
- **Interactive Controls (`20` AST nodes — `MED-CRT-001`..`MED-CRT-020`).**
- **Hardcoded French (`54` AST items):** Creation form labels (`Organisme Employeur / Entreprise du Patient`, `Incapacité Totale de Travail (en jours)`, `Constatations Cliniques & Mentions Légales`, `Générer le Document Officiel`) and print view buttons (`Lancer l'Impression`) are French-only (`CONFIRMED`).

---

## 13. Observations (Evaluation Only)
- **O-MED-CRT-01 (`54` Hardcoded French Strings & Unchecked Prescriber Role):** `MedicalCertificatesView.tsx` hardcodes `54` French UI/legal form strings and lacks any `activeMedicalRole` check (`CONFIRMED`).
