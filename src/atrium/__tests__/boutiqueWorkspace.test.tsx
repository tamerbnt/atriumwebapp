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
import { VenueInventoryView } from '../../components/screens/venue/VenueInventoryView';
import { TradingSalesView } from '../../components/screens/trading/TradingSalesView';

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

  it('renders 3-tab and 3-column Caisse layout cleanly in FR and AR/RTL across all verticals', () => {
    const actions = getActions();
    switchToCategory('pos_inventory');
    actions.setActivePosRole('owner');
    const posHtmlFr = renderToStaticMarkup(<PosRegisterView />);
    expect(posHtmlFr).toContain('Caisse');
    expect(posHtmlFr).toContain('Catalogue &amp; Stock');
    expect(posHtmlFr).toContain('Fournisseurs');
    expect(posHtmlFr).toContain('Le ticket est vide');
    expect(posHtmlFr).toContain('Actions');
    expect(posHtmlFr).toContain('Paiement');
    expect(posHtmlFr).toContain('Encaisser 0 DZD');
    expect(posHtmlFr).toContain('data-sq=');

    setLanguageAction('ar');
    const posHtmlAr = renderToStaticMarkup(<PosRegisterView />);
    expect(posHtmlAr).toContain('dir="rtl"');
    expect(posHtmlAr).toContain('الصندوق');

    setLanguageAction('fr');
    const posInvHtml = renderToStaticMarkup(<PosInventoryView />);
    expect(posInvHtml).toContain('Catalogue &amp; Stock');

    switchToCategory('membership_session');
    actions.setActiveMembershipRole('owner');
    const memShopHtml = renderToStaticMarkup(<MembershipShopView />);
    expect(memShopHtml).toContain('Caisse');
    expect(memShopHtml).toContain('Fournisseurs');
    const gymDeskHtml = renderToStaticMarkup(<GymFrontDeskKiosk />);
    expect(gymDeskHtml).toContain('Passages &amp; Tourniquet');

    switchToCategory('appointment_service');
    actions.setActiveAppointmentRole('owner');
    const salonHtml = renderToStaticMarkup(<AppointmentServicesView />);
    expect(salonHtml).toContain('Caisse');
    expect(salonHtml).toContain('Fournisseurs');
    const salonChairHtml = renderToStaticMarkup(<SalonQuickChairKiosk />);
    expect(salonChairHtml).toContain('Caisse');

    switchToCategory('auto_garage');
    actions.setActiveGarageRole('gerant');
    const garageHtml = renderToStaticMarkup(<AutoGaragePartsView />);
    expect(garageHtml).toContain('Caisse');

    switchToCategory('rental_booking');
    const venueHtml = renderToStaticMarkup(<VenueInventoryView />);
    expect(venueHtml).toContain('Caisse');

    switchToCategory('trading_commercial');
    const tradingHtml = renderToStaticMarkup(<TradingSalesView />);
    expect(tradingHtml).toContain('Caisse');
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
});
