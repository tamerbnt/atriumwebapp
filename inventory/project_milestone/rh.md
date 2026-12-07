# Screen Sheet — `project_milestone`: Ressources Humaines & Équipe Terrain (`ProjectRhView`)

## 1. Header
- **Category:** `project_milestone` (`CONFIRMED`: `src/App.tsx:1325-1327,1355-1447`).
- **Roles:**
  - `direction` (solo/executive, rank 8): permitted (`canAccessStaffScreen` `true`; `roleCatalog.ts:568`).
  - `rh` (standard/medium, rank 4): permitted on `home`, `pm_rh_talents`, `pm_rh_dossier`, `pm_rh_walkin`, `members`, `staff`, `tasks`, `website`, `preferences` (`CONFIRMED`: `src/utils/roleCatalog.ts:617-627`, `src/utils/routePermissions.ts:180-182`).
  - `chef_projet` / `project_manager`: `canAccessStaffScreen` (`roleCatalog.ts:581,586`, `staffRules.ts:253`) grants `staff` -> mounts `ProjectRhView`, though `Sidebar.tsx:367-413` omits `staff` for `chef_projet`.
  - Blocked for `account_director`, `crea`, `superviseur`, `compta`, `cfo_auditor` (renders `AccessRestrictedView` + logs `recordRouteAccessDenied` at `L152-166, L768-776`).
- **Route / Screen Keys (`src/App.tsx:1325-1327,1403-1409,1429-1430`):**
  - `pm_rh_talents` / `members` / `staff` (`initialTab="talents"`)
  - `pm_rh_dossier` (`initialTab="dossier"`)
  - `pm_rh_walkin` (`initialTab="walkin"`)
- **Files:**
  - `src/components/screens/project/ProjectRhView.tsx` (`1,645L`; `18` AST interactive nodes)
- **How Reached:** Sidebar (`nav_pm_rh_talents`, `nav_pm_rh_dossier`, `nav_pm_rh_walkin`), Top/Shared `'staff'` / `'members'` route (`project_milestone`), Home `rh` action cards (`CoreBusinessHomeViews.tsx:651-755`), or Command Palette.
- **What It Is For (1 line):** Talent pool directory, 4-pillar administrative dossier, CCP RIP validation, and walk-in onboarding form for field promoters and hostesses.

---

## 2. Layout
1. **Access Gate (`L768-776`):** Renders `AccessRestrictedView` when `!hasAccess` (`canAccessStaffScreen`).
2. **No `OfflineRetryBanner`** rendered on live screen (`CONFIRMED` — offline UI only appears on loading skeleton `SkeletonCollectionScreen`).
3. **`ScreenHeaderBar`** (`L800-824`): Dynamic tab title (`t('pm_rh_title_talents')` / `t('pm_rh_title_dossier')` / `t('pm_rh_title_walkin')`), secondary CSV Export CTA (`t('pm_rh_btn_export_excel')`), and primary `'New Candidate'` CTA (`t('pm_rh_btn_new_candidate')` -> switches to `'walkin'`).
4. **`BeadTabs`** (`L826-849`, `3` tabs): `talents` (count badge), `dossier` (`Dossier: {selectedTalent.fullName}`), `walkin`.
5. **`TabTransitionPanel`** (`L851-1445`):
   - **`talents` (`L866-1047`):** `ScreenKpiBanner` (3 KPI cards) -> `ScreenPod` (`ScreenCollectionToolbar` + `UniversalDataCollection<PMTalent>` List/Grid) -> `KineticFilterModal` (3 sections).
   - **`dossier` (`L1049-1244`):** Centered `max-w-4xl` `ScreenPod` card (`ListAdvancedMenuButton` + header avatar/verified badge/score + 2x2 grid of 4 Administrative Pillars + `'Back to pool'` button; or `EmptyState` if no `selectedTalent`).
   - **`walkin` (`L1246-1444`):** Centered `max-w-2xl` `ScreenPod` card (`ListAdvancedMenuButton` + 12-control onboarding `<form>`).
6. **Inspector (`L1447-1641`):** `KineticSlideOverInspector<PMTalent>` with `3` tabs (`overview`, `ccp`, `history`).

---

## 3. Data Shown
- **Store Slices (`L120-148`):** `pmTalents`, `branches`. *(Live store data; no hardcoded sample list, EXCEPT static 100% KPI & hardcoded doc status strings noted below.)*
- **`talents` KPI Banner (`L868-898`):**
  1. `Profils Actifs & Disponibles`: `activeCount` (`status === 'active'`), `'Certifiés RH'`, toggles `statusFilter` `'active'`.
  2. `Total Enrôlé`: displays `pmTalents.length` (`formatValue`), badge `'${pausedCount} en pause'`, toggles `statusFilter` `'paused'`.
  3. Dark card: `Grille Paie Bancarisée CCP` — **constant `100%`** (`valueCount: 100`, badge `'PTT SFP 01'`, `'Comptes CCP & Clés RIP vérifiés'`).
- **`talentColumns` (`L568-667`, default sort `fullName asc`, pinned rows first):**
  1. `t('pm_rh_col_talent')`: 40x40 portrait or 2-char avatar, `fullName`, `phone` (sortable).
  2. `t('pm_rh_col_location')`: `wilayaName`, `commune`.
  3. `t('pm_rh_col_ccp')`: `ccpNumber`, `'Clé: {ccpKey}'`.
  4. `t('pm_rh_col_consolidated_score')`: Amber star + `consolidatedScore`, `${completedMissionsCount} missions` (sortable).
  5. `t('pm_rh_col_mobility')`: `'Permis B'` badge (`hasDriverLicense`), `'Véhiculé'` blue badge (`isVehicleOwner`).
- **`dossier` 4 Pillars (`L1060-1215`):**
  - Header: portrait/avatar, `fullName`, conditional `'Vérifié par RH'` badge (`isHrVerified`), `age ans · Wilaya de {wilayaName} ({commune}) · {phone}`, `consolidatedScore / 5.0 ★`.
  - Pillar 1 (`pm_rh_pillar1_title`): `desiredRoles`, `languages` (`'Arabe, Français'` fallback), mobility flags.
  - Pillar 2 (`pm_rh_pillar2_title`): `ccpNumber`, `ccpKey`, static `'pm_rh_pillar2_verified'` green text.
  - Pillar 3 (`pm_rh_pillar3_title`): Static `'pm_rh_doc_cni'` -> `'pm_rh_doc_verified'` and `'pm_rh_doc_license'` -> `'pm_rh_doc_compliant'` (`CONFIRMED` — hardcoded compliant).
  - Pillar 4 (`pm_rh_pillar4_title`): `completedMissionsCount`, static `'pm_rh_history_reliability'` label *(never reads `absencesCount`)*, `hrNotes || 'Profil sérieux et ponctuel.'`.

---

## 4. Controls
*(Reconciles `1:1` with `18` AST-extracted interactive nodes in `cat_project.json` for `ProjectRhView.tsx`.)*

| Loc | Type | Label / Key | Visible / Disabled Conditions | Handler / Action |
|---|---|---|---|---|
| `L810` | `AtriumButton` | `t('pm_rh_btn_export_excel')` | Header (`always` across all 3 tabs) | `handleExportTalents()` (CSV export) |
| `L826` | `BeadTabs` | `'Onglets RH'` / `'HR Tabs'` / `'أقسام الموارد البشرية'` (`3` tabs) | Always | `setActiveTab(val)` *(shadowed if `initialTab` precedes target in cascade — see §13)* |
| `L1217` | `button` | `t('pm_rh_btn_back_pool')` | `dossier` when `selectedTalent` present | `setActiveTab('talents')` |
| `L1269` | `form` | Walk-in Candidate Form | `walkin` tab | `handleCreateTalent(e, 'walkin')` |
| `L1271` | `LabelInput` | `t('pm_rh_field_candidate_name')` (`required`) | `walkin` | `setFullName` |
| `L1283` | `LabelSelect` | `'Gender'` / `'Genre'` / `'الجنس'` (`Female \| Male`) | `walkin` | `setGender` |
| `L1295` | `LabelInput` (`number`) | `t('pm_rh_field_age')` | `walkin` | `setAge` (validated `18–75` if non-empty; defaults to `22`) |
| `L1306` | `LabelInput` (`email`) | `'Email'` | `walkin` | `setEmail` (regex validated if non-empty) |
| `L1319` | `LabelInput` (`tel`) | `t('pm_rh_field_phone')` (`required`) | `walkin` | `setPhone` (validated via `validateAlgerianPhone`) |
| `L1331` | `LabelSelect` (searchable) | `t('pm_rh_field_wilaya')` (`ALGERIAN_WILAYAS`) | `walkin` | `setWilayaCode` |
| `L1344` | `LabelInput` | `t('pm_rh_field_commune')` | `walkin` | `setCommune` |
| `L1363` | `button` (×4 map) | Desired Role toggles (`Animator \| Hostess \| Supervisor \| MysteryShopper`) | `walkin` | `handleToggleDesiredRole(roleOpt.id)` |
| `L1389` | `LiveSwitch` | `'Driver License (B)'` / `'Permis B'` | `walkin` | `setHasDriverLicense` |
| `L1403` | `LiveSwitch` | `'Vehicle Owner'` / `'Véhiculé'` | `walkin` | `setIsVehicleOwner` |
| `L1412` | `LabelInput` | `t('pm_rh_field_ccp_hint')` (`required`) | `walkin` | `setCcpNumber` (validated via `validateCcpAccount`) |
| `L1424` | `LabelInput` | `t('pm_rh_field_key_hint')` (`required`) | `walkin` | `setCcpKey` (validated via `validateCcpAccount`) |
| `L1437` | `AtriumButton` (`submit`) | `'Save to Pool'` / `'Enregistrer dans le Répertoire'` | `walkin` | Submits `handleCreateTalent(e, 'walkin')` |
| `L1627` | `InspectorWideButton` | `'Ouvrir le Dossier Administratif Complet'` | Inspector `'overview'` tab | Sets `selectedTalent`, closes Inspector, switches tab to `'dossier'` |

*(Plus `ScreenHeaderBar` `'New Candidate'` CTA, `ScreenKpiBanner` toggles, `ListAdvancedMenuButton`, `ScreenCollectionToolbar`, `UniversalDataCollection` controls, `KineticFilterModal`, and `KineticSlideOverInspector` tabs/actions.)*

---

## 5. Row and Bulk Actions
- **Talents Collection (`UniversalDataCollection`, `L937-980`):**
  - Bulk Selection Bar: `'Activer Profils'` (`batchUpdatePmTalentStatus(ids, 'active')`) + Bulk Delete (`batchDeletePmTalents(ids)`).
  - Hover Fan (`getFanActions`): `'Dossier'` (opens `'dossier'` tab for talent), `'Suspendre'`/`'Activer'` (`updatePmTalentStatus(id, 'paused'|'active')`), `'Épingler'`/`'Détacher'` (`handleTogglePin`).
  - Detail Bar (`getDetailActions`): `'Dossier Complet'`, `'Suspendre'`/`'Activer'`.

---

## 6. Detail Drawers and Inspectors
**`KineticSlideOverInspector<PMTalent>` (`L1447-1641`, `3` tabs):**
- **Tab 1 — `'overview'` (`Profil & Mobilité` / `الملف`):**
  - `Actions Rapides` (`3`): `'Suspendre'`/`'Activer'`, `'Dossier 4 Piliers'`, `'Épingler'`/`'Détacher'`.
  - `InspectorBigStat`: `★ {consolidatedScore} / 5.0` (`completedMissionsCount · Vérifié RH`).
  - `Coordonnées & Mobilité` KV Card (`Wilaya`, `Téléphone` with `copyText`, `Rôles`, `Permis & Véhicule`, `Validation RH`).
  - `Notes Évaluation RH`: `InspectorNotesField` saving to **local React state `notesByTalent`** + `registerUndoEntry`.
  - `InspectorWideButton`: `'Ouvrir le Dossier Administratif Complet'`.
- **Tab 2 — `'ccp'` (`CCP PTT SFP 01`):**
  - `InspectorBigStat`: `${ccpNumber} / ${ccpKey}` validated live by `validateCcpAccount(ccpNumber, ccpKey)` (`ok` or `danger`).
  - `Pièces Administratives`: Static `pm_rh_doc_cni` -> `'Vérifiée'`; `pm_rh_doc_license` -> `'Permis B OK'` / `'Non requis'`.
- **Tab 3 — `'history'` (`Historique` / `الأداء`):**
  - `Performance Missions Terrain`: `Missions Réalisées`, `Note Moyenne Missions`, `Absences Injustifiées` (`absencesCount`), and `InspectorProgressBar` (`(consolidatedScore / 5) * 100 %`).

---

## 7. Modals and Popups
1. **`KineticFilterModal` (`talents`, `L1035-1045`):**
   - `Statut Animateur` (`All | active | paused | in_review`)
   - `Mobilité Terrain` (`All | license | vehicle`)
   - `Wilaya` (`tiles`: `all | 16 - Alger | 31 - Oran | 25 - Constantine | 19 - Sétif | 09 - Blida`)
2. **Toasts (`L406, L426, L435, L445, L455, L464, L473, L484, L565`):** Pin/unpin info, missing tenant/branch error, validation warnings (name, Algerian phone, age 18–75, >=1 role, email regex, CCP RIP checksum error), CSV export info, plus store toasts inside `addPmTalent` / `updatePmTalentStatus`.
   - *(Note `formSubmittedSuccess` state at `L227, L524` is set to `true` for 1.5s on walk-in creation, **but no JSX banner in the file renders `formSubmittedSuccess`!**)*

---

## 8. Print and Export
- **Team Directory CSV (`handleExportTalents`, `L539-566`):** Downloads `repertoire_equipe_YYYY-MM-DD.csv` (`8` hardcoded French headers: `Nom & Prénom`, `Wilaya`, `Commune`, `Téléphone`, `N° CCP`, `Clé`, `Score Global`, `Statut`), honoring active filters, search, and pin sort (`sortedTalents`).
- **No Print Templates** directly in `ProjectRhView`.

---

## 9. States
- **Permission Denied (`L768-776`):** Renders `AccessRestrictedView` + calls `recordRouteAccessDenied`.
- **Skeleton (`L778-796`):** `SkeletonCollectionScreen` (`3` KPIs, `5` cols) when `showSkeleton && (pmTalents.length === 0 || networkMode === 'force_skeleton')`.
- **Empty State:** `talents` uses `UniversalDataCollection` empty CTA -> `'walkin'`; `dossier` shows `pm_rh_no_talent_selected` + `'Back to pool'` CTA when `selectedTalent` is null.

---

## 10. Role Differences
- Explicit gate via `canAccessStaffScreen('project_milestone', effectiveRole)` (`L149-150`): allows `direction`, `rh`, and `chef_projet` (blocks `account_director`, `crea`, `superviseur`, `compta`, `cfo_auditor`).
- Inside `ProjectRhView`, permitted roles share identical UI and mutation rights.

---

## 11. Vocabulary
- **Mixed `t()` + Inline Trilingual + French Hardcodes (`CONFIRMED`):** `25` `t()` keys (`0` missing keys) + `28` AST-flagged hardcoded strings.
- **French-Only Gaps in EN/AR (`CONFIRMED`):** Toolbar status pills (`Tous | Actifs | En pause`), Bulk button `'Activer Profils'`, Fan/Detail actions (`'Dossier'`, `'Suspendre'`, `'Activer'`, `'Épingler'`), Filter Modal options, Walk-In tab label (`Dossier: X` omits AR/EN), and Inspector UI (`Actions Rapides`, `Coordonnées & Mobilité`, `Notes Évaluation RH`, `CCP PTT SFP 01`, `Performance Missions Terrain`, `Pièces Administratives`).

---

## 12. What Each Control Does

| Control / Group | Effect Type | Persistence Classification | Evidence |
|---|---|---|---|
| `BeadTabs`, `Export CSV`, Search, Filters, ViewMode, Inspector tabs | UI state / Navigation | `UI-ONLY` | `ProjectRhView.tsx:810,826,900,1447` |
| Talent Status Toggle (`Activer`/`Suspendre`) & Bulk Activate / Delete | Data change | `REAL` (`updatePmTalentStatus`, `batchUpdatePmTalentStatus`, `batchDeletePmTalents`) | `ProjectRhView.tsx:725,961,966,1554` |
| Walk-In Candidate `<form>` Submit (`L1269`) | Data change | `REAL` (`addPmTalent` after phone, age, email, role & CCP RIP checksum validation; auto-switches to `'talents'` after 1.5s) | `ProjectRhView.tsx:421-537` |
| Pin Toggle (`L729, L1568`) | UI state | **`UI-ONLY`** (`pinnedTalentIds` local `Set`) | `ProjectRhView.tsx:210,400` |
| Inspector `InspectorNotesField` (`Notes Évaluation RH`, `L1596`) | UI state | **`UI-ONLY`** (`notesByTalent` local React `useState` + `registerUndoEntry`; **never calls store/DB update**) | `ProjectRhView.tsx:207,1596-1623` |
| Team Directory CSV Export | Export | `LOCAL-ONLY` (`downloadCsvSafe`) | `ProjectRhView.tsx:539-566` |

---

## 13. Observations (Evaluation Only)
- **O-PMRH-01 (`initialTab` Locks `BeadTabs` Cascade, `CONFLICT`):** `L177-182` cascades `dossier` -> `walkin` -> `talents` via `|| initialTab === X`. From `pm_rh_dossier` (`initialTab="dossier"`), neither `'talents'` nor `'walkin'` tabs can be activated via `BeadTabs` or Header CTA; from `pm_rh_walkin`, `'talents'` is locked out (including the `setActiveTab('talents')` redirect at `L535`) (`CONFIRMED`).
- **O-PMRH-02 (Constant KPI `100%` & Hardcoded Document Verification Badges):** The dark KPI card (`L888-897`) always displays `100%` without inspecting `pmTalents` CCP validity; `dossier` Pillar 3 (`L1170-1188`) and Inspector `'ccp'` tab (`L1511-1514`) always display CNI & Driver License as `'Vérifiée'`/`'Conforme'`; Pillar 4 (`L1206-1207`) shows a static string instead of `selectedTalent.absencesCount` (`CONFIRMED`).
- **O-PMRH-03 (Volatile HR Notes, Dead `formSubmittedSuccess` UI, & Unused `photoUrl` State):** `InspectorNotesField` (`L1596-1623`) only updates component state `notesByTalent` (lost on refresh); `formSubmittedSuccess` (`L227, L524`) is toggled for `1.5s` on submit with zero rendered success banner in JSX; `photoUrl` state (`L226, L510, L534`) has no form input (`CONFIRMED`).
- **O-PMRH-04 (`Wilaya` Filter Covers 5 Cities vs 58-Wilaya Intake):** Walk-In intake uses all `ALGERIAN_WILAYAS` (`L1336`), whereas the `talents` Filter Modal (`L340-347`) only displays `16, 31, 25, 19, 09` (`CONFIRMED`).
