import type { BusinessCategory, PosSubRole, RbacPermissionRule } from '../../../types/index';
import {
  getEffectivePermissionContext,
  RolePermissionState,
} from '../../../utils/routePermissions';
import { can as rbacCan } from '../../../utils/rbacEngine';
import { getRoleDefinition } from '../../../utils/roleCatalog';
import type { BoutiqueRolePermissions } from './boutiqueTypes';

const FRONTLINE_CASHIER_ROLES = new Set([
  'cashier',
  'cashier_shop',
  'front_desk',
  'reception_caisse',
  'reception',
  'caisse',
  'caisse_compta',
  'booking_agent',
  'commercial',
  'sales',
  'vendeur',
  'secretaire_caisse',
  'staff',
]);

const CATALOG_MANAGER_ROLES = new Set([
  'owner',
  'gerant',
  'directeur_general',
  'directeur_commercial',
  'admin',
  'direction',
  'club_manager',
  'salon_manager',
  'booking_manager',
  'chef_atelier',
  'branch_manager',
  'branch_director',
  'branch_depot_manager',
  'shift_supervisor',
  'stock_manager',
  'central_buyer',
  'stock_buyer',
  'magasinier',
  'responsable_depot',
  'purchasing_import_director',
  'manager',
  'supervisor',
]);

const SUPPLIER_ACCESS_ROLES = new Set([
  'owner',
  'gerant',
  'directeur_general',
  'directeur_commercial',
  'admin',
  'direction',
  'club_manager',
  'salon_manager',
  'booking_manager',
  'chef_atelier',
  'branch_manager',
  'branch_director',
  'branch_depot_manager',
  'shift_supervisor',
  'stock_manager',
  'central_buyer',
  'stock_buyer',
  'magasinier',
  'responsable_depot',
  'purchasing_import_director',
  'hq_auditor',
  'hq_controller',
  'manager',
]);

const CASHIER_ONLY_DENY_CATALOG_WRITE = new Set([
  'cashier',
  'cashier_shop',
  'front_desk',
  'reception_caisse',
  'reception',
  'caisse',
  'caisse_compta',
  'booking_agent',
  'commercial',
  'sales',
  'vendeur',
  'waiter',
  'stylist',
  'coach',
  'staff',
  'kitchen',
  'mecanicien',
  'logistics_tech',
  'fleet_auditor',
  'credit_controller',
  'hq_auditor',
  'hq_controller',
]);

export function resolveBoutiquePermissions(
  category: BusinessCategory | string,
  state: RolePermissionState & {
    businessId?: string | null;
    rbacMatrix?: RbacPermissionRule[];
    activePosSubRole?: PosSubRole;
  }
): BoutiqueRolePermissions {
  const ctx = getEffectivePermissionContext(category, state);
  const NON_FALLBACK_EXEC_ROLES = new Set([
    'owner',
    'gerant',
    'directeur_general',
    'admin',
    'direction',
    'staff',
  ]);
  const role =
    ctx.normalizedRole === 'staff' &&
    ctx.rawRole &&
    !NON_FALLBACK_EXEC_ROLES.has(ctx.rawRole)
      ? ctx.rawRole
      : ctx.normalizedRole;
  const roleDef = getRoleDefinition(ctx.category, role);
  const isReadOnlyAuditor = Boolean(
    roleDef?.isReadOnlyAuditor ||
      role === 'hq_auditor' ||
      role === 'hq_controller' ||
      role === 'fleet_auditor' ||
      role === 'credit_controller'
  );
  const isExecutive = ctx.isExecutive;

  const rbacSubject = {
    id: state.currentUser?.id,
    role: ctx.effectiveRole,
    roleRank: ctx.roleRank,
  };
  const rbacCtx = {
    category: ctx.category,
    businessId: state.businessId,
    rbacMatrix: state.rbacMatrix,
    isExecutiveOverride: isExecutive,
  };

  const isWaiter = role === 'waiter' || state.activePosSubRole === 'waiter';
  const isKitchen = role === 'kitchen' || state.activePosSubRole === 'kitchen';
  const isWorkshopTechOnly =
    role === 'stylist' ||
    role === 'coach' ||
    role === 'mecanicien' ||
    role === 'logistics_tech';
  const isStockOnly =
    role === 'stock_manager' ||
    role === 'central_buyer' ||
    role === 'stock_buyer' ||
    role === 'magasinier' ||
    role === 'responsable_depot' ||
    role === 'purchasing_import_director';

  // Waiters take orders in POS without cash checkout; kitchen/auditors/workshop techs/stock-only don't operate live Caisse
  const canUseCaisse =
    isExecutive ||
    (!isReadOnlyAuditor &&
      !isKitchen &&
      !isWorkshopTechOnly &&
      !isStockOnly &&
      (FRONTLINE_CASHIER_ROLES.has(role) ||
        isWaiter ||
        role === 'optician' ||
        CATALOG_MANAGER_ROLES.has(role) ||
        rbacCan(rbacSubject, 'shop', 'create', rbacCtx)));

  const canSettleCash = canUseCaisse && !isWaiter && !isKitchen;

  const canViewCatalogue =
    isExecutive ||
    canUseCaisse ||
    isStockOnly ||
    isWorkshopTechOnly ||
    isReadOnlyAuditor ||
    rbacCan(rbacSubject, 'shop', 'view', rbacCtx);

  const canManageCatalogue =
    isExecutive ||
    (!isReadOnlyAuditor &&
      !CASHIER_ONLY_DENY_CATALOG_WRITE.has(role) &&
      (CATALOG_MANAGER_ROLES.has(role) || rbacCan(rbacSubject, 'shop', 'edit', rbacCtx)));

  // Suppliers / Restock tab MUST stay completely hidden for Cashiers, Front Desk, Reception, Waiters, Stylists, Mechanics, Staff
  const canViewSuppliers =
    isExecutive ||
    (!FRONTLINE_CASHIER_ROLES.has(role) &&
      !isWaiter &&
      !isKitchen &&
      !isWorkshopTechOnly &&
      !isReadOnlyAuditor &&
      (SUPPLIER_ACCESS_ROLES.has(role) || rbacCan(rbacSubject, 'shop', 'approve', rbacCtx)));

  const canManageSuppliers = canViewSuppliers && !isReadOnlyAuditor;

  const canViewTablesKds =
    ctx.category === 'pos_inventory' &&
    !isReadOnlyAuditor &&
    !isStockOnly &&
    (isExecutive ||
      isWaiter ||
      isKitchen ||
      role === 'cashier' ||
      role === 'shift_supervisor' ||
      role === 'branch_manager' ||
      role === 'staff');

  const canEditReceiptSettings =
    ctx.category === 'pos_inventory' &&
    (isExecutive || role === 'branch_manager' || role === 'branch_director');

  const requiresPinForSensitive =
    !isExecutive &&
    !rbacCan(rbacSubject, 'shop', 'approve', rbacCtx) &&
    (FRONTLINE_CASHIER_ROLES.has(role) || role === 'cashier');

  return {
    normalizedRole: role,
    isExecutive,
    isReadOnlyAuditor,
    canUseCaisse,
    canSettleCash,
    canViewCatalogue,
    canManageCatalogue,
    canViewSuppliers,
    canManageSuppliers,
    canViewTablesKds,
    canEditReceiptSettings,
    requiresPinForSensitive,
  };
}
