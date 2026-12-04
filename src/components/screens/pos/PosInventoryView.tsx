import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import {
  Boxes,
  Plus,
  ArrowDownUp,
  Trash2,
  Edit2,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Truck,
  Clock,
  Printer,
  Eye,
  Barcode,
} from 'lucide-react';
import {
  selectCurrentBranchFromState,
  selectCurrentBusinessFromState,
  selectCurrentProductsFromState,
  selectCurrentPurchaseDocsFromState,
  selectCurrentWmsStockLotsFromState,
  shallowEqualObjects,
  showToast,
  useAtriumActions,
  useAtriumSelector,
  useDashboardShellState,
} from '../../../services/store';
import {
  Product,
  ProductRecipeIngredient,
  ProductVariant,
  PurchaseDocument,
} from '../../../types/index';
import { classifyProductExpiry } from '../../../utils/posDepth';
import { WmsBarcodePrintModal, BarcodeLabelTarget } from '../../common/wms/WmsBarcodePrintModal';
import { registerScanLookupEntries, subscribeScanBus } from '../../../services/scanBus';
import { extractAutoIdTokenFromInput, parseAtriumToken } from '../../../utils/autoIdEngine';
import { formatMoney, localizeStatus } from '../../../utils/rules';
import { useTranslation } from '../../../utils/useTranslation';
import { UniversalDataCollection, ColumnDefinition } from '../../ui/collection';
import { AtriumButton } from '../../ui/AtriumButton';
import { Button } from '@/atrium/core';
import { Modal } from '../../ui/Modal';
import { LabelInput } from '../../ui/LabelInput';
import { LabelSelect } from '../../ui/LabelSelect';
import { LiveSegmentedControl } from '../../ui/live/LiveSegmentedControl';
import { BeadTabs } from '../../ui/live/BeadTabs';
import { B2bEntityModal } from '../trading/B2bEntityModal';
import { WmsWorkspace } from '../../common/wms/WmsWorkspace';
import { isPhase2_5Enabled } from '../../../config/featureFlags';
import { useSkeletonLoading } from '../../../hooks/useSkeletonLoading';
import { SkeletonCollectionScreen } from '../../ui/skeleton/StructuralSkeletons';
import { useTabTransition } from '../../../hooks/useTabTransition';
import { TabTransitionPanel } from '../../ui/skeleton/TabTransitionPanel';
import { VerticalTabSkeleton } from '../../ui/skeleton/TabSkeletons';
import {
  ScreenHeaderBar,
  ScreenKpiBanner,
  ScreenPod,
  ScreenCollectionToolbar,
  ActiveFilterChip,
  KineticFilterModal,
  KineticFilterSection,
  KineticSlideOverInspector,
  InspectorSection,
  InspectorQuickActions,
  InspectorCard,
  InspectorKeyValue,
  InspectorProgressBar,
  InspectorBigStat,
  InspectorListItem,
  InspectorWideButton,
  KineticRowData,
  KineticRowFanAction,
  KineticDetailAction,
  buildBranchesByIdMap,
  resolveRecordBranch,
  downloadCsvSafe,
  useRetainedModalValue,
} from '../../ui/kinetic';

const getInitials2 = (name: string): string => {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return (name || 'PR').slice(0, 2).toUpperCase();
};

const MEMBER_PILL_OK =
  'bg-[#DDF5E8] dark:bg-[#143324] text-[#0B7A45] dark:text-[#4ADE80]';
const MEMBER_PILL_WARN =
  'bg-[#FCEFD2] dark:bg-[#3A2E14] text-[#8A5A06] dark:text-[#FFD166]';
const MEMBER_PILL_DANGER =
  'bg-[#FDE4DF] dark:bg-[#3D1E1A] text-[#B8321C] dark:text-[#FF8D7A]';
const MEMBER_PILL_INFO =
  'bg-[#DBEAFE] dark:bg-[#172554] text-[#1D4ED8] dark:text-[#93C5FD]';

export const PosInventoryView: React.FC<any> = () => {
  const { t, language, isRtl } = useTranslation();
  const isAr = language === 'ar';
  const isEn = language === 'en';
  const {
    addProduct,
    updateProduct,
    deleteProduct,
    batchDeleteProducts,
    batchRestockProducts,
    adjustStock,
    createPurchaseDoc,
    receivePurchaseDoc,
  } = useAtriumActions();
  const { isSyncing, networkMode, retryCloudSync, lastSyncedAt, isSyncTimeout } =
    useDashboardShellState();
  const {
    products,
    currentBranch,
    branches,
    purchaseDocs,
    b2bSuppliers,
    currentBusiness,
    currentBranchId,
    activePosRole,
    wmsStockLots,
  } = useAtriumSelector(
    (s) => ({
      products: selectCurrentProductsFromState(s),
      currentBranch: selectCurrentBranchFromState(s),
      branches: s.branches,
      purchaseDocs: selectCurrentPurchaseDocsFromState(s),
      b2bSuppliers: s.b2bSuppliers || [],
      currentBusiness: selectCurrentBusinessFromState(s),
      currentBranchId: s.currentBranchId,
      activePosRole: s.activePosRole || 'owner',
      wmsStockLots: selectCurrentWmsStockLotsFromState(s),
    }),
    shallowEqualObjects
  );

  const isStaff = activePosRole === 'staff';
  const [barcodePrintTarget, setBarcodePrintTarget] = useState<BarcodeLabelTarget | null>(null);
  const [barcodePrintTargets, setBarcodePrintTargets] = useState<BarcodeLabelTarget[] | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<'inventory' | 'purchases' | 'wms'>('inventory');
  const subTabTransition = useTabTransition(activeSubTab, { kind: 'bead' });
  const displaySubTab = subTabTransition.activeTab;
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [stockStatusFilter, setStockStatusFilter] = useState<'all' | 'low' | 'out'>('all');
  const [branchFilter, setBranchFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const viewTransition = useTabTransition(viewMode, { kind: 'segmented' });
  const displayViewMode = viewTransition.activeTab;
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);

  const [selectedProductIds, setSelectedProductIds] = useState<Set<string>>(() => new Set<string>());
  const [pinnedProductIds, setPinnedProductIds] = useState<Set<string>>(() => new Set<string>());
  const [invSortBy, setInvSortBy] = useState('name');
  const [invSortDir, setInvSortDir] = useState<'asc' | 'desc'>('asc');

  const [inspectingProduct, setInspectingProduct] = useState<Product | null>(null);
  const [inspectingPurchase, setInspectingPurchase] = useState<PurchaseDocument | null>(null);
  const [inspectorTab, setInspectorTab] = useState<string>('overview');
  const [drawerOpenerEl, setDrawerOpenerEl] = useState<HTMLElement | null>(null);
  const filterButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (products.length === 0) return;
    registerScanLookupEntries(
      products.map((p) => ({
        keys: [p.barcode, p.sku, p.pluCode, p.id],
        hit: {
          kind: 'product',
          id: p.id,
          vertical: 'pos_inventory',
          label: p.name,
          subtitle: `${p.sku || ''} · ${p.stockQuantity} ${p.unit || 'u'}`,
          tokenValue: p.barcode || p.sku,
        },
      }))
    );
  }, [products]);

  useEffect(() => {
    return subscribeScanBus((event) => {
      if (event.lookupHit?.kind === 'product' || event.parsed.tokenType === 'product') {
        const clean = extractAutoIdTokenFromInput(event.raw).trim().toLowerCase();
        const parsedId = parseAtriumToken(event.raw).entityId?.toLowerCase();
        const found = products.find(
          (p) =>
            (event.lookupHit?.id && p.id === event.lookupHit.id) ||
            (p.barcode && p.barcode.toLowerCase() === clean) ||
            p.sku.toLowerCase() === clean ||
            (p.pluCode && p.pluCode.toLowerCase() === clean) ||
            (parsedId ? p.id.toLowerCase() === parsedId : false)
        );
        if (found) {
          setInspectingProduct(found);
          setInspectorTab('overview');
          return true;
        }
      }
      return false;
    });
  }, [products]);

  useEffect(() => {
    const handleFocusEntity = (e: Event) => {
      const detail = (e as CustomEvent<{ kind?: string; id?: string }>).detail;
      if (detail?.kind !== 'product' || !detail?.id) return;
      const found = products.find((p) => p.id === detail.id);
      if (found) {
        setActiveSubTab('inventory');
        setInspectingProduct(found);
        setInspectorTab('overview');
      }
    };
    window.addEventListener('atrium:focus-entity', handleFocusEntity);
    return () => window.removeEventListener('atrium:focus-entity', handleFocusEntity);
  }, [products]);

  const [isProductFormModalOpen, setIsProductFormModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('Beverage');
  const [formSku, setFormSku] = useState('');
  const [formBarcode, setFormBarcode] = useState('');
  const [formPrice, setFormPrice] = useState('');
  const [formCost, setFormCost] = useState('');
  const [formStock, setFormStock] = useState('');
  const [formReorder, setFormReorder] = useState('');
  const [formUnit, setFormUnit] = useState('pcs');
  const [formTaxRate, setFormTaxRate] = useState(19);
  const [formPluCode, setFormPluCode] = useState('');
  const [formIsWeighted, setFormIsWeighted] = useState(false);
  const [formExpiryDate, setFormExpiryDate] = useState('');
  const [formVariants, setFormVariants] = useState<ProductVariant[]>([]);
  const [formRecipeBom, setFormRecipeBom] = useState<ProductRecipeIngredient[]>([]);

  const [isAdjustStockModalOpen, setIsAdjustStockModalOpen] = useState(false);
  const [selectedProductForAdjust, setSelectedProductForAdjust] = useState<Product | null>(null);
  const [adjustQuantity, setAdjustQuantity] = useState('');
  const [adjustMode, setAdjustMode] = useState<'add' | 'remove' | 'set'>('add');
  const [adjustReason, setAdjustReason] = useState('');
  const retainedProductForAdjust = useRetainedModalValue(
    isAdjustStockModalOpen ? selectedProductForAdjust : null
  );

  const [isBatchRestockModalOpen, setIsBatchRestockModalOpen] = useState(false);
  const [batchRestockQty, setBatchRestockQty] = useState('');

  const [isRetailPoModalOpen, setIsRetailPoModalOpen] = useState(false);
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);
  const [poSupplierId, setPoSupplierId] = useState(b2bSuppliers[0]?.id || '');
  const [poExpectedDate, setPoExpectedDate] = useState('');
  const [poNotes, setPoNotes] = useState('');
  const [poItems, setPoItems] = useState<any[]>([]);

  const branchesById = useMemo(() => buildBranchesByIdMap(branches), [branches]);

  const handleOpenNewRetailPo = () => {
    setPoSupplierId(b2bSuppliers[0]?.id || '');
    setPoExpectedDate(new Date(Date.now() + 6048e5).toISOString().split('T')[0]);
    setPoNotes('');
    setPoItems([
      {
        productId: products[0]?.id || '',
        description: products[0]?.name || '',
        orderedQty: 10,
        unitCostHt:
          products[0]?.costPrice ||
          products[0]?.cost?.amount ||
          Math.round((products[0]?.price.amount || 1000) * 0.6),
        unit: products[0]?.unit || 'pcs',
      },
    ]);
    setIsRetailPoModalOpen(true);
  };

  const handlePreFillLowStockPo = () => {
    const lowItems = products.filter((p) => p.stockQuantity <= (p.reorderLevel || 5));
    if (lowItems.length === 0) {
      showToast({
        type: 'info',
        title: isAr ? 'المخزون كافٍ' : 'Stock suffisant',
        message: isAr ? 'لا توجد منتجات منخفضة المخزون' : 'Aucun article sous le seuil d’alerte.',
      });
      return;
    }
    setPoSupplierId(b2bSuppliers[0]?.id || '');
    setPoExpectedDate(new Date(Date.now() + 432e6).toISOString().split('T')[0]);
    setPoNotes('Réapprovisionnement d’urgence pour articles en alerte de stock.');
    setPoItems(
      lowItems.map((p) => ({
        productId: p.id,
        description: p.name,
        orderedQty: Math.max(10, (p.reorderLevel || 5) * 2),
        unitCostHt: p.costPrice || p.cost?.amount || Math.round(p.price.amount * 0.6),
        unit: p.unit || 'pcs',
      }))
    );
    setIsRetailPoModalOpen(true);
  };

  const handleCreateRetailPo = (e: React.FormEvent) => {
    e.preventDefault();
    if (poItems.length === 0 || poItems.some((it) => it.orderedQty <= 0)) {
      showToast({
        type: 'error',
        title: isAr ? 'خطأ في الكميات' : 'Quantités invalides',
        message: isAr ? 'يرجى تحديد كميات صالحة' : 'Veuillez saisir des quantités supérieures à zéro.',
      });
      return;
    }
    const sup = b2bSuppliers.find((s) => s.id === poSupplierId) || b2bSuppliers[0];
    const supName = sup?.supplierName || 'Fournisseur Grossiste';
    const docNumber = `PO-${new Date().getFullYear()}-${(
      (purchaseDocs || []).filter((p) => p.type === 'po').length + 1
    )
      .toString()
      .padStart(4, '0')}`;
    const totalHt = poItems.reduce((sum, it) => sum + it.orderedQty * it.unitCostHt, 0);
    const totalTva = totalHt * 0.19;
    const totalTtc = totalHt + totalTva;
    createPurchaseDoc({
      tenantId: currentBusiness?.id || 'biz_pos',
      facilityId: currentBranchId || 'branch_main',
      docNumber,
      type: 'po',
      supplierId: sup?.id || 'sup_default',
      supplierName: supName,
      depotId: currentBranchId || 'branch_main',
      depotName: currentBranch?.name || 'Magasin de Vente',
      orderDate: new Date().toISOString().split('T')[0],
      deliveryExpectedDate: poExpectedDate || new Date(Date.now() + 6048e5).toISOString().split('T')[0],
      currency: 'DZD',
      items: poItems.map((it, idx) => ({
        id: `poi_${idx}_${Date.now()}`,
        productId: it.productId,
        description: it.description,
        orderedQty: it.orderedQty,
        receivedQty: 0,
        unit: it.unit,
        unitCostHt: it.unitCostHt,
        tvaPercent: 19,
        totalHt: it.orderedQty * it.unitCostHt,
      })),
      totalHt,
      totalTva,
      totalTtc,
      status: 'Ordered',
      notes: poNotes,
    });
    setIsRetailPoModalOpen(false);
  };

  const handleReceiveRetailPo = (poId: string) => {
    receivePurchaseDoc(poId);
  };

  const purchaseStats = useMemo(() => {
    const allPos = purchaseDocs || [];
    const pending = allPos.filter((p) => p.type === 'po' && p.status === 'Ordered');
    const received = allPos.filter((p) => p.type === 'br' || p.status === 'Received');
    const totalPurchasedValue = received.reduce((sum, p) => sum + (p.totalTtc || 0), 0);
    const lowStockCount = products.filter((p) => p.stockQuantity <= (p.reorderLevel || 5)).length;
    return {
      pendingCount: pending.length,
      receivedCount: received.length,
      totalPurchasedValue,
      lowStockCount,
      suppliersCount: b2bSuppliers.length,
    };
  }, [purchaseDocs, products, b2bSuppliers]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return ['All', ...Array.from(set)];
  }, [products]);

  const inventoryStats = useMemo(() => {
    let totalUnits = 0;
    let retailValuation = 0;
    let costValuation = 0;
    let lowStockItems = 0;
    let outOfStockItems = 0;
    const branchCounts = new Map<string, number>();

    products.forEach((p) => {
      const bName = resolveRecordBranch(p, branchesById, currentBranch, language).name;
      branchCounts.set(bName, (branchCounts.get(bName) || 0) + 1);
      totalUnits += p.stockQuantity;
      retailValuation += p.price.amount * p.stockQuantity;
      const c = p.costPrice || p.cost?.amount || Math.round(p.price.amount * 0.6);
      costValuation += c * p.stockQuantity;
      if (p.stockQuantity <= 0) outOfStockItems++;
      else if (p.stockQuantity <= (p.reorderLevel || 5)) lowStockItems++;
    });

    return {
      totalSKUs: products.length,
      totalUnits,
      retailValuation,
      costValuation,
      potentialProfit: Math.max(0, retailValuation - costValuation),
      lowStockItems,
      outOfStockItems,
      branchOptionsWithCounts: Array.from(branchCounts.entries()).map(([name, count]) => ({
        value: name,
        label: name,
        count,
      })),
    };
  }, [products, branchesById, currentBranch, language]);

  const filteredInventory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (branchFilter !== 'All') {
        const bName = resolveRecordBranch(p, branchesById, currentBranch, language).name;
        if (bName !== branchFilter) return false;
      }
      if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
      const isOut = p.stockQuantity <= 0;
      const isLow = !isOut && p.stockQuantity <= (p.reorderLevel || 5);
      if (stockStatusFilter === 'out' && !isOut) return false;
      if (stockStatusFilter === 'low' && !isLow) return false;
      if (q) {
        const bName = resolveRecordBranch(p, branchesById, currentBranch, language).name.toLowerCase();
        const matchesName = p.name.toLowerCase().includes(q);
        const matchesSku = p.sku.toLowerCase().includes(q);
        const matchesBarcode = (p.barcode || '').toLowerCase().includes(q);
        const matchesCat = (p.category || '').toLowerCase().includes(q);
        if (!matchesName && !matchesSku && !matchesBarcode && !matchesCat && !bName.includes(q)) return false;
      }
      return true;
    });
  }, [products, branchFilter, categoryFilter, stockStatusFilter, searchQuery, branchesById, currentBranch, language]);

  const sortedInventory = useMemo(() => {
    const sign = invSortDir === 'asc' ? 1 : -1;
    return [...filteredInventory].sort((a, b) => {
      const aPinned = pinnedProductIds.has(a.id) ? 0 : 1;
      const bPinned = pinnedProductIds.has(b.id) ? 0 : 1;
      if (aPinned !== bPinned) return aPinned - bPinned;
      if (invSortBy === 'category') return a.category.localeCompare(b.category) * sign;
      if (invSortBy === 'sku') return a.sku.localeCompare(b.sku) * sign;
      if (invSortBy === 'cost') {
        const aCost = a.costPrice || a.cost?.amount || Math.round(a.price.amount * 0.6);
        const bCost = b.costPrice || b.cost?.amount || Math.round(b.price.amount * 0.6);
        return (aCost - bCost) * sign;
      }
      if (invSortBy === 'retail' || invSortBy === 'price') return (a.price.amount - b.price.amount) * sign;
      if (invSortBy === 'stock') return (a.stockQuantity - b.stockQuantity) * sign;
      if (invSortBy === 'val') {
        return (a.price.amount * a.stockQuantity - b.price.amount * b.stockQuantity) * sign;
      }
      if (invSortBy === 'branch') {
        const ba = resolveRecordBranch(a, branchesById, currentBranch, language).name;
        const bb = resolveRecordBranch(b, branchesById, currentBranch, language).name;
        return ba.localeCompare(bb) * sign;
      }
      return a.name.localeCompare(b.name) * sign;
    });
  }, [filteredInventory, pinnedProductIds, invSortBy, invSortDir, branchesById, currentBranch, language]);

  const filteredPurchases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (purchaseDocs || []).filter((doc) => {
      if (branchFilter !== 'All') {
        const bName = resolveRecordBranch(doc, branchesById, currentBranch, language).name;
        if (bName !== branchFilter) return false;
      }
      if (q) {
        return (
          doc.docNumber.toLowerCase().includes(q) ||
          doc.supplierName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [purchaseDocs, branchFilter, searchQuery, branchesById, currentBranch, language]);

  const handleOpenEditProduct = (prod: Product) => {
    setEditingProductId(prod.id);
    setFormName(prod.name);
    setFormCategory(prod.category || 'Beverage');
    setFormSku(prod.sku || '');
    setFormBarcode(prod.barcode || '');
    setFormPrice(String(prod.price.amount));
    setFormCost(String(prod.costPrice || prod.cost?.amount || Math.round(prod.price.amount * 0.6)));
    setFormStock(String(prod.stockQuantity));
    setFormReorder(String(prod.reorderLevel || 5));
    setFormUnit(prod.unit || 'pcs');
    setFormTaxRate(prod.taxRate || 19);
    setFormPluCode(prod.pluCode || '');
    setFormIsWeighted(Boolean(prod.isWeighted));
    setFormExpiryDate(prod.expiryDate || '');
    setFormVariants(Array.isArray(prod.variants) ? prod.variants.map((v) => ({ ...v })) : []);
    setFormRecipeBom(Array.isArray(prod.recipeBom) ? prod.recipeBom.map((r) => ({ ...r })) : []);
    setIsProductFormModalOpen(true);
  };

  const handleOpenAddProduct = () => {
    setEditingProductId(null);
    setFormName('');
    setFormCategory('Beverage');
    setFormSku('');
    setFormBarcode('');
    setFormPrice('');
    setFormCost('');
    setFormStock('');
    setFormReorder('');
    setFormUnit('pcs');
    setFormTaxRate(19);
    setFormPluCode('');
    setFormIsWeighted(false);
    setFormExpiryDate('');
    setFormVariants([]);
    setFormRecipeBom([]);
    setIsProductFormModalOpen(true);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = parseFloat(formPrice);
    const costNum = formCost === '' ? 0 : parseFloat(formCost);
    const stockNum = parseInt(formStock, 10);
    const reorderNum = formReorder === '' ? 5 : parseInt(formReorder, 10);
    if (!formName.trim() || isNaN(priceNum) || priceNum <= 0 || isNaN(stockNum) || stockNum < 0) return;
    const cleanedVariants = formVariants.filter((v) => v.label.trim().length > 0);
    const cleanedBom = formRecipeBom.filter((r) => r.ingredientProductId && r.quantityPerUnit > 0);
    if (editingProductId) {
      updateProduct(editingProductId, {
        name: formName.trim(),
        category: formCategory,
        sku: formSku.trim(),
        barcode: formBarcode.trim() || undefined,
        price: { amount: priceNum, currency: 'DZD' },
        cost: { amount: isNaN(costNum) ? 0 : costNum, currency: 'DZD' },
        costPrice: isNaN(costNum) ? 0 : costNum,
        stockQuantity: stockNum,
        reorderLevel: isNaN(reorderNum) ? 5 : reorderNum,
        unit: formUnit,
        taxRate: formTaxRate,
        pluCode: formPluCode.trim() || undefined,
        isWeighted: formIsWeighted,
        expiryDate: formExpiryDate || undefined,
        variants: cleanedVariants.length > 0 ? cleanedVariants : undefined,
        recipeBom: cleanedBom.length > 0 ? cleanedBom : undefined,
      });
    } else {
      addProduct({
        name: formName.trim(),
        description: `${formCategory} article in ${currentBranch.name}`,
        category: formCategory,
        sku: formSku.trim() || `SKU-${Date.now().toString().slice(-4)}`,
        barcode: formBarcode.trim() || `6131100${Date.now().toString().slice(-6)}`,
        price: { amount: priceNum, currency: 'DZD' },
        cost: { amount: isNaN(costNum) ? 0 : costNum, currency: 'DZD' },
        costPrice: isNaN(costNum) ? 0 : costNum,
        stockQuantity: stockNum,
        reorderLevel: isNaN(reorderNum) ? 5 : reorderNum,
        unit: formUnit,
        taxRate: formTaxRate,
        pluCode: formPluCode.trim() || undefined,
        isWeighted: formIsWeighted,
        expiryDate: formExpiryDate || undefined,
        variants: cleanedVariants.length > 0 ? cleanedVariants : undefined,
        recipeBom: cleanedBom.length > 0 ? cleanedBom : undefined,
        isActive: true,
        isPinned: false,
      });
    }
    setIsProductFormModalOpen(false);
    setEditingProductId(null);
  };

  const handleConfirmStockAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductForAdjust) return;
    const qtyNum = parseInt(adjustQuantity, 10);
    if (isNaN(qtyNum) || qtyNum < 0) return;
    const deltaOrVal =
      adjustMode === 'add'
        ? Math.abs(qtyNum)
        : adjustMode === 'remove'
        ? -Math.abs(qtyNum)
        : Math.max(0, qtyNum);
    const movementType =
      adjustMode === 'set' ? 'Adjustment' : adjustMode === 'add' ? 'Restock' : 'Damage';
    adjustStock(
      selectedProductForAdjust.id,
      deltaOrVal,
      adjustMode === 'set' ? 'set' : 'delta',
      adjustReason || (adjustMode === 'add' ? 'Réassort stock régulier' : 'Ajustement manuel inventaire'),
      movementType
    );
    setAdjustQuantity('');
    setAdjustReason('');
    setIsAdjustStockModalOpen(false);
    setSelectedProductForAdjust(null);
  };

  const handleConfirmBatchRestock = (e: React.FormEvent) => {
    e.preventDefault();
    const qtyNum = parseInt(batchRestockQty, 10);
    if (selectedProductIds.size === 0 || isNaN(qtyNum) || qtyNum <= 0) return;
    batchRestockProducts(Array.from(selectedProductIds), qtyNum);
    setBatchRestockQty('');
    setSelectedProductIds(new Set<string>());
    setIsBatchRestockModalOpen(false);
  };

  const handleBatchDelete = () => {
    if (selectedProductIds.size === 0) return;
    batchDeleteProducts(Array.from(selectedProductIds));
    setSelectedProductIds(new Set<string>());
  };

  const handleResetFilters = useCallback(() => {
    setCategoryFilter('All');
    setStockStatusFilter('all');
    setBranchFilter('All');
    setSearchQuery('');
    setIsFilterModalOpen(false);
  }, []);

  const hasActiveAdvancedFilters = categoryFilter !== 'All' || branchFilter !== 'All';
  const activeFiltersCount = (categoryFilter !== 'All' ? 1 : 0) + (branchFilter !== 'All' ? 1 : 0);

  const handleExportInventoryCSV = useCallback(() => {
    const headers = [
      'SKU',
      'Barcode',
      'Product Name',
      'Category',
      'Unit',
      'Retail Price (DA)',
      ...(!isStaff ? ['Cost (DA)'] : []),
      'Stock Qty',
      'Reorder Level',
      'Valuation (DA)',
      isAr ? 'الفرع' : isEn ? 'Branch' : 'Branche',
    ];
    const rows = sortedInventory.map((p) => [
      p.sku,
      p.barcode || '',
      p.name,
      p.category,
      p.unit || 'pcs',
      p.price.amount,
      ...(!isStaff ? [p.costPrice || p.cost?.amount || 0] : []),
      p.stockQuantity,
      p.reorderLevel || 0,
      p.price.amount * p.stockQuantity,
      resolveRecordBranch(p, branchesById, currentBranch, language).name,
    ]);
    downloadCsvSafe(
      `atrium-pos-inventory-${new Date().toISOString().slice(0, 10)}.csv`,
      headers,
      rows
    );
  }, [sortedInventory, isStaff, isAr, isEn, branchesById, currentBranch, language]);

  const statusOptions = useMemo(
    () => [
      { value: 'all', label: isAr ? 'الكل' : isEn ? 'All' : 'Tous', count: products.length },
      { value: 'low', label: isAr ? 'منخفض' : isEn ? 'Low' : 'Bas', count: inventoryStats.lowStockItems },
      { value: 'out', label: isAr ? 'نفذ' : isEn ? 'Out' : 'Rupture', count: inventoryStats.outOfStockItems },
    ],
    [isAr, isEn, products.length, inventoryStats.lowStockItems, inventoryStats.outOfStockItems]
  );

  const filterSections = useMemo<KineticFilterSection[]>(
    () => [
      {
        id: 'branch',
        label: isAr ? 'الفرع' : isEn ? 'Branch' : 'Branche',
        value: branchFilter,
        onChange: setBranchFilter,
        kind: 'tiles',
        columns: 2,
        options: [
          { value: 'All', label: isAr ? 'كل الفروع' : isEn ? 'All Branches' : 'Toutes les branches', count: products.length },
          ...inventoryStats.branchOptionsWithCounts,
        ],
      },
      {
        id: 'category',
        label: isAr ? 'التصنيف' : isEn ? 'Category' : 'Catégorie',
        value: categoryFilter,
        onChange: setCategoryFilter,
        kind: 'tiles',
        columns: 2,
        options: categories.map((c) => ({
          value: c,
          label: c === 'All' ? t('shop_categories_all') : c,
        })),
      },
      {
        id: 'stockStatus',
        label: isAr ? 'حالة المخزون' : isEn ? 'Stock Level' : 'Niveau de stock',
        value: stockStatusFilter,
        onChange: (val) => setStockStatusFilter(val as 'all' | 'low' | 'out'),
        kind: 'segmented',
        options: statusOptions,
      },
    ],
    [isAr, isEn, branchFilter, products.length, inventoryStats.branchOptionsWithCounts, categoryFilter, categories, t, stockStatusFilter, statusOptions]
  );

  const activeChips = useMemo<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (branchFilter !== 'All') chips.push({ key: 'branch', label: branchFilter, onRemove: () => setBranchFilter('All') });
    if (categoryFilter !== 'All') chips.push({ key: 'category', label: categoryFilter, onRemove: () => setCategoryFilter('All') });
    return chips;
  }, [branchFilter, categoryFilter]);

  const productColumns = useMemo<ColumnDefinition<Product>[]>(() => {
    const base: ColumnDefinition<Product>[] = [
      {
        key: 'name',
        header: isAr ? 'المنتج / الصنف' : t('shop_col_item'),
        width: '2.3*',
        minWidth: '200px',
        sortable: true,
        renderCell: (p) => {
          const exp = classifyProductExpiry({ product: p, lots: wmsStockLots });
          return (
            <div className="min-w-0">
              <div className="font-semibold t-small text-black dark:text-white truncate flex items-center gap-1.5">
                <span className="truncate">{p.name}</span>
                {p.isWeighted && (
                  <span className="t-cap px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-semibold shrink-0">
                    PLU {p.pluCode || p.sku}
                  </span>
                )}
                {exp.status === 'expired' && (
                  <span className="t-cap px-1.5 py-0.5 rounded bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300 font-semibold shrink-0">
                    {isAr ? 'منتهي' : 'Expiré'}
                  </span>
                )}
                {exp.status === 'expiring_soon' && (
                  <span className="t-cap px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-semibold shrink-0">
                    J-{exp.daysRemaining}
                  </span>
                )}
              </div>
              <div className="t-cap text-black/55 dark:text-white/55 truncate">
                {p.description || t('shop_standard_article')}
              </div>
            </div>
          );
        },
      },
      {
        key: 'category',
        header: isAr ? 'التصنيف' : t('shop_col_category'),
        width: '1.1*',
        minWidth: '100px',
        sortable: true,
        renderCell: (p) => (
          <span className="t-small font-semibold text-black/70 dark:text-white/75">{p.category}</span>
        ),
      },
      {
        key: 'sku',
        header: isAr ? 'الرمز والباركود' : t('shop_col_sku'),
        width: '1.3*',
        minWidth: '120px',
        sortable: true,
        renderCell: (p) => (
          <div className="tabular-nums t-cap text-black/55 dark:text-white/55">
            <div>{p.sku}</div>
            {p.barcode && <div className="t-cap">{p.barcode}</div>}
          </div>
        ),
      },
      {
        key: 'cost',
        header: isAr ? 'سعر التكلفة' : t('shop_col_cost'),
        width: '1.1*',
        minWidth: '100px',
        sortable: true,
        renderCell: (p) => {
          const costAmt = p.costPrice || p.cost?.amount || Math.round(p.price.amount * 0.6);
          return (
            <span className="tabular-nums text-black/55 dark:text-white/55">
              {formatMoney(costAmt)}
            </span>
          );
        },
      },
      {
        key: 'retail',
        header: isAr ? 'سعر البيع' : t('shop_col_retail'),
        width: '1.1*',
        minWidth: '100px',
        sortable: true,
        renderCell: (p) => (
          <span className="tabular-nums font-semibold text-black dark:text-white">
            {formatMoney(p.price.amount)}
          </span>
        ),
      },
      {
        key: 'stock',
        header: isAr ? 'المتوفر' : t('shop_col_stock'),
        width: '1.2*',
        minWidth: '100px',
        sortable: true,
        renderCell: (p) => {
          const isOut = p.stockQuantity <= 0;
          const isLow = !isOut && p.stockQuantity <= (p.reorderLevel || 5);
          return (
            <span
              className={`inline-flex items-center gap-1 font-semibold t-small tabular-nums ${
                isOut
                  ? 'text-red-600 dark:text-red-400 font-semibold'
                  : isLow
                  ? 'text-amber-600 dark:text-amber-400 font-semibold'
                  : 'text-black dark:text-white'
              }`}
            >
              {p.stockQuantity} {p.unit || t('shop_unit_pcs')}
            </span>
          );
        },
      },
      {
        key: 'val',
        header: isAr ? 'القيمة' : t('shop_col_val'),
        width: '1.2*',
        minWidth: '110px',
        sortable: true,
        renderCell: (p) => (
          <span className="tabular-nums font-semibold text-[var(--brand-text,#BF431F)] dark:text-[var(--brand-on-dark,#FF8F63)]">
            {formatMoney(p.price.amount * p.stockQuantity)}
          </span>
        ),
      },
      {
        key: 'branch',
        header: isAr ? 'الفرع' : isEn ? 'Branch' : 'Branche',
        width: '1.2*',
        minWidth: '110px',
        sortable: true,
        renderCell: (p) => (
          <span className="t-small font-medium text-black/75 dark:text-white/80 truncate block">
            {resolveRecordBranch(p, branchesById, currentBranch, language).name}
          </span>
        ),
      },
      {
        key: 'actions',
        header: '',
        width: '140px',
        renderCell: (p) => (
          <div className="flex items-center gap-1 justify-end">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setBarcodePrintTarget({
                  code: p.barcode || p.sku || p.id,
                  productName: p.name,
                  sku: p.sku,
                  expiryDate: p.expiryDate,
                  priceDzd: p.price.amount,
                });
              }}
              data-sq="ctl-sm"
              data-sq-border="none"
              className="p-2 text-black/55 dark:text-white/55 hover:text-black dark:hover:text-white cursor-pointer"
              title={isAr ? 'طباعة باركود' : isEn ? 'Print Barcode' : 'Imprimer code-barres'}
              aria-label={`Print barcode for ${p.name}`}
            >
              <Barcode size={14} />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedProductForAdjust(p);
                setAdjustQuantity('');
                setAdjustMode('add');
                setIsAdjustStockModalOpen(true);
              }}
              data-sq="ctl-sm"
              data-sq-border="none"
              className="p-2 text-[var(--brand-text,#BF431F)] dark:text-[var(--brand-on-dark,#FF8F63)] hover:bg-[#d4522f]/10 cursor-pointer"
              title="Adjust Stock"
            >
              <ArrowDownUp size={14} />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleOpenEditProduct(p);
              }}
              data-sq="ctl-sm"
              data-sq-border="none"
              className="p-2 text-black/55 dark:text-white/55 hover:text-black/80 dark:hover:text-white cursor-pointer"
              title="Edit Product"
            >
              <Edit2 size={14} />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                deleteProduct(p.id);
              }}
              data-sq="ctl-sm"
              data-sq-border="none"
              className="p-2 text-black/55 dark:text-white/55 hover:text-red-500 cursor-pointer"
              title="Delete Product"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ),
      },
    ];
    return base.filter((c) => !isStaff || c.key !== 'cost');
  }, [isAr, isEn, t, deleteProduct, isStaff, branchesById, currentBranch, language]);

  const purchaseColumns = useMemo<ColumnDefinition<PurchaseDocument>[]>(
    () => [
      {
        key: 'docNumber',
        header: isAr ? 'رقم السند' : 'N° Document',
        width: '150px',
        sortable: true,
        renderCell: (doc) => {
          const isBr = doc.type === 'br';
          return (
            <div className="flex items-center gap-2">
              <span
                className={`px-2 py-1 rounded-[var(--r-check,6px)] t-small font-semibold tabular-nums ${
                  isBr
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                }`}
              >
                {isBr ? 'BR' : 'PO'}
              </span>
              <span className="tabular-nums font-semibold t-small text-black dark:text-white">
                {doc.docNumber}
              </span>
            </div>
          );
        },
      },
      {
        key: 'supplier',
        header: isAr ? 'المورد' : 'Fournisseur',
        minWidth: '180px',
        sortable: true,
        renderCell: (doc) => (
          <div className="t-cap">
            <div className="font-semibold text-black dark:text-white truncate">{doc?.supplierName || '—'}</div>
            <div className="t-cap text-black/55 dark:text-white/55 tabular-nums">
              {Array.isArray(doc?.items) ? doc.items.length : 0} {isAr ? 'أصناف محددة' : 'articles commandés'}
            </div>
          </div>
        ),
      },
      {
        key: 'date',
        header: isAr ? 'التاريخ' : 'Date & Échéance',
        width: '130px',
        sortable: true,
        renderCell: (doc) => (
          <div className="t-cap tabular-nums">
            <div className="text-black dark:text-white">{doc.orderDate}</div>
            {doc.deliveryExpectedDate && (
              <div className="t-cap text-black/55 dark:text-white/55">
                {isAr ? 'التسليم:' : 'Prévue:'} {doc.deliveryExpectedDate}
              </div>
            )}
          </div>
        ),
      },
      {
        key: 'totalTtc',
        header: isAr ? 'المبلغ الإجمالي' : 'Total TTC',
        width: '125px',
        sortable: true,
        renderCell: (doc) => (
          <span className="tabular-nums font-semibold t-small text-[var(--brand-text,#BF431F)] dark:text-[var(--brand-on-dark,#FF8F63)]">
            {formatMoney(doc?.totalTtc ?? 0)}
          </span>
        ),
      },
      {
        key: 'status',
        header: isAr ? 'الحالة' : 'Statut',
        width: '115px',
        sortable: true,
        renderCell: (doc) => {
          const isReceived = doc.status === 'Received' || doc.type === 'br';
          return (
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full t-small font-semibold ${
                isReceived
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                  : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400'
              }`}
            >
              {isReceived ? <CheckCircle2 size={11} /> : <Clock size={11} />}
              <span>{isReceived ? (isAr ? 'تم الاستلام' : 'Réceptionné') : isAr ? 'قيد التوريد' : 'En commande'}</span>
            </span>
          );
        },
      },
      {
        key: 'branch',
        header: isAr ? 'الفرع' : isEn ? 'Branch' : 'Branche',
        width: '120px',
        sortable: true,
        renderCell: (doc) => (
          <span className="t-small font-medium text-black/75 dark:text-white/80 truncate block">
            {resolveRecordBranch(doc, branchesById, currentBranch, language).name}
          </span>
        ),
      },
      {
        key: 'actions',
        header: '',
        width: '150px',
        renderCell: (doc) => (
          <div className="flex items-center justify-end gap-2">
            {doc.type === 'po' && doc.status === 'Ordered' && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleReceiveRetailPo(doc.id);
                }}
                data-sq="ctl-sm"
                data-sq-border="none"
                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white t-small font-semibold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <CheckCircle2 size={12} />
                <span>{isAr ? 'استلام' : 'Réceptionner'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                window.print();
              }}
              data-sq="ctl-sm"
              data-sq-border="none"
              className="p-2 text-black/55 dark:text-white/55 hover:text-black/80 dark:hover:text-white hover:bg-[#EFE9E2] dark:hover:bg-[#2B2825] cursor-pointer"
              title="Imprimer"
            >
              <Printer size={14} />
            </button>
          </div>
        ),
      },
    ],
    [isAr, isEn, branchesById, currentBranch, language]
  );

  const { showSkeleton, isTimedOut, isOffline, retry } = useSkeletonLoading({
    isLoading: isSyncing || networkMode === 'force_skeleton',
    hasCachedData: products.length > 0,
  });

  if (showSkeleton && (products.length === 0 || networkMode === 'force_skeleton')) {
    return (
      <SkeletonCollectionScreen
        kpiCount={3}
        columns={[
          { width: '2.5*', minWidth: '180px' },
          { width: '1.2*', minWidth: '100px' },
          { width: '1.2*', minWidth: '100px' },
          { width: '1.2*', minWidth: '100px' },
          { width: '1.2*', minWidth: '100px' },
          { width: '100px', minWidth: '80px' },
        ]}
        viewMode={viewMode}
        isOffline={isOffline}
        isTimedOut={isTimedOut}
        onRetry={retryCloudSync || retry}
      />
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200 relative" dir={isRtl ? 'rtl' : 'ltr'}>
      <ScreenHeaderBar
        icon={<Boxes size={22} />}
        title={isAr ? 'المخزون' : isEn ? 'Inventory' : 'Stock'}
        secondaryActions={
          !isStaff && activeSubTab === 'purchases' && purchaseStats.lowStockCount > 0 ? (
            <AtriumButton
              variant="secondary"
              size="md"
              onClick={handlePreFillLowStockPo}
              icon={<AlertTriangle size={14} className="text-amber-600" />}
            >
              {isAr ? `تموين (${purchaseStats.lowStockCount})` : `Ruptures (${purchaseStats.lowStockCount})`}
            </AtriumButton>
          ) : undefined
        }
        primaryAction={{
          label:
            isStaff || activeSubTab === 'inventory'
              ? isAr ? 'إضافة منتج جديد' : isEn ? 'Add Product' : 'Nouveau Produit'
              : isAr ? 'طلب توريد جديد' : isEn ? 'New Purchase Order' : 'Nouvelle Commande',
          icon: <Plus size={15} />,
          onClick: isStaff || activeSubTab === 'inventory' ? handleOpenAddProduct : handleOpenNewRetailPo,
        }}
      />

      {!isStaff && (
        <BeadTabs
          value={activeSubTab}
          onValueChange={(val) => setActiveSubTab(val as 'inventory' | 'purchases' | 'wms')}
          onTransitionSettle={subTabTransition.notifySettled}
          aria-label="POS Inventory Section Switcher"
          options={[
            {
              value: 'inventory',
              label: isAr ? 'المخزون' : 'Catalogue',
              icon: <Boxes size={14} />,
              count: inventoryStats.totalSKUs,
            },
            {
              value: 'purchases',
              label: isAr ? 'المشتريات' : 'Achats',
              icon: <Truck size={14} />,
              count: purchaseStats.pendingCount,
            },
            ...(isPhase2_5Enabled() ? [{ value: 'wms', label: 'WMS / FEFO' }] : []),
          ]}
        />
      )}

      <TabTransitionPanel
        isSwitching={subTabTransition.isSwitching}
        revealKey={subTabTransition.revealKey}
        skeleton={
          <VerticalTabSkeleton
            preset={
              activeSubTab === 'wms'
                ? 'kanban'
                : viewMode === 'grid'
                ? 'collection_grid'
                : 'collection_table'
            }
          />
        }
      >
      {!isStaff && isPhase2_5Enabled() && displaySubTab === 'wms' ? (
        <WmsWorkspace />
      ) : isStaff || displaySubTab === 'inventory' ? (
        <>
          <ScreenKpiBanner
            heading={isAr ? 'تقييم المخزون ومؤشرات النواقص' : isEn ? 'Inventory Valuation & Stock Alerts' : 'Valorisation Stock & Alertes Réassort'}
            language={language}
            primaryCard={{
              label: isStaff ? (isAr ? 'الكتالوج المعروض' : 'Articles au Catalogue') : t('shop_kpi_retail_val'),
              badgeText: !isStaff ? `+${formatMoney(inventoryStats.potentialProfit)} marge` : `${inventoryStats.totalUnits} unités`,
              count: inventoryStats.retailValuation,
              formatValue: (n) => formatMoney(n),
              tone: 'emerald',
            }}
            secondaryCard={{
              label: t('shop_kpi_low_stock'),
              badgeText: `alertes (${inventoryStats.outOfStockItems} ruptures)`,
              count: inventoryStats.lowStockItems,
              tone: 'terracotta',
              isActive: stockStatusFilter === 'low',
              onToggle: () => setStockStatusFilter((p) => (p === 'low' ? 'all' : 'low')),
            }}
            darkCard={{
              label: t('shop_kpi_skus'),
              badgePrefix: '',
              badgeCount: inventoryStats.totalUnits,
              badgeSuffix: isAr ? 'وحدة' : 'unités',
              valuePrefix: '',
              valueCount: inventoryStats.totalSKUs,
              valueSuffix: ' SKUs',
              caption: `${currentBranch?.name || 'Magasin'} · ${inventoryStats.outOfStockItems} en rupture`,
            }}
          />

          <ScreenPod>
            <ScreenCollectionToolbar
              title={isAr ? 'المخزون والمنتجات' : isEn ? 'Store Catalog & Stock' : 'Catalogue & Stocks Magasin'}
              liveRegionText={`${sortedInventory.length} produits`}
              language={language}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              searchPlaceholder={isAr ? 'بحث بالاسم، الباركود، SKU أو الفرع...' : 'Recherche produit, code-barres, branche...'}
              statusOptions={statusOptions}
              statusValue={stockStatusFilter}
              onStatusChange={(val) => setStockStatusFilter(val as 'all' | 'low' | 'out')}
              hasActiveAdvancedFilters={hasActiveAdvancedFilters}
              activeFiltersCount={activeFiltersCount}
              isFilterModalOpen={isFilterModalOpen}
              filterButtonRef={filterButtonRef}
              onToggleFilterModal={() => setIsFilterModalOpen((p) => !p)}
              viewMode={viewMode}
              onViewModeChange={(m) => setViewMode(m === 'grid' ? 'grid' : 'list')}
              onViewTransitionSettle={viewTransition.notifySettled}
              onExport={handleExportInventoryCSV}
              activeChips={activeChips}
              onResetAllFilters={handleResetFilters}
            />

            <TabTransitionPanel
              isSwitching={viewTransition.isSwitching}
              revealKey={viewTransition.revealKey}
              skeleton={<VerticalTabSkeleton preset={viewMode === 'grid' ? 'collection_grid' : 'collection_table'} />}
            >
            <UniversalDataCollection<Product>
              items={sortedInventory}
              keyExtractor={(p) => p.id}
              viewMode={displayViewMode === 'grid' ? 'grid' : 'list'}
              defaultViewMode="list"
              hideToolbar
              openItemId={inspectingProduct?.id ?? null}
              columns={productColumns}
              isLoading={isSyncing || networkMode === 'force_skeleton'}
              isOffline={networkMode === 'offline'}
              isTimedOut={isSyncTimeout}
              lastSyncedAt={lastSyncedAt}
              onRetrySync={retryCloudSync}
              selectedIds={selectedProductIds}
              onSelectionChange={setSelectedProductIds}
              bulkSecondaryAction={{
                label: isAr ? 'تموين جماعي' : 'Réassort groupé',
                icon: <ArrowDownUp size={13} />,
                onClick: () => setIsBatchRestockModalOpen(true),
                variant: 'primary',
              }}
              bulkCustomActions={[
                {
                  id: 'batch_barcodes',
                  label: isAr ? 'طباعة الملصقات' : isEn ? 'Print Labels' : 'Étiquettes Code-Barres',
                  icon: <Barcode size={13} />,
                  onClick: (ids) => {
                    const chosen = products.filter((p) => ids.has(p.id));
                    if (chosen.length > 0) {
                      setBarcodePrintTargets(
                        chosen.map((p) => ({
                          code: p.barcode || p.sku || p.id,
                          productName: p.name,
                          sku: p.sku,
                          expiryDate: p.expiryDate,
                          priceDzd: p.price?.amount,
                        }))
                      );
                    }
                  },
                },
              ]}
              onBulkDelete={handleBatchDelete}
              sortBy={invSortBy}
              sortDirection={invSortDir}
              onSortChange={(col, dir) => {
                setInvSortBy(col);
                setInvSortDir(dir);
              }}
              onItemClick={(p, opener) => {
                setDrawerOpenerEl(opener || null);
                setInspectorTab('overview');
                setInspectingProduct(p);
              }}
              onViewDetails={(p, opener) => {
                setDrawerOpenerEl(opener || null);
                setInspectorTab('overview');
                setInspectingProduct(p);
              }}
              onEdit={(p) => handleOpenEditProduct(p)}
              onDelete={(p) => {
                deleteProduct(p.id);
                if (inspectingProduct?.id === p.id) setInspectingProduct(null);
              }}
              getRowMeta={(p): Partial<KineticRowData> => {
                const isOut = p.stockQuantity <= 0;
                const isLow = !isOut && p.stockQuantity <= (p.reorderLevel || 5);
                const costAmt = p.costPrice || p.cost?.amount || Math.round(p.price.amount * 0.6);
                const branchInfo = resolveRecordBranch(p, branchesById, currentBranch, language);
                return {
                  title: p.name,
                  subline: `${p.sku}${p.barcode ? ` · ${p.barcode}` : ''}`,
                  avatarText: getInitials2(p.name),
                  categoryLabel: p.category || 'Catalogue',
                  statusLabel: isOut
                    ? isAr ? 'نفذت الكمية' : 'Rupture'
                    : isLow
                    ? isAr ? 'مخزون منخفض' : 'Stock Bas'
                    : isAr ? 'متوفر' : 'Disponible',
                  statusVariant: isOut ? 'blocked' : isLow ? 'warning' : 'active',
                  metricPrimary: formatMoney(p.price.amount),
                  metricSecondary: `${p.stockQuantity} ${p.unit || t('shop_unit_pcs')}`,
                  branchName: branchInfo.name,
                  branchCode: branchInfo.code,
                  isPinned: pinnedProductIds.has(p.id),
                  detailCol1: {
                    heading: isAr ? 'المنتج' : 'Article',
                    primaryText: p.name,
                    secondaryText: `SKU ${p.sku}`,
                    tertiaryText: p.barcode || branchInfo.name,
                  },
                  detailCol2: {
                    heading: isAr ? 'التسعير والهامش' : 'Tarification',
                    primaryText: formatMoney(p.price.amount),
                    secondaryText: !isStaff ? `Coût: ${formatMoney(costAmt)}` : undefined,
                    tertiaryText: `TVA ${p.taxRate || 19}%`,
                  },
                  detailCol3: {
                    heading: isAr ? 'المخزون' : 'Stock & Seuil',
                    primaryText: `${p.stockQuantity} ${p.unit || 'pcs'}`,
                    secondaryText: `Seuil min: ${p.reorderLevel || 5}`,
                    tertiaryText: `Val: ${formatMoney(p.price.amount * p.stockQuantity)}`,
                  },
                };
              }}
              getFanActions={(p): KineticRowFanAction[] => [
                {
                  id: 'adjust',
                  label: isAr ? 'تعديل الرصيد' : 'Ajuster stock',
                  icon: <ArrowDownUp className="w-[15px] h-[15px]" />,
                  onClick: (e) => {
                    e.stopPropagation();
                    setSelectedProductForAdjust(p);
                    setAdjustQuantity('');
                    setAdjustMode('add');
                    setIsAdjustStockModalOpen(true);
                  },
                },
                {
                  id: 'edit',
                  label: isAr ? 'تعديل' : 'Modifier',
                  icon: <Edit2 className="w-[15px] h-[15px]" />,
                  onClick: (e) => {
                    e.stopPropagation();
                    handleOpenEditProduct(p);
                  },
                },
                {
                  id: 'del',
                  label: isAr ? 'حذف' : 'Supprimer',
                  icon: <Trash2 className="w-[15px] h-[15px]" />,
                  isDanger: true,
                  onClick: () => {
                    deleteProduct(p.id);
                    if (inspectingProduct?.id === p.id) setInspectingProduct(null);
                  },
                },
              ]}
              getDetailActions={(p): KineticDetailAction[] => [
                {
                  id: 'inspect',
                  label: isAr ? 'فتح البطاقة' : 'Ouvrir fiche',
                  icon: <Eye className="w-3.5 h-3.5" />,
                  onClick: () => {
                    setInspectorTab('overview');
                    setInspectingProduct(p);
                  },
                },
                {
                  id: 'adjust',
                  label: isAr ? 'تعديل المخزون' : 'Ajuster Stock',
                  icon: <ArrowDownUp className="w-3.5 h-3.5" />,
                  onClick: () => {
                    setSelectedProductForAdjust(p);
                    setAdjustQuantity('');
                    setAdjustMode('add');
                    setIsAdjustStockModalOpen(true);
                  },
                },
                {
                  id: 'edit',
                  label: isAr ? 'تعديل' : 'Modifier',
                  icon: <Edit2 className="w-3.5 h-3.5" />,
                  onClick: () => handleOpenEditProduct(p),
                },
              ]}
              pinnedIds={pinnedProductIds}
              onPinToggle={(idOrItem) => {
                const id = typeof idOrItem === 'string' ? idOrItem : idOrItem.id;
                setPinnedProductIds((prev) => {
                  const next = new Set(prev);
                  if (next.has(id)) next.delete(id);
                  else next.add(id);
                  return next;
                });
              }}
              emptyTitle={t('shop_table_empty')}
              emptyDescription={t('shop_empty_cat_sub')}
              primaryActionLabel={t('shop_add_product')}
              onAddFirstItem={handleOpenAddProduct}
              onResetFilters={handleResetFilters}
              hasActiveFilters={hasActiveAdvancedFilters || stockStatusFilter !== 'all' || searchQuery.trim().length > 0}
            />
            </TabTransitionPanel>
          </ScreenPod>
        </>
      ) : (
        <>
          <ScreenKpiBanner
            heading={isAr ? 'المشتريات وإعادة التموين' : isEn ? 'Purchasing & Suppliers' : 'Approvisionnement & Commandes Fournisseurs'}
            language={language}
            primaryCard={{
              label: isAr ? 'الطلبيات قيد التوريد' : 'Commandes en cours',
              badgeText: `${purchaseStats.suppliersCount} partenaires`,
              count: purchaseStats.pendingCount,
              tone: 'emerald',
            }}
            secondaryCard={{
              label: isAr ? 'النواقص تحت حد التنبيه' : 'Articles en Alerte Stock',
              badgeText: 'références critiques',
              count: purchaseStats.lowStockCount,
              tone: 'terracotta',
              onToggle: handlePreFillLowStockPo,
            }}
            darkCard={{
              label: isAr ? 'إجمالي المشتريات المستلمة' : 'Total Réceptions (TTC)',
              badgePrefix: '',
              badgeCount: purchaseStats.receivedCount,
              badgeSuffix: isAr ? 'وصول' : 'bons',
              valuePrefix: '',
              valueCount: purchaseStats.totalPurchasedValue,
              formatValue: (n) => formatMoney(n),
              caption: `${currentBranch?.name || 'Magasin'} · Réceptions certifiées`,
            }}
          />

          <ScreenPod>
            <ScreenCollectionToolbar
              title={isAr ? 'سجل طلبيات الشراء' : 'Commandes Fournisseurs & Réceptions'}
              liveRegionText={`${filteredPurchases.length} commandes`}
              language={language}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              searchPlaceholder="Rechercher bon PO/BR, fournisseur..."
              hasActiveAdvancedFilters={branchFilter !== 'All'}
              activeFiltersCount={branchFilter !== 'All' ? 1 : 0}
              isFilterModalOpen={isFilterModalOpen}
              filterButtonRef={filterButtonRef}
              onToggleFilterModal={() => setIsFilterModalOpen((p) => !p)}
              viewMode={viewMode}
              onViewModeChange={(m) => setViewMode(m === 'grid' ? 'grid' : 'list')}
              onViewTransitionSettle={viewTransition.notifySettled}
              extraTrailingControls={
                <AtriumButton
                  variant="outline"
                  size="sm"
                  onClick={() => setIsSupplierModalOpen(true)}
                  icon={<Building2 size={13} />}
                >
                  {isAr ? 'مورد جديد' : 'Fournisseur'}
                </AtriumButton>
              }
              activeChips={branchFilter !== 'All' ? [{ key: 'branch', label: branchFilter, onRemove: () => setBranchFilter('All') }] : []}
              onResetAllFilters={handleResetFilters}
            />

            <TabTransitionPanel
              isSwitching={viewTransition.isSwitching}
              revealKey={viewTransition.revealKey}
              skeleton={<VerticalTabSkeleton preset={viewMode === 'grid' ? 'collection_grid' : 'collection_table'} />}
            >
            <UniversalDataCollection<PurchaseDocument>
              items={filteredPurchases}
              columns={purchaseColumns}
              keyExtractor={(p) => p.id}
              viewMode={displayViewMode === 'grid' ? 'grid' : 'list'}
              defaultViewMode="list"
              hideToolbar
              openItemId={inspectingPurchase?.id ?? null}
              isLoading={isSyncing || networkMode === 'force_skeleton'}
              isOffline={networkMode === 'offline'}
              isTimedOut={isSyncTimeout}
              lastSyncedAt={lastSyncedAt}
              onRetrySync={retryCloudSync}
              onItemClick={(doc, opener) => {
                setDrawerOpenerEl(opener || null);
                setInspectorTab('overview');
                setInspectingPurchase(doc);
              }}
              onViewDetails={(doc, opener) => {
                setDrawerOpenerEl(opener || null);
                setInspectorTab('overview');
                setInspectingPurchase(doc);
              }}
              getRowMeta={(doc): Partial<KineticRowData> => {
                const isReceived = doc.status === 'Received' || doc.type === 'br';
                const branchInfo = resolveRecordBranch(doc, branchesById, currentBranch, language);
                return {
                  title: doc.supplierName,
                  subline: `${doc.docNumber} · ${doc.orderDate}`,
                  avatarText: doc.type === 'br' ? 'BR' : 'PO',
                  categoryLabel: doc.type === 'br' ? 'Bon Réception' : 'Bon Commande',
                  statusLabel: isReceived ? (isAr ? 'تم الاستلام' : 'Réceptionné') : isAr ? 'قيد التوريد' : 'En commande',
                  statusVariant: isReceived ? 'active' : 'info',
                  metricPrimary: formatMoney(doc.totalTtc),
                  metricSecondary: `${Array.isArray(doc.items) ? doc.items.length : 0} ${isAr ? 'أصناف' : 'articles'}`,
                  branchName: branchInfo.name,
                  branchCode: branchInfo.code,
                };
              }}
              getFanActions={(doc): KineticRowFanAction[] => [
                ...(doc.type === 'po' && doc.status === 'Ordered'
                  ? [
                      {
                        id: 'receive',
                        label: isAr ? 'استلام البضاعة' : 'Réceptionner',
                        icon: <CheckCircle2 className="w-[15px] h-[15px]" />,
                        onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
                          e.stopPropagation();
                          handleReceiveRetailPo(doc.id);
                        },
                      },
                    ]
                  : []),
                {
                  id: 'print',
                  label: isAr ? 'طباعة' : 'Imprimer',
                  icon: <Printer className="w-[15px] h-[15px]" />,
                  onClick: (e) => {
                    e.stopPropagation();
                    window.print();
                  },
                },
              ]}
              getDetailActions={(doc): KineticDetailAction[] => [
                {
                  id: 'open',
                  label: isAr ? 'عرض السند' : 'Consulter bon',
                  icon: <Eye className="w-3.5 h-3.5" />,
                  onClick: () => {
                    setInspectorTab('overview');
                    setInspectingPurchase(doc);
                  },
                },
                ...(doc.type === 'po' && doc.status === 'Ordered'
                  ? [
                      {
                        id: 'receive',
                        label: isAr ? 'استلام' : 'Réceptionner',
                        icon: <CheckCircle2 className="w-3.5 h-3.5" />,
                        onClick: () => handleReceiveRetailPo(doc.id),
                      },
                    ]
                  : []),
              ]}
              emptyTitle={isAr ? 'لا توجد طلبيات شراء حالياً' : 'Aucune commande fournisseur'}
              emptyDescription={
                isAr
                  ? 'أنشئ أول طلبية لتسجيل البضاعة القادمة من الموردين'
                  : 'Créez votre premier bon de commande pour approvisionner le magasin.'
              }
              primaryActionLabel={isAr ? 'إنشاء طلبية' : 'Nouvelle Commande'}
              onAddFirstItem={handleOpenNewRetailPo}
            />
            </TabTransitionPanel>

            <div
              data-sq="card"
              data-sq-border="solid"
              className="p-4 bg-white dark:bg-[#22201E] sq-elev-card space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Building2 size={16} className="text-[var(--brand-text,#BF431F)] dark:text-[var(--brand-on-dark,#FF8F63)]" />
                  <h3 className="t-small font-semibold text-black dark:text-white">
                    {isAr ? 'دليل الموردين التجاريين' : 'Fournisseurs & Grossistes Partenaires'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSupplierModalOpen(true)}
                  className="t-small font-semibold text-[var(--brand-text,#BF431F)] dark:text-[var(--brand-on-dark,#FF8F63)] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  + {isAr ? 'إضافة مورد جديد' : 'Nouveau Fournisseur'}
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {b2bSuppliers.map((sup) => (
                  <div
                    key={sup.id}
                    data-sq="card"
                    data-sq-border="none"
                    className="p-4 bg-[#F5F1EC] dark:bg-[#191716] space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold t-small text-black dark:text-white truncate">{sup.supplierName}</span>
                      <span className="t-cap tabular-nums px-2 py-1 rounded-[var(--r-check,6px)] bg-[#EFE9E2] dark:bg-[#2B2825] text-black/70 dark:text-white/75">
                        {sup.city || 'Alger'}
                      </span>
                    </div>
                    <div className="t-cap text-black/55 dark:text-white/55">
                      {sup.contactName ? `${sup.contactName} · ` : ''}
                      {sup.phone || 'Sans contact'}
                    </div>
                    <div className="flex items-center justify-between t-cap text-black/55 dark:text-white/55 tabular-nums pt-1 border-t border-[var(--atr-divider)]">
                      <span>{sup.sector || 'Grossiste'}</span>
                      <span>{sup.paymentTermsDays || 30}j paiement</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </ScreenPod>
        </>
      )}
      </TabTransitionPanel>

      <KineticFilterModal
        isOpen={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        triggerRef={filterButtonRef}
        language={language}
        displayCount={activeSubTab === 'inventory' ? sortedInventory.length : filteredPurchases.length}
        entityPluralLabel={activeSubTab === 'inventory' ? 'articles' : 'commandes'}
        hasActiveFilters={hasActiveAdvancedFilters || stockStatusFilter !== 'all'}
        onResetFilters={handleResetFilters}
        sections={filterSections}
      />

      <KineticSlideOverInspector<Product>
        isOpen={inspectingProduct !== null}
        item={inspectingProduct}
        allItems={sortedInventory}
        keyExtractor={(p) => p.id}
        openerElement={drawerOpenerEl}
        language={language}
        title={inspectingProduct?.name || ''}
        subtitle={inspectingProduct ? `${inspectingProduct.sku}${inspectingProduct.barcode ? ` · ${inspectingProduct.barcode}` : ''}` : undefined}
        avatarText={inspectingProduct ? getInitials2(inspectingProduct.name) : 'PR'}
        avatarColor="#d4522f"
        branchName={inspectingProduct ? resolveRecordBranch(inspectingProduct, branchesById, currentBranch, language).name : undefined}
        headerPills={
          inspectingProduct?.category ? (
            <span className="pill inline-flex items-center gap-1 px-2.5 py-[3px] rounded-[var(--r-check,6px)] t-small font-medium bg-[#F3EDE7] dark:bg-[#2B2825] text-black dark:text-white">
              {inspectingProduct.category}
            </span>
          ) : undefined
        }
        statusLabel={
          inspectingProduct
            ? inspectingProduct.stockQuantity <= 0
              ? isAr ? 'نفذت الكمية' : 'Rupture'
              : inspectingProduct.stockQuantity <= (inspectingProduct.reorderLevel || 5)
              ? isAr ? 'مخزون منخفض' : 'Stock Bas'
              : isAr ? 'متوفر' : 'Disponible'
            : undefined
        }
        statusClassName={
          inspectingProduct && inspectingProduct.stockQuantity <= 0
            ? MEMBER_PILL_DANGER
            : inspectingProduct && inspectingProduct.stockQuantity <= (inspectingProduct.reorderLevel || 5)
            ? MEMBER_PILL_WARN
            : MEMBER_PILL_OK
        }
        tabs={[
          { id: 'overview', label: isAr ? 'البطاقة' : isEn ? 'Overview' : 'Fiche' },
          { id: 'stock', label: isAr ? 'المخزون والهامش' : isEn ? 'Stock & Margin' : 'Stock & Marge' },
          { id: 'actions', label: isAr ? 'إجراءات' : isEn ? 'Actions' : 'Actions' },
        ]}
        activeTab={inspectorTab}
        onTabChange={setInspectorTab}
        onClose={() => setInspectingProduct(null)}
        onSelectItem={(p) => {
          setInspectorTab('overview');
          setInspectingProduct(p);
        }}
        holdToDelete
        deleteLabel={isAr ? 'حذف' : 'Supprimer'}
        onDelete={(p) => {
          deleteProduct(p.id);
          setInspectingProduct(null);
        }}
        renderBody={(prod, tab, epoch) => {
          const costAmt = prod.costPrice || prod.cost?.amount || Math.round(prod.price.amount * 0.6);
          const unitMargin = prod.price.amount - costAmt;
          const marginPct = prod.price.amount > 0 ? Math.round((unitMargin / prod.price.amount) * 100) : 0;
          const reorder = prod.reorderLevel || 5;
          const targetCap = Math.max(reorder * 3, prod.stockQuantity, 10);
          const stockPct = Math.min(100, Math.round((prod.stockQuantity / targetCap) * 100));
          const stockTone = prod.stockQuantity <= 0 ? 'danger' : prod.stockQuantity <= reorder ? 'warn' : 'ok';

          if (tab === 'stock') {
            return (
              <div className="space-y-4">
                <InspectorSection index={0} title={isAr ? 'تقييم المخزون والربحية' : 'Valorisation & Marge'}>
                  <InspectorBigStat
                    value={formatMoney(prod.price.amount * prod.stockQuantity)}
                    tone={stockTone === 'danger' ? 'danger' : 'accent'}
                    caption={`${prod.stockQuantity} ${prod.unit || 'pcs'} × ${formatMoney(prod.price.amount)}`}
                  />
                </InspectorSection>
                <InspectorSection index={1} title={isAr ? 'مستوى التموين' : 'Niveau de couverture'}>
                  <InspectorCard>
                    <InspectorKeyValue
                      label={isAr ? 'الرصيد الفعلي' : 'Stock actuel'}
                      value={`${prod.stockQuantity} ${prod.unit || 'pcs'}`}
                      tone={stockTone}
                    />
                    <InspectorProgressBar
                      percent={stockPct}
                      tone={stockTone}
                      animateKey={`${prod.id}-${epoch}-stock`}
                    />
                    <InspectorKeyValue
                      label={isAr ? 'حد التنبيه' : 'Seuil réassort'}
                      value={`${reorder} ${prod.unit || 'pcs'}`}
                    />
                    {!isStaff && (
                      <InspectorKeyValue
                        label={isAr ? 'الهامش الصافي للوحدة' : 'Marge unitaire'}
                        value={`+${formatMoney(unitMargin)} (${marginPct}%)`}
                        tone="ok"
                        isLast
                      />
                    )}
                  </InspectorCard>
                </InspectorSection>
              </div>
            );
          }

          if (tab === 'actions') {
            return (
              <div className="space-y-4">
                <InspectorSection index={0} title={isAr ? 'العمليات السريعة' : 'Opérations Rapides'}>
                  <InspectorQuickActions
                    actions={[
                      {
                        id: 'adjust',
                        label: isAr ? 'تعديل الرصيد' : 'Ajuster stock',
                        icon: <ArrowDownUp size={16} />,
                        primary: true,
                        onClick: () => {
                          setSelectedProductForAdjust(prod);
                          setAdjustQuantity('');
                          setAdjustMode('add');
                          setInspectingProduct(null);
                          setIsAdjustStockModalOpen(true);
                        },
                      },
                      {
                        id: 'edit',
                        label: isAr ? 'تعديل' : 'Modifier',
                        icon: <Edit2 size={16} />,
                        onClick: () => {
                          setInspectingProduct(null);
                          handleOpenEditProduct(prod);
                        },
                      },
                      {
                        id: 'po',
                        label: isAr ? 'طلب تموين' : 'Commander PO',
                        icon: <Truck size={16} />,
                        onClick: () => {
                          setInspectingProduct(null);
                          handlePreFillLowStockPo();
                        },
                      },
                    ]}
                  />
                </InspectorSection>
                <InspectorSection index={1}>
                  <InspectorWideButton
                    label={isAr ? 'تعديل رصيد المخزون' : 'Ajuster le Stock Manuellement'}
                    icon={<ArrowDownUp size={15} />}
                    onClick={() => {
                      setSelectedProductForAdjust(prod);
                      setAdjustQuantity('');
                      setAdjustMode('add');
                      setInspectingProduct(null);
                      setIsAdjustStockModalOpen(true);
                    }}
                  />
                </InspectorSection>
              </div>
            );
          }

          return (
            <div className="space-y-4">
              <InspectorSection index={0}>
                <InspectorQuickActions
                  actions={[
                    {
                      id: 'adjust',
                      label: isAr ? 'تعديل الرصيد' : 'Ajuster stock',
                      icon: <ArrowDownUp size={16} />,
                      primary: true,
                      onClick: () => {
                        setSelectedProductForAdjust(prod);
                        setAdjustQuantity('');
                        setAdjustMode('add');
                        setInspectingProduct(null);
                        setIsAdjustStockModalOpen(true);
                      },
                    },
                    {
                      id: 'barcode',
                      label: isAr ? 'طباعة باركود' : isEn ? 'Barcode' : 'Étiquette',
                      icon: <Barcode size={16} />,
                      onClick: () => {
                        setBarcodePrintTarget({
                          code: prod.barcode || prod.sku || prod.id,
                          productName: prod.name,
                          sku: prod.sku,
                          expiryDate: prod.expiryDate,
                          priceDzd: prod.price.amount,
                        });
                      },
                    },
                    {
                      id: 'edit',
                      label: isAr ? 'تعديل' : 'Modifier',
                      icon: <Edit2 size={16} />,
                      onClick: () => {
                        setInspectingProduct(null);
                        handleOpenEditProduct(prod);
                      },
                    },
                  ]}
                />
              </InspectorSection>
              <InspectorSection index={1} title={isAr ? 'التفاصيل والتسعير' : 'Tarification & Références'}>
                <InspectorCard>
                  <InspectorKeyValue
                    label={isAr ? 'سعر البيع TTC' : 'Prix de vente TTC'}
                    value={formatMoney(prod.price.amount)}
                    tone="accent"
                  />
                  {!isStaff && (
                    <InspectorKeyValue
                      label={isAr ? 'تكلفة الشراء' : 'Coût d’achat HT'}
                      value={formatMoney(costAmt)}
                    />
                  )}
                  <InspectorKeyValue label="SKU" value={prod.sku} copyText={prod.sku} />
                  {prod.barcode && (
                    <InspectorKeyValue label="EAN-13" value={prod.barcode} copyText={prod.barcode} />
                  )}
                  {prod.pluCode && (
                    <InspectorKeyValue label="Scale PLU" value={prod.pluCode} />
                  )}
                  {prod.expiryDate && (
                    <InspectorKeyValue label={isAr ? 'الصلاحية' : 'Expiration'} value={prod.expiryDate} />
                  )}
                  <InspectorKeyValue
                    label={isAr ? 'المخزون المتوفر' : 'Stock actuel'}
                    value={`${prod.stockQuantity} ${prod.unit || 'pcs'}`}
                    tone={stockTone}
                    isLast
                  />
                </InspectorCard>
              </InspectorSection>
            </div>
          );
        }}
      />

      <KineticSlideOverInspector<PurchaseDocument>
        isOpen={inspectingPurchase !== null}
        item={inspectingPurchase}
        allItems={filteredPurchases}
        keyExtractor={(d) => d.id}
        openerElement={drawerOpenerEl}
        language={language}
        title={inspectingPurchase?.docNumber || ''}
        subtitle={inspectingPurchase ? `${inspectingPurchase.supplierName} · ${inspectingPurchase.orderDate}` : undefined}
        avatarText={inspectingPurchase?.type === 'br' ? 'BR' : 'PO'}
        avatarColor="#d4522f"
        branchName={inspectingPurchase ? resolveRecordBranch(inspectingPurchase, branchesById, currentBranch, language).name : undefined}
        statusLabel={inspectingPurchase ? localizeStatus(inspectingPurchase.status, language) : undefined}
        statusClassName={
          inspectingPurchase && (inspectingPurchase.status === 'Received' || inspectingPurchase.type === 'br')
            ? MEMBER_PILL_OK
            : MEMBER_PILL_INFO
        }
        tabs={[
          { id: 'overview', label: isAr ? 'الملخص' : isEn ? 'Overview' : 'Synthèse' },
          { id: 'items', label: isAr ? 'السلع' : isEn ? 'Items' : 'Lignes' },
          { id: 'actions', label: isAr ? 'إجراءات' : isEn ? 'Actions' : 'Actions' },
        ]}
        activeTab={inspectorTab}
        onTabChange={setInspectorTab}
        onClose={() => setInspectingPurchase(null)}
        onSelectItem={(d) => {
          setInspectorTab('overview');
          setInspectingPurchase(d);
        }}
        renderBody={(doc, tab) => {
          if (tab === 'items') {
            return (
              <div className="space-y-4">
                <InspectorSection index={0} title={`${doc.items.length} ${isAr ? 'أصناف' : 'articles commandés'}`}>
                  <InspectorCard>
                    {doc.items.map((it, idx) => (
                      <InspectorListItem
                        key={it.id || idx}
                        title={it.description}
                        subtitle={`${it.orderedQty} ${it.unit || 'pcs'} × ${formatMoney(it.unitCostHt)}`}
                        metaRight={formatMoney(it.totalHt)}
                        isLast={idx === doc.items.length - 1}
                      />
                    ))}
                  </InspectorCard>
                </InspectorSection>
              </div>
            );
          }

          if (tab === 'actions') {
            return (
              <div className="space-y-4">
                <InspectorSection index={0}>
                  <InspectorQuickActions
                    actions={[
                      {
                        id: 'print',
                        label: isAr ? 'طباعة' : 'Imprimer',
                        icon: <Printer size={16} />,
                        onClick: () => window.print(),
                      },
                      ...(doc.type === 'po' && doc.status === 'Ordered'
                        ? [
                            {
                              id: 'receive',
                              label: isAr ? 'استلام' : 'Réceptionner',
                              icon: <CheckCircle2 size={16} />,
                              primary: true,
                              onClick: () => {
                                handleReceiveRetailPo(doc.id);
                                setInspectingPurchase(null);
                              },
                            },
                          ]
                        : []),
                    ]}
                  />
                </InspectorSection>
                {doc.type === 'po' && doc.status === 'Ordered' && (
                  <InspectorSection index={1}>
                    <InspectorWideButton
                      label={isAr ? 'تأكيد الاستلام في المخزون' : 'Valider la Réception en Stock'}
                      icon={<CheckCircle2 size={15} />}
                      onClick={() => {
                        handleReceiveRetailPo(doc.id);
                        setInspectingPurchase(null);
                      }}
                    />
                  </InspectorSection>
                )}
              </div>
            );
          }

          return (
            <div className="space-y-4">
              <InspectorSection index={0}>
                <InspectorBigStat
                  value={formatMoney(doc.totalTtc)}
                  tone="accent"
                  caption={`${doc.supplierName} · ${doc.items.length} article(s)`}
                />
              </InspectorSection>
              <InspectorSection index={1} title={isAr ? 'تفاصيل الطلبية' : 'Informations Document'}>
                <InspectorCard>
                  <InspectorKeyValue label={isAr ? 'المورد' : 'Fournisseur'} value={doc.supplierName} mono={false} />
                  <InspectorKeyValue label={isAr ? 'المبلغ HT' : 'Total HT'} value={formatMoney(doc.totalHt)} />
                  <InspectorKeyValue label="TVA 19%" value={formatMoney(doc.totalTva)} />
                  <InspectorKeyValue label={isAr ? 'التاريخ' : 'Date'} value={doc.orderDate} />
                  <InspectorKeyValue
                    label={isAr ? 'الحالة' : 'Statut'}
                    value={localizeStatus(doc.status, language)}
                    tone={doc.status === 'Received' || doc.type === 'br' ? 'ok' : 'warn'}
                    isLast
                  />
                </InspectorCard>
              </InspectorSection>
              {doc.type === 'po' && doc.status === 'Ordered' && (
                <InspectorSection index={2}>
                  <InspectorWideButton
                    label={isAr ? 'تأكيد الاستلام' : 'Valider la Réception en Stock'}
                    icon={<CheckCircle2 size={15} />}
                    onClick={() => {
                      handleReceiveRetailPo(doc.id);
                      setInspectingPurchase(null);
                    }}
                  />
                </InspectorSection>
              )}
            </div>
          );
        }}
      />

      <Modal
        isOpen={isProductFormModalOpen}
        onClose={() => setIsProductFormModalOpen(false)}
        title={
          editingProductId
            ? isAr ? 'تعديل بيانات المنتج' : isEn ? 'Edit Product' : 'Modifier le Produit'
            : isAr ? 'إضافة منتج جديد للكتالوج' : isEn ? 'Add New Product' : 'Ajouter un Nouveau Produit'
        }
      >
        <form onSubmit={handleSaveProduct} className="space-y-4" dir={isRtl ? 'rtl' : 'ltr'}>
          <LabelInput
            field="ProdName"
            label={isAr ? 'اسم المنتج أو الصنف' : isEn ? 'Product name' : 'Nom de l’article / désignation'}
            required
            value={formName}
            onChange={setFormName}
            placeholder={isAr ? 'مثال: قهوة أرابيكا 1 كغ' : isEn ? 'e.g. Roasted Arabica Coffee 1kg' : 'Ex: Café Torréfié Arabica 1kg'}
            width="100%"
            height={40}
            corner={12}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <LabelSelect
              field="ProdCategory"
              label={isAr ? 'التصنيف' : isEn ? 'Category' : 'Catégorie'}
              value={formCategory}
              onChange={setFormCategory}
              options={[
                { value: 'Beverage', label: isAr ? 'مشروبات وقهوة' : isEn ? 'Beverages & Coffee' : 'Boissons & Cafés' },
                { value: 'Grocery', label: isAr ? 'بقالة وزيوت' : isEn ? 'Grocery & Oils' : 'Épicerie Fine & Huiles' },
                { value: 'Bakery', label: isAr ? 'مخبوزات وحلويات' : isEn ? 'Bakery & Pastry' : 'Boulangerie & Pâtisserie' },
                { value: 'Supplement', label: isAr ? 'مكملات غذائية' : isEn ? 'Supplements' : 'Compléments & Diététique' },
                { value: 'Equipment', label: isAr ? 'معدات وإكسسوارات' : isEn ? 'Equipment & Accessories' : 'Équipements & Accessoires' },
                { value: 'General', label: isAr ? 'منتجات عامة' : isEn ? 'General Items' : 'Articles Généraux' },
              ]}
              height={40}
              corner={12}
            />
            <LabelSelect
              field="ProdUnit"
              label={isAr ? 'وحدة القياس' : isEn ? 'Sales Unit' : 'Unité de vente'}
              value={formUnit}
              onChange={setFormUnit}
              options={[
                { value: 'pcs', label: isAr ? 'قطعة (pcs)' : isEn ? 'Piece (pcs)' : 'Pièce (pcs)' },
                { value: 'pack', label: isAr ? 'حزمة / علبة' : isEn ? 'Pack / Lot' : 'Paquet / Lot' },
                { value: 'box', label: isAr ? 'صندوق' : isEn ? 'Box' : 'Boîte' },
                { value: 'kg', label: isAr ? 'كيلوغرام (kg)' : isEn ? 'Kilogram (kg)' : 'Kilogramme (kg)' },
                { value: 'l', label: isAr ? 'لتر (l)' : isEn ? 'Liter (l)' : 'Litre (l)' },
              ]}
              height={40}
              corner={12}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <LabelInput field="ProdSku" label="SKU" required value={formSku} onChange={setFormSku} placeholder="POS-COF-01" width="100%" height={40} corner={12} />
            <LabelInput field="ProdBarcode" label={isAr ? 'الباركود EAN' : isEn ? 'EAN-13 Barcode' : 'Code-Barres EAN-13'} value={formBarcode} onChange={setFormBarcode} placeholder="6131100200101" width="100%" height={40} corner={12} />
          </div>
          <div className={`grid ${isStaff ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'} gap-3`}>
            <LabelInput
              field="ProdRetail"
              label={isAr ? 'سعر البيع للعموم (د.ج)' : isEn ? 'Retail Price TTC (DA)' : 'Prix de Vente TTC (DA)'}
              type="number"
              placeholder="1500"
              required
              value={formPrice}
              onChange={setFormPrice}
              width="100%"
              height={40}
              corner={12}
            />
            {!isStaff && (
              <LabelInput
                field="ProdCost"
                label={isAr ? 'سعر التكلفة / الشراء (د.ج)' : isEn ? 'Cost Price HT (DA)' : 'Coût d’Achat HT (DA)'}
                type="number"
                placeholder="900"
                required
                value={formCost}
                onChange={setFormCost}
                width="100%"
                height={40}
                corner={12}
              />
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <LabelInput
              field="ProdStock"
              label={isAr ? 'الكمية المتوفرة حالياً' : isEn ? 'Initial Stock' : 'Stock Initial Réel'}
              type="number"
              placeholder="25"
              required
              value={formStock}
              onChange={setFormStock}
              width="100%"
              height={40}
              corner={12}
            />
            <LabelInput
              field="ProdReorder"
              label={isAr ? 'حد التنبيه بالنقص' : isEn ? 'Reorder Threshold' : 'Seuil d’Alerte Réassort'}
              type="number"
              placeholder="5"
              required
              value={formReorder}
              onChange={setFormReorder}
              width="100%"
              height={40}
              corner={12}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <LabelInput
              field="ProdPlu"
              label={isAr ? 'رمز الميزان (PLU)' : isEn ? 'Scale PLU Code' : 'Code PLU Balance'}
              value={formPluCode}
              onChange={setFormPluCode}
              placeholder="104"
              width="100%"
              height={40}
              corner={12}
            />
            <LabelInput
              field="ProdExpiry"
              label={isAr ? 'تاريخ الصلاحية' : isEn ? 'Expiry Date' : 'Date péremption'}
              type="date"
              value={formExpiryDate}
              onChange={setFormExpiryDate}
              width="100%"
              height={40}
              corner={12}
            />
            <label className="flex items-center gap-2 pt-5 t-small font-semibold text-black dark:text-white cursor-pointer">
              <input
                type="checkbox"
                checked={formIsWeighted}
                onChange={(e) => setFormIsWeighted(e.target.checked)}
                className="w-4 h-4 accent-[#BF431F]"
              />
              <span>{isAr ? 'يباع بالوزن (كغ)' : isEn ? 'Sold by Weight' : 'Vente au poids (kg)'}</span>
            </label>
          </div>

          {/* Variants Editor */}
          <div className="p-3 rounded-xl bg-[#F5F1EC] dark:bg-[#191716] space-y-2">
            <div className="flex items-center justify-between">
              <span className="t-cap font-semibold text-black/75 dark:text-white/80">
                {isAr ? 'المتغيرات (أحجام / نكهات)' : isEn ? 'Variants (Sizes / Colors)' : 'Variantes (Tailles / Formats)'}
              </span>
              <button
                type="button"
                onClick={() =>
                  setFormVariants((prev) => [
                    ...prev,
                    {
                      id: `var_${Date.now()}_${prev.length}`,
                      sku: `${(formSku || 'SKU').trim()}-V${prev.length + 1}`,
                      label: `Size ${prev.length + 1}`,
                      priceDzd: parseFloat(formPrice) || 0,
                      stockQuantity: 10,
                      isActive: true,
                    },
                  ])
                }
                className="t-cap font-semibold text-[var(--brand-text,#BF431F)] cursor-pointer hover:underline"
              >
                + {isAr ? 'إضافة متغير' : isEn ? 'Add Variant' : 'Ajouter variante'}
              </button>
            </div>
            {formVariants.map((v, idx) => (
              <div key={v.id} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  value={v.label}
                  onChange={(e) =>
                    setFormVariants((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                    )
                  }
                  placeholder="Label"
                  className="col-span-5 h-8 px-2 rounded bg-white dark:bg-[#2B2825] t-cap"
                />
                <input
                  type="number"
                  value={v.priceDzd}
                  onChange={(e) =>
                    setFormVariants((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, priceDzd: parseFloat(e.target.value) || 0 } : item))
                    )
                  }
                  placeholder="DA"
                  className="col-span-3 h-8 px-2 rounded bg-white dark:bg-[#2B2825] t-cap tabular-nums"
                />
                <input
                  type="number"
                  value={v.stockQuantity}
                  onChange={(e) =>
                    setFormVariants((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, stockQuantity: parseInt(e.target.value, 10) || 0 } : item))
                    )
                  }
                  placeholder="Qty"
                  className="col-span-3 h-8 px-2 rounded bg-white dark:bg-[#2B2825] t-cap tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setFormVariants((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 text-rose-500 t-cap cursor-pointer"
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          {/* Recipe BOM Editor */}
          <div className="p-3 rounded-xl bg-[#F5F1EC] dark:bg-[#191716] space-y-2">
            <div className="flex items-center justify-between">
              <span className="t-cap font-semibold text-black/75 dark:text-white/80">
                {isAr ? 'مكونات الوصفة (BOM)' : isEn ? 'Recipe / BOM Ingredients' : 'Recette / Fiche Technique (BOM)'}
              </span>
              {products.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const firstIng = products.find((pr) => pr.id !== editingProductId) || products[0];
                    if (!firstIng) return;
                    setFormRecipeBom((prev) => [
                      ...prev,
                      {
                        ingredientProductId: firstIng.id,
                        ingredientName: firstIng.name,
                        quantityPerUnit: 1,
                        unit: firstIng.unit || 'pcs',
                      },
                    ]);
                  }}
                  className="t-cap font-semibold text-[var(--brand-text,#BF431F)] cursor-pointer hover:underline"
                >
                  + {isAr ? 'إضافة مكون' : isEn ? 'Add Ingredient' : 'Ajouter ingrédient'}
                </button>
              )}
            </div>
            {formRecipeBom.map((r, idx) => (
              <div key={`${r.ingredientProductId}-${idx}`} className="grid grid-cols-12 gap-2 items-center">
                <select
                  value={r.ingredientProductId}
                  onChange={(e) => {
                    const ing = products.find((p) => p.id === e.target.value);
                    if (!ing) return;
                    setFormRecipeBom((prev) =>
                      prev.map((item, i) =>
                        i === idx
                          ? {
                              ...item,
                              ingredientProductId: ing.id,
                              ingredientName: ing.name,
                              unit: ing.unit || 'pcs',
                            }
                          : item
                      )
                    );
                  }}
                  className="col-span-7 h-8 px-2 rounded bg-white dark:bg-[#2B2825] t-cap"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.unit || 'pcs'})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.05"
                  min="0.01"
                  value={r.quantityPerUnit}
                  onChange={(e) =>
                    setFormRecipeBom((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, quantityPerUnit: parseFloat(e.target.value) || 0.1 } : item
                      )
                    )
                  }
                  className="col-span-4 h-8 px-2 rounded bg-white dark:bg-[#2B2825] t-cap tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setFormRecipeBom((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 text-rose-500 t-cap cursor-pointer"
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--atr-divider)]">
            <Button type="button" tone="soft" size={40} onClick={() => setIsProductFormModalOpen(false)}>
              {t('action_cancel')}
            </Button>
            <Button type="submit" tone="accent" size={40}>
              {editingProductId ? (isAr ? 'حفظ التعديلات' : isEn ? 'Save Changes' : 'Enregistrer') : isAr ? 'إضافة الصنف' : isEn ? 'Create Product' : 'Créer l’Article'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isAdjustStockModalOpen && Boolean(selectedProductForAdjust)}
        onClose={() => setIsAdjustStockModalOpen(false)}
        title={isAr ? 'تعديل رصيد المخزون' : isEn ? 'Manual Stock Adjustment' : 'Ajustement Manuel de Stock'}
      >
          <form onSubmit={handleConfirmStockAdjust} className="space-y-4" dir={isRtl ? 'rtl' : 'ltr'}>
            {retainedProductForAdjust && (
              <div className="t-small text-black/65 dark:text-white/65">
                {retainedProductForAdjust.name} · {retainedProductForAdjust.stockQuantity} {retainedProductForAdjust.unit || 'pcs'}
              </div>
            )}
            <LiveSegmentedControl
              value={adjustMode}
              onChange={(v) => setAdjustMode(v as 'add' | 'remove' | 'set')}
              options={[
                { value: 'add', label: `+ ${isAr ? 'إضافة تموين' : isEn ? 'Add' : 'Ajouter'}` },
                { value: 'remove', label: `- ${isAr ? 'خصم / تلف' : isEn ? 'Remove' : 'Retirer (Casse)'}` },
                { value: 'set', label: `= ${isAr ? 'تحديد دقيق' : isEn ? 'Set Stock' : 'Fixer Solde'}` },
              ]}
              fullWidth
            />
            <LabelInput
              field="AdjustQty"
              label={
                adjustMode === 'set'
                  ? (isAr ? 'الرصيد الفعلي الجديد' : isEn ? 'New Stock Count' : 'Nouveau Solde Réel')
                  : (isAr ? 'الكمية المعدلة' : isEn ? 'Quantity' : 'Quantité à modifier')
              }
              type="number"
              placeholder="10"
              required
              value={adjustQuantity}
              onChange={setAdjustQuantity}
              width="100%"
              height={40}
              corner={12}
            />
            <LabelInput
              field="AdjustReason"
              label={isAr ? 'سبب التعديل' : isEn ? 'Reason' : 'Motif de l’opération'}
              value={adjustReason}
              onChange={setAdjustReason}
              placeholder={isAr ? 'مثال: استلام شحنة، تلف...' : isEn ? 'e.g. Delivery, breakage...' : 'Ex: Réception livraison, Casse accidentelle...'}
              width="100%"
              height={40}
              corner={12}
            />
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--atr-divider)]">
              <Button type="button" tone="soft" size={40} onClick={() => setIsAdjustStockModalOpen(false)}>
                {t('action_cancel')}
              </Button>
              <Button type="submit" tone="accent" size={40}>
                {isAr ? 'تأكيد التعديل' : isEn ? 'Apply Adjustment' : 'Valider l’Ajustement'}
              </Button>
            </div>
          </form>
      </Modal>

      <Modal
        isOpen={isBatchRestockModalOpen}
        onClose={() => setIsBatchRestockModalOpen(false)}
        title={isAr ? 'تموين جماعي للأصناف المحددة' : isEn ? 'Batch Restock' : 'Réassort Groupé d’Articles'}
      >
        <form onSubmit={handleConfirmBatchRestock} className="space-y-4" dir={isRtl ? 'rtl' : 'ltr'}>
          <LabelInput
            field="BatchQty"
            label={isAr ? 'الكمية الإضافية لكل صنف (+)' : isEn ? 'Quantity to add per item (+)' : 'Quantité à rajouter par article (+)'}
            type="number"
            placeholder="10"
            required
            value={batchRestockQty}
            onChange={setBatchRestockQty}
            width="100%"
            height={40}
            corner={12}
          />
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--atr-divider)]">
            <Button type="button" tone="soft" size={40} onClick={() => setIsBatchRestockModalOpen(false)}>
              {t('action_cancel')}
            </Button>
            <Button type="submit" tone="accent" size={40}>
              {isAr ? 'تطبيق التموين' : isEn ? 'Confirm Restock' : 'Confirmer le Réassort'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isRetailPoModalOpen}
        onClose={() => setIsRetailPoModalOpen(false)}
        title={isAr ? 'إنشاء طلبية تموين من المورد' : isEn ? 'New Purchase Order' : 'Nouvelle Commande de Réapprovisionnement'}
      >
        <form onSubmit={handleCreateRetailPo} className="space-y-4" dir={isRtl ? 'rtl' : 'ltr'}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <LabelSelect
              field="PoSupplier"
              label={isAr ? 'المورد التجاري' : isEn ? 'Supplier / Wholesaler' : 'Fournisseur / Grossiste'}
              value={poSupplierId}
              onChange={setPoSupplierId}
              options={b2bSuppliers.map((s) => ({
                value: s.id,
                label: `${s.supplierName} (${s.city || 'Alger'})`,
              }))}
              height={40}
              corner={12}
            />
            <LabelInput
              field="PoExpectedDate"
              label={isAr ? 'تاريخ التسليم المتوقع' : isEn ? 'Expected Delivery Date' : 'Date de livraison prévue'}
              type="date"
              value={poExpectedDate}
              onChange={setPoExpectedDate}
              width="100%"
              height={40}
              corner={12}
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="t-small font-semibold text-black dark:text-white">
                {isAr ? 'السلع المطلوبة' : isEn ? 'Order Line Items' : 'Articles & Quantités à commander'}
              </span>
              <button
                type="button"
                onClick={() =>
                  setPoItems((prev) => [
                    ...prev,
                    {
                      productId: products[0]?.id || '',
                      description: products[0]?.name || '',
                      orderedQty: 10,
                      unitCostHt:
                        products[0]?.costPrice ||
                        products[0]?.cost?.amount ||
                        Math.round((products[0]?.price.amount || 1000) * 0.6),
                      unit: products[0]?.unit || 'pcs',
                    },
                  ])
                }
                className="t-small font-semibold text-[var(--brand-text,#BF431F)] dark:text-[var(--brand-on-dark,#FF8F63)] hover:underline flex items-center gap-1 cursor-pointer"
              >
                + {isAr ? 'إضافة صنف' : isEn ? 'Add line' : 'Ajouter une ligne'}
              </button>
            </div>
            <div className="space-y-2">
              {poItems.map((item, idx) => (
                <div
                  key={idx}
                  data-sq="ctl"
                  data-sq-border="none"
                  className="p-3 bg-[#F5F1EC] dark:bg-[#22201E] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                >
                  <div className="sm:col-span-6">
                    <LabelSelect
                      field={`PoItemProd-${idx}`}
                      label={isAr ? 'المنتج' : isEn ? 'Product' : 'Produit'}
                      value={item.productId}
                      onChange={(prodId) => {
                        const sel = products.find((p) => p.id === prodId);
                        if (!sel) return;
                        setPoItems((prev) => {
                          const next = [...prev];
                          next[idx] = {
                            ...next[idx],
                            productId: sel.id,
                            description: sel.name,
                            unitCostHt: sel.costPrice || sel.cost?.amount || Math.round(sel.price.amount * 0.6),
                            unit: sel.unit || 'pcs',
                          };
                          return next;
                        });
                      }}
                      options={products.map((p) => ({
                        value: p.id,
                        label: `${p.name} (${p.sku})`,
                      }))}
                      height={40}
                      corner={12}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <LabelInput
                      field={`PoItemQty-${idx}`}
                      type="number"
                      min="1"
                      label={isAr ? 'الكمية' : isEn ? 'Qty' : 'Qté'}
                      value={item.orderedQty}
                      onChange={(val) => {
                        const parsed = parseInt(val) || 1;
                        setPoItems((prev) => {
                          const next = [...prev];
                          next[idx] = { ...next[idx], orderedQty: parsed };
                          return next;
                        });
                      }}
                      width="100%"
                      height={40}
                      corner={12}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <LabelInput
                      field={`PoItemCost-${idx}`}
                      type="number"
                      label={isAr ? 'سعر الشراء' : isEn ? 'Unit Cost' : 'Prix Achat'}
                      value={item.unitCostHt}
                      onChange={(val) => {
                        const parsed = parseFloat(val) || 0;
                        setPoItems((prev) => {
                          const next = [...prev];
                          next[idx] = { ...next[idx], unitCostHt: parsed };
                          return next;
                        });
                      }}
                      width="100%"
                      height={40}
                      corner={12}
                    />
                  </div>
                  <div className="sm:col-span-1 flex items-center justify-end">
                    {poItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setPoItems((prev) => prev.filter((_, i) => i !== idx))}
                        data-sq="ctl-sm"
                        data-sq-border="none"
                        className="p-2 text-black/55 dark:text-white/55 hover:text-rose-600 cursor-pointer transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <LabelInput
            field="PoNotes"
            label={isAr ? 'ملاحظات وتوجيهات الشحن' : isEn ? 'Delivery Notes' : 'Instructions de livraison & Note'}
            value={poNotes}
            onChange={setPoNotes}
            placeholder={isAr ? 'مثال: تسليم بالشاحنة...' : isEn ? 'e.g. Van delivery...' : 'Ex: Livraison par camionnette...'}
            width="100%"
            height={40}
            corner={12}
          />
          <div
            data-sq="ctl"
            data-sq-border="none"
            className="p-4 bg-[#F5F1EC] dark:bg-[#22201E] flex items-center justify-between t-cap"
          >
            <span className="font-semibold text-black/70 dark:text-white/75">
              {isAr ? 'المجموع المقدر (TTC شامل 19% رسم)' : isEn ? 'Estimated Total TTC (19% VAT)' : 'Total Estimé TTC (TVA 19% incluse) :'}
            </span>
            <span className="tabular-nums font-semibold t-label text-[var(--brand-text,#BF431F)] dark:text-[var(--brand-on-dark,#FF8F63)]">
              {formatMoney(poItems.reduce((sum, it) => sum + it.orderedQty * it.unitCostHt, 0) * 1.19)}
            </span>
          </div>
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--atr-divider)]">
            <Button type="button" tone="soft" size={40} onClick={() => setIsRetailPoModalOpen(false)}>
              {t('action_cancel')}
            </Button>
            <Button type="submit" tone="accent" size={40}>
              {isAr ? 'تأكيد وإرسال الطلبية' : isEn ? 'Issue Purchase Order' : 'Émettre le Bon de Commande'}
            </Button>
          </div>
        </form>
      </Modal>

      <B2bEntityModal
        isOpen={isSupplierModalOpen}
        onClose={() => setIsSupplierModalOpen(false)}
        entityType="supplier"
        onSaved={(sup) => {
          setPoSupplierId(sup.id);
          setIsSupplierModalOpen(false);
        }}
      />

      <WmsBarcodePrintModal
        isOpen={Boolean(barcodePrintTarget || (barcodePrintTargets && barcodePrintTargets.length > 0))}
        onClose={() => {
          setBarcodePrintTarget(null);
          setBarcodePrintTargets(null);
        }}
        target={barcodePrintTarget}
        targets={barcodePrintTargets || undefined}
      />
    </div>
  );
};
