# Screen Sheet — `appointment_service`: Home (`home`)

## 1. Header
- **Category:** `appointment_service` (`CONFIRMED`: `src/components/screens/home/CoreServiceHomeViews.tsx:627-1015`).
- **Roles:** All `6` category roles in `roleCatalog.ts:309-401` (`owner`, `stylist`, `reception_caisse`, `salon_manager`, `branch_director`, `stock_buyer`) (`CONFIRMED`). Store legacy union also allows `'staff'` via `activeAppointmentRole` (`src/App.tsx:2098`).
- **Route / Screen Key:** `home` (`CONFIRMED`: `src/components/screens/home/CategoryHomeRouter.tsx:68`).
- **Files:**
  - `src/components/screens/home/CoreServiceHomeViews.tsx` (`AppointmentHomeView`, `L627-1015`; `0` direct AST interactive nodes — delegates to shared `HomeShell`, `HomeHeroRow`, `HomeAnchorCard`, `HomeKioskCard`, `HomeOperationalRow`, `HomePreviewCard`, `HomeLiveHistoryPod`, `HomeSetupPod`)
  - `src/components/screens/home/homeActivityAdapters.ts` (`buildAppointmentHistorique`, `L231-280`)
- **How Reached:** Default post-login screen, Sidebar `'Home'` link, TopBar breadcrumb root, or Command Palette (`home`).
- **What It Is For (1 line):** Role-branched salon cockpit summarizing active in-chair sessions, upcoming appointments, client profiles, featured services, settled payouts, completed visits, live activity timeline, and onboarding setup progress.

---

## 2. Layout
Fixed 4-row vertical bento layout inside `HomeShell` (`testId="home-appointment-staff"` when `role === 'staff'`, `testId="home-appointment-owner"` otherwise):
1. **Header (`HomeShell`):** Greeting + role subtitle (`roleKey={role}`) + `Quick actions` dropdown (`2` items for `'staff'`, `3` items otherwise) + Dashboard CTA (`dashboardTarget="dashboard"`, label `'Poste Fauteuils' / 'Chair Station'` for `'staff'`).
2. **Row 1 — `HomeHeroRow` (`CATEGORY_HOME_RATIO.appointment_service`):**
   - Left (`HomeAnchorCard` -> `targetScreen="dashboard"`): Dynamic salon headline (`inChairCount > 0` -> `'N IN CHAIR'`, else booked count, else service menu count, else `'SALON READY'`), dynamic summary sentence, and `3` KPI stats (`In chair` / `Bookings` / `Services` for `'staff'`; `Bookings` / `Clients` / `Team` otherwise).
   - Right Priority Card (`HomePreviewCard`):
     - If `role === 'staff'`: `'Prochains Rendez-vous'` / `'Next Booked Slots'` -> `'Rendez-vous'` (`id: 'salon-agenda-staff'`, `targetScreen: 'scheduler'`).
     - Otherwise: `'Carte & Prestations Phares'` / `'Featured Service Menu'` -> `'Carte des Prestations'` (`id: 'salon-services'`, `targetScreen: 'shop'`).
3. **Row 2 — `HomeOperationalRow`:**
   - If `role === 'staff'` (`'Agenda & Fichier Clients' / 'Salon Spaces'`, `3` cards):
     1. `HomeKioskCard` (`id: 'salon-chair-kiosk'`, `targetScreen: 'dashboard'` -> `SalonQuickChairKiosk`).
     2. `HomePreviewCard` (`id: 'salon-clients-staff'`, `targetScreen: 'members'`).
     3. `HomePreviewCard` (`id: 'salon-services-staff'`, **hardcoded `targetScreen: 'scheduler'`** instead of `'shop'`).
   - Otherwise (`'Espaces du Salon' / 'Salon Workspaces'`, `4` cards):
     1. `salon-scheduler` (`scheduler`)
     2. `salon-clients` (`members`)
     3. `salon-finance` (`finance`)
     4. `salon-history` (`history`)
4. **Row 3 — `HomeLiveHistoryPod`:** Activity stream from `buildAppointmentHistorique()` (`3` filter chips: `inchair`, `booked`, `completed`).
5. **Row 4 — `HomeSetupPod`:** Rendered for **both** `'staff'` (`L856`) and `'owner'` (`L1012`).

---

## 3. Data Shown
- **Store Selectors (`L629-640`):** `role = s.activeAppointmentRole || 'owner'`, `currency` (`'DZD'` fallback), `branchName` (`'Salon'` fallback), `appointments`, `members`, `services`, `staff`.
- **KPIs & Cards (`L642-700`):**
  - `inChairCount`: count of `appointments` with `status === 'InChair'`.
  - `apptRows` (top `4`), `clientRows` (top `4`), `serviceRows` (top `3`), `salon-finance` rows (`appointments.filter(a => a.isPaid || a.status === 'Completed').slice(0, 3)`), `salon-history` rows (`appointments.filter(a => a.status === 'Completed').slice(0, 3)`).
  - *(Unused selector: `staffRows` computed at `L688-700` is never passed to any card in `AppointmentHomeView`.)*
- **Live Historique (`homeActivityAdapters.ts:231-280`):** Slices first `16` `appointments`, maps status to `'inchair' | 'completed' | 'booked'`, and sets `targetScreen: role === 'staff' ? 'scheduler' : a.isPaid ? 'finance' : 'scheduler'`. Omits Hammam cabin sessions, salon workstation quick-chair tickets, stylist payout slips, prepaid packages, gift cards, and consent forms.

---

## 4. Controls
*(Zero direct AST interactive nodes in `CoreServiceHomeViews.tsx`; shared Home chrome tracked under `G0-HOM-*` in `elements.csv`.)*
- **Quick Actions (`L714-733`):**
  1. `open-agenda`: `setScreenAction('scheduler')`
  2. `add-client`: invokes `onAddMember()` callback or `setScreenAction('members')`
  3. `open-services` (omitted via `slice(0, 2)` for `'staff'`): `setScreenAction('shop')`

---

## 5. Row, Bulk Actions, Drawers, Modals, Print/Export
- Card/row clicks trigger `onNavigate` / `setScreenAction(targetScreen)`. Empty Clients card invokes `onAddMember` when supplied. `HomeLiveHistoryPod` expands inline with an `'Open'` button. No drawers, bulk bars, print, or export on Home.

---

## 9. States & 10. Role Differences
- **Empty:** Empty preview cards display localized empty titles and CTA labels.
- **Role Differences (`L735`):** Strictly binary: `role === 'staff'` vs everything else (`'owner'`). All `6` `roleCatalog.ts` keys (`stylist`, `reception_caisse`, `salon_manager`, `branch_director`, `stock_buyer`, `owner`) fall through to the `'owner'` branch (`L861-1014`).

---

## 11. Vocabulary & 12. Effect Trace
- Trilingual `l3(language, fr, en, ar)` used throughout.
- **Effect Trace:** All interactive controls perform `UI-ONLY` navigation or invoke `onAddMember()` to open the client creation modal.

---

## 13. Observations (Evaluation Only)
- **O-APT-HOME-01 (`stylist` vs `staff` Branching Mismatch & Restricted Role Targets):** `roleCatalog.ts:332-400` defines `stylist` (`'staff'` is only an alias on `stylist`), so a logged-in `stylist` never enters the `role === 'staff'` Home branch (`L735`). Instead, `stylist`, `reception_caisse`, `salon_manager`, and `stock_buyer` all render the full executive `'owner'` branch (`L861-1014`), exposing links that trigger `<AccessRestrictedView />`:
  - `stylist` (`allowedScreens: ['home','dashboard','scheduler','members','tasks','preferences']`): exposed to `shop` (`salon-services`, Quick Action `open-services`), `finance` (`salon-finance`, `buildAppointmentHistorique` `a.isPaid ? 'finance'`), and `history` (`salon-history`).
  - `reception_caisse`: exposed to `history` (`salon-history`).
  - `salon_manager`: exposed to `finance` and `history` (`salon-finance`, `salon-history`, and `buildAppointmentHistorique` `a.isPaid ? 'finance'`).
  - `stock_buyer` (`allowedScreens: ['home','shop','tasks','preferences']`): exposed to `dashboard`, `scheduler`, `members`, `finance`, and `history` (`CONFLICT`).
- **O-APT-HOME-02 (`salon-services-staff` Wrong Target & Dead `staffRows`):** In the `'staff'` branch, card `salon-services-staff` (`L839-850`, `'Service Menu'` / `'Carte des Prestations'`) sets `targetScreen: 'scheduler'` (`L847`) instead of `'shop'`. Additionally, `staffRows` (`L688-700`) is computed via `useMemo` and never rendered anywhere in `AppointmentHomeView`.
