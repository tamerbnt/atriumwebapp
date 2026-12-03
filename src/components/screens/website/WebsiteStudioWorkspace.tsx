import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  BarChart2,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Globe,
  Image as ImageIcon,
  Layers,
  Monitor,
  Palette,
  Power,
  RefreshCw,
  Rocket,
  ShieldAlert,
  ShoppingBag,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  selectCurrentBranchFromState,
  selectCurrentBusinessConfigFromState,
  selectCurrentBusinessFromState,
  selectCurrentEduCoursesFromState,
  selectCurrentPlansFromState,
  selectCurrentProductsFromState,
  selectCurrentRentableUnitsFromState,
  selectCurrentServicesFromState,
  showToast,
  useAtriumActions,
  useAtriumSelector,
  shallowEqualObjects,
} from '../../../services/store';
import { websiteService } from '../../../lib/supabase/services/websiteService';
import { storageService } from '../../../lib/supabase/services/storageService';
import { processImageForSiteUpload } from '../../../utils/imageProcessor';
import { getCategoryWebsiteTemplate } from '../../../utils/categoryContextRegistry';
import { normalizeBusinessCategory } from '../../../utils/staffRules';
import { centimesToDzd } from '../../../utils/money';
import { AtriumButton } from '../../ui/AtriumButton';
import { LabelInput } from '../../ui/LabelInput';
import { LabelSelect } from '../../ui/LabelSelect';
import { LiveSwitch } from '../../ui/live/LiveSwitch';
import type {
  BusinessCategory,
  BusinessSiteRecord,
  SiteSubmissionRecord,
  WebsiteSubmissionStatus,
} from '../../../types/index';

type WebsiteTabId = 'overview' | 'design' | 'catalog' | 'inbox' | 'analytics';

export const WebsiteStudioWorkspace: React.FC = () => {
  const {
    currentBusiness,
    mainBranch,
    businessConfig,
    products,
    plans,
    services,
    rentableUnits,
    eduCourses,
    currentUser,
    language,
  } = useAtriumSelector(
    (s) => ({
      currentBusiness: selectCurrentBusinessFromState(s),
      mainBranch: selectCurrentBranchFromState(s),
      businessConfig: selectCurrentBusinessConfigFromState(s),
      products: selectCurrentProductsFromState(s),
      plans: selectCurrentPlansFromState(s),
      services: selectCurrentServicesFromState(s),
      rentableUnits: selectCurrentRentableUnitsFromState(s),
      eduCourses: selectCurrentEduCoursesFromState(s),
      currentUser: s.currentUser,
      language: s.language,
    }),
    shallowEqualObjects
  );
  const {
    adjustStock,
    processSale,
    createAppointment,
    addLead,
    updateBusinessIdentity,
  } = useAtriumActions();

  const category = normalizeBusinessCategory(currentBusiness.category) as BusinessCategory;
  const isAr = language === 'ar';
  const isFr = language === 'fr';
  const L = (en: string, fr: string, ar: string) => (isAr ? ar : isFr ? fr : en);

  const [activeTab, setActiveTab] = useState<WebsiteTabId>('overview');
  const [site, setSite] = useState<BusinessSiteRecord | null>(null);
  const [submissions, setSubmissions] = useState<SiteSubmissionRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<WebsiteSubmissionStatus | 'all'>('all');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [newShowcaseTitle, setNewShowcaseTitle] = useState('');
  const [newShowcasePriceDzd, setNewShowcasePriceDzd] = useState('');
  const qrCanvasRef = useRef<HTMLCanvasElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const showcaseInputRef = useRef<HTMLInputElement>(null);

  const erpBundle = useMemo(
    () => ({
      products,
      plans,
      services,
      rentableUnits: rentableUnits.map((u) => ({
        id: u.id,
        businessId: u.businessId || currentBusiness.id,
        name: u.name,
        dailyRateDzd: u.dailyRate,
        isActive: u.status !== 'Maintenance',
      })),
      eduCourses: eduCourses.map((c) => ({
        id: c.id,
        businessId: c.businessId || currentBusiness.id,
        title: c.title,
        feeDzd: c.defaultPrice,
        isActive: true,
      })),
    }),
    [products, plans, services, rentableUnits, eduCourses, currentBusiness.id]
  );

  const loadWorkspace = useCallback(async () => {
    const loaded = websiteService.initializeOrLoadSiteFromBusiness({
      business: currentBusiness,
      branch: mainBranch,
      config: businessConfig,
      source: erpBundle,
    });
    setSite(loaded);
    const subs = await websiteService.fetchSubmissions(loaded.id);
    setSubmissions(subs);
  }, [currentBusiness, mainBranch, businessConfig, erpBundle]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const publicSiteUrl = useMemo(() => {
    if (!site || typeof window === 'undefined') return '';
    return `${window.location.origin}/s/${site.slug}`;
  }, [site]);

  const publicTrackUrl = useMemo(() => {
    if (!site || typeof window === 'undefined') return '';
    return `${window.location.origin}/s/${site.slug}/track`;
  }, [site]);

  useEffect(() => {
    if (!qrCanvasRef.current || !publicSiteUrl) return;
    QRCode.toCanvas(qrCanvasRef.current, publicSiteUrl, { width: 120, margin: 1 }).catch(
      () => {
        // ignore qr render warnings on headless environments
      }
    );
  }, [publicSiteUrl, activeTab]);

  if (!site) return null;

  const template = getCategoryWebsiteTemplate(category, site.tradeVariant);
  const hasUnpublishedChanges =
    !site.publishedAt ||
    new Date(site.draftUpdatedAt).getTime() > new Date(site.publishedAt).getTime();

  const inboxTotals = websiteService.computeInboxSalesTotals(submissions);
  const filteredSubmissions =
    statusFilter === 'all'
      ? submissions
      : submissions.filter((s) => s.status === statusFilter);

  const handlePublish = () => {
    const published = websiteService.publishSiteVersion({
      siteId: site.id,
      businessName: currentBusiness.displayName || currentBusiness.name,
      staffId: currentUser.id,
    });
    if (published) {
      setSite(published);
      showToast({
        type: 'success',
        title: L('Website Published', 'Site publié en ligne', 'تم نشر الموقع بنجاح'),
        message: `/s/${published.slug} · v${published.publishedVersionNumber || 1}`,
      });
    }
  };

  const handleToggleOnline = () => {
    const toggled = websiteService.toggleSiteOnlineStatus(site.id);
    if (toggled) {
      setSite(toggled);
      showToast({
        type: toggled.status === 'published' ? 'success' : 'warning',
        title:
          toggled.status === 'published'
            ? L('Website Online', 'Site activé', 'الموقع مفعل الآن')
            : L('Website Temporarily Disabled (503/noindex)', 'Site mis en pause (503/noindex)', 'تم إيقاف الموقع مؤقتاً'),
        message: `/s/${toggled.slug}`,
      });
    }
  };

  const handleDraftPatch = (patch: Parameters<typeof websiteService.saveDraftAutosave>[1]) => {
    const updated = websiteService.saveDraftAutosave(site.id, patch);
    if (updated) setSite(updated);
  };

  const handleLogoUpload = async (file: File) => {
    const processed = await processImageForSiteUpload(file, { maxWidth: 640, maxHeight: 640 });
    if (!processed.ok) {
      showToast({ type: 'error', title: L('Upload Error', 'Erreur image', 'خطأ في الصورة'), message: processed.error });
      return;
    }
    const uploaded = await storageService.uploadScopedFile({
      bucket: 'site-assets',
      file: processed.result.file,
      accountId: currentBusiness.accountId,
      businessId: currentBusiness.id,
      branchId: mainBranch?.id,
      prefix: 'logo',
    });
    const finalUrl = uploaded.publicUrl || uploaded.localPreviewUrl || processed.result.dataUrl;
    handleDraftPatch({ draftContent: { logoUrl: finalUrl } });
    updateBusinessIdentity({ logoUrl: finalUrl });
    showToast({
      type: 'success',
      title: L('Business Logo Updated', 'Logo mis à jour', 'تم تحديث الشعار'),
      message: `${processed.result.width}×${processed.result.height}`,
    });
  };

  const handleShowcaseUpload = async (file: File) => {
    const processed = await processImageForSiteUpload(file, { maxWidth: 1400, maxHeight: 1400 });
    if (!processed.ok) {
      showToast({ type: 'error', title: L('Image Error', 'Erreur image', 'خطأ في الصورة'), message: processed.error });
      return;
    }
    const uploaded = await storageService.uploadScopedFile({
      bucket: 'site-assets',
      file: processed.result.file,
      accountId: currentBusiness.accountId,
      businessId: currentBusiness.id,
      branchId: mainBranch?.id,
      prefix: 'showcase',
    });
    const photoUrl = uploaded.publicUrl || uploaded.localPreviewUrl || processed.result.dataUrl;
    const label = newShowcaseTitle.trim() || file.name.replace(/\.[^.]+$/, '');
    const priceCentimes = newShowcasePriceDzd.trim()
      ? Math.round(Number(newShowcasePriceDzd) * 100)
      : null;

    const updated = websiteService.addShowcaseItem(site.id, {
      businessId: currentBusiness.id,
      titleFr: label,
      titleAr: label,
      photoUrl,
      priceCentimes,
      isVisible: true,
    });
    if (updated) {
      setSite(updated);
      setNewShowcaseTitle('');
      setNewShowcasePriceDzd('');
      showToast({
        type: 'success',
        title: L('Photo Showcase Added', 'Photo ajoutée au site', 'تمت إضافة الصورة للموقع'),
        message: label,
      });
    }
  };

  const handleAcceptSubmission = async (sub: SiteSubmissionRecord) => {
    const updated = await websiteService.transitionSubmissionStatus({
      siteId: site.id,
      submissionId: sub.id,
      nextStatus: 'confirmed',
      deductStockCallback: (stockLines) => {
        for (const line of stockLines) {
          adjustStock(line.productId, -line.quantity, 'delta', `Website order ${sub.referenceCode}`, 'Sale');
        }
      },
    });
    if (updated) {
      setSubmissions((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      showToast({
        type: 'success',
        title: L('Submission Accepted', 'Demande acceptée', 'تم قبول الطلب'),
        message: updated.stockDeductedAt
          ? L('Confirmed & inventory updated.', 'Confirmée et stock mis à jour.', 'تم التأكيد وخصم المخزون.')
          : updated.referenceCode,
      });
    }
  };

  const handleConvertSubmissionToErp = async (sub: SiteSubmissionRecord) => {
    const conv = websiteService.buildErpConversionTarget({ category, submission: sub });
    let createdRef = conv.erpRecordId;

    if (category === 'pos_inventory' && sub.kind === 'order' && sub.items.length > 0) {
      const saleItems = sub.items
        .map((it) => {
          const prod = products.find((p) => p.id === it.sourceId);
          return prod ? { product: prod, quantity: Math.max(1, it.quantity) } : null;
        })
        .filter((x): x is { product: (typeof products)[number]; quantity: number } => Boolean(x));
      if (saleItems.length > 0) {
        processSale(saleItems, 'Cash', undefined, `source=website · ${sub.referenceCode}`, {
          orderChannel: 'delivery',
          deliveryFee: centimesToDzd(sub.deliveryFeeCentimes),
          customerName: sub.customerName,
          customerPhone: sub.customerPhone,
        });
      }
    } else if (
      (category === 'appointment_service' || category === 'medical_clinic') &&
      services[0]
    ) {
      createAppointment({
        clientId: `web_client_${sub.id}`,
        clientName: sub.customerName,
        clientPhone: sub.customerPhone,
        staffId: currentUser.id,
        staffName: currentUser.fullName,
        serviceId: services[0].id,
        serviceName: services[0].name,
        date: new Date().toISOString().slice(0, 10),
        startTime: '10:00',
        endTime: '10:45',
        durationMinutes: services[0].durationMinutes || 45,
        price: services[0].price || 0,
        status: 'Booked',
        notes: `source=website · ${sub.referenceCode}`,
        bookingChannel: 'online',
        source: 'website',
        siteSubmissionId: sub.id,
      });
    } else {
      const lead = addLead({
        fullName: sub.customerName,
        email: sub.customerEmail || '',
        phoneNumber: sub.customerPhone,
        source: 'website',
        siteSubmissionId: sub.id,
        status: 'Pending',
        notes: `${sub.kind} · Ref ${sub.referenceCode}`,
      });
      createdRef = lead.id;
    }

    const updated = await websiteService.transitionSubmissionStatus({
      siteId: site.id,
      submissionId: sub.id,
      nextStatus: 'converted',
      deductStockCallback: !sub.stockDeductedAt
        ? (stockLines) => {
            for (const line of stockLines) {
              adjustStock(line.productId, -line.quantity, 'delta', `Converted website order ${sub.referenceCode}`, 'Sale');
            }
          }
        : undefined,
      convertedLinkType: conv.linkType,
      convertedLinkId: createdRef,
    });
    if (updated) {
      setSubmissions((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      showToast({
        type: 'success',
        title: L('Converted to ERP Record', 'Converti en dossier ERP', 'تم التحويل إلى سجل النظام'),
        message: `source=website · ${updated.referenceCode}`,
      });
    }
  };

  const handleExportCsv = () => {
    const csv = websiteService.exportSubmissionsCsv(filteredSubmissions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${site.slug}_submissions.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast({
      type: 'success',
      title: L('CSV Exported', 'Export CSV prêt', 'تم تصدير CSV'),
      message: `${filteredSubmissions.length} ${L('rows exported safely.', 'lignes exportées.', 'صفوف مصدرة.')}`,
    });
  };

  return (
    <div className="flex flex-col gap-[var(--ph-mb,20px)] animate-in fade-in duration-200">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-[var(--s3,12px)]">
        <div className="flex items-center gap-[var(--ph-gap,16px)]">
          <div className="sq-elev-card shrink-0">
            <div
              data-sq="tile-lg"
              data-sq-border="none"
              style={{ backgroundColor: 'var(--color-accent-dim)', color: 'var(--brand-text)' }}
              className="w-[var(--ph-tile,48px)] h-[var(--ph-tile,48px)] flex items-center justify-center"
            >
              <Globe size={22} strokeWidth={1.5} />
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            <h1 className="t-page text-[var(--text-1)] dark:text-white">
              {L('Business Website & Online Orders', 'Site Web & Commandes en ligne', 'الموقع الإلكتروني والطلبات')}
            </h1>
            <p className="t-cap text-[var(--text-2)]">
              /s/{site.slug} · {template.templateKey} · {site.status.toUpperCase()}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-[var(--s2,8px)]">
          <AtriumButton
            type="button"
            variant={site.status === 'published' ? 'secondary' : 'primary'}
            size="sm"
            icon={<Power size={15} />}
            onClick={handleToggleOnline}
            disabled={site.status === 'suspended'}
          >
            {site.status === 'published'
              ? L('Disable Site (503)', 'Mettre hors ligne', 'إيقاف مؤقت')
              : L('Enable Online', 'Activer en ligne', 'تشغيل الموقع')}
          </AtriumButton>
          <AtriumButton
            type="button"
            size="sm"
            icon={<Rocket size={15} />}
            onClick={handlePublish}
            disabled={site.status === 'suspended'}
          >
            {L('Publish Changes', 'Publier les modifications', 'نشر التعديلات')}
          </AtriumButton>
        </div>
      </div>

      {/* Banners */}
      {site.status === 'suspended' && (
        <div data-sq="card" className="p-3 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 t-small flex items-center gap-2">
          <ShieldAlert size={18} />
          <span>{L('This website was suspended by platform moderation.', 'Ce site a été suspendu par la modération plateforme.', 'تم تعليق هذا الموقع من طرف إدارة المنصة.')}</span>
        </div>
      )}

      {hasUnpublishedChanges && site.status === 'published' && (
        <div data-sq="card" className="p-3 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 t-small flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertTriangle size={16} />
            {L('Draft text or design edits are awaiting Publish. Prices & stock remain synced live.', 'Des modifications texte/design attendent d’être publiées. Prix et stocks restent synchronisés en direct.', 'توجد تعديلات غير منشورة بعد، بينما الأسعار والمخزون محدثة تلقائياً.')}
          </span>
          <AtriumButton size="sm" onClick={handlePublish}>
            {L('Publish Now', 'Publier', 'نشر الآن')}
          </AtriumButton>
        </div>
      )}

      {/* Single-line Tabs */}
      <div role="tablist" className="flex items-center gap-[var(--s2,8px)] overflow-x-auto pb-1 border-b border-[var(--atr-divider)]">
        {(
          [
            { id: 'overview', label: L('Overview & Link', 'Aperçu & Lien', 'نظرة عامة'), icon: <Globe size={15} /> },
            { id: 'design', label: L('Design & FR/AR', 'Design & Contenu', 'التصميم والمحتوى'), icon: <Palette size={15} /> },
            { id: 'catalog', label: L('Catalog & Photos', 'Catalogue & Galerie', 'الكتالوج والصور'), icon: <Layers size={15} /> },
            { id: 'inbox', label: `${L('Orders & Requests', 'Boîte demandes', 'الطلبات الواردة')} (${inboxTotals.pendingCount})`, icon: <ShoppingBag size={15} /> },
            { id: 'analytics', label: L('Analytics', 'Statistiques', 'الإحصائيات'), icon: <BarChart2 size={15} /> },
          ] as Array<{ id: WebsiteTabId; label: string; icon: React.ReactNode }>
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={active}
              type="button"
              data-sq="ctl-sm"
              onClick={() => setActiveTab(tab.id)}
              className={`h-[36px] px-[var(--s3,12px)] t-small font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[var(--brand-fill)] text-white'
                  : 'bg-[#F3EDE7] dark:bg-[#191716] text-[var(--text-2)] hover:text-[var(--text-1)] dark:hover:text-white'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-[var(--s4,16px)]">
          <div data-sq="panel" className="lg:col-span-2 bg-[#F3EDE7] dark:bg-[#191716] p-[var(--pod-pad,16px)] flex flex-col gap-3">
            <h2 className="t-pod text-[var(--text-1)] dark:text-white">
              {L('Public Storefront & Customer Tracking Links', 'Liens Publics & Suivi Client', 'روابط الموقع وتتبع الطلبات')}
            </h2>
            <div data-sq="card" className="p-4 bg-white dark:bg-[#22201E] flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="t-cap text-[var(--text-2)]">{L('Public Site URL', 'Adresse publique', 'الرابط العام')}</span>
                  <p className="t-small font-semibold truncate text-[var(--text-1)] dark:text-white">{publicSiteUrl}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <AtriumButton
                    size="sm"
                    variant="secondary"
                    icon={<Copy size={14} />}
                    onClick={() => {
                      void navigator.clipboard?.writeText(publicSiteUrl);
                      showToast({ type: 'success', title: L('Copied', 'Copié', 'تم النسخ'), message: publicSiteUrl });
                    }}
                  >
                    {L('Copy', 'Copier', 'نسخ')}
                  </AtriumButton>
                  <a
                    href={publicSiteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="h-[34px] px-3 inline-flex items-center gap-1.5 bg-[var(--brand-fill)] text-white t-small font-semibold"
                    data-sq="ctl-sm"
                  >
                    <ExternalLink size={14} />
                    <span>{L('Open', 'Ouvrir', 'فتح')}</span>
                  </a>
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--atr-divider)] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="t-cap text-[var(--text-2)]">{L('Customer Order Status Page', 'Page de suivi commande client', 'صفحة تتبع طلب العميل')}</span>
                  <p className="t-cap truncate text-[var(--text-1)] dark:text-white">{publicTrackUrl}</p>
                </div>
                <a href={publicTrackUrl} target="_blank" rel="noreferrer" className="t-cap text-[var(--brand-text)] font-semibold hover:underline">
                  {L('Preview Track Page', 'Tester suivi', 'معاينة التتبع')}
                </a>
              </div>
            </div>

            {site.versions.length > 0 && (
              <div data-sq="card" className="p-4 bg-white dark:bg-[#22201E] flex flex-col gap-2">
                <h3 className="t-small font-semibold text-[var(--text-1)] dark:text-white">
                  {L('Published Versions & Instant Rollback', 'Historique des versions publiées', 'النسخ المنشورة')}
                </h3>
                {site.versions.slice(0, 5).map((ver) => (
                  <div key={ver.id} className="flex items-center justify-between py-1.5 border-b last:border-b-0 border-[var(--atr-divider)] t-cap">
                    <span className="tabular-nums">
                      v{ver.versionNumber} · {new Date(ver.publishedAt).toLocaleString()}
                    </span>
                    {site.publishedVersionId === ver.id ? (
                      <span className="text-emerald-600 font-semibold">{L('Live', 'En ligne', 'الحالية')}</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          const restored = websiteService.rollbackToVersion(site.id, ver.id);
                          if (restored) {
                            setSite(restored);
                            showToast({ type: 'info', title: L('Rolled Back', 'Version restaurée', 'تمت الاستعادة'), message: `v${ver.versionNumber}` });
                          }
                        }}
                        className="text-[var(--brand-text)] hover:underline font-semibold cursor-pointer"
                      >
                        {L('Restore', 'Restaurer', 'استعادة')}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div data-sq="panel" className="bg-[#F3EDE7] dark:bg-[#191716] p-[var(--pod-pad,16px)] flex flex-col items-center justify-center gap-3 text-center">
            <canvas ref={qrCanvasRef} className="bg-white p-2 rounded" />
            <span className="t-small font-semibold text-[var(--text-1)] dark:text-white">
              {L('Counter QR Standee', 'QR Code Comptoir / Carte', 'رمز QR للمحل')}
            </span>
            <p className="t-cap text-[var(--text-2)]">/s/{site.slug}</p>
          </div>
        </div>
      )}

      {/* TAB 2: DESIGN & FR/AR + LIVE PREVIEW */}
      {activeTab === 'design' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-[var(--s4,16px)]">
          <div data-sq="panel" className="bg-[#F3EDE7] dark:bg-[#191716] p-[var(--pod-pad,16px)] flex flex-col gap-3">
            {template.isRegulatedLight && (
              <div data-sq="card" className="p-3 bg-teal-50 dark:bg-teal-950/30 text-teal-900 dark:text-teal-200 t-cap">
                {L('Regulated Profession Mode: Kept informational and light (hours, specialty/practice areas, appointment/callback contact only).', 'Mode cabinet réglementé : site sobre et informatif (horaires, domaines, prise de contact uniquement).', 'وضع مهني مخفف: يعرض المعلومات الأساسية وطلب الموعد فقط.')}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <LabelInput
                label={L('URL Slug', 'Identifiant URL (slug)', 'معرف الرابط')}
                value={site.slug}
                onChange={(val) => handleDraftPatch({ slug: val })}
              />
              <LabelSelect
                label={L('Default Language', 'Langue par défaut', 'اللغة الافتراضية')}
                value={site.defaultLang}
                onChange={(val) => handleDraftPatch({ defaultLang: val as 'fr' | 'ar' | 'en' })}
                options={[
                  { value: 'fr', label: 'Français' },
                  { value: 'ar', label: 'العربية' },
                  { value: 'en', label: 'English' },
                ]}
              />
            </div>

            {template.supportsVariantSwitch && (
              <LabelSelect
                label={L('Business Trade Variant', 'Variante métier', 'نمط العرض التجاري')}
                value={site.tradeVariant || ''}
                onChange={(val) => handleDraftPatch({ tradeVariant: val })}
                options={
                  category === 'pos_inventory'
                    ? [
                        { value: 'retail_shop', label: L('Retail Store / Catalogue COD', 'Boutique Commerce / Catalogue COD', 'متجر تجزئة') },
                        { value: 'restaurant_menu', label: L('Restaurant & Café Menu', 'Restaurant & Menu du jour', 'قائمة مطعم ومقهى') },
                      ]
                    : [
                        { value: 'visible_prices', label: L('Visible Wholesale Prices', 'Prix affichés B2B', 'عرض أسعار الجملة') },
                        { value: 'price_on_request', label: L('Prices on Proforma Request', 'Prix sur devis proforma', 'الأسعار عند الطلب') },
                      ]
                }
              />
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <LabelInput
                label="Titre Hero (FR)"
                value={site.draftContent.heroTitleFr}
                onChange={(val) => handleDraftPatch({ draftContent: { heroTitleFr: val } })}
              />
              <LabelInput
                label="العنوان الرئيسي (AR)"
                value={site.draftContent.heroTitleAr}
                onChange={(val) => handleDraftPatch({ draftContent: { heroTitleAr: val } })}
              />
              <LabelInput
                label="Sous-titre (FR)"
                value={site.draftContent.heroSubtitleFr}
                onChange={(val) => handleDraftPatch({ draftContent: { heroSubtitleFr: val } })}
              />
              <LabelInput
                label="الوصف المختصر (AR)"
                value={site.draftContent.heroSubtitleAr}
                onChange={(val) => handleDraftPatch({ draftContent: { heroSubtitleAr: val } })}
              />
              <LabelInput
                label="Bouton Action (FR)"
                value={site.draftContent.ctaLabelFr}
                onChange={(val) => handleDraftPatch({ draftContent: { ctaLabelFr: val } })}
              />
              <LabelInput
                label="زر الطلب (AR)"
                value={site.draftContent.ctaLabelAr}
                onChange={(val) => handleDraftPatch({ draftContent: { ctaLabelAr: val } })}
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <label className="flex items-center gap-2 t-cap">
                <span>{L('Accent Color', 'Couleur thème', 'اللون الرئيسي')}</span>
                <input
                  type="color"
                  value={site.draftContent.accentHex}
                  onChange={(e) => handleDraftPatch({ draftContent: { accentHex: e.target.value } })}
                />
              </label>
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*,.heic,.heif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleLogoUpload(file);
                }}
              />
              <AtriumButton
                type="button"
                size="sm"
                variant="secondary"
                icon={<Upload size={14} />}
                onClick={() => logoInputRef.current?.click()}
              >
                {L('Upload Business Logo', 'Charger logo', 'رفع شعار النشاط')}
              </AtriumButton>
            </div>
          </div>

          {/* Live Desktop/Mobile Preview */}
          <div data-sq="panel" className="bg-[#F3EDE7] dark:bg-[#191716] p-[var(--pod-pad,16px)] flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="t-small font-semibold flex items-center gap-1.5">
                <Eye size={15} />
                {L('Live Draft Preview', 'Aperçu en direct', 'معاينة فورية')}
              </span>
              <div className="flex items-center gap-1">
                <AtriumButton
                  size="sm"
                  variant={previewDevice === 'desktop' ? 'primary' : 'secondary'}
                  icon={<Monitor size={14} />}
                  onClick={() => setPreviewDevice('desktop')}
                >
                  Desktop
                </AtriumButton>
                <AtriumButton
                  size="sm"
                  variant={previewDevice === 'mobile' ? 'primary' : 'secondary'}
                  icon={<Smartphone size={14} />}
                  onClick={() => setPreviewDevice('mobile')}
                >
                  Mobile
                </AtriumButton>
              </div>
            </div>

            <div
              className={`bg-white dark:bg-[#22201E] border border-[var(--atr-divider)] p-5 mx-auto transition-all ${
                previewDevice === 'mobile' ? 'w-[340px]' : 'w-full'
              }`}
              style={{ borderTop: `4px solid ${site.draftContent.accentHex}` }}
            >
              <div className="flex items-center gap-3 mb-3">
                {site.draftContent.logoUrl && (
                  <img
                    src={site.draftContent.logoUrl}
                    alt={currentBusiness.displayName}
                    className="w-10 h-10 object-cover rounded"
                  />
                )}
                <div>
                  <h3 className="t-pod font-semibold text-[var(--text-1)] dark:text-white">
                    {currentBusiness.displayName}
                  </h3>
                  <span className="t-cap text-[var(--text-2)]">{site.templateKey}</span>
                </div>
              </div>
              <h4 className="t-label font-bold mb-1">
                {site.defaultLang === 'ar' ? site.draftContent.heroTitleAr : site.draftContent.heroTitleFr}
              </h4>
              <p className="t-cap text-[var(--text-2)] mb-3">
                {site.defaultLang === 'ar' ? site.draftContent.heroSubtitleAr : site.draftContent.heroSubtitleFr}
              </p>
              <div
                className="inline-block px-3 py-1.5 text-white t-cap font-semibold"
                style={{ backgroundColor: site.draftContent.accentHex }}
              >
                {site.defaultLang === 'ar' ? site.draftContent.ctaLabelAr : site.draftContent.ctaLabelFr}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CATALOG & WEBSITE-ONLY PHOTOS */}
      {activeTab === 'catalog' && (
        <div className="flex flex-col gap-[var(--s4,16px)]">
          <div data-sq="panel" className="bg-[#F3EDE7] dark:bg-[#191716] p-[var(--pod-pad,16px)] flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="t-pod text-[var(--text-1)] dark:text-white">
                  {L('Live ERP Catalog & Automatic Price/Stock Sync', 'Catalogue ERP Synchronisé en Direct', 'الكتالوج والأسعار الحية')}
                </h2>
                <p className="t-cap text-[var(--text-2)]">
                  {L('Prices and availability sync from ERP automatically. Toggle items visible on the public site.', 'Les prix et stocks se mettent à jour automatiquement sans ré-édition.', 'الأسعار والتوفر تتحدث تلقائياً من النظام.')}
                </p>
              </div>
              <AtriumButton
                size="sm"
                icon={<RefreshCw size={14} />}
                onClick={() => {
                  const resynced = websiteService.resyncLiveCatalogPricesAndStock(site.id, erpBundle);
                  if (resynced) {
                    setSite(resynced);
                    showToast({ type: 'success', title: L('Synced', 'Synchronisé', 'تم التحديث'), message: `${resynced.catalogItems.length} items` });
                  }
                }}
              >
                {L('Sync ERP Now', 'Resynchroniser ERP', 'تحديث الأسعار والمخزون')}
              </AtriumButton>
            </div>

            <div data-sq="card" className="bg-white dark:bg-[#22201E] divide-y divide-[var(--atr-divider)]">
              {site.catalogItems.length === 0 ? (
                <div className="p-4 t-cap text-[var(--text-2)]">
                  {L('No ERP catalog items found yet for this category.', 'Aucun élément catalogue dans cette catégorie.', 'لا توجد عناصر بعد في الكتالوج.')}
                </div>
              ) : (
                site.catalogItems.map((item) => (
                  <div key={item.id} className="p-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="t-small font-semibold text-[var(--text-1)] dark:text-white">{item.titleFr}</p>
                      <p className="t-cap text-[var(--text-2)] tabular-nums">
                        {item.priceOnRequest ? L('Price on request', 'Prix sur devis', 'السعر عند الطلب') : `${centimesToDzd(item.priceCentimes).toLocaleString()} DZD`}
                        {item.stockQty !== null && item.stockQty !== undefined ? ` · Stock: ${item.stockQty}` : ''}
                      </p>
                    </div>
                    <LiveSwitch
                      checked={item.isVisible}
                      onCheckedChange={() => {
                        const updated = websiteService.toggleCatalogItemVisibility(site.id, item.id);
                        if (updated) setSite(updated);
                      }}
                    />
                  </div>
                ))
              )}
            </div>
          </div>

          {!template.isRegulatedLight && (
            <div data-sq="panel" className="bg-[#F3EDE7] dark:bg-[#191716] p-[var(--pod-pad,16px)] flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ImageIcon size={18} />
                  <h3 className="t-pod text-[var(--text-1)] dark:text-white">
                    {L('Website Photo Showcase', 'Galerie Photos Vitrine (Site uniquement)', 'معرض صور الموقع')}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="w-[170px]">
                    <LabelInput label="" value={newShowcaseTitle} onChange={setNewShowcaseTitle} placeholder={L('Caption / Title', 'Titre photo', 'عنوان الصورة')} height={34} />
                  </div>
                  <div className="w-[120px]">
                    <LabelInput type="number" label="" value={newShowcasePriceDzd} onChange={setNewShowcasePriceDzd} placeholder="DZD" height={34} />
                  </div>
                  <input
                    ref={showcaseInputRef}
                    type="file"
                    accept="image/*,.heic,.heif"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleShowcaseUpload(file);
                    }}
                  />
                  <AtriumButton size="sm" icon={<Upload size={14} />} onClick={() => showcaseInputRef.current?.click()}>
                    {L('Add Photo (JPG/PNG/HEIC)', 'Ajouter photo', 'إضافة صورة')}
                  </AtriumButton>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {site.showcaseItems.map((sh) => (
                  <div key={sh.id} data-sq="card" className="bg-white dark:bg-[#22201E] overflow-hidden flex flex-col">
                    <img src={sh.photoUrl} alt={sh.titleFr} className="w-full h-28 object-cover" />
                    <div className="p-2 flex items-center justify-between gap-2">
                      <span className="t-cap truncate font-medium">{sh.titleFr}</span>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = websiteService.removeShowcaseItem(site.id, sh.id);
                          if (updated) setSite(updated);
                        }}
                        className="text-rose-600 cursor-pointer"
                        aria-label={`Remove ${sh.titleFr}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: FATORA-GRADE ORDERS & SUBMISSIONS INBOX */}
      {activeTab === 'inbox' && (
        <div className="flex flex-col gap-[var(--s3,12px)]">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-[var(--s3,12px)]">
            {[
              { label: L('Pending New', 'Nouvelles', 'جديدة'), val: inboxTotals.pendingCount },
              { label: L('Total Requests', 'Total demandes', 'إجمالي الطلبات'), val: inboxTotals.totalSubmissions },
              { label: L('Confirmed Sales', 'Total confirmé', 'المبيعات المؤكدة'), val: `${centimesToDzd(inboxTotals.totalConfirmedDzdCentimes).toLocaleString()} DZD` },
              { label: L('Today Sales', 'Aujourd’hui', 'مبيعات اليوم'), val: `${centimesToDzd(inboxTotals.todayDzdCentimes).toLocaleString()} DZD` },
            ].map((k) => (
              <div key={k.label} data-sq="card" className="p-3 bg-[#F3EDE7] dark:bg-[#191716]">
                <span className="t-cap text-[var(--text-2)]">{k.label}</span>
                <p className="t-pod font-semibold tabular-nums text-[var(--text-1)] dark:text-white">{k.val}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="w-[200px]">
              <LabelSelect
                label=""
                value={statusFilter}
                onChange={(v) => setStatusFilter(v as WebsiteSubmissionStatus | 'all')}
                options={[
                  { value: 'all', label: L('All statuses', 'Tous statuts', 'كل الحالات') },
                  { value: 'new', label: 'New' },
                  { value: 'confirmed', label: 'Confirmed' },
                  { value: 'preparing', label: 'Preparing' },
                  { value: 'dispatched', label: 'Dispatched' },
                  { value: 'converted', label: 'Converted to ERP' },
                  { value: 'rejected', label: 'Rejected' },
                  { value: 'cancelled', label: 'Cancelled' },
                ]}
              />
            </div>
            <AtriumButton size="sm" variant="secondary" icon={<Download size={14} />} onClick={handleExportCsv}>
              {L('Export CSV', 'Exporter CSV', 'تصدير CSV')}
            </AtriumButton>
          </div>

          <div data-sq="panel" className="bg-[#F3EDE7] dark:bg-[#191716] p-[var(--pod-pad,12px)] flex flex-col gap-2">
            {filteredSubmissions.length === 0 ? (
              <div data-sq="card" className="p-6 bg-white dark:bg-[#22201E] text-center t-small text-[var(--text-2)]">
                {L('No website orders or requests yet.', 'Aucune commande ou demande reçue.', 'لا توجد طلبات واردة بعد.')}
              </div>
            ) : (
              filteredSubmissions.map((sub) => (
                <div key={sub.id} data-sq="card" className="p-3 bg-white dark:bg-[#22201E] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="t-small font-semibold text-[var(--text-1)] dark:text-white tabular-nums">
                      {sub.referenceCode} · {sub.customerName} ({sub.customerPhone})
                    </p>
                    <p className="t-cap text-[var(--text-2)] tabular-nums">
                      {sub.kind} · {sub.status} · {centimesToDzd(sub.computedTotalCentimes).toLocaleString()} DZD
                      {sub.wilayaCode ? ` · Wilaya ${sub.wilayaCode}` : ''}
                      {sub.utmSource ? ` · ${sub.utmSource}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {sub.status === 'new' && (
                      <>
                        <AtriumButton
                          size="sm"
                          icon={<CheckCircle2 size={14} />}
                          onClick={() => void handleAcceptSubmission(sub)}
                        >
                          {L('Accept & Deduct Stock', 'Accepter & Déduire Stock', 'قبول وخصم المخزون')}
                        </AtriumButton>
                        <AtriumButton
                          size="sm"
                          variant="secondary"
                          onClick={async () => {
                            const rej = await websiteService.transitionSubmissionStatus({
                              siteId: site.id,
                              submissionId: sub.id,
                              nextStatus: 'rejected',
                            });
                            if (rej) setSubmissions((p) => p.map((x) => (x.id === rej.id ? rej : x)));
                          }}
                        >
                          {L('Reject', 'Refuser', 'رفض')}
                        </AtriumButton>
                      </>
                    )}
                    {sub.status !== 'converted' && sub.status !== 'rejected' && (
                      <AtriumButton size="sm" onClick={() => void handleConvertSubmissionToErp(sub)}>
                        {L('Convert to ERP', 'Convertir en dossier ERP', 'تحويل لسجل النظام')}
                      </AtriumButton>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 5: ANALYTICS */}
      {activeTab === 'analytics' && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-[var(--s3,12px)]">
          {[
            { label: L('Page Views', 'Vues page', 'المشاهدات'), val: site.analytics.views },
            { label: L('Shares', 'Partages', 'المشاركات'), val: site.analytics.shares },
            { label: L('Submissions', 'Demandes reçues', 'الطلبات'), val: site.analytics.submissions },
            { label: L('WhatsApp Clicks', 'Clics WhatsApp', 'نقرات واتساب'), val: site.analytics.whatsappClicks },
            { label: L('Call Clicks', 'Clics Appel', 'نقرات الاتصال'), val: site.analytics.callClicks },
          ].map((stat) => (
            <div key={stat.label} data-sq="card" className="p-4 bg-[#F3EDE7] dark:bg-[#191716]">
              <span className="t-cap text-[var(--text-2)]">{stat.label}</span>
              <p className="t-page font-semibold tabular-nums text-[var(--text-1)] dark:text-white">{stat.val}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
