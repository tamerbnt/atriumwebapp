# Screen Sheet — `membership_session`: Club Boutique & Supplements POS (`shop`)

## 1. Header
- **Category:** `membership_session` (`CONFIRMED`: `src/components/screens/membership/MembershipShopView.tsx:4-72`).
- **Roles:** Allowed in `roleCatalog.ts:202-307` for `owner`, `club_manager`, `cashier_shop`, `branch_manager`. *(Blocked for `'front_desk'`, `'coach'`, `'hq_auditor'`, and `'staff'`.)* Note: `'staff'` can still access compact POS via the `'boutique'` tab inside `GymFrontDeskKiosk.tsx:656-662`!
- **Route / Screen Key:** `shop` (`CONFIRMED`: `src/App.tsx:2072-2075`).
- **Files:**
  - `src/components/screens/membership/MembershipShopView.tsx` (`73L`; `0` direct AST interactive nodes)
  - Delegates entirely to shared `BoutiqueWorkspace` (`src/components/common/boutique/BoutiqueWorkspace.tsx`, passed `vertical="membership_session"` & `permissions={resolveBoutiquePermissions(activeMembershipRole || 'owner')}`)
- **How Reached:** Sidebar `'Shop & Boutique'`, Home `gym-shop-main`, History `'Open Boutique'` header button (`MembershipHistoryView.tsx:540`), or Command Palette (`shop`).
- **What It Is For (1 line):** Thin wrapper over `BoutiqueWorkspace` exposing club retail POS, supplements/gear catalog, stock alerts, and credit-limit-aware member checkout.

---

## 2–12. Layout, Data, Controls & Permissions
- **Header Controls & Delegated UI (`L13-70`):**
  - All visual layout, tabs (`pos`, `catalog`, `movements`), product catalog CRUD, cart checkout, member buyer attachment, and receipt printing live inside shared `BoutiqueWorkspace` (`vertical="membership_session"`).
  - Resolves `permissions` via `resolveBoutiquePermissions(activeMembershipRole || 'owner')`, enforcing fine-grained boutique role flags (`canSell`, `canManageCatalog`, `canAdjustStock`, etc.) passed into `BoutiqueWorkspace`.
  - Localized `catalogTitle` (`Supplements & Club Gear` / `Boutique & Compléments`), `buyerLabel` (`Member` / `Adhérent`), `emptyTitle`, and `searchPlaceholder`.

---

## 13. Observations (Evaluation Only)
- **O-MEM-SHP-01 (Proper Permission Resolution Contrast & `history -> shop` Route Conflict):** Unlike `MembershipMembersView`, `MembershipSchedulerView`, `MembershipFinanceView`, and `MembershipHistoryView`, `MembershipShopView` explicitly resolves role permissions (`resolveBoutiquePermissions`, `L11`). However, `MembershipHistoryView.tsx:540` routes `hq_auditor` users to `'shop'` via its primary header CTA even though `hq_auditor.allowedScreens` omits `'shop'` (`roleCatalog.ts:303`), landing them on `<AccessRestrictedView />` (`CONFLICT`).
- **O-MEM-SHP-02 (`front_desk` Blocked From Full `shop` While `staff` Kiosk Exposes Boutique Tab):** `roleCatalog.ts:231` excludes `'shop'` from `front_desk.allowedScreens`, whereas `GymFrontDeskKiosk.tsx:656-662` embeds `<BoutiqueWorkspace compactKiosk ... />` for `'staff'`. Because `front_desk` never receives `GymFrontDeskKiosk` (`App.tsx:2045`), `front_desk` has no shop POS access at all (`CONFLICT`).
