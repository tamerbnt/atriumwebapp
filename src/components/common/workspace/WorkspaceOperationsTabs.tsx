import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  ArrowUpRight,
  Lock,
  Package,
  Plus,
  Search,
  Send,
  Users,
} from 'lucide-react';
import type {
  Branch,
  Business,
  CrmParty,
  Member,
  Product,
  PurchaseDocument,
  RegistrationLead,
  Sale,
  StaffMember,
  StaffPayrollRunRecord,
  SupportedLanguage,
  UnifiedDocument,
  UnifiedPayment,
  WmsStockLot,
  WmsStockTransfer,
} from '../../../types/index';
import {
  buildIsolatedBusinessCustomerRows,
  convertCentimesCurrency,
  resolveWorkspaceDrilldownScreen,
} from '../../../utils/workspaceEngine';
import { centimesToDzd, dzdToCentimes } from '../../../utils/money';
import { AtriumButton } from '../../ui/AtriumButton';
import { LabelInput } from '../../ui/LabelInput';
import { LabelSelect } from '../../ui/LabelSelect';
import { LiveSwitch } from '../../ui/live/LiveSwitch';
import { LiveSegmentedControl } from '../../ui/live/LiveSegmentedControl';

function otxt(lang: SupportedLanguage, en: string, fr: string, ar: string): string {
  return lang === 'ar' ? ar : lang === 'en' ? en : fr;
}

function fmtAmt(centimes: number, currency: string): string {
  return `${centimesToDzd(centimes).toLocaleString(undefined, { maximumFractionDigits: 0 })} ${currency}`;
}

export const WorkspaceCustomersTab: React.FC<{
  language: SupportedLanguage;
  scopedBusinesses: Business[];
  branches: Branch[];
  allowedBranchIds: Set<string>;
  crmParties: CrmParty[];
  members: Member[];
  leads: RegistrationLead[];
  staff: StaffMember[];
  displayCurrency: string;
  businessCurrencies: Record<string, string>;
  onDrilldown: (businessId: string, branchId: string | undefined, screen: string) => void;
}> = ({
  language,
  scopedBusinesses,
  branches,
  allowedBranchIds,
  crmParties,
  members,
  leads,
  staff,
  businessCurrencies,
  onDrilldown,
}) => {
  const [selectedBizId, setSelectedBizId] = useState<string>(scopedBusinesses[0]?.id || '');
  const [subView, setSubView] = useState<'customers' | 'leads' | 'segments' | 'feedback'>('customers');
  const [perPersonView, setPerPersonView] = useState<boolean>(true);
  const [search, setSearch] = useState('');

  const activeBiz =
    scopedBusinesses.find((b) => b.id === selectedBizId) || scopedBusinesses[0];
  const bizCurrency = (activeBiz && businessCurrencies[activeBiz.id]) || 'DZD';

  const rows = useMemo(() => {
    if (!activeBiz) return [];
    const list = buildIsolatedBusinessCustomerRows({
      business: activeBiz,
      branches,
      allowedBranchIds,
      crmParties,
      members,
      staff,
      perPersonView,
    });
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        r.homeBranchName.toLowerCase().includes(q)
    );
  }, [activeBiz, branches, allowedBranchIds, crmParties, members, staff, perPersonView, search]);

  const bizLeads = useMemo(() => {
    if (!activeBiz) return [];
    return leads.filter(
      (l) =>
        (l.businessId === activeBiz.id || allowedBranchIds.has(l.facilityId)) &&
        branches.some((br) => br.id === l.facilityId && br.businessId === activeBiz.id)
    );
  }, [activeBiz, leads, allowedBranchIds, branches]);

  const activeCount = rows.length;
  const multiBranchCount = rows.filter((r) => r.branchIds.length > 1).length;
  const withBalanceCount = rows.filter((r) => r.balanceCentimes > 0).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-64">
            <LabelSelect
              label={otxt(language, 'Isolated Business Scope', 'Établissement (isolé)', 'المنشأة (بيانات معزولة)')}
              value={activeBiz?.id || ''}
              onChange={setSelectedBizId}
              options={scopedBusinesses.map((b) => ({
                value: b.id,
                label: b.displayName || b.name,
              }))}
            />
          </div>
          <div className="flex items-center gap-2 px-3 py-2 bg-[var(--tile)] border border-[var(--line)]" data-sq="tile">
            <span className="text-xs text-[var(--ink)]">
              {otxt(language, 'Consolidate branches (per-person)', 'Regrouper par personne', 'دمج فروع نفس النشاط')}
            </span>
            <LiveSwitch checked={perPersonView} onCheckedChange={setPerPersonView} />
          </div>
        </div>
        <LiveSegmentedControl
          size="sm"
          value={subView}
          onValueChange={(v) => setSubView(v as any)}
          options={[
            { value: 'customers', label: otxt(language, 'Customers', 'Clients', 'العملاء') },
            { value: 'leads', label: otxt(language, 'Leads', 'Prospects', 'المحتملون') },
            { value: 'segments', label: otxt(language, 'Segments', 'Segments', 'الشرائح') },
            { value: 'feedback', label: otxt(language, 'Privacy & Consent', 'Consentement', 'الخصوصية') },
          ]}
        />
      </div>

      {/* KPI strip (4) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div data-sq="tile" className="p-3 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{otxt(language, 'Customers', 'Clients', 'العملاء')}</div>
          <div className="text-lg font-bold text-[var(--ink)] tabular-nums mt-0.5">{activeCount}</div>
        </div>
        <div data-sq="tile" className="p-3 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{otxt(language, 'Multi-Branch Visitors', 'Multi-succursales', 'زوار عدة فروع')}</div>
          <div className="text-lg font-bold text-[var(--ink)] tabular-nums mt-0.5">{multiBranchCount}</div>
        </div>
        <div data-sq="tile" className="p-3 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{otxt(language, 'Leads Pipeline', 'Prospects', 'العملاء المحتملون')}</div>
          <div className="text-lg font-bold text-[var(--ink)] tabular-nums mt-0.5">{bizLeads.length}</div>
        </div>
        <div data-sq="tile" className="p-3 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{otxt(language, 'With Open Balance', 'Avec solde dû', 'بأرصدة مفتوحة')}</div>
          <div className="text-lg font-bold text-[var(--ink)] tabular-nums mt-0.5">{withBalanceCount}</div>
        </div>
      </div>

      {rows.some((r) => r.strictPrivacySealed) && (
        <div data-sq="tile" className="px-3.5 py-2.5 bg-[var(--tile)] border border-[var(--line)] flex items-center gap-2 text-xs text-[var(--ink)]">
          <Lock size={14} className="text-[var(--pri)]" />
          <span>
            {otxt(
              language,
              'Strict professional secrecy enabled: sensitive contact details are masked in cross-branch Workspace view.',
              'Secret professionnel activé : coordonnées sensibles masquées dans la vue consolidée.',
              'السر المهني مفعل: تم إخفاء بيانات الاتصال الحساسة في العرض الموحد.'
            )}
          </span>
        </div>
      )}

      {subView === 'customers' && (
        <>
          <div className="max-w-xs">
            <LabelInput
              label={otxt(language, 'Search customer or branch', 'Rechercher client / succursale', 'بحث عن عميل أو فرع')}
              value={search}
              onChange={setSearch}
              prefix={<Search size={14} className="text-[var(--muted)]" />}
            />
          </div>
          <div data-sq="tile" className="bg-[var(--card)] border border-[var(--line)] overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[var(--line)] text-[11px] uppercase text-[var(--muted)] text-start">
                  <th className="py-3 px-4 text-start">{otxt(language, 'Customer', 'Client', 'العميل')}</th>
                  <th className="py-3 px-3 text-start">{otxt(language, 'Branches Used', 'Succursales', 'الفروع')}</th>
                  <th className="py-3 px-3 text-start">{otxt(language, 'Segment', 'Statut', 'الشريحة')}</th>
                  <th className="py-3 px-3 text-end">{otxt(language, 'Lifetime Value', 'Valeur totale', 'إجمالي الإنفاق')}</th>
                  <th className="py-3 px-3 text-end">{otxt(language, 'Balance', 'Solde', 'الرصيد')}</th>
                  <th className="py-3 px-4 text-end">{otxt(language, 'Action', 'Action', 'إجراء')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {rows.slice(0, 60).map((r) => (
                  <tr key={`${r.businessId}-${r.partyId}`} className="hover:bg-[var(--tile)]/60">
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-[var(--ink)]">{r.fullName}</div>
                      <div className="text-[11px] text-[var(--muted)] tabular-nums">{r.phone}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex flex-wrap gap-1">
                        {r.branchNames.map((bn) => (
                          <span
                            key={bn}
                            className="px-1.5 py-0.5 text-[10px] rounded border border-[var(--line)] bg-[var(--tile)] text-[var(--ink)]"
                          >
                            {bn}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-[var(--muted)]">{r.segment}</td>
                    <td className="py-2.5 px-3 text-end tabular-nums font-medium text-[var(--ink)]">
                      {fmtAmt(r.lifetimeValueCentimes, bizCurrency)}
                    </td>
                    <td className="py-2.5 px-3 text-end tabular-nums text-[var(--ink)]">
                      {fmtAmt(r.balanceCentimes, bizCurrency)}
                    </td>
                    <td className="py-2.5 px-4 text-end">
                      <AtriumButton
                        size="xs"
                        variant="outline"
                        icon={<ArrowUpRight size={12} />}
                        onClick={() =>
                          onDrilldown(
                            r.businessId,
                            r.homeBranchId,
                            resolveWorkspaceDrilldownScreen(r.category, 'customer')
                          )
                        }
                      >
                        {otxt(language, 'Open', 'Ouvrir', 'فتح')}
                      </AtriumButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {subView === 'leads' && (
        <div data-sq="tile" className="bg-[var(--card)] border border-[var(--line)] divide-y divide-[var(--line)]">
          {bizLeads.length === 0 ? (
            <p className="p-6 text-center text-xs text-[var(--muted)]">
              {otxt(language, 'No leads recorded in this business.', 'Aucun prospect enregistré.', 'لا يوجد عملاء محتملون مسجلون.')}
            </p>
          ) : (
            bizLeads.slice(0, 40).map((ld) => (
              <div key={ld.id} className="p-3 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-semibold text-[var(--ink)]">{ld.fullName}</div>
                  <div className="text-[11px] text-[var(--muted)]">
                    {ld.phoneNumber} · {ld.source} · {ld.status}
                  </div>
                </div>
                <AtriumButton
                  size="xs"
                  variant="outline"
                  onClick={() => onDrilldown(activeBiz.id, ld.facilityId, 'registrations')}
                >
                  {otxt(language, 'Follow up', 'Suivre', 'متابعة')}
                </AtriumButton>
              </div>
            ))
          )}
        </div>
      )}

      {subView === 'segments' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {['VIP / Active', 'At-Risk / Frozen', 'Prospects / Trial'].map((seg, i) => (
            <div key={seg} data-sq="tile" className="p-4 bg-[var(--card)] border border-[var(--line)]">
              <div className="text-xs font-semibold text-[var(--ink)]">{seg}</div>
              <div className="text-2xl font-bold tabular-nums text-[var(--pri)] mt-1">
                {i === 0 ? activeCount : i === 1 ? withBalanceCount : bizLeads.length}
              </div>
            </div>
          ))}
        </div>
      )}

      {subView === 'feedback' && (
        <div data-sq="tile" className="p-4 bg-[var(--card)] border border-[var(--line)] text-xs space-y-2">
          <div className="font-semibold text-[var(--ink)]">
            {otxt(language, 'Consent & Marketing Channels (Law 18-07)', 'Consentement & Canaux (Loi 18-07)', 'الموافقات وقنوات التواصل')}
          </div>
          <div className="grid grid-cols-3 gap-3 pt-2">
            <div>SMS OK: <strong>{rows.filter((r) => r.consentSms && !r.optOutAll).length}</strong></div>
            <div>WhatsApp OK: <strong>{rows.filter((r) => r.consentWhatsapp && !r.optOutAll).length}</strong></div>
            <div>Email OK: <strong>{rows.filter((r) => r.consentEmail && !r.optOutAll).length}</strong></div>
          </div>
        </div>
      )}
    </div>
  );
};

export const WorkspaceSalesTab: React.FC<{
  language: SupportedLanguage;
  businesses: Business[];
  branches: Branch[];
  allowedBranchIds: Set<string>;
  unifiedDocuments: UnifiedDocument[];
  sales: Sale[];
  displayCurrency: string;
  businessCurrencies: Record<string, string>;
  onDrilldown: (businessId: string, branchId: string, screen: string) => void;
}> = ({
  language,
  businesses,
  branches,
  allowedBranchIds,
  unifiedDocuments,
  sales,
  displayCurrency,
  businessCurrencies,
  onDrilldown,
}) => {
  const [search, setSearch] = useState('');
  const bizMap = useMemo(() => new Map(businesses.map((b) => [b.id, b])), [businesses]);
  const brMap = useMemo(() => new Map(branches.map((br) => [br.id, br])), [branches]);

  const rows = useMemo(() => {
    const out: Array<{
      id: string;
      date: string;
      number: string;
      businessId: string;
      businessName: string;
      category: Business['category'];
      branchId: string;
      branchName: string;
      partyName: string;
      status: string;
      normalizedCentimes: number;
    }> = [];

    for (const d of unifiedDocuments) {
      if (d.deletedAt || !allowedBranchIds.has(d.branchId)) continue;
      if (!['invoice', 'receipt', 'quote', 'sale', 'credit_note'].includes(d.docType)) continue;
      const biz = bizMap.get(d.businessId);
      const br = brMap.get(d.branchId);
      if (!biz || !br) continue;
      const cur = d.currency || businessCurrencies[biz.id] || 'DZD';
      out.push({
        id: d.id,
        date: (d.issueDate || d.createdAt).slice(0, 10),
        number: d.docNumber,
        businessId: biz.id,
        businessName: biz.displayName || biz.name,
        category: biz.category,
        branchId: br.id,
        branchName: br.name,
        partyName: d.partyName || '—',
        status: d.status,
        normalizedCentimes: convertCentimesCurrency(d.totalTtcCentimes || 0, cur, displayCurrency, d.fxRate),
      });
    }

    for (const s of sales) {
      if (!allowedBranchIds.has(s.facilityId)) continue;
      const br = brMap.get(s.facilityId);
      const biz = br ? bizMap.get(br.businessId) : undefined;
      if (!biz || !br) continue;
      const cur = businessCurrencies[biz.id] || 'DZD';
      out.push({
        id: s.id,
        date: s.createdAt.slice(0, 10),
        number: s.receiptNumber || s.id.slice(0, 8),
        businessId: biz.id,
        businessName: biz.displayName || biz.name,
        category: biz.category,
        branchId: br.id,
        branchName: br.name,
        partyName: s.memberName || s.paymentMethod || 'Walk-in',
        status: s.status || 'Completed',
        normalizedCentimes: convertCentimesCurrency(dzdToCentimes(Number(s.total || 0)), cur, displayCurrency),
      });
    }

    out.sort((a, b) => b.date.localeCompare(a.date));
    const q = search.trim().toLowerCase();
    if (!q) return out;
    return out.filter(
      (r) =>
        r.number.toLowerCase().includes(q) ||
        r.partyName.toLowerCase().includes(q) ||
        r.branchName.toLowerCase().includes(q) ||
        r.businessName.toLowerCase().includes(q)
    );
  }, [unifiedDocuments, sales, allowedBranchIds, bizMap, brMap, businessCurrencies, displayCurrency, search]);

  const netSum = rows.reduce((sum, r) => sum + r.normalizedCentimes, 0);
  const avgTicket = rows.length > 0 ? Math.round(netSum / rows.length) : 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div data-sq="tile" className="p-3 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{otxt(language, 'Total Volume', 'Volume total', 'إجمالي المبيعات')}</div>
          <div className="text-lg font-bold text-[var(--ink)] tabular-nums mt-0.5">{fmtAmt(netSum, displayCurrency)}</div>
        </div>
        <div data-sq="tile" className="p-3 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{otxt(language, 'Documents / Tickets', 'Documents / Tickets', 'الفواتير والوصولات')}</div>
          <div className="text-lg font-bold text-[var(--ink)] tabular-nums mt-0.5">{rows.length}</div>
        </div>
        <div data-sq="tile" className="p-3 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{otxt(language, 'Average Ticket', 'Panier moyen', 'متوسط الفاتورة')}</div>
          <div className="text-lg font-bold text-[var(--ink)] tabular-nums mt-0.5">{fmtAmt(avgTicket, displayCurrency)}</div>
        </div>
        <div className="flex items-center">
          <LabelInput
            label={otxt(language, 'Filter sales', 'Filtrer les ventes', 'تصفية المبيعات')}
            value={search}
            onChange={setSearch}
          />
        </div>
      </div>

      <div data-sq="tile" className="bg-[var(--card)] border border-[var(--line)] overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-[var(--line)] text-[11px] uppercase text-[var(--muted)]">
              <th className="py-3 px-4 text-start">{otxt(language, 'Date / Ref', 'Date / Réf', 'التاريخ / المرجع')}</th>
              <th className="py-3 px-3 text-start">{otxt(language, 'Business · Branch', 'Étab. · Succursale', 'المنشأة · الفرع')}</th>
              <th className="py-3 px-3 text-start">{otxt(language, 'Customer', 'Client', 'العميل')}</th>
              <th className="py-3 px-3 text-start">{otxt(language, 'Status', 'Statut', 'الحالة')}</th>
              <th className="py-3 px-3 text-end">{otxt(language, 'Amount', 'Montant', 'المبلغ')}</th>
              <th className="py-3 px-4 text-end">{otxt(language, 'Branch Screen', 'Écran', 'الفرع')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)]">
            {rows.slice(0, 60).map((r) => (
              <tr key={r.id} className="hover:bg-[var(--tile)]/60">
                <td className="py-2.5 px-4">
                  <div className="font-semibold text-[var(--ink)]">{r.number}</div>
                  <div className="text-[11px] text-[var(--muted)] tabular-nums">{r.date}</div>
                </td>
                <td className="py-2.5 px-3">
                  <div className="text-[var(--ink)]">{r.businessName}</div>
                  <div className="text-[11px] text-[var(--muted)]">{r.branchName}</div>
                </td>
                <td className="py-2.5 px-3 text-[var(--ink)]">{r.partyName}</td>
                <td className="py-2.5 px-3 text-[var(--muted)]">{r.status}</td>
                <td className="py-2.5 px-3 text-end font-semibold tabular-nums text-[var(--ink)]">
                  {fmtAmt(r.normalizedCentimes, displayCurrency)}
                </td>
                <td className="py-2.5 px-4 text-end">
                  <AtriumButton
                    size="xs"
                    variant="outline"
                    icon={<ArrowUpRight size={12} />}
                    onClick={() =>
                      onDrilldown(r.businessId, r.branchId, resolveWorkspaceDrilldownScreen(r.category, 'sale'))
                    }
                  >
                    {otxt(language, 'Open', 'Ouvrir', 'فتح')}
                  </AtriumButton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const WorkspaceFinanceTab: React.FC<{
  language: SupportedLanguage;
  businesses: Business[];
  branches: Branch[];
  allowedBranchIds: Set<string>;
  unifiedDocuments: UnifiedDocument[];
  unifiedPayments: UnifiedPayment[];
  purchaseDocs: PurchaseDocument[];
  displayCurrency: string;
  businessCurrencies: Record<string, string>;
}> = ({
  language,
  businesses,
  branches,
  allowedBranchIds,
  unifiedDocuments,
  unifiedPayments,
  purchaseDocs,
  displayCurrency,
  businessCurrencies,
}) => {
  const aging = useMemo(() => {
    const buckets = { current: 0, d30: 0, d60: 0, d90: 0 };
    const now = Date.now();
    for (const d of unifiedDocuments) {
      if (d.deletedAt || !allowedBranchIds.has(d.branchId)) continue;
      if ((d.balanceDueCentimes || 0) <= 0 || d.status === 'void' || d.status === 'cancelled') continue;
      const cur = d.currency || businessCurrencies[d.businessId] || 'DZD';
      const val = convertCentimesCurrency(d.balanceDueCentimes || 0, cur, displayCurrency, d.fxRate);
      const dueMs = Date.parse(d.dueDate || d.issueDate || d.createdAt);
      const days = Math.max(0, Math.floor((now - dueMs) / 86_400_000));
      if (days <= 30) buckets.current += val;
      else if (days <= 60) buckets.d30 += val;
      else if (days <= 90) buckets.d60 += val;
      else buckets.d90 += val;
    }
    return buckets;
  }, [unifiedDocuments, allowedBranchIds, businessCurrencies, displayCurrency]);

  const cashIn = unifiedPayments
    .filter((p) => !p.deletedAt && allowedBranchIds.has(p.branchId) && p.direction === 'inbound' && p.status !== 'void')
    .reduce(
      (sum, p) =>
        sum +
        convertCentimesCurrency(
          p.amountCentimes || 0,
          p.currency || businessCurrencies[p.businessId] || 'DZD',
          displayCurrency,
          p.fxRate
        ),
      0
    );

  const payablesCentimes = purchaseDocs
    .filter(
      (p) =>
        allowedBranchIds.has(p.branchId || p.facilityId || '') &&
        p.status !== 'Canceled' &&
        p.status !== 'Paid'
    )
    .reduce(
      (sum, p) =>
        sum +
        convertCentimesCurrency(
          dzdToCentimes(Number(p.totalTtc || 0)),
          businessCurrencies[p.businessId || ''] || 'DZD',
          displayCurrency
        ),
      0
    );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div data-sq="tile" className="p-4 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{otxt(language, 'Cash Inbound', 'Encaissements', 'التدفقات الداخلة')}</div>
          <div className="text-lg font-bold text-[var(--ink)] tabular-nums mt-1">{fmtAmt(cashIn, displayCurrency)}</div>
        </div>
        <div data-sq="tile" className="p-4 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{otxt(language, 'Payables Due', 'Dettes fournisseurs', 'مستحقات الموردين')}</div>
          <div className="text-lg font-bold text-[var(--ink)] tabular-nums mt-1">{fmtAmt(Math.max(0, payablesCentimes), displayCurrency)}</div>
        </div>
        <div data-sq="tile" className="p-4 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{otxt(language, 'Receivables 0–30d', 'Créances 0–30j', 'ذمم 0-30 يوم')}</div>
          <div className="text-lg font-bold text-[var(--ink)] tabular-nums mt-1">{fmtAmt(aging.current, displayCurrency)}</div>
        </div>
        <div data-sq="tile" className="p-4 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{otxt(language, 'Overdue >60d', 'Échues >60j', 'متأخرة +60 يوم')}</div>
          <div className="text-lg font-bold text-[var(--warn)] tabular-nums mt-1">{fmtAmt(aging.d60 + aging.d90, displayCurrency)}</div>
        </div>
      </div>

      <div data-sq="tile" className="p-4 bg-[var(--card)] border border-[var(--line)] space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
          {otxt(language, 'Consolidated Cashflow by Business', 'Trésorerie consolidée par établissement', 'التدفقات المالية حسب المنشأة')}
        </div>
        <div className="divide-y divide-[var(--line)]">
          {businesses.map((biz) => {
            const bizBranches = branches.filter((br) => br.businessId === biz.id && allowedBranchIds.has(br.id));
            if (bizBranches.length === 0) return null;
            const brIds = new Set(bizBranches.map((br) => br.id));
            const bizIn = unifiedPayments
              .filter((p) => !p.deletedAt && brIds.has(p.branchId) && p.direction === 'inbound' && p.status !== 'void')
              .reduce((s, p) => s + convertCentimesCurrency(p.amountCentimes || 0, p.currency || 'DZD', displayCurrency, p.fxRate), 0);
            return (
              <div key={biz.id} className="py-2.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--ink)]">{biz.displayName || biz.name}</span>
                <span className="tabular-nums text-[var(--ink)] font-medium">{fmtAmt(bizIn, displayCurrency)}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const WorkspaceStockTab: React.FC<{
  language: SupportedLanguage;
  scopedBusinesses: Business[];
  branches: Branch[];
  allowedBranchIds: Set<string>;
  products: Product[];
  wmsStockLots: WmsStockLot[];
  wmsStockTransfers: WmsStockTransfer[];
  displayCurrency: string;
  onCreateInterBranchTransfer: (params: {
    businessId: string;
    fromBranchId: string;
    toBranchId: string;
    items: Array<{ productId: string; productName: string; quantity: number; unitCostCentimes?: number }>;
    notes?: string;
  }) => void;
  onTransitionTransfer: (transferId: string, action: 'dispatch' | 'receive') => void;
}> = ({
  language,
  scopedBusinesses,
  branches,
  allowedBranchIds,
  products,
  wmsStockLots,
  wmsStockTransfers,
  displayCurrency,
  onCreateInterBranchTransfer,
  onTransitionTransfer,
}) => {
  const multiBranchBusinesses = useMemo(
    () =>
      scopedBusinesses.filter(
        (b) => branches.filter((br) => br.businessId === b.id && allowedBranchIds.has(br.id)).length >= 2
      ),
    [scopedBusinesses, branches, allowedBranchIds]
  );

  const [trfBizId, setTrfBizId] = useState(multiBranchBusinesses[0]?.id || scopedBusinesses[0]?.id || '');
  const bizBranches = branches.filter((br) => br.businessId === trfBizId && allowedBranchIds.has(br.id));
  const [fromBranchId, setFromBranchId] = useState(bizBranches[0]?.id || '');
  const [toBranchId, setToBranchId] = useState(bizBranches[1]?.id || '');
  const [selectedProdId, setSelectedProdId] = useState('');
  const [trfQty, setTrfQty] = useState('1');

  const scopedLots = wmsStockLots.filter((l) => !l.deletedAt && allowedBranchIds.has(l.branchId));
  const valuationCentimes = scopedLots.reduce(
    (s, l) => s + Math.round((l.qtyOnHand || 0) * (l.unitCostCentimes || 0)),
    0
  );
  const lowStockProducts = products.filter(
    (p) => allowedBranchIds.has(p.facilityId) && Number(p.stockQuantity || 0) <= Number(p.reorderLevel ?? 5)
  );
  const bizProducts = products.filter((p) => p.facilityId === fromBranchId || allowedBranchIds.has(p.facilityId));

  const handleSubmitTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    const prod = bizProducts.find((p) => p.id === selectedProdId) || bizProducts[0];
    if (!trfBizId || !fromBranchId || !toBranchId || fromBranchId === toBranchId || !prod) return;
    const qty = Math.max(1, Number(trfQty) || 1);
    onCreateInterBranchTransfer({
      businessId: trfBizId,
      fromBranchId,
      toBranchId,
      items: [
        {
          productId: prod.id,
          productName: prod.name,
          quantity: qty,
          unitCostCentimes: dzdToCentimes(Number(prod.costPrice || prod.price || 0)),
        },
      ],
    });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div data-sq="tile" className="p-3 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{otxt(language, 'Stock Valuation', 'Valeur stock', 'قيمة المخزون')}</div>
          <div className="text-lg font-bold text-[var(--ink)] tabular-nums mt-0.5">{fmtAmt(valuationCentimes, displayCurrency)}</div>
        </div>
        <div data-sq="tile" className="p-3 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{otxt(language, 'Low Stock Alerts', 'Alertes rupture', 'تنبيهات النقص')}</div>
          <div className="text-lg font-bold text-[var(--warn)] tabular-nums mt-0.5">{lowStockProducts.length}</div>
        </div>
        <div data-sq="tile" className="p-3 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{otxt(language, 'Transfers', 'Transferts', 'التحويلات')}</div>
          <div className="text-lg font-bold text-[var(--ink)] tabular-nums mt-0.5">{wmsStockTransfers.length}</div>
        </div>
      </div>

      {multiBranchBusinesses.length > 0 && (
        <form
          onSubmit={handleSubmitTransfer}
          data-sq="tile"
          className="p-4 bg-[var(--card)] border border-[var(--line)] space-y-3"
        >
          <div className="text-xs font-semibold text-[var(--ink)] flex items-center gap-1.5">
            <ArrowRightLeft size={14} className="text-[var(--pri)]" />
            {otxt(language, 'Inter-Branch Stock Transfer (Same Category Only)', 'Transfert de stock inter-succursales', 'تحويل مخزون بين الفروع')}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end">
            <LabelSelect
              label={otxt(language, 'Business', 'Établissement', 'المنشأة')}
              value={trfBizId}
              onChange={setTrfBizId}
              options={multiBranchBusinesses.map((b) => ({ value: b.id, label: b.displayName || b.name }))}
            />
            <LabelSelect
              label={otxt(language, 'From Branch', 'Source', 'من فرع')}
              value={fromBranchId}
              onChange={setFromBranchId}
              options={bizBranches.map((br) => ({ value: br.id, label: br.name }))}
            />
            <LabelSelect
              label={otxt(language, 'To Branch', 'Destination', 'إلى فرع')}
              value={toBranchId}
              onChange={setToBranchId}
              options={bizBranches.filter((br) => br.id !== fromBranchId).map((br) => ({ value: br.id, label: br.name }))}
            />
            <LabelSelect
              label={otxt(language, 'Item', 'Article', 'الصنف')}
              value={selectedProdId || bizProducts[0]?.id || ''}
              onChange={setSelectedProdId}
              options={bizProducts.slice(0, 40).map((p) => ({ value: p.id, label: `${p.name} (${p.stockQuantity})` }))}
            />
            <div className="flex items-end gap-2">
              <div className="w-20">
                <LabelInput label={otxt(language, 'Qty', 'Qté', 'الكمية')} type="number" min={1} value={trfQty} onChange={setTrfQty} />
              </div>
              <AtriumButton type="submit" size="sm" variant="primary" icon={<Plus size={13} />}>
                {otxt(language, 'Create', 'Créer', 'إنشاء')}
              </AtriumButton>
            </div>
          </div>
        </form>
      )}

      {wmsStockTransfers.length > 0 && (
        <div data-sq="tile" className="bg-[var(--card)] border border-[var(--line)] divide-y divide-[var(--line)]">
          {wmsStockTransfers.slice(0, 15).map((trf) => (
            <div key={trf.id} className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <div className="font-semibold text-[var(--ink)]">
                  {trf.transferNumber} · {trf.fromWarehouseName || trf.branchId} → {trf.toWarehouseName || trf.toBranchId}
                </div>
                <div className="text-[11px] text-[var(--muted)]">
                  {trf.items.length} {otxt(language, 'item(s)', 'article(s)', 'أصناف')} · {trf.status}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {trf.status === 'draft' && (
                  <AtriumButton size="xs" variant="outline" icon={<Send size={12} />} onClick={() => onTransitionTransfer(trf.id, 'dispatch')}>
                    {otxt(language, 'Dispatch', 'Expédier', 'إرسال')}
                  </AtriumButton>
                )}
                {(trf.status === 'in_transit' || trf.status === 'partial') && (
                  <AtriumButton size="xs" variant="primary" icon={<Package size={12} />} onClick={() => onTransitionTransfer(trf.id, 'receive')}>
                    {otxt(language, 'Receive', 'Réceptionner', 'استلام')}
                  </AtriumButton>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const WorkspaceStaffTab: React.FC<{
  language: SupportedLanguage;
  businesses: Business[];
  branches: Branch[];
  allowedBranchIds: Set<string>;
  staff: StaffMember[];
  payrollRuns: StaffPayrollRunRecord[];
  onDrilldown: (businessId: string, branchId: string, screen: string) => void;
}> = ({ language, businesses, branches, allowedBranchIds, staff, payrollRuns, onDrilldown }) => {
  const bizMap = new Map(businesses.map((b) => [b.id, b]));
  const brMap = new Map(branches.map((br) => [br.id, br]));

  const visibleStaff = staff.filter((s) => allowedBranchIds.has(s.branchId || s.facilityId));
  const activeRuns = payrollRuns.filter((r) => allowedBranchIds.has(r.branchId));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div data-sq="tile" className="p-3 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{otxt(language, 'Authorized Staff', 'Effectif autorisé', 'الموظفون المصرح بهم')}</div>
          <div className="text-lg font-bold text-[var(--ink)] tabular-nums mt-0.5 flex items-center gap-1.5">
            <Users size={16} className="text-[var(--pri)]" /> {visibleStaff.length}
          </div>
        </div>
        <div data-sq="tile" className="p-3 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{otxt(language, 'Active Roster', 'Actifs', 'النشطون')}</div>
          <div className="text-lg font-bold text-[var(--ok)] tabular-nums mt-0.5">
            {visibleStaff.filter((s) => s.status === 'active').length}
          </div>
        </div>
        <div data-sq="tile" className="p-3 bg-[var(--tile)] border border-[var(--line)]">
          <div className="text-[11px] uppercase text-[var(--muted)]">{otxt(language, 'Payroll Runs', 'Paies traitées', 'مسير الرواتب')}</div>
          <div className="text-lg font-bold text-[var(--ink)] tabular-nums mt-0.5">{activeRuns.length}</div>
        </div>
      </div>

      <div data-sq="tile" className="bg-[var(--card)] border border-[var(--line)] overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-[var(--line)] text-[11px] uppercase text-[var(--muted)]">
              <th className="py-3 px-4 text-start">{otxt(language, 'Staff Member', 'Collaborateur', 'الموظف')}</th>
              <th className="py-3 px-3 text-start">{otxt(language, 'Role', 'Rôle', 'الدور')}</th>
              <th className="py-3 px-3 text-start">{otxt(language, 'Business · Branch', 'Étab. · Succursale', 'المنشأة · الفرع')}</th>
              <th className="py-3 px-3 text-start">{otxt(language, 'Status', 'Statut', 'الحالة')}</th>
              <th className="py-3 px-4 text-end">{otxt(language, 'Open', 'Ouvrir', 'فتح')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)]">
            {visibleStaff.map((s) => {
              const br = brMap.get(s.branchId || s.facilityId);
              const biz = br ? bizMap.get(br.businessId) : undefined;
              return (
                <tr key={s.id} className="hover:bg-[var(--tile)]/60">
                  <td className="py-2.5 px-4">
                    <div className="font-semibold text-[var(--ink)]">{s.fullName}</div>
                    <div className="text-[11px] text-[var(--muted)] tabular-nums">{s.phoneNumber || s.email || '—'}</div>
                  </td>
                  <td className="py-2.5 px-3 text-[var(--ink)]">{s.role}</td>
                  <td className="py-2.5 px-3">
                    <div className="text-[var(--ink)]">{biz?.displayName || biz?.name || '—'}</div>
                    <div className="text-[11px] text-[var(--muted)]">{br?.name || '—'}</div>
                  </td>
                  <td className="py-2.5 px-3 text-[var(--muted)]">{s.status}</td>
                  <td className="py-2.5 px-4 text-end">
                    {biz && br && (
                      <AtriumButton
                        size="xs"
                        variant="outline"
                        icon={<ArrowUpRight size={12} />}
                        onClick={() =>
                          onDrilldown(biz.id, br.id, resolveWorkspaceDrilldownScreen(biz.category, 'staff'))
                        }
                      >
                        {otxt(language, 'Open', 'Ouvrir', 'فتح')}
                      </AtriumButton>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
