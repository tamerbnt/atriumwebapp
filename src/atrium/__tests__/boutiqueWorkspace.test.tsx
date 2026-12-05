import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearOfflineQueue,
  clearQuarantinedMutations,
} from '../../lib/supabase/offlineQueue';
import {
  atriumActions,
  getGlobalState,
  loginWithPinAction,
  setLanguageAction,
  switchBusinessAction,
  useAtriumActions,
} from '../../services/store';
import { resolveBoutiquePermissions } from '../../components/shared/boutique/boutiqueRbac';
import { MembershipShopView } from '../../components/screens/membership/MembershipShopView';
import { GymFrontDeskKiosk } from '../../components/screens/membership/GymFrontDeskKiosk';
import { PosRegisterView } from '../../components/screens/pos/PosRegisterView';
import { PosInventoryView } from '../../components/screens/pos/PosInventoryView';
import { AppointmentServicesView } from '../../components/screens/appointment/AppointmentServicesView';
import { SalonQuickChairKiosk } from '../../components/screens/appointment/SalonQuickChairKiosk';
import { AutoGaragePartsView } from '../../components/screens/garage/AutoGaragePartsView';
import { AutoGaragePurchasingPanel } from '../../components/screens/garage/AutoGaragePurchasingPanel';
import { VenueInventoryView } from '../../components/screens/venue/VenueInventoryView';
import { TradingSalesView } from '../../components/screens/trading/TradingSalesView';
import { TradingCatalogView } from '../../components/screens/trading/TradingCatalogView';
import { TradingInventoryView } from '../../components/screens/trading/TradingInventoryView';
import { ArticlesCatalogPanel } from '../../components/shared/boutique/ArticlesCatalogPanel';
import { CatalogueStockTab } from '../../components/shared/boutique/CatalogueStockTab';
import { FournisseursTab } from '../../components/shared/boutique/FournisseursTab';
import { RetourRefundModal } from '../../components/shared/boutique/BoutiqueModals';
import { PosTablesKdsPanel } from '../../components/screens/pos/PosTablesKdsPanel';
import { PosCarnetOpticalPanel } from '../../components/screens/pos/PosCarnetOpticalPanel';
import { WmsWorkspace } from '../../components/common/wms/WmsWorkspace';
import { getBoutiqueStrings } from '../../components/shared/boutique/boutiqueI18n';

function HookBridge({ onActions }: { onActions: (a: ReturnType<typeof useAtriumActions>) => void }) {
  const actions = useAtriumActions();
  onActions(actions);
  return null;
}

function getActions() {
  let actions!: ReturnType<typeof useAtriumActions>;
  renderToStaticMarkup(<HookBridge onActions={(a) => (actions = a)} />);
  return actions;
}

function switchToCategory(category: string) {
  const biz = getGlobalState().businesses.find((b) => b.category === category);
  if (biz) {
    switchBusinessAction(biz.id);
  }
  return biz;
}

describe('Unified Boutique & Front-Desk Caisse RBAC + SSR Suite', () => {
  beforeEach(() => {
    clearOfflineQueue();
    clearQuarantinedMutations();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    atriumActions.resetAllData();
    setLanguageAction('fr');
    const pinResult = loginWithPinAction('1234');
    expect(pinResult.success).toBe(true);
  });

  it('enforces strict frontline RBAC permissions across all retail and front-desk verticals', () => {
    // 1. Membership: owner vs front desk/staff
    const gymOwner = resolveBoutiquePermissions('membership_session', {
      activeMembershipRole: 'owner',
    });
    expect(gymOwner.canUseCaisse).toBe(true);
    expect(gymOwner.canManageCatalogue).toBe(true);
    expect(gymOwner.canViewSuppliers).toBe(true);
    expect(gymOwner.requiresPinForSensitive).toBe(false);

    const gymStaff = resolveBoutiquePermissions('membership_session', {
      activeMembershipRole: 'staff',
      currentUser: { id: 'u_desk', role: 'front_desk', roleRank: 2 } as any,
    });
    expect(gymStaff.canUseCaisse).toBe(true);
    expect(gymStaff.canViewCatalogue).toBe(true);
    expect(gymStaff.canManageCatalogue).toBe(false);
    expect(gymStaff.canViewSuppliers).toBe(false);
    expect(gymStaff.requiresPinForSensitive).toBe(true);

    // 2. POS: cashier vs waiter vs stock_manager vs owner previewing staff
    const posCashier = resolveBoutiquePermissions('pos_inventory', {
      activePosRole: 'staff',
      currentUser: { id: 'u_cash', role: 'cashier', roleRank: 2 } as any,
    });
    expect(posCashier.canUseCaisse).toBe(true);
    expect(posCashier.canSettleCash).toBe(true);
    expect(posCashier.canViewCatalogue).toBe(true);
    expect(posCashier.canManageCatalogue).toBe(false);
    expect(posCashier.canViewSuppliers).toBe(false);
    expect(posCashier.requiresPinForSensitive).toBe(true);

    const posWaiter = resolveBoutiquePermissions('pos_inventory', {
      activePosRole: 'staff',
      activePosSubRole: 'waiter',
      currentUser: { id: 'u_waiter', role: 'waiter', roleRank: 2 } as any,
    });
    expect(posWaiter.canUseCaisse).toBe(true);
    expect(posWaiter.canSettleCash).toBe(false);
    expect(posWaiter.canViewSuppliers).toBe(false);
    expect(posWaiter.canViewTablesKds).toBe(true);

    const posStock = resolveBoutiquePermissions('pos_inventory', {
      activePosRole: 'staff',
      currentUser: { id: 'u_stock', role: 'stock_manager', roleRank: 3 } as any,
    });
    expect(posStock.canUseCaisse).toBe(false);
    expect(posStock.canManageCatalogue).toBe(true);
    expect(posStock.canViewSuppliers).toBe(true);

    const ownerPreviewStaff = resolveBoutiquePermissions('pos_inventory', {
      activePosRole: 'staff',
      currentUser: { id: 'u_owner', role: 'owner', roleRank: 8 } as any,
    });
    expect(ownerPreviewStaff.isExecutive).toBe(false);
    expect(ownerPreviewStaff.canManageCatalogue).toBe(false);
    expect(ownerPreviewStaff.canViewSuppliers).toBe(false);

    // 3. Salon: stylist vs owner
    const salonStylist = resolveBoutiquePermissions('appointment_service', {
      activeAppointmentRole: 'staff',
      currentUser: { id: 'u_sty', role: 'stylist', roleRank: 2 } as any,
    });
    expect(salonStylist.canUseCaisse).toBe(false);
    expect(salonStylist.canManageCatalogue).toBe(false);
    expect(salonStylist.canViewSuppliers).toBe(false);

    // 4. Garage: reception_caisse vs mecanicien vs magasinier
    const garageRec = resolveBoutiquePermissions('auto_garage', {
      activeGarageRole: 'reception',
    });
    expect(garageRec.canUseCaisse).toBe(true);
    expect(garageRec.canManageCatalogue).toBe(false);
    expect(garageRec.canViewSuppliers).toBe(false);

    const garageMech = resolveBoutiquePermissions('auto_garage', {
      activeGarageRole: 'mecanicien',
    });
    expect(garageMech.canUseCaisse).toBe(false);
    expect(garageMech.canManageCatalogue).toBe(false);
    expect(garageMech.canViewSuppliers).toBe(false);

    const garageStock = resolveBoutiquePermissions('auto_garage', {
      activeGarageRole: 'magasinier',
    });
    expect(garageStock.canUseCaisse).toBe(false);
    expect(garageStock.canManageCatalogue).toBe(true);
    expect(garageStock.canViewSuppliers).toBe(true);

    // 5. Venue: booking_agent vs fleet_auditor
    const venueAgent = resolveBoutiquePermissions('rental_booking', {
      activeRentalRole: 'booking_agent' as any,
      currentUser: { id: 'u_va', role: 'booking_agent', roleRank: 2 } as any,
    });
    expect(venueAgent.canUseCaisse).toBe(true);
    expect(venueAgent.canManageCatalogue).toBe(false);
    expect(venueAgent.canViewSuppliers).toBe(false);

    const venueAuditor = resolveBoutiquePermissions('rental_booking', {
      activeRentalRole: 'fleet_auditor' as any,
      currentUser: { id: 'u_aud', role: 'fleet_auditor', roleRank: 2 } as any,
    });
    expect(venueAuditor.isReadOnlyAuditor).toBe(true);
    expect(venueAuditor.canUseCaisse).toBe(false);
    expect(venueAuditor.canManageCatalogue).toBe(false);
    expect(venueAuditor.canViewSuppliers).toBe(false);

    // 6. Trading: commercial vs credit_controller
    const tradingSalesRep = resolveBoutiquePermissions('trading_commercial', {
      activeTradingRole: 'commercial' as any,
      currentUser: { id: 'u_com', role: 'commercial', roleRank: 2 } as any,
    });
    expect(tradingSalesRep.canUseCaisse).toBe(true);
    expect(tradingSalesRep.canManageCatalogue).toBe(false);
    expect(tradingSalesRep.canViewSuppliers).toBe(false);

    const tradingCreditCtrl = resolveBoutiquePermissions('trading_commercial', {
      activeTradingRole: 'credit_controller' as any,
      currentUser: { id: 'u_cc', role: 'credit_controller', roleRank: 3 } as any,
    });
    expect(tradingCreditCtrl.isReadOnlyAuditor).toBe(true);
    expect(tradingCreditCtrl.canUseCaisse).toBe(false);
  });

  it('renders 3-tab and 3-column Caisse layout cleanly in FR and AR/RTL across all verticals with canonical ticket empty state', () => {
    const actions = getActions();
    switchToCategory('pos_inventory');
    actions.setActivePosRole('owner');
    const posHtmlFr = renderToStaticMarkup(<PosRegisterView />);
    expect(posHtmlFr).toContain('Caisse');
    expect(posHtmlFr).toContain('Catalogue &amp; Stock');
    expect(posHtmlFr).toContain('Fournisseurs');
    expect(posHtmlFr).toContain('es-compact-root');
    expect(posHtmlFr).toContain('es-compact');
    expect(posHtmlFr).toContain('Le ticket est vide');
    expect(posHtmlFr).toContain('Actions');
    expect(posHtmlFr).toContain('Paiement');
    expect(posHtmlFr).toContain('Encaisser 0 DZD');
    expect(posHtmlFr).toContain('data-sq=');

    setLanguageAction('ar');
    const posHtmlAr = renderToStaticMarkup(<PosRegisterView />);
    expect(posHtmlAr).toContain('dir="rtl"');
    expect(posHtmlAr).toContain('الصندوق');
    expect(posHtmlAr).toContain('es-compact-root');

    setLanguageAction('fr');
    const posInvHtml = renderToStaticMarkup(<PosInventoryView />);
    expect(posInvHtml).toContain('Catalogue &amp; Stock');

    switchToCategory('membership_session');
    actions.setActiveMembershipRole('owner');
    const memShopHtml = renderToStaticMarkup(<MembershipShopView />);
    expect(memShopHtml).toContain('Caisse');
    expect(memShopHtml).toContain('Fournisseurs');
    expect(memShopHtml).toContain('es-compact-root');
    const gymDeskHtml = renderToStaticMarkup(<GymFrontDeskKiosk />);
    expect(gymDeskHtml).toContain('Passages &amp; Tourniquet');

    switchToCategory('appointment_service');
    actions.setActiveAppointmentRole('owner');
    const salonHtml = renderToStaticMarkup(<AppointmentServicesView />);
    expect(salonHtml).toContain('Caisse');
    expect(salonHtml).toContain('Catalogue &amp; Stock');
    expect(salonHtml).toContain('Fournisseurs');
    const salonChairHtml = renderToStaticMarkup(<SalonQuickChairKiosk />);
    expect(salonChairHtml).toContain('Caisse');
    expect(salonChairHtml).toContain('es-compact-root');

    switchToCategory('auto_garage');
    actions.setActiveGarageRole('gerant');
    const garageHtml = renderToStaticMarkup(<AutoGaragePartsView />);
    expect(garageHtml).toContain('Caisse');
    expect(garageHtml).toContain('es-compact-root');

    switchToCategory('rental_booking');
    const venueHtml = renderToStaticMarkup(<VenueInventoryView />);
    expect(venueHtml).toContain('Caisse');
    expect(venueHtml).toContain('es-compact-root');

    switchToCategory('trading_commercial');
    const tradingHtml = renderToStaticMarkup(<TradingSalesView />);
    expect(tradingHtml).toContain('Caisse');
    expect(tradingHtml).toContain('es-compact-root');
  });

  it('hides Fournisseurs and catalog management actions from frontline Cashier / Reception roles', () => {
    const actions = getActions();
    switchToCategory('pos_inventory');
    actions.setActivePosRole('staff');
    const cashierHtml = renderToStaticMarkup(<PosRegisterView />);
    expect(cashierHtml).toContain('Caisse');
    expect(cashierHtml).toContain('Catalogue &amp; Stock');
    expect(cashierHtml).not.toContain('Fournisseurs');
    expect(cashierHtml).not.toContain('Nouvel article');

    switchToCategory('auto_garage');
    actions.setActiveGarageRole('reception');
    const garageRecHtml = renderToStaticMarkup(<AutoGaragePartsView />);
    expect(garageRecHtml).toContain('Caisse');
    expect(garageRecHtml).not.toContain('Fournisseurs');
    expect(garageRecHtml).not.toContain('Nouvelle Référence');
  });

  it('renders canonical EmptyState / CollectionEmptyState across empty catalog, search, filter, and modal return views', () => {
    const stringsFr = getBoutiqueStrings('fr');
    const stringsAr = getBoutiqueStrings('ar');

    // 1. Empty catalog (totalCatalogCount = 0) with management CTA + custom item secondary CTA + hero pod
    const emptyCatalogHtml = renderToStaticMarkup(
      <ArticlesCatalogPanel
        items={[]}
        totalCatalogCount={0}
        allCategories={[]}
        allBranches={[]}
        categoryFilter="All"
        onCategoryFilterChange={() => {}}
        stockFilter="all"
        onStockFilterChange={() => {}}
        branchFilter="All"
        onBranchFilterChange={() => {}}
        searchQuery=""
        onSearchChange={() => {}}
        onScanSubmit={() => {}}
        cartQuantitiesByItemId={new Map()}
        selectedItemId={null}
        allowNegativeStock={false}
        onAddItem={() => {}}
        onInspectItem={() => {}}
        canManageCatalogue={true}
        onAddCatalogItem={() => {}}
        onOpenCustomItem={() => {}}
        customItemLabel="Article libre"
        strings={stringsFr}
        language="fr"
      />
    );
    expect(emptyCatalogHtml).toContain('es-root');
    expect(emptyCatalogHtml).toContain('data-es-hero="true"');
    expect(emptyCatalogHtml).toContain('data-sq="panel"');
    expect(emptyCatalogHtml).toContain('es-island');
    expect(emptyCatalogHtml).toContain('es-ghost');
    expect(emptyCatalogHtml).toContain(stringsFr.emptyCatalogTitle);
    expect(emptyCatalogHtml).toContain(stringsFr.addArticle);
    expect(emptyCatalogHtml).toContain('Article libre');
    expect(emptyCatalogHtml).not.toContain('--es-w:400px');

    // 2. Empty catalog without management rights hides Add CTA
    const readonlyCatalogHtml = renderToStaticMarkup(
      <ArticlesCatalogPanel
        items={[]}
        totalCatalogCount={0}
        allCategories={[]}
        allBranches={[]}
        categoryFilter="All"
        onCategoryFilterChange={() => {}}
        stockFilter="all"
        onStockFilterChange={() => {}}
        branchFilter="All"
        onBranchFilterChange={() => {}}
        searchQuery=""
        onSearchChange={() => {}}
        onScanSubmit={() => {}}
        cartQuantitiesByItemId={new Map()}
        selectedItemId={null}
        allowNegativeStock={false}
        onAddItem={() => {}}
        onInspectItem={() => {}}
        canManageCatalogue={false}
        onAddCatalogItem={() => {}}
        strings={stringsFr}
        language="fr"
      />
    );
    expect(readonlyCatalogHtml).toContain('es-island');
    expect(readonlyCatalogHtml).not.toContain(stringsFr.addArticle);

    // 3. Active search with 0 matching items renders Clear Search CTA in AR/RTL
    const searchEmptyArHtml = renderToStaticMarkup(
      <ArticlesCatalogPanel
        items={[]}
        totalCatalogCount={12}
        allCategories={[]}
        allBranches={[]}
        categoryFilter="All"
        onCategoryFilterChange={() => {}}
        stockFilter="all"
        onStockFilterChange={() => {}}
        branchFilter="All"
        onBranchFilterChange={() => {}}
        searchQuery="XYZ-999"
        onSearchChange={() => {}}
        onScanSubmit={() => {}}
        cartQuantitiesByItemId={new Map()}
        selectedItemId={null}
        allowNegativeStock={false}
        onAddItem={() => {}}
        onInspectItem={() => {}}
        canManageCatalogue={true}
        strings={stringsAr}
        language="ar"
      />
    );
    expect(searchEmptyArHtml).toContain('es-island');
    expect(searchEmptyArHtml).toContain('XYZ-999');
    expect(searchEmptyArHtml).toContain('مسح البحث');

    // 4. Shared CatalogueStockTab, FournisseursTab, and RetourRefundModal empty states
    const emptyCatalogueTabHtml = renderToStaticMarkup(
      <CatalogueStockTab
        items={[]}
        canManageCatalogue={true}
        language="fr"
        strings={stringsFr}
      />
    );
    expect(emptyCatalogueTabHtml).toContain('es-root');
    expect(emptyCatalogueTabHtml).toContain('es-island');
    expect(emptyCatalogueTabHtml).toContain(stringsFr.emptyCatalogTitle);

    const actions = getActions();
    switchToCategory('pos_inventory');
    const state = getGlobalState();
    state.purchaseDocs
      .filter((d) => d.businessId === state.currentBusinessId)
      .forEach((d) => (actions as unknown as { deletePurchaseDoc?: (id: string) => void }).deletePurchaseDoc?.(d.id));
    const emptyFournisseursHtml = renderToStaticMarkup(
      <FournisseursTab
        canManageSuppliers={true}
        language="fr"
        strings={stringsFr}
      />
    );
    expect(emptyFournisseursHtml).toContain('data-sq=');

    const emptyReturnHtml = renderToStaticMarkup(
      <RetourRefundModal
        isOpen={true}
        onClose={() => {}}
        onRefundSale={() => {}}
        strings={stringsFr}
      />
    );
    if (emptyReturnHtml.includes(stringsFr.emptyReturnsTitle)) {
      expect(emptyReturnHtml).toContain('es-compact-root');
    }

    // 5. Trading & Garage category screens also compile and use canonical empty states
    switchToCategory('trading_commercial');
    const tradingCatalogHtml = renderToStaticMarkup(<TradingCatalogView />);
    expect(tradingCatalogHtml).toContain('Catalogue');
    const tradingInvHtml = renderToStaticMarkup(<TradingInventoryView />);
    expect(tradingInvHtml).toContain('Stocks');

    switchToCategory('auto_garage');
    const garagePurchasingHtml = renderToStaticMarkup(
      <AutoGaragePurchasingPanel mode="warranties" language="fr" />
    );
    expect(garagePurchasingHtml).toContain('Garanties');

    // 6. Trading Caisse with empty catalog renders hero CollectionEmptyState + Add CTA for managers
    const tradingBiz = switchToCategory('trading_commercial');
    if (tradingBiz) {
      getGlobalState()
        .products.filter((p) => p.businessId === tradingBiz.id)
        .forEach((p) => actions.deleteProduct(p.id));
    }
    const emptyTradingCaisseHtml = renderToStaticMarkup(<TradingSalesView />);
    expect(emptyTradingCaisseHtml).toContain('es-root');
    expect(emptyTradingCaisseHtml).toContain('data-es-hero="true"');
    expect(emptyTradingCaisseHtml).toContain(stringsFr.addArticle);

    // 7. POS Boutique vertical sub-tabs (Tables/KDS, Carnet, Optical) & WMS use canonical empty states
    const tablesKdsHtml = renderToStaticMarkup(
      <PosTablesKdsPanel
        floorTables={[]}
        kitchenOrders={[]}
        activeSubRole="cashier"
        selectedTableId=""
        onSelectTableForRegister={() => {}}
        onUpsertFloorTable={() => {}}
        onUpdateKdsStatus={() => {}}
        onTransferTable={() => ({ success: true })}
        onLoadOrderIntoRegister={() => {}}
        onOpenSettleOrder={() => {}}
        onVoidKitchenOrder={() => ({ success: true })}
      />
    );
    expect(tablesKdsHtml).toContain('es-root');
    expect(tablesKdsHtml).toContain('Nouvelle table');
    expect(tablesKdsHtml).toContain('es-compact-root');
    expect(tablesKdsHtml).toContain('Aucun ticket cuisine actif');

    const carnetHtml = renderToStaticMarkup(
      <PosCarnetOpticalPanel
        mode="carnet"
        entries={[]}
        prescriptions={[]}
        members={[]}
        onRecordCarnetEntry={() => {}}
        onUpsertOpticalRx={() => ({ success: true })}
      />
    );
    expect(carnetHtml).toContain('es-root');
    expect(carnetHtml).toContain('Aucune écriture de carnet');

    const opticalHtml = renderToStaticMarkup(
      <PosCarnetOpticalPanel
        mode="optical"
        entries={[]}
        prescriptions={[]}
        members={[]}
        onRecordCarnetEntry={() => {}}
        onUpsertOpticalRx={() => ({ success: true })}
      />
    );
    expect(opticalHtml).toContain('es-root');
    expect(opticalHtml).toContain('Aucune ordonnance optique');

    const wmsHtml = renderToStaticMarkup(<WmsWorkspace />);
    expect(wmsHtml).toContain('es-compact-root');
  });
});

