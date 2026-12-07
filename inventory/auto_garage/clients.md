# Auto Garage — Clients Directory (`clients`)

## Header
- **Category:** `auto_garage`
- **Roles:** `gerant`, `reception_caisse`, `chef_atelier`, `reception`, `caisse`, `branch_manager`, `fleet_account_manager` (`App.tsx:1624-1625`; `roleCatalog.ts`). Excluded: `mecanicien`, `magasinier`.
- **Route / Screen Key:** `clients`
- **Files:** `src/components/screens/garage/AutoGarageClientsView.tsx` (212 lines), wrapping `src/components/common/clients/VerticalClientsWorkspace.tsx` (`clients` shared Group 0 workspace).
- **How Reached:** Sidebar `'clients'` (`Clients`) across eligible roles.
- **Purpose:** Unified CRM client & B2B corporate fleet partner workspace cross-linked to garage repair orders, vehicle registry, and DGI invoices.

## Layout & Data Shown
- Thin vertical adapter passing `category="auto_garage"`, `entityLabel`, `entities` (derived by unifying `fleets`, `vehicles`, and `orders`), and summary metrics/drawer linkbacks into `<VerticalClientsWorkspace />`.
- Direct interactive JSX nodes inside `AutoGarageClientsView.tsx`: **`0`** (all collection toolbar, filter, CRM party merge, statement print/share, and drawer controls live in shared `VerticalClientsWorkspace`).
- Data sources: `useGarageData()` (`vehicles`, `orders`, `fleets`, `invoices`) merged with unified CRM parties via `ensurePartyForEntity`.

## Role Differences & Observations
- `AutoGarageClientsView.tsx` contains zero `activeGarageRole` checks; read/write/export rights follow `VerticalClientsWorkspace` / global RBAC permissions rather than `auto_garage`-specific role keys (`fleet_account_manager` vs `caisse` vs `gerant`).
